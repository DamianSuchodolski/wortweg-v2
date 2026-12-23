-- Daily pool of new words: 10 per set and day (roadmap S-05).
begin;
-- days_pass() goes back by whole days in Poland, also when a day has 23 or 25 hours.
set local timezone = 'Europe/Warsaw';
select plan(18);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'pool-a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'pool-b@example.com');

insert into public.word_sets (id, user_id, name)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Lektion 1'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Lektion 2');

-- 25 words in the first set, 3 in the second; the last three digits of the id are the order in the pasted list.
insert into public.words (id, set_id, user_id, german, polish, position)
select ('aaaaaaaa-0000-4000-8000-000000001' || lpad(i::text, 3, '0'))::uuid,
  'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Wort ' || i, 'słowo ' || i, i
from generate_series(1, 25) as i;
insert into public.words (id, set_id, user_id, german, polish, position)
select ('aaaaaaaa-0000-4000-8000-000000002' || lpad(i::text, 3, '0'))::uuid,
  'aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Wort ' || i, 'słowo ' || i, i
from generate_series(1, 3) as i;

create temporary table today as
select (now() at time zone 'Europe/Warsaw')::date as d,
  (now() at time zone 'Europe/Warsaw')::date::timestamp at time zone 'Europe/Warsaw' as starts_at;
grant select on today to authenticated;

-- Answers the next p_count words of the first set the way the session page does; returns how many it was given.
create function pg_temp.learn(p_count integer, p_correct boolean default true)
returns integer
language plpgsql
as $$
declare
  v_next record;
  v_done integer := 0;
begin
  for i in 1..p_count loop
    select * into v_next from public.session_next('aaaaaaaa-0000-4000-8000-000000000001');
    exit when v_next.word_id is null;
    perform public.answer_word(
      'aaaaaaaa-0000-4000-8000-000000000001', v_next.word_id,
      case when p_correct then replace(v_next.polish, 'słowo', 'Wort') else 'falsch' end, v_next.answer_count
    );
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

-- Moves everything the learner has done back in time, as if p_days days had passed.
create function pg_temp.days_pass(p_days integer)
returns void
language sql
as $$
  update public.word_progress
  set due_on = due_on - p_days, last_answered_at = last_answered_at - make_interval(days => p_days);
  update public.word_answers set answered_at = answered_at - make_interval(days => p_days);
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';

-- The first day.
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 10, '25 words: 10 new ones today');
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000002')), 3, '3 words: all of them today');
select is(pg_temp.learn(4), 4, 'four new words answered correctly');
select is(pg_temp.learn(2, false), 2, 'two new words answered wrongly');
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 4, 'every first answer uses the pool, also a wrong one');
select is(pg_temp.learn(25), 4, 'the session ends after 10 new words');
select is(
  (select row(s.word_id, s.due_count, s.new_count)::text from public.session_next('aaaaaaaa-0000-4000-8000-000000000001') s),
  '(,0,0)', 'nothing more today although 15 words are waiting'
);
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000002')), 3, 'the pool of another set is untouched');

-- The second day: 10 reviews of yesterday's words come first and do not use the new pool.
reset role;
select pg_temp.days_pass(1);
set local role authenticated;
select is(
  (select array[due_count, new_count] from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')),
  array[10, 10], 'next day: 10 reviews and 10 new words'
);
select is(pg_temp.learn(10), 10, 'all reviews answered');
select is(
  (select array[due_count, new_count] from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')),
  array[0, 10], 'reviews do not use the pool of new words'
);
select is(
  (select word_id from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')),
  'aaaaaaaa-0000-4000-8000-000000001011'::uuid, 'new words go on in the order of the list'
);
select is(pg_temp.learn(25), 10, 'another 10 new words, no more');

-- The day changes at midnight in Poland: an answer from a minute before belongs to yesterday.
reset role;
update public.word_answers set answered_at = (select starts_at - interval '1 minute' from today)
where word_id = 'aaaaaaaa-0000-4000-8000-000000001020';
update public.word_progress set last_answered_at = (select starts_at - interval '1 minute' from today)
where word_id = 'aaaaaaaa-0000-4000-8000-000000001020';
set local role authenticated;
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 1, 'a word started before midnight does not use the pool of today');
reset role;
update public.word_answers set answered_at = (select starts_at from today)
where word_id = 'aaaaaaaa-0000-4000-8000-000000001020';
update public.word_progress set last_answered_at = (select starts_at from today)
where word_id = 'aaaaaaaa-0000-4000-8000-000000001020';
set local role authenticated;
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 0, 'a word started exactly at midnight does');

-- A deleted word gives its place back.
delete from public.words where id = 'aaaaaaaa-0000-4000-8000-000000001020';
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 1, 'deleting a word started today frees its place');

-- The last words: fewer than the pool.
reset role;
select pg_temp.days_pass(1);
set local role authenticated;
select is((select new_count from public.session_next('aaaaaaaa-0000-4000-8000-000000000001')), 5, 'the last 5 words are all available');

-- Another learner sees nothing of it.
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';
select is(
  (select row(s.word_id, s.due_count, s.new_count)::text from public.session_next('aaaaaaaa-0000-4000-8000-000000000001') s),
  '(,0,0)', 'another learner gets no words and no counts'
);

select * from finish();
rollback;
