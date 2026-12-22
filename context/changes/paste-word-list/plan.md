# Wklejenie listy słówek z podglądem — Implementation Plan

## Overview

Uczeń otwiera swój zestaw, wkleja listę w formacie „niemieckie ; polskie” (jedno słówko w wierszu), widzi podgląd rozpoznanych i odrzuconych wierszy z powodem odrzucenia i zapisuje rozpoznane słówka. Odrzucone wiersze wracają do pola tekstowego do poprawy. To wycinek S-02 roadmapy (FR-007, FR-008) i guardrail PRD „żaden wklejony wiersz nie znika po cichu”. Wprowadza drugą tabelę z danymi ucznia (`words`) i pierwszą stronę pojedynczego zestawu.

## Current State Analysis

- Baza: jedna tabela `public.word_sets` (`supabase/migrations/20261222163440_create_word_sets.sql`) z RLS `select`/`insert` dla `authenticated`, właściciel ustawiany przez `default auth.uid()`. Nie ma tabeli słówek.
- Strony: `/sets` (`src/pages/sets/index.astro`) tworzy zestaw i pokazuje listę nazw jako zwykłe `<li>` — nie ma linku ani strony pojedynczego zestawu.
- Serwis: `src/lib/services/word-sets.ts` celowo nie filtruje po `user_id` (komentarz w liniach 7-10): widoczność wynika tylko z RLS, a test dymny sprawdza izolację przez stronę.
- Ochrona tras: `src/middleware.ts:4,20` — `PROTECTED_ROUTES = ["/dashboard", "/sets"]` z dopasowaniem `pathname.startsWith("/sets/")`, więc `/sets/<id>` jest chronione bez zmian.
- Wzorzec formularzy: endpoint w `src/pages/api/` z zod i przekierowaniem `?error=` (`src/pages/api/sets/index.ts`). Ten wzorzec nie zachowuje treści pola tekstowego, a odrzucone wiersze muszą do niego wrócić.
- Testy: jedyny test zachowania to `scripts/smoke.mjs` (18 kroków, dwa konta, HTTP bez przeglądarki); brak runnera testów jednostkowych. Zadanie `smoke` w CI stosuje migracje przez `supabase start`.
- Wydanie: S-01 potwierdził kolejność „migracja na produkcji → scalenie” (`context/archive/2026-12-22-first-word-set/plan.md`, faza 4).

## Desired End State

Uczeń na `/sets` klika nazwę zestawu i trafia na `/sets/<id>`. Widzi tam słówka zestawu w kolejności dodania i pole do wklejenia listy. Po kliknięciu „Pokaż podgląd” widzi tabelę wierszy: rozpoznane (niemieckie, polskie) i odrzucone (treść wiersza i powód) oraz przycisk „Zapisz rozpoznane (N)”. Po zapisie widzi „Zapisane słówka: N” i „Odrzucone wiersze: M”, nowe słówka na liście, a w polu tekstowym tylko odrzucone wiersze. Ponowne zapisanie tej samej listy niczego nie dubluje. Drugie konto pod adresem cudzego zestawu dostaje 404.

Weryfikacja: `npm run smoke` przechodzi lokalnie i w CI z nowymi krokami wklejania, duplikatów i izolacji; ten sam przepływ działa na produkcji po migracji i wdrożeniu.

### Key Discoveries:

