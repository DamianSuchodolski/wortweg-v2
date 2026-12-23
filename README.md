# Wortweg

Trener słownictwa niemieckiego: uczeń wkleja własną listę słówek, powtarza je w sesjach (SM-2) i widzi postęp „start” → „teraz”.
Projekt kursowy 10xDevs (certyfikat 10xBuilder).

- Produkcja: https://wortweg-v2.wortweg.workers.dev
- Wymagania: [`context/foundation/prd.md`](context/foundation/prd.md)
- Stack i wdrożenie: [`context/foundation/tech-stack.md`](context/foundation/tech-stack.md), [`context/foundation/infrastructure.md`](context/foundation/infrastructure.md), [`context/deployment/deploy-plan.md`](context/deployment/deploy-plan.md)

Push do `main` wdraża produkcję przez Cloudflare Workers Builds; pull requesty sprawdza GitHub Actions (lint, `astro check`, build, testy bazy pgTAP, smoke test).

Szkielet pochodzi z 10x Astro Startera — opis poniżej.

## Tech Stack

- [Astro](https://astro.build/) v7 - Modern web framework with server-first rendering
- [React](https://react.dev/) v19 - UI library for interactive components
- [TypeScript](https://www.typescriptlang.org/) v6 - Type-safe JavaScript
- [Tailwind CSS](https://tailwindcss.com/) v4 - Utility-first CSS framework
- [Supabase](https://supabase.com/) - Authentication and backend-as-a-service
- [Cloudflare Workers](https://workers.cloudflare.com/) - Edge deployment runtime

## Prerequisites

- Node.js v26.13.0 (as specified in `.nvmrc`)
- npm (comes with Node.js)

## Getting Started

1. Clone the repository:

```bash
git clone https://github.com/przeprogramowani/10x-astro-starter.git
cd 10x-astro-starter
```

2. Install dependencies:

```bash
npm install
```

3. Set up Supabase and configure environment variables — see [Supabase Configuration](#supabase-configuration) below.

4. Create a `.dev.vars` file for local Cloudflare dev secrets:

```bash
cp .env.example .dev.vars
```

5. Run the development server:

```bash
npm run dev
```

## Available Scripts

- `npm run dev` - Start development server (Cloudflare workerd runtime)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint with type-checked rules
- `npm run lint:fix` - Auto-fix ESLint issues
- `npm run format` - Run Prettier
- `npm run smoke` - Smoke test the auth flow against a running server (`BASE_URL`, defaults to `http://localhost:4321`)

## Project Structure

```md
.
├── src/
│ ├── layouts/ # Astro layouts
│ ├── pages/ # Astro pages
│ │ └── api/ # API endpoints
│ ├── components/ # UI components (Astro & React)
│ └── assets/ # Static assets
├── public/ # Public assets
├── wrangler.jsonc # Cloudflare Workers config
```

## Supabase Configuration

This project uses [Supabase](https://supabase.com/) for authentication. Environment variables are declared via Astro's `astro:env` schema and are treated as **server-only secrets** — they are never exposed to the client.

### First-time setup (local, no cloud project needed)

Requires [Docker](https://www.docker.com/) and ~7 GB RAM.

1. Create your `.env` file:

```bash
cp .env.example .env
```

2. Initialize the local Supabase project (creates a `supabase/` config folder):

```bash
npx supabase init
```

3. Start the local stack (downloads Docker images on first run):

```bash
npx supabase start
```

4. Copy the credentials printed by the CLI into your `.env` and `.dev.vars`:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_KEY=<anon key from CLI output>
```

5. To stop the stack when done:

```bash
npx supabase stop
```

The local Studio UI is available at `http://localhost:54323`.

The database schema lives in `supabase/migrations/`. `npx supabase start` applies it when it creates the local database; when the stack is already running, apply new migrations with `npx supabase migration up`. `npx supabase db reset` rebuilds the local database from the migrations and deletes local data.

### Using a cloud Supabase project instead

If you prefer to use a hosted Supabase project, add these variables to your `.env` and `.dev.vars` files:

| Variable       | Description                                                |
| -------------- | ---------------------------------------------------------- |
| `SUPABASE_URL` | Project URL from Supabase dashboard → Settings → API       |
| `SUPABASE_KEY` | `anon` public key from Supabase dashboard → Settings → API |

```
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<anon-key>
```

### Email confirmation in local development

By default Supabase requires email confirmation before a user can sign in. To skip this during local development:

1. Open the Supabase dashboard for your project
2. Go to **Authentication → Email → Confirm email**
3. Toggle it **off**

Users can then sign in immediately after sign-up without clicking a confirmation link.

### Auth routes

| Route                       | Description                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `/auth/signin`              | Email/password sign-in form                                                                             |
| `/auth/signup`              | Email/password sign-up form                                                                             |
| `/auth/confirm-email`       | Post-signup "check your inbox" page                                                                     |
| `/dashboard`                | Example protected page (redirects to `/auth/signin` if unauthenticated)                                 |
| `/sets`                     | The learner's word sets: create a set, list own sets (protected)                                        |
| `/sets/[id]`                | One set: progress, words, paste a list with a row preview and save, rename (protected)                  |
| `/sets/[id]/session`        | Review session on one set: answer in German, verdict, SM-2 next review, progress at the end (protected) |
| `/sets/[id]/delete`         | Asks for confirmation before deleting a set with its words and progress (protected)                     |
| `/sets/[id]/words/[wordId]` | Correct or delete one word; a correction keeps its progress (protected)                                 |

Route protection is handled in `src/middleware.ts`. Add paths to the `PROTECTED_ROUTES` array there to require authentication.

## Deployment

This project deploys to [Cloudflare Workers](https://workers.cloudflare.com/).

1. Build the project:

```bash
npm run build
```

2. Deploy with Wrangler:

```bash
npx wrangler deploy
```

Set `SUPABASE_URL` and `SUPABASE_KEY` as secrets in your Cloudflare dashboard or via `npx wrangler secret put`.

## Smoke test

`scripts/smoke.mjs` is a dependency-free Node script that walks the whole auth flow (sign-up, sign-in, protected page, sign-out) over HTTP, then creates word sets with two accounts, pastes a word list (preview, save, duplicates, two saves at once), runs a review session (correct, wrong and resubmitted answers, end of session), checks the progress of the set before and after it, corrects and deletes a word, renames and deletes the set (including second deletes) and checks that neither account can see, add to, answer in, change or delete the other's set and words. Every step prints its response time. Run it against the dev server or the production preview after dependency upgrades:

```bash
npm run dev            # or: npm run build && npm run preview
BASE_URL=http://localhost:4321 npm run smoke
```

It needs a reachable Supabase instance (local or cloud) with email confirmation disabled and the migrations applied. Every run leaves two test accounts and their sets behind.

> **Note:** this script exists primarily to guard the development of the starter itself — it is a fast sanity check that dependency upgrades did not break the build, the Cloudflare adapter or the Supabase auth flow. It is **not** a substitute for a real test suite. Once you build your own product on top of this starter, add proper tests (unit, integration, end-to-end) suited to your application.

## Database tests

The review rules live in the database (`answer_word`: grading with ae/oe/ue/ss tolerance, SM-2, protection against a resubmitted form; `session_next`: order of the session; `set_progress`: progress of a set). `supabase/tests/*.sql` checks them with pgTAP, together with account isolation on every table and function.

Progress has two values, both counted only from the words already answered: "start" is the share of words whose first answer was correct, "teraz" the share of mastered words (the last answer scheduled the next review at least 7 days ahead, or no answer has ever been wrong).

Run the tests with:

```bash
npx supabase test db
```

It needs the local Supabase running. On Windows, if pulling the `pg_prove` image fails on `docker-credential-desktop`, point Docker at an empty config for that command: `DOCKER_CONFIG=<folder with config.json containing {}> DOCKER_HOST=npipe:////./pipe/dockerDesktopLinuxEngine npx supabase test db`.

## CI

GitHub Actions runs two jobs on every push and PR to `main`:

- **ci** — lint, `astro check` and build. No secrets required.
- **smoke** — starts a local Supabase via the Supabase CLI, runs the database tests (`supabase test db`), builds, serves the production preview on the Cloudflare runtime and runs `npm run smoke` against it. No secrets required.

## License

MIT
