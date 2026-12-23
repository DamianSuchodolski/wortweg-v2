# Repository Guidelines

Wortweg is a German vocabulary trainer (spaced repetition on the learner's own word lists): an Astro 7 SSR app with React 19 islands, Tailwind 4, Supabase auth and Cloudflare Workers deployment. Product scope: @context/foundation/prd.md. Stack rationale: @context/foundation/tech-stack.md.

## Hard Rules

- Never write to `context/archive/`; archived changes are immutable. Open a new change under `context/changes/<change-id>/` instead.
- Read secrets only through `astro:env/server` (schema in @astro.config.mjs). Never use `import.meta.env` or `process.env` for `SUPABASE_URL` / `SUPABASE_KEY`, and never import `@/lib/supabase` from a React component.
- `createClient()` in @src/lib/supabase.ts returns `null` when env vars are missing. Handle the `null` branch in every caller, as @src/middleware.ts does.
- Every new table in `supabase/migrations/` enables RLS with per-operation, per-role policies; a learner's data must not be readable by other users. Name migrations `YYYYMMDDHHmmss_short_description.sql`.
- Protect a page by adding its path to `PROTECTED_ROUTES` in @src/middleware.ts, not with per-page checks.

## Commands

- `npm run dev` — dev server on the workerd runtime; secrets come from `.dev.vars`, not `.env`.
- `npm run lint` then `npx astro check` — both gate CI; run both before committing.
- `npm run build` — production build; also gates CI. `npm run preview` serves it.
- `npm run smoke` — auth-flow test in @scripts/smoke.mjs against a running server (`BASE_URL`, default `http://localhost:4321`); needs `npx supabase start` (Docker). No unit test runner is configured.
- `npm run test:e2e` — Playwright tests in `tests/e2e/` (Chromium, Firefox); builds and starts the app itself, refuses a non-local Supabase. Setup: @context/foundation/test-stack.md.
- `npx supabase test db` — pgTAP tests of the database rules and RLS in `supabase/tests/`; also run in CI.
- Before adding any test, read @context/foundation/test-plan.md: which risk it covers, the cheapest layer and the pattern to copy.

## Project Structure

- `src/pages/` — routes; `src/pages/api/` — endpoints.
- `src/components/` — `.tsx` only when the component has state, an effect or an event handler and is mounted with a `client:*` directive (pattern: @src/components/auth/SignInForm.tsx); otherwise `.astro` (pattern: @src/components/Topbar.astro); `src/components/ui/` holds shadcn/ui ("new-york"), added with `npx shadcn@latest add <name>`.
- `src/lib/` — helpers; extracted business logic in `src/lib/services/`; shared entity and DTO types in `src/types.ts`.
- `src/components/hooks/` — extracted React hooks.
- `context/foundation/` — PRD, stack hand-off, lessons; `context/changes/` — in-flight change folders.

## Coding Conventions

- Import through the `@/*` alias (maps to `src/*`), not relative `../` chains.
- Merge Tailwind classes with `cn()` from @src/lib/utils.ts; do not concatenate class strings.
- Every endpoint in `src/pages/api/` outside `auth/` parses its input with a zod schema before use; never cast `form.get()` with `as string`. Run `npm install zod` when adding the first one.
- Form endpoints report failures by redirecting back with `?error=<encoded message>`; follow @src/pages/api/auth/signin.ts.
- No `"use client"` directives.
- Formatting and lint rules: @.prettierrc.json, @eslint.config.js. The husky pre-commit hook runs lint-staged; do not bypass it with `--no-verify`.

## Environment & Deploy

- Local setup (Node version, `.env` / `.dev.vars`, Supabase): @README.md. Never commit `.env` or `.dev.vars`.
- Production deploys run in Cloudflare Workers Builds on every push to `main`; runtime secrets live in the Worker's settings, not in GitHub. Run `npx wrangler deploy` (config: @wrangler.jsonc) by hand only when the user asks.
- Platform decision and operations (rollback, logs, risks): @context/foundation/infrastructure.md. The repo is on `@astrojs/cloudflare` 14 with wrangler 4; do not use commands from adapter 15 / `cf` CLI docs.

## Commits & CI

- Conventional Commits prefix with a Polish description, e.g. `docs: wybór stosu technologicznego`.
- CI (@.github/workflows/ci.yml) triggers on push and PR to `main`: `astro sync`, lint, `astro check`, build, plus the smoke job against `npm run preview` and the Playwright `e2e` job.
