# Test Plan

> Etapowe wdrażanie testów w projekcie Wortweg. Strategia na górze (§1–§5) jest zamrożona; wzorce na dole (§6) uzupełniają się w miarę wdrażania etapów. Przeczytaj przed napisaniem nowego testu.
>
> Refresh: uruchom `/10x-test-plan --refresh`, gdy plan się zestarzeje (zob. §8).
>
> Last updated: 2026-12-23

## 1. Strategy

Testy w tym projekcie podlegają trzem zasadom:

1. **Koszt × sygnał.** Wygrywa najtańszy test, który daje prawdziwy sygnał dla danego ryzyka. Nie promuj testu do e2e tylko dlatego, że e2e „wydaje się bezpieczniejsze”. Nie nakładaj modelu wizji na deterministyczne porównanie, które już wykrywa regresję.
2. **Obawy autora są pełnoprawnym dowodem.** Ryzyko w postaci „autor obawia się X, a awaria ujawniłaby się w obszarze Y” waży tyle samo co linia PRD albo dane o zmienności kodu.
3. **Ryzyka to scenariusze, nie miejsca w kodzie.** Plan opisuje, _co może się zepsuć_ i _dlaczego uważamy to za prawdopodobne_, na podstawie dokumentów, wywiadu i sygnału z kodu (zmienność, struktura, baza testów). Nie twierdzi, która linia odpowiada za awarię. Tę wiedzę daje `/10x-research` w każdym etapie. Gdy plan i badanie się różnią, prawdą jest badanie.

Zakres skanu zmienności: `src/`, `supabase/`, `scripts/`. Repozytorium ma dwa dni, więc zmienność mówi głównie „kod jest nowy”; prawdopodobieństwo opiera się bardziej na przeglądach zmian i wywiadzie.

**Wywiad z autorem (2026-12-23)**

| #   | Pytanie                        | Odpowiedź                                                                                                   | Ryzyka |
| --- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------ |
| Q1  | Największa obawa               | Postęp ginie: uczeń wraca następnego dnia, a odpowiedzi lub terminy zniknęły albo się nie zapisały          | #1     |
| Q2  | Co już zawiodło                | Testy były zielone mimo błędu, który złapał dopiero przegląd (tekst znikający z formularza, pusta izolacja) | #2, #3 |
| Q3  | Zmiana z najmniejszą pewnością | Reguły w bazie: terminy, pula, postęp, uprawnienia, czyli migracje na produkcji                             | #1, #4 |
| Q4  | Co jest niedostatecznie objęte | Nie zadano osobno; luki wzięte z przeglądu istniejących testów (§4)                                         | —      |
| Q5  | Na co nie wydawać czasu        | Wygląd. Wydajności, awarii dostawców i dokładności SM-2 autor nie wykluczył, choć były na liście do wyboru  | §7     |

## 2. Risk Map

Scenariusze awarii uporządkowane według wpływu i prawdopodobieństwa. Kolumna Source podaje dowód, który wyniósł ryzyko, a nie miejsce awarii w kodzie.

