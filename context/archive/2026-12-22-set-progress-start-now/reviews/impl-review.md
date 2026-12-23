<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Postęp zestawu jako „start” i „teraz”

- **Plan**: context/changes/set-progress-start-now/plan.md
- **Scope**: Fazy 1–3 z 4 (kod); wydanie opisuje sekcja „Pomiar czasu procesora” i Progress w planie
- **Date**: 2026-12-23
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 5 observations

Przegląd zrobił jeden niezależny sub-agent (zgodność z planem oraz bezpieczeństwo i wzorce razem, bo zmiana jest mała), przed scaleniem PR #13. Poprawki F1–F3 weszły do tego samego PR.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Findings

### F1 — Akapit w README rozrywa opis testów bazy

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: README.md, „Database tests”
- **Detail**: Opis „start” i „teraz” stał między poleceniem a zdaniem „It needs the local Supabase running”, więc „It” wskazywało na postęp.
- **Fix**: Akapit przed poleceniem.
- **Decision**: FIXED

### F2 — Łączenie po `word_id` bez testu

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: supabase/tests/set_progress.test.sql
- **Detail**: Plan wymaga wyboru słówek po `words.set_id`. Warunek dodany na `word_progress.set_id` przeszedłby wszystkie testy, a po S-08 przeniesione słówka wyglądałyby na nieodpowiedziane.
- **Fix**: Test z rozjechanym `word_progress.set_id`.
- **Decision**: FIXED

### F3 — Test dymny nie odróżnia „start” od „teraz”

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs
- **Detail**: Obie wartości wynosiły 3 z 4, więc zamiana wartości w komponencie przeszłaby niezauważona.
- **Fix**: Dodatkowy błąd na słówku z poprawną pierwszą odpowiedzią; „start” zostaje 75% (3 z 4), „teraz” spada do 50% (2 z 4), sprawdzane razem z etykietami.
- **Decision**: FIXED

### F4 — Kroki 404 konta B nie dowodzą izolacji funkcji

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs
- **Detail**: Konto B dostaje 404 już przy odczycie zestawu, zanim strona zawoła `set_progress`. Izolację samej funkcji sprawdza `rls.test.sql`.
- **Fix**: Bez zmian.
- **Decision**: ACCEPTED

### F5 — „Odśwież stronę” po zapisie formularza

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/SetProgress.astro
- **Detail**: Gdy po zapisie słówek zawiedzie tylko odczyt postępu, odświeżenie wyśle formularz ponownie. Indeks unikalny nie dopuści duplikatów, ale raport pokaże 0 zapisanych. Tak samo działa istniejący komunikat o liście słówek.
- **Fix**: Bez zmian; ewentualnie razem z pozostałymi komunikatami strony.
- **Decision**: ACCEPTED

## Kontrola testów

Na lokalnej bazie: reguła bez warunku „brak błędu od poprawnej pierwszej odpowiedzi” daje czerwone 5 testów pgTAP i 2 kroki testu dymnego; odebranie `EXECUTE` daje czerwone 3 kroki, a strona zostaje z kodem 200 i komunikatem. Po przywróceniu wszystko zielone (88 testów pgTAP, 41 kroków testu dymnego).
