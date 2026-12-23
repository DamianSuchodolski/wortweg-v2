-- "Start" and "teraz" of a word set (roadmap S-04).
begin;
select plan(17);

insert into auth.users (id, email)
values ('33333333-3333-4333-8333-333333333333', 'progress-a@example.com');

insert into public.word_sets (id, user_id, name)
values
  ('cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'Lektion'),
  ('cccccccc-0000-4000-8000-000000000002', '33333333-3333-4333-8333-333333333333', 'Inny zestaw'),
  ('cccccccc-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333', 'Pusty zestaw');

insert into public.words (id, set_id, user_id, german, polish, position)
values
  ('cccccccc-0000-4000-8000-000000000011', 'cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'der Hund', 'pies', 0),
  ('cccccccc-0000-4000-8000-000000000012', 'cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'die Katze', 'kot', 1),
  ('cccccccc-0000-4000-8000-000000000013', 'cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'das Haus', 'dom', 2),
  ('cccccccc-0000-4000-8000-000000000014', 'cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'der Tisch', 'stół', 3),
  ('cccccccc-0000-4000-8000-000000000021', 'cccccccc-0000-4000-8000-000000000002', '33333333-3333-4333-8333-333333333333', 'der Baum', 'drzewo', 0);

-- Counts as one array: total, answered, start, now.
create function pg_temp.progress(p_set_id uuid) returns integer[]
language sql as $$
  select array[total_count, answered_count, start_count, now_count] from public.set_progress(p_set_id)
$$;

create function pg_temp.answer(p_word_id uuid, p_answer text, p_count integer) returns boolean
language sql as $$
  select correct from public.answer_word('cccccccc-0000-4000-8000-000000000001', p_word_id, p_answer, p_count)
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}';

select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000003'), array[0, 0, 0, 0], 'empty set: one row of zeros');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 0, 0, 0], 'unseen words are counted only in the total');

-- First answer correct: "start" and "teraz", although the interval is only 1 day.
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000011', 'der Hund', 0), true, 'der Hund: correct first answer');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 1, 1, 1], 'correct first answer counts in start and now');

-- First answer wrong: answered, but in neither value.
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000012', 'der Kater', 0), false, 'die Katze: wrong first answer');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 1], 'wrong first answer counts only as answered');

-- After a wrong first answer the word is mastered with the third correct answer in a row (1, 6, then 7 days or more).
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000012', 'die Katze', 1), true, 'die Katze: first correct answer');
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000012', 'die Katze', 2), true, 'die Katze: second correct answer');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 1], 'interval of 6 days is not mastered yet');
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000012', 'die Katze', 3), true, 'die Katze: third correct answer');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 2], 'third correct answer: now rises, start stays');

-- A mistake after a correct first answer: "teraz" drops, "start" stays.
select is(pg_temp.answer('cccccccc-0000-4000-8000-000000000011', 'das Hund', 1), false, 'der Hund: later mistake');
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 1], 'later mistake lowers now, not start');

-- Exact boundary, with the review long overdue: only the scheduled interval counts, not the days left.
reset role;
update public.word_progress set interval_days = 7, due_on = current_date - 60
where word_id = 'cccccccc-0000-4000-8000-000000000012';
set local role authenticated;
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 1], 'interval of exactly 7 days is mastered, also when overdue');

reset role;
update public.word_progress set interval_days = 6
where word_id = 'cccccccc-0000-4000-8000-000000000012';
set local role authenticated;
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 0], 'interval of 6 days after a mistake is not mastered');

-- Progress follows the word, not its own copy of set_id: the set of a word is words.set_id, as in session_next.
reset role;
update public.word_progress set set_id = 'cccccccc-0000-4000-8000-000000000002'
where word_id = 'cccccccc-0000-4000-8000-000000000012';
set local role authenticated;
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000001'), array[4, 2, 1, 0], 'words are chosen by words.set_id, not by word_progress.set_id');

-- Another set of the same learner is counted on its own.
select is(pg_temp.progress('cccccccc-0000-4000-8000-000000000002'), array[1, 0, 0, 0], 'answers in one set do not change another set');

select * from finish();
rollback;
