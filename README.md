# Wortweg

Trener słownictwa niemieckiego: uczeń wkleja własną listę słówek, powtarza je w sesjach planowanych metodą SM-2 i widzi postęp każdego zestawu jako „start” i „teraz”. Projekt kursowy 10xDevs.

**Produkcja:** https://wortweg-v2.wortweg.workers.dev

- Wymagania: [`prd.md`](context/foundation/prd.md), plan prac: [`roadmap.md`](context/foundation/roadmap.md)
- Stack i wdrożenie: [`tech-stack.md`](context/foundation/tech-stack.md), [`infrastructure.md`](context/foundation/infrastructure.md), [`deploy-plan.md`](context/deployment/deploy-plan.md)
- Zmiany krok po kroku (plan, przegląd, wykonanie): [`context/archive/`](context/archive/)

## Co potrafi

- Konto: rejestracja, logowanie i wylogowanie; po zalogowaniu uczeń trafia do swoich zestawów.
- Zestawy: tworzenie, zmiana nazwy, usuwanie.
- Słówka: wklejanie listy „niemieckie ; polskie” z podglądem każdego wiersza, poprawianie, usuwanie.
- Sesja powtórek: uczeń wpisuje niemieckie słówko, od razu widzi werdykt, a słówko dostaje termin następnej powtórki. Każdy zestaw podaje najwyżej 10 nowych słówek dziennie; powtórki nie mają limitu.
- Postęp zestawu: „start” to odsetek słówek z poprawną pierwszą odpowiedzią, „teraz” to odsetek słówek opanowanych. Słówko jest opanowane, gdy następna powtórka wypada za co najmniej 7 dni albo gdy żadna odpowiedź nie była błędna. Oba liczą się tylko od słówek, na które uczeń już odpowiedział.

Dane ucznia są niewidoczne dla innych: pilnują tego reguły dostępu w bazie (RLS), a nie tylko strony.

## Technologie

Astro 7 (SSR), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres i logowanie), Cloudflare Workers.

## Uruchomienie

