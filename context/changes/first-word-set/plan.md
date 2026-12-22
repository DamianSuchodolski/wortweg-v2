# Pierwszy zestaw słówek — Implementation Plan

## Overview

Zalogowany uczeń tworzy zestaw słówek i widzi go na liście swoich zestawów pod `/sets`; zestawów innego ucznia nie widzi. To wycinek S-01 roadmapy (FR-004) i pierwsza zmiana z danymi ucznia: wprowadza pierwszą tabelę, reguły dostępu do wierszy, pierwszy endpoint z walidacją zod i pierwszą migrację na produkcyjnej bazie.

## Current State Analysis

- Baza: jest tylko `supabase/config.toml`; nie ma `supabase/migrations/`, tabel ani zapytań do bazy. Klient w `src/lib/supabase.ts:5-21` nie ma typów bazy.
- Endpointy: istnieją tylko `src/pages/api/auth/{signin,signup,signout}.ts`; czytają formularz przez `as string` (`signin.ts:6-7`), czego nowe endpointy nie mogą powtarzać. `zod` nie jest zależnością projektu.
- Ochrona tras: `src/middleware.ts:4` ma `PROTECTED_ROUTES = ["/dashboard"]` i dopasowuje początek ścieżki strony; endpointów pod `/api/` nie obejmuje.
- Interfejs: strony są po angielsku, w wyglądzie startera (`bg-cosmic`, karta z `backdrop-blur`; wzorzec: `src/pages/auth/signin.astro`). `src/pages/dashboard.astro` to zaślepka. `src/components/Topbar.astro` pokazuje e-mail, link „Dashboard” i wylogowanie.
- Testy: jedyny test zachowania to `scripts/smoke.mjs` — jedno konto, sprawdza tylko status i nagłówek `location`. Zadanie `smoke` w `.github/workflows/ci.yml:24-52` uruchamia `supabase start` na czystej bazie.
- Produkcja: baza produkcyjna ma tylko wbudowane logowanie; nie było jeszcze żadnej migracji. `context/foundation/infrastructure.md` wymaga zgody człowieka na każdą migrację produkcyjną i przypomina, że cofnięcie kodu nie cofa bazy.

## Desired End State

Uczeń po zalogowaniu wchodzi na `/sets`, wpisuje nazwę, zatwierdza i widzi nowy zestaw na górze listy. Drugie konto na tej samej stronie tego zestawu nie widzi. Niezalogowany trafia z `/sets` na `/auth/signin`.

Weryfikacja: `npm run smoke` przechodzi lokalnie i w CI z krokami dla dwóch kont; ten sam przepływ działa ręcznie na produkcji po migracji i wdrożeniu.

### Key Discoveries:

- Zadanie `smoke` w CI uruchamia `supabase start` na czystej bazie (`.github/workflows/ci.yml:36-39`). Założenie niepotwierdzone uruchomieniem: polecenie to samo stosuje migracje z `supabase/migrations/`. Droga wyjścia jest w fazie 4.
- `createClient()` zwraca `null` bez zmiennych środowiskowych (`src/lib/supabase.ts:6-8`); każde nowe wywołanie obsługuje tę gałąź.
- Wzorzec zgłaszania błędów formularza: przekierowanie z `?error=<zakodowany komunikat>` (`src/pages/api/auth/signin.ts:11,16`), odczyt przez `Astro.url.searchParams.get("error")` (`src/pages/auth/signin.astro:5`).
- Formularz bez stanu nie wymaga Reacta — `AGENTS.md` każe wtedy użyć pliku `.astro`.
- Test dymny wysyła nagłówek `Origin` (`scripts/smoke.mjs:28`), więc żądania POST formularzy przechodzą kontrolę pochodzenia Astro.

## What We're NOT Doing

- Zmiana nazwy i usuwanie zestawu (S-07) — także bez reguł dostępu dla tych operacji.
- Strona pojedynczego zestawu i dodawanie słówek (S-02).
- Zmiana `/dashboard`, przekierowań po logowaniu i tłumaczenie stron logowania (S-06).
- Nowy wygląd aplikacji — ekran używa stylu startera.
- Unikalność nazw zestawów — powtórki są dozwolone.
- Runner testów jednostkowych — wchodzi w S-03.
- Automatyczne migracje w CI.
- Zmiana `project_id` w `supabase/config.toml` i dodawanie `seed.sql`.

