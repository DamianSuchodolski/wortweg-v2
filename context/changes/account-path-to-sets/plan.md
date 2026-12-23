# Ścieżka konta do zestawów — plan implementacji

## Overview

Kursant sam zakłada konto, loguje się i wylogowuje, a po zalogowaniu od razu widzi swoje zestawy (roadmapa S-06; PRD FR-001, FR-002, FR-003). Znikają angielskie ekrany startera.

## Current State Analysis

- Mechanika konta działa, ale logowanie kończy się na stronie głównej, a rejestracja na „Check your email”, choć potwierdzanie adresu jest wyłączone i uczeń jest już zalogowany.
- Strona główna, logowanie, rejestracja i `/dashboard` to angielski starter; `Layout` ma domyślny tytuł „10x Astro Starter” i język `en`.
- Błędy konta pokazują angielski tekst z Supabase. Endpointy przyjmują dane bez sprawdzenia (`as string`), a żądanie bez formularza daje 500.
- Zalogowany uczeń nadal widzi stronę główną i formularz logowania.
- `README.md` każe klonować starter i w większości go opisuje.

## Desired End State

- Rejestracja i logowanie prowadzą do `/sets`; wylogowanie na stronę główną.
- Zalogowany uczeń, który otworzy stronę główną, logowanie albo rejestrację, trafia do `/sets`.
- Wszystkie ekrany i komunikaty konta są po polsku; strona główna mówi, czym jest Wortweg.
- `/dashboard` nie istnieje.
- README opisuje Wortweg: uruchomienie z tego repozytorium, trasy, testy, wdrożenie.

### Key Discoveries:

- `signUp` zwraca sesję, gdy potwierdzanie jest wyłączone, i jej brak, gdy jest włączone. Obecność sesji wystarcza, żeby wybrać `/sets` albo `/auth/confirm-email`, bez osobnego ustawienia.
- Supabase podaje stabilne kody: `invalid_credentials`, `user_already_exists`, `weak_password`; `validation_failed` jest wspólny dla złego adresu i hasła dłuższego niż 72 bajty, więc nie wystarcza do komunikatu.
- Reguły pól są dziś tylko w Reakcie; ten sam kod musi działać po stronie serwera.

## What We're NOT Doing

- Potwierdzania adresu, odzyskiwania i zmiany hasła, usuwania konta.
- Powrotu po zalogowaniu na stronę, z której uczeń został odesłany: cel to zawsze zestawy.
- Zachowywania adresu e-mail po błędzie: dane osobowe nie trafiają do adresu strony.
- Własnej strony 404 i nowej szaty graficznej.
- Zmiany `project_id` w `supabase/config.toml`: nazywa lokalne kontenery, uczeń go nie widzi.

## Implementation Approach

Reguły pól i komunikaty trafiają do jednego modułu bez zależności od Supabase, z którego korzystają formularze i endpointy. O przekierowaniu zalogowanego decyduje middleware, obok ochrony stron. Bez migracji.

## Critical Implementation Details

- **Wylogowanie:** biblioteka usuwa ciasteczka także wtedy, gdy Supabase zwróci błąd, więc uczeń zawsze kończy wylogowany; przyczyna musi trafić do logu.
- **Log:** do Workers Logs trafia tylko kod i status błędu, nigdy adres e-mail.

## Phase 1: Przekierowania i reguły konta

### Overview

Konto prowadzi do zestawów, a błędy są po polsku.

### Changes Required:

#### 1. Reguły i komunikaty

**File**: `src/lib/auth-rules.ts`

**Intent**: Jedno źródło reguł pól dla formularza i serwera oraz tłumaczenie kodów Supabase.

**Contract**: `emailError(email)`, `passwordError(password)` (niepuste), `newPasswordError(password)` (co najmniej 6 znaków, najwyżej 72 bajty), `confirmationError(password, confirmation)` → komunikat albo `undefined`; `authErrorMessage(code)` z `Map`, także dla limitu prób (`over_request_rate_limit`); nieznany kod → `undefined`. Moduł nie importuje `@/lib/supabase`.

#### 2. Endpointy konta

**File**: `src/pages/api/auth/signin.ts`, `signup.ts`, `signout.ts`

**Intent**: Dojście do zestawów i brak 500 przy złych danych.

