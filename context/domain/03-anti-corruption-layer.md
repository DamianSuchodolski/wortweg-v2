---
title: "Warstwa odgradzająca Supabase"
created: 2026-12-23
type: refactor-plan
---

# Warstwa odgradzająca Supabase

Projekt, nie wdrożenie.

## 1. Która zależność przecieka

| Zależność          | Pliki, które ją znają | Koszt wymiany                            | Ocena               |
| ------------------ | --------------------- | ---------------------------------------- | ------------------- |
| **Supabase**       | **19** w 4 warstwach  | wysoki                                   | największy przeciek |
| `astro:env/server` | konfiguracja i klient | niski                                    | w porządku          |
| Wzór SM-2          | tylko baza            | niski po planie `refactor-opportunities` | w porządku          |

Dokumenty **nie obiecują**, że Supabase da się wymienić (szukano „wymienial” i „dostawc” w `context/foundation/`). Reguły i bezpieczeństwo celowo żyją w jego bazie. Celem nie jest więc wymiana dostawcy, tylko jedno miejsce na błędy i kształt danych.

## 2. Kto go zna

| Co wie                          | Gdzie                                                                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Pakiet `@supabase/*` (6 plików) | `src/lib/supabase.ts:1`, `src/env.d.ts:3`, cztery serwisy w `src/lib/services/` (wiersz 1)                                                   |
| Tworzenie klienta (12 plików)   | `src/middleware.ts:9`; `src/pages/api/auth/` 3 pliki; `src/pages/api/sets/` 3 pliki; `src/pages/sets/` 5 stron                               |
| Kody błędów (3 pliki)           | `src/lib/services/review-session.ts:12` (`P0002`), `src/lib/services/words.ts:155` (`23505`), `src/lib/auth-rules.ts:33-43` (kody logowania) |
| Logowanie (4 pliki)             | `src/middleware.ts:14`, `signin.ts:22`, `signout.ts:7`, `signup.ts:26` w `src/pages/api/auth/`                                               |

Razem 19 różnych plików, bo część występuje w kilku wierszach.

**Co działa dobrze:** zapytania do tabel i funkcji są tylko w serwisach. Żaden komponent React nie zna Supabase, więc nie trafia on do przeglądarki. Kody bazy są tłumaczone w serwisach, a nie na stronach.

**Co przecieka:**

1. Dwanaście plików samo tworzy klienta i powtarza sprawdzenie „baza nie jest skonfigurowana”.
2. Strony dostają nazwy kolumn: `due_on`, `word_id`, `answer_count` (`src/types.ts:37-52`).
3. `src/env.d.ts:3` przekazuje dalej cały obiekt użytkownika z biblioteki, choć aplikacja sprawdza tylko, czy ktoś jest zalogowany.

## 3. Projekt

```ts
// src/lib/domain/study.ts: słowa ze słownika, bez biblioteki
interface Question {
  wordId: string;
  polish: string;
  answerCount: number;
}
interface StudyDay {
  question: Question | null;
  dueToday: number;
  newLeftToday: number;
}
type AnswerOutcome =
  | { kind: "graded"; correct: boolean; expected: string; nextReview: string }
  | { kind: "wordNotFound" }
  | { kind: "failed" };

// Wąski port: tyle, ile potrzebuje strona sesji
interface StudyStore {
  today(setId: string): Promise<StudyDay | null>;
  answer(setId: string, question: Pick<Question, "wordId" | "answerCount">, text: string): Promise<AnswerOutcome>;
}

// src/lib/supabase/study-store.ts: jedyne miejsce z rpc(), P0002 i due_on
function createStudyStore(client: SupabaseClient<Database>): StudyStore;
```

`src/middleware.ts` tworzy klienta raz na żądanie i wkłada gotowe magazyny do `Astro.locals`. Strona pisze `Astro.locals.study.today(id)`. Zestawy i słówka dostają taki sam port `WordSetStore`, a logowanie `Auth`.

**Rozstrzygnięcie o kontrakcie biblioteki:** Supabase odświeża sesję, zapisując ciasteczka w trakcie odpowiedzi. Klient musi więc powstać w `middleware.ts`, przed wysłaniem strony, i być jeden na żądanie. Ta wiedza zostaje w adapterze.

## 4. Przed i po

| Miejsce                                | Dziś                                     | Po zmianie                     |
| -------------------------------------- | ---------------------------------------- | ------------------------------ |
| 5 stron i 3 adresy zestawów            | tworzą klienta i sprawdzają konfigurację | biorą magazyn z `Astro.locals` |
| `signin.ts`, `signup.ts`, `signout.ts` | wołają `supabase.auth`                   | wołają port `Auth`             |
| Strona sesji                           | czyta `verdict.due_on`                   | czyta `outcome.nextReview`     |
| `src/env.d.ts`                         | typ `User` z biblioteki                  | `{ id: string } \| null`       |
| Kody `P0002`, `23505`, kody logowania  | trzy pliki                               | adapter                        |

**Dowód izolacji:** zmiana biblioteki dotknie tylko `src/lib/supabase/`. Strony, adresy API i komponenty zostają. Tabele, polityki i funkcje w bazie to osobna sprawa: ta warstwa ich nie odgradza.

**Gotowe, gdy** `grep -rlE "@supabase|createClient\(|supabase\.auth|P0002|23505" src` pokazuje tylko pliki w `src/lib/supabase/` i `src/middleware.ts`.

## 5. Fazy i zalecenie

1. Klient tworzony raz, w `middleware.ts`. Znika jedenaście powtórzeń, zachowanie bez zmian.
2. Port `StudyStore` i strona sesji.
3. Porty zestawów, słówek i logowania.
4. Reguła ESLint: import `@supabase/*` tylko w `src/lib/supabase/`.

**Zalecenie:** teraz co najwyżej faza 1. Wszystkie zapytania są już w czterech serwisach, więc pełna warstwa dziś dodałaby więcej kodu, niż uprościła. Fazy 2–4 mają sens przy testach jednostkowych stron albo przy drugiej roli.
