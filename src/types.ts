import type { Database } from "@/lib/database.types";

/** A learner's word set as shown in lists; ownership is enforced by row level security, not carried in the DTO. */
export type WordSet = Pick<Database["public"]["Tables"]["word_sets"]["Row"], "id" | "name" | "created_at">;
