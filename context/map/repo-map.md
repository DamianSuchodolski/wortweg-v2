---
artifact: repo-map
generated: 2026-12-23
repo_root: .
history_window: cała historia..HEAD @ ab98907 (2026-12-22 12:57 – 2026-12-23 16:42)
evidence_sources: git + gh (DamianSuchodolski/wortweg-v2)
graph_coverage: "TypeScript i .astro: API kompilatora, wysoka pewność; SQL: brak grafu, przegląd ręczny"
evidence: context/map/evidence/
---

# Mapa projektu Wortweg

## TL;DR

Wortweg to mała aplikacja do nauki niemieckich słówek. Uczeń zakłada zestaw, wkleja listę, odpowiada w sesji powtórek i widzi postęp jako „start” i „teraz”. Działa na Astro 7 i Cloudflare Workers, a dane trzyma w Supabase.

Najważniejsze reguły (ocena odpowiedzi, termin powtórki, dzienna pula, postęp, dostęp do danych) są **w bazie**, w ośmiu migracjach. Kod TypeScript głównie waliduje formularze i wyświetla wynik. Między plikami nie ma cykli.

Najwięcej uwagi i poprawek zebrały cztery miejsca: zapis odpowiedzi w sesji, ekran zestawu z wklejaniem listy, izolacja danych uczniów i wdrażanie na produkcję. Pierwsze jest najważniejsze, bo tam powstaje postęp ucznia, a kontraktu z bazą nie widać w grafie importów.

```mermaid
graph TB
  n0["Postęp"]
  n1["Części wspólne"]
  n2["Konto"]
  n3["Zestawy"]
  n4["Ekran zestawu i wklejanie"]
  n5["Poprawianie słówka i words.ts"]
  n6["Sesja powtórek"]
  n0 --> n1
  n2 --> n1
  n3 --> n1
  n3 --> n2
  n3 --> n0
  n3 --> n5
  n4 --> n0
  n4 --> n2
  n4 --> n1
  n4 --> n5
  n5 --> n2
  n5 --> n1
  n5 --> n4
  n6 --> n0
  n6 --> n2
  n6 --> n1
  n6 --> n5
```

Strzałka oznacza import działający w aplikacji. Baza danych leży poza tym grafem.

## Teren

| Funkcja                   | Co robi                                            | Ważność                                | Zmiany  | Tarcia  | Uwaga   | Zasięg | Gdzie żyje                                                                                                        |
| ------------------------- | -------------------------------------------------- | -------------------------------------- | ------- | ------- | ------- | ------ | ----------------------------------------------------------------------------------------------------------------- |
| Sesja powtórek            | pyta, ocenia, ustala termin, pilnuje dziennej puli | wysoka: sedno produktu, zapis danych   | średnie | wysokie | wysoka  | średni | `src/pages/sets/[id]/session.astro`, `src/lib/services/review-session.ts`, funkcje `answer_word` i `session_next` |
| Ekran zestawu i wklejanie | pokazuje słówka, przyjmuje listę z podglądem       | wysoka: zapis danych, wejście do nauki | wysokie | wysokie | średnia | wysoki | `src/pages/sets/[id].astro`, `src/lib/services/word-list.ts`                                                      |
| Zestawy                   | tworzenie, lista, zmiana nazwy, usuwanie           | wysoka: usunięcie kasuje też postęp    | wysokie | niskie  | średnia | niski  | `src/pages/sets/index.astro`, `src/pages/api/sets/`, `src/lib/services/word-sets.ts`                              |
| Konto i logowanie         | rejestracja, logowanie, ochrona stron              | wysoka: dostęp                         | średnie | średnie | średnia | średni | `src/middleware.ts`, `src/pages/auth/`, `src/pages/api/auth/`                                                     |
| Poprawianie słówka        | zmiana i usunięcie jednego słówka                  | średnia: zapis danych                  | niskie  | średnie | średnia | średni | `src/pages/sets/[id]/words/[wordId].astro`, `src/lib/services/words.ts`                                           |
| Postęp                    | liczy „start” i „teraz”                            | średnia: tylko odczyt                  | niskie  | niskie  | średnia | średni | funkcja `set_progress`, `src/lib/services/set-progress.ts`, `src/components/SetProgress.astro`                    |