- `/sets/<id>` jest już chronione przez middleware (`src/middleware.ts:20`) — nie trzeba dopisywać trasy.
- Astro przy `output: "server"` ma domyślnie włączone `security.checkOrigin`, które obejmuje także POST do stron (`node_modules/astro/dist/core/pages/handler.js`); test dymny wysyła nagłówek `Origin` (`scripts/smoke.mjs:32`). `await Astro.request.formData()` owinąć w `try/catch` jak `src/pages/api/sets/index.ts:26-32`.
- `Astro.response.status = 404` zmienia tylko kod; treść „Nie znaleziono zestawu” renderuje sama strona.
- Sprawdzone na lokalnej bazie: `upsert` z `onConflict: "set_id,pair_key"` i `ignoreDuplicates: true` daje `ON CONFLICT DO NOTHING RETURNING`, działa z samymi uprawnieniami `select`/`insert` i zwraca tylko wstawione wiersze; dwie równe pary w jednym wklejeniu dają jeden wiersz bez błędu. Wiersze nie mogą zawierać klucza `pair_key` (kolumna generowana).
- `insert` do cudzego zestawu kończy się błędem RLS całego żądania, nie cichym pominięciem — strona zwraca 404, zanim do tego dojdzie.
- `now()` w Postgresie ma jedną wartość na transakcję, więc wszystkie wiersze jednego wklejenia mają ten sam `created_at`; kolejność wierszy w wklejeniu musi nieść osobna kolumna `position`.
- Polityka `insert` z warunkiem tylko na `user_id` pozwoliłaby dopisać słówko do cudzego zestawu przez API Supabase z kluczem publicznym — warunek musi sprawdzać właściciela zestawu.

## What We're NOT Doing

- Poprawianie i usuwanie słówek (S-08) — bez polityk `update`/`delete` dla `words`.
- Zmiana nazwy i usuwanie zestawu (S-07).
- Pola powtórek SM-2 (termin, odstęp, łatwość) — dojdą migracją w S-03.
- Podgląd na żywo w przeglądarce (wyspa React) — podgląd liczy serwer.
- Inne formaty listy (tabulator, myślnik, dwukropek) i import z plików (Non-Goal PRD).
- Wpisanie średnika w tłumaczeniu — wiersz z kilkoma średnikami jest odrzucany.
- Licznik słówek na liście zestawów i paginacja listy słówek.
- Runner testów jednostkowych — wchodzi w module testów (M3); parser sprawdza test dymny.

## Implementation Approach

Od bazy w górę: tabela `words` z RLS i unikalną parą → parser listy (czysta funkcja) i serwis słówek → strona `/sets/[id]` obsługująca GET (lista), POST `intent=preview` (podgląd) i POST `intent=save` (zapis) → kroki testu dymnego → wydanie.

Strona sama obsługuje POST zamiast endpointu w `src/pages/api/`. To świadome odstępstwo od wzorca z `AGENTS.md`: po zapisie odrzucone wiersze muszą wrócić do pola tekstowego, a przekierowanie by je zgubiło (lista jest za długa na adres, a aplikacja nie ma sesji serwerowej). Wejście formularza nadal parsuje zod, a ochronę przed obcym Origin daje Astro.

Duplikaty blokuje baza: unikalny indeks na `(set_id, pair_key)`, gdzie `pair_key` to znormalizowana para wyliczana przez bazę, i wstawianie z `ON CONFLICT DO NOTHING`. Dzięki temu podwójne kliknięcie „Zapisz” albo ponowne wysłanie formularza po odświeżeniu nie dubluje słówek. Liczbę zapisanych słówek podaje baza; rozpoznany wiersz, którego baza nie wstawiła, jest raportowany jako „już jest w zestawie”, więc nic nie znika po cichu.

## Critical Implementation Details

- **Jedna normalizacja pary** — duplikat to ta sama para po: `trim`, zamianie każdego ciągu białych znaków na jedną spację i małych literach. Parser (TypeScript) i kolumna `pair_key` (SQL) muszą liczyć to samo; rozstrzyga baza, a raport zapisu opiera się na wierszach faktycznie zwróconych przez `insert`, nie na przewidywaniu parsera.
- **Kolejność wydania** — jak w S-01: migracja na produkcji przed scaleniem PR, bo scalenie od razu wdraża kod czytający `words`.
- **Kodowanie pliku typów** — typy generować w Git Bash albo zapisać jawnie w UTF-8 (przekierowanie `>` w PowerShell zapisuje UTF-16).

