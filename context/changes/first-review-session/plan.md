# Pierwsza sesja powtórek na zestawie z terminami SM-2 — plan implementacji

## Overview

Uczeń uruchamia sesję na swoim zestawie: widzi polskie znaczenie, wpisuje słówko niemieckie, od razu widzi werdykt i poprawną formę, a słówko dostaje termin kolejnej powtórki według SM-2. Sesja podaje najpierw powtórki zaplanowane na dziś (i zaległe), potem słówka, na które uczeń jeszcze nie odpowiadał, bez dziennego limitu (limit to S-05). Ocena odpowiedzi, SM-2 i zapis postępu dzieją się w jednej funkcji bazy danych; uczeń ma do tabel postępu tylko odczyt. Reguły sprawdzają testy pgTAP w CI (roadmapa S-03; PRD US-01, FR-011, FR-012, FR-013, FR-014).

## Current State Analysis

- `public.word_sets` i `public.words` istnieją (migracje `20261222163440_create_word_sets.sql`, `20261222195502_create_words.sql`); RLS: tylko `select` i `insert` dla `authenticated`, brak `update`/`delete`.
- `words.german` i `words.polish` są zapisane po normalizacji parsera (jedna spacja między słowami, bez spacji brzegowych, wielkość liter zachowana) — `src/lib/services/word-list.ts`.
- Strona zestawu `src/pages/sets/[id].astro` obsługuje własny POST (wklejanie listy); 404 dla obcego i nieistniejącego zestawu; `Astro.response.status = 500` przy błędzie odczytu.
- Usługi: `src/lib/services/words.ts` (`getWordSet`, `listWords`, `listPairKeys`, `addWords`), wzorzec `{ data, error }` + `console.error` z ogólnym komunikatem dla ucznia; bez filtra po `user_id` — o widoczności decyduje RLS.
- Middleware chroni `/sets` i wszystko pod `/sets/` (`src/middleware.ts:20`) — nowa trasa `/sets/[id]/session` jest chroniona bez zmian.
- Test dymny `scripts/smoke.mjs` (26 kroków) zostawia konto A z zestawem zawierającym 4 słówka w kolejności: `der Hund ; pies`, `die Katze ; kot` (pierwsze wklejenie), `das Fenster ; okno`, `der Tisch ; stół` (wklejenie równoczesne); kroki konta B są po krokach konta A.
- CI (`.github/workflows/ci.yml`): zadanie `ci` (lint, `astro check`, build) i `smoke` (lokalny Supabase przez `supabase/setup-cli@v1` 2.122.0, build, preview, `npm run smoke`). Brak testów bazy i brak narzędzia testów jednostkowych.
- Brak tabel postępu, brak funkcji SQL w schemacie `public`.

## Desired End State

- Strona zestawu ma przycisk „Rozpocznij sesję” (gdy zestaw ma słówka).
- `/sets/<id>/session` pokazuje liczniki „Do powtórki dziś: N · Nowe: M”, polskie znaczenie kolejnego słówka i pole odpowiedzi. HTML pytania nie zawiera niemieckiej odpowiedzi.
- Po wysłaniu odpowiedzi strona pokazuje „Poprawnie” albo „Błąd”, odpowiedź ucznia, poprawną formę, datę następnej powtórki i przycisk „Dalej”. Gdy nie ma już nic na dziś: „Na dziś koniec”.
- Każda odpowiedź zapisuje się w dzienniku `word_answers`, a stan słówka w `word_progress` (SM-2, termin, pierwsza odpowiedź, liczba błędów) — wyłącznie przez funkcję `answer_word`. Ponowne wysłanie tego samego formularza nie zmienia postępu drugi raz.
- `npx supabase test db` przechodzi lokalnie i w CI; test dymny obejmuje sesję.

Weryfikacja: testy pgTAP, rozszerzony test dymny na buildzie produkcyjnym i na produkcji, ręczne przejście sesji w przeglądarce (także na telefonie).

