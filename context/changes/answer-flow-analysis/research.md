---
date: 2026-12-23
researcher: Claude Opus 5.6
git_commit: ab98907
branch: docs/architect
repository: wortweg-v2
topic: "Zapis odpowiedzi w sesji powtórek"
tags: [research, sesja, answer_word, sm-2, verified]
status: complete
last_updated: 2026-12-23
last_updated_by: Claude Opus 5.6
---

# Analiza: zapis odpowiedzi w sesji powtórek

**Pytanie:** jak odpowiedź ucznia przechodzi od formularza do bazy i z powrotem, co ją chroni i co trzeba zmieniać razem? Punkt wyjścia: strefa R1 z `context/map/repo-map.md`.

**Oznaczenia:** _dowód_ to kod albo wynik polecenia, _wniosek_ to interpretacja, _nieznane_ to luka.

## Najważniejsze ustalenia

1. O ocenie, terminie i zapisie decyduje jedna funkcja w bazie, `answer_word`. Kod TypeScript tylko waliduje formularz i pokazuje wynik.
2. Uczeń nie może zapisać postępu inaczej: ma do tabel postępu tylko prawo odczytu.
3. Zasady „co wolno dziś ćwiczyć” (termin i dzienna pula) pilnuje **tylko pytanie** `session_next`. Zapis `answer_word` ich nie sprawdza.
4. Każda zmiana reguły w `answer_word` wymaga przepisania całej funkcji w nowej migracji.

## Przegląd funkcjonalności

```mermaid
sequenceDiagram
  actor U as Uczeń
  participant M as middleware.ts
  participant S as session.astro
  participant R as review-session.ts
  participant DB as Baza
  U->>M: GET /sets/ID/session
  M->>S: uczeń zalogowany
  S->>DB: getWordSet (reguły dostępu)
  S->>R: getSessionNext
  R->>DB: session_next
  DB-->>S: polskie znaczenie, answer_count, liczniki
  S-->>U: pytanie, bez niemieckiej formy
  U->>S: POST word_id, answer, answer_count
  S->>S: walidacja zod
  S->>R: answerWord
  R->>DB: answer_word
  Note over DB: blokada słówka, ocena, SM-2,<br/>word_progress i word_answers
  DB-->>S: werdykt, poprawna forma, termin
  S-->>U: „Poprawnie” albo „Błąd” i „Dalej”
```

| #   | Krok                                                                   | Gdzie                                                                                                      |
| --- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | Sprawdzenie logowania; bez niego przekierowanie                        | `src/middleware.ts:22-25`                                                                                  |
| 2   | Odczyt zestawu; cudzy wygląda jak nieistniejący (404)                  | `src/pages/sets/[id]/session.astro:52-57`, `src/lib/services/words.ts:16`                                  |
| 3   | Wybór słówka: najpierw zaległe, potem nowe z puli 10                   | `src/lib/services/review-session.ts:19`, `supabase/migrations/20261223095519_limit_daily_new_words.sql:10` |
| 4   | Formularz z ukrytymi polami `word_id` i `answer_count`                 | `src/pages/sets/[id]/session.astro:227-231`                                                                |
| 5   | Walidacja: identyfikator, tekst 1–200 znaków, licznik                  | `src/pages/sets/[id]/session.astro:21-32`                                                                  |
| 6   | Wywołanie bazy                                                         | `src/lib/services/review-session.ts:36-43`                                                                 |
| 7   | Sprawdzenie ucznia i zestawu, blokada wiersza słówka                   | `supabase/migrations/20261222215720_harden_answer_word.sql:33-47`                                          |
| 8   | Rozpoznanie powtórzonego wysłania po liczniku; zwraca zapisany werdykt | tamże, `:59-67`                                                                                            |
| 9   | Ocena: 5 dokładnie, 4 dzięki ae/oe/ue/ss, 2 błąd                       | tamże, `:69-78`                                                                                            |
| 10  | Termin według SM-2, odstęp najwyżej 36 500 dni                         | tamże, `:80-99`                                                                                            |
| 11  | Zapis stanu i dopisanie odpowiedzi do dziennika, w jednej transakcji   | tamże, `:101-119`                                                                                          |
| 12  | Werdykt na stronie, „Dalej” prowadzi do kroku 3                        | `src/pages/sets/[id]/session.astro:191`, `:285-287`                                                        |