## Phase 1: Schemat słówek i reguły dostępu

### Overview

Tabela słówek z regułami dostępu działa na lokalnej bazie, a klient Supabase zna jej typy.

### Changes Required:

#### 0. Gałąź robocza

**File**: gałąź `feat/paste-word-list` (już utworzona z `main` przez `/10x-new`)

**Intent**: Wszystkie commity faz 1–3 powstają na tej gałęzi; na `main` trafiają przez PR w fazie 4.

**Contract**: Brak commitów tej zmiany bezpośrednio na `main`.

#### 1. Migracja tabeli słówek

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_create_words.sql` (przez `npx supabase migration new create_words`)

**Intent**: Dodać tabelę słówek należących do zestawu ucznia i zamknąć ją regułami tak, by uczeń czytał i dodawał słówka tylko we własnych zestawach.

**Contract**: Tabela `public.words`:

- `id uuid` — klucz główny, domyślnie `gen_random_uuid()`
- `set_id uuid not null` — klucz obcy do `public.word_sets(id)` z `on delete cascade`
- `user_id uuid not null` — domyślnie `auth.uid()`, klucz obcy do `auth.users(id)` z `on delete cascade`
- `german text not null`, `polish text not null` — ograniczenie: długość po `btrim` od 1 do 100 znaków
- `position integer not null` — numer wiersza w wklejeniu, `>= 0`
- `created_at timestamptz not null` — domyślnie `now()`
- `pair_key text` — kolumna generowana `stored`: znormalizowane `german` i `polish` w kolejności: ciągi białych znaków → jedna spacja, potem `btrim`, potem `lower` — czyli `lower(btrim(regexp_replace(x, '\s+', ' ', 'g')))`; `btrim` przed zwinięciem zostawiłby wiodącą twardą spację lub tabulator, bo usuwa tylko spacje ASCII — połączone separatorem `chr(31)` (znak sterujący, którego nie da się wpisać w pole; średnik nie wystarczy, bo wiersz wstawiony bezpośrednio przez API Supabase może go zawierać)
- unikalny indeks `(set_id, pair_key)`; indeks `(set_id, created_at, position)` pod listę

Reguły: RLS włączone. Polityka `select` dla `authenticated`: `user_id = (select auth.uid())`. Polityka `insert` dla `authenticated` z `with check`: `user_id = (select auth.uid())` **oraz** istnieje wiersz `word_sets` o `id = set_id` i `user_id = (select auth.uid())`. Brak polityk `update`/`delete` i brak polityk dla `anon`. Uprawnienia: `revoke all` dla `anon` i `authenticated`, potem `grant select, insert` dla `authenticated`.

#### 2. Typy bazy i encji

**File**: `src/lib/database.types.ts` (regenerowany), `src/types.ts`

**Intent**: Kod zna tabelę `words`; strony i serwisy dostają typy słówka i wyniku parsowania.

**Contract**: `npx supabase gen types typescript --local` (UTF-8). `src/types.ts` eksportuje `Word` (`id`, `german`, `polish` z wiersza `words`) oraz typy wyniku parsera: wiersz rozpoznany (`lineNumber`, `german`, `polish`) i odrzucony (`lineNumber`, `text`, `reason`).

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Tabela `words` ma włączone RLS i dokładnie dwie polityki (`select`, `insert`) dla `authenticated`
- Zapytanie SQL jako użytkownik B (rola `authenticated`, `request.jwt.claims` z jego `sub`) nie widzi słówek zestawu użytkownika A, a `insert` słówka do zestawu A kończy się błędem RLS
- Dwa wstawienia tej samej pary różniącej się wielkością liter i spacjami (`der Hund ; pies`, `Der  Hund ; Pies`) do jednego zestawu kończą się naruszeniem unikalności

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Strona zestawu: podgląd i zapis

### Overview

Uczeń otwiera zestaw, wkleja listę, widzi podgląd i zapisuje rozpoznane słówka; odrzucone wiersze wracają do pola.

### Changes Required:

#### 1. Parser listy

**File**: `src/lib/services/word-list.ts` (nowy)

**Intent**: Jedna czysta funkcja zamienia wklejony tekst na wiersze rozpoznane i odrzucone; nie używa bazy ani Astro, żeby w module testów dało się ją objąć testem jednostkowym.

**Contract**: `parseWordList(text: string)` zwraca `{ recognized, rejected, tooManyLines }`. Reguły, w kolejności sprawdzania dla każdego wiersza (podział po `\r?\n`, numer wiersza liczony od 1 w oryginalnym tekście):

- wiersz pusty lub z samych białych znaków — pomijany, nie trafia do wyniku
- brak `;` → odrzucony „brak średnika”
- więcej niż jeden `;` → odrzucony „za dużo średników”
- pusta strona niemiecka / polska po `trim` → odrzucony „brak słówka niemieckiego” / „brak tłumaczenia”
- strona dłuższa niż 100 znaków (po normalizacji spacji) → odrzucony „za długie (ponad 100 znaków)”
- ta sama znormalizowana para co wcześniejszy rozpoznany wiersz tej listy → odrzucony „powtórzone na liście”
- w przeciwnym razie rozpoznany; zapisywane wartości mają usunięte skrajne spacje i ciągi spacji zamienione na jedną, wielkość liter bez zmian

Więcej niż 200 niepustych wierszy → `tooManyLines: true` i strona nie parsuje dalej ani nie zapisuje (komunikat „Wklej najwyżej 200 wierszy naraz.”, tekst zostaje w polu). Eksportuje też `pairKey(german, polish)` z tą samą normalizacją co kolumna `pair_key` oraz stałe limitów.

#### 2. Serwis słówek

**File**: `src/lib/services/words.ts` (nowy)

**Intent**: Dostęp do zestawu i jego słówek dla strony, z tą samą zasadą co `word-sets.ts`: bez filtra po `user_id`, widoczność wynika z RLS.

**Contract**:

- `getWordSet(supabase, id)` → zestaw albo `null` (cudzy lub nieistniejący)
- `listWords(supabase, setId)` → słówka posortowane po `created_at`, potem `position`
- `addWords(supabase, setId, recognized)` → wstawia wiersze (`set_id`, `german`, `polish`, `position` = indeks w liście rozpoznanych) przez `upsert` z `onConflict: "set_id,pair_key"` i `ignoreDuplicates: true`, z `.select()`; zwraca wstawione wiersze i rozpoznane, których baza nie wstawiła (duplikaty)
- błędy logowane `console.error` jak w `word-sets.ts`, na zewnątrz ogólny komunikat

Przed podglądem strona oznacza rozpoznane wiersze, których `pairKey` jest już w zestawie, jako odrzucone „już jest w zestawie”; przy zapisie rozstrzyga wynik `addWords`.

#### 3. Strona zestawu

**File**: `src/pages/sets/[id].astro` (nowa)

**Intent**: Lista słówek zestawu, pole do wklejenia, podgląd i zapis w jednym formularzu.

**Contract**:

- `id` spoza formatu UUID albo `getWordSet` zwraca `null` → status 404 i tekst „Nie znaleziono zestawu.” z linkiem do `/sets`
- GET: nazwa zestawu, słówka (`niemieckie — polskie`) w kolejności dodania albo „Ten zestaw nie ma jeszcze słówek.”, pole `textarea name="text"` z podpowiedzią formatu, przycisk `intent=preview` „Pokaż podgląd”
- POST: formularz parsowany zod (`intent` ∈ `preview` | `save`, `text` do 50 000 znaków); błąd wejścia → komunikat na stronie, tekst zostaje
- `intent=preview`: tabela wierszy w kolejności z listy — rozpoznane (niemieckie, polskie) i odrzucone (numer wiersza, treść, powód); podsumowanie „Rozpoznane: N, odrzucone: M”; przy N > 0 przycisk `intent=save` „Zapisz rozpoznane (N)”; tekst zostaje w polu
- `intent=save`: ponowne parsowanie tego samego tekstu, `addWords`, odpowiedź (bez przekierowania) z „Zapisane słówka: N” i „Odrzucone wiersze: M” (odrzucone przez parser + duplikaty z bazy), listą odrzuconych z powodami i odświeżoną listą słówek. Pole tekstowe zawiera tylko oryginalne treści wierszy odrzuconych za format („brak średnika”, „za dużo średników”, pusta strona, „za długie”); duplikaty („powtórzone na liście”, „już jest w zestawie”) są już w zestawie, więc są tylko w raporcie i do pola nie wracają
- komunikaty i etykiety po polsku, wygląd jak `src/pages/sets/index.astro`; bez Reacta

#### 4. Linki z listy zestawów

**File**: `src/pages/sets/index.astro`

**Intent**: Z listy zestawów da się wejść do zestawu.

**Contract**: Każda pozycja listy to link `href="/sets/<id>"` z nazwą zestawu.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- Dotychczasowy test dymny nadal przechodzi: `npm run smoke`

#### Manual Verification:

- Klik w zestaw na `/sets` otwiera `/sets/<id>` z pustym stanem
- Podgląd listy z wierszem poprawnym, pustym, bez średnika, z dwoma średnikami, z pustą stroną, z ponad 100 znakami i powtórzonym pokazuje każdy niepusty wiersz z właściwym statusem i powodem
- Zapis dodaje rozpoznane słówka w kolejności z listy, a w polu zostają tylko wiersze odrzucone za format (bez duplikatów)
- Ponowny zapis tej samej listy pokazuje „Zapisane słówka: 0” i wiersze „już jest w zestawie”
- Lista ponad 200 wierszy daje komunikat o limicie i nic nie zapisuje
- Strona jest czytelna i używalna przy szerokości telefonu

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny sprawdza wklejanie, podgląd, zapis, duplikaty i izolację zestawów między kontami; README opisuje nową trasę.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-02 automatycznym testem z perspektywy użytkownika, uruchamianym lokalnie i w CI.

**Contract**: Identyfikator zestawu konta A odczytany z odpowiedzi `/sets` i zapamiętany w zmiennej modułu, którą czytają funkcje dalszych kroków (tablica kroków nie przekazuje wartości między krokami). Wyrażenie musi wymagać UUID (np. `href="\/sets\/([0-9a-f-]{36})"`), bo Topbar ma też link `href="/sets"` (`src/components/Topbar.astro:10`). Nowe oczekiwanie `count: [tekst, n]` — tekst występuje w treści dokładnie `n` razy. Nowe kroki:

- niezalogowany: GET `/sets/<id A>` → 302 na `/auth/signin` (krok przed zalogowaniem używa stałego UUID, bo id zestawu jeszcze nie istnieje)
- konto A: podgląd listy z wierszami poprawnymi, pustym, bez średnika, z dwoma średnikami i powtórzonym → 200, treść zawiera oba rozpoznane słówka, powody „brak średnika”, „za dużo średników”, „powtórzone na liście” i „Zapisz rozpoznane (2)”
- konto A: zapis tej listy → 200, „Zapisane słówka: 2”
- konto A: GET zestawu → zawiera oba słówka
- konto A: ponowny zapis → „Zapisane słówka: 0” i „już jest w zestawie”
- konto A: dwa **równoczesne** zapisy (`Promise.all`) nowej listy z dwoma słówkami, potem GET zestawu → każde z tych słówek występuje dokładnie raz (`count`); sprawdza unikalny indeks, bo przy wyścigu żadne sprawdzenie w aplikacji nie widzi drugiego zapisu
- konto B: GET `/sets/<id A>` → 404; POST zapisu do `/sets/<id A>` → 404

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: Opis tras i testu dymnego odpowiada stanowi aplikacji.

**Contract**: Wiersz `/sets/[id]` w tabeli tras; opis testu dymnego wspomina wklejanie listy i duplikaty.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Po teście dymnym zestaw konta A ma w lokalnej bazie dokładnie 4 słówka (zapytanie SQL `count(*)` po `set_id`)

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 4: Wydanie

### Overview

Zmiana trafia na produkcję w bezpiecznej kolejności: najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request

**File**: gałąź `feat/paste-word-list`

**Intent**: Przepuścić zmianę przez CI przed dotknięciem produkcji.

**Contract**: Push gałęzi i PR do `main`; oba zadania CI (`ci`, `smoke`) zielone. Scalenie dopiero po kroku 2.

#### 2. Migracja na produkcyjnej bazie

**File**: brak zmian w repozytorium

**Intent**: Zastosować migrację na produkcyjnym projekcie Supabase przed wdrożeniem kodu.

**Contract**: Wykonuje autor albo agent na wyraźną zgodę autora: `npx supabase link --project-ref <ref>`, `npx supabase db push --linked --dry-run` (lista zawiera tylko migrację `create_words`), `npx supabase db push --linked`.

#### 3. Scalenie i sprawdzenie produkcji

**File**: brak zmian w repozytorium

**Intent**: Wdrożyć kod i potwierdzić przepływ na produkcji.

**Contract**: Scalenie PR wdraża produkcję przez Workers Builds. Sprawdzenie: test dymny z `BASE_URL` produkcji przy włączonym `wrangler tail --status error`, potem usunięcie kont `smoke-*@example.com` utworzonych przez ten przebieg (ich zestawy i słówka usuwa kaskada).

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `create_words`, a `db push` kończy się bez błędu
- Test dymny przechodzi na produkcji
- `wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia
- Konta testowe z przebiegu na produkcji są usunięte