- **Dostarczanie** (ważność wysoka, bo może zatrzymać produkcję): `.github/workflows/ci.yml`, `scripts/smoke.mjs`, `wrangler.jsonc`.
- **Części wspólne:** `src/lib/supabase.ts` (używa go 12 plików), `src/layouts/Layout.astro`, `src/lib/utils.ts`, `src/types.ts`.
- **Dokumenty:** ponad połowa zmian (209 z 402). To plany i przeglądy, nie gorący kod.

**Trend:** repo ma dwa dni, więc trendu nie da się ocenić. Wszystkie funkcje powstały 22 i 23 grudnia 2026.

**Foldery a funkcje:** jedna funkcja leży zwykle w trzech miejscach, czyli w stronie, serwisie i migracji. Z kolei `src/lib/services/words.ts` obsługuje cztery strony, a `src/pages/sets/[id].astro` łączy wklejanie, listę, zmianę nazwy i postęp. Uzasadnienia każdej funkcji są razem w jej folderze w `context/archive/`.

**Pokrycie:** wszystkie pliki mają przypisaną funkcję. 40% zmian w kodzie to dostarczanie i części wspólne.

## Realne powiązania

| Powiązanie                                                                          | Skąd wiadomo                                | Koszt                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------ |
| `review-session.ts` ↔ funkcje `answer_word` i `session_next`                        | ręczny przegląd; **SQL nie ma grafu**       | wysoki: dwa języki, a zmiana funkcji to nowa migracja z całą jej treścią |
| Limity i klucz pary zapisane i w SQL, i w TypeScript (200 i 100 znaków, `pair_key`) | wyszukiwanie w kodzie                       | ręczny: zgodności nie pilnuje kompilator                                 |
| Doba w Polsce liczona osobno w `answer_word`, `session_next` i `session.astro`      | wyszukiwanie w kodzie                       | ręczny                                                                   |
| Ekran zestawu ↔ poprawianie słówka                                                  | graf i historia (5 wspólnych commitów, 71%) | średni: wspólny `words.ts` i reguły tekstu                               |
| `session_next` i `set_progress` ↔ tabele zapisywane przez `answer_word`             | ręczny przegląd migracji                    | wysoki: zmiana znaczenia kolumny zmienia sesję i postęp                  |
| Formularz ↔ endpoint w `src/pages/api/sets`                                         | adresy w HTML, nie import                   | średni: pilnuje test dymny                                               |
| `scripts/smoke.mjs` ↔ prawie każda funkcja                                          | historia                                    | mechaniczny: każda funkcja dopisuje krok                                 |
| Migracja ↔ `src/lib/database.types.ts`                                              | plik generowany                             | mechaniczny, tani                                                        |

Między funkcjami jest jeden cykl (ekran zestawu ↔ poprawianie słówka), ale nie ma go między plikami.

## Strefy ryzyka

### R1. Zapis odpowiedzi i terminu powtórki

**Dlaczego:** jedna funkcja w bazie ocenia odpowiedź, liczy termin i zapisuje postęp, więc błąd psuje naukę bez widocznego komunikatu.

