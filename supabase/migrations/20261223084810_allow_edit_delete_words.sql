-- Correcting and deleting a learner's own word (roadmap S-08, FR-009, FR-010).
-- Additive and backward compatible: the previously deployed code uses neither operation.

-- Only the two sides of the pair can change. The column grant keeps set_id out of reach, so a word never
-- moves to another set and word_progress.set_id always matches it; user_id and the rest stay fixed too.
grant update (german, polish), delete on table public.words to authenticated;

-- A learner corrects only their own words. Progress hangs on the word id and is not touched.
create policy "words_update_own" on public.words
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- A learner deletes only their own words. Progress and answers go with the word through "on delete cascade".
create policy "words_delete_own" on public.words
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