**Implementation Note**: Faza zależy od działań na produkcji; scalenie dopiero po potwierdzeniu migracji.

---

## Testing Strategy

### Unit Tests:

- Brak runnera w tej zmianie. Parser jest czystą funkcją bez zależności, przygotowaną pod testy jednostkowe w module testów: przypadki z listy reguł w fazie 2 (każdy powód odrzucenia, pusty wiersz, `\r\n`, normalizacja spacji, limit 200).

### Integration Tests:

- `scripts/smoke.mjs`: ochrona `/sets/<id>`, podgląd z powodami odrzucenia, zapis, idempotentny ponowny zapis, 404 dla cudzego zestawu przy odczycie i zapisie. Uruchamiany lokalnie i w zadaniu `smoke` CI.

### Manual Testing Steps:

1. Zaloguj się, utwórz zestaw, kliknij go na `/sets`.
2. Wklej: `der Hund ; pies`, pusty wiersz, `die Katze ; kot`, `brak średnika`, `der See ; jezioro ; die See`, ` ; pusty`, `Der  Hund ; Pies`; kliknij „Pokaż podgląd” — 2 rozpoznane, 4 odrzucone z powodami, pusty wiersz pominięty.
3. Kliknij „Zapisz rozpoznane (2)” — „Zapisane słówka: 2”, „Odrzucone wiersze: 4”; w polu zostają 3 wiersze odrzucone za format (bez powtórzonego „Der Hund ; Pies”), słówka na liście w kolejności z listy.
4. Wklej ponownie `der Hund ; pies` i zapisz — „Zapisane słówka: 0”, wiersz „już jest w zestawie”.
5. Wklej 201 niepustych wierszy — komunikat o limicie, nic nie zapisane.
6. Drugim kontem otwórz adres zestawu pierwszego konta — 404.
7. Powtórz kroki 1–4 i 6 na produkcji po wydaniu (test dymny).

