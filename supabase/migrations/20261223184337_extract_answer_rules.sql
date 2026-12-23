-- Grading and SM-2 move out of answer_word into two functions that can be tested on values alone
-- (change refactor-opportunities). No change of behaviour: same signature, grants, verdicts and dates.

-- Quality of an answer: 5 exact (ignoring case and spaces), 4 correct only thanks to ae/oe/ue/ss, 2 wrong.
create function public.answer_quality(p_answer text, p_german text)
returns smallint
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when f.answer = f.german then 5
    when public.answer_tolerant_form(f.answer) = public.answer_tolerant_form(f.german) then 4
    else 2
  end::smallint
  from (select public.answer_base_form(p_answer) as answer, public.answer_base_form(p_german) as german) f
$$;

-- One SM-2 step: the state after an answer of the given quality. A word never answered has a null state.
-- Quality 3 or more counts as correct: the SM-2 threshold, the same one as in answer_word.
create function public.sm2_next(
  p_quality smallint,
  p_easiness numeric,
  p_repetitions integer,
  p_interval_days integer
)
returns table (easiness numeric, repetitions integer, interval_days integer)
language sql
immutable
parallel safe
set search_path = ''
as $$
  select
    e.new_easiness,
    case when p_quality >= 3 then coalesce(p_repetitions, 0) + 1 else 0 end,
    case
      when p_quality < 3 or coalesce(p_repetitions, 0) = 0 then 1
      when p_repetitions = 1 then 6
      -- Capped at 100 years: unbounded growth overflows integer after ~18 correct answers in a row.
      else least(36500, round(p_interval_days * e.new_easiness))::integer
    end
  -- Easiness changes after every answer, never below 1.3; two decimals, as stored in word_progress.
  from (
    select greatest(
      1.3,
      coalesce(p_easiness, 2.5) + (0.1 - (5 - p_quality) * (0.08 + (5 - p_quality) * 0.02))
    )::numeric(4, 2) as new_easiness
  ) e
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by default.
revoke execute on function public.answer_quality(text, text) from public, anon, authenticated;
revoke execute on function public.sm2_next(smallint, numeric, integer, integer) from public, anon, authenticated;

-- Access, the word lock, repeated submissions and saving stay here, in one transaction.
create or replace function public.answer_word(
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
  v_quality smallint;
  v_easiness numeric(4, 2);
  v_repetitions integer;
  v_interval integer;
  v_last_correct boolean;
  v_last_quality smallint;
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
  for no key update;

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

  -- A repeat (e.g. a double click) gets the verdict of the answer already saved, so the learner still sees it.
  if coalesce(v_progress.answer_count, 0) <> p_answer_count then
    select a.correct, a.quality into v_last_correct, v_last_quality
    from public.word_answers a
    where a.word_id = p_word_id
    order by a.answered_at desc, a.id desc
    limit 1;
    return query select false, v_last_correct, v_last_quality, v_german, v_progress.due_on;
    return;
  end if;

  v_quality := public.answer_quality(v_answer, v_german);
  select n.easiness, n.repetitions, n.interval_days into v_easiness, v_repetitions, v_interval
  from public.sm2_next(v_quality, v_progress.easiness, v_progress.repetitions, v_progress.interval_days) n;

  -- Quality 3 or more counts as correct: the SM-2 threshold, the same one as in sm2_next.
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