| #   | Risk (failure scenario)                                                                                                                                   | Impact | Likelihood | Source (evidence — not anchor)                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Uczeń wraca następnego dnia, a jego odpowiedź się nie zapisuje, liczy się dwa razy albo termin powtórki znika                                             | High   | High       | wywiad Q1, Q3; PRD §Guardrails „Postęp i terminy powtórek nie giną”; `first-review-session/reviews/impl-review.md` F1, F2; hot-spot `supabase/migrations/` (8 commitów/30d)                                                  |
| 2   | W prawdziwej przeglądarce główna droga ucznia nie działa (wpisany tekst znika, wklejona lista ginie, werdyktu nie widać), choć wszystkie testy są zielone | High   | High       | wywiad Q2; PRD §Success Criteria; `account-path-to-sets/reviews/impl-review.md` F1; `rename-delete-set/reviews/impl-review.md` F4; `first-review-session/reviews/impl-review.md` F2; hot-spot `src/pages/` (16 commitów/30d) |
| 3   | Uczeń B czyta, zmienia lub usuwa zestaw, słówka albo postęp ucznia A, a kontrola izolacji tego nie wykrywa — **nadużycie**                                | High   | Medium     | PRD §Guardrails „Dane ucznia są niewidoczne”; wywiad Q2; `paste-word-list/reviews/impl-review.md` F3; `edit-delete-word/reviews/impl-review.md` F3, F4; otwarta rejestracja (FR-001)                                         |
| 4   | Zepsuta wersja albo niezgodna migracja trafia na produkcję, lub baza zasypia z braku ruchu, i uczniowie widzą błąd, zanim autor się o nim dowie           | High   | Medium     | wywiad Q3; `infrastructure.md` §Risk Register (rollback przy zastosowanej migracji, uśpiony projekt); PR #18 scalony przy czerwonym teście; `main` wdraża się bez czekania na CI                                             |
| 5   | Wiersz wklejonej listy znika po cichu albo zapisuje się jako inna para niż w podglądzie                                                                   | High   | Medium     | PRD §Guardrails „Żaden wklejony wiersz nie znika po cichu”; `paste-word-list/reviews/impl-review.md` F2, F5, F8                                                                                                              |
| 6   | Postęp pokazuje nieprawdziwe liczby: „teraz” spada bez błędu ucznia albo sesja i zestaw podają różne wartości, także po poprawieniu lub usunięciu słówka  | Medium | Medium     | PRD §Business Logic; `set-progress-start-now/reviews/impl-review.md` F2, F3; FR-010 (kontrargument „usunięcie zmienia »start« i »teraz«”); wywiad Q3                                                                         |
| 7   | Obca strona wysyła w imieniu zalogowanego ucznia formularz usunięcia, a zestaw znika — **nadużycie**                                                      | High   | Low        | `rename-delete-set/reviews/plan-review.md` F4 (usunięcia nie da się cofnąć); ochrona to domyślne ustawienie frameworka: produkcja odpowiada dziś 403 (sprawdzone 2026-12-23), ale żaden test tego nie pilnuje                |

### Risk Response Guidance

| Risk | What would prove protection                                                                                                                                                   | Must challenge                                                                            | Context `/10x-research` must ground                                                                                       | Likely cheapest layer                                                   | Anti-pattern to avoid                                                                        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| #1   | Po „upływie dnia” uczeń loguje się ponownie, odpowiada na powtórkę i widzi werdykt; termin rośnie, a ponowne wysłanie tej samej odpowiedzi nic nie zmienia                    | „Pierwsza odpowiedź się zapisała, więc zapis działa”; „test z tego samego dnia wystarczy” | Jak przesunąć czas w lokalnej bazie; granica dnia w Polsce; co dziś obejmują testy bazy, a czego nie sprawdza nic po HTTP | testy bazy (są) + krok po HTTP na lokalnej bazie                        | Oczekiwany termin przepisany z funkcji SQL zamiast policzony z opisu SM-2                    |
| #2   | W Chromium i Firefoksie uczeń przechodzi: rejestracja → zestaw → wklejenie z podglądem → zapis → sesja → postęp, a po odświeżeniu postęp nadal jest                           | „Test po HTTP zielony = strona działa”; „działa w Chromium = działa w Firefoksie”         | Które elementy potrzebują skryptu; polskie nazwy pól i przycisków; zakładanie konta testowego na lokalnym Supabase        | e2e (Playwright), jeden scenariusz                                      | Powtarzanie w e2e reguł sprawdzonych w bazie; selektory CSS i stałe pauzy zamiast ról i nazw |
| #3   | Każda próba B na danych A kończy się odmową, a dane A po tych próbach są bez zmian; kontrola pada, gdy celowo osłabi się politykę                                             | „Zalogowany = uprawniony”; „pusta odpowiedź = zablokowane”                                | Polityki i uprawnienia dla każdej operacji; które kontrole przechodzą, bo zasłania je inna polityka                       | testy bazy (dwóch uczniów) + istniejące kroki po HTTP                   | Kontrola, która przechodzi na pustych danych albo dzięki innej polityce niż badana           |
| #4   | Czerwony test blokuje scalenie; po wdrożeniu i co jakiś czas sonda potwierdza, że strona i baza odpowiadają; werdykt na produkcji mieści się w 1 s                            | „CI zielone = bezpieczne wdrożenie”; „rollback naprawi” (nie cofa migracji)               | Ustawienia ochrony `main`; jak wdraża Cloudflare; co sonda może sprawdzić bez zakładania kont; zasady usypiania Supabase  | bramki: ochrona gałęzi, sonda tylko do odczytu, test dymny po wdrożeniu | Sonda, która sprawdza tylko stronę główną i nie dotyka bazy                                  |
| #5   | Dla listy z pustymi wierszami, tabulatorami, nadmiarem średników, duplikatami i wierszami ponad limit suma rozpoznanych, odrzuconych i powtórzonych równa się liczbie wierszy | „Podgląd jest dobry, więc zapis też”; „listy z zajęć wyglądają jak przykład”              | Reguły rozpoznawania wiersza i klucza pary po stronie aplikacji i bazy; limity; skąd wziąć prawdziwe przykłady list       | unit (czysta funkcja) + jeden krok porównujący podgląd z zapisem        | Asercje skopiowane z wyniku obecnego parsera                                                 |
| #6   | Dla przypadków policzonych ręcznie z reguły PRD sesja i zestaw pokazują te same liczby, także po poprawieniu i usunięciu słówka                                               | „Jedna funkcja liczy, więc wszędzie jest dobrze” (zaokrąglenia i tekst są osobno)         | Co obejmują obecne testy postępu; zaokrąglanie; mianownik po usunięciu słówka                                             | testy bazy (są) + unit dla tekstu i procentów                           | Wartość oczekiwana liczona tym samym zapytaniem co w aplikacji                               |
| #7   | Żądanie usunięcia z obcej strony dostaje 403, a zestaw nadal istnieje                                                                                                         | „Framework nas chroni” (domyślne ustawienie może się zmienić przy aktualizacji)           | Które żądania zmieniają dane; jak framework sprawdza pochodzenie żądania                                                  | jeden krok w teście dymnym                                              | Sprawdzenie samego kodu 403 bez sprawdzenia, że zestaw został                                |