## Performance Considerations

Zapis to jedno zapytanie `insert` z maksymalnie 200 wierszami; podgląd to jedno zapytanie o klucze par zestawu i parsowanie w pamięci. Przy limicie 200 wierszy praca procesora mieści się daleko pod limitem 10 ms na żądanie z `infrastructure.md`; po wydaniu warto spojrzeć w Workers Logs na czas procesora POST `/sets/<id>`.

## Migration Notes

- Migracja tylko dodaje tabelę; działająca wersja produkcyjna jej nie używa, więc zastosowanie przed wdrożeniem jest bezpieczne.
- `npx wrangler rollback` nie cofa bazy; po cofnięciu kodu tabela zostaje i nie szkodzi starszej wersji.
- Usunięcie zestawu (S-07) usunie jego słówka kaskadą (`on delete cascade` na `set_id`).
- S-03 doda do `words` kolumny powtórek kolejną migracją addytywną.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-02)
- Wymagania: `context/foundation/prd.md` (FR-007, FR-008, Guardrails, Access Control)
- Poprzednia zmiana: `context/archive/2026-12-22-first-word-set/plan.md`
- Wzorzec migracji i RLS: `supabase/migrations/20261222163440_create_word_sets.sql`
- Wzorzec serwisu: `src/lib/services/word-sets.ts`
- Wzorzec strony: `src/pages/sets/index.astro`
- Ochrona tras: `src/middleware.ts:4,20`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Schemat słówek i reguły dostępu

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — ec08978
- [x] 1.2 Lint przechodzi: `npm run lint` — ec08978
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — ec08978