**Contract**: Logowanie: sukces → `/sets`. Rejestracja: sesja → `/sets`, brak sesji → `/auth/confirm-email`; niezgodne powtórzone hasło → błąd. Błąd → `/auth/<strona>?error=<komunikat>`. Nieznany kod → ogólny komunikat i wpis w logu.

#### 3. Middleware

**File**: `src/middleware.ts`

**Intent**: Zalogowany nie wraca na strony dla niezalogowanych.

**Contract**: `GUEST_ROUTES = ["/", "/auth/signin", "/auth/signup", "/auth/confirm-email"]`, dopasowanie dokładne (z ukośnikiem na końcu lub bez), zalogowany → `/sets`. `PROTECTED_ROUTES` bez `/dashboard`.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`

#### Manual Verification:

- Rejestracja i logowanie kończą się na `/sets`, wylogowanie na stronie głównej
- Przy włączonym potwierdzaniu adresu rejestracja prowadzi do „Sprawdź skrzynkę”
- Odświeżona w middleware sesja przeżywa przekierowanie

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej wykonaj weryfikację ręczną przed następną fazą.

---

## Phase 2: Ekrany po polsku

### Overview

Kursant nie widzi startera.

### Changes Required:

#### 1. Strona główna i układ

**File**: `src/pages/index.astro`, `src/components/Welcome.astro`, `src/components/Topbar.astro`, `src/layouts/Layout.astro`

**Intent**: Powiedzieć, czym jest Wortweg, i doprowadzić do rejestracji.

**Contract**: Nagłówek „Wortweg”, jedno zdanie o produkcie, „Załóż konto” i „Zaloguj się”, trzy kroki: wklej listę, powtarzaj, zobacz postęp. Pasek: zalogowany — „Zestawy”, „Wyloguj się”; niezalogowany — „Zaloguj się”, „Załóż konto”. `Layout`: język zawsze `pl`, domyślny tytuł „Wortweg”.

#### 2. Logowanie i rejestracja

**File**: `src/pages/auth/*.astro`, `src/components/auth/*.tsx`

**Intent**: Polskie formularze, zrozumiałe także dla menedżera haseł i czytnika ekranu.

**Contract**: Teksty po polsku, `autocomplete` (`email`, `current-password`, `new-password`), błąd pola powiązany przez `aria-describedby`, błąd serwera z `role="alert"`, link do strony głównej. `confirm-email` ma tylko treść „Sprawdź skrzynkę”.

#### 3. Usunięcie resztek startera

**File**: `src/pages/dashboard.astro`, `src/components/ui/LibBadge.astro`, `public/template.png`, `package.json`, `src/lib/config-status.ts`

**Intent**: Bez martwych plików i odsyłaczy do startera.

**Contract**: Pliki nieużywane usunięte; `name` w `package.json` i `package-lock.json` to `wortweg-v2`; instrukcja konfiguracji wskazuje README tego repozytorium.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Cały przepływ od strony głównej do pierwszego zestawu jest po polsku i czytelny przy 375 px w Chromium i Firefoksie
- Błędy pól i błędy serwera widać przy formularzu

**Implementation Note**: Po tej fazie i przejściu weryfikacji automatycznej wykonaj weryfikację ręczną przed następną fazą.

---

## Phase 3: Test dymny i README

### Overview

Test dymny przechodzi ścieżkę konta oczami kursanta.

### Changes Required:

#### 1. Kroki testu dymnego

**File**: `scripts/smoke.mjs`

**Intent**: Objąć S-06 testem lokalnie, w CI i na produkcji.

**Contract**: Strona główna mówi „Wortweg” i nie zawiera „Astro Starter”. Rejestracja → `/sets`, a lista zestawów działa bez logowania; za krótkie hasło, niezgodne powtórzenie i zajęty adres → polski komunikat; wylogowanie zamyka `/sets`; złe hasło → „Nieprawidłowy e-mail lub hasło.”; poprawne → `/sets`; zalogowany na `/`, `/auth/signin`, `/auth/signup` → `/sets`; żądanie bez formularza → przekierowanie, nie 500; `/dashboard` → 404.

#### 2. README i roadmapa

**File**: `README.md`, `context/foundation/roadmap.md`

**Intent**: README opisuje ten projekt; niewiadoma S-06 jest rozstrzygnięta.

**Contract**: README po polsku: produkt, uruchomienie, skrypty, konfiguracja Supabase, trasy, testy, CI, wdrożenie. Roadmapa S-06: decyzja o potwierdzaniu adresu.

### Success Criteria:

#### Automated Verification:

- Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Polecenia w README zgadzają się ze skryptami i działają

**Implementation Note**: Po weryfikacji przejdź do przeglądu i wydania.

---

## Phase 4: Wydanie

### Overview

Tylko kod, bez migracji.

### Changes Required:

#### 1. Pull request i scalenie

**File**: gałąź `feat/account-path-to-sets`

**Intent**: Wydanie z zielonym CI i sprawdzeniem na produkcji.

**Contract**: Przegląd implementacji przed scaleniem; PR z zielonymi `ci` i `smoke`; po wdrożeniu odczekanie minuty, test dymny przy `wrangler tail`; usunięcie kont testowych.

### Success Criteria:

#### Automated Verification:

- CI na PR jest zielone: `gh pr checks`

#### Manual Verification:

- Test dymny przechodzi na produkcji, a log Workera nie ma błędów
- Konta testowe z przebiegu na produkcji są usunięte

---

## Testing Strategy

- **Przepływ:** `scripts/smoke.mjs` — rejestracja, logowanie, wylogowanie, przekierowania, błędy.
- **Ręcznie:** ekrany przy 375 px w dwóch przeglądarkach, rejestracja przy włączonym potwierdzaniu.

## Migration Notes

Bez zmian w bazie. Wycofanie: wdrożenie poprzedniej wersji.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-06); PRD: FR-001, FR-002, FR-003, Access Control
- Potwierdzanie adresu na produkcji: `context/deployment/deploy-plan.md`

## Odstępstwa od planu

- **„Wstecz” po wylogowaniu (faza 2):** przeglądarka pokazywała zestawy z pamięci. Strony ucznia otwierane adresem mają teraz `Cache-Control: private, no-store`.
- **Po przeglądzie:** wylogowanie wysyła też `Clear-Site-Data: "cache"` (strony z formularzy), a formularze konta czytają dane z pól zamiast ze stanu Reacta. Szczegóły w `reviews/impl-review.md`.
- **Wydanie (2026-12-23):** test dymny na produkcji minutę po wdrożeniu: 85/85, 44 żądania w logu bez błędów. Konta testowe usunięte.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Przekierowania i reguły konta

#### Automated

- [x] 1.1 Lint przechodzi: `npm run lint` — 64cb614
- [x] 1.2 Sprawdzanie typów przechodzi: `npx astro check` — 64cb614

#### Manual

- [x] 1.3 Rejestracja i logowanie kończą się na `/sets`, wylogowanie na stronie głównej — 64cb614
- [x] 1.4 Przy włączonym potwierdzaniu adresu rejestracja prowadzi do „Sprawdź skrzynkę” — 64cb614
- [x] 1.5 Odświeżona w middleware sesja przeżywa przekierowanie — 64cb614

### Phase 2: Ekrany po polsku

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 4a64264
- [x] 2.2 Sprawdzanie typów przechodzi: `npx astro check` — 4a64264
- [x] 2.3 Build przechodzi: `npm run build` — 4a64264

#### Manual

- [x] 2.4 Cały przepływ od strony głównej do pierwszego zestawu jest po polsku i czytelny przy 375 px w Chromium i Firefoksie — 4a64264
- [x] 2.5 Błędy pól i błędy serwera widać przy formularzu — 4a64264

### Phase 3: Test dymny i README

#### Automated

- [x] 3.1 Rozszerzony test dymny przechodzi na buildzie produkcyjnym: `npm run build`, `npm run preview`, `npm run smoke` — a323e87
- [x] 3.2 Lint przechodzi: `npm run lint` — a323e87

#### Manual

- [x] 3.3 Polecenia w README zgadzają się ze skryptami i działają — a323e87

### Phase 4: Wydanie

#### Automated

- [x] 4.1 CI na PR jest zielone: `gh pr checks` — 039ba5b

#### Manual

- [x] 4.2 Test dymny przechodzi na produkcji, a log Workera nie ma błędów — 039ba5b
- [x] 4.3 Konta testowe z przebiegu na produkcji są usunięte — 039ba5b