- Gdzie: `supabase/migrations/20261223184337_extract_answer_rules.sql`, `supabase/migrations/20261223095519_limit_daily_new_words.sql`, `src/lib/services/review-session.ts`, `src/pages/sets/[id]/session.astro`.
- Sygnały: tarcia (`answer_word` poprawiona tego samego wieczoru: przepełniony termin i ukryty werdykt) oraz uwaga (ryzyko #1 w planie testów, dwa osobne plany).
- Co chroni dziś: testy bazy `supabase/tests/review_session.test.sql` i `supabase/tests/daily_new_words.test.sql`, test w przeglądarce. Powrotu następnego dnia nie sprawdza żaden test od strony ucznia.

### R2. Wklejona lista na ekranie zestawu

**Dlaczego:** jedna strona robi cztery rzeczy, a niezapisana lista żyje tylko w formularzu, więc inna akcja na stronie może ją skasować.

- Gdzie: `src/pages/sets/[id].astro` (450 wierszy), `src/lib/services/word-list.ts`, `src/lib/services/words.ts`.
- Sygnały: tarcia (lista ginęła dwa razy, przy zmianie nazwy i przy „Edytuj”) oraz zmiany (najczęściej zmieniany plik aplikacji, razem z pięcioma obszarami).
- Co chroni dziś: test dymny i `tests/e2e/seed.spec.ts`.

### R3. Izolacja danych uczniów

**Dlaczego:** cudzych danych pilnują tylko reguły w bazie, a kod celowo nie filtruje po uczniu.

- Gdzie: polityki i uprawnienia w `supabase/migrations/`, `src/lib/services/words.ts`, `src/lib/services/word-sets.ts`, `supabase/tests/rls.test.sql`.
- Sygnały: tarcia (pięć uwag w czterech przeglądach, że kontrola izolacji była za słaba) oraz uwaga (ryzyko #3 w planie testów). Wspólna przyczyna: każda funkcja dodaje nowe uprawnienia.
- Uwaga: `answer_word` działa z prawami właściciela tabel, więc omija polityki i sama sprawdza ucznia.

### R4. Wdrażanie na produkcję

**Dlaczego:** każdy push do `main` od razu wdraża produkcję, a nic nie blokuje scalenia przy czerwonych testach.

- Gdzie: `.github/workflows/ci.yml`, `scripts/smoke.mjs`, `wrangler.jsonc`, `supabase/migrations/` (migracje wykonuje się ręcznie przed scaleniem).
- Sygnały: tarcia (PR #18 scalony przy czerwonym `smoke`, brak ochrony `main`) oraz uwaga (ryzyko #4 w planie testów).

### Do obserwowania

- **Usuwanie zestawu:** nieodwracalne, kasuje słówka i postęp. Nie jest strefą, bo dotąd nie sprawiało kłopotów.
- **Formularze konta:** jedyne miejsce, gdzie formularz działa na skrypcie w przeglądarce. Raz ginął w nim wpisany tekst.

### Wygląda groźnie, ale nie jest

- `scripts/smoke.mjs` to najczęściej zmieniany plik, bo każda funkcja dopisuje swój krok.
- Sześć z dziewięciu commitów `fix` to zbiorcze poprawki po przeglądzie, czyli zwykły krok pracy.
- Konto ma 24% zmian w kodzie, głównie przez szkielet startera i jeden commit z polskimi ekranami.
- Jeden autor wszystkich commitów to skutek wielkości zespołu.

## Kogo zapytać

W projekcie jest jedna osoba, **DamianSuchodolski**. 66 z 78 commitów powstało ze współautorem AI, więc powodów decyzji najlepiej szukać w planach:

| Strefa | Co przeczytać                                                                                         |
| ------ | ----------------------------------------------------------------------------------------------------- |
| R1     | `context/archive/2026-12-22-first-review-session/`, `context/archive/2026-12-23-daily-new-word-pool/` |
| R2     | `context/archive/2026-12-22-paste-word-list/`, `context/archive/2026-12-23-rename-delete-set/`        |
| R3     | `context/archive/2026-12-22-first-word-set/`, `context/archive/2026-12-23-edit-delete-word/`          |
| R4     | `context/deployment/deploy-plan.md`, `context/foundation/infrastructure.md`                           |

## Pierwszy dzień

1. `AGENTS.md`: zasady i polecenia.
2. `src/middleware.ts`: droga żądania i ochrona `/sets`.
3. `supabase/migrations/20261222195502_create_words.sql`: słówka, klucz pary, wzór polityk.
4. `supabase/migrations/20261223184337_extract_answer_rules.sql`: ocena, termin powtórki i zapis odpowiedzi (wydzielone po powstaniu mapy).
5. `src/pages/sets/[id]/session.astro`: sesja od strony ucznia.
6. `src/lib/services/words.ts`: wzór rozmowy z bazą.
7. `src/pages/sets/[id].astro`: największa strona.
8. `tests/e2e/learner-path.spec.ts`: cała droga ucznia w jednym teście.

## Ograniczenia

- **Okno:** około 28 godzin i 78 commitów. Liczby pokazują, gdzie skupiała się praca, a nie długi trend.
- **Metoda:** dowody zebrał jeden agent skryptem, zamiast czterech podagentów, bo repo jest małe. Nie są to więc cztery niezależne spojrzenia.
- **Źródła:** git i `gh`. Uwagi z przeglądów pisał ten sam zestaw narzędzi AI, które pisały kod. Żaden PR nie ma recenzji drugiego człowieka.
- **Graf:** nie obejmuje SQL, więc zależności wewnątrz bazy to `unknown`, a nie „brak”. Ręcznie sprawdzone są tylko wymienione wyżej.
- **Czego mapa nie mówi:** nic o błędach i ruchu na produkcji ani o szybkości.
- **Warto sprawdzić głębiej:** pełną drogę odpowiedzi od formularza do tabel (R1) i to, co się stanie, gdy limity w SQL i TypeScript się rozjadą.
