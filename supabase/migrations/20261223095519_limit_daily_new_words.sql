-- Daily pool of new words (roadmap S-05, FR-011): at most 10 new words per set and day.
-- Same signature and grants as before, so the previously deployed code keeps working; no change to tables.

-- Next word of a session on one set, without the German answer.
-- Due reviews first (oldest due date first), then words never answered, in paste order, while today's pool lasts.
-- new_count is what is left of the pool today, not the number of unanswered words (set_progress gives that).
-- A word uses the pool on the day of its first answer, whatever the verdict; the day is the one in Poland, as in
-- answer_word. Deleting such a word gives its place back, because its answers are deleted with it.
-- Runs as the caller, so RLS limits it to the learner's own words.
create or replace function public.session_next(p_set_id uuid)
returns table (word_id uuid, polish text, answer_count integer, due_count integer, new_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select d, d::timestamp at time zone 'Europe/Warsaw' as starts_at
    from (select (now() at time zone 'Europe/Warsaw')::date as d) as t
  ),
  set_words as (
    select w.id, w.polish, w.created_at, w.position, p.due_on, p.answer_count, p.last_answered_at
    from public.words w
    left join public.word_progress p on p.word_id = w.id
    where w.set_id = p_set_id
  ),
  introduced as (
    select count(*) as n
    from set_words sw, today t
    where sw.last_answered_at >= t.starts_at
      and not exists (
        select 1 from public.word_answers a where a.word_id = sw.id and a.answered_at < t.starts_at
      )
  ),
  counts as (
    select
      (count(*) filter (where sw.due_on <= (select d from today)))::integer as due_count,
      least(
        count(*) filter (where sw.due_on is null),
        greatest(10 - (select n from introduced), 0)
      )::integer as new_count
    from set_words sw
  ),
  next_word as (
    select sw.id, sw.polish, coalesce(sw.answer_count, 0) as answer_count
    from set_words sw, counts c
    where sw.due_on <= (select d from today)
      or (sw.due_on is null and c.new_count > 0)
    order by (sw.due_on is null), sw.due_on, sw.created_at, sw.position, sw.id
    limit 1
  )
  select n.id, n.polish, n.answer_count, c.due_count, c.new_count
  from counts c
  left join next_word n on true
$$;
