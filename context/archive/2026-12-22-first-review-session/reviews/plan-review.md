<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Pierwsza sesja powtórek na zestawie z terminami SM-2

- **Plan**: context/changes/first-review-session/plan.md
- **Mode**: Deep
- **Date**: 2026-12-22
- **Verdict**: SOUND (po poprawkach; przed: REVISE)
- **Findings**: 0 critical, 2 warnings, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

Ścieżki: 7/7 istnieją (`supabase/tests/` powstaje w fazie 1). Symbole: `getWordSet`, `SET_LINK`, `Functions`, `PROTECTED_ROUTES` ✓. Brief↔plan ✓ (poza regułą SM-2 po błędzie, poprawioną w F1). Weryfikacja kodu (podagent): trasy Astro `sets/[id].astro` i `sets/[id]/session.astro` współistnieją bez kolizji; `rpc()` zwraca tablicę wierszy, `error.code === 'P0002'` dochodzi do klienta (HTTP 500 z PostgREST); `supabase test db` potrzebuje tylko kontenera bazy; generator typów oznacza kolumny wyniku funkcji jako niepuste; `src/lib/database.types.ts` jest wyłączony z eslint i prettier.

## Findings

### F1 — Reguła łatwości po błędzie niezgodna ze standardowym odczytem SM-2

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Blind Spots
- **Location**: Critical Implementation Details — SM-2; Phase 1 — testy pgTAP
- **Detail**: Plan zostawiał łatwość bez zmian przy ocenie < 3. Krok 5 opisu SM-2 każe zmieniać łatwość po każdej powtórce, a „bez zmiany łatwości” w kroku 6 dotyczy restartu odstępów; tak czyta to większość implementacji i pseudokod Wikipedii. Zostawienie łatwości po błędach sprawia, że trudne słówka po odzyskaniu serii wracają z tymi samymi długimi odstępami.
- **Fix**: Wzór łatwości przy każdej odpowiedzi (2 → −0.32, min 1.3), seria 0 i odstęp 1 po błędzie; test pgTAP przypina −0.32 i dolną granicę 1.3.
  - Strength: Zgodne z PRD („tylko SM-2”) w najczęstszym odczycie; trudne słówka wracają częściej.
  - Tradeoff: Seria błędów szybko sprowadza łatwość do 1.3.
  - Confidence: HIGH — tekst SM-2 i popularne implementacje.
  - Blind spot: None significant.
- **Decision**: FIXED

### F2 — Kroki testu dymnego zależą od kolejności słówek z równoczesnego wklejenia

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 3 — Kroki testu dymnego
- **Detail**: „Odpowiedzi `das Fenster` i `der Tisch` na dwa kolejne pytania” zakłada stałą kolejność, a oba słówka pochodzą z równoczesnego zapisu.
- **Fix**: Test dobiera odpowiedź po wyświetlonym polskim znaczeniu (słownik pies/kot/okno/stół).
- **Decision**: FIXED

### F3 — Wygenerowane typy funkcji nie znają `null`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 1 — Typy
- **Detail**: Generator typuje kolumny `returns table` jako niepuste; `session_next` zwraca `null` w `word_id`, `polish`, `answer_count`, gdy nie ma nic na dziś.
- **Fix**: `SessionNext` i `AnswerResult` zapisane ręcznie w `src/types.ts` z polami nullable.
- **Decision**: FIXED

### F4 — `P0002` przychodzi jako HTTP 500 i trafiałby do logu błędów

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 2 — Usługa sesji
- **Detail**: PostgREST mapuje `P0002` na HTTP 500; usługa logowałaby zwykłą próbę dostępu do cudzego słówka jako błąd.
- **Fix**: `P0002` → `notFound` bez `console.error`.
- **Decision**: FIXED
