# Postęp zestawu jako „start” i „teraz” — plan implementacji

## Overview

Uczeń widzi postęp zestawu jako dwie wartości: „start” (odsetek słówek z poprawną pierwszą odpowiedzią) i „teraz” (odsetek opanowanych słówek). Obie liczą się tylko od słówek, na które już odpowiedział. Wartości są na stronie zestawu i na ekranie końca sesji. Liczy je jedna funkcja bazy danych, sprawdzana testami pgTAP (roadmapa S-04; PRD US-01, FR-015, Business Logic).

## Current State Analysis

- `public.word_progress` (migracja `20261222212929_create_review_progress.sql`) ma jeden wiersz na słówko, na które uczeń odpowiedział: `set_id`, `first_answer_correct`, `wrong_count`, `interval_days`, `due_on`. RLS: uczeń czyta tylko swoje wiersze; zapisuje wyłącznie funkcja `answer_word`.
- Strona zestawu `src/pages/sets/[id].astro` wczytuje zestaw i słówka; ma przycisk „Rozpocznij sesję”. Ekran końca sesji to gałąź „Na dziś koniec.” w `src/pages/sets/[id]/session.astro`.
- Usługa `src/lib/services/review-session.ts` woła funkcje bazy (`session_next`, `answer_word`) i zwraca `{ data, error }`; nie filtruje po `user_id` — decyduje RLS.
- Testy pgTAP: `supabase/tests/review_session.test.sql` (48) i `rls.test.sql` (20); uruchamia je też CI.
- Test dymny (38 kroków) po sesji konta A zostawia 4 słówka z odpowiedziami: 3 poprawne za pierwszym razem i „die Katze” z błędem.
- `context/foundation/infrastructure.md` wskazuje limit 10 ms czasu procesora na żądanie jako ryzyko dla tego ekranu.

## Desired End State

- Strona zestawu pokazuje sekcję „Postęp”: „Start: 75% (3 z 4)”, „Teraz: 75% (3 z 4)”, „Odpowiedziano na 4 z 4 słówek.”.
- Ta sama sekcja jest na ekranie „Na dziś koniec.”.
- Zestaw ze słówkami bez żadnej odpowiedzi pokazuje „Postęp pojawi się po pierwszej odpowiedzi w sesji.”; zestaw bez słówek nie pokazuje sekcji.
- Regułę liczy funkcja `set_progress`; innego ucznia dane nie wpływają na wynik i nie są widoczne.
- Czas procesora stron zestawu i sesji na produkcji jest zmierzony i zapisany w tym planie.

Weryfikacja: testy pgTAP, test dymny lokalnie, w CI i na produkcji, ręczne sprawdzenie w przeglądarce, odczyt `cpuTime` z `wrangler tail --format json`.

### Key Discoveries:

- Z reguły PRD wynika, że „teraz” nie jest niższe od „startu” bez błędu: słówko z poprawną pierwszą odpowiedzią i `wrong_count = 0` jest zawsze opanowane.
- Odstępy SM-2 to 1, 6, potem co najmniej `round(6 · 1.3) = 8`, więc trzecia poprawna odpowiedź z rzędu zawsze daje odstęp ≥ 7, a druga (6 dni) jeszcze nie.
- `interval_days` zmienia się tylko przy odpowiedzi, a `due_on − dziś` maleje codziennie. Reguła oparta na `due_on` obniżałaby „teraz” bez błędu ucznia.
- Procent może spaść bez błędu, gdy rośnie mianownik (nowe słówka z błędną pierwszą odpowiedzią) — dlatego ekran pokazuje też liczby.
- `wrangler tail --format json` podaje `cpuTime`. Jeden pomiar strony logowania na produkcji (2026-12-23) dał 28 ms przy wyniku `ok`, więc 10 ms bywa przekraczane już dziś bez błędu.
- Supabase nadaje nowym funkcjom `EXECUTE` rolom `anon` i `authenticated`; trzeba je jawnie odebrać (jak w S-03).

