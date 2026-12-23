-- Correcting and deleting words (roadmap S-08): own words only, both sides of the pair only, progress kept.
begin;
select plan(26);

insert into auth.users (id, email)
values
  ('66666666-6666-4666-8666-666666666666', 'word-a@example.com'),
  ('77777777-7777-4777-8777-777777777777', 'word-b@example.com');

insert into public.word_sets (id, user_id, name)
values
  ('eeeeeeee-0000-4000-8000-000000000001', '66666666-6666-4666-8666-666666666666', 'Lektion'),
  ('eeeeeeee-0000-4000-8000-000000000002', '66666666-6666-4666-8666-666666666666', 'Inny zestaw');

insert into public.words (id, set_id, user_id, german, polish, position)
values
  ('eeeeeeee-0000-4000-8000-000000000011', 'eeeeeeee-0000-4000-8000-000000000001', '66666666-6666-4666-8666-666666666666', 'der Hunt', 'pies', 0),
  ('eeeeeeee-0000-4000-8000-000000000012', 'eeeeeeee-0000-4000-8000-000000000001', '66666666-6666-4666-8666-666666666666', 'die Katze', 'kot', 1);

-- Progress and answers of a word as one text value. Read as the owner of the tables, so nothing is hidden.
create function pg_temp.history(p_word_id uuid) returns text
language sql security definer as $$
  select concat(
    (select p::text from public.word_progress p where p.word_id = p_word_id),
    (select string_agg(a::text, ',' order by a.id) from public.word_answers a where a.word_id = p_word_id)
  )
$$;

create function pg_temp.progress() returns integer[]
language sql as $$
  select array[total_count, answered_count, start_count, now_count]
  from public.set_progress('eeeeeeee-0000-4000-8000-000000000001')
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "66666666-6666-4666-8666-666666666666", "role": "authenticated"}';

select is(
  (select correct from public.answer_word('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000011', 'der Hund', 0)),
  false, 'the typo in the word makes the right answer wrong'
);
select is(
  (select correct from public.answer_word('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000012', 'die Katze', 0)),
  true, 'A answers the second word'
);
select is(pg_temp.progress(), array[2, 2, 1, 1], 'progress before the correction');
create temporary table before_edit as select pg_temp.history('eeeeeeee-0000-4000-8000-000000000011') as history;

-- Correcting: the owner may change both sides and nothing else, and the history stays as it was.
select results_eq(
  $$update public.words set german = 'der Hund', polish = 'pies domowy' where id = 'eeeeeeee-0000-4000-8000-000000000011' returning german, polish$$,
  $$values ('der Hund', 'pies domowy')$$, 'A corrects own word'
);
select isnt((select history from before_edit), '', 'the word had a history before the correction');
select is(pg_temp.history('eeeeeeee-0000-4000-8000-000000000011'), (select history from before_edit), 'the correction leaves progress and answers unchanged');
select is(pg_temp.progress(), array[2, 2, 1, 1], 'the correction leaves the progress of the set unchanged');
select is(
  (select correct from public.answer_word('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000011', 'der Hund', 1)),
  true, 'the next answer is graded against the corrected word'
);
select throws_ok(
  $$update public.words set german = 'Die  KATZE', polish = 'Kot' where id = 'eeeeeeee-0000-4000-8000-000000000011'$$,
  '23505', null, 'a pair that is already in the set is rejected'
);
select lives_ok(
  $$update public.words set german = 'Der Hund' where id = 'eeeeeeee-0000-4000-8000-000000000011'$$,
  'a change of case only does not collide with the word itself'
);
select throws_ok(
  $$update public.words set german = '  ' where id = 'eeeeeeee-0000-4000-8000-000000000011'$$,
  '23514', null, 'a blank side is rejected'
);
select throws_ok(
  $$update public.words set set_id = 'eeeeeeee-0000-4000-8000-000000000002'$$,
  '42501', null, 'A cannot move a word to another set'
);
select throws_ok(
  $$update public.words set user_id = '77777777-7777-4777-8777-777777777777'$$,
  '42501', null, 'A cannot give a word away'
);
select throws_ok($$update public.words set position = 5$$, '42501', null, 'A cannot change the order of words');

-- Another learner. No "where" and no "returning": with them the read policy also applies and would hide a
-- broken update or delete policy.
set local request.jwt.claims = '{"sub": "77777777-7777-4777-8777-777777777777", "role": "authenticated"}';
select lives_ok($$update public.words set polish = 'przejęte'$$, 'B corrects without a filter');
select lives_ok($$delete from public.words$$, 'B deletes without a filter');

-- Signed out: no access to either operation.
reset role;
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$update public.words set polish = 'x'$$, '42501', null, 'anon cannot correct words');
select throws_ok($$delete from public.words$$, '42501', null, 'anon cannot delete words');

reset role;
select results_eq(
  $$select german, polish from public.words where set_id = 'eeeeeeee-0000-4000-8000-000000000001' order by position$$,
  $$values ('Der Hund', 'pies domowy'), ('die Katze', 'kot')$$, 'the words of A are as A left them'
);

-- Deleting: the word goes with its history, the other word stays.
set local role authenticated;
set local request.jwt.claims = '{"sub": "66666666-6666-4666-8666-666666666666", "role": "authenticated"}';
select results_eq(
  $$delete from public.words where id = 'eeeeeeee-0000-4000-8000-000000000012' returning id$$,
  $$values ('eeeeeeee-0000-4000-8000-000000000012'::uuid)$$, 'A deletes own word'
);
select is_empty(
  $$delete from public.words where id = 'eeeeeeee-0000-4000-8000-000000000012' returning id$$,
  'deleting the same word again finds nothing'
);
select is(pg_temp.progress(), array[1, 1, 0, 0], 'the progress of the set no longer counts the deleted word');
select throws_ok(
  $$select * from public.answer_word('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000012', 'die Katze', 1)$$,
  'P0002', 'word not found', 'a deleted word cannot be answered'
);

reset role;
select is(pg_temp.history('eeeeeeee-0000-4000-8000-000000000012'), '', 'progress and answers of the deleted word are gone');
select isnt(pg_temp.history('eeeeeeee-0000-4000-8000-000000000011'), '', 'the other word keeps its history');

-- A policy "with check" raises the same error as a missing column grant, so the grant itself is checked here.
select is(
  (select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'words' and privilege_type = 'UPDATE' and grantee = 'authenticated'),
  'german,polish', 'learners can change only the two sides of a word'
);

select * from finish();
rollback;
