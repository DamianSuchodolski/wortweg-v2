<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Wklejenie listy słówek do zestawu z podglądem wierszy

- **Plan**: context/changes/paste-word-list/plan.md
- **Scope**: All phases (4 of 4)
- **Date**: 2026-12-22
- **Verdict**: NEEDS ATTENTION (po poprawkach: APPROVED)
- **Findings**: 0 critical, 4 warnings, 6 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Przegląd: dwa podagenty (zgodność z planem; bezpieczeństwo, jakość i wzorce) plus ponowne uruchomienie kryteriów automatycznych (lint, `astro check`, CI `ci` + `smoke` na PR #8, lista migracji). Wszystkie zmiany z planu są wdrożone; adaptacje z fazy 2 (`getWordSet` z `{data, error}`, `listPairKeys`, mapowanie zapisu przez `position`, długość w punktach kodowych) są nieszkodliwe. Zakres „What We're NOT Doing” zachowany. XSS (brak `set:html`), CSRF (`checkOrigin`), autoryzacja (RLS, ta sama odpowiedź 404 dla cudzego i nieistniejącego zestawu) bez uwag.

## Findings

### F1 — Krok testu dymnego „account A sees the saved words” nie mógł się nie udać

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:121, src/pages/sets/[id].astro:208
- **Detail**: Krok sprawdzał `includes: ["der Hund", "die Katze"]`, a placeholder pola tekstowego na każdej stronie zestawu zawiera „der Hund ; pies / die Katze ; kot”. Krok przechodził nawet bez zapisu. Komentarz do oczekiwania `count` opisywał inny kształt niż kod.
- **Fix**: Sprawdzać znacznik, który tworzy tylko lista słówek (`<span lang="de">der Hund</span>`); poprawić komentarz.
- **Decision**: FIXED — kontrola celowego uszkodzenia: `addWords` bez zapisu → krok czerwony.

### F2 — Lista słówek i klucze par po cichu ucinane na 1000 wierszy

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/words.ts (`listWords`, `listPairKeys`)
- **Detail**: PostgREST zwraca najwyżej `max_rows` = 1000 wierszy (supabase/config.toml:18; domyślnie także na hostowanym projekcie). Przy zestawie powyżej 1000 słówek licznik i lista byłyby niepełne, a podgląd nie oznaczałby starszych duplikatów (zapis pozostaje poprawny dzięki indeksowi).
- **Fix**: Czytać strony po 1000 (`range`) ze stabilnym porządkiem (`created_at`, `position`, `id`).
  - Strength: Poprawny wynik bez zmiany interfejsu; nie wymaga stronicowania w UI (poza zakresem planu).
  - Tradeoff: Koszt rośnie z rozmiarem zestawu; przy kilku tysiącach słówek warto będzie dodać stronicowanie.
  - Confidence: HIGH — sprawdzone lokalnie na 1102 słówkach: licznik 1102, duplikat spoza pierwszych 1000 oznaczony.
  - Blind spot: Brak pomiaru czasu odpowiedzi przy bardzo dużych zestawach.
- **Decision**: FIXED

### F3 — Polityka `words_insert_own_set` nie ma testu automatycznego

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke.mjs („account B cannot add words…”), supabase/migrations/20261222195502_create_words.sql
- **Detail**: Strona odpowiada 404 już na `getWordSet`, zanim dojdzie do zapisu, więc test dymny nie dotyka polityki `WITH CHECK`. Tylko ona blokuje bezpośredni zapis przez REST (klucz publiczny) do cudzego zestawu. SQL jest poprawny i sprawdzony ręcznie (1.5 lokalnie), ale jego osłabienie nie zostałoby wykryte automatycznie.
- **Fix**: Test bazy (pgTAP, `npx supabase test db`) w zadaniu `smoke` CI, sprawdzający odczyt i zapis między kontami dla `word_sets` i `words`.
  - Strength: Testuje granicę bezpieczeństwa bezpośrednio, niezależnie od aplikacji.
  - Tradeoff: Nowe narzędzie i katalog `supabase/tests/`, poza zakresem tego planu.
  - Confidence: MED — `supabase test db` działa na lokalnym stosie uruchamianym już w CI.
  - Blind spot: Nie sprawdzono dostępności rozszerzenia pgTAP w lokalnym obrazie.
- **Decision**: ACCEPTED — osobna zmiana do zaplanowania (przed S-08, które doda polityki update/delete).

### F4 — Stan błędu odczytu zestawu odpowiadał kodem 200

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/sets/[id].astro:150
- **Detail**: Gdy odczyt zestawu lub słówek się nie udał, strona pokazywała komunikat z kodem 200 — niewidoczne dla monitoringu i testu dymnego.
- **Fix**: Ustawiać `Astro.response.status = 500` przy `loadError`.
- **Decision**: FIXED

### F5 — Znak `chr(31)` w wklejonym tekście mógł sklejać różne pary

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/word-list.ts (`normalizeSide`)
- **Detail**: Separator `chr(31)` da się wkleić lub wysłać spreparowanym POST-em; pary `a␟b ; c` i `a ; b␟c` dawały ten sam klucz (tylko we własnym zestawie).
- **Fix**: Znaki sterujące (`\p{Cc}`) zamieniane na spację przed normalizacją.
- **Decision**: FIXED — sprawdzone lokalnie w podglądzie.

### F6 — Limit 50 000 znaków: `maxlength` liczy CRLF inaczej niż serwer, komunikat z liczbą na sztywno

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/sets/[id].astro:29, :206
- **Detail**: Przeglądarka liczy koniec wiersza jako 1 znak, a wysyła CRLF; `maxlength` przy tym po cichu ucina wklejony tekst. Komunikat miał „50 000” wpisane ręcznie.
- **Fix**: Usunąć `maxlength` (serwer odrzuca z komunikatem i oddaje tekst), komunikat z `MAX_TEXT_LENGTH`.
- **Decision**: FIXED

### F7 — Całe ciało żądania czytane przed sprawdzeniem długości

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/sets/[id].astro:69-80
- **Detail**: `formData()` czyta całe ciało przed walidacją; dotyczy tylko zalogowanych, a limit pamięci Workera i tak obowiązuje.
- **Fix**: Odrzucać przy `Content-Length` powyżej ok. 64 KB.
- **Decision**: SKIPPED — niskie ryzyko przy obecnej skali.

### F8 — Małe litery w JS i w Postgresie mogą się różnić w rzadkich przypadkach

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/word-list.ts (`pairKey`) vs migracja (`pair_key`)
- **Detail**: `toLowerCase()` używa pełnych mapowań Unicode (np. İ), `lower()` zależy od kolacji. Produkcja: ICU en_US.UTF-8 (sprawdzone w przeglądzie planu), więc litery polskie i niemieckie są zgodne. Najgorszy skutek to inna etykieta w podglądzie; o zapisie decyduje indeks.
- **Fix**: Brak — podgląd jest z założenia orientacyjny.
- **Decision**: ACCEPTED

### F9 — Spójność `words.user_id` z właścicielem zestawu zależy od polityki insert

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: supabase/migrations/20261222195502_create_words.sql
- **Detail**: Dziś poprawne (brak polityki update). Polityka update z S-08 musi zablokować zmianę `set_id`/`user_id` albo ponownie sprawdzać właściciela zestawu. Brak indeksu na `words.user_id` (kaskada przy usuwaniu konta skanuje tabelę) — bez znaczenia przy obecnej skali.
- **Fix**: Uwzględnić przy planowaniu S-08.
- **Decision**: ACCEPTED — wymaganie do planu S-08.

### F10 — Strona obsługuje własny POST zamiast endpointu w `src/pages/api/`; `getWordSet` w words.ts

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/sets/[id].astro:19-21, src/lib/services/words.ts:13
- **Detail**: Odejście od wzorca z AGENTS.md jest zaplanowane i opisane w komentarzu (odrzucone wiersze muszą wrócić do pola, przekierowanie by je zgubiło). `getWordSet` czyta `word_sets`, a leży w words.ts.
- **Fix**: Brak zmian teraz.
- **Decision**: SKIPPED