### Key Discoveries:

- Supabase nadaje nowym funkcjom `EXECUTE` wprost rolom `anon`, `authenticated` i `service_role` (nie tylko `PUBLIC`): samo `revoke ... from public` nie wystarcza — trzeba `revoke execute ... from public, anon` (sprawdzone lokalnie na prototypie).
- Funkcja `security definer` z `set search_path = ''`, której właścicielem jest `postgres`, pisze do tabel, do których `authenticated` ma tylko `SELECT`; bezpośredni `INSERT`/`UPDATE` ucznia kończy się `permission denied` (sprawdzone lokalnie w transakcji wycofanej).
- Baza lokalna i produkcyjna używają dostawcy ICU (`datlocprovider = i`); mimo to porównanie ma przypiąć kolację: `lower(x collate "und-x-icu")` — pod `"C"` `lower('Ä')` zostaje `Ä`.
- Umlaut zapisany rozłożony (u + znak łączący U+0308) nie równa się `ü` bez `normalize(x, NFC)` — normalizacja NFC musi być pierwsza.
- `Masse` i `Maße` po zamianie ß→ss są równe — znany fałszywy pozytyw tolerancji z PRD (Guardrail: poprawna odpowiedź nigdy nie jest błędem); akceptowany.
- `(now() at time zone 'Europe/Warsaw')::date` i `Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' })` dają te same daty, także wokół północy w CET i CEST.
- pgTAP 1.3.3 jest dostępny w obrazie bazy; `supabase test db` uruchamia pliki z `supabase/tests/` i sam instaluje/usuwa rozszerzenie. Lokalnie pobranie obrazu `pg_prove` może paść na `docker-credential-desktop` — obejście: jednorazowe `DOCKER_CONFIG` z `{}` i `DOCKER_HOST=npipe:////./pipe/dockerDesktopLinuxEngine`.

## What We're NOT Doing

- Dziennego limitu nowych słówek (S-05).
- Ekranu postępu „start” / „teraz” (S-04) — tylko dane, których potrzebuje.
- Powtarzania błędnego słówka jeszcze tego samego dnia.
- Sesji obejmującej kilka zestawów.
- Tolerancji brakującego rodzajnika, synonimów i literówek innych niż ae/oe/ue/ss.
- Przycisków ä/ö/ü/ß (Non-Goal PRD).
- Edycji i usuwania słówek (S-08) ani zmian polityk `words`.
- Testów jednostkowych TypeScript (vitest) — reguły żyją w bazie i mają testy pgTAP.
- JavaScriptu po stronie przeglądarki — sesja działa na zwykłych formularzach.

## Implementation Approach

Najpierw baza (Faza 1): dwie tabele tylko do odczytu dla ucznia, funkcja `answer_word` (ocena + SM-2 + zapis w jednej transakcji z blokadą wiersza) i funkcja `session_next` (kolejne słówko bez niemieckiej odpowiedzi), wszystko pokryte testami pgTAP uruchamianymi w CI. Potem strona sesji na zwykłych formularzach jak w S-02 (Faza 2), test dymny i dokumentacja (Faza 3), wydanie z migracją przed scaleniem (Faza 4). Migracja jest addytywna: wcześniej wdrożony kod jej nie czyta.

## Critical Implementation Details