## Implementation Approach

Kolejność od bazy w górę: migracja i typy → serwis, endpoint i strona → test izolacji → wydanie. Kod aplikacji nie filtruje zestawów po użytkowniku; właściciela ustawia baza, a widoczność wynika wyłącznie z reguł dostępu. Dzięki temu krok testu dymnego „drugie konto nie widzi zestawu” sprawdza same reguły, a nie warunek w zapytaniu. Migracja tylko dodaje tabelę, więc jest zgodna wstecz: trafia na produkcję przed scaleniem i nie psuje działającej wersji.

## Critical Implementation Details

- **Kolejność wydania** — migracja musi być zastosowana na produkcji przed scaleniem PR do `main`, bo scalenie od razu wdraża kod, który czyta nową tabelę.
- **Kodowanie pliku typów** — przekierowanie `>` w PowerShell może zapisać plik w UTF-16, którego TypeScript nie odczyta; typy bazy generować w Git Bash albo zapisać jawnie w UTF-8.
- **Uprawnienia do tabeli** — migracja nadaje uprawnienia jawnie i nie polega na domyślnych uprawnieniach schematu `public`, żeby lokalna i produkcyjna baza zachowywały się tak samo.

## Phase 1: Schemat i reguły dostępu

### Overview

Tabela zestawów z regułami dostępu działa na lokalnej bazie, a klient Supabase zna jej typy.

### Changes Required:

#### 0. Gałąź robocza

**File**: gałąź `feat/first-word-set`

**Intent**: Utworzyć gałąź przed pierwszą zmianą, żeby żaden commit faz 1–3 nie trafił na `main` — push do `main` wdraża produkcję, a kod nie może wyjść przed migracją.

**Contract**: `git switch -c feat/first-word-set` z aktualnego `main`. Wszystkie commity tej zmiany powstają na tej gałęzi; na `main` trafiają dopiero przez PR w fazie 4.

