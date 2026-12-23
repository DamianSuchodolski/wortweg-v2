<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Ścieżka konta do zestawów

- **Plan**: `context/changes/account-path-to-sets/plan.md`
- **Scope**: Phases 1–3 of 4 (przed scaleniem)
- **Date**: 2026-12-23
- **Verdict**: APPROVED po poprawkach
- **Findings**: 0 critical, 3 warnings, 7 observations

Przegląd wykonał niezależny subagent na gałęzi i na lokalnym buildzie produkcyjnym.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Findings

### F1 — Tekst wpisany przed uruchomieniem formularza znikał

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: `src/components/auth/SignInForm.tsx`, `SignUpForm.tsx`
- **Detail**: Pola trzymały wartość w stanie Reacta. Dane wpisane na wolnym telefonie przed załadowaniem skryptu dawały „Podaj hasło.” i czyściły pola. Błąd był już w starterze.
- **Fix**: Wartość zostaje w polu, a sprawdzenie czyta `FormData` (`useFormErrors`).
- **Decision**: FIXED — odtworzone i sprawdzone w Firefoksie i Chromium

### F2 — Test dymny nie otwierał formularza rejestracji

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `scripts/smoke.mjs`
- **Detail**: Błąd 500 na stronie rejestracji albo zmieniona nazwa pola przeszłyby niezauważone.
- **Fix**: Kroki sprawdzające adres docelowy i pola obu formularzy.
- **Decision**: FIXED

### F3 — Wszyscy uczniowie dzielą jeden limit logowań

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: `src/lib/supabase.ts`
- **Detail**: Supabase liczy próby po adresie IP, a wszystkie wychodzą z Workera. Wniosek z dokumentacji i kodu, nie z pomiaru na produkcji. Dotyczy to też wcześniejszych wersji.
- **Fix**: Podniesienie limitów w panelu Supabase przed grupową rejestracją; ryzyko zapisane w `infrastructure.md`.
- **Decision**: ACCEPTED — ustawienie po stronie właściciela

### F4 — „Wstecz” po wylogowaniu pokazywał strony z formularzy

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `src/pages/api/auth/signout.ts`
- **Detail**: `no-store` obejmuje tylko strony otwierane adresem; podgląd wklejonej listy zostawał w pamięci przeglądarki.
- **Fix**: `Clear-Site-Data: "cache"` przy wylogowaniu.
- **Decision**: FIXED — sprawdzone w Firefoksie i Chromium

### F5 — Mylący komunikat dla adresu odrzuconego przez Supabase

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `src/lib/auth-rules.ts`
- **Detail**: `anna@example..com` dawało „Spróbuj ponownie”, choć ponawianie nie pomaga.
- **Fix**: `validation_failed` → „Podaj poprawny adres e-mail.”
- **Decision**: FIXED

### F6 — Drobne poprawki

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: `signout.ts`, `SubmitButton.tsx`, `FormField.tsx`, `deploy-plan.md`
- **Detail**: Błędny komentarz o nieudanym wylogowaniu; stan „Logowanie…”, który nigdy się nie pokazywał; błąd pola nieodczytywany przez czytnik ekranu; odsyłacz do `/dashboard`.
- **Fix**: Komentarz i dokument poprawione, martwy stan usunięty, kursor przechodzi do pierwszego błędnego pola.
- **Decision**: FIXED

### F7 — Parametr `?error=` pokazuje dowolny tekst

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: `src/pages/auth/signin.astro`, `signup.astro`
- **Detail**: Tekst jest zabezpieczony przed wstrzyknięciem kodu, ale spreparowany link może pokazać fałszywy komunikat. To wzorzec przyjęty w `AGENTS.md` dla całej aplikacji.
- **Fix**: Kody zamiast tekstu we wszystkich formularzach — osobna zmiana.
- **Decision**: SKIPPED

### F8 — README podaje licencję MIT bez pliku `LICENSE`

- **Severity**: 👁️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: `README.md`
- **Detail**: Tak samo było przed zmianą. Wybór licencji należy do właściciela.
- **Decision**: SKIPPED
