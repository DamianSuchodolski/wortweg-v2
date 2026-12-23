# Zmiana nazwy i usunięcie zestawu — plan implementacji

## Overview

Uczeń zmienia nazwę zestawu i usuwa zestaw razem ze słówkami i postępem. Usunięcie wymaga potwierdzenia na osobnej stronie (roadmapa S-07; PRD FR-005, FR-006). To także brakująca część CRUD wymagana do certyfikatu 10xBuilder.

## Current State Analysis

- `public.word_sets` (migracja `20261222163440_create_word_sets.sql`) ma dla `authenticated` tylko `select` i `insert`; brak polityk zmiany i usuwania.
- `words`, `word_progress` i `word_answers` mają klucze obce `on delete cascade`, więc usunięcie zestawu usuwa cały jego postęp.
- Tworzenie zestawu to `POST /api/sets` (`src/pages/api/sets/index.ts`): schemat zod, przekierowanie z `?error=<komunikat>` przy błędzie. Endpoint sam sprawdza sesję, bo `PROTECTED_ROUTES` obejmuje tylko strony.
- Strona zestawu `src/pages/sets/[id].astro` obsługuje własny POST (wklejanie listy); jej formularz nie ma `action`, więc wysyła się na bieżący adres razem z parametrami.
- `getSetProgress` (S-04) zwraca liczbę słówek i liczbę słówek z odpowiedzią.
- Wzorzec UUID jest skopiowany w dwóch stronach.

## Desired End State

- Na dole strony zestawu jest rozwijana sekcja „Ustawienia zestawu”: pole nazwy z przyciskiem „Zapisz nazwę” i link „Usuń zestaw”.
- Po zmianie nazwy uczeń widzi tę samą stronę z „Nazwa zapisana.”; pusta lub za długa nazwa daje komunikat i nic nie zmienia.
- `/sets/<id>/delete` pokazuje nazwę, liczbę słówek i ostrzeżenie; „Usuń na stałe” usuwa zestaw i wraca na listę z „Zestaw usunięty.”.
- Konto nie może zmienić ani usunąć cudzego zestawu, a uczeń nie zmieni nic poza nazwą.

Weryfikacja: testy pgTAP, test dymny lokalnie, w CI i na produkcji, ręczne przejście w Chromium i Firefoksie.

### Key Discoveries:

- `grant update (name)` ogranicza zmianę do jednej kolumny, więc klient z kluczem publicznym nie przepisze `user_id` ani `created_at`.
- Kaskada działa z prawami właściciela tabel, więc `words` i tabele postępu nie potrzebują uprawnienia `delete` dla ucznia.
- Zmiana lub usunięcie cudzego wiersza nie jest błędem bazy, tylko dotyczy 0 wierszy — trzeba poprosić o zwrot `id` i sprawdzić, czy coś wróciło.
- `checkOrigin` w Astro chroni też endpointy przed formularzami z obcych stron.

## What We're NOT Doing

- Akcji na liście `/sets`, usuwania wielu zestawów naraz, kosza i cofania usunięcia.
- Edycji i usuwania słówek (S-08).
- Blokady powtarzających się nazw (tworzenie też ich nie blokuje).

## Implementation Approach

Dwa małe endpointy według wzorca `POST /api/sets` i jedna strona potwierdzenia. Wszystko działa na zwykłych formularzach, bez JavaScriptu. Migracja jest addytywna i trafia na produkcję przed kodem.

## Critical Implementation Details

- **Komunikat sukcesu** (`?renamed=1`) pokazuje się tylko przy GET: formularz wklejania wysyła się na ten sam adres i inaczej powtarzałby „Nazwa zapisana.”. To samo dotyczy `?error=` po nieudanej zmianie nazwy.
- **Podwójne kliknięcie „Usuń na stałe”:** drugie żądanie trafia na nieistniejący zestaw. Wynik to lista z neutralnym „Tego zestawu już nie ma na Twojej liście.”, a nie błąd 500 ani fałszywe „Zestaw usunięty.”.

## Phase 1: Uprawnienia w bazie

### Overview