## What We're NOT Doing

- Postępu na liście zestawów `/sets` i na `/dashboard`.
- Osobnej strony postępu, wykresów, pasków i historii w czasie.
- Postępu na ekranie werdyktu po każdej odpowiedzi.
- Zmian w SM-2, ocenie odpowiedzi i tabelach postępu.
- Przejścia na płatny plan Workers (pomiar tylko dostarcza danych do decyzji).

## Implementation Approach

Funkcja `set_progress` agreguje w bazie cztery liczby dla zestawu, więc Worker dostaje jeden wiersz niezależnie od wielkości zestawu. Wspólny komponent Astro zamienia liczby na tekst i jest użyty w dwóch miejscach. Migracja jest addytywna i trafia na produkcję przed kodem.

## Critical Implementation Details

- **Reguła opanowania:** `interval_days >= 7 or (first_answer_correct and wrong_count = 0)`.
- **Zaokrąglanie:** procent to `Math.round(100 · liczba / odpowiedziane)`, z dwoma wyjątkami: 100% tylko przy komplecie, 0% tylko przy zerze (199 z 200 to 99%, 1 z 300 to 1%).
- **Błąd odczytu postępu** nie może zabrać uczniowi strony: sekcja pokazuje komunikat, strona zostaje z kodem 200, przyczyna trafia do logów.

## Phase 1: Reguła postępu w bazie

### Overview

