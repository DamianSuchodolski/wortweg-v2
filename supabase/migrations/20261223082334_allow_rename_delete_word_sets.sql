-- Renaming and deleting a learner's own word set (roadmap S-07, FR-005, FR-006).
-- Additive and backward compatible: the previously deployed code uses neither operation.

-- Only the name can change: a column grant keeps user_id and created_at out of reach of anyone who
-- calls the API directly with the public key.
grant update (name), delete on table public.word_sets to authenticated;

-- A learner renames only their own sets.
create policy "word_sets_update_own" on public.word_sets
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- A learner deletes only their own sets. Words, progress and answers go with the set through
-- "on delete cascade", which needs no delete privilege on those tables.
create policy "word_sets_delete_own" on public.word_sets
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
