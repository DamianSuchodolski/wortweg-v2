import type { Database } from "@/lib/database.types";

/** A learner's word set as shown in lists; ownership is enforced by row level security, not carried in the DTO. */
export type WordSet = Pick<Database["public"]["Tables"]["word_sets"]["Row"], "id" | "name" | "created_at">;

/** A word of a set as shown on the set page. */
export type Word = Pick<Database["public"]["Tables"]["words"]["Row"], "id" | "german" | "polish">;

/** A pasted line the parser accepted; values are trimmed with whitespace runs collapsed, case kept. */
export interface RecognizedLine {
  lineNumber: number;
  german: string;
  polish: string;
}

/** Why a pasted line was not saved; format reasons send the line back to the text field, duplicates do not. */
export type RejectionReason =
  | "brak średnika"
  | "za dużo średników"
  | "brak słówka niemieckiego"
  | "brak tłumaczenia"
  | "za długie (ponad 100 znaków)"
  | "powtórzone na liście"
  | "już jest w zestawie";

/** A pasted line that was not saved, with its original text. */
export interface RejectedLine {
  lineNumber: number;
  text: string;
  reason: RejectionReason;
}

/**
 * Next question of a review session (`session_next`); word fields are null when nothing is left for today.
 * `new_count` is what is left of today's pool of new words, not all words without an answer.
 */
export interface SessionNext {
  word_id: string | null;
  polish: string | null;
  answer_count: number | null;
  due_count: number;
  new_count: number;
}

/** Verdict of `answer_word`; `applied` is false for a repeated submission (correct and quality are then null). */
export interface AnswerResult {
  applied: boolean;
  correct: boolean | null;
  quality: number | null;
  expected: string;
  due_on: string | null;
}

/** Progress counts of a set (`set_progress`); "start" and "teraz" are shares of `answered_count`. */
export type SetProgress = Database["public"]["Functions"]["set_progress"]["Returns"][number];