**Odrzucone lub przeniesione w kontroli ryzyk**

- „Poprawna odpowiedź uznana za błąd” (guardrail PRD): wielkość liter, spacje, ss i ue sprawdzają już testy bazy. Zostaje jako wzorzec w §6.1.
- „Cała grupa rejestruje się naraz i trafia na limit prób”: to ustawienie w panelu Supabase, nie błąd do złapania testem. Opisane w `infrastructure.md` §Risk Register.
- Warstwa AI-native (przegląd obrazu, agent klikający po aplikacji): przy tej skali nie wykrywa niczego ponad e2e, a wygląd autor wykluczył (Q5).

## 3. Phased Rollout

Każdy wiersz otwiera własny folder zmiany przez `/10x-new`. Status przesuwa się od lewej do prawej: `not started` → `change opened` → `researched` → `planned` → `implementing` → `complete`.

| #   | Phase name                      | Goal (one line)                                                                                        | Risks covered | Test types             | Status      | Change folder                                        |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------- | ---------------------- | ----------- | ---------------------------------------------------- |
| 1   | E2E głównej drogi ucznia        | Udowodnić w Chromium i Firefoksie drogę od rejestracji do postępu; uruchamiać ją w CI na każdym PR     | #2, część #1  | e2e                    | complete    | — (`/10x-e2e-setup` i `/10x-e2e` bez folderu zmiany) |
| 2   | Postęp następnego dnia i reguły | Udowodnić, że powtórka kolejnego dnia zapisuje się raz, a testy bazy padają po celowym zepsuciu reguły | #1, #3, #6    | testy bazy + krok HTTP | not started | —                                                    |
| 3   | Wklejana lista i obce żądania   | Udowodnić, że żaden wiersz nie znika, a żądanie z obcej strony niczego nie usuwa                       | #5, #7        | unit + krok HTTP       | not started | —                                                    |
| 4   | Bramki produkcji                | Zablokować scalanie na czerwono i wykryć awarię produkcji przed uczniem                                | #4            | bramki                 | not started | —                                                    |

