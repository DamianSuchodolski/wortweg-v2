---
project: wortweg
researched_at: 2026-12-22
recommended_platform: Cloudflare Workers
runner_up: Vercel
context_type: mvp
tech_stack:
  language: TypeScript
  framework: Astro 7 (SSR) + React 19
  runtime: Cloudflare workerd (@astrojs/cloudflare 14, wrangler 4)
---

## Recommendation

**Deploy on Cloudflare Workers.**

Cloudflare Workers jako jedyna platforma dostała komplet ocen i nie wymaga żadnej zmiany w kodzie: repozytorium ma już adapter `@astrojs/cloudflare`, `wrangler.jsonc` i serwer deweloperski działający na workerd. Przy ok. 100 użytkownikach koszt wynosi $0 (limit darmowego planu to 100 000 żądań dziennie), co odpowiada priorytetowi „minimalizuj koszt”, a autor zna tę platformę. Aplikacja jest bezstanowa, a baza i logowanie zostają w Supabase, więc brak trwałych procesów na Workers niczego nie blokuje.

Odpowiedzi z wywiadu: brak trwałych połączeń; priorytet — minimalny koszt; znajomość — Cloudflare; jeden region wystarczy; zewnętrzni dostawcy usług są w porządku.

## Platform Comparison

Stan na 2026-12-22, na podstawie dokumentacji dostawców. Żadna platforma nie odpadła na twardych filtrach.

| Platforma          | CLI-first | Managed/Serverless | Dokumentacja czytelna dla agenta | Stabilne API wdrożeniowe | MCP / Integracja | Suma              |
| ------------------ | --------- | ------------------ | -------------------------------- | ------------------------ | ---------------- | ----------------- |
| Cloudflare Workers | Pass      | Pass               | Pass                             | Pass                     | Pass             | 5 Pass            |
| Vercel             | Pass      | Pass               | Pass                             | Pass                     | Pass             | 5 Pass            |
| Render             | Partial   | Pass               | Pass                             | Pass                     | Pass             | 4 Pass, 1 Partial |
| Netlify            | Partial   | Pass               | Pass                             | Partial                  | Pass             | 3 Pass, 2 Partial |
| Railway            | Partial   | Pass               | Pass                             | Partial                  | Pass             | 3 Pass, 2 Partial |
| Fly.io             | Pass      | Partial            | Pass                             | Partial                  | Partial          | 2 Pass, 3 Partial |

- **Cloudflare Workers** — `wrangler deploy`, `wrangler rollback`, `wrangler tail`, `wrangler secret`; `llms.txt` i markdown każdej strony; serwer MCP pod `mcp.cloudflare.com` (status GA nie jest podany w dokumentacji; starsze serwery observability/bindings/builds są wycofane). Darmowy plan: 100 000 żądań dziennie, 10 ms CPU na żądanie, 50 podżądań na żądanie. Smart Placement jest w becie. Cloudflare Pages nie jest wycofane, ale nowe projekty mają startować na Workers, a adapter Astro porzucił Pages w wersji 13.
- **Vercel** — `@astrojs/vercel` 12 obsługuje Astro 7; `vercel deploy --prod`, `vercel rollback`, `vercel env`; MCP pod `mcp.vercel.com`. Hobby jest darmowy i pozwala ustawić region `fra1`. Słabości: rollback na Hobby cofa tylko do poprzedniego wdrożenia, `vercel logs` to zapytanie o okno czasu z retencją 1 godziny, a ograniczenie do użytku niekomercyjnego nie zostało potwierdzone w oficjalnym źródle. Wymaga wymiany adaptera.
- **Render** — dobra dokumentacja i MCP (GA od 2025-08), ale rollback i zmienne środowiskowe tylko przez API. Darmowa instancja zasypia po 15 minutach i budzi się około minuty; stale działająca kosztuje $7/mies. Najbliższy region to Frankfurt. Kara za koszt przesuwa Render poniżej Netlify mimo lepszej sumy.
- **Netlify** — `@astrojs/netlify` 8.3 obsługuje Astro 7; MCP i konfiguracja dla Claude Code. Brak polecenia rollback w CLI. Konta założone od 2025-09-04 są rozliczane kredytami: 300 miesięcznie, wdrożenie produkcyjne kosztuje 15, a po wyczerpaniu wszystkie projekty są wstrzymywane. Funkcje na darmowym planie działają w Ohio; zmiana regionu wymaga planu Pro ($20/mies.).
- **Railway** — `railway up`, `railway logs`, `railway variable`; rollback tylko w panelu. Darmowy plan usypia usługi i nie pozwala wybrać regionu; realny koszt to Hobby za $5/mies. Najbliższy region to Amsterdam. Nie potwierdzono Astro 7 ani Node 26 na Railpack.
- **Fly.io** — pełna kontrola, ale Dockerfile i maszyny do utrzymania. Rollback przez ponowne wdrożenie starego obrazu, bez gwarancji jego przechowania. Darmowy plan (ogłoszony 2026-11-23) daje $5 użycia miesięcznie przy podpiętej karcie i nie jest twardym limitem. Hostowany MCP jest w becie. W Europie po konsolidacji regionów (luty–marzec 2027) zostają Frankfurt i Londyn.

