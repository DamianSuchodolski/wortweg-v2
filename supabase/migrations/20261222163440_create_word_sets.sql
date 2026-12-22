-- Word sets owned by a learner (roadmap S-01, FR-004).
-- Additive and backward compatible: the previously deployed code does not read this table.

create table public.word_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null constraint word_sets_name_length check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create index word_sets_user_id_created_at_idx on public.word_sets (user_id, created_at desc);

alter table public.word_sets enable row level security;

-- Grants are explicit so that local and production databases behave the same
-- regardless of the default privileges of the public schema.
revoke all on table public.word_sets from anon, authenticated;
grant select, insert on table public.word_sets to authenticated;

-- A learner reads only their own sets.
create policy "word_sets_select_own" on public.word_sets
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- A learner creates sets only for themselves.
create policy "word_sets_insert_own" on public.word_sets
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- No update or delete policies yet: renaming and deleting a set arrive with roadmap S-07.
