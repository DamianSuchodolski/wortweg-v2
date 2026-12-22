# Plan pierwszego wdrożenia Wortweg

## Context

Wortweg działa tylko lokalnie. `context/foundation/infrastructure.md` wskazuje Cloudflare Workers jako platformę, a baza i logowanie mają zostać w Supabase. Celem jest pierwsze produkcyjne wdrożenie z automatem: push do `main` wdraża przez Cloudflare Workers Builds, a pull requesty są sprawdzane w GitHub Actions.

Stan wyjściowy, który plan musi uwzględnić:
- Repozytorium ma tylko gałąź `master` (lokalnie i w `origin`); decyzja: zmieniamy na `main`.
- `wrangler.jsonc` ma `name: "10x-astro-starter"`; Workers Builds wymaga, by nazwa Workera w panelu była identyczna z `name`.
- `.github/workflows/ci.yml` już robi lint, `astro check`, build i test dymny, ale na `master`.
- `SUPABASE_URL` / `SUPABASE_KEY` są w `astro.config.mjs` opcjonalnymi sekretami serwera, czytanymi w runtime — build ich nie potrzebuje.
- Projekt jest na `@astrojs/cloudflare` 14 i wrangler 4. Nie używamy CLI `cf` ani `cloudflare.config.ts` (to adapter 15).
- Brak migracji (`supabase/migrations` nie istnieje) — w chmurze wystarczy sam Supabase Auth.
- Decyzja: potwierdzanie e-mail w produkcyjnym Supabase wyłączone na start.

Oznaczenia: **[TY]** — krok ręczny (logowanie, klucze, panel); **[AGENT]** — wykonuję ja.

## Etap 1 — Przygotowanie repozytorium [AGENT]

1. Commit bieżących, niezacommitowanych plików lekcji (`CLAUDE.md`, `.claude/`, `context/foundation/infrastructure.md`) jako `docs: wybór platformy wdrożeniowej (M1L5)`.
2. Zmiana gałęzi: `git branch -m master main`, `git push -u origin main`, `gh repo edit --default-branch main`, potem usunięcie `origin/master`.
3. Gałąź `chore/pierwsze-wdrozenie` ze zmianami:
   - `wrangler.jsonc`: `name` → `wortweg-v2`.
   - `.github/workflows/ci.yml`: `branches: [main]` dla `push` i `pull_request`; usunięcie `env` z `secrets.SUPABASE_*` w kroku build (build ich nie potrzebuje, więc GitHub nie przechowuje żadnych sekretów). Zadania `ci` (lint, `astro check`, build) i `smoke` zostają bez innych zmian.
   - `AGENTS.md`: w „Commits & CI” `master` → `main`; w „Environment & Deploy” — produkcję wdraża Workers Builds po pushu do `main`, `npx wrangler deploy` ręcznie tylko na prośbę.
   - `README.md`: sekcja CI `master` → `main`.
   - `context/foundation/tech-stack.md`: „Cloudflare Pages” → „Cloudflare Workers” (hint `deployment_target` i zdanie w treści).
   - `context/deployment/deploy-plan.md`: kopia tego planu.
4. Lokalnie: `npm run lint`, `npx astro check`, `npm run build`.
5. Commit (`chore: przygotowanie pierwszego wdrożenia`), push, pull request do `main`. Czekam na zielone CI — to jest zarazem test workflow na pull requestach. Scalam po Twojej zgodzie.

## Etap 2 — Projekt Supabase w chmurze [TY]

0. Wstrzymaj stary projekt Supabase ze starej wersji Wortweg (Settings → General → Pause project). Darmowy plan pozwala na 2 aktywne projekty; wstrzymanie da się cofnąć. Starego Workera `wortweg` w Cloudflare nie ruszamy — nowy nazywa się `wortweg-v2`.
1. Zaloguj się na supabase.com i utwórz projekt `wortweg-v2`, region **Central EU (Frankfurt)**. Hasło do bazy zapisz w menedżerze haseł.
2. Authentication → Sign In / Providers → Email: wyłącz **Confirm email**.
3. Skopiuj z ustawień API: **Project URL** oraz klucz publiczny (`anon` / publishable). Nie używaj klucza `service_role` / secret.
4. Nie wklejaj kluczy do czatu — trafią prosto do Cloudflare w etapie 3.

## Etap 3 — Cloudflare Workers Builds [TY]

Po scaleniu pull requesta z etapu 1 (nazwa `wortweg-v2` musi już być na `main`).

1. Panel Cloudflare → Workers & Pages → Create application → GitHub. Autoryzuj aplikację Cloudflare tylko dla repozytorium `wortweg-v2`.
2. Ustawienia: nazwa projektu **`wortweg-v2`**, gałąź produkcyjna **`main`**, build command `npm run build`, deploy command `npx wrangler deploy`. Token API zostaw generowany automatycznie.
3. **Wyłącz buildy gałęzi nieprodukcyjnych** (podglądy). Podgląd używałby produkcyjnych sekretów i produkcyjnej bazy.
4. Save and Deploy. Zanotuj adres `https://wortweg-v2.<twoja-subdomena>.workers.dev`.
5. Worker → Settings → Variables and Secrets: dodaj `SUPABASE_URL` i `SUPABASE_KEY`, oba jako typ **Secret**. Nie w „Build variables” (te nie trafiają do runtime) i nie jako zwykły tekst (taką zmienną nadpisze kolejny `wrangler deploy`).
6. Supabase → Authentication → URL Configuration: ustaw **Site URL** na adres z punktu 4.

Do sprawdzenia w logu pierwszego builda: wersja Node (repo ma `.nvmrc` 26.13.0; gdyby build użył innej, dodaj zmienną builda `NODE_VERSION`) oraz czy automatyczny token założył przestrzeń KV `SESSION`.

## Etap 4 — Weryfikacja

1. **[AGENT]** `curl -I` na adres produkcyjny: `/` zwraca 200, `/dashboard` przekierowuje na `/auth/signin`.
2. **[AGENT, po Twojej zgodzie]** `BASE_URL=<adres> npm run smoke` — pełny przepływ logowania na produkcji. Test zakłada konto `smoke-<czas>@example.com`; **[TY]** usuń je potem w Supabase → Authentication → Users.
3. **[AGENT]** Test automatu: drobna zmiana na gałęzi → pull request → CI zielone → scalenie → **[TY]** potwierdzasz w panelu Cloudflare (Deployments), że build z `main` przeszedł i wdrożył nową wersję.
4. **[TY]** W panelu Workera (Observability / Logs) sprawdź czas CPU żądań logowania i `/dashboard`. Limit darmowego planu to 10 ms; wartości bliskie limitu to sygnał do rozmowy o planie za $5.

## Poza zakresem

- Własna domena, ochrona gałęzi `main`, własny SMTP.
- Migracje bazy (pojawią się z pierwszą tabelą) i środowisko staging.
- Przejście na adapter 15 / CLI `cf`.

## Pliki zmieniane

`wrangler.jsonc`, `.github/workflows/ci.yml`, `AGENTS.md`, `README.md`, `context/foundation/tech-stack.md`, nowy `context/deployment/deploy-plan.md`.