Potrzebne: Node.js w wersji z `.nvmrc` i [Docker](https://www.docker.com/) z ok. 7 GB pamięci dla lokalnego Supabase.

1. Pobierz kod i zależności:

   ```bash
   git clone https://github.com/DamianSuchodolski/wortweg-v2.git
   cd wortweg-v2
   npm ci
   ```

2. Uruchom lokalny Supabase. Pierwszy start pobiera obrazy i zakłada bazę z migracji:

   ```bash
   npx supabase start
   ```

3. Skopiuj `.env.example` do `.dev.vars` i wpisz adres oraz klucz publiczny wypisane przez poprzednie polecenie:

   ```
   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_KEY=<klucz anon albo publishable>
   ```

4. Uruchom aplikację i otwórz http://localhost:4321:

   ```bash
   npm run dev
   ```

Lokalny Supabase zatrzymuje `npx supabase stop`. Aby użyć projektu w chmurze, wpisz jego adres i klucz publiczny do `.dev.vars` i wyłącz tam **Authentication → Email → Confirm email**. Przy włączonym potwierdzaniu rejestracja kończy się na `/auth/confirm-email` zamiast na zestawach.

Aplikacja używa tylko klucza publicznego. Klucz `service_role` albo `sb_secret_` omija reguły dostępu, więc nigdy go tu nie wpisuj.

## Polecenia

| Polecenie              | Co robi                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`          | serwer deweloperski                                                                               |
| `npm run build`        | build produkcyjny                                                                                 |
| `npm run preview`      | podgląd buildu produkcyjnego w środowisku Cloudflare                                              |
| `npm run lint`         | ESLint; `npm run lint:fix` naprawia, co się da                                                    |
| `npx astro check`      | sprawdzanie typów                                                                                 |
| `npm run format`       | Prettier                                                                                          |
| `npm run smoke`        | test dymny; wymaga działającego `npm run preview` (`BASE_URL`, domyślnie `http://localhost:4321`) |
| `npm run test:e2e`     | testy w przeglądarce (Playwright); same budują i uruchamiają aplikację                            |
| `npx supabase test db` | testy bazy (pgTAP)                                                                                |

## Trasy

| Trasa                       | Zawartość                                                             |
| --------------------------- | --------------------------------------------------------------------- |
| `/`                         | strona główna                                                         |
| `/auth/signin`              | logowanie                                                             |
| `/auth/signup`              | rejestracja                                                           |
| `/auth/confirm-email`       | „Sprawdź skrzynkę”; używana tylko przy włączonym potwierdzaniu adresu |
| `/sets`                     | lista zestawów i nowy zestaw                                          |
| `/sets/[id]`                | zestaw: postęp, słówka, wklejanie listy, zmiana nazwy                 |
| `/sets/[id]/session`        | sesja powtórek                                                        |
| `/sets/[id]/delete`         | potwierdzenie usunięcia zestawu                                       |
| `/sets/[id]/words/[wordId]` | poprawienie albo usunięcie słówka                                     |

Strony pod `/sets` wymagają zalogowania, a pozostałe odsyłają zalogowanego ucznia do zestawów. Decyduje o tym `src/middleware.ts` (`PROTECTED_ROUTES`, `GUEST_ROUTES`).

## Baza danych

Schemat jest w `supabase/migrations/`. Gdy lokalny Supabase już działa, nowe migracje stosuje `npx supabase migration up`; `npx supabase db reset` buduje bazę od zera i kasuje lokalne dane.

Reguły powtórek są w funkcjach bazy: `answer_word` sprawdza dostęp, zapisuje odpowiedź i chroni przed powtórnym wysłaniem formularza, `answer_quality` ocenia (ae/oe/ue/ss zamiast ä/ö/ü/ß jest poprawne), `sm2_next` liczy termin SM-2, `session_next` wybiera następne słówko i pilnuje dziennej puli nowych, `set_progress` liczy postęp. Uczeń nie ma prawa zapisu do tabel postępu.

## Testy

- **Test dymny** (`scripts/smoke.mjs`, bez zależności) przechodzi po HTTP całą drogę ucznia: rejestrację, zestaw, wklejenie listy, sesję, dzienną pulę nowych słówek, postęp, poprawki i usuwanie. Sprawdza też, że drugie konto nie zobaczy ani nie zmieni niczego z pierwszego. Uruchamiaj go na podglądzie buildu (`npm run build`, potem `npm run preview`): serwer deweloperski dopisuje do HTML własne atrybuty i kilka kroków wtedy nie przechodzi. Potrzebuje Supabase z wyłączonym potwierdzaniem adresu. Zostawia dwa konta `smoke-…@example.com`.
- **Testy w przeglądarce** (`tests/e2e/`, Playwright, Chromium i Firefox) klikają jak uczeń: rejestracja, wklejenie listy, sesja, postęp po ponownym zalogowaniu. Potrzebują lokalnego Supabase i jego adresu w `.dev.vars`; z innym adresem się nie uruchomią. Za pierwszym razem: `npx playwright install chromium firefox`. Usuwają swoje zestawy, zostawiają konta `e2e-…@example.com`.
- **Testy bazy** (`supabase/tests/*.sql`, pgTAP) sprawdzają ocenianie, terminy, postęp i izolację kont na każdej tabeli i funkcji.

Jeśli w Windows pobieranie obrazu `pg_prove` kończy się błędem `docker-credential-desktop`, ustaw dla tego polecenia `DOCKER_CONFIG` na folder z plikiem `config.json` o treści `{}` oraz `DOCKER_HOST=npipe:////./pipe/dockerDesktopLinuxEngine`.

## CI i wdrożenie

GitHub Actions sprawdza każdy pull request i każdy push do `main` w trzech zadaniach: `ci` (lint, typy, build), `smoke` (lokalny Supabase, testy bazy, test dymny na buildzie produkcyjnym) i `e2e` (testy w przeglądarce). Nie potrzebują sekretów.

Push do `main` wdraża produkcję przez Cloudflare Workers Builds. `SUPABASE_URL` i `SUPABASE_KEY` są w ustawieniach Workera. Migracje stosuje się ręcznie, przed scaleniem kodu, który z nich korzysta: `npx supabase db push --linked`.

## Licencja

MIT. Szkielet pochodzi z [10x Astro Startera](https://github.com/przeprogramowani/10x-astro-starter).
