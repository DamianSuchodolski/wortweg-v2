<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy zestaw słówek

- **Plan**: context/changes/first-word-set/plan.md
- **Scope**: Phases 1–4 of 4 (full plan)
- **Date**: 2026-12-22
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Zakres: `f832f6c..origin/main` (scalenie PR #5, `f60eec1`). Sprawdzenia automatyczne uruchomione ponownie lokalnie na tym stanie: `eslint .` ✓, `npx astro check` ✓ (0 błędów), `npm run build` ✓, test dymny na buildzie produkcyjnym ✓ (18/18). CI na PR #5: ci ✓, smoke ✓.

Kroki ręczne 4.2–4.5 (migracja na produkcji, sprawdzenie produkcji, `wrangler tail`) są odhaczone na podstawie potwierdzenia autora; przegląd nie miał do nich dostępu.

Ustalenia z przeglądu fazy 2 (`impl-review-phase-2.md`) nie są tu powtarzane.

Uwaga: implementację i przegląd prowadził ten sam agent; dwie analizy cząstkowe wykonały osobne podagenty.

## Findings

### F1 — Kroki logowania w teście dymnym przechodzą także przy nieudanym logowaniu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:59, 64, 67
- **Detail**: Oczekiwanie `location: "/"` porównuje początek adresu, więc pasuje do każdego przekierowania, także do `/auth/signin?error=…`. Kroki „signin accepts correct password”, „signout clears session” i „signin accepts account B” przechodzą więc również wtedy, gdy logowanie się nie uda; błąd wychodzi dopiero krok później, pod mylącą nazwą. Wiersz 67 dodała ta zmiana, która dla tego samego problemu wprowadziła `locationIs`.
- **Fix**: Zamienić `location: "/"` na `locationIs: "/"` w tych trzech krokach.
- **Decision**: FIXED — `locationIs: "/"` w trzech krokach scripts/smoke.mjs

### F2 — Izolacja jest sprawdzana tylko przez stronę /sets

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke.mjs:69-74; src/lib/services/word-sets.ts:7-14
- **Detail**: Dziś krok izolacji jest rzetelny: serwis nie filtruje po `user_id`, więc przy wyłączonym RLS test pada (sprawdzone w fazie 3). Jeśli ktoś później doda w serwisie filtr po `user_id`, test będzie przechodził także przy wyłączonym RLS, a wiersze pozostaną czytelne bezpośrednio przez API bazy. Strona zapisu (wstawienie wiersza z cudzym `user_id`) nie jest testowana.
- **Fix**: Dopisać w komentarzu serwisu, że filtr po stronie aplikacji oślepiłby test dymny; bezpośredni test API bazy odłożyć do wycinka z większą liczbą tabel.
- **Decision**: FIXED — komentarz w src/lib/services/word-sets.ts; bezpośredni test API bazy odłożony

### F3 — Reguła nazwy w bazie jest luźniejsza niż walidacja w aplikacji

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261222163440_create_word_sets.sql:7
- **Detail**: `btrim(name)` w ograniczeniu usuwa tylko spacje, a zod `.trim()` wszystkie białe znaki. Przez formularz nic złego nie przejdzie, ale zalogowany użytkownik może bezpośrednio przez API bazy zapisać we własnym zestawie nazwę z samych tabulatorów. Dotyczy wyłącznie jego własnych danych.
- **Fix**: Zostawić; zaostrzyć ograniczenie nową migracją przy S-07 (zmiana nazwy zestawu), gdzie ta reguła i tak będzie ruszana.
- **Decision**: SKIPPED — do zaostrzenia przy S-07

### F4 — Zmiany spoza planu pochodzą z decyzji przeglądów

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: package.json:14; src/lib/services/word-sets.ts:19,29; src/pages/api/sets/index.ts:26-32; src/middleware.ts:18-20; scripts/smoke.mjs (locationIs); .gitattributes; eslint.config.js:85
- **Detail**: Poza planem doszły: skrypt `prepare`, logowanie błędów, `try/catch` wokół formularza, dokładniejsze dopasowanie chronionych tras (zmienia też `/dashboard`: `/dashboardx` nie jest już chronione), `locationIs`, `.gitattributes`, wyłączenie `.claude/` z ESLinta i poprawka `package-lock.json`. Każda wynika z Twojej decyzji w przeglądzie fazy 2 albo z naprawy CI; żadna nie narusza listy „What We're NOT Doing”.
- **Fix**: Bez zmian w kodzie; odnotowane w tym raporcie.
- **Decision**: ACCEPTED — odnotowane

### F5 — Zamknięcie zmiany nie jest jeszcze zacommitowane

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/first-word-set/plan.md (Progress, faza 4); context/changes/first-word-set/change.md; context/foundation/roadmap.md:44,92
- **Detail**: Odhaczenia 4.1–4.5 i status w `change.md` istnieją tylko lokalnie, na scalonej już gałęzi `feat/first-word-set`; wiersze fazy 4 nie mają SHA. W `roadmap.md` na `main` S-01 nadal ma status `in-progress` — na `done` zmienia go `/10x-archive`.
- **Fix**: Commit zamykający na nowej gałęzi od `main` (osobny mały PR), potem `/10x-archive first-word-set`.
- **Decision**: ACCEPTED — commit zamykający na nowej gałęzi od main, potem /10x-archive
