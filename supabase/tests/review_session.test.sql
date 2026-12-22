-- Grading, SM-2, repeated submissions and session order (roadmap S-03).
begin;
select plan(48);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'review-a@example.com');

insert into public.word_sets (id, user_id, name)
values ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Lektion');

insert into public.words (id, set_id, user_id, german, polish, position)
values
  ('aaaaaaaa-0000-4000-8000-000000000011', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'der Hund', 'pies', 0),
  ('aaaaaaaa-0000-4000-8000-000000000012', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'die Straße', 'ulica', 1),
  ('aaaaaaaa-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'der Müll', 'śmieci', 2),
  ('aaaaaaaa-0000-4000-8000-000000000014', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'das Haus', 'dom', 3);

create temporary table today as select (now() at time zone 'Europe/Warsaw')::date as d;
grant select on today to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';

-- A fresh set: everything is new, the first pasted word comes first, without the German form.
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 4, 'fresh set: 4 new words');
select is((select due_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 0, 'fresh set: nothing due');
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'aaaaaaaa-0000-4000-8000-000000000011'::uuid, 'fresh set: first pasted word first');
select is((select polish from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'pies', 'question shows the Polish meaning');
select is((select answer_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 0, 'new word has answer_count 0');

-- Exact answer ignoring case and spaces: quality 5, due tomorrow.
create temporary table r1 as select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', '  Der   Hund ', 0);
select is((select applied from r1), true, 'first answer is applied');
select is((select correct from r1), true, 'case and spaces do not matter');
select is((select quality from r1), 5::smallint, 'exact answer has quality 5');
select is((select expected from r1), 'der Hund', 'verdict carries the correct form');
select is((select due_on from r1), (select d + 1 from today), 'first correct answer: due tomorrow');

-- The same form sent again changes nothing.
select is((select applied from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', 'der Hund', 0)), false, 'repeated submission is not applied');
select is((select correct from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', 'der Hund', 0)), true, 'repeated submission shows the saved verdict');
select is((select count(*) from public.word_answers where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), 1::bigint, 'repeated submission adds no log entry');
select is((select answer_count from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), 1, 'repeated submission keeps answer_count');

-- SM-2 intervals 1, 6, round(6 * 2.8) = 17 and easiness 2.6, 2.7, 2.8.
select is((select due_on from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', 'der hund', 1)), (select d + 6 from today), 'second correct answer: due in 6 days');
select is((select due_on from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', 'DER HUND', 2)), (select d + 17 from today), 'third correct answer: due in 17 days');
select is((select easiness from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), 2.80::numeric, 'easiness grows by 0.1 per exact answer');
select is((select repetitions from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), 3, 'three repetitions in a row');

-- A wrong answer (missing article) resets the streak, lowers easiness by 0.32, due tomorrow.
create temporary table r2 as select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000011', 'Hund', 3);
select is((select correct from r2), false, 'missing article is wrong');
select is((select quality from r2), 2::smallint, 'wrong answer has quality 2');
select is((select due_on from r2), (select d + 1 from today), 'wrong answer: due tomorrow');
select is(
  (select array[repetitions, interval_days, wrong_count, answer_count] from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'),
  array[0, 1, 1, 4],
  'wrong answer: streak 0, interval 1, one error, four answers'
);
select is((select easiness from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), 2.48::numeric, 'wrong answer lowers easiness by 0.32');
select is((select first_answer_correct from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000011'), true, 'first answer stays recorded as correct');

-- ae/oe/ue/ss tolerance: correct with quality 4, easiness unchanged.
create temporary table r3 as select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000012', 'die Strasse', 0);
select is((select correct from r3), true, 'ss for ß is correct');
select is((select quality from r3), 4::smallint, 'ss for ß has quality 4');
select is((select quality from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000013', 'DER MUELL', 0)), 4::smallint, 'ue for ü is correct with quality 4');
select is((select easiness from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000012'), 2.50::numeric, 'quality 4 keeps easiness');
-- Umlaut typed as u + combining diaeresis equals ü.
select is((select quality from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000013', 'der Mu' || chr(776) || 'll', 1)), 5::smallint, 'decomposed umlaut is an exact answer');

-- First answer wrong: recorded as such; repeated errors stop easiness at 1.3.
select is((select correct from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000014', 'Haus', 0)), false, 'wrong first answer');
select is((select first_answer_correct from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000014'), false, 'first answer recorded as wrong');
do $$
begin
  for i in 1..4 loop
    perform public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000014', 'Haus', i);
  end loop;
end
$$;
select is((select easiness from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000014'), 1.30::numeric, 'easiness never drops below 1.3');
select is((select wrong_count from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000014'), 5, 'every error is counted');
select is((select count(*) from public.word_answers where word_id = 'aaaaaaaa-0000-4000-8000-000000000014'), 5::bigint, 'every answer is logged');

-- The interval never grows past 36500 days (integer overflow otherwise).
reset role;
update public.word_progress set repetitions = 5, interval_days = 30000 where word_id = 'aaaaaaaa-0000-4000-8000-000000000014';
set local role authenticated;
select lives_ok($$select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000014', 'das Haus', 5)$$, 'answering a word with a very long interval');
select is((select interval_days from public.word_progress where word_id = 'aaaaaaaa-0000-4000-8000-000000000014'), 36500, 'interval is capped at 36500 days');

-- Invalid answers.
select throws_ok($$select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000014', '   ', 5)$$, '22023', 'invalid answer', 'blank answer is rejected');
select throws_ok($$select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000014', repeat('a', 201), 5)$$, '22023', 'invalid answer', 'answer over 200 characters is rejected');

-- Everything answered today: the session is over.
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), null::uuid, 'nothing left for today');
select is((select array[due_count, new_count] from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), array[0, 0], 'no due and no new words left');

-- Overdue reviews come before new words, oldest due date first.
reset role;
update public.word_progress set due_on = (select d - 1 from today) where word_id = 'aaaaaaaa-0000-4000-8000-000000000012';
update public.word_progress set due_on = (select d - 2 from today) where word_id = 'aaaaaaaa-0000-4000-8000-000000000013';
insert into public.words (id, set_id, user_id, german, polish, position)
values ('aaaaaaaa-0000-4000-8000-000000000015', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'die Katze', 'kot', 0);
set local role authenticated;

select is((select array[due_count, new_count] from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), array[2, 1], 'two due reviews and one new word');
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'aaaaaaaa-0000-4000-8000-000000000013'::uuid, 'oldest due review first');
select is((select answer_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 2, 'question carries the current answer_count');
select lives_ok($$select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000013', 'der Müll', 2)$$, 'answering the oldest review');
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'aaaaaaaa-0000-4000-8000-000000000012'::uuid, 'then the next due review');
select lives_ok($$select * from public.answer_word('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000012', 'die Straße', 1)$$, 'answering the second review');
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'aaaaaaaa-0000-4000-8000-000000000015'::uuid, 'new words after the reviews');

-- New words from an earlier paste come before a later paste, whatever their position.
reset role;
insert into public.words (id, set_id, user_id, german, polish, position, created_at)
values ('aaaaaaaa-0000-4000-8000-000000000016', 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'der Baum', 'drzewo', 9, now() - interval '1 hour');
set local role authenticated;
select is((select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 'aaaaaaaa-0000-4000-8000-000000000016'::uuid, 'earlier paste first among new words');

select * from finish();
rollback;
