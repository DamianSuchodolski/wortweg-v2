-- answer_word after the implementation review of S-03 (same signature, grants unchanged):
-- * a repeated submission returns the verdict of the saved answer instead of nothing,
-- * the SM-2 interval is capped at 36500 days (it overflowed integer after ~18 correct answers),
-- * the word row is locked with FOR NO KEY UPDATE, enough to serialise answers to one word.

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
  v_base text;
  v_expected_base text;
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
      -- Capped at 100 years: unbounded growth overflows integer after ~18 correct answers in a row.
      else least(36500, round(v_progress.interval_days * v_easiness))::integer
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
