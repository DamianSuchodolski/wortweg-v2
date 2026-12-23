-- Account isolation and write protection for every learner table and function.
begin;
select plan(25);

insert into auth.users (id, email)
values
  ('22222222-2222-4222-8222-222222222221', 'rls-a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'rls-b@example.com');

insert into public.word_sets (id, user_id, name)
values ('bbbbbbbb-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222221', 'Zestaw A');

insert into public.words (id, set_id, user_id, german, polish, position)
values ('bbbbbbbb-0000-4000-8000-000000000011', 'bbbbbbbb-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222221', 'der Hund', 'pies', 0);

-- Account A answers once, so every table has a row of A's.
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222221", "role": "authenticated"}';
select lives_ok($$select * from public.answer_word('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 'der Hund', 0)$$, 'A answers own word');
select is((select count(*) from public.word_sets), 1::bigint, 'A sees own set');
select is((select count(*) from public.words), 1::bigint, 'A sees own word');
select is((select count(*) from public.word_progress), 1::bigint, 'A sees own progress');
select is((select count(*) from public.word_answers), 1::bigint, 'A sees own answers');
select is((select array[total_count, answered_count, start_count, now_count] from public.set_progress('bbbbbbbb-0000-4000-8000-000000000001')), array[1, 1, 1, 1], 'A sees own set progress');

-- Account B sees nothing of A's and cannot write into A's set.
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';
select is((select count(*) from public.word_sets), 0::bigint, 'B does not see A''s set');
select is((select count(*) from public.words), 0::bigint, 'B does not see A''s words');
select is((select count(*) from public.word_progress), 0::bigint, 'B does not see A''s progress');
select is((select count(*) from public.word_answers), 0::bigint, 'B does not see A''s answers');
select throws_ok(
  $$insert into public.words (set_id, german, polish, position) values ('bbbbbbbb-0000-4000-8000-000000000001', 'die Katze', 'kot', 1)$$,
  '42501', null, 'B cannot add a word to A''s set'
);
select throws_ok(
  $$select * from public.answer_word('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 'der Hund', 1)$$,
  'P0002', 'word not found', 'B cannot answer A''s word'
);
select is((select array[due_count, new_count] from public.session_next('bbbbbbbb-0000-4000-8000-000000000001')), array[0, 0], 'B gets no session on A''s set');
select is((select word_id from public.session_next('bbbbbbbb-0000-4000-8000-000000000001')), null::uuid, 'B gets no word from A''s set');
select is((select array[total_count, answered_count, start_count, now_count] from public.set_progress('bbbbbbbb-0000-4000-8000-000000000001')), array[0, 0, 0, 0], 'B gets no progress of A''s set');

-- Nobody writes progress or answers directly.
select throws_ok(
  $$insert into public.word_progress (word_id, user_id, set_id, easiness, repetitions, interval_days, due_on, first_answer_correct, wrong_count, answer_count, last_answered_at)
    values ('bbbbbbbb-0000-4000-8000-000000000011', '22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-000000000001', 2.5, 9, 100, current_date + 100, true, 0, 1, now())$$,
  '42501', null, 'learner cannot insert progress'
);
select throws_ok($$update public.word_progress set due_on = current_date + 100$$, '42501', null, 'learner cannot change progress');
select throws_ok(
  $$insert into public.word_answers (word_id, user_id, answer, correct, quality) values ('bbbbbbbb-0000-4000-8000-000000000011', '22222222-2222-4222-8222-222222222222', 'x', true, 5)$$,
  '42501', null, 'learner cannot insert answers'
);
select throws_ok($$select public.answer_base_form('x')$$, '42501', null, 'learner cannot call grading helpers');
select throws_ok($$select public.answer_quality('x', 'x')$$, '42501', 'permission denied for function answer_quality', 'learner cannot call answer_quality');
select throws_ok($$select * from public.sm2_next(5::smallint, 2.5, 1, 1)$$, '42501', 'permission denied for function sm2_next', 'learner cannot call sm2_next');

-- Anonymous visitors cannot call the session functions.
reset role;
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$select * from public.session_next('bbbbbbbb-0000-4000-8000-000000000001')$$, '42501', null, 'anon cannot call session_next');
select throws_ok($$select * from public.answer_word('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 'der Hund', 1)$$, '42501', null, 'anon cannot call answer_word');
select throws_ok($$select * from public.set_progress('bbbbbbbb-0000-4000-8000-000000000001')$$, '42501', null, 'anon cannot call set_progress');
select throws_ok($$select count(*) from public.word_progress$$, '42501', null, 'anon cannot read progress');

select * from finish();
rollback;