#### Manual

- [x] 1.4 Tabela `words` ma włączone RLS i dokładnie dwie polityki (`select`, `insert`) dla `authenticated` — ec08978
- [x] 1.5 Zapytanie SQL jako użytkownik B nie widzi słówek zestawu A, a `insert` do zestawu A kończy się błędem RLS — ec08978
- [x] 1.6 Dwa wstawienia tej samej pary różniącej się wielkością liter i spacjami kończą się naruszeniem unikalności — ec08978

### Phase 2: Strona zestawu: podgląd i zapis

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 6f4704c
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 6f4704c
- [x] 2.3 Build przechodzi: `npm run build` — 6f4704c
- [x] 2.4 Dotychczasowy test dymny nadal przechodzi: `npm run smoke` — 6f4704c

#### Manual

- [x] 2.5 Klik w zestaw na `/sets` otwiera `/sets/<id>` z pustym stanem — 6f4704c
- [x] 2.6 Podgląd pokazuje każdy niepusty wiersz z właściwym statusem i powodem — 6f4704c
- [x] 2.7 Zapis dodaje rozpoznane słówka w kolejności z listy, a w polu zostają tylko wiersze odrzucone za format (bez duplikatów) — 6f4704c
- [x] 2.8 Ponowny zapis tej samej listy pokazuje „Zapisane słówka: 0” i wiersze „już jest w zestawie” — 6f4704c
- [x] 2.9 Lista ponad 200 wierszy daje komunikat o limicie i nic nie zapisuje — 6f4704c
- [x] 2.10 Strona jest czytelna i używalna przy szerokości telefonu — 6f4704c

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — c61118d
- [x] 3.2 Lint przechodzi: `npm run lint` — c61118d
- [x] 3.3 Sprawdzanie typów przechodzi: `npx astro check` — c61118d

#### Manual

- [x] 3.4 Po teście dymnym zestaw konta A ma w lokalnej bazie dokładnie 4 słówka — c61118d

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks`

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `create_words`, a `db push` kończy się bez błędu
- [x] 4.3 Test dymny przechodzi na produkcji
- [x] 4.4 `wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia
- [x] 4.5 Konta testowe z przebiegu na produkcji są usunięte
