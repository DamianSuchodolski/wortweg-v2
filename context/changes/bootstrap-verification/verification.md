---
bootstrapped_at: 2026-12-22T12:03:00Z
starter_id: 10x-astro-starter
starter_name: "10x Astro Starter (Astro + Supabase + Cloudflare)"
project_name: wortweg
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
audit_command: "npm audit --json"
---

## Hand-off

```yaml
starter_id: 10x-astro-starter
package_manager: npm
project_name: wortweg
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: false
```

Wortweg to aplikacja webowa dla ok. 100 użytkowników, budowana solo, po godzinach, w 3 tygodnie z twardym terminem 2027-01-10. Autor wybrał rodzinę JavaScript/TypeScript i świadomie przyjął zalecany starter dla tej kombinacji: 10x Astro Starter (Astro + React + TypeScript + Tailwind + Supabase + Cloudflare). Trzy czynniki przesądziły: PRD wymaga kont z logowaniem i danych ucznia niewidocznych dla innych, a starter dostarcza logowanie i bazę danych od ręki; krótki termin premiuje gotowy, spójny zestaw zamiast składania stosu samodzielnie; starter spełnia wszystkie cztery kryteria przyjazności dla agentów (jawne typy, konwencje, popularność, dokumentacja). Płatności, komunikacja na żywo, AI i zadania w tle są poza zakresem PRD — terminy powtórek wyliczane są przy odpowiedzi ucznia. Wdrożenie na Cloudflare Pages (domyślne startera), CI na GitHub Actions z automatycznym wdrożeniem po scaleniu do main. Tworzenie szkieletu ma poziom first-class: polecenie jest zarejestrowane, ale nie sprawdzone w boju, więc możliwe są pojedyncze kroki ręczne.

## Pre-scaffold verification

| Signal      | Value                                                        | Severity | Notes                                              |
| ----------- | ------------------------------------------------------------ | -------- | -------------------------------------------------- |
| npm package | not run                                                      | n/a      | cmd_template starts with `git clone`; no create-* CLI |
| GitHub repo | przeprogramowani/10x-astro-starter last pushed 2026-10-29    | fresh    | from card.docs_url                                 |

Local toolchain at run time: node v24.13.0, npm 11.6.2, git 2.54.0 (card prescribes node 22).

## Scaffold log

**Resolved invocation**: `git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install`
**Strategy**: git-clone
**Exit code**: 0
**Files moved**: 21 top-level entries (50 project files plus `node_modules/`, 636 packages)
**Conflicts (.scaffold siblings)**: CLAUDE.md → CLAUDE.md.scaffold
**.gitignore handling**: moved silently (absent in cwd)
**.bootstrap-scaffold cleanup**: deleted (cloned `.git/` removed before move-up; existing cwd `.git/` and `context/` untouched)

Moved entries: .env.example, .github, .gitignore, .husky, .nvmrc, .prettierrc.json, .vscode, AGENTS.md, astro.config.mjs, components.json, eslint.config.js, node_modules, package.json, package-lock.json, public, README.md, scripts, src, supabase, tsconfig.json, wrangler.jsonc.

Install warnings (non-blocking):
- `ERESOLVE overriding peer dependency`: eslint-plugin-react@7.37.5 declares peer eslint ≤ 9.x; project uses eslint 10.13.0.
- `EBADENGINE`: astro-eslint-parser@3.1.0 and eslint-plugin-astro@3.2.1 require node `^22.22.3 || ^24.16.0 || >=26.3.0`; local node is v24.13.0.

## Post-scaffold audit

**Tool**: npm audit --json
**Summary**: 2 CRITICAL, 4 HIGH, 14 MODERATE, 0 LOW (20 vulnerable packages; `npm install` reported 44 counting every installed instance)
**Direct vs transitive**: 0/1/3/0 direct of total 2/4/14/0

#### CRITICAL findings

- **cross-spawn** (transitive) — affected range: `7.0.0 - 7.1.0`; fix available: tak
  - cross-spawn: Command injection on Windows when spawning batch files — https://github.com/advisories/GHSA-ghv9-86vm-4v8m
  - cross-spawn: Argument injection on Windows via backslashes before a double quote — https://github.com/advisories/GHSA-m6qr-m48x-3xhh
  - cross-spawn: Command injection on Windows when the command is not a plain program name or path — https://github.com/advisories/GHSA-w3gc-668g-rf8f
- **vite** (transitive) — affected range: `8.3.0 - 8.3.6`; fix available: tak
  - Vite: Network-exposed development server permits remote code execution — https://github.com/advisories/GHSA-p4f5-76q4-ffq7

#### HIGH findings

- **@cloudflare/vite-plugin** (transitive) — affected range: `<=0.0.0-fff677e35 || 0.0.7 - 1.72.0 || 2.0.0-beta.sha-238e489d5 - 2.0.0-rc.10`; fix available: tak
  - via: miniflare, wrangler, ws