#### 1. Migracja tabeli zestawów

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_create_word_sets.sql` (utworzyć przez `npx supabase migration new create_word_sets`)

**Intent**: Dodać tabelę zestawów słówek należących do ucznia i zamknąć ją regułami dostępu tak, by uczeń czytał i dodawał tylko własne zestawy.

**Contract**: Tabela `public.word_sets`:

- `id uuid` — klucz główny, domyślnie `gen_random_uuid()`
- `user_id uuid not null` — domyślnie `auth.uid()`, klucz obcy do `auth.users(id)` z `on delete cascade`
- `name text not null` — ograniczenie: długość po `btrim` od 1 do 100 znaków
- `created_at timestamptz not null` — domyślnie `now()`
- indeks na `(user_id, created_at desc)`

Reguły: RLS włączone; polityka `select` dla roli `authenticated` z warunkiem `user_id = (select auth.uid())`; polityka `insert` dla `authenticated` z tym samym warunkiem w `with check`. Brak polityk `update` i `delete` oraz brak polityk dla `anon`. Uprawnienia: `revoke all` dla `anon` i `authenticated`, potem `grant select, insert` dla `authenticated`.

#### 2. Typy bazy

**File**: `src/lib/database.types.ts` (nowy, generowany)

**Intent**: Mieć typy tabel w kodzie, żeby zapytania były sprawdzane przez `astro check`.

**Contract**: Wynik `npx supabase gen types typescript --local`, eksportujący typ `Database`. Plik jest generowany i nie jest poprawiany ręcznie: dodać `src/lib/database.types.ts` do ignorowanych w `eslint.config.js` oraz utworzyć `.prettierignore` z tą ścieżką (lint-staged uruchamia `eslint --fix` na każdym `*.ts`).

#### 3. Typowany klient i typ encji

**File**: `src/lib/supabase.ts`, `src/types.ts` (nowy)

**Intent**: Podpiąć typy bazy do klienta i wystawić typ zestawu dla stron i serwisów.

**Contract**: `createServerClient<Database>(...)`; zachowanie `null` bez zmian. `src/types.ts` eksportuje `WordSet` (wiersz `word_sets`: `id`, `name`, `created_at`) wyprowadzony z `Database`.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- W lokalnym Studio tabela `word_sets` ma włączone RLS i dokładnie dwie polityki: `select` i `insert` dla `authenticated`

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Tworzenie i lista zestawów

### Overview

Uczeń tworzy zestaw i widzi listę swoich zestawów na chronionej stronie `/sets`.

### Changes Required:

#### 1. Zależność zod

**File**: `package.json`, `package-lock.json`

**Intent**: Dodać zod jako bezpośrednią zależność, bo to pierwszy endpoint poza `auth/`.

**Contract**: `npm install zod`.

#### 2. Serwis zestawów

**File**: `src/lib/services/word-sets.ts` (nowy)

**Intent**: Zebrać zapytania o zestawy w jednym miejscu, z którego korzystają strona i endpoint.

**Contract**: `listWordSets(supabase)` zwraca zestawy od najnowszego; `createWordSet(supabase, name)` wstawia wiersz z samą nazwą. Obie funkcje przyjmują gotowego klienta i zwracają błąd zamiast rzucać. Żadna nie przekazuje ani nie filtruje `user_id` — właściciela ustawia baza, widoczność zapewniają reguły dostępu.

#### 3. Endpoint tworzenia zestawu

**File**: `src/pages/api/sets/index.ts` (nowy)

**Intent**: Przyjąć formularz z nazwą, zwalidować go i utworzyć zestaw.

**Contract**: `POST /api/sets`, pole formularza `name`. Kolejność: brak `locals.user` → przekierowanie na `/auth/signin`; schemat zod (napis, obcięcie spacji, 1–100 znaków) → przy błędzie przekierowanie na `/sets?error=<komunikat po polsku>`; `createClient()` równe `null` lub błąd zapisu → `/sets?error=...`; sukces → przekierowanie na `/sets`. Bez `as string`.

#### 4. Strona listy zestawów

**File**: `src/pages/sets/index.astro` (nowy)

**Intent**: Pokazać formularz nowego zestawu i listę zestawów ucznia po polsku, w wyglądzie startera.

**Contract**: Trasa `/sets`. Przekazuje do `Layout` `lang="pl"` i własny tytuł. Zawiera `Topbar`, formularz HTML (`method="POST"`, `action="/api/sets"`, pole `name` z `required` i `maxlength="100"`), komunikat z `?error=`, listę nazw od najnowszej i tekst pustego stanu, gdy zestawów nie ma. Gałąź `createClient() === null` oraz błąd odczytu pokazują komunikat zamiast listy. Klasy Tailwind łączone przez `cn()`. Bez komponentu React. Układ czytelny na telefonie.

#### 5. Język dokumentu w układzie

**File**: `src/layouts/Layout.astro`

**Intent**: Pozwolić stronie zadeklarować język, bo układ ma na stałe `lang="en"`, a `/sets` jest po polsku.

**Contract**: Opcjonalna właściwość `lang` w `Props`, domyślnie `"en"`, użyta w `<html lang>`. Pozostałe strony bez zmian.

#### 6. Ochrona trasy i nawigacja

**File**: `src/middleware.ts`, `src/components/Topbar.astro`

**Intent**: Zamknąć `/sets` przed niezalogowanymi i dać zalogowanemu drogę do zestawów.

**Contract**: `"/sets"` dodane do `PROTECTED_ROUTES`. W `Topbar` link „Zestawy” do `/sets` dla zalogowanego, obok istniejących.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- Dotychczasowy test dymny nadal przechodzi: `npm run smoke` przy działającym `npm run dev`

#### Manual Verification:

- Po zalogowaniu na `/sets` utworzenie zestawu pokazuje go na górze listy
- Pusta nazwa i nazwa dłuższa niż 100 znaków dają polski komunikat błędu na `/sets`, a zestaw nie powstaje
- Konto bez zestawów widzi tekst pustego stanu
- Strona jest czytelna i używalna przy szerokości telefonu

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test izolacji i dokumentacja

### Overview

Test dymny pilnuje tworzenia zestawu i tego, że drugie konto go nie widzi; README przestaje twierdzić, że migracje nie są potrzebne.

### Changes Required:

#### 1. Test dymny z dwoma kontami

**File**: `scripts/smoke.mjs`

**Intent**: Dodać do przepływu kroki dla zestawów i drugiego konta, żeby reguły dostępu miały stałą ochronę w CI.

**Contract**: `request()` zwraca także treść odpowiedzi; oczekiwania kroku mogą zawierać „treść zawiera” i „treść nie zawiera”. Nowe kroki, przy zachowaniu obecnych:

- niezalogowany: `GET /sets` → 302 na `/auth/signin`; `POST /api/sets` → 302 na `/auth/signin`
- konto A: `POST /api/sets` z unikalną nazwą → 302 na `/sets`; `GET /sets` → 200 i treść zawiera nazwę; `POST /api/sets` z pustą nazwą → 302 na `/sets?error=`
- konto B (rejestracja i logowanie po wylogowaniu A): `POST /api/sets` z własną unikalną nazwą → 302 na `/sets`; `GET /sets` → 200, treść zawiera nazwę zestawu konta B i nie zawiera nazwy zestawu konta A

Skrypt zostaje bez zależności.

#### 2. README

**File**: `README.md`

**Intent**: Usunąć nieaktualne zdanie i opisać, jak zastosować migracje lokalnie.

**Contract**: W sekcji „Supabase Configuration” zdanie „No database tables or migrations are required…” zastąpione informacją, że schemat jest w `supabase/migrations/`, `npx supabase start` stosuje go sam, a przy działającej bazie służy do tego `npx supabase migration up`. Opis testu dymnego wspomina kroki dla zestawów i dwóch kont.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, potem `npm run smoke`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Po tymczasowym wyłączeniu RLS na lokalnej tabeli krok „konto B nie widzi zestawu” kończy się niepowodzeniem, a po przywróceniu RLS przechodzi

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 4: Wydanie

### Overview

Zmiana trafia na produkcję w bezpiecznej kolejności: najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request

**File**: gałąź `feat/first-word-set` (utworzona w fazie 1)

**Intent**: Przepuścić zmianę przez CI przed dotknięciem produkcji.

**Contract**: Push gałęzi i PR do `main`; oba zadania CI (`ci`, `smoke`) zielone. Jeśli zadanie `smoke` pada na kroku tworzenia zestawu, bo tabela nie istnieje, dodać w `.github/workflows/ci.yml` po `supabase start` krok `supabase migration up` i ponowić. Scalenie dopiero po kroku 2 i na wyraźną zgodę autora.

#### 2. Migracja na produkcyjnej bazie [autor]

**File**: brak zmian w repozytorium

**Intent**: Zastosować migrację na produkcyjnym projekcie Supabase przed wdrożeniem kodu.

**Contract**: Autor uruchamia w Git Bash: `npx supabase login`, `npx supabase link --project-ref <ref projektu>`, `npx supabase db push --dry-run` (lista ma zawierać tylko migrację `create_word_sets`), `npx supabase db push`. Agent nie wykonuje tych poleceń.

#### 3. Scalenie i sprawdzenie produkcji

**File**: brak zmian w repozytorium

**Intent**: Wdrożyć kod i potwierdzić przepływ na produkcji.

**Contract**: Scalenie PR wdraża produkcję przez Workers Builds. Sprawdzenie ręczne dwoma kontami pod adresem produkcyjnym.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `npx supabase db push --dry-run` pokazuje tylko migrację `create_word_sets`, a `npx supabase db push` kończy się bez błędu
- Na produkcji zalogowany uczeń tworzy zestaw i widzi go na `/sets`
- Na produkcji drugie konto nie widzi tego zestawu
- `npx wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia

**Implementation Note**: Faza zależy od działań autora na produkcji; agent czeka na potwierdzenie migracji przed scaleniem.

---

## Testing Strategy

### Unit Tests:

- Brak — projekt nie ma runnera testów; wchodzi w S-03.

### Integration Tests:

- `scripts/smoke.mjs`: ochrona `/sets` i `POST /api/sets` przed niezalogowanym, utworzenie zestawu, odrzucenie pustej nazwy, niewidoczność zestawu dla drugiego konta. Uruchamiany lokalnie i w zadaniu `smoke` CI.

### Manual Testing Steps:

1. Zaloguj się, wejdź na `/sets`, utwórz zestaw „Lektion 1” — pojawia się na górze listy.
2. Utwórz drugi zestaw o tej samej nazwie — powstaje bez błędu.
3. Wyślij pustą nazwę i nazwę o 101 znakach z pominięciem walidacji przeglądarki — komunikat błędu, brak nowego zestawu.
4. Wyloguj się i wejdź na `/sets` — przekierowanie na logowanie.
5. Zaloguj się drugim kontem — lista jest pusta, widać tekst pustego stanu.
6. Powtórz kroki 1 i 5 na produkcji po wydaniu.

## Performance Considerations

Strona wykonuje jedno zapytanie po indeksie; przy tej skali bez dodatkowych działań. Po wydaniu warto spojrzeć w Workers Logs na czas procesora żądania `/sets` — `infrastructure.md` wskazuje limit 10 ms na żądanie jako ryzyko.