Uczeń może zmienić nazwę własnego zestawu i go usunąć, nic więcej.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_allow_rename_delete_word_sets.sql`

**Intent**: Otworzyć dokładnie dwie operacje potrzebne S-07.

**Contract**: `grant update (name), delete on public.word_sets to authenticated`; polityki `word_sets_update_own` (`using` i `with check`: `user_id = (select auth.uid())`) i `word_sets_delete_own` (`using` jak wyżej), obie `to authenticated`.

#### 2. Testy pgTAP

**File**: `supabase/tests/set_management.test.sql`

**Intent**: Przypiąć uprawnienia i kaskadę.

**Contract**: A zmienia nazwę własnego zestawu; pusta nazwa → 23514; A nie zmieni `user_id` ani `created_at` → 42501; B nie zmienia nazwy ani nie usuwa zestawu A (zestaw, słówko i postęp zostają); `anon` → 42501 dla obu operacji; usunięcie przez A kasuje zestaw, słówka, postęp i dziennik tego zestawu, a drugi zestaw A zostaje.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą: `npx supabase test db`

#### Manual Verification:

- Uprawnienia w `information_schema` to `update` tylko na `name` oraz `delete`, bez `anon`

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Zmiana nazwy i strona usuwania

### Overview

Formularz nazwy na stronie zestawu, strona potwierdzenia i dwa endpointy.

### Changes Required:

#### 1. Usługa i wspólne reguły

**File**: `src/lib/services/word-sets.ts`, `src/lib/utils.ts`, `src/pages/api/sets/index.ts`, `src/pages/sets/[id].astro`, `src/pages/sets/[id]/session.astro`

**Intent**: Jedna reguła nazwy dla tworzenia i zmiany, jedno sprawdzenie UUID zamiast kolejnych kopii.

**Contract**: `renameWordSet(supabase, id, name)` i `deleteWordSet(supabase, id)` → `{ found: boolean; error: string | null }`, z odczytem zwróconego `id`; bez filtra po `user_id`, błąd do logów. `wordSetNameSchema` (przycięta, 1–100 znaków, dotychczasowe komunikaty) używana przez oba endpointy. `isUuid(value)` w `utils.ts` zastępuje wzorzec w obu stronach.

#### 2. Endpointy

**File**: `src/pages/api/sets/[id]/rename.ts`, `src/pages/api/sets/[id]/delete.ts`

**Intent**: Zapis i przekierowanie, jak przy tworzeniu zestawu.

**Contract**: Oba: brak sesji → `/auth/signin`; `id` niebędące UUID → `/sets?error=…` (wartość z adresu nie trafia do przekierowania). Rename: sukces → `/sets/<id>?renamed=1`; błąd walidacji lub bazy → `/sets/<id>?error=…`; brak wiersza → `/sets/<id>` (404). Delete: sukces → `/sets?deleted=1`; brak wiersza → `/sets?error=Tego zestawu już nie ma na Twojej liście.`; błąd bazy → `/sets/<id>/delete?error=…`.

#### 3. Strona zestawu i lista

**File**: `src/pages/sets/[id].astro`, `src/pages/sets/index.astro`

**Intent**: Miejsce na zmianę nazwy, wejście do usuwania i komunikaty.

**Contract**: Pod listą słówek `<details>` „Ustawienia zestawu” (otwarte przy GET z `error`) z formularzem nazwy (`required`, `maxlength="100"`, wartość = obecna nazwa) i linkiem „Usuń zestaw”. Pod nagłówkiem przy GET: `role="status"` „Nazwa zapisana.” dla `renamed=1` albo `role="alert"` z treścią `error`. Lista: „Zestaw usunięty.” dla `deleted=1`.

#### 4. Strona potwierdzenia

**File**: `src/pages/sets/[id]/delete.astro`

**Intent**: Uczeń widzi, co straci, zanim to usunie.

**Contract**: Nagłówek „Usunąć zestaw?”, nazwa, „Słówka w zestawie: N” (pomijane, gdy odczyt liczby zawiedzie), „Usuniesz też słówka i cały postęp tego zestawu. Tego nie da się cofnąć.”, przycisk „Usuń na stałe” (POST) i link „Anuluj” do zestawu. Cudzy, nieistniejący lub niepoprawny zestaw → 404 jak na stronie zestawu; błąd odczytu → 500. GET niczego nie usuwa.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Zmiana nazwy pokazuje nową nazwę i komunikat, a wklejenie listy zaraz potem nie powtarza „Nazwa zapisana.”
- Strona usuwania pokazuje nazwę i liczbę słówek; „Anuluj” wraca do zestawu, a „Usuń na stałe” na listę z komunikatem
- Ekrany są czytelne na telefonie (375 px) w Chromium i Firefoksie, także przy nazwie ze 100 znaków bez spacji

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny przechodzi zmianę nazwy i usunięcie oczami ucznia i sprawdza, że drugie konto nic nie zepsuje.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-07 testem lokalnie, w CI i na produkcji.

**Contract**: Niezalogowany: zmiana nazwy i usunięcie → `/auth/signin`. Konto A: pusta nazwa → `?error=`; poprawna → `?renamed=1`, strona pokazuje nową nazwę i komunikat. Konto B wobec zestawu A: zmiana nazwy → strona 404, strona usuwania → 404, usunięcie → `/sets?error=`. Konto A po ponownym zalogowaniu (nowe kroki na końcu, po wylogowaniu B): zestaw nadal ma nową nazwę i postęp „50% (2 z 4)”; strona usuwania pokazuje nazwę i „Słówka w zestawie: 4”; po usunięciu lista bez zestawu z „Zestaw usunięty.”, strona zestawu → 404, drugie usunięcie → `/sets?error=`. Kontrola testu: po celowym zepsuciu polityki usuwania krok sprawdzający zestaw A musi być czerwony.

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: README odpowiada stanowi aplikacji.

**Contract**: Nowe trasy w tabeli (strona usuwania, dwa endpointy), opis testu dymnego.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

**Implementation Note**: Faza nie ma weryfikacji ręcznej; po przejściu weryfikacji automatycznej przejdź do wydania.

---

## Phase 4: Wydanie

### Overview

Najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request, migracja i scalenie

**File**: gałąź `feat/rename-delete-set`

**Intent**: Uprawnienia istnieją, zanim skorzysta z nich kod.

**Contract**: PR do `main` z zielonymi `ci` i `smoke`; `npx supabase db push --linked --dry-run` (tylko ta migracja), potem `npx supabase db push --linked` i sprawdzenie uprawnień; scalenie; test dymny na produkcji przy `wrangler tail`; usunięcie kont `smoke-*@example.com` z tego przebiegu.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `allow_rename_delete_word_sets`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie
- Test dymny przechodzi na produkcji, a log Workera nie ma błędów
- Konta testowe z przebiegu na produkcji są usunięte

**Implementation Note**: Scalenie dopiero po potwierdzeniu migracji.

---

## Testing Strategy

- **Baza:** `supabase/tests/set_management.test.sql` — uprawnienia, izolacja, kaskada.
- **Przepływ:** `scripts/smoke.mjs` — zmiana nazwy, usunięcie, próby drugiego konta, podwójne usunięcie.
- **Ręcznie:** oba ekrany przy 375 px, długa nazwa, komunikat po wklejeniu listy.

## Performance Considerations

Jedno zapytanie na zapis; strona usuwania woła `set_progress` równolegle z odczytem zestawu. Kaskada usuwa słówka i dziennik po istniejących indeksach (`words.set_id`, klucz główny `word_progress`, `word_answers.word_id`).

## Migration Notes

Migracja addytywna. Wycofanie: wdrożenie poprzedniego kodu, potem `drop policy` obu polityk i `revoke update, delete`. Usuniętych zestawów nie da się odzyskać.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-07); PRD: FR-005, FR-006
- Wzorzec endpointu: `src/pages/api/sets/index.ts`; wzorzec polityk: `supabase/migrations/20261222163440_create_word_sets.sql`

## Odstępstwa od planu

- **Faza 3, kontrola testu:** plan zakładał, że zepsuta polityka usuwania da czerwony krok testu dymnego. Nie daje: zapytanie aplikacji ma `where` i zwraca `id`, więc chroni je także polityka odczytu. Przy politykach zmiany i usuwania otwartych dla wszystkich test dymny (56/56) i pierwsza wersja testów pgTAP przechodziły. Dodano dwa testy pgTAP konta B bez filtra i bez `returning`; przy zepsutych politykach pada 5 z 22 testów, po przywróceniu wszystkie przechodzą.
- **README:** tabela tras obejmuje tylko strony (tworzenia zestawu też w niej nie ma), więc dopisano stronę usuwania i zmianę nazwy, a endpointów nie.
- **Podwójne usunięcie:** zamiast `/sets?error=…` przekierowanie na `/sets?deleted=gone` i neutralny komunikat `role="status"`, bo czerwony błąd obok formularza tworzenia sugerował niepowodzenie (przegląd implementacji, F5).
- **Ustawienia zestawu a podgląd listy:** sekcja nie pokazuje się obok podglądu wklejonej listy, bo zapis nazwy przeładowałby stronę i skasował wklejony tekst (F4).
- **Wydanie (2026-12-23):** test dymny na produkcji 58/58; w `wrangler tail` 27 zapisanych żądań, wszystkie `ok`, bez wyjątków (tail pokazuje tylko część ruchu). Konta testowe usunięte.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Uprawnienia w bazie

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 093e7ee
- [x] 1.2 Testy bazy przechodzą: `npx supabase test db` — 093e7ee

#### Manual

- [x] 1.3 Uprawnienia w `information_schema` to `update` tylko na `name` oraz `delete`, bez `anon` — 093e7ee

### Phase 2: Zmiana nazwy i strona usuwania

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — de09b04
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — de09b04
- [x] 2.3 Build przechodzi: `npm run build` — de09b04

#### Manual

- [x] 2.4 Zmiana nazwy pokazuje nową nazwę i komunikat, a wklejenie listy zaraz potem nie powtarza „Nazwa zapisana.” — de09b04
- [x] 2.5 Strona usuwania pokazuje nazwę i liczbę słówek; „Anuluj” wraca do zestawu, a „Usuń na stałe” na listę z komunikatem — de09b04
- [x] 2.6 Ekrany są czytelne na telefonie (375 px) w Chromium i Firefoksie, także przy nazwie ze 100 znaków bez spacji — de09b04

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — f0bb29d
- [x] 3.2 Testy bazy przechodzą: `npx supabase test db` — f0bb29d
- [x] 3.3 Lint przechodzi: `npm run lint` — f0bb29d
- [x] 3.4 Sprawdzanie typów przechodzi: `npx astro check` — f0bb29d

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks` — 4bf601f

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `allow_rename_delete_word_sets`, a `db push` kończy się bez błędu; uprawnienia jak lokalnie — 4bf601f
- [x] 4.3 Test dymny przechodzi na produkcji, a log Workera nie ma błędów — 4bf601f
- [x] 4.4 Konta testowe z przebiegu na produkcji są usunięte — 4bf601f
