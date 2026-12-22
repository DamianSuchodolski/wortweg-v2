-- Review progress, answer log and grading (roadmap S-03, FR-011..FR-014).
-- Additive and backward compatible: the previously deployed code does not read these objects.
-- Learners only read their progress; every write goes through public.answer_word.

-- Current SM-2 state of a word.
create table public.word_progress (
  word_id uuid primary key references public.words (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  set_id uuid not null references public.word_sets (id) on delete cascade,
  easiness numeric(4, 2) not null constraint word_progress_easiness_min check (easiness >= 1.3),
  repetitions integer not null constraint word_progress_repetitions_min check (repetitions >= 0),
  interval_days integer not null constraint word_progress_interval_min check (interval_days >= 1),
  due_on date not null,
  first_answer_correct boolean not null,
  wrong_count integer not null constraint word_progress_wrong_count_min check (wrong_count >= 0),
  answer_count integer not null constraint word_progress_answer_count_min check (answer_count >= 1),
  last_answered_at timestamptz not null
);

create index word_progress_set_id_due_on_idx on public.word_progress (set_id, due_on);

-- Append-only log of every answer (source of the "start" / "teraz" figures in S-04).
create table public.word_answers (
  id bigint generated always as identity primary key,
  word_id uuid not null references public.words (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answer text not null constraint word_answers_answer_length check (char_length(answer) between 1 and 200),
  correct boolean not null,
  quality smallint not null constraint word_answers_quality_values check (quality in (2, 4, 5)),
  answered_at timestamptz not null default now()
);

create index word_answers_word_id_answered_at_idx on public.word_answers (word_id, answered_at);

alter table public.word_progress enable row level security;
alter table public.word_answers enable row level security;

-- Grants are explicit so that local and production databases behave the same.
-- No insert, update or delete for learners: answer_word writes as the table owner.
revoke all on table public.word_progress from anon, authenticated;
revoke all on table public.word_answers from anon, authenticated;
grant select on table public.word_progress to authenticated;
grant select on table public.word_answers to authenticated;

create policy "word_progress_select_own" on public.word_progress
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "word_answers_select_own" on public.word_answers
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Base form used for grading: Unicode NFC, lower case (ICU, so umlauts fold too),
-- non-breaking spaces and runs of whitespace collapsed to one space, trimmed.
create function public.answer_base_form(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      lower(normalize(replace(p_text, chr(160), ' '), nfc) collate "und-x-icu"),
      '\s+', ' ', 'g'
    )
  )
$$;

-- Tolerant form: the base form with ä/ö/ü/ß written as ae/oe/ue/ss (PRD tolerance).
create function public.answer_tolerant_form(p_base text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select replace(replace(replace(replace(p_base, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss')
$$;

-- Grades an answer, applies SM-2 and records it, all in one transaction.
-- Quality: 5 exact (ignoring case and spaces), 4 correct only thanks to ae/oe/ue/ss, 2 wrong.
-- p_answer_count is the number of answers the learner saw when the question was shown;
-- if it no longer matches, the call is a repeat (e.g. a resubmitted form) and changes nothing.
create function public.answer_word(
  p_set_id uuid,
  p_word_id uuid,
  p_answer text,
  p_answer_count integer
)
returns table (applied boolean, correct boolean, quality smallint, expected text, due_on date)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Warsaw')::date;
  v_answer text := btrim(coalesce(p_answer, ''));
  v_german text;
  v_progress public.word_progress%rowtype;
  v_base text;
  v_expected_base text;
  v_quality smallint;
  v_easiness numeric(4, 2);
  v_repetitions integer;
  v_interval integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Locking the word row serialises concurrent answers to the same word.
  select w.german into v_german
  from public.words w
  where w.id = p_word_id
    and w.set_id = p_set_id
    and w.user_id = v_user
  for update;

  if not found then
    raise exception 'word not found' using errcode = 'P0002';
  end if;

  if char_length(v_answer) = 0 or char_length(v_answer) > 200
     or p_answer_count is null or p_answer_count < 0 then
    raise exception 'invalid answer' using errcode = '22023';
  end if;

  select p.* into v_progress
  from public.word_progress p
  where p.word_id = p_word_id;

  if coalesce(v_progress.answer_count, 0) <> p_answer_count then
    return query select false, null::boolean, null::smallint, v_german, v_progress.due_on;
    return;
  end if;

  v_base := public.answer_base_form(v_answer);
  v_expected_base := public.answer_base_form(v_german);

  if v_base = v_expected_base then
    v_quality := 5;
  elsif public.answer_tolerant_form(v_base) = public.answer_tolerant_form(v_expected_base) then
    v_quality := 4;
  else
    v_quality := 2;
  end if;

  -- SM-2: easiness changes after every answer (never below 1.3).
  v_easiness := greatest(
    1.3,
    coalesce(v_progress.easiness, 2.5)
      + (0.1 - (5 - v_quality) * (0.08 + (5 - v_quality) * 0.02))
  );

  if v_quality >= 3 then
    v_repetitions := coalesce(v_progress.repetitions, 0);
    v_interval := case v_repetitions
      when 0 then 1
      when 1 then 6
      else round(v_progress.interval_days * v_easiness)::integer
    end;
    v_repetitions := v_repetitions + 1;
  else
    v_repetitions := 0;
    v_interval := 1;
  end if;

  insert into public.word_progress as p (
    word_id, user_id, set_id, easiness, repetitions, interval_days, due_on,
    first_answer_correct, wrong_count, answer_count, last_answered_at
  )
  values (
    p_word_id, v_user, p_set_id, v_easiness, v_repetitions, v_interval, v_today + v_interval,
    v_quality >= 3, case when v_quality < 3 then 1 else 0 end, 1, now()
  )
  on conflict (word_id) do update set
    easiness = excluded.easiness,
    repetitions = excluded.repetitions,
    interval_days = excluded.interval_days,
    due_on = excluded.due_on,
    wrong_count = p.wrong_count + excluded.wrong_count,
    answer_count = p.answer_count + 1,
    last_answered_at = excluded.last_answered_at;

  insert into public.word_answers (word_id, user_id, answer, correct, quality)
  values (p_word_id, v_user, v_answer, v_quality >= 3, v_quality);

  return query select true, v_quality >= 3, v_quality, v_german, v_today + v_interval;
end;
$$;

-- Next word of a session on one set, without the German answer.
-- Due reviews first (oldest due date first), then words never answered, in paste order.
-- Runs as the caller, so RLS limits it to the learner's own words.
create function public.session_next(p_set_id uuid)
returns table (word_id uuid, polish text, answer_count integer, due_count integer, new_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Europe/Warsaw')::date as d
  ),
  set_words as (
    select w.id, w.polish, w.created_at, w.position, p.due_on, p.answer_count
    from public.words w
    left join public.word_progress p on p.word_id = w.id
    where w.set_id = p_set_id
  ),
  counts as (
    select
      (count(*) filter (where sw.due_on <= (select d from today)))::integer as due_count,
      (count(*) filter (where sw.due_on is null))::integer as new_count
    from set_words sw
  ),
  next_word as (
    select sw.id, sw.polish, coalesce(sw.answer_count, 0) as answer_count
    from set_words sw
    where sw.due_on is null or sw.due_on <= (select d from today)
    order by (sw.due_on is null), sw.due_on, sw.created_at, sw.position, sw.id
    limit 1
  )
  select n.id, n.polish, n.answer_count, c.due_count, c.new_count
  from counts c
  left join next_word n on true
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by default.
revoke execute on function public.answer_base_form(text) from public, anon, authenticated;
revoke execute on function public.answer_tolerant_form(text) from public, anon, authenticated;
revoke execute on function public.answer_word(uuid, uuid, text, integer) from public, anon;
revoke execute on function public.session_next(uuid) from public, anon;
grant execute on function public.answer_word(uuid, uuid, text, integer) to authenticated;
grant execute on function public.session_next(uuid) to authenticated;
