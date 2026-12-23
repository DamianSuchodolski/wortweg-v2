import type { RecognizedLine, RejectedLine, RejectionReason } from "@/types";

/** Most non-empty lines one paste may contain; a longer paste is refused as a whole. */
export const MAX_LINES = 200;
/** Most characters one side of a pair may have after whitespace normalisation (database check: 100). */
export const MAX_SIDE_LENGTH = 100;
/** Most characters the pasted text may have; bounds the work done per request. */
export const MAX_TEXT_LENGTH = 50_000;

const PAIR_KEY_SEPARATOR = "\u001f";

/** Reasons that mean the line itself must be corrected; it goes back to the text field after saving. */
const FORMAT_REASONS: readonly RejectionReason[] = [
  "brak średnika",
  "za dużo średników",
  "brak słówka niemieckiego",
  "brak tłumaczenia",
  "za długie (ponad 100 znaków)",
];

export interface ParsedWordList {
  recognized: RecognizedLine[];
  rejected: RejectedLine[];
  /** More than MAX_LINES non-empty lines: nothing was parsed. */
  tooManyLines: boolean;
}

/** Splits pasted text into lines; line N of the result is line N of the original text. */
export function splitLines(text: string): string[] {
  return text.split(/\r?\n/);
}

/**
 * Turns control characters into spaces (so the chr(31) pair separator cannot occur inside a side), collapses
 * every whitespace run to one space, then trims; case is kept.
 */
export function normalizeSide(value: string): string {
  return value
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalised pair, the same as the generated column words.pair_key:
 * lower(btrim(regexp_replace(x, '\s+', ' ', 'g'))) for both sides, joined with chr(31).
 */
export function pairKey(german: string, polish: string): string {
  return `${normalizeSide(german).toLowerCase()}${PAIR_KEY_SEPARATOR}${normalizeSide(polish).toLowerCase()}`;
}

/** True when the line was rejected for its format, false for a duplicate. */
export function isFormatRejection(reason: RejectionReason): boolean {
  return FORMAT_REASONS.includes(reason);
}

/** Length in characters as Postgres char_length counts them (code points, not UTF-16 units). */
export function charLength(value: string): number {
  return Array.from(value).length;
}

/**
 * Turns a pasted "niemieckie ; polskie" list into recognized and rejected lines.
 * Pure: no database, no Astro, so it can be unit tested on its own.
 */
export function parseWordList(text: string): ParsedWordList {
  const lines = splitLines(text);
  const nonEmptyCount = lines.filter((line) => line.trim() !== "").length;
  if (nonEmptyCount > MAX_LINES) {
    return { recognized: [], rejected: [], tooManyLines: true };
  }

  const recognized: RecognizedLine[] = [];
  const rejected: RejectedLine[] = [];
  const seenPairs = new Set<string>();

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (line.trim() === "") {
      return;
    }
    const reject = (reason: RejectionReason) => rejected.push({ lineNumber, text: line, reason });

    const parts = line.split(";");
    if (parts.length < 2) {
      reject("brak średnika");
      return;
    }
    if (parts.length > 2) {
      reject("za dużo średników");
      return;
    }

    const german = normalizeSide(parts[0]);
    const polish = normalizeSide(parts[1]);
    if (german === "") {
      reject("brak słówka niemieckiego");
      return;
    }
    if (polish === "") {
      reject("brak tłumaczenia");
      return;
    }
    if (charLength(german) > MAX_SIDE_LENGTH || charLength(polish) > MAX_SIDE_LENGTH) {
      reject("za długie (ponad 100 znaków)");
      return;
    }

    const key = pairKey(german, polish);
    if (seenPairs.has(key)) {
      reject("powtórzone na liście");
      return;
    }
    seenPairs.add(key);
    recognized.push({ lineNumber, german, polish });
  });

  return { recognized, rejected, tooManyLines: false };
}