### Shortlisted Platforms

#### 1. Cloudflare Workers (Recommended)

Komplet ocen, $0, zero migracji i platforma znana autorowi. Przy terminie 2027-01-10 brak wymiany adaptera jest najmocniejszym argumentem: każda inna opcja zaczyna się od przepisania konfiguracji, na której opiera się CI i test dymny.

#### 2. Vercel

Równie dobra pod względem kryteriów i również darmowa, z regionem we Frankfurcie. Przegrywa kosztem przejścia (adapter, sposób czytania sekretów, serwer deweloperski, CI) oraz słabszym rollbackiem i logami na darmowym planie. To pierwsza alternatywa, gdyby limit CPU na Workers okazał się blokadą, a plan za $5 był nie do przyjęcia.

#### 3. Netlify

Darmowa przy tym ruchu i z dobrą integracją dla agentów, ale bez rollbacku w CLI, z funkcjami w USA na darmowym planie i z twardym limitem kredytów, który wstrzymuje projekty. Sensowna tylko wtedy, gdy obie wyższe opcje odpadną.

## Anti-Bias Cross-Check: Cloudflare Workers

### Devil's Advocate — Weaknesses

1. **Limit 10 ms CPU na żądanie w darmowym planie.** Nie zmierzono, czy render SSR z obsługą sesji Supabase się w nim mieści; przekroczenie kończy żądanie błędem.
2. **Rozjazd wersji.** Projekt ma `@astrojs/cloudflare` 14.4.3 i wrangler 4.176, a `latest` w npm to adapter 15.0.0 z nowym CLI `cf` i plikiem `cloudflare.config.ts`. Aktualna dokumentacja Astro opisuje tylko nowy przepływ, więc polecenia skopiowane z niej nie pasują do tego repozytorium.
3. **Podglądy działają na produkcyjnych zasobach.** Adres wersji podglądowej jest publiczny, używa tych samych sekretów i tej samej bazy Supabase co produkcja, i nie ma logów.
4. **Rollback cofa kod, nie bazę.** `wrangler rollback` nie cofa migracji Supabase, więc po cofnięciu kod i schemat mogą do siebie nie pasować.
5. **Dwóch dostawców.** Awaria lub limit po stronie Supabase zatrzymuje aplikację niezależnie od Cloudflare, a diagnoza wymaga dwóch zestawów narzędzi.

### Pre-Mortem — How This Could Fail

