<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Dzienna pula nowych słówek

- **Plan**: `context/changes/daily-new-word-pool/plan.md`
- **Scope**: Phases 1–3 of 4 (przed migracją na produkcji i scaleniem)
- **Date**: 2026-12-23
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 1 observation

Przegląd wykonał niezależny subagent. Sprawdził regułę w 10 momentach, w tym w obu dniach zmiany czasu i o północy, oraz zepsuł funkcję na cztery sposoby: za każdym razem testy były czerwone. Czas na 2000 słówek przy 570 000 odpowiedzi w bazie: 5–8 ms.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Findings

### F1 — Test bazy pada przez godzinę w dniu zmiany czasu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `supabase/tests/daily_new_words.test.sql` (`days_pass`)
- **Detail**: Test cofał czas o 24 godziny w UTC, a jesienny dzień ma 25 godzin. Funkcja liczy poprawnie, myli się tylko test.
- **Fix**: `set local timezone = 'Europe/Warsaw'`.
- **Decision**: FIXED

### F2 — Test dymny o północy

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `scripts/smoke.mjs`
- **Detail**: Jeśli północ w Polsce wypadnie w ciągu tych kilku sekund, pula się odnowi i test pokaże fałszywy błąd.
- **Fix**: Powtórzenie testu.
- **Decision**: ACCEPTED