- **Ocena (kolejność ma znaczenie).** Postać podstawowa: `normalize(x, NFC)` → `lower(... collate "und-x-icu")` → `regexp_replace(..., '\s+', ' ', 'g')` → `btrim`. Postać tolerancyjna: podstawowa, potem zamiany `ä→ae`, `ö→oe`, `ü→ue`, `ß→ss`. Ocena SM-2: równe postaci podstawowe → 5; równe tylko postaci tolerancyjne → 4; inaczej → 2 (błąd). Porównuje się z `words.german`.
- **SM-2 (odczyt standardowy).** Stan początkowy: łatwość 2.5, seria 0, odstęp 0. Przy każdej odpowiedzi (także błędnej): łatwość' = łatwość + (0.1 − (5−q)·(0.08 + (5−q)·0.02)), nie mniej niż 1.3 (5 → +0.10, 4 → 0, 2 → −0.32). Ocena ≥ 3: odstęp = 1 dla serii 0, 6 dla serii 1, inaczej `round(odstęp · łatwość')`; seria + 1. Ocena < 3: seria = 0, odstęp = 1 (łatwość nie wraca do 2.5). Termin = dziś (Europe/Warsaw) + odstęp dni. Przykład: 5, 5, 5 → odstępy 1, 6, 17 (6 · 2.8 = 16.8) i łatwość 2.6, 2.7, 2.8; 4 nie zmienia łatwości.
- **Podwójne wysłanie.** Formularz niesie `answer_count` z chwili wyświetlenia pytania (0 dla nowego słówka). Funkcja blokuje wiersz postępu (`for update`) i gdy licznik w bazie jest inny, nic nie zapisuje i zwraca `applied = false`. Pierwsze wstawienie wiersza: `insert ... on conflict (word_id) do nothing`, potem `select ... for update`.
- **Uprawnienia.** Każda nowa funkcja: `revoke execute ... from public, anon`; `grant execute ... to authenticated` tylko dla `answer_word` i `session_next`. Funkcja pomocnicza normalizacji (jeśli osobna) nie dostaje `grant` dla `authenticated`.
- **Brak wycieku odpowiedzi.** `session_next` nie zwraca `german`; strona pytania nie renderuje niemieckiej formy w żadnym atrybucie. Niemiecka forma pojawia się dopiero w odpowiedzi `answer_word`.
- **Data na ekranie.** `due_on` to data bez godziny: formatując ją w JS, użyj `timeZone: "UTC"` na obiekcie utworzonym z `YYYY-MM-DD`, inaczej przesunie się o dzień.

## Phase 1: Postęp, ocena i SM-2 w bazie

### Overview

Baza przechowuje stan SM-2 i dziennik odpowiedzi, ocenia odpowiedź i wyznacza termin w jednej transakcji, podaje kolejne słówko sesji; reguły i izolację kont sprawdzają testy pgTAP w CI.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<timestamp>_create_review_progress.sql` (przez `npx supabase migration new create_review_progress`)

**Intent**: Trwały stan powtórek i ślad każdej odpowiedzi, zapisywane tylko przez funkcję oceniającą, żeby postęp był spójny i nie dało się go dopisać przez API.

**Contract**:

- `public.word_progress`: `word_id uuid` PK → `words(id) on delete cascade`; `user_id uuid not null` → `auth.users(id) on delete cascade`; `set_id uuid not null` → `word_sets(id) on delete cascade`; `easiness numeric(4,2) not null` (≥ 1.3); `repetitions int not null` (≥ 0); `interval_days int not null` (≥ 1); `due_on date not null`; `first_answer_correct boolean not null`; `wrong_count int not null` (≥ 0); `answer_count int not null` (≥ 1); `last_answered_at timestamptz not null`. Indeks `(set_id, due_on)`.
- `public.word_answers`: `id bigint generated always as identity` PK; `word_id` → `words(id) on delete cascade`; `user_id` → `auth.users(id) on delete cascade`; `answer text not null` (1..200 znaków); `correct boolean not null`; `quality smallint not null` (2, 4 lub 5); `answered_at timestamptz not null default now()`. Indeks `(word_id, answered_at)`.
- Obie tabele: RLS włączone, polityka `select` dla `authenticated` z `user_id = (select auth.uid())`; `revoke all ... from anon, authenticated`; `grant select ... to authenticated`. Brak polityk i grantów zapisu.
- `public.answer_word(p_set_id uuid, p_word_id uuid, p_answer text, p_answer_count int)` → `table(applied boolean, correct boolean, quality smallint, expected text, due_on date)`; `language plpgsql security definer set search_path = ''`. Zachowanie: brak `auth.uid()` → błąd; słówko nie należy do ucznia albo nie jest w zestawie `p_set_id` → błąd `P0002`; pusta odpowiedź po `btrim` albo dłuższa niż 200 znaków → błąd `22023`; `p_answer_count` różny od licznika w bazie → `applied = false` bez zapisu (pozostałe pola: `expected` i bieżące `due_on`); w przeciwnym razie ocena i SM-2 jak w „Critical Implementation Details”, aktualizacja stanu (`first_answer_correct` przy pierwszej odpowiedzi, `wrong_count`, `answer_count`, `last_answered_at`), wpis do `word_answers`, `applied = true`.
- `public.session_next(p_set_id uuid)` → `table(word_id uuid, polish text, answer_count int, due_count int, new_count int)`; `language sql stable security invoker` (RLS obowiązuje). Zwraca jeden wiersz: liczniki (do powtórki: `due_on <= dziś` w Europe/Warsaw; nowe: słówka zestawu bez wiersza postępu) i kolejne słówko — najpierw najstarszy `due_on` (remis: `words.created_at`, `words.position`), potem nowe w kolejności wklejenia; `word_id`, `polish` i `answer_count` są `null`, gdy nie ma nic na dziś. Nie zwraca `german`.
- Uprawnienia funkcji zgodnie z „Critical Implementation Details”.

#### 2. Typy

**File**: `src/lib/database.types.ts`, `src/types.ts`

**Intent**: Kod strony sesji korzysta z wygenerowanych typów tabel i funkcji.

**Contract**: `npx supabase gen types typescript --local` zapisane w UTF-8 (tabele i `Functions.answer_word`, `Functions.session_next`); w `src/types.ts` typy `SessionNext` i `AnswerResult` zapisane ręcznie (generator typuje kolumny wyniku funkcji jako niepuste, a `word_id`, `polish` i `answer_count` w `session_next` bywają `null`).

#### 3. Testy pgTAP

**File**: `supabase/tests/review_session.test.sql`, `supabase/tests/rls.test.sql`

**Intent**: Automatycznie sprawdzać reguły, których test dymny nie dosięga: ocenę z tolerancją, SM-2, podwójne wysłanie i izolację kont na poziomie bazy (domyka F3 z przeglądu S-02).

**Contract**: Każdy plik w `begin; select plan(n); ... select * from finish(); rollback;`. Użytkownicy testowi wstawiani do `auth.users`, przełączanie przez `set local role authenticated` i `request.jwt.claims`. `review_session.test.sql` sprawdza co najmniej: ocena 5 dla `Der  Hund` wobec `der Hund`; 4 dla `Strasse` wobec `Straße` i `Muell` wobec `Müll`; 2 dla `Hund` wobec `der Hund`; SM-2 5, 5, 5 → `due_on` dziś + 1, + 6, + 17; błąd po serii → seria 0, odstęp 1, łatwość − 0.32, `wrong_count` + 1; seria błędów → łatwość nie spada poniżej 1.3; `first_answer_correct` z pierwszej odpowiedzi; drugie wywołanie z tym samym `p_answer_count` → `applied = false` i jeden wpis w dzienniku; `session_next` — kolejność (zaległe przed nowymi, nowe w kolejności wklejenia), liczniki i brak słówka po odpowiedzi na wszystkie. `rls.test.sql` sprawdza: konto B nie widzi zestawów, słówek, postępu ani dziennika konta A; B nie wstawi słówka do zestawu A (błąd RLS); `answer_word` B dla słówka A → `P0002`; `anon` nie może wykonać `answer_word` ani `session_next`; `authenticated` nie może bezpośrednio wstawić ani zmienić `word_progress` i `word_answers`.

#### 4. CI

**File**: `.github/workflows/ci.yml`

**Intent**: Testy bazy uruchamiają się przy każdym PR.

