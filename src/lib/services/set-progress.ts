import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { SetProgress } from "@/types";

type Client = SupabaseClient<Database>;

// The rule for "start" and "teraz" lives in the database function set_progress and is checked by
// supabase/tests/set_progress.test.sql. As in words.ts, nothing here filters by user_id: row level
// security decides which words are counted.

/** Progress counts of a set; a set that is missing or belongs to someone else gives zeros. */
export async function getSetProgress(
  supabase: Client,
  setId: string,
): Promise<{ data: SetProgress | null; error: string | null }> {
  const { data, error } = await supabase.rpc("set_progress", { p_set_id: setId }).single();

  if (error) {
    // The learner sees a generic message; the real cause must reach Workers Logs.
    // eslint-disable-next-line no-console
    console.error("set_progress failed", error);
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

/** Whole percent of `answered`; 0 and 100 are kept for "none" and "all", so 199 of 200 is 99, not 100. */
export function progressPercent(count: number, answered: number): number {
  if (count <= 0) return 0;
  if (count >= answered) return 100;
  return Math.min(99, Math.max(1, Math.round((100 * count) / answered)));
}
