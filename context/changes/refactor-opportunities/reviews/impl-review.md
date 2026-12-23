<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Ocena i SM-2 poza `answer_word`

- **Plan**: `context/changes/refactor-opportunities/plan.md`
- **Scope**: Phase 1–2 of 3 (bez wydania)
- **Date**: 2026-12-23
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 2 observations

Przegląd zrobił osobny agent AI, który nie pisał ani planu, ani kodu.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Sprawdzone

- 6000 par wywołań starej i nowej funkcji: 0 różnic w wynikach, błędach i zapisanych danych. Wśród danych były puste odpowiedzi, twarde spacje, rozłożone umlauty, 200 i 201 znaków, złe liczniki i powtórzenia.
- 59 346 stanów SM-2: 0 różnic.
- W treści `answer_word` zmienił się tylko blok oceny i terminu, dwie zmienne i komentarz.
- Uprawnienia i `search_path` bez zmian; nowych funkcji uczeń nie wywoła.
- Testy bazy 203/203, lint, typy, build, test dymny 89/89, przeglądarka 7/7.

Nie sprawdzano produkcji ani dwóch prawdziwie równoczesnych sesji.

## Findings

### F1 — Próg „poprawna od 3” bez testu w zapisanych danych

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `supabase/tests/answer_rules.test.sql`
- **Detail**: Po celowym zepsuciu pierwszej odpowiedzi, licznika błędów albo dziennika dla jakości 4 testy zostawały zielone. Skutkiem byłby zły „start”.
- **Fix**: Tabela przypadków porównuje też werdykt, pierwszą odpowiedź, licznik błędów i wpis w dzienniku.
- **Decision**: FIXED; trzy celowe błędy dają teraz czerwony test

### F2 — Test uprawnień przechodził z niewłaściwego powodu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `supabase/tests/rls.test.sql`
- **Detail**: Po omyłkowym nadaniu prawa do `answer_quality` błąd 42501 zgłaszała funkcja wewnętrzna, więc test tego nie widział. Wykrywał to tylko drugi plik testów.
- **Fix**: Test sprawdza pełny komunikat z nazwą funkcji.
- **Decision**: FIXED

### F3 — Mapa projektu wskazywała starą migrację

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: `context/map/repo-map.md`
- **Detail**: Reguły są teraz w nowej migracji. Dokumenty domeny opisują stan `ab98907` i tak są podpisane, więc zostają.
- **Fix**: Poprawić dwa odwołania w mapie.
- **Decision**: FIXED

### F4 — Blokady słówka nie sprawdza żaden test

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: `answer_word`, `for no key update`
- **Detail**: Testy bazy działają w jednej sesji, więc usunięcie blokady ich nie zatrzyma. Luka istniała przed zmianą.
- **Fix**: Test z dwoma połączeniami, razem z etapem 2 planu testów.
- **Decision**: ACCEPTED; poza zakresem tego refaktoru
