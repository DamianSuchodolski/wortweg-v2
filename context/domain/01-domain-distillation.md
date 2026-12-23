---
title: "Destylacja domeny: Wortweg"
created: 2026-12-23
type: domain-distillation
---

# Destylacja domeny: Wortweg

Mapa pojęć i reguł, bez projektu zmian. Stan kodu: `ab98907`. Skróty: `PRD` to `context/foundation/prd.md`, migracje leżą w `supabase/migrations/`.

## Najważniejsze wnioski

1. Sens produktu to dwie rzeczy: terminy powtórek i porównanie „start” z „teraz”. Obie są policzone w bazie.
2. Kod używa słów z PRD. Najłatwiej pomylić słowo „powtórka”, które ma trzy znaczenia.
3. Najsłabiej pilnowana reguła rdzenia: uczeń ćwiczy tylko to, co jest na dziś. Pilnuje jej pytanie, a zapis odpowiedzi już nie.

## 1. Wspólny język

Pełna lista jest w `glossary.md`. Tu są pojęcia rdzenia ze źródłem i miejscem w kodzie.

| Pojęcie           | Źródło                                                     | W kodzie                                                                                     |
| ----------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Zestaw            | „Uczeń can utworzyć zestaw słówek” (PRD:81)                | `20261222163440_create_word_sets.sql:4`                                                      |
| Słówko            | „niemieckie ; polskie” (PRD:90)                            | `20261222195502_create_words.sql:4`                                                          |
| Termin powtórki   | „wyznaczyć termin kolejnej powtórki” (PRD:107)             | `20261222212929_create_review_progress.sql:13` (`due_on`)                                    |
| Dzienna pula      | „10 nowych słówek dziennie” (PRD:153)                      | `20261223095519_limit_daily_new_words.sql:40`                                                |
| Opanowanie        | „odłożona o co najmniej 7 dni albo…” (PRD:122)             | `20261223074846_create_set_progress.sql:21`                                                  |
| Start             | „odsetek słówek z poprawną pierwszą odpowiedzią” (PRD:124) | `20261223074846_create_set_progress.sql:20`                                                  |
| Jakość odpowiedzi | tylko w planie S-03; PRD zna werdykt „poprawna / błędna”   | `20261222215720_harden_answer_word.sql:69-78`                                                |
| Nauczyciel        | „dopiero w drugiej wersji” (PRD:34)                        | BRAK w kodzie, zgodnie z PRD (szukano `teacher`, `role`, `nauczyciel` w `src/` i migracjach) |

### Słowa o kilku znaczeniach

| Słowo    | Znaczenia                                                                                                    | Granica                         |
| -------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Powtórka | słówko na dziś (`due_count`); seria poprawnych (`repetitions`); ponowne wysłanie formularza (`answer_count`) | nauka, algorytm SM-2, formularz |
| Nowe     | słówka bez odpowiedzi; reszta dzisiejszej puli (`new_count`)                                                 | lista słówek i dzień nauki      |
| Postęp   | stan jednego słówka (`word_progress`); wynik całego zestawu (`set_progress`)                                 | nauka i raport dla ucznia       |

## 2. Subdomeny

| Obszar                                 | Rodzaj     | Dlaczego                                                                      |
| -------------------------------------- | ---------- | ----------------------------------------------------------------------------- |
| Postęp „start” i „teraz”               | Core       | „nie pokazują porównania »start« i »teraz«” (PRD:24); główny miernik (PRD:41) |
| Plan nauki: termin, pula, wybór słówka | Core       | rozwiązuje problem „nie wie, co powtarzać” (PRD:22)                           |
| Ocena odpowiedzi                       | Core       | „Poprawna odpowiedź nie jest uznana za błąd” (PRD:50)                         |
| Zestawy i wklejanie listy              | Supporting | potrzebne, by uczyć się na własnym materiale; pilnuje ich PRD:52              |
| Wzór SM-2                              | Generic    | „gotowa metoda SM-2”, własny algorytm poza zakresem (PRD:146)                 |
| Konta i logowanie                      | Generic    | zwykły e-mail i hasło (PRD:132), robi to Supabase                             |

## 3. Kandydaci na agregaty i ich reguły

