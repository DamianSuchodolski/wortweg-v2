# Dzienna pula nowych słówek — plan implementacji

## Overview

Sesja podaje najwyżej 10 nowych słówek dziennie z każdego zestawu, obok powtórek zaplanowanych na dziś (roadmapa S-05; PRD US-01, FR-011). To ostatni wycinek kamienia milowego.

## Current State Analysis

- `session_next` podaje powtórki na dziś, a potem wszystkie słówka bez odpowiedzi. Lista 100 słówek trafia w całości do pierwszej sesji, a następnego dnia wraca jako 100 powtórek.
- `new_count` to liczba wszystkich słówek bez odpowiedzi; strona sesji pokazuje ją jako „Nowe”.
- Pierwsza odpowiedź na słówko nie ma własnej kolumny, ale jest w dzienniku `word_answers` (indeks `(word_id, answered_at)`).
- Dzień to data w Polsce: tak liczą `answer_word` i `session_next`.
- `set_progress` podaje liczbę wszystkich słówek i tych z odpowiedzią; ekran końca sesji już ją wczytuje.

## Desired End State

- W zestawie z 25 nowymi słówkami uczeń dostaje dziś 10, jutro kolejne 10, a pojutrze 5. Powtórki nie zużywają puli.
- Licznik w sesji pokazuje, ile nowych słówek zostało na dziś.
- Po wyczerpaniu puli ekran końca mówi, że nowe słówka czekają do jutra i ile ich jest.
- Puli nie da się zmienić.

### Key Discoveries:

- Zmiana mieści się w `session_next` bez zmiany sygnatury, tabel i uprawnień: poprzednia wersja aplikacji działa z nową funkcją.
- Słówko zużywa pulę w dniu pierwszej odpowiedzi, także błędnej. Rozpoznaje je brak wpisu w dzienniku sprzed dzisiejszej północy.
- Pomiar na 2000 słówek i 12 000 odpowiedzi: 2,0–2,6 ms, tyle co dotąd.

## What We're NOT Doing

- Ustawiania wielkości puli i dobierania kolejnych porcji (PRD, Non-Goals).
- Pilnowania puli w `answer_word`: obejść ją może tylko ręcznie spreparowane żądanie i dotyczy to wyłącznie nauki tego ucznia.
- Limitu dziennych powtórek.
- Wspólnej puli dla konta.

## Implementation Approach

Reguła zostaje w jednym miejscu, w funkcji bazy. Strona sesji tylko ją opisuje i nie powtarza liczby 10.

## Critical Implementation Details

- **Usunięte słówko:** usunięcie kasuje jego odpowiedzi, więc zwalnia miejsce w dzisiejszej puli. Dzięki temu poprawienie listy przez usunięcie i ponowne wklejenie nie zabiera nauki.

## Phase 1: Reguła w bazie

### Overview

`session_next` podaje nowe słówka tylko w granicach puli.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_limit_daily_new_words.sql`

**Intent**: Ograniczyć nowe słówka do 10 na zestaw i dzień.

**Contract**: `create or replace function public.session_next(p_set_id uuid)` z tą samą sygnaturą, `security invoker` i pustym `search_path`. `new_count` = mniejsza z liczb: słówka bez odpowiedzi, 10 minus słówka z pierwszą odpowiedzią dzisiaj (nie mniej niż 0). Nowe słówko tylko przy `new_count > 0`. Kolejność bez zmian.

#### 2. Testy pgTAP

**File**: `supabase/tests/daily_new_words.test.sql`

**Intent**: Przypiąć regułę dnia, zestawu i konta.

**Contract**: 25 słówek: 10, potem 10, potem reszta; błędna odpowiedź też zużywa pulę; drugi zestaw ma własną; powtórki jej nie zużywają; granica o północy w Polsce co do minuty; usunięcie zwalnia miejsce; drugie konto nie widzi nic.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą: `npx supabase test db`

#### Manual Verification:

- Nowe testy są czerwone na poprzedniej wersji funkcji
- Uprawnienia funkcji bez zmian: `authenticated` tak, `anon` nie

---

## Phase 2: Strona sesji

### Overview

Uczeń wie, ile zostało na dziś i kiedy będzie reszta.

### Changes Required:

#### 1. Sesja

**File**: `src/pages/sets/[id]/session.astro`, `src/types.ts`

**Intent**: Opisać pulę bez liczby 10 w kodzie strony.

**Contract**: Licznik „Powtórki na dziś: X · Nowe na dziś: Y”. Koniec sesji, gdy zostały słówka bez odpowiedzi: „Dzienna pula nowych słówek jest wykorzystana. Jutro czekają kolejne (zostało: N).”; w przeciwnym razie obecny tekst. Gdy postępu nie da się wczytać — obecny tekst.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Sesja na 12 słówkach kończy się po 10 z informacją o 2 pozostałych; ekran czytelny przy 375 px w Chromium i Firefoksie

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny przechodzi całą pulę oczami ucznia.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-05 testem lokalnie, w CI i na produkcji.

**Contract**: Konto B wkleja 12 słówek do swojego zestawu; sesja pokazuje 10 nowych na dziś; po 10 odpowiedziach nie ma pytania, a ekran mówi o 2 pozostałych.

#### 2. Dokumentacja

**File**: `README.md`, `context/foundation/prd.md`, `context/foundation/roadmap.md`

**Intent**: Zapisać rozstrzygnięcie pytania o wielkość puli.

**Contract**: README: pula w opisie sesji i `session_next`. PRD, Open Questions 2: 10 dziennie na zestaw, bez możliwości zmiany.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`