Kolejność: etap 1 jest pierwszy, choć największa obawa to #1, bo postęp miał już testy bazy, a przeglądarka nie miała żadnego. Etap 2 domyka obawę autora w miejscu, którego dziś nic nie sprawdza. Etap 4 utrwala poziom na końcu.

## 4. Stack

Baza testów: **sparse**. Reguły w bazie są dobrze objęte (6 plików, 154 testy), a droga po HTTP ma 89 kroków. Główną drogę ucznia sprawdza też przeglądarka (etap 1). Brakuje testów jednostkowych.

| Layer              | Tool                                | Version     | Notes                                                                          |
| ------------------ | ----------------------------------- | ----------- | ------------------------------------------------------------------------------ |
| baza               | pgTAP przez Supabase CLI            | CLI 2.122.0 | reguły powtórek, postęp, izolacja, uprawnienia; każdy plik wycofuje swoje dane |
| integracja po HTTP | `scripts/smoke.mjs`, bez zależności | —           | build produkcyjny i lokalny Supabase, dwa konta; nie uruchamia skryptów strony |
| unit               | none yet — see Phase 3              | —           | narzędzie wybierze plan etapu 3                                                |
| e2e                | Playwright (`@playwright/test`)     | 1.66.1      | 3 testy w `tests/e2e/`, Chromium i Firefox; szczegóły w `test-stack.md`        |
| mockowanie API     | brak, celowo                        | —           | prawdziwy lokalny Supabase zamiast atrap                                       |
| dostępność         | brak                                | —           | e2e szuka elementów po rolach i nazwach, co pośrednio sprawdza podpisy pól     |

**Stack grounding tools (current session):**

- Docs: brak MCP z dokumentacją Astro, Supabase lub Playwright — wersje wzięte z zainstalowanych pakietów; checked: 2026-12-23
- Search: wyszukiwarka dostępna, nieużyta; Exa.ai not available in current session; checked: 2026-12-23
- Runtime/browser: przeglądarka w aplikacji Claude dostępna, nieużyta; Playwright MCP not available in current session; checked: 2026-12-23
- Provider/platform: brak MCP Supabase i Cloudflare; przez `gh` sprawdzono, że `main` nie ma ochrony gałęzi; checked: 2026-12-23

## 5. Quality Gates

| Gate                              | Where                    | Required?                                                     | Catches                                         |
| --------------------------------- | ------------------------ | ------------------------------------------------------------- | ----------------------------------------------- |
| lint + `astro check` + build      | lokalnie + CI (`ci`)     | required                                                      | błędy składni i typów                           |
| testy bazy (pgTAP)                | lokalnie + CI (`smoke`)  | required                                                      | złe reguły, przeciek między uczniami            |
| test dymny po HTTP                | lokalnie + CI (`smoke`)  | required                                                      | zepsuta droga ucznia po stronie serwera         |
| e2e głównej drogi                 | lokalnie + CI (`e2e`)    | required                                                      | awarie widoczne tylko w przeglądarce            |
| testy jednostkowe                 | lokalnie + CI (`ci`)     | required after §3 Phase 3                                     | złe rozpoznanie wiersza listy                   |
| ochrona gałęzi `main`             | GitHub                   | required after §3 Phase 4                                     | scalenie przy czerwonym teście                  |
| test dymny na produkcji           | po każdym wdrożeniu kodu | required, ręcznie; po teście usuń konta `smoke-…@example.com` | brak sekretów, stara wersja, niezgodna migracja |
| cykliczna sonda, tylko do odczytu | poza PR                  | required after §3 Phase 4                                     | uśpiona baza, awaria między wdrożeniami         |

Bramki CI są dziś doradcze: `main` nie jest chroniony, a Cloudflare wdraża go bez czekania na wynik.

## 6. Cookbook Patterns

### 6.1 Reguła lub uprawnienie w bazie

- **Lokalizacja**: `supabase/tests/<obszar>.test.sql`; plik zaczyna transakcję i na końcu ją wycofuje.
- **Wzorzec**: `supabase/tests/review_session.test.sql` (terminy i tolerancja zapisu), `supabase/tests/set_management.test.sql` (izolacja dwóch uczniów).
- **Uruchomienie**: `npx supabase test db`.
- `update` i `delete` z warunkiem podlegają też polityce odczytu. Dodaj wariant bez filtra, inaczej test przejdzie mimo zepsutej polityki.
- Wzorzec celowego zepsucia reguły: TBD — see §3 Phase 2.

