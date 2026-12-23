-- Renaming and deleting word sets (roadmap S-07): own sets only, name only, and everything in a deleted set goes.
begin;
select plan(22);

insert into auth.users (id, email)
values
  ('44444444-4444-4444-8444-444444444444', 'manage-a@example.com'),
  ('55555555-5555-4555-8555-555555555555', 'manage-b@example.com');

insert into public.word_sets (id, user_id, name)
values
  ('dddddddd-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'Lektion'),
  ('dddddddd-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'Inny zestaw');

insert into public.words (id, set_id, user_id, german, polish, position)
values
  ('dddddddd-0000-4000-8000-000000000011', 'dddddddd-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'der Hund', 'pies', 0),
  ('dddddddd-0000-4000-8000-000000000021', 'dddddddd-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'der Baum', 'drzewo', 0);

-- Rows of one word: word, progress, answers. Read as the owner of the tables, so row level security hides nothing.
create function pg_temp.word_rows(p_word_id uuid) returns bigint[]
language sql as $$
  select array[
    (select count(*) from public.words where id = p_word_id),
    (select count(*) from public.word_progress where word_id = p_word_id),
    (select count(*) from public.word_answers where word_id = p_word_id)
  ]
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "44444444-4444-4444-8444-444444444444", "role": "authenticated"}';

select lives_ok($$select * from public.answer_word('dddddddd-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000011', 'der Hund', 0)$$, 'A answers a word of the first set');
select lives_ok($$select * from public.answer_word('dddddddd-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000021', 'der Baum', 0)$$, 'A answers a word of the second set');

-- Renaming: the owner may change the name and nothing else.
select results_eq(
  $$update public.word_sets set name = 'Lektion 3' where id = 'dddddddd-0000-4000-8000-000000000001' returning name$$,
  $$values ('Lektion 3')$$, 'A renames own set'
);
select throws_ok(
  $$update public.word_sets set name = '   ' where id = 'dddddddd-0000-4000-8000-000000000001'$$,
  '23514', null, 'a blank name is rejected'
);
select throws_ok(
  $$update public.word_sets set name = repeat('a', 101) where id = 'dddddddd-0000-4000-8000-000000000001'$$,
  '23514', null, 'a name of 101 characters is rejected'
);
select throws_ok(
  $$update public.word_sets set user_id = '55555555-5555-4555-8555-555555555555'$$,
  '42501', null, 'A cannot give a set away'
);
select throws_ok($$update public.word_sets set created_at = now()$$, '42501', null, 'A cannot change the creation date');

-- Another learner: both operations match no rows.
set local request.jwt.claims = '{"sub": "55555555-5555-4555-8555-555555555555", "role": "authenticated"}';
select is_empty(
  $$update public.word_sets set name = 'Przejęty' where id = 'dddddddd-0000-4000-8000-000000000001' returning id$$,
  'B renames nothing in A''s set'
);
select is_empty(
  $$delete from public.word_sets where id = 'dddddddd-0000-4000-8000-000000000001' returning id$$,
  'B deletes nothing of A'
);
-- With "where" or "returning" the read policy also applies and would hide a broken update or delete policy.
-- These two have neither, so only the update and delete policies protect the sets of A.
select lives_ok($$update public.word_sets set name = 'Przejęty'$$, 'B renames without a filter');
select lives_ok($$delete from public.word_sets$$, 'B deletes without a filter');

-- Signed out: no access to either operation.
reset role;
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$update public.word_sets set name = 'x'$$, '42501', null, 'anon cannot rename sets');
select throws_ok($$delete from public.word_sets$$, '42501', null, 'anon cannot delete sets');

reset role;
select is(
  (select name from public.word_sets where id = 'dddddddd-0000-4000-8000-000000000001'),
  'Lektion 3', 'the set of A keeps its name'
);
select is(pg_temp.word_rows('dddddddd-0000-4000-8000-000000000011'), array[1, 1, 1]::bigint[], 'the word of A, its progress and answer are still there');

-- Deleting: the whole content of the set goes, the other set stays.
set local role authenticated;
set local request.jwt.claims = '{"sub": "44444444-4444-4444-8444-444444444444", "role": "authenticated"}';
select results_eq(
  $$delete from public.word_sets where id = 'dddddddd-0000-4000-8000-000000000001' returning id$$,
  $$values ('dddddddd-0000-4000-8000-000000000001'::uuid)$$, 'A deletes own set'
);
select is_empty(
  $$delete from public.word_sets where id = 'dddddddd-0000-4000-8000-000000000001' returning id$$,
  'deleting the same set again finds nothing'
);
select throws_ok($$delete from public.word_progress$$, '42501', null, 'A still cannot delete progress');

reset role;
select is(pg_temp.word_rows('dddddddd-0000-4000-8000-000000000011'), array[0, 0, 0]::bigint[], 'word, progress and answers of the deleted set are gone');
select is(pg_temp.word_rows('dddddddd-0000-4000-8000-000000000021'), array[1, 1, 1]::bigint[], 'the other set of A keeps its word, progress and answer');
select is((select count(*) from public.word_sets where user_id = '44444444-4444-4444-8444-444444444444'), 1::bigint, 'one set of A is left');

-- A policy "with check" raises the same error as a missing column grant, so the grant itself is checked here.
select is(
  (select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'word_sets' and privilege_type = 'UPDATE' and grantee = 'authenticated'),
  'name', 'learners can change only the name of a set'
);

select * from finish();
rollback;
