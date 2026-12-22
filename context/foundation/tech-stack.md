---
starter_id: 10x-astro-starter
package_manager: npm
project_name: wortweg
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-workers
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
---

## Why this stack

Wortweg to aplikacja webowa dla ok. 100 użytkowników, budowana solo, po godzinach, w 3 tygodnie z twardym terminem 2027-01-10. Autor wybrał rodzinę JavaScript/TypeScript i świadomie przyjął zalecany starter dla tej kombinacji: 10x Astro Starter (Astro + React + TypeScript + Tailwind + Supabase + Cloudflare). Trzy czynniki przesądziły: PRD wymaga kont z logowaniem i danych ucznia niewidocznych dla innych, a starter dostarcza logowanie i bazę danych od ręki; krótki termin premiuje gotowy, spójny zestaw zamiast składania stosu samodzielnie; starter spełnia wszystkie cztery kryteria przyjazności dla agentów (jawne typy, konwencje, popularność, dokumentacja). Płatności, komunikacja na żywo, AI i zadania w tle są poza zakresem PRD — terminy powtórek wyliczane są przy odpowiedzi ucznia. Wdrożenie na Cloudflare Workers (domyślne startera), CI na GitHub Actions z automatycznym wdrożeniem po scaleniu do main. Tworzenie szkieletu ma poziom first-class: polecenie jest zarejestrowane, ale nie sprawdzone w boju, więc możliwe są pojedyncze kroki ręczne.
