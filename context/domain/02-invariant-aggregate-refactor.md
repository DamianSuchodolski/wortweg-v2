---
title: "Niezmiennik: uczeń ćwiczy tylko to, co jest na dziś"
created: 2026-12-23
type: refactor-plan
---

# Niezmiennik: uczeń ćwiczy tylko to, co jest na dziś

Projekt, nie wdrożenie. Lista wszystkich reguł jest w `01-domain-distillation.md` (INV-1 do INV-7).

## 1. Wybór

| Reguła                              | Jak ważna         | Gdzie żyje                             | Pilnowana?             |
| ----------------------------------- | ----------------- | -------------------------------------- | ---------------------- |
| INV-1 Stan zmienia tylko odpowiedź  | rdzeń             | uprawnienia i jedna funkcja            | tak                    |
| INV-2 Jedna odpowiedź liczy się raz | rdzeń             | `answer_word`                          | tak                    |
| **INV-3 Tylko słówka na dziś**      | rdzeń             | `session_next`, tekst na stronie sesji | **tylko przy pytaniu** |
| INV-4 Bez powtórzonych par          | wspierająca       | indeks w bazie, podgląd listy          | tak                    |
| INV-5 Dane tylko dla właściciela    | warunek konieczny | polityki w bazie                       | tak                    |
| INV-6 „Teraz” nie spada bez błędu   | rdzeń             | `set_progress`                         | tak                    |
| INV-7 Żaden wiersz nie znika        | wspierająca       | parser i strona zestawu                | tak                    |

**Wybrana: INV-3.** Należy do rdzenia i jako jedyna z tej listy da się złamać. Od niej zależy główny miernik: „opanowane” znaczy, że uczeń pamiętał słówko po przerwie.

## 2. Diagnoza

| Miejsce                                          | Co robi dziś                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| `20261223095519_limit_daily_new_words.sql:17-51` | liczy dzień, termin i pulę, i wybiera słówko                       |
| `src/pages/sets/[id]/session.astro:99`           | pokazuje wynik, niczego nie sprawdza                               |
| `20261222215720_harden_answer_word.sql:33-67`    | sprawdza ucznia, słówko, długość i powtórzenie, ale **nie termin** |
| `20261223074846_create_set_progress.sql:21`      | ufa, że odstęp powstał z powtórek rozłożonych w czasie             |

**Skutek (próba na lokalnej bazie, wycofana):** cztery odpowiedzi jednego dnia dały odstęp 15 dni i słówko „opanowane”. Przeszło też jedenaste nowe słówko.

**Skala:** strona pokazuje jedno słówko i licznik odpowiedzi, więc zwykły uczeń tego nie zrobi. Potrzebne jest własne żądanie, a zmienia ono tylko postęp jego autora. Plan S-05 świadomie zostawił tak pulę. Ten projekt jest potrzebny dopiero wtedy, gdy wynik zacznie oglądać ktoś poza uczniem, na przykład nauczyciel.

## 3. Projekt strażnika

Agregat to **dzień nauki zestawu**: zestaw, data w Polsce, słówka z terminem i liczba nowych, które zostały. Zapis jest dziś jedną transakcją w bazie, więc strażnik też należy do bazy.

```sql
-- Jedyne miejsce, które wie, co jest na dziś. Używa go pytanie i zapis.
study_day(p_set_id uuid)
  returns table (day date, starts_at timestamptz, new_left integer)

answer_word(p_set_id, p_word_id, p_answer, p_answer_count)   -- podpis bez zmian
  1. uczeń zalogowany, słówko jego i z tego zestawu          -- jak dziś, blokada słówka
  2. odpowiedź już zapisana? -> oddaj zapisany werdykt        -- jak dziś, przed regułą dnia
  3. słówko nowe:   zablokuj wiersz zestawu;
                    new_left = 0      -> błąd 'daily pool used'  (WW002)
     słówko znane:  due_on > day      -> błąd 'word not due'     (WW001)
  4. ocena, termin, zapis                                    -- jak dziś
```

- **Kolejność:** powtórzone wysłanie musi być sprawdzone przed regułą dnia. Inaczej podwójne kliknięcie dostałoby błąd, bo po pierwszym zapisie termin jest już jutro.
- **Blokada zestawu:** bez niej dwa równoczesne żądania z różnymi nowymi słówkami mogłyby zużyć to samo ostatnie miejsce w puli.
- **Północ:** pytanie otwarte przed północą pozostaje ważne. Termin już minął, a pula się odnawia.
- **Repozytorium:** w TypeScript zostaje `answerWord` w `src/lib/services/review-session.ts`. Dostaje dwa nazwane wyniki obok `notFound`: `notDue` i `poolUsed`.
- **Strona:** pokazuje „To słówko nie jest na dziś” i link do kolejnego. Żaden z tych błędów nie zmienia stanu.

## 4. Przed i po

| Miejsce        | Dziś                                 | Po zmianie                   |
| -------------- | ------------------------------------ | ---------------------------- |
| `session_next` | sama liczy dzień i pulę              | bierze je ze `study_day`     |
| `answer_word`  | nie sprawdza terminu                 | odrzuca słówko nie na dziś   |
| Serwis         | zna jeden nazwany wynik (`notFound`) | zna trzy                     |
| Strona sesji   | błąd ogólny „spróbuj ponownie”       | osobny, zrozumiały komunikat |

## 5. Fazy i testy

1. **Test najpierw:** przypadki poniżej, czerwone na obecnej funkcji.
2. **`study_day`:** wydzielenie z `session_next`, istniejące testy puli bez zmian.
3. **Strażnik w `answer_word`:** testy, które odpowiadają na to samo słówko kilka razy dziennie, muszą przesuwać termin.
4. **Serwis i strona:** obsługa dwóch błędów. Ta wersja idzie na produkcję **przed** migracją z fazy 3, bo stara strona nie zna nowych błędów.

| Przypadek                                         | Wynik                          |
| ------------------------------------------------- | ------------------------------ |
| Zaległe słówko, słówko z terminem na dziś         | zapisane                       |
| Dziesiąte nowe słówko                             | zapisane                       |
| Jedenaste nowe słówko                             | `WW002`, dziennik bez zmian    |
| Słówko z terminem na jutro                        | `WW001`, dziennik bez zmian    |
| Ta sama odpowiedź wysłana drugi raz               | zapisany werdykt, bez błędu    |
| Dwa równoczesne żądania o ostatnie miejsce w puli | jedno zapisane, drugie `WW002` |
| Pytanie sprzed północy, odpowiedź po północy      | zapisane                       |

Najłatwiej zrobić to po planie `refactor-opportunities`, gdy `answer_word` jest krótsza.

**Nowe nazwy:** `study_day`, `WW001`, `WW002`, `notDue`, `poolUsed`.
