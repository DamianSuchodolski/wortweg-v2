<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwsza sesja powtórek na zestawie z terminami SM-2

- **Plan**: context/changes/first-review-session/plan.md
- **Scope**: Phases 1–4 of 4 (full plan)
- **Date**: 2026-12-22
- **Verdict**: NEEDS ATTENTION → po poprawkach APPROVED
- **Findings**: 0 critical, 3 warnings, 5 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kryteria automatyczne przechodzą lokalnie, w CI (PR #11) i na produkcji:

- `npx supabase test db`: 64 testy przed poprawkami, 68 po nich;
- lint, `astro check` i build;
- test dymny 38/38.

Kryteria ręczne mają dowody w historii sesji: przeglądarka, Firefox przez Playwright i zapytania SQL. Bezpieczeństwo:

- `answer_word` ma `search_path=''`, sprawdza `auth.uid()` i jednocześnie identyfikator słówka, `set_id` i `user_id`;
- `EXECUTE` jest odebrane rolom `public` i `anon`, a funkcjom pomocniczym także roli `authenticated`;
- tabele postępu mają tylko `SELECT`;
- `checkOrigin` jest włączone, a Astro escapuje wyjście.

## Findings

### F1 — Odstęp SM-2 bez limitu przepełnia integer

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261222212929_create_review_progress.sql (answer_word, odstęp)
- **Detail**: Ponowne odpowiadanie na to samo słówko (bez sprawdzania terminu) mnoży odstęp. Po 17 poprawnych odpowiedziach termin wypada w roku 2135122. Od 18. odpowiedzi funkcja kończy się błędem `integer out of range` i uczeń dostaje stronę błędu 500.
- **Fix**: `least(36500, round(...))` w nowej migracji, z testem pgTAP.
- **Decision**: FIXED — migracja 20261222215720_harden_answer_word.sql, test „interval is capped at 36500 days”.

### F2 — Podwójne kliknięcie „Sprawdź” ukrywa werdykt

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: answer_word (gałąź `applied = false`), src/pages/sets/[id]/session.astro
- **Detail**: Przeglądarka pokazuje odpowiedź na drugie wysłanie, czyli sam komunikat „Ta odpowiedź została już zapisana.”. Uczeń nie widzi, czy odpowiedział dobrze, ani poprawnej formy.
- **Fix**: Gałąź powtórki zwraca werdykt ostatniej zapisanej odpowiedzi (`correct`, `quality` z `word_answers`). Strona pokazuje werdykt z dopiskiem o już zapisanej odpowiedzi.
  - Strength: Działa bez JavaScriptu i dla każdego ponownego wysłania.
  - Tradeoff: Kolumny wyniku dla powtórki niosą teraz dane, a nie `null`.
  - Confidence: HIGH — test pgTAP i krok testu dymnego.
  - Blind spot: None significant.
- **Decision**: FIXED

### F3 — Odstępstwa od planu niezapisane w planie

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/first-review-session/plan.md
- **Detail**: W planie nie ma trzech zmian: blokady wiersza `words` zamiast zaślepki w `word_progress`, usunięcia `autofocus` (zakazuje go eslint jsx-a11y) i funkcji `hasWords()`. Wszystkie są uzasadnione. Poprawka górnego paska jest opisana tylko w commicie.
- **Fix**: Sekcja „Odstępstwa od planu” w plan.md.
- **Decision**: FIXED

### F4 — `answer_count` z formularza słabo walidowany

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/sets/[id]/session.astro (schemat zod)
- **Detail**: `z.coerce.number()` nie ma górnej granicy: 1e10 przechodzi i kończy się błędem PostgREST. Pusta wartość zamienia się na 0.
- **Fix**: Od 1 do 9 cyfr (`/^\d{1,9}$/`), bez zamiany pustej wartości.
- **Decision**: FIXED

### F5 — Gałąź powtórki zwraca niemiecką formę bez zapisu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: answer_word (gałąź `applied = false`)
- **Detail**: Wywołanie z niezgodnym licznikiem zwraca `expected` i niczego nie zapisuje. To nie jest wyciek przez granicę bezpieczeństwa, bo uczeń może odczytać własne `words`. Gwarancja „bez odpowiedzi przed odpowiedzią” dotyczy więc strony.
- **Fix**: Zapisane w planie (Odstępstwa).
- **Decision**: ACCEPTED

### F6 — `word_progress.set_id` może się rozjechać z `words.set_id` po S-08

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Architecture
- **Location**: create_review_progress.sql (`word_progress.set_id`)
- **Detail**: Dziś `words` nie ma prawa `UPDATE`, więc kolumna jest spójna. Gdy S-08 pozwoli przenosić lub edytować słówka, może przestać być.
- **Fix**: W S-08 klucz złożony `(word_id, set_id) → words(id, set_id)` albo polityka update, która nie pozwala zmienić `set_id` (razem z F9 z S-02).
- **Decision**: ACCEPTED (follow-up S-08)

### F7 — SM-2: odstęp z nową łatwością; błędne słówko wraca jutro

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: answer_word
- **Detail**: Część implementacji liczy odstęp ze starą łatwością (16 zamiast 17). Klasyczne SM-2 powtarza błędne słówko w tej samej sesji. Drugie to decyzja produktowa z planowania.
- **Fix**: Zapisane w planie (Odstępstwa) i w „What We're NOT Doing”.
- **Decision**: ACCEPTED

### F8 — Luki w testach: kolejność wklejeń i współbieżność

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: supabase/tests/review_session.test.sql
- **Detail**: Wszystkie słówka w teście mają ten sam `created_at`, więc kolejność między wklejeniami nie była sprawdzana. Współbieżności nie testuje żaden test. Rozumowanie: przy READ COMMITTED po zwolnieniu blokady kolejne zapytanie widzi zatwierdzony wiersz, więc drugie wywołanie dostaje `applied = false`.
- **Fix**: Test „earlier paste first among new words”. Współbieżność zostaje bez testu pgTAP.
- **Decision**: FIXED (kolejność); współbieżność ACCEPTED