Zapisane dane czytają jeszcze dwa miejsca: `session_next` (co jest na dziś) i `set_progress` („start” i „teraz”). Postęp pokazują trzy strony: zestaw, koniec sesji i strona usuwania.

### Gdy coś pójdzie nie tak

| Sytuacja                                  | Zachowanie                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| Pusta albo za długa odpowiedź             | komunikat i to samo pytanie                                            |
| Podwójne kliknięcie, odświeżenie werdyktu | nic się nie zapisuje drugi raz, werdykt zostaje                        |
| Cudze słówko                              | 404, kod `P0002` nie trafia do logów                                   |
| Błąd bazy przy zapisie                    | komunikat „spróbuj ponownie”, przyczyna w logach Workera               |
| Dwie odpowiedzi naraz                     | blokada wiersza ustawia je w kolejce, druga liczy się jako powtórzenie |

### Co jest sprawdzane

| Fragment                                              | Testy bazy | Test dymny | Przeglądarka                          |
| ----------------------------------------------------- | ---------- | ---------- | ------------------------------------- |
| Ocena (wielkość liter, spacje, ß i umlauty)           | tak        | częściowo  | częściowo                             |
| Terminy 1, 6, 17 dni, reset po błędzie, limit odstępu | tak        | nie        | nie                                   |
| Powtórzone wysłanie                                   | tak        | tak        | tak (skutek widać tylko w Firefoksie) |
| Kolejność słówek i pula                               | tak        | tak        | nie                                   |
| Cudze słówko i brak logowania                         | tak        | tak        | nie                                   |
| Dwie odpowiedzi w tej samej chwili                    | **nie**    | **nie**    | pośrednio                             |
| Powrót następnego dnia przez stronę                   | **nie**    | **nie**    | **nie**                               |
| Odpowiedź przed terminem albo ponad pulę              | **nie**    | **nie**    | **nie**                               |
| Błąd bazy w trakcie zapisu                            | **nie**    | **nie**    | **nie**                               |

## Zasięg zmiany

- **Kod aplikacji (dowód, graf i ast-grep):** `answerWord` i `getSessionNext` mają po jednym miejscu wywołania, oba w `session.astro`. Podpis funkcji w bazie dotyka więc jednego serwisu i jednej strony.
- **Baza (dowód, przegląd ręczny):** kolumny `word_progress` czytają `session_next` i `set_progress`. Zmiana znaczenia `interval_days`, `wrong_count` albo `first_answer_correct` zmienia postęp ucznia.
- **Testy:** `answer_word` wołają wszystkie sześć plików w `supabase/tests/`, łącznie w 27 wierszach.
- **Warstwa generowana:** `src/lib/database.types.ts`, tylko przy zmianie podpisu.
- **Historia:** przepływ zmieniało osiem commitów. W sześciu był `session.astro`, w czterech także `src/pages/sets/[id].astro`. Ta druga para zmienia się przez wspólny wygląd i linki, nie przez zapis odpowiedzi (wniosek).

## Dług techniczny

### D1. `answer_word` łączy cztery zadania

_Dowód:_ sprawdzenie dostępu, ocena, SM-2 i zapis są w jednej funkcji (118 wierszy, `20261222215720_harden_answer_word.sql`). Poprawka z przeglądu S-03 zmieniła około 10 wierszy, a powtórzyła całą resztę. Formy tekstu do porównania są już osobnymi funkcjami (`answer_base_form`, `answer_tolerant_form`).

_Wniosek:_ zmiana jednej reguły grozi przypadkową zmianą innej, a wyliczania terminu nie da się sprawdzić bez zakładania ucznia, zestawu i słówka.

### D2. Zapis nie sprawdza, czy słówko jest na dziś

_Dowód (próba na lokalnej bazie, wycofana):_ to samo słówko przyjęło cztery odpowiedzi jednego dnia. Po błędzie i trzech poprawnych odstęp doszedł do 15 dni, więc `set_progress` policzył je jako opanowane. Po wykorzystaniu puli funkcja przyjęła też jedenaste nowe słówko.

