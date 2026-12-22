<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Wklejenie listy słówek z podglądem

- **Plan**: context/changes/paste-word-list/plan.md
- **Mode**: Deep
- **Date**: 2026-12-22
- **Verdict**: REVISE (po poprawkach: SOUND)
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | WARNING |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

Grounding: 7/7 paths ✓, 4/4 symbols ✓ (dwa numery linii przesunięte o 1), brief↔plan ✓. Weryfikacja na lokalnej bazie (transakcja wycofana): `upsert` z `ON CONFLICT (set_id, pair_key) DO NOTHING` na kolumnie generowanej działa z uprawnieniami `select`/`insert` i zwraca tylko wstawione wiersze; `now()` wspólne dla jednego `insert`; `checkOrigin` Astro obejmuje POST do stron.

## Findings

### F1 — pair_key w SQL przycina spacje przed zwinięciem białych znaków

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — migracja, kolumna `pair_key`
- **Detail**: `btrim()` bez argumentu usuwa tylko spacje ASCII; wiodąca twarda spacja lub tabulator zostawała jako spacja na początku klucza, a parser w JS daje klucz bez niej. Sprawdzone na lokalnej bazie.
- **Fix**: `lower(btrim(regexp_replace(x, '\s+', ' ', 'g')))` — najpierw zwinąć, potem przyciąć.
- **Decision**: FIXED

### F2 — Eksperyment 3.4 niczego nie dowodzi

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Completeness
- **Location**: Phase 3 — Manual Verification 3.4
- **Detail**: Bez unikalnego indeksu `upsert` z `on_conflict` kończy się błędem „no unique constraint matching ON CONFLICT”, a nie zapisem duplikatów, więc krok padnie z innego powodu. Wartością indeksu jest ochrona przed wyścigiem (podwójne kliknięcie), którego plan nie testował.
- **Fix**: Krok testu dymnego z dwoma równoczesnymi zapisami nowej listy i oczekiwaniem „każde słówko dokładnie raz” (`count`); 3.4 = zliczenie słówek zestawu SQL-em po teście.
- **Decision**: FIXED

### F3 — Duplikaty wracają do pola, choć nie ma czego poprawiać

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: End-State Alignment
- **Location**: Phase 2 — strona zestawu, `intent=save`
- **Detail**: Odrzucone wiersze miały wracać do pola „do poprawy”, ale wiersz „już jest w zestawie” / „powtórzone na liście” jest już zapisany — w polu byłby szumem odrzucanym przy każdym ponownym wklejeniu.
- **Fix**: Do pola wracają tylko wiersze odrzucone za format; duplikaty tylko w raporcie z powodem.
- **Decision**: FIXED

### F4 — Szczegóły testu dymnego i numery linii

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 3; Key Discoveries
- **Detail**: Tablica kroków nie przekazuje wartości, więc id zestawu potrzebuje zmiennej modułu; regex musi wymagać UUID, bo Topbar ma `href="/sets"`. Odwołania: `scripts/smoke.mjs:32`, `src/middleware.ts:20`.
- **Fix**: Dopisane do kontraktu fazy 3, numery linii poprawione.
- **Decision**: FIXED

### F5 — Produkcja ma dostawcę locale ICU, lokalna baza libc

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Critical Implementation Details — normalizacja pary
- **Detail**: Obie bazy `en_US.UTF-8`, ale produkcja `datlocprovider = i`. Dla polskich i niemieckich liter `lower()` i `toLowerCase()` dają to samo; rozstrzyga baza.
- **Fix**: Dopisane do ryzyk w briefie.
- **Decision**: FIXED