Pierwsze wdrożenie przechodzi, ale pod nazwą `10x-astro-starter`, bo nikt nie zmienił jej w `wrangler.jsonc`; kursanci dostają adres z nazwą szablonu. Sekrety Supabase trafiają do GitHuba, a nie do Workera, więc `createClient()` zwraca `null`, a strona logowania nikogo nie loguje. Po naprawie kursanci rejestrują się grupą przed lekcją i część nie dostaje maila potwierdzającego, bo nikt nie sprawdził limitu wbudowanego nadawcy Supabase. W styczniu ekran postępu, z cięższym renderem i kilkoma zapytaniami, u części uczniów zaczyna przekraczać limit CPU; błąd pojawia się nieregularnie, więc długo uchodzi za „problem z internetem”. Poprawkę agent pisze według aktualnej dokumentacji Astro, opisującej adapter 15 i CLI `cf`, i psuje wdrożenie. Rollback przywraca poprzedni kod w kilka sekund, ale migracja bazy została już zastosowana i stary kod czyta kolumny, których nie ma. Autor, pracujący sam i po godzinach, traci tydzień przed terminem na przywracanie stanu zamiast na funkcje. Żadna z tych rzeczy nie była wadą platformy — każda była niesprawdzonym założeniem.

### Unknown Unknowns

- `context/foundation/tech-stack.md` podaje „Cloudflare Pages” i automatyczne wdrożenie po scaleniu do `main`. Repozytorium jest skonfigurowane pod Workers, gałąź to `master`, a CI nie ma kroku wdrożenia.
- `astro dev` działa na workerd od adaptera 13; osobne `wrangler dev` jest zbędne. Gdy istnieje `.dev.vars`, plik `.env` jest ignorowany.
- Sekrety runtime ustawia się przez `wrangler secret put`. Sekrety GitHuba służą tylko do builda w CI, a zmienne builda w Workers Builds nie są zmiennymi runtime.
- Adapter sam zakłada przestrzeń KV `SESSION`, więc token wdrożeniowy potrzebuje uprawnień także do KV.
- Własna domena na Workers wymaga serwerów nazw Cloudflare; bez niej zostaje adres `workers.dev`.
- Nieobjęte badaniem, do sprawdzenia przed startem: limit maili wbudowanego nadawcy Supabase, usypianie nieaktywnych projektów na darmowym planie Supabase oraz region projektu Supabase (powinien być europejski).

## Operational Story

- **Preview deploys**: `npx wrangler versions upload --preview-alias <nazwa>` zwraca publiczny adres wersji na `workers.dev`. Podgląd używa produkcyjnych sekretów i produkcyjnej bazy Supabase, nie ma logów i nie jest chroniony; nie testować na nim migracji ani operacji na danych uczniów. Automatycznych podglądów dla PR nie ma — CI tylko buduje i uruchamia test dymny lokalnie.
- **Secrets**: `SUPABASE_URL` i `SUPABASE_KEY` jako sekrety Workera (`npx wrangler secret put`), czytane przez `astro:env/server`. Lokalnie `.dev.vars` (poza repozytorium). `CLOUDFLARE_API_TOKEN` i `CLOUDFLARE_ACCOUNT_ID` w sekretach GitHuba dopiero wtedy, gdy powstanie automatyczne wdrożenie. Rotacja: nowy klucz w Supabase, `wrangler secret put`, potem aktualizacja `.dev.vars` i sekretów GitHuba.
- **Rollback**: `npx wrangler rollback [VERSION_ID]`, lista wersji przez `npx wrangler versions list`; działa w sekundach, w obrębie 100 ostatnich wersji. Nie cofa migracji Supabase ani zmian sekretów — migracje muszą być zgodne wstecz albo mieć osobną migrację odwracającą.
- **Approval**: człowiek zatwierdza wdrożenie na produkcję, rollback, zmianę lub rotację sekretów, każdą migrację na produkcyjnej bazie oraz zmianę domeny. Agent może bez pytania: budować, uruchamiać lint, `astro check` i test dymny lokalnie, czytać logi i listę wersji.
- **Logs**: `npx wrangler tail` (z `--status error` dla samych błędów) na żywo; Workers Logs z 7-dniową retencją na darmowym planie (`observability` jest włączone w `wrangler.jsonc`); `gh run view --log` dla logów CI.

## Risk Register