_Wniosek:_ zwykłe klikanie do tego nie prowadzi, bo strona pokazuje tylko słówka na dziś, a stary formularz zatrzymuje licznik. Trzeba wysłać własne żądanie, a uczeń zmienia wtedy tylko swój postęp. To luka w regule, nie w bezpieczeństwie danych. Dla puli to świadoma decyzja z planu S-05, dla terminu decyzji nie znaleziono.

### D3. Te same wartości zapisane w dwóch językach

_Dowód:_ limit 200 znaków jest w `session.astro:17`, w funkcji i w warunku tabeli. Doba w Polsce liczona jest osobno w `answer_word`, `session_next` i `session.astro:127`. Pula 10 jest tylko w SQL.

_Wniosek:_ o zapisie i tak decyduje baza. Rozjazd dałby mylący komunikat albo złe „(jutro)”, a nie utratę postępu.

### D4. Strona sesji robi wszystko naraz

_Dowód:_ `session.astro` ma 294 wiersze: walidację, wywołania, wybór stanu i kilka różnych widoków. Logiki strony nie da się uruchomić bez całej aplikacji.

### D5. Zbędna kolumna `word_progress.set_id`

_Dowód:_ czyta ją tylko klucz obcy i indeks `word_progress_set_id_due_on_idx`. `session_next` i `set_progress` wybierają słówka po `words.set_id`. Słówka nie można przenieść do innego zestawu, więc wartości się nie rozjadą.

_Nieznane:_ czy baza korzysta z tego indeksu; planów zapytań nie mierzono.

### Luki w testach

Powrót następnego dnia przez stronę, dwie odpowiedzi w tej samej chwili, odpowiedź przed terminem i błąd bazy podczas zapisu. Pierwszą domyka etap 2 planu testów.

## Weryfikacja twierdzeń (ast-grep)

ast-grep nie czyta plików `.astro` ani SQL. Górne bloki stron zostały więc wyjęte do plików tymczasowych z zachowaniem numerów wierszy, a SQL sprawdzony zwykłym `grep`.

| Twierdzenie                                        | Werdykt           | Dowód                                                                                            | Metoda                                                |
| -------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Baza jest wołana przez `.rpc()` w trzech miejscach | potwierdzone      | `review-session.ts:19`, `:36`, `set-progress.ts:16`                                              | `$C.rpc($$$A)`                                        |
| `answerWord` ma jedno miejsce wywołania            | potwierdzone      | `session.astro:80`                                                                               | `answerWord($$$A)`                                    |
| `getSessionNext` ma jedno miejsce wywołania        | potwierdzone      | `session.astro:99`                                                                               | `getSessionNext($$$A)`                                |
| Kod nie sięga wprost do tabel postępu              | potwierdzone: 0   | brak wystąpień także w `grep`, poza generowanymi typami                                          | `$C.from("word_progress")`, `$C.from("word_answers")` |
| Postęp czytają dwie strony                         | **obalone: trzy** | `[id].astro:165`, `delete.astro:28`, `session.astro:107`                                         | `getSetProgress($$$A)`                                |
| `getWordSet` woła cztery strony                    | potwierdzone      | `[id].astro:78`, `delete.astro:28`, `[wordId].astro:50`, `session.astro:52`                      | `getWordSet($$$A)`                                    |
| Trzy strony same czytają wysłany formularz         | potwierdzone      | `[id].astro:90`, `[wordId].astro:58`, `session.astro:64`                                         | `Astro.request.formData()`                            |
| Postęp zapisuje tylko `answer_word`                | potwierdzone      | jedyne `insert` w `20261222215720_harden_answer_word.sql:101`, `:118` (i w jej pierwszej wersji) | `grep` w migracjach                                   |

## Białe plamy

- Zachowanie na produkcji: sprawdzano tylko lokalną bazę z tymi samymi migracjami.
- Szybkość `session_next` przy dużych zestawach: nie mierzono.

## Źródła

`context/map/repo-map.md`, `context/archive/2026-12-22-first-review-session/`, `context/archive/2026-12-23-daily-new-word-pool/`, `context/foundation/test-plan.md`. Badanie zrobił jeden agent, bez trzech podagentów z promptu lekcji, bo przepływ mieści się w kilku plikach.