- **miniflare** (transitive) — affected range: `<=0.0.0-fff677e35 || 3.20250204.0 - 5.20261129.0-beta`; fix available: tak
  - via: ws
- **wrangler** (direct) — affected range: `<=0.0.0-kickoff-demo || 3.108.0 - 4.170.0`; fix available: tak
  - via: miniflare
- **ws** (transitive) — affected range: `8.0.0 - 8.22.2`; fix available: tak
  - ws: Memory exhaustion DoS via unbounded automatic pong responses — https://github.com/advisories/GHSA-37g9-w4hg-h9qr

#### MODERATE findings

- **@eslint/config-array** (transitive) — affected range: `0.23.0 - 0.23.5`; fix available: tak
  - via: minimatch
- **@typescript-eslint/eslint-plugin** (transitive) — affected range: `6.16.0 - 8.72.2`; fix available: tak
  - via: @typescript-eslint/type-utils, @typescript-eslint/utils
- **@typescript-eslint/parser** (transitive) — affected range: `6.16.0 - 8.72.2`; fix available: tak
  - via: @typescript-eslint/typescript-estree
- **@typescript-eslint/type-utils** (transitive) — affected range: `6.16.0 - 8.72.2`; fix available: tak
  - via: @typescript-eslint/typescript-estree, @typescript-eslint/utils
- **@typescript-eslint/typescript-estree** (transitive) — affected range: `6.16.0 - 8.72.2`; fix available: tak
  - via: minimatch
- **@typescript-eslint/utils** (transitive) — affected range: `6.16.0 - 8.72.2`; fix available: tak
  - via: @typescript-eslint/typescript-estree
- **astro** (direct) — affected range: `*`; fix available: tak
  - Astro: XSS via attribute injection in dynamic tag names — https://github.com/advisories/GHSA-mh32-jxcr-mh9f
  - Astro: Image endpoint in @astrojs/node can read files from a case-variant sibling of the output directory on case-sensitive filesystems — https://github.com/advisories/GHSA-r3h5-4585-7x3w
  - via: svgo
- **css-select** (transitive) — affected range: `2.1.0 - 6.0.0`; fix available: tak
  - via: css-what
- **css-what** (transitive) — affected range: `2.0.0 - 8.0.0`; fix available: tak
  - css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers) — https://github.com/advisories/GHSA-4x64-245j-54h4
  - css-what: Deeply nested selectors overflow the parser call stack — https://github.com/advisories/GHSA-2xp8-p559-r942
  - css-what: Serializing deeply nested selector ASTs exhausts the call stack — https://github.com/advisories/GHSA-9j36-46c5-8qff
- **eslint** (direct) — affected range: `10.0.0-alpha.0 - 10.14.0`; fix available: tak
  - via: minimatch
- **minimatch** (transitive) — affected range: `7.0.0 - 11.0.7`; fix available: tak
  - minimatch has potential denial of service via globparts amplification — https://github.com/advisories/GHSA-g3hv-75wg-m249
  - minimatch: minimatch.escape() output matches more or less than the literal input — https://github.com/advisories/GHSA-c859-jr93-m5j4
- **semver** (transitive) — affected range: `6.0.0 - 6.3.1 || 7.0.0 - 7.8.5`; fix available: tak
  - node-semver has Regular Expression Denial of Service (ReDoS) in range parsing — https://github.com/advisories/GHSA-rfgr-cjwv-66j6
  - node-semver has Regular Expression Denial of Service (ReDoS) in range parsing — https://github.com/advisories/GHSA-rfgr-cjwv-66j6
- **svgo** (transitive) — affected range: `>=2.0.0`; fix available: tak
  - via: css-select, css-what
- **typescript-eslint** (direct) — affected range: `<=8.72.2`; fix available: tak
  - via: @typescript-eslint/eslint-plugin, @typescript-eslint/parser, @typescript-eslint/typescript-estree, @typescript-eslint/utils

#### LOW / INFO findings

None.

## Hints recorded but not acted on

| Hint                    | Value                |
| ----------------------- | -------------------- |
| bootstrapper_confidence | first-class          |
| quality_override        | false                |
| path_taken              | standard             |
| self_check_answers      | null                 |
| team_size               | solo                 |
| deployment_target       | cloudflare-pages     |
| ci_provider             | github-actions       |
| ci_default_flow         | auto-deploy-on-merge |
| has_auth                | true                 |
| has_payments            | false                |
| has_realtime            | false                |
| has_ai                  | false                |
| has_background_jobs     | false                |

## Next steps

Next: a future skill will set up agent context (CLAUDE.md, AGENTS.md). For now, your project is scaffolded and verified — happy hacking.

Useful manual steps in the meantime:
- `git init` (if you have not already) to start your own repo history.
- Review any `.scaffold` siblings the conflict policy created and decide which version of each file to keep.
- Address audit findings per your project's risk tolerance — the full breakdown is in this log.