---

## Phase 4: Wydanie

### Overview

Najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request, migracja i scalenie

**File**: gałąź `feat/daily-new-word-pool`

**Intent**: Reguła działa, zanim opisze ją strona.

**Contract**: Przegląd implementacji; PR z zielonymi `ci` i `smoke`; `npx supabase db push --linked --dry-run` (tylko ta migracja), potem `db push`; scalenie; po minucie test dymny przy `wrangler tail`; usunięcie kont testowych.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `limit_daily_new_words`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie
- Test dymny przechodzi na produkcji, a log Workera nie ma błędów
- Konta testowe z przebiegu na produkcji są usunięte

---

## Testing Strategy

- **Baza:** `supabase/tests/daily_new_words.test.sql` — reguła dnia, zestawu i konta.
- **Przepływ:** `scripts/smoke.mjs` — cała pula.
- **Ręcznie:** ekrany sesji przy 375 px.

## Migration Notes

Migracja podmienia jedną funkcję, dane bez zmian. Wycofanie: nowa migracja z treścią funkcji z `20261222212929_create_review_progress.sql`.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-05); PRD: US-01, FR-011
- Wzorzec testów: `supabase/tests/review_session.test.sql`

## Odstępstwa od planu

- Brak zmian zakresu. Po przeglądzie test bazy liczy dni w czasie polskim, bo przy zmianie czasu dawałby fałszywy błąd przez godzinę w roku.
- **Wydanie (2026-12-23):** migracja na produkcji przed scaleniem, funkcja identyczna z lokalną. Test dymny minutę po wdrożeniu: 89/89, 49 żądań w logu bez błędów. Konta testowe usunięte.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Reguła w bazie

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 4b3637a
- [x] 1.2 Testy bazy przechodzą: `npx supabase test db` — 4b3637a

#### Manual

- [x] 1.3 Nowe testy są czerwone na poprzedniej wersji funkcji — 4b3637a
- [x] 1.4 Uprawnienia funkcji bez zmian: `authenticated` tak, `anon` nie — 4b3637a

### Phase 2: Strona sesji

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 626a2a5
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 626a2a5
- [x] 2.3 Build przechodzi: `npm run build` — 626a2a5

#### Manual

- [x] 2.4 Sesja na 12 słówkach kończy się po 10 z informacją o 2 pozostałych; ekran czytelny przy 375 px w Chromium i Firefoksie — 626a2a5

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — 1fc9dca
- [x] 3.2 Testy bazy przechodzą: `npx supabase test db` — 1fc9dca
- [x] 3.3 Lint przechodzi: `npm run lint` — 1fc9dca

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks` — bf06c69

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `limit_daily_new_words`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie — bf06c69
- [x] 4.3 Test dymny przechodzi na produkcji, a log Workera nie ma błędów — bf06c69
- [x] 4.4 Konta testowe z przebiegu na produkcji są usunięte — bf06c69
