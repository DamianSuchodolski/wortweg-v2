import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { AnswerResult, SessionNext } from "@/types";

type Client = SupabaseClient<Database>;

// Grading, SM-2 and saving happen in the database function answer_word, in one transaction; the learner
// has no write access to the progress tables. As in words.ts, nothing here filters by user_id: the
// functions use auth.uid() and row level security, and scripts/smoke.mjs checks isolation through the page.

/** PostgREST error code raised by answer_word for a word that is missing or not the learner's. */
const WORD_NOT_FOUND = "P0002";

/** Next question of the session on a set, with the due and new counters; never includes the German form. */
export async function getSessionNext(
  supabase: Client,
  setId: string,
): Promise<{ data: SessionNext | null; error: string | null }> {
  const { data, error } = await supabase.rpc("session_next", { p_set_id: setId }).single();

  if (error) {
    // The learner sees a generic message; the real cause must reach Workers Logs.
    // eslint-disable-next-line no-console
    console.error("session_next failed", error);
    return { data: null, error: error.message };
  }
  // Generated types mark every returned column as non-null; the word fields are null when nothing is left.
  return { data, error: null };
}

/** Grades the answer and schedules the next review; `applied` is false for a repeated submission. */
export async function answerWord(
  supabase: Client,
  input: { setId: string; wordId: string; answer: string; answerCount: number },
): Promise<{ data: AnswerResult | null; error: string | null; notFound: boolean }> {
  const { data, error } = await supabase
    .rpc("answer_word", {
      p_set_id: input.setId,
      p_word_id: input.wordId,
      p_answer: input.answer,
      p_answer_count: input.answerCount,
    })
    .single();

  if (error) {
    // A word of another learner is an ordinary 404, not a failure worth logging (PostgREST sends it as 500).
    if (error.code === WORD_NOT_FOUND) {
      return { data: null, error: null, notFound: true };
    }
    // eslint-disable-next-line no-console
    console.error("answer_word failed", error);
    return { data: null, error: error.message, notFound: false };
  }
  return { data, error: null, notFound: false };
}
