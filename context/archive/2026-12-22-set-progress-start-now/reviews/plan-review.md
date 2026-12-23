<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Postęp zestawu jako „start” i „teraz”

- **Plan**: context/changes/set-progress-start-now/plan.md
- **Mode**: Deep (twierdzenia sprawdzone bezpośrednio w kodzie, bez sub-agenta)
- **Date**: 2026-12-23
- **Verdict**: SOUND (po poprawkach F1–F4)
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

Ścieżki 6/6 ✓ (`sets/[id].astro`, `sets/[id]/session.astro`, `scripts/smoke.mjs`, `rls.test.sql`, `src/types.ts`, `README.md`), symbole 4/4 ✓ (`session_next`, `first_answer_correct`, `wrong_count`, `interval_days`), brief↔plan ✓, Progress↔Phase ✓.

Sprawdzone twierdzenia: odstępy SM-2 dają ≥ 7 dni dopiero po trzeciej poprawnej odpowiedzi z rzędu (testy S-03: 1, 6, 17; po błędzie co najmniej round(6 · 1.3) = 8); konto A w teście dymnym kończy sesję z 4 odpowiedziami, w tym jedną błędną („die Katze”), więc obie wartości to 3 z 4; `cpuTime` jest w `wrangler tail --format json`.

## Findings

### F1 — Źródło `set_id` w funkcji nie jest wskazane

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Phase 1 — Migracja
- **Detail**: Zestaw słówka jest zapisany w `words.set_id` i `word_progress.set_id`. `session_next` używa pierwszego. Gdyby `set_progress` użyło drugiego, po przeniesieniu słówka (S-08) ekran i sesja liczyłyby co innego.
- **Fix**: Funkcja wybiera słówka po `words.set_id` i dołącza postęp po `word_id`, jak `session_next`.
- **Decision**: FIXED

### F2 — Pomiar czasu procesora z kilku żądań

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 4 — Scalenie, sprawdzenie i pomiar
- **Detail**: Test dymny wchodzi na strony zestawu i sesji po kilka razy, a pierwsze żądania trafiają na zimny start. Mediana z takiej próby nie rozstrzyga ryzyka z `infrastructure.md`. Log `tail` zawiera też adresy i nagłówki żądań.
- **Fix**: Co najmniej 10 dodatkowych wejść na każdą stronę; log poza repozytorium, kasowany po odczycie.
- **Decision**: FIXED

### F3 — Tekst wartości musi być ciągły w HTML

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Komponent, Phase 3 — Kroki testu dymnego
- **Detail**: Test dymny szuka `75% (3 z 4)` w HTML; rozbicie na dwa elementy dałoby czerwony test przy poprawnym ekranie. Plan nie wymagał też sprawdzenia, że nowe kroki wykrywają błędną regułę.
- **Fix**: Wartość w jednym elemencie; w Fazie 3 kontrola testu na celowo zepsutej regule.
- **Decision**: FIXED

### F4 — Odmiana przy zestawie z jednym słówkiem

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Komponent
- **Detail**: „na 1 z 1 słówek” jest niepoprawne po polsku.
- **Fix**: Forma „słówka” przy `total_count = 1`.
- **Decision**: FIXED

### F5 — Procent spada, gdy przybywa słówek

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Desired End State
- **Detail**: Błędna pierwsza odpowiedź na nowe słówko obniża obie wartości, choć uczeń niczego nie zapomniał. Wynika to z definicji mianownika w PRD.
- **Fix**: Bez zmiany reguły; liczby obok procentu i linia „Odpowiedziano na N z M” to tłumaczą.
- **Decision**: ACCEPTED
