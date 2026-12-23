import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/database.types";
import type { WordSet } from "@/types";

type Client = SupabaseClient<Database>;

// No function here passes or filters by user_id on purpose: the database sets the owner
// (column default auth.uid()) and row level security decides which rows a learner can see.
// Keep it that way: scripts/smoke.mjs checks isolation through the /sets page, so a user_id filter
// added here would let that check pass even with row level security switched off.

export const NAME_REQUIRED = "Podaj nazwę zestawu.";

/** The rule for a set name, shared by creating and renaming; the database repeats it as a check constraint. */
export const wordSetNameSchema = z.object({
  name: z
    .string({ error: NAME_REQUIRED })
    .trim()
    .min(1, NAME_REQUIRED)
    .max(100, "Nazwa zestawu może mieć najwyżej 100 znaków."),
});

export async function listWordSets(supabase: Client): Promise<{ data: WordSet[]; error: string | null }> {
  const { data, error } = await supabase
    .from("word_sets")
    .select("id, name, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    // The learner sees a generic message; the real cause must reach Workers Logs.
    // eslint-disable-next-line no-console
    console.error("word_sets: list failed", error);
    return { data: [], error: error.message };
  }
  return { data, error: null };
}

export async function createWordSet(supabase: Client, name: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("word_sets").insert({ name });
  if (error) {
    // eslint-disable-next-line no-console
    console.error("word_sets: create failed", error);
    return { error: error.message };
  }
  return { error: null };
}

// Row level security turns a change to a missing or someone else's set into "no rows", not an error, so both
// functions below ask for the id back: `found: false` means nothing was changed.

export async function renameWordSet(
  supabase: Client,
  id: string,
  name: string,
): Promise<{ found: boolean; error: string | null }> {
  const { data, error } = await supabase.from("word_sets").update({ name }).eq("id", id).select("id");
  if (error) {
    // eslint-disable-next-line no-console
    console.error("word_sets: rename failed", error);
    return { found: false, error: error.message };
  }
  return { found: data.length > 0, error: null };
}

/** Deletes the set; its words, progress and answers go with it through foreign keys. */
export async function deleteWordSet(supabase: Client, id: string): Promise<{ found: boolean; error: string | null }> {
  const { data, error } = await supabase.from("word_sets").delete().eq("id", id).select("id");
  if (error) {
    // eslint-disable-next-line no-console
    console.error("word_sets: delete failed", error);
    return { found: false, error: error.message };
  }
  return { found: data.length > 0, error: null };
}
