-- Grading and SM-2 for many learning states (change refactor-opportunities).
-- The expected values are worked out by hand from SM-2, not copied from the function:
--   easiness: exact +0.10, thanks to ae/oe/ue/ss 0.00, wrong -0.32, never below 1.30
--   interval: 1, then 6, then round(interval * new easiness), at most 36500; wrong: back to 1
begin;
select plan(47);

create temporary table cases (
  n integer primary key, name text, answer text,
  easiness numeric, repetitions integer, interval_days integer,
  want_quality smallint, want_easiness numeric, want_repetitions integer, want_interval integer
);
insert into cases values
  ( 1, 'new word, exact',                     'der Müll',  null, null, null,  5, 2.60, 1, 1),
  ( 2, 'new word, ue for ü',                  'der Muell', null, null, null,  4, 2.50, 1, 1),
  ( 3, 'new word, wrong',                     'Müll',      null, null, null,  2, 2.18, 0, 1),
  ( 4, 'second correct answer',               'der Müll',  2.60, 1, 1,        5, 2.70, 2, 6),
  ( 5, 'third correct: 6 * 2.80 = 16.8',      'der Müll',  2.70, 2, 6,        5, 2.80, 3, 17),
  ( 6, 'fourth correct: 17 * 2.90 = 49.3',    'der Müll',  2.80, 3, 17,       5, 2.90, 4, 49),
  ( 7, 'ue for ü: 6 * 2.50 = 15',             'der Muell', 2.50, 2, 6,        4, 2.50, 3, 15),
  ( 8, 'half rounds up: 15 * 2.50 = 37.5',    'der Muell', 2.50, 3, 15,       4, 2.50, 4, 38),
  ( 9, 'first correct after a mistake',       'der Müll',  2.18, 0, 1,        5, 2.28, 1, 1),
  (10, 'second correct after a mistake',      'der Müll',  2.28, 1, 1,        5, 2.38, 2, 6),
  (11, 'lowest easiness: 6 * 1.40 = 8.4',     'der Müll',  1.30, 2, 6,        5, 1.40, 3, 8),
  (12, 'lowest easiness kept: 6 * 1.30 = 7.8', 'der Muell', 1.30, 2, 6,       4, 1.30, 3, 8),
  (13, 'wrong at the lowest easiness',        'Müll',      1.30, 3, 8,        2, 1.30, 0, 1),
  (14, 'wrong: 1.50 - 0.32 stops at 1.30',    'Müll',      1.50, 2, 6,        2, 1.30, 0, 1),
  (15, 'wrong after a long streak',           'Müll',      3.40, 9, 9999,     2, 3.08, 0, 1),
  (16, 'just below the cap: 14000 * 2.60',    'der Müll',  2.50, 6, 14000,    5, 2.60, 7, 36400),
  (17, 'over the cap: 30000 * 2.60',          'der Müll',  2.50, 8, 30000,    5, 2.60, 9, 36500),
  (18, 'the cap stays',                       'der Müll',  3.40, 9, 36500,    5, 3.50, 10, 36500);
grant select on cases to authenticated;

-- One word per case, so the states do not affect each other.
insert into auth.users (id, email) values ('77777777-7777-4777-8777-777777777777', 'answer-rules@example.com');
insert into public.word_sets (id, user_id, name)
values ('77777777-0000-4000-8000-000000000001', '77777777-7777-4777-8777-777777777777', 'Regeln');
create temporary table case_words as select n, gen_random_uuid() as word_id from cases;
grant select on case_words to authenticated;
insert into public.words (id, set_id, user_id, german, polish, position)
select word_id, '77777777-0000-4000-8000-000000000001', '77777777-7777-4777-8777-777777777777', 'der Müll', 'śmieci ' || n, n
from case_words;
insert into public.word_progress (
  word_id, user_id, set_id, easiness, repetitions, interval_days, due_on,
  first_answer_correct, wrong_count, answer_count, last_answered_at
)
select w.word_id, '77777777-7777-4777-8777-777777777777', '77777777-0000-4000-8000-000000000001',
  c.easiness, c.repetitions, c.interval_days, current_date, true, 0, 1, now() - interval '1 day'
from cases c join case_words w using (n)
where c.easiness is not null;

set local role authenticated;
set local request.jwt.claims = '{"sub": "77777777-7777-4777-8777-777777777777", "role": "authenticated"}';

create temporary table verdicts as
select c.n, r.quality, r.correct, r.due_on
from cases c
join case_words w using (n)
cross join lateral public.answer_word(
  '77777777-0000-4000-8000-000000000001', w.word_id, c.answer, case when c.easiness is null then 0 else 1 end
) r;

-- "Correct" means quality 3 or more everywhere: in the verdict, the first answer, the error count and the log.
select is(
  (v.quality, p.easiness, p.repetitions, p.interval_days, v.due_on,
    v.correct, p.first_answer_correct, p.wrong_count, a.correct)::text,
  (c.want_quality, c.want_easiness, c.want_repetitions, c.want_interval,
    (now() at time zone 'Europe/Warsaw')::date + c.want_interval,
    c.want_quality >= 3, c.easiness is not null or c.want_quality >= 3,
    case when c.want_quality < 3 then 1 else 0 end, c.want_quality >= 3)::text,
  'answer_word: ' || c.name
)
from cases c
join case_words w using (n)
join verdicts v using (n)
join public.word_progress p on p.word_id = w.word_id
join public.word_answers a on a.word_id = w.word_id
order by c.n;

-- The same cases without a learner, a set or a word.
reset role;
select is(
  (select (s.easiness, s.repetitions, s.interval_days)::text
   from public.sm2_next(c.want_quality, c.easiness, c.repetitions, c.interval_days) s),
  (c.want_easiness, c.want_repetitions, c.want_interval)::text,
  'sm2_next: ' || c.name
)
from cases c
order by c.n;

select is(public.answer_quality(a.answer, a.german), a.want::smallint, 'answer_quality: ' || a.name)
from (values
  ('exact',                        'der Hund',            'der Hund',   5),
  ('case and spaces',              '  DER   hund ',       'der Hund',   5),
  ('no-break space',               'der' || chr(160) || 'Hund', 'der Hund', 5),
  ('ü typed as u and a diaeresis', 'der Mu' || chr(776) || 'll', 'der Müll', 5),
  ('ss for ß',                     'die Strasse',         'die Straße', 4),
  ('ü where the word has ue',      'der Müll',            'der Muell',  4),
  ('u for ü',                      'der Mull',            'der Müll',   2),
  ('missing article',              'Hund',                'der Hund',   2),
  ('empty',                        '',                    'der Hund',   2)
) as a (name, answer, german, want);

-- Learners and visitors cannot call the rules directly.
select is(has_function_privilege(r, 'public.answer_quality(text, text)', 'execute')
  or has_function_privilege(r, 'public.sm2_next(smallint, numeric, integer, integer)', 'execute'), false, r || ' cannot call the rules')
from unnest(array['anon', 'authenticated']) as r;

select * from finish();
rollback;