**Contract**: W zadaniu `smoke`, po „Start local Supabase”, krok `supabase test db`.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnej bazie: `npx supabase migration up`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Obie nowe tabele mają włączone RLS, jedną politykę `select` i tylko `SELECT` dla `authenticated`; `anon` nie ma `EXECUTE` na nowych funkcjach (zapytanie do `pg_policies`, `information_schema.role_table_grants` i `pg_proc.proacl`)

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 2: Strona sesji

### Overview

Uczeń przechodzi sesję w przeglądarce: pytanie, odpowiedź, werdykt z poprawną formą i terminem, „Dalej”, a na końcu „Na dziś koniec”.

### Changes Required:

#### 1. Usługa sesji

**File**: `src/lib/services/review-session.ts`

**Intent**: Strona woła bazę przez cienkie funkcje w stylu `words.ts`.

**Contract**: `getSessionNext(supabase, setId)` → `{ data: SessionNext | null; error }` (RPC `session_next`); `answerWord(supabase, { setId, wordId, answer, answerCount })` → `{ data: AnswerResult | null; error; notFound: boolean }` (RPC `answer_word`; kod `P0002` → `notFound` bez logowania — PostgREST zwraca go jako HTTP 500, ale to zwykły brak dostępu). Pozostałe błędy logowane `console.error`, uczeń dostaje ogólny komunikat. Bez filtra po `user_id`.

#### 2. Strona sesji

**File**: `src/pages/sets/[id]/session.astro`

**Intent**: Sesja powtórek na zwykłych formularzach, czytelna na telefonie.

**Contract**:

