import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { WordSet } from "@/types";

type Client = SupabaseClient<Database>;

// Neither function passes or filters by user_id on purpose: the database sets the owner
// (column default auth.uid()) and row level security decides which rows a learner can see.

export async function listWordSets(supabase: Client): Promise<{ data: WordSet[]; error: string | null }> {
  const { data, error } = await supabase
    .from("word_sets")
    .select("id, name, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }
  return { data, error: null };
}

export async function createWordSet(supabase: Client, name: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("word_sets").insert({ name });
  return { error: error ? error.message : null };
}
