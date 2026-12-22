<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy zestaw słówek

- **Plan**: context/changes/first-word-set/plan.md
- **Scope**: Phase 2 of 4
- **Date**: 2026-12-22
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 5 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Sprawdzenia automatyczne uruchomione ponownie na a538c62: `npm run lint` ✓, `npx astro check` ✓ (0 błędów), `npm run build` ✓, `npm run smoke` ✓ (8/8, na serwerze deweloperskim).

Uwaga: implementację i przegląd prowadził ten sam agent; dwie analizy cząstkowe wykonały osobne podagenty.

## Findings

### F1 — Plik package-lock.json przebudowany przez inną wersję npm

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: package-lock.json
- **Detail**: `npm install zod` uruchomiono na Node 24.13 / npm 11.6, a `.nvmrc` i CI wymagają Node 26. Poza wpisem zod plik zmienił się w ok. 100 wierszach: doszło 27 flag `"peer": true` (także przy samym zod) i 11 `"dev": true`, zniknęło sześć zagnieżdżonych wpisów `@emnapi/core` i `@emnapi/runtime`. `npm ci --dry-run` przechodzi lokalnie, ale nie sprawdzono go na Node 26 i Linuksie, gdzie działa CI.
- **Fix A ⭐ Recommended**: Przywrócić package-lock.json z 2bcea19 i dopisać ręcznie tylko zależność zod w pakiecie głównym.
  - Strength: Minimalna różnica; reszta pliku zostaje taka, jaką CI już akceptuje.
  - Tradeoff: Ręczna edycja pliku blokady.
  - Confidence: MEDIUM — zod był już w pliku jako zależność pośrednia; weryfikacja przez `npm ci --dry-run`.
  - Blind spot: Ostateczny test to `npm ci` w CI.
- **Fix B**: Zostawić i sprawdzić w CI na PR (faza 4).
  - Strength: Zero pracy teraz.
  - Tradeoff: Ewentualna awaria wyjdzie dopiero w fazie wydania.
  - Confidence: MEDIUM — npm zwykle toleruje takie różnice.
  - Blind spot: Zachowanie npm z Node 26 wobec usuniętych wpisów opcjonalnych.
- **Decision**: FIXED — najpierw Fix B (weryfikacja w CI na PR); `npm ci` w CI odrzucił plik (brak wpisów `@emnapi/*`), więc zastosowano Fix A: plik z 2bcea19 plus zależność zod w pakiecie głównym

### F2 — Błędy bazy nie trafiają do logów

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/sets/index.ts:37-40; src/pages/sets/index.astro:19-21
- **Detail**: Błąd Supabase jest zastępowany ogólnym komunikatem dla ucznia (słusznie), ale nigdzie nie jest logowany. Awaria na produkcji (brak migracji, uprawnienia, reguły dostępu) nie zostawi śladu w Workers Logs.
- **Fix**: Logować `error` przez `console.error` po stronie serwera w obu miejscach (ESLint zgłosi ostrzeżenie `no-console`, nie błąd — do wyciszenia komentarzem przy tych liniach).
- **Decision**: FIXED — console.error w src/lib/services/word-sets.ts (jedno miejsce obsługuje stronę i endpoint)

### F3 — Hak pre-commit nie działa lokalnie

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: .husky/pre-commit; package.json (scripts)
- **Detail**: AGENTS.md mówi, że hak husky uruchamia lint-staged, ale `core.hooksPath` nie jest ustawione, a w package.json nie ma skryptu `prepare`. Commity faz 1 i 2 przeszły bez lint-staged. Stan zastany, nie wprowadzony przez tę fazę; lint uruchamiany ręcznie przechodzi.
- **Fix**: Dodać skrypt `"prepare": "husky"` do package.json i uruchomić `npx husky` raz lokalnie.
- **Decision**: FIXED — skrypt `prepare` w package.json; `npx husky` ustawił core.hooksPath=.husky/_

### F4 — Lista zestawów bez jawnego limitu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/word-sets.ts:11-14
- **Detail**: `listWordSets` nie ma limitu, a liczby zestawów na konto nic nie ogranicza. Jedyną granicą jest `max_rows = 1000` lokalnego API; wartość produkcyjna niesprawdzona. Przy skali z PRD (ok. 100 uczniów, po kilka zestawów) to nie problem; cichy limit ukrywałby zestawy.
- **Fix**: Zostawić bez limitu teraz; wrócić do tematu, jeśli pojawi się stronicowanie lub limit zestawów na konto.
- **Decision**: SKIPPED

### F5 — Żądanie bez formularza kończy się błędem 500

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/sets/index.ts:26
- **Detail**: `context.request.formData()` rzuca wyjątek dla treści, która nie jest formularzem, więc zamiast przekierowania z `?error=` wychodzi 500. Tak samo działa istniejący signin.ts; z przeglądarki nieosiągalne.
- **Fix**: Objąć odczyt formularza `try/catch` i przekierować z komunikatem błędu.
- **Decision**: FIXED — try/catch wokół formData() w src/pages/api/sets/index.ts

### F6 — Ochrona /sets obejmuje też przyszłe trasy o tym samym początku

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/middleware.ts:4,18
- **Detail**: `startsWith("/sets")` dopasuje także np. `/settings`. Chroni za dużo, a nie za mało; dziś takiej trasy nie ma.
- **Fix**: Dopasowywać `pathname === route` lub `pathname.startsWith(route + "/")`.
- **Decision**: FIXED — dopasowanie dokładnej ścieżki lub ścieżki z ukośnikiem w src/middleware.ts

### F7 — Plan wymagał cn(), strona go nie używa

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/sets/index.astro
- **Detail**: Kontrakt fazy 2 mówił „klasy Tailwind łączone przez cn()”. Strona ma wyłącznie stałe napisy klas, bez łączenia, więc reguła z AGENTS.md nie jest złamana; niezgodne jest tylko brzmienie planu.
- **Fix**: Bez zmian w kodzie; odnotować odstępstwo.
- **Decision**: SKIPPED