Funkcja bazy zwraca liczby postępu zestawu, a testy pgTAP sprawdzają regułę i izolację kont.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_create_set_progress.sql` (przez `npx supabase migration new create_set_progress`)

**Intent**: Jedno miejsce z regułą „start” i „teraz”, tanie dla Workera.

**Contract**: `public.set_progress(p_set_id uuid)` → `table(total_count int, answered_count int, start_count int, now_count int)`; `language sql stable security invoker set search_path = ''`. Zawsze jeden wiersz: `total_count` — słówka zestawu; `answered_count` — słówka z wierszem postępu; `start_count` — z nich te z `first_answer_correct`; `now_count` — opanowane według reguły z „Critical Implementation Details”. Słówka wybiera `words.set_id`, a postęp jest dołączany po `word_id` (jak w `session_next`), nie po `word_progress.set_id` — ekran i sesja liczą te same słówka także wtedy, gdy S-08 pozwoli je przenosić. Obcy lub nieistniejący zestaw → same zera. `revoke execute ... from public, anon`; `grant execute ... to authenticated`.

#### 2. Typy

**File**: `src/lib/database.types.ts`, `src/types.ts`

**Intent**: Strony korzystają z typu wyniku funkcji.

**Contract**: `npx supabase gen types typescript --local`; w `src/types.ts` typ `SetProgress` z czterema liczbami.

#### 3. Testy pgTAP

**File**: `supabase/tests/set_progress.test.sql`, `supabase/tests/rls.test.sql`

**Intent**: Przypiąć regułę i jej granice.

**Contract**: `set_progress.test.sql` sprawdza: zestaw bez odpowiedzi (`answered_count` 0, `total_count` > 0); poprawna pierwsza odpowiedź → liczy się w „start” i „teraz”; błędna pierwsza → w mianowniku, poza obiema wartościami; błędna pierwsza i dwie poprawne (odstęp 6) → nieopanowane, trzecia poprawna → opanowane, „start” bez zmian; poprawna pierwsza i późniejszy błąd → w „start”, poza „teraz”; granica odstępu 6 i 7; zaległe słówko z odstępem ≥ 7 zostaje opanowane; postęp z innego zestawu nie wchodzi do wyniku; „teraz” ≥ „start” w zestawie bez błędów po pierwszej odpowiedzi. `rls.test.sql`: konto B dostaje zera dla zestawu A, `anon` nie może wykonać funkcji.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- `set_progress` działa z prawami wywołującego, a `anon` nie ma `EXECUTE` (zapytanie do `pg_proc`)

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Postęp na ekranach

### Overview

Uczeń widzi postęp na stronie zestawu i po skończonej sesji.

### Changes Required:

#### 1. Usługa

**File**: `src/lib/services/set-progress.ts`

**Intent**: Cienkie wywołanie funkcji bazy oraz zamiana liczby na procent.

**Contract**: `getSetProgress(supabase, setId)` → `{ data: SetProgress | null; error: string | null }` (RPC `set_progress`, błąd logowany `console.error`); `progressPercent(count, answered)` → liczba całkowita 0–100 według zasad zaokrąglania.

#### 2. Komponent

**File**: `src/components/SetProgress.astro`

**Intent**: Ten sam wygląd i tekst w obu miejscach.

**Contract**: Właściwość `progress: SetProgress | null`. `null` → „Nie udało się wczytać postępu. Odśwież stronę.” z `role="alert"`; `total_count = 0` → nic; `answered_count = 0` → „Postęp pojawi się po pierwszej odpowiedzi w sesji.”; inaczej sekcja z nagłówkiem „Postęp”, listą `<dl>` z „Start” i „Teraz” (`75% (3 z 4)`), krótkim opisem każdej wartości („poprawnie za pierwszym razem”, „opanowane”) i linią „Odpowiedziano na 4 z 4 słówek.” (przy zestawie z jednym słówkiem: „na 1 z 1 słówka.”). Wartość `75% (3 z 4)` jest jednym ciągłym tekstem w jednym elemencie, bo test dymny szuka jej w HTML. Styl jak pozostałe karty na stronie; czytelne przy 375 px.

#### 3. Strona zestawu

**File**: `src/pages/sets/[id].astro`

**Intent**: Postęp widoczny od razu po wejściu w zestaw.

**Contract**: Komponent pod przyciskiem „Rozpocznij sesję”, przed formularzem wklejania, liczony po ewentualnym zapisie słówek (POST). Odczyt postępu równolegle z listą słówek (`Promise.all`).

#### 4. Koniec sesji

**File**: `src/pages/sets/[id]/session.astro`

**Intent**: Spełnić kryterium US-01 „po sesji postęp zestawu pokazuje »teraz« i »start«”.

**Contract**: Komponent w gałęzi „Na dziś koniec.”; postęp czytany tylko w tej gałęzi, nie przy pytaniu ani werdykcie.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Zestaw bez odpowiedzi pokazuje wskazówkę, a zestaw bez słówek nie pokazuje sekcji postępu
- Po sesji z jedną poprawną i jedną błędną odpowiedzią oba ekrany pokazują „50% (1 z 2)” dla obu wartości i liczbę słówek, na które odpowiedziano
- Sekcja jest czytelna na telefonie (375 px) w Chromium i Firefoksie

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny sprawdza postęp oczami ucznia; README opisuje, co znaczą obie wartości.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-04 testem lokalnie, w CI i na produkcji.

**Contract**: Konto A: strona zestawu przed sesją zawiera „Postęp pojawi się po pierwszej odpowiedzi w sesji.”; ekran końca sesji zawiera `75% (3 z 4)` dokładnie 2 razy (start i teraz) oraz „Odpowiedziano na 4 z 4 słówek.”; strona zestawu po sesji zawiera to samo. Istniejące kroki 404 konta B dla zestawu A sprawdzają dodatkowo brak „Odpowiedziano na”. Kontrola testu: po celowym zepsuciu reguły w bazie krok końca sesji musi być czerwony.

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: README odpowiada stanowi aplikacji.

**Contract**: Opis `/sets/[id]` i `/sets/[id]/session` w tabeli tras wspomina postęp; sekcja o testach bazy wymienia `set_progress`; jedno zdanie o znaczeniu „start” i „teraz”.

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

Najpierw baza, potem kod, na końcu pomiar czasu procesora.

### Changes Required:

#### 1. Pull request

**File**: gałąź `feat/set-progress-start-now`

**Intent**: Przepuścić zmianę przez CI przed produkcją.

**Contract**: PR do `main`; zadania `ci` i `smoke` zielone. Scalenie dopiero po kroku 2.

#### 2. Migracja na produkcyjnej bazie

**File**: brak zmian w repozytorium

**Intent**: Funkcja istnieje, zanim zawoła ją kod.

**Contract**: `npx supabase db push --linked --dry-run` (tylko `create_set_progress`), potem `npx supabase db push --linked` i sprawdzenie uprawnień funkcji.

#### 3. Scalenie, sprawdzenie i pomiar

**File**: `context/changes/set-progress-start-now/plan.md` (wynik pomiaru)

**Intent**: Potwierdzić działanie i zamknąć ryzyko limitu procesora z `infrastructure.md` liczbami.

**Contract**: Po wdrożeniu test dymny z `BASE_URL` produkcji przy `wrangler tail --format json`. Z logu: brak wyników innych niż `ok` oraz `cpuTime` dla `/sets/<id>`, `/sets/<id>/session` i, dla porównania, `/auth/signin`; mediana, maksimum i liczba pomiarów zapisane w sekcji „Pomiar czasu procesora” tego planu. Sam test dymny daje po kilka żądań na stronę, a pierwsze trafiają na zimny start, więc przed usunięciem kont dochodzi po co najmniej 10 wejść na każdą z trzech stron. Log `tail` zawiera adresy i nagłówki żądań: zostaje poza repozytorium i jest kasowany po odczycie. Potem usunięcie kont `smoke-*@example.com` z tego przebiegu.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `create_set_progress`, a `db push` kończy się bez błędu; uprawnienia funkcji jak lokalnie
- Test dymny przechodzi na produkcji, a log Workera nie ma wyników innych niż `ok`
- Czas procesora stron zestawu i sesji jest zmierzony i zapisany w planie
- Konta testowe z przebiegu na produkcji są usunięte

**Implementation Note**: Scalenie dopiero po potwierdzeniu migracji.

---

## Testing Strategy

### Unit Tests:

- Reguła i jej granice: `supabase/tests/set_progress.test.sql`. Zaokrąglanie procentu jest w TypeScript, a projekt nie ma testów jednostkowych TS; sprawdzam je jednorazowo w Fazie 2 na wartościach brzegowych (0, 1 z 300, 199 z 200, komplet).

### Integration Tests:

- `supabase/tests/rls.test.sql`: izolacja kont dla `set_progress`.
- `scripts/smoke.mjs`: postęp przed sesją, po sesji i na stronie zestawu.

### Manual Testing Steps:

1. Utwórz zestaw — bez słówek nie ma sekcji postępu; po wklejeniu 2 słówek jest wskazówka.
2. Odpowiedz raz poprawnie i raz błędnie — „Na dziś koniec.” pokazuje 50% (1 z 2) dla obu wartości.
3. Wróć do zestawu — te same liczby.

## Performance Considerations

Jedno dodatkowe wywołanie RPC na stronę zestawu (równolegle z listą słówek) i jedno na ekran końca sesji. Zapytanie używa indeksu `words (set_id, created_at, position)` i klucza głównego `word_progress (word_id)`.

## Migration Notes

Migracja addytywna (jedna funkcja). Wycofanie: wdrożenie poprzedniego kodu, potem `drop function public.set_progress(uuid)`.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-04)
- PRD: `context/foundation/prd.md` (US-01, FR-015, Business Logic)
- Ryzyko limitu procesora: `context/foundation/infrastructure.md`
- Wzorzec funkcji i testów: `supabase/migrations/20261222212929_create_review_progress.sql`, `supabase/tests/`

## Pomiar czasu procesora

Produkcja, 2026-12-23, wersja z PR #13; `cpuTime` z `wrangler tail --format json`, test dymny i osobne wejścia na strony (w tym zestaw z 200 słówkami i ekran końca sesji).

| Strona                    | Pomiary | Mediana | 90. percentyl | Maksimum |
| ------------------------- | ------- | ------- | ------------- | -------- |
| `GET /sets/<id>`          | 18      | 11 ms   | 54 ms         | 55 ms    |
| `GET /sets/<id>/session`  | 50      | 8 ms    | 34 ms         | 48 ms    |
| `POST /sets/<id>`         | 12      | 20 ms   | 41 ms         | 63 ms    |
| `POST /sets/<id>/session` | 12      | 12 ms   | 32 ms         | 75 ms    |
| `GET /auth/signin`        | 21      | 6 ms    | 44 ms         | 46 ms    |

- Wszystkie 154 zarejestrowane żądania mają wynik `ok`, bez wyjątków i błędów w logach. Podgląd logów pokazał tylko część ruchu, ale każde wejście pomiarowe odpowiedziało kodem 200, więc przekroczenie limitu nie umknęło.
- Ekran postępu nie jest wyraźnie cięższy od strony logowania. Pojedyncze żądania każdej strony przekraczają 10 ms i nie kończą się błędem.
- Pomiar nie obejmuje ruchu wielu uczniów naraz (najwyżej trzy równoległe przebiegi). Jeśli w logach pojawi się wynik `exceededCpu`, `infrastructure.md` przewiduje przejście na plan za $5.

## Odstępstwa od planu

- **Faza 2:** opis wartości stoi pod liczbą, nie obok etykiety — na telefonie zawijał się i przesuwał liczby.
- **Faza 3:** po przeglądzie implementacji doszedł krok „późniejszy błąd obniża »teraz«, a nie »start«” oraz test pgTAP na wybór słówek po `words.set_id`.
- **Kolejność:** przegląd implementacji odbył się przed scaleniem PR #13, a poprawki weszły do tego samego PR.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Reguła postępu w bazie

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 9de18df
- [x] 1.2 Testy bazy przechodzą: `npx supabase test db` — 9de18df
- [x] 1.3 Lint przechodzi: `npm run lint` — 9de18df
- [x] 1.4 Sprawdzanie typów przechodzi: `npx astro check` — 9de18df

#### Manual

- [x] 1.5 `set_progress` działa z prawami wywołującego, a `anon` nie ma `EXECUTE` — 9de18df

### Phase 2: Postęp na ekranach

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 2cac0aa
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 2cac0aa
- [x] 2.3 Build przechodzi: `npm run build` — 2cac0aa

#### Manual

- [x] 2.4 Zestaw bez odpowiedzi pokazuje wskazówkę, a zestaw bez słówek nie pokazuje sekcji postępu — 2cac0aa
- [x] 2.5 Po sesji z jedną poprawną i jedną błędną odpowiedzią oba ekrany pokazują „50% (1 z 2)” dla obu wartości i liczbę słówek, na które odpowiedziano — 2cac0aa
- [x] 2.6 Sekcja jest czytelna na telefonie (375 px) w Chromium i Firefoksie — 2cac0aa

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — f99c31d
- [x] 3.2 Testy bazy przechodzą: `npx supabase test db` — f99c31d
- [x] 3.3 Lint przechodzi: `npm run lint` — f99c31d
- [x] 3.4 Sprawdzanie typów przechodzi: `npx astro check` — f99c31d

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks`

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `create_set_progress`, a `db push` kończy się bez błędu; uprawnienia funkcji jak lokalnie
- [x] 4.3 Test dymny przechodzi na produkcji, a log Workera nie ma wyników innych niż `ok`
- [x] 4.4 Czas procesora stron zestawu i sesji jest zmierzony i zapisany w planie
- [x] 4.5 Konta testowe z przebiegu na produkcji są usunięte