- Zestaw jak w `[id].astro`: niepoprawny UUID lub brak zestawu → 404 „Nie znaleziono zestawu.” z linkiem do `/sets`; błąd odczytu → 500.
- GET: nagłówek z nazwą zestawu i linkiem „← Zestaw”; liczniki „Do powtórki dziś: N · Nowe: M”; polskie znaczenie; formularz POST z polem `answer` (`lang="de"`, `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, `autofocus`, `required`, `maxlength="200"`) oraz ukrytymi `word_id` i `answer_count` w kolejności atrybutów `type="hidden" name="word_id" value="<uuid>"`. Brak słówek w zestawie → „Ten zestaw nie ma jeszcze słówek.” z linkiem do zestawu; nic na dziś → „Na dziś koniec.” z linkiem do zestawu.
- POST: zod (`word_id` UUID, `answer` 1..200 po przycięciu, `answer_count` liczba całkowita ≥ 0), `formData` w try/catch. Błąd walidacji → komunikat i ponownie to samo pytanie. `notFound` → 404 „Nie znaleziono słówka.”. `applied = false` → „Ta odpowiedź została już zapisana.” i „Dalej”. Inaczej: „Poprawnie” albo „Błąd”, „Twoja odpowiedź: …”, „Poprawna forma: `<span lang="de">…</span>`”, „Następna powtórka: <data po polsku>” i „Dalej” (link GET do tej samej strony). Werdykt ma `role="status"`.
- Styl jak `src/pages/sets/[id].astro`; całość czytelna przy 375 px.

#### 3. Wejście w sesję

**File**: `src/pages/sets/[id].astro`

**Intent**: Uczeń zaczyna sesję ze strony zestawu.

**Contract**: Link „Rozpocznij sesję” do `/sets/<id>/session` nad formularzem wklejania, tylko gdy zestaw ma słówka; widoczny styl fokusu.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Ze strony zestawu „Rozpocznij sesję” otwiera sesję z licznikami i polskim znaczeniem pierwszego słówka; źródło strony pytania nie zawiera niemieckiej formy
- Odpowiedź poprawna, poprawna tylko dzięki ae/oe/ue/ss i błędna dają odpowiednio „Poprawnie”, „Poprawnie” i „Błąd” z poprawną formą i datą następnej powtórki (jutro po błędzie)
- Odświeżenie strony werdyktu (ponowne wysłanie formularza) pokazuje „Ta odpowiedź została już zapisana.” i nie zmienia terminu
- Po odpowiedzi na wszystkie słówka strona pokazuje „Na dziś koniec.”
- Strona sesji jest czytelna na telefonie (375 px) i działa w Firefoksie

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 3: Test dymny i dokumentacja

### Overview

Test dymny przechodzi sesję jak uczeń i sprawdza izolację; README opisuje trasę, testy bazy i sesję.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-03 automatycznym testem z perspektywy użytkownika, lokalnie, w CI i na produkcji.

**Contract**: Identyfikator słówka i licznik odczytane z HTML pytania (`name="word_id" value="(uuid)"`, `name="answer_count" value="(\d+)"`) do zmiennych modułu; poprawną odpowiedź dobiera słownik polskie → niemieckie (pies, kot, okno, stół), więc kroki nie zależą od kolejności słówek z równoczesnego wklejenia. Wynik każdego kroku wypisuje czas odpowiedzi w ms. Nowe kroki:

- niezalogowany: GET `/sets/<stały UUID>/session` → 302 na `/auth/signin`
- konto A (po krokach S-02): GET sesji → 200, zawiera „pies” i „Nowe: 4”, nie zawiera „der Hund” ani „Hund”
- konto A: odpowiedź `Der  Hund` → 200, „Poprawnie”
- konto A: to samo wysłanie jeszcze raz → „Ta odpowiedź została już zapisana.”
- konto A: GET sesji → zawiera „kot”; odpowiedź `der Kater` → „Błąd” i `<span lang="de">die Katze</span>`
- konto A: poprawne odpowiedzi (ze słownika) na dwa kolejne pytania → „Poprawnie”; GET sesji → „Na dziś koniec.”
- konto B: GET `/sets/<id A>/session` → 404; POST odpowiedzi do `/sets/<id A>/session` z identyfikatorem słówka A → 404

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: README odpowiada stanowi aplikacji.

**Contract**: Wiersz `/sets/[id]/session` w tabeli tras; sekcja o testach bazy (`npx supabase test db`, katalog `supabase/tests/`, obejście `DOCKER_CONFIG` na Windows); opis testu dymnego wspomina sesję; opis CI wspomina testy bazy.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Testy bazy przechodzą: `npx supabase test db`
- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Po teście dymnym konto A ma w lokalnej bazie 4 wiersze `word_progress` i 4 wpisy `word_answers` (podwójne wysłanie nie dodało piątego), a słówko „die Katze” ma termin jutro i `wrong_count = 1`

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej zatrzymaj się i poczekaj na potwierdzenie weryfikacji ręcznej.

---

## Phase 4: Wydanie

### Overview

Zmiana trafia na produkcję w bezpiecznej kolejności: najpierw baza, potem kod.

### Changes Required:

#### 1. Pull request

**File**: gałąź `feat/first-review-session`

**Intent**: Przepuścić zmianę przez CI przed dotknięciem produkcji.

**Contract**: Push gałęzi i PR do `main`; oba zadania CI (`ci`, `smoke` z testami bazy) zielone. Scalenie dopiero po kroku 2.

#### 2. Migracja na produkcyjnej bazie

**File**: brak zmian w repozytorium

**Intent**: Zastosować migrację na produkcyjnym projekcie Supabase przed wdrożeniem kodu.

**Contract**: `npx supabase db push --linked --dry-run` (lista zawiera tylko migrację `create_review_progress`), `npx supabase db push --linked`; potem sprawdzenie RLS, polityk i braku `EXECUTE` dla `anon` na produkcji.

#### 3. Scalenie i sprawdzenie produkcji

**File**: brak zmian w repozytorium

**Intent**: Wdrożyć kod i potwierdzić sesję na produkcji.

**Contract**: Scalenie PR wdraża produkcję przez Workers Builds. Test dymny z `BASE_URL` produkcji przy włączonym `wrangler tail --status error`, potem usunięcie kont `smoke-*@example.com` z tego przebiegu (zestawy, słówka, postęp i dziennik usuwa kaskada).

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- `db push --dry-run` pokazuje tylko migrację `create_review_progress`, a `db push` kończy się bez błędu; na produkcji RLS i uprawnienia jak lokalnie
- Test dymny przechodzi na produkcji, a kroki odpowiedzi trwają poniżej 1 s
- `wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia
- Konta testowe z przebiegu na produkcji są usunięte

**Implementation Note**: Faza zależy od działań na produkcji; scalenie dopiero po potwierdzeniu migracji.

---

## Testing Strategy

### Unit Tests:

- Brak testów TypeScript; reguły (ocena, SM-2, podwójne wysłanie, kolejność sesji) sprawdza pgTAP w `supabase/tests/review_session.test.sql`.

### Integration Tests:

- `supabase/tests/rls.test.sql`: izolacja kont na wszystkich tabelach i funkcjach, brak zapisu bezpośredniego, brak `EXECUTE` dla `anon`.
- `scripts/smoke.mjs`: sesja przez HTTP na buildzie produkcyjnym, w CI i na produkcji.

### Manual Testing Steps:

1. Utwórz zestaw, wklej `der Hund ; pies`, `die Straße ; ulica`, `das Haus ; dom`, otwórz „Rozpocznij sesję”.
2. Odpowiedz `der hund` (Poprawnie), `die Strasse` (Poprawnie), `Haus` (Błąd, poprawna forma „das Haus”, następna powtórka jutro).
3. Odśwież stronę werdyktu — „Ta odpowiedź została już zapisana.”; potem „Na dziś koniec.”
4. Powtórz na telefonie (375 px) i w Firefoksie.

## Performance Considerations

Jedno wywołanie RPC na pytanie i jedno na odpowiedź; `session_next` korzysta z indeksu `(set_id, due_on)` i liczy nowe słówka przez `not exists` po kluczu głównym `word_progress`. Cel PRD: werdykt w czasie krótszym niż 1 s — mierzony w kroku 4.

## Migration Notes

Migracja addytywna (dwie tabele, dwie funkcje); wcześniej wdrożony kod jej nie czyta. Wycofanie: usunięcie funkcji i tabel nowej migracji (dane sesji przepadają, słówka zostają).

## References

- Roadmapa: `context/foundation/roadmap.md` (S-03)
- PRD: `context/foundation/prd.md` (US-01, FR-011..FR-014, NFR, Guardrails, Business Logic)
- Poprzednia zmiana: `context/archive/2026-12-22-paste-word-list/` (wzorzec strony z własnym POST, test dymny, F3 w `reviews/impl-review.md`)
- Strona zestawu: `src/pages/sets/[id].astro`; usługi: `src/lib/services/words.ts`

## Odstępstwa od planu

Zapisane po przeglądzie implementacji (`reviews/impl-review.md`):

- **Blokada w `answer_word`.** Zamiast „insert … on conflict do nothing, potem select … for update” na `word_progress` funkcja blokuje wiersz słówka w `words` (`for no key update`). Wstawienie wiersza-zaślepki kolidowałoby z ograniczeniami `not null` i `answer_count >= 1`. Blokada słówka tak samo szereguje równoczesne odpowiedzi.
- **Bez `autofocus`.** Reguła eslint `astro/jsx-a11y/no-autofocus` go zabrania. Uczeń dotyka pola przy każdym pytaniu.
- **`hasWords()` w `words.ts`.** `session_next` zwraca 0/0 zarówno dla pustego zestawu, jak i dla skończonej sesji. Dodatkowe zapytanie (tylko gdy nie ma kolejnego słówka) rozróżnia „Ten zestaw nie ma jeszcze słówek.” od „Na dziś koniec.”.
- **Górny pasek.** Długi e-mail się zawija (`min-w-0 break-all`). W Firefoksie przy 375 px przycisk „Sign out” wypychał stronę poza ekran.
- **SM-2.** Odstęp liczony jest z łatwością już zaktualizowaną tą odpowiedzią (6 · 2.8 → 17). Część implementacji używa poprzedniej łatwości (6 · 2.7 → 16).
- **Poprawki z przeglądu (migracja `20261222215720_harden_answer_word.sql`):**
  - ponowne wysłanie (np. podwójne kliknięcie) pokazuje werdykt zapisanej odpowiedzi, a nie sam komunikat;
  - odstęp jest ograniczony do 36500 dni, bo bez limitu po ~18 poprawnych odpowiedziach z rzędu przekraczał zakres `integer`;
  - `answer_count` z formularza to od 1 do 9 cyfr, bez cichej zamiany pustej wartości na 0.
- **Gwarancja „bez niemieckiej odpowiedzi przed odpowiedzią” dotyczy strony.** Uczeń i tak może odczytać własne `words` przez API.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Postęp, ocena i SM-2 w bazie

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnej bazie: `npx supabase migration up` — b5a1d7b
- [x] 1.2 Testy bazy przechodzą: `npx supabase test db` — b5a1d7b
- [x] 1.3 Lint przechodzi: `npm run lint` — b5a1d7b
- [x] 1.4 Sprawdzanie typów przechodzi: `npx astro check` — b5a1d7b

#### Manual

- [x] 1.5 Obie nowe tabele mają włączone RLS, jedną politykę `select` i tylko `SELECT` dla `authenticated`; `anon` nie ma `EXECUTE` na nowych funkcjach — b5a1d7b

### Phase 2: Strona sesji

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 090bcaf
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 090bcaf
- [x] 2.3 Build przechodzi: `npm run build` — 090bcaf

#### Manual

- [x] 2.4 Ze strony zestawu „Rozpocznij sesję” otwiera sesję z licznikami i polskim znaczeniem pierwszego słówka; źródło strony pytania nie zawiera niemieckiej formy — 090bcaf
- [x] 2.5 Odpowiedź poprawna, poprawna tylko dzięki ae/oe/ue/ss i błędna dają odpowiednio „Poprawnie”, „Poprawnie” i „Błąd” z poprawną formą i datą następnej powtórki — 090bcaf
- [x] 2.6 Odświeżenie strony werdyktu pokazuje „Ta odpowiedź została już zapisana.” i nie zmienia terminu — 090bcaf
- [x] 2.7 Po odpowiedzi na wszystkie słówka strona pokazuje „Na dziś koniec.” — 090bcaf
- [x] 2.8 Strona sesji jest czytelna na telefonie (375 px) i działa w Firefoksie — 090bcaf

### Phase 3: Test dymny i dokumentacja

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — 6d80a61
- [x] 3.2 Testy bazy przechodzą: `npx supabase test db` — 6d80a61
- [x] 3.3 Lint przechodzi: `npm run lint` — 6d80a61
- [x] 3.4 Sprawdzanie typów przechodzi: `npx astro check` — 6d80a61

#### Manual

- [x] 3.5 Po teście dymnym konto A ma w lokalnej bazie 4 wiersze `word_progress` i 4 wpisy `word_answers`, a „die Katze” ma termin jutro i `wrong_count = 1` — 6d80a61

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks`

#### Manual

- [x] 4.2 `db push --dry-run` pokazuje tylko migrację `create_review_progress`, a `db push` kończy się bez błędu; na produkcji RLS i uprawnienia jak lokalnie
- [x] 4.3 Test dymny przechodzi na produkcji, a kroki odpowiedzi trwają poniżej 1 s
- [x] 4.4 `wrangler tail --status error` nie pokazuje błędów podczas tego sprawdzenia
- [x] 4.5 Konta testowe z przebiegu na produkcji są usunięte