### 6.2 Krok drogi ucznia po HTTP

- **Lokalizacja**: lista kroków w `scripts/smoke.mjs` (nazwa, żądanie, oczekiwanie).
- **Uruchomienie**: `npm run build`, `npm run preview`, `npm run smoke`. Nie na `npm run dev`.
- Po próbie obcego ucznia sprawdź też, że dane właściciela są bez zmian.
- Wzorzec „następny dzień”: TBD — see §3 Phase 2. Wzorzec „żądanie z obcej strony”: TBD — see §3 Phase 3.

### 6.3 Test w przeglądarce

- **Lokalizacja**: `tests/e2e/<scenariusz>.spec.ts`, jeden test na plik; wspólne kroki w `tests/e2e/helpers.ts`.
- **Wzorzec**: `tests/e2e/seed.spec.ts` (własny zestaw, elementy po rolach i podpisach, sprawdzone sprzątanie), `tests/e2e/learner-path.spec.ts` (własne konto).
- **Uruchomienie**: `npm run test:e2e`; jeden plik: `npx playwright test tests/e2e/<nazwa>.spec.ts`. Port 4321 musi być wolny, inaczej test sprawdzi stary build.
- Każdy test zakłada własny zestaw. Własne konto zakłada tylko wtedy, gdy sprawdza rejestrację lub logowanie.
- Zanim uznasz test za gotowy, zepsuj na chwilę chronione zachowanie i sprawdź, że pada na właściwej asercji.

### 6.4 Test jednostkowy czystej reguły

- TBD — see §3 Phase 3 (żaden wklejony wiersz nie znika).

### 6.5 Nowa ścieżka zmieniająca dane

- Test bazy dla uprawnień (6.1) i kroki po HTTP (6.2): niezalogowany, obcy uczeń, złe dane, powtórzone wysłanie.
- **Wzorzec**: kroki zmiany nazwy i usunięcia zestawu w `scripts/smoke.mjs`.

### 6.6 Notatki z etapów

(Każdy etap dopisuje tu 2–3 zdania o tym, czego nauczył.)

- **Etap 1 (2026-12-23):** testy wykryły wszystkie cztery celowe zepsucia aplikacji: pola formularza gubiące tekst, lista znikająca w podglądzie, ukryty werdykt po podwójnym kliknięciu, postęp znikający po powrocie. Ukryty werdykt wykrył tylko Firefox, więc obie przeglądarki są potrzebne. Powrót **następnego dnia** nadal sprawdzają tylko testy bazy; domyka to etap 2.

## 7. What We Deliberately Don't Test

- **Wygląd stron** — bez zrzutów ekranu i porównywania obrazu. Wróć, gdy aplikacja dostanie własną szatę graficzną. (Źródło: wywiad Q5.)
- **Obciążenie** — bez osobnych testów. Limit czasu procesora widać w logach Workera, a próg 1 s dla werdyktu sprawdza etap 4. Wróć, gdy uczniów będzie wielokrotnie więcej niż 100. (Źródło: koszt × sygnał; autor tego nie wykluczył.)
- **Przyczyny awarii Supabase i Cloudflare** — test ich nie naprawi; wykrywa je sonda z etapu 4. (Źródło: koszt × sygnał.)
- **Funkcje spoza pierwszej wersji** — odzyskiwanie hasła, widok nauczyciela i pozostałe pozycje PRD §Non-Goals.

## 8. Freshness Ledger

- Strategy (§1–§5) last reviewed: 2026-12-23
- Stack versions last verified: 2026-12-23
- AI-native tool references last verified: 2026-12-23 (brak takich narzędzi w planie)

Refresh (`/10x-test-plan --refresh`), gdy:

- pojawi się nowe ryzyko z pierwszej trójki,
- data `checked:` narzędzia jest starsza niż trzy miesiące,
- zmieni się stos (nowa główna wersja frameworka, nowe narzędzie testowe),
- §7 przestanie odpowiadać temu, co uważa autor.
