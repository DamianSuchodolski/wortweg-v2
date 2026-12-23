# Ocena i SM-2 poza `answer_word` — plan implementacji

## Overview

Funkcja `answer_word` sprawdza dostęp, ocenia odpowiedź, liczy termin i zapisuje postęp. Plan wydziela ocenę i liczenie terminu do dwóch małych funkcji. Uczeń nie zobaczy żadnej różnicy.

## Current State Analysis

- `answer_word` ma 118 wierszy (`supabase/migrations/20261222215720_harden_answer_word.sql`). Ocena to wiersze 69–78, SM-2 to 80–99.
- Poprawka jednej reguły wymaga skopiowania całej funkcji. Tak było po przeglądzie S-03.
- Terminy sprawdza dziś tylko `supabase/tests/review_session.test.sql`, i to przez pełny zapis odpowiedzi: z uczniem, zestawem i słówkiem.
- Normalizacja tekstu jest już osobno: `answer_base_form` i `answer_tolerant_form`. Uczeń nie może ich wywołać.

## Desired End State

- `answer_word` odpowiada za dostęp, blokadę, powtórzone wysłanie i zapis. Oceny i terminu nie liczy sama.
- Jakość odpowiedzi i kolejny termin mają po jednej funkcji i testy na samych wartościach.
- Podpis, uprawnienia i wyniki `answer_word` są takie jak dziś.

### Key Discoveries:

- Próba w wycofanej transakcji: 21 024 stany nauki, 0 różnic między obecnym a wydzielonym SM-2.
- Wszystkie 154 testy bazy przechodzą na próbnej wersji. `answer_word` skraca się o 30 wierszy.
- `src/lib/database.types.ts` zawiera także funkcje pomocnicze, więc po migracji trzeba go wygenerować.

## What We're NOT Doing

- Zmiany zasad oceny, wzoru SM-2 ani limitu 36 500 dni.
- Sprawdzania terminu i puli w `answer_word`. To reguła biznesowa, opisana w `context/domain/`.
- Wspólnej funkcji „dziś w Polsce” dla `answer_word` i `session_next`.
- Zmian w tabelach, politykach, stronach i serwisach.

## Implementation Approach

Najpierw test, który zapisuje obecne zachowanie i przechodzi na niezmienionej funkcji. Potem jedna migracja, która dodaje dwie funkcje i podmienia treść `answer_word`. Test porównawczy zostaje bez zmian, więc pokaże każdą różnicę.

## Critical Implementation Details

- **Dwa źródła oczekiwanych wartości:** wartości przepisane z obecnej funkcji utrwaliłyby też jej błąd. Dlatego co najmniej pięć wierszy tabeli testowej ma być policzonych ręcznie ze wzoru SM-2, z rachunkiem w komentarzu.

## Phase 1: Zapis obecnego zachowania

### Overview

Test opisuje dzisiejsze wyniki, zanim cokolwiek się zmieni.

### Changes Required:

#### 1. Test reguł

**File**: `supabase/tests/answer_rules.test.sql`

**Intent**: Utrwalić ocenę i terminy dla różnych stanów nauki.

**Contract**: Tabela przypadków: łatwość, liczba powtórek z rzędu, odstęp i odpowiedź, a obok oczekiwana jakość, łatwość, powtórki i odstęp. Obejmuje nowe słówko, drugą i trzecią poprawną odpowiedź, łatwość 1.30, limit 36 500 dni, zapis ae/oe/ue/ss i błąd po długiej serii. Stan wpisuje się wprost do `word_progress`, a wynik czyta po `answer_word`.

### Success Criteria:

#### Automated Verification:

- Testy bazy przechodzą na niezmienionej funkcji: `npx supabase test db`

#### Manual Verification:

- Test jest czerwony po celowej zmianie wzoru w wycofanej transakcji (np. odstęp 5 zamiast 6)

---

## Phase 2: Dwie funkcje

### Overview