| Id    | Agregat             | Reguła, która musi być prawdziwa                                     | Źródło          | Status                                                                                                                         |
| ----- | ------------------- | -------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| INV-1 | Nauka słówka        | Stan zmienia się tylko przez ocenioną odpowiedź                      | PRD:107         | **egzekwowana**: uczeń ma tylko odczyt (`20261222212929_create_review_progress.sql:40-43`)                                     |
| INV-2 | Nauka słówka        | Jedna wysłana odpowiedź liczy się raz                                | plan S-03       | **egzekwowana**: `20261222215720_harden_answer_word.sql:59-67`                                                                 |
| INV-3 | Dzień nauki zestawu | Uczeń odpowiada na słówka z terminem na dziś i na najwyżej 10 nowych | PRD:64, PRD:153 | **zadeklarowana**: pilnuje jej tylko pytanie (`20261223095519_limit_daily_new_words.sql:44-51`)                                |
| INV-4 | Zestaw              | Zestaw nie ma dwóch takich samych par                                | plan S-02       | **egzekwowana**: indeks `20261222195502_create_words.sql:25`                                                                   |
| INV-5 | Zestaw              | Dane widzi tylko właściciel                                          | PRD:49          | **egzekwowana**: polityki w bazie, `supabase/tests/rls.test.sql`                                                               |
| INV-6 | Polityka postępu    | „Teraz” nie spada poniżej „startu” bez błędu ucznia                  | PRD:124         | **egzekwowana** wzorem w `20261223074846_create_set_progress.sql:21`                                                           |
| INV-7 | Polityka wklejania  | Żaden wiersz nie znika po cichu                                      | PRD:52          | **egzekwowana** w `src/lib/services/word-list.ts` i na stronie zestawu; brak testu na wierszach granicznych poza testem dymnym |

## 4. Rozjazdy modelu i kodu

| Id   | Model mówi                                                       | Kod robi                                                                                     | Co poprawić                                                                                         |
| ---- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| D-01 | Sesja to powtórki na dziś i dzienna pula (PRD:64)                | `answer_word` przyjmuje też słówko przed terminem i ponad pulę                               | **decyzja właściciela**: plan S-05 wyłączył pulę, o terminie nie ma zapisu                          |
| D-02 | Przy powtórzonym wysłaniu werdykt jest pusty (`src/types.ts:45`) | baza oddaje zapisany werdykt (`20261222215720_harden_answer_word.sql:59-67`)                 | **kod**: nieaktualny komentarz                                                                      |
| D-03 | Poprawna odpowiedź nie jest błędem (PRD:50)                      | zestaw może mieć dwa słówka z tym samym polskim znaczeniem, a pytanie pokazuje tylko polskie | **decyzja właściciela**: synonimy wyłączono w planie S-03, ale uczeń nie wie, o które słówko chodzi |
| D-04 | Werdykt w czasie krótszym niż 1 s (PRD:117)                      | nikt tego nie mierzy                                                                         | **decyzja właściciela**: zmierzyć czy zrezygnować                                                   |

## 5. Ranking

| Miejsce | Kandydat                    | Wartość i ryzyko                             | Gotowe, gdy…                                                                                |
| ------- | --------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1       | Dzień nauki zestawu (INV-3) | rdzeń, a zapis odpowiedzi go nie pilnuje     | test bazy wysyła odpowiedź przed terminem, dostaje nazwany błąd, a dziennik się nie zmienia |
| 2       | Nauka słówka: ocena i SM-2  | rdzeń dobrze pilnowany, ale trudny do zmiany | terminy sprawdza test bez zakładania ucznia i słówka (plan `refactor-opportunities`)        |
| 3       | Dwa słówka, jedno znaczenie | dotyczy wiarygodności oceny                  | pytanie odróżnia takie słówka albo decyzja jest zapisana w PRD                              |

## 6. Pytania do właściciela produktu

1. Czy uczeń ma móc ćwiczyć przed terminem, na przykład przed sprawdzianem? Jeśli tak, INV-3 trzeba zmienić, a nie wymuszać.
2. Czy przy dwóch słówkach z tym samym polskim znaczeniem pokazać podpowiedź, na przykład pierwszą literę?
3. Czy czas werdyktu mierzyć na produkcji?

## 7. Ograniczenia

Destylację zrobił jeden agent, który znał już dokumenty projektu. Zgodność słów w kodzie i w PRD jest więc słabszym dowodem niż przy niezależnym czytaniu. Pliki dowodowe skilla `/10x-domain-distillation` nie powstały: ten dokument wykonuje prompt lekcji, nie skill.
