-- Progress of a word set as "start" and "teraz" (roadmap S-04, FR-015).
-- Additive and backward compatible: one read-only function, no change to tables.

-- One row of counts for a set; the page turns them into percentages of answered_count.
-- start_count: the first answer was correct. now_count: the word is mastered, which means that
-- the last answer scheduled the review at least 7 days ahead, or no answer has ever been wrong.
-- interval_days is used instead of the days left until due_on: the latter shrinks every day, so
-- "teraz" would drop without a mistake. Words are chosen by words.set_id, as in session_next.
-- Runs as the caller, so RLS limits it to the learner's own words; any other set gives zeros.
create function public.set_progress(p_set_id uuid)
returns table (total_count integer, answered_count integer, start_count integer, now_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*)::integer,
    count(p.word_id)::integer,
    (count(*) filter (where p.first_answer_correct))::integer,
    (count(*) filter (where p.interval_days >= 7 or (p.first_answer_correct and p.wrong_count = 0)))::integer
  from public.words w
  left join public.word_progress p on p.word_id = w.id
  where w.set_id = p_set_id
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by default.
revoke execute on function public.set_progress(uuid) from public, anon;
grant execute on function public.set_progress(uuid) to authenticated;