Migracja wydziela reguły i podmienia treść `answer_word`.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_extract_answer_rules.sql`

**Intent**: Oddzielić reguły od zapisu.

**Contract**:

- `public.answer_quality(p_answer text, p_german text) returns smallint`: 5, 4 albo 2, jak dziś.
- `public.sm2_next(p_quality smallint, p_easiness numeric, p_repetitions integer, p_interval_days integer) returns table (easiness numeric, repetitions integer, interval_days integer)`: dla nowego słówka stan to `null`.
- Obie: `language sql`, `immutable`, pusty `search_path`, odebrane prawo wywołania dla `public`, `anon` i `authenticated`.
- `create or replace function public.answer_word(...)` z tym samym podpisem, `security definer` i niezmienionymi blokami dostępu, powtórzonego wysłania i zapisu. Próg „poprawna od 3” zostaje w `answer_word` (werdykt) i w `sm2_next` (seria), bo pochodzi z definicji SM-2; oba miejsca mają o tym komentarz.

#### 2. Testy i typy

**File**: `supabase/tests/answer_rules.test.sql`, `supabase/tests/rls.test.sql`, `src/lib/database.types.ts`

**Intent**: Sprawdzić funkcje wprost i zamknąć do nich dostęp.

**Contract**: Ta sama tabela przypadków sprawdza `sm2_next` i `answer_quality` bez zakładania ucznia. `rls.test.sql`: uczeń dostaje `42501` przy obu funkcjach. Typy wygenerowane poleceniem `npx supabase gen types --lang=typescript --local`.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą, a przypadki z fazy 1 są niezmienione: `npx supabase test db`
- Lint i typy przechodzą: `npm run lint`, `npx astro check`
- Test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`

#### Manual Verification:

- Uprawnienia `answer_word` bez zmian: `authenticated` tak, `anon` nie
- W treści `answer_word` nie ma już wzoru łatwości ani wyboru odstępu

---

## Phase 3: Wydanie

### Overview

Najpierw baza, potem scalenie.

### Changes Required:

#### 1. Pull request, migracja i scalenie

**File**: gałąź `refactor/answer-rules`, założona z `main` po scaleniu tego planu

**Intent**: Wprowadzić zmianę bez przerwy w nauce.

**Contract**: Przegląd implementacji; PR z zielonymi `ci`, `smoke` i `e2e`; `npx supabase db push --linked --dry-run` (tylko ta migracja), potem `db push`; scalenie; test dymny na produkcji; usunięcie kont testowych.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `extract_answer_rules`
- Trzy funkcje na produkcji są identyczne z lokalnymi, uprawnienia też
- Test dymny przechodzi na produkcji, a konta testowe są usunięte

---

## Testing Strategy

- **Reguły:** `supabase/tests/answer_rules.test.sql`, te same przypadki przed zmianą i po niej.
- **Zapis:** istniejące testy bazy (154) bez zmian w oczekiwaniach.
- **Cała droga ucznia:** test dymny i testy w przeglądarce.

## Migration Notes

Dane i tabele się nie zmieniają. Działająca wersja aplikacji współpracuje z nową funkcją, bo podpis jest ten sam. Wycofanie to nowa migracja: najpierw treść `answer_word` z `20261222215720_harden_answer_word.sql`, dopiero potem `drop function` dla dwóch nowych.

## References

- Ranking: `context/changes/refactor-opportunities/research.md` (K1)
- Analiza przepływu: `context/changes/answer-flow-analysis/research.md` (D1)
- Wzorzec migracji funkcji: `supabase/migrations/20261223095519_limit_daily_new_words.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Zapis obecnego zachowania

#### Automated

- [x] 1.1 Testy bazy przechodzą na niezmienionej funkcji: `npx supabase test db` — aef49d7

#### Manual

- [x] 1.2 Test jest czerwony po celowej zmianie wzoru w wycofanej transakcji (np. odstęp 5 zamiast 6) — aef49d7

### Phase 2: Dwie funkcje

#### Automated

- [x] 2.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 7403dba
- [x] 2.2 Testy bazy przechodzą, a przypadki z fazy 1 są niezmienione: `npx supabase test db` — 7403dba
- [x] 2.3 Lint i typy przechodzą: `npm run lint`, `npx astro check` — 7403dba
- [x] 2.4 Test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — 7403dba

#### Manual

- [x] 2.5 Uprawnienia `answer_word` bez zmian: `authenticated` tak, `anon` nie — 7403dba
- [x] 2.6 W treści `answer_word` nie ma już wzoru łatwości ani wyboru odstępu — 7403dba

### Phase 3: Wydanie

#### Automated

- [ ] 3.1 CI na PR jest zielone: `gh pr checks`

#### Manual

- [ ] 3.2 `db push --dry-run` pokazuje tylko migrację `extract_answer_rules`
- [ ] 3.3 Trzy funkcje na produkcji są identyczne z lokalnymi, uprawnienia też
- [ ] 3.4 Test dymny przechodzi na produkcji, a konta testowe są usunięte