| Risk                                                                                                 | Source                                | Likelihood | Impact | Mitigation                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Przekroczenie 10 ms CPU na żądanie                                                                   | Devil's advocate                      | M          | H      | Po pierwszym wdrożeniu sprawdzić czas CPU logowania, sesji i ekranu postępu w Workers Logs; przy wartościach bliskich limitu przejść na plan $5/mies. |
| Polecenia z dokumentacji adaptera 15 / CLI `cf` użyte w projekcie na adapterze 14                    | Research finding                      | H          | M      | Trzymać się wrangler 4 i `wrangler.jsonc`; migrację do adaptera 15 zrobić jako osobną, zaplanowaną zmianę po terminie.                                |
| Podgląd wersji działa na produkcyjnej bazie i sekretach                                              | Devil's advocate                      | M          | H      | Nie używać podglądów do testów zapisujących dane; zmiany dotykające danych sprawdzać na lokalnym Supabase.                                            |
| Rollback kodu przy już zastosowanej migracji                                                         | Pre-mortem                            | M          | H      | Migracje zgodne wstecz: najpierw dodanie, usunięcie dopiero w kolejnym wdrożeniu.                                                                     |
| Sekrety ustawione w GitHubie, a nie w Workerze                                                       | Pre-mortem                            | M          | H      | Po wdrożeniu uruchomić `npm run smoke` z `BASE_URL` produkcji; `npx wrangler secret list` przed pierwszym wdrożeniem.                                 |
| Wdrożenie pod nazwą szablonu                                                                         | Unknown unknowns                      | H          | L      | Zmienić `name` w `wrangler.jsonc` na `wortweg-v2` (`wortweg` zajmuje stary Worker na tym samym koncie) przed pierwszym wdrożeniem.                    |
| Maile potwierdzające nie dochodzą przy grupowej rejestracji                                          | Pre-mortem (nieobjęte badaniem)       | M          | H      | Sprawdzić limit nadawcy Supabase; zdecydować o własnym SMTP albo wyłączeniu potwierdzenia e-mail.                                                     |
| Wspólny limit logowań i rejestracji: Supabase liczy je po adresie IP, a wszystkie wychodzą z Workera | Przegląd S-06                         | M          | H      | Przed grupową rejestracją podnieść limity „sign ups and sign ins” i „token refreshes” w Supabase (Authentication → Rate Limits).                      |
| Projekt Supabase uśpiony po okresie bez aktywności                                                   | Unknown unknowns (nieobjęte badaniem) | M          | M      | Sprawdzić zasady darmowego planu Supabase przed przerwą w zajęciach.                                                                                  |
| Rozbieżność `tech-stack.md` z repozytorium (Pages, `main`)                                           | Research finding                      | H          | L      | Traktować ten plik jako nadrzędny w sprawie platformy i gałęzi; poprawić wpisy przy najbliższej zmianie `tech-stack.md`.                              |
| Token wdrożeniowy bez uprawnień do KV                                                                | Unknown unknowns                      | M          | L      | Pierwsze wdrożenie wykonać ręcznie po `wrangler login`; token dla CI tworzyć z uprawnieniami Workers i KV.                                            |

## Getting Started

Polecenia sprawdzone względem wersji w repozytorium: `@astrojs/cloudflare` 14.4.3, `astro` 7.5.3, `wrangler` 4.176.2. Nie dotyczą adaptera 15.

1. Zmień `name` w `wrangler.jsonc` z `10x-astro-starter` na `wortweg-v2`.
2. Zaloguj się: `npx wrangler login`.
3. Zbuduj i wdróż: `npm run build`, potem `npx wrangler deploy`. Pierwsze wdrożenie tworzy Workera, na którym można ustawić sekrety.
4. Ustaw sekrety produkcyjnego projektu Supabase: `npx wrangler secret put SUPABASE_URL` i `npx wrangler secret put SUPABASE_KEY`. W ustawieniach logowania Supabase wpisz adres produkcyjny jako adres strony.
5. Sprawdź wdrożenie testem dymnym z `BASE_URL` ustawionym na adres `workers.dev` (`npm run smoke`) i obejrzyj `npx wrangler tail`. Test zakłada konto testowe i wymaga wyłączonego potwierdzenia e-mail.

## Out of Scope

The following were not evaluated in this research:

- Docker image configuration
- CI/CD pipeline setup
- Production-scale architecture (multi-region, HA, DR)