## Migration Notes

- Migracja tylko dodaje tabelę; działająca wersja produkcyjna jej nie używa, więc zastosowanie przed wdrożeniem jest bezpieczne.
- `npx wrangler rollback` nie cofa bazy. Po cofnięciu kodu tabela zostaje i nie szkodzi starszej wersji.
- Uruchomienie testu dymnego na produkcji zostawia tam konta testowe i ich zestawy.
- Lokalnie: `npx supabase migration up` zachowuje dane; `npx supabase db reset` je usuwa.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-01)
- Wymagania: `context/foundation/prd.md` (FR-004, Access Control, Guardrails)
- Zasady wydania: `context/foundation/infrastructure.md` (Operational Story, Risk Register)
- Wzorzec endpointu formularza: `src/pages/api/auth/signin.ts:4-20`
- Wzorzec strony: `src/pages/auth/signin.astro:1-25`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Schemat i reguły dostępu

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — 2bcea19
- [x] 1.2 Lint przechodzi: `npm run lint` — 2bcea19
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — 2bcea19

#### Manual

- [x] 1.4 W lokalnym Studio tabela `word_sets` ma włączone RLS i dokładnie dwie polityki: `select` i `insert` dla `authenticated` — 2bcea19

### Phase 2: Tworzenie i lista zestawów

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — a538c62
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — a538c62
- [x] 2.3 Build przechodzi: `npm run build` — a538c62
- [x] 2.4 Dotychczasowy test dymny nadal przechodzi: `npm run smoke` przy działającym `npm run dev` — a538c62

#### Manual

- [x] 2.5 Po zalogowaniu na `/sets` utworzenie zestawu pokazuje go na górze listy — a538c62
- [x] 2.6 Pusta nazwa i nazwa dłuższa niż 100 znaków dają polski komunikat błędu na `/sets`, a zestaw nie powstaje — a538c62
- [x] 2.7 Konto bez zestawów widzi tekst pustego stanu — a538c62
- [x] 2.8 Strona jest czytelna i używalna przy szerokości telefonu — a538c62

### Phase 3: Test izolacji i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, potem `npm run smoke` — 658eba9
- [x] 3.2 Lint przechodzi: `npm run lint` — 658eba9
- [x] 3.3 Sprawdzanie typów przechodzi: `npx astro check` — 658eba9

#### Manual

- [x] 3.4 Po tymczasowym wyłączeniu RLS na lokalnej tabeli krok „konto B nie widzi zestawu” kończy się niepowodzeniem, a po przywróceniu RLS przechodzi — 658eba9

### Phase 4: Wydanie

#### Automated

- [ ] 4.1 CI na PR jest zielone: `gh pr checks`

#### Manual

- [ ] 4.2 `npx supabase db push --dry-run` pokazuje tylko migrację `create_word_sets`, a `npx supabase db push` kończy się bez błędu
- [ ] 4.3 Na produkcji zalogowany uczeń tworzy zestaw i widzi go na `/sets`
- [ ] 4.4 Na produkcji drugie konto nie widzi tego zestawu
- [ ] 4.5 `npx wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia
