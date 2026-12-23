# Poprawienie i usunięcie słówka — plan implementacji

## Overview

Uczeń poprawia słówko lub jego tłumaczenie i usuwa słówko z zestawu (roadmapa S-08; PRD FR-009, FR-010). Domyka to CRUD wymagany do certyfikatu 10xBuilder.

## Current State Analysis

- `public.words` ma dla `authenticated` tylko `select` i `insert`; brak polityk zmiany i usuwania.
- Postęp i dziennik odpowiedzi wiszą na `words.id` z `on delete cascade`; treść słówka nie jest nigdzie skopiowana. `answer_word` ocenia według bieżącego `words.german`.
- `word_progress.set_id` powtarza zestaw słówka, więc słówka nie wolno przenosić między zestawami (uwaga z przeglądu S-04).
- Indeks unikalny `(set_id, pair_key)` odrzuca powtórzoną parę; przy zmianie da to błąd 23505.
- `parseWordList` porządkuje wklejane strony przez prywatne `normalizeSide` (znaki sterujące i ciągi spacji → jedna spacja) i liczy znaki tak jak Postgres.
- Strony zestawu i sesji obsługują własny POST, żeby po błędzie zachować wpisany tekst.

## Desired End State

- Przy każdym słówku na stronie zestawu jest link „Edytuj” do `/sets/<id>/words/<id słówka>`.
- Strona słówka ma pola „Niemieckie” i „Polskie” z przyciskiem „Zapisz” oraz osobny przycisk „Usuń słówko” z ostrzeżeniem o postępie.
- Po zapisie uczeń wraca do zestawu z „Słówko zapisane.”, po usunięciu z „Słówko usunięte.”.
- Poprawka nie zmienia postępu ani terminu. Usunięcie zabiera słówko z „start” i „teraz” (PRD to dopuszcza).
- Puste, za długie lub powtórzone słówko daje komunikat, a wpisany tekst zostaje w polach.
- Konto nie może zmienić ani usunąć cudzego słówka, a uczeń nie zmieni nic poza treścią.

### Key Discoveries:

- `grant update (german, polish)` nie pozwala przenieść słówka do innego zestawu ani na inne konto, więc `word_progress.set_id` pozostaje zgodne bez dodatkowego klucza czy wyzwalacza.
- Zapytanie `update`/`delete` z `where` lub `returning` podlega też polityce odczytu; test cudzego konta musi mieć wariant bez filtra (lekcja z S-07).
- Test dymny liczy dokładne wystąpienia „das Fenster” na stronie zestawu, więc nowy link nie może zmienić tej liczby albo krok musi liczyć znacznik `<span lang="de">`.

## What We're NOT Doing

- Zerowania postępu przy poprawce i wyboru w tej sprawie.
- Edycji na liście, zaznaczania i usuwania wielu słówek, przenoszenia do innego zestawu, cofania usunięcia.
- Zakazu średnika w poprawianym słówku: średnik rozdziela tylko wklejane wiersze, a w tłumaczeniu bywa przydatny.
- Dodawania pojedynczego słówka osobnym formularzem (wystarcza wklejenie jednego wiersza).

## Implementation Approach

Jedna strona z dwoma formularzami i własnym POST, jak strona sesji. Migracja jest addytywna i trafia na produkcję przed kodem.

## Critical Implementation Details

- **Dwa osobne formularze:** Enter w polu słówka ma zapisywać, nigdy usuwać.
- **Komunikat po powrocie** na stronie zestawu pokazuje się tylko przy GET, tak jak „Nazwa zapisana.” (formularz wklejania zachowuje parametry adresu).

## Phase 1: Uprawnienia w bazie

### Overview

Uczeń może zmienić treść własnego słówka i je usunąć, nic więcej.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_allow_edit_delete_words.sql`

**Intent**: Otworzyć dokładnie dwie operacje potrzebne S-08.

**Contract**: `grant update (german, polish), delete on public.words to authenticated`; polityki `words_update_own` (`using` i `with check`: `user_id = (select auth.uid())`) i `words_delete_own` (`using` jak wyżej), obie `to authenticated`.

#### 2. Testy pgTAP

**File**: `supabase/tests/word_management.test.sql`, `supabase/tests/set_management.test.sql`

**Intent**: Przypiąć uprawnienia, brak wpływu poprawki na postęp i kaskadę usunięcia.

**Contract**: A poprawia słówko: `word_progress` i `word_answers` bez zmian, a `answer_word` ocenia nową formę; powtórzona para → 23505; pusta strona → 23514; zmiana `set_id`, `user_id`, `position` → 42501; B bez filtra nie zmienia ani nie usuwa słówek A; `anon` → 42501; usunięcie kasuje postęp i dziennik tego słówka, inne zostają, a `set_progress` liczy bez niego. W `set_management` znika asercja „A still cannot delete single words”.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą: `npx supabase test db`

#### Manual Verification:

- Uprawnienia to `update` tylko na `german` i `polish` oraz `delete`, bez `anon`
- Po celowym zepsuciu polityk testy konta B są czerwone, po przywróceniu zielone

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Strona słówka

### Overview

Link na liście i strona z poprawianiem i usuwaniem.

### Changes Required:

#### 1. Usługa

**File**: `src/lib/services/words.ts`, `src/lib/services/word-list.ts`

**Intent**: Odczyt, zmiana i usunięcie jednego słówka według tych samych reguł co wklejanie.

**Contract**: `getWord(supabase, setId, wordId)` → `Word | null`; `updateWord(...)` → `{ found, duplicate, error }` (23505 → `duplicate`, bez wpisu do logu błędów); `deleteWord(...)` → `{ found, error }`. Wszystkie filtrują po `id` i `set_id`, żadna po `user_id`. `normalizeSide` i `charLength` stają się eksportowane.

#### 2. Strona słówka

**File**: `src/pages/sets/[id]/words/[wordId].astro`

**Intent**: Poprawienie i usunięcie w jednym miejscu, bez JavaScriptu.

**Contract**: POST z `intent=save|delete` (schemat zod; strony porządkowane przez `normalizeSide`, 1–100 znaków). Zapis: sukces → `/sets/<id>?word=saved`; powtórzenie → „Ta para już jest w zestawie.”; błąd walidacji lub bazy → ta sama strona z komunikatem przy polach i wpisanym tekstem. Usunięcie: sukces → `/sets/<id>?word=deleted`; słówka już nie ma, a zestaw jest własny (podwójne kliknięcie, druga karta) → `/sets/<id>?word=gone`. Poza tym cudzy, nieistniejący lub niepoprawny zestaw albo słówko → 404, także przy zapisie; błąd odczytu → 500.

#### 3. Lista słówek

**File**: `src/pages/sets/[id].astro`

**Intent**: Wejście do edycji i komunikaty po powrocie.

**Contract**: W każdym wierszu link „Edytuj” z nazwą dostępną zawierającą słówko. Komunikaty `role="status"`: „Słówko zapisane.”, „Słówko usunięte.”, „Tego słówka już nie ma w zestawie.”; nieznana wartość → nic.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Poprawka zmienia słówko na liście i nie zmienia postępu; Enter w polu zapisuje
- Puste i powtórzone słówko dają komunikat, a wpisany tekst zostaje
- Usunięcie wraca do zestawu z komunikatem; słówko otwarte w sesji w drugiej karcie daje „Nie znaleziono słówka.”
- Ekrany są czytelne na telefonie (375 px) w Chromium i Firefoksie, także przy 100 znakach bez spacji

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny przechodzi poprawienie i usunięcie oczami ucznia i sprawdza drugie konto.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-08 testem lokalnie, w CI i na produkcji.

**Contract**: Niezalogowany → `/auth/signin`. Konto A: link „Edytuj” prowadzi do strony z obecną treścią i dwoma formularzami POST; puste niemieckie → komunikat i zachowane polskie; para istniejąca w zestawie → „Ta para już jest w zestawie.”; poprawka „die Katze” → „die Hauskatze” → `?word=saved`, a zestaw pokazuje nową formę i postęp „50% (2 z 4)” jak przed zmianą. Konto B: strona, zapis i usunięcie słówka A → 404. Konto A po powrocie: słówko nadal jest; po usunięciu `?word=deleted`, 3 słówka, „Start 100% (3 z 3)” i „Teraz 67% (2 z 3)”; drugie usunięcie → `?word=gone`, a strona słówka → 404.

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: README odpowiada stanowi aplikacji.

**Contract**: Nowa trasa w tabeli, opis testu dymnego.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

**Implementation Note**: Faza nie ma weryfikacji ręcznej; po przejściu weryfikacji automatycznej przejdź do przeglądu i wydania.

---

## Phase 4: Wydanie

### Overview

Najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request, migracja i scalenie

**File**: gałąź `feat/edit-delete-word`

**Intent**: Uprawnienia istnieją, zanim skorzysta z nich kod.

**Contract**: PR do `main` z zielonymi `ci` i `smoke`; `npx supabase db push --linked --dry-run` (tylko ta migracja), potem `npx supabase db push --linked` i sprawdzenie uprawnień; scalenie dopiero po odczytaniu wyniku „pass” obu zadań; test dymny na produkcji przy `wrangler tail`; usunięcie kont `smoke-*@example.com` z tego przebiegu.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `allow_edit_delete_words`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie
- Test dymny przechodzi na produkcji, a log Workera nie ma błędów
- Konta testowe z przebiegu na produkcji są usunięte

**Implementation Note**: Scalenie dopiero po potwierdzeniu migracji.

---

## Testing Strategy

- **Baza:** `supabase/tests/word_management.test.sql` — uprawnienia, izolacja, postęp po poprawce, kaskada.
- **Przepływ:** `scripts/smoke.mjs` — edycja, błędy, usunięcie, próby drugiego konta.
- **Ręcznie:** oba ekrany przy 375 px, długie słówka, słówko usunięte w trakcie sesji.

## Performance Considerations

Dwa odczyty równolegle i jeden zapis po kluczu głównym. Link dokłada ok. 250 bajtów HTML na słówko.

## Migration Notes

Migracja addytywna. Wycofanie: wdrożenie poprzedniego kodu, potem `drop policy` obu polityk i `revoke update, delete`. Usuniętych słówek nie da się odzyskać.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-08); PRD: FR-009, FR-010
- Wzorzec strony z własnym POST: `src/pages/sets/[id]/session.astro`; wzorzec testów polityk: `supabase/tests/set_management.test.sql`

## Odstępstwa od planu

- **Komunikaty z adresu (przegląd F1):** poprawka objęła też listę zestawów z S-07, bo ten sam błąd był już na produkcji.
- **„Edytuj” w podglądzie (F2):** link nie pokazuje się obok podglądu wklejonej listy.
- **Wydanie (2026-12-23):** pierwszy test dymny ruszył zaraz po zgłoszeniu wdrożenia i dał 69/74; nowa strona raz działała, a raz zwracała 404, co wskazuje na mieszankę starej i nowej wersji Workera (wersji żądań w tym przebiegu nie zapisano). Dwa kolejne przebiegi: 74/74, wszystkie 69 zapisanych żądań na nowej wersji, bez wyjątków. Wniosek: po wdrożeniu odczekać ok. minuty albo powtórzyć test. Konta testowe usunięte.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Uprawnienia w bazie

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 9c8d210
- [x] 1.2 Testy bazy przechodzą: `npx supabase test db` — 9c8d210

#### Manual

- [x] 1.3 Uprawnienia to `update` tylko na `german` i `polish` oraz `delete`, bez `anon` — 9c8d210
- [x] 1.4 Po celowym zepsuciu polityk testy konta B są czerwone, po przywróceniu zielone — 9c8d210

### Phase 2: Strona słówka

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 8015cae
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 8015cae
- [x] 2.3 Build przechodzi: `npm run build` — 8015cae

#### Manual

- [x] 2.4 Poprawka zmienia słówko na liście i nie zmienia postępu; Enter w polu zapisuje — 8015cae
- [x] 2.5 Puste i powtórzone słówko dają komunikat, a wpisany tekst zostaje — 8015cae
- [x] 2.6 Usunięcie wraca do zestawu z komunikatem; słówko otwarte w sesji w drugiej karcie daje „Nie znaleziono słówka.” — 8015cae
- [x] 2.7 Ekrany są czytelne na telefonie (375 px) w Chromium i Firefoksie, także przy 100 znakach bez spacji — 8015cae

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — 6bff06d
- [x] 3.2 Testy bazy przechodzą: `npx supabase test db` — 6bff06d
- [x] 3.3 Lint przechodzi: `npm run lint` — 6bff06d
- [x] 3.4 Sprawdzanie typów przechodzi: `npx astro check` — 6bff06d

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks` — f6e2c17

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `allow_edit_delete_words`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie — f6e2c17
- [x] 4.3 Test dymny przechodzi na produkcji, a log Workera nie ma błędów — f6e2c17
- [x] 4.4 Konta testowe z przebiegu na produkcji są usunięte — f6e2c17
