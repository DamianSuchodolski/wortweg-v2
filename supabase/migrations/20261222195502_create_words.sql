-- Words of a learner's word set, added by pasting a list (roadmap S-02, FR-007, FR-008).
-- Additive and backward compatible: the previously deployed code does not read this table.

create table public.words (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.word_sets (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  german text not null constraint words_german_length check (char_length(btrim(german)) between 1 and 100),
  polish text not null constraint words_polish_length check (char_length(btrim(polish)) between 1 and 100),
  -- Line order within one paste; all rows of one insert share created_at (now() is per transaction).
  position integer not null constraint words_position_non_negative check (position >= 0),
  created_at timestamptz not null default now(),
  -- Normalised pair used to reject duplicates: whitespace runs collapsed first, then trimmed, then
  -- lowercased. btrim() runs after the collapse because it only strips ASCII spaces, not tabs or
  -- no-break spaces. chr(31) cannot be typed into the form, so it cannot occur inside either side.
  pair_key text generated always as (
    lower(btrim(regexp_replace(german, '\s+', ' ', 'g')))
    || chr(31)
    || lower(btrim(regexp_replace(polish, '\s+', ' ', 'g')))
  ) stored
);

-- Arbiter for "insert ... on conflict (set_id, pair_key) do nothing": a double click or a resubmitted
-- form cannot store the same pair twice.
create unique index words_set_id_pair_key_key on public.words (set_id, pair_key);
create index words_set_id_created_at_position_idx on public.words (set_id, created_at, position);

alter table public.words enable row level security;

-- Grants are explicit so that local and production databases behave the same
-- regardless of the default privileges of the public schema.
revoke all on table public.words from anon, authenticated;
grant select, insert on table public.words to authenticated;

-- A learner reads only their own words.
create policy "words_select_own" on public.words
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- A learner adds words only for themselves and only to a set they own: checking user_id alone would
-- let anyone with the public key add words to another learner's set.
create policy "words_insert_own_set" on public.words
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.word_sets s
      where s.id = set_id
        and s.user_id = (select auth.uid())
    )
  );

-- No update or delete policies yet: editing and deleting a word arrive with roadmap S-08.
