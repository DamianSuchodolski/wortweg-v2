---
date: 2026-12-23
researcher: Claude Opus 5.6
git_commit: ab98907
branch: docs/architect
repository: wortweg-v2
topic: "Które problemy strukturalne warto naprawić"
tags: [research, refaktor, ranking, verified]
status: complete
last_updated: 2026-12-23
last_updated_by: Claude Opus 5.6
---

# Możliwe refaktory: przegląd i ranking

Źródła: `context/changes/answer-flow-analysis/research.md` (D1–D5) i `context/map/repo-map.md` (R1–R4). Kod się nie zmienił. Ranking to propozycja, wybór należy do autora.

## Lista problemów

| Problem                                                     | Skąd           | Klasa                                   |
| ----------------------------------------------------------- | -------------- | --------------------------------------- |
| K1. `answer_word` łączy dostęp, ocenę, SM-2 i zapis         | D1, R1         | KANDYDAT                                |
| K2. Zapis nie sprawdza terminu ani puli                     | D2, R1         | KANDYDAT, ale najpierw decyzja o regule |
| K3. Logika wklejania siedzi w stronie zestawu               | R2             | KANDYDAT                                |
| K4. Limity i doba zapisane w SQL i w TypeScript             | D3, mapa       | KANDYDAT                                |
| K5. `getWordSet` leży w `words.ts` zamiast w `word-sets.ts` | mapa           | KANDYDAT                                |
| K6. Zbędna kolumna `word_progress.set_id`                   | D5             | KANDYDAT                                |
| K7. Strona sesji robi wszystko naraz                        | D4             | KANDYDAT                                |
| Brak testu następnego dnia i dwóch równoczesnych odpowiedzi | luki w testach | nie: brakujące testy                    |
| Kontrola izolacji bywała za słaba                           | R3             | nie: testy, etap 2 planu testów         |
| `main` bez ochrony, wdrożenie bez czekania na CI            | R4             | nie: ustawienia, etap 4 planu testów    |

## Kandydaci

### K1. `answer_word` łączy cztery zadania

- **Obecny kształt (dowód):** jedna funkcja, 118 wierszy: dostęp i blokada (33–47), powtórzone wysłanie (59–67), ocena (69–78), SM-2 (80–99), zapis (101–119).
- **Skąd taki kształt:** miejsce reguł w bazie to **świadoma decyzja** (plan S-03: postępu nie da się dopisać przez API, zapis jest niepodzielny). Połączenie zadań w jednej funkcji to **przypadek**: żaden dokument go nie uzasadnia, a normalizacja tekstu od początku jest osobno.
- **Wykonalność:** wysoka. Podpis, uprawnienia i tabele zostają, więc działający kod aplikacji nie zauważy zmiany. Wycofanie to nowa migracja z poprzednią treścią funkcji. Wzór już jest: `answer_base_form` i `answer_tolerant_form` z odebranym prawem wywołania.

### K2. Zapis nie sprawdza terminu ani puli

- **Obecny kształt (dowód):** warunek „na dziś” i liczba 10 są tylko w `session_next` (`20261223095519_limit_daily_new_words.sql:35-51`).
- **Skąd taki kształt:** dla puli **świadome**: plan S-05 wyklucza pilnowanie jej w `answer_word`, bo obejść ją może tylko ręcznie przygotowane żądanie i dotyczy to nauki jednego ucznia. Dla terminu _nieznane_: przegląd S-03 (F1) wspomina o braku sprawdzania, ale naprawił tylko skutek, czyli przepełnienie odstępu.
- **Wykonalność:** średnia. Testy bazy odpowiadają na to samo słówko kilka razy jednego dnia, więc trzeba by przesuwać w nich termin.
- **Zatrzymanie:** to pytanie o regułę biznesową, a nie o układ kodu. Trafia do analizy domeny (M4L5).

### K3. Logika wklejania w stronie zestawu

- **Obecny kształt (dowód):** `src/pages/sets/[id].astro` ma 450 wierszy. Podział wierszy w podglądzie (108–133) i raport po zapisie (136–158) to zwykłe przetwarzanie danych wewnątrz strony. Samo rozpoznawanie wierszy jest już w `word-list.ts`.
- **Skąd taki kształt:** obsługa formularza w stronie to **świadoma decyzja** (plan S-02: przekierowanie zgubiłoby odrzucone wiersze). Rozmiar to **przypadek**: plik rósł przez dziewięć commitów, od wklejania po postęp i zmianę nazwy.
- **Wykonalność:** średnia. Dwie czyste funkcje można przenieść bez zmiany HTML. Projekt nie ma jednak testów jednostkowych, więc główny zysk pojawi się dopiero z nimi (etap 3 planu testów).

### K4. Limity i doba w dwóch językach

- **Obecny kształt (dowód):** 200 znaków odpowiedzi i 100 znaków nazwy oraz słówka są po obu stronach. Doba w Polsce liczy się w `answer_word`, `session_next` i `session.astro:127`.
- **Skąd taki kształt:** **świadome** w przypadku klucza pary (przegląd S-02, F8: podgląd jest orientacyjny, decyduje baza). Dla limitów _nieznane_.
- **Wykonalność:** wysoka, ale wspólnego źródła dla SQL i TypeScript nie ma bez generatora. Taniej dopisać test porównujący wartości. Dobę po stronie SQL można ująć w jednej funkcji przy okazji K1.

### K5. `getWordSet` w złym pliku

- **Obecny kształt (dowód):** funkcja czyta `word_sets`, a leży w `words.ts:16`. Wołają ją cztery strony.
- **Skąd taki kształt:** **świadomie odłożone** (przegląd S-02, F10: „brak zmian teraz”).
- **Wykonalność:** bardzo wysoka, zmiana importów w czterech plikach. Zysk to głównie porządek.

### K6. Zbędna kolumna `word_progress.set_id`

- **Obecny kształt (dowód):** żadne zapytanie po niej nie wybiera. Zgodności pilnuje brak prawa do przenoszenia słówek.
- **Skąd taki kształt:** **świadome** w planie S-03 (indeks zestawu i terminu), potem zapytania poszły inną drogą.
- **Wykonalność:** niska opłacalność. Usunięcie kolumny na produkcji jest nieodwracalne, a kolumna niczego nie psuje.

### K7. Strona sesji

- **Obecny kształt (dowód):** 294 wiersze, z tego 148 to logika i ustawienia.
- **Skąd taki kształt:** **świadome** zwykłe formularze bez skryptu. Podział widoków nigdzie nie jest omówiony (_nieznane_).
- **Wykonalność:** średnia, zysk mały: strona ma jedno zadanie, a reguły są w bazie.

## Refactor opportunities (ranked)

### 1. Wydzielić ocenę i SM-2 z `answer_word` (K1)

- **Dziś → cel:** jedna funkcja od wszystkiego → `answer_word` pilnuje dostępu i zapisu, a woła dwie małe funkcje: jedna ocenia odpowiedź, druga wylicza następny termin.
- **Dlaczego pierwsze miejsce:** to najważniejsza reguła aplikacji i największe ryzyko z mapy. Koszt jest mały, bo podpis funkcji się nie zmienia. Terminy będzie można sprawdzać samymi liczbami, bez zakładania ucznia i słówka.
- **Zasięg:** jedna nowa migracja i testy bazy. Kod aplikacji bez zmian; w generowanym `src/lib/database.types.ts` przybędą dwa wpisy (poprawione przy planowaniu: wcześniej „typy bez zmian”).
- **Ścieżka:** testy porównawcze → nowe funkcje → podmiana treści `answer_word` → pełne testy → produkcja.
- **Pierwszy krok:** zapisać w teście bazy obecne wyniki dla szerokiego zestawu odpowiedzi i stanów, żeby po zmianie porównać je jeden do jednego.
- **Ryzyko:** migracja trafia na bazę produkcyjną, a pomyłka zmieni terminy uczniów. Stąd test porównawczy przed zmianą.

### 2. Wyjąć logikę wklejania ze strony zestawu (K3)

- **Dziś → cel:** podział wierszy i raport w `[id].astro` → dwie czyste funkcje obok `parseWordList` w `word-list.ts`. Strona zostaje przy formularzu i wyświetlaniu.
- **Dlaczego drugie miejsce:** to najczęściej zmieniany plik aplikacji. Zysk zależy jednak od testów jednostkowych, których jeszcze nie ma.
- **Zasięg:** `[id].astro`, `word-list.ts`, test dymny i `tests/e2e/seed.spec.ts` bez zmian.
- **Ścieżka:** narzędzie do testów jednostkowych → testy funkcji → przeniesienie podglądu → przeniesienie raportu.
- **Pierwszy krok:** dodać narzędzie do testów jednostkowych.
- **Uwaga:** ten refaktor nie usuwa przyczyny ginięcia listy (lista żyje tylko w formularzu), tylko ułatwia zmiany.

### 3. Przenieść `getWordSet` do `word-sets.ts` (K5)

- **Dziś → cel:** odczyt zestawu w serwisie słówek → w serwisie zestawów.
- **Dlaczego trzecie miejsce:** najtańsza zmiana, ale też najmniejszy zysk. Warto ją zrobić przy innej pracy w tych plikach.
- **Zasięg:** dwa serwisy i cztery strony, tylko importy.
- **Pierwszy krok:** żaden, sprawdzą to typy i test dymny.

### Odrzucone

| Kandydat | Dlaczego                                                                               |
| -------- | -------------------------------------------------------------------------------------- |
| K2       | najpierw decyzja o regule biznesowej, wraca w analizie domeny; po K1 będzie łatwiejszy |
| K4       | taniej dopisać test zgodności niż budować wspólne źródło                               |
| K6       | nieodwracalna zmiana na produkcji bez zysku dla ucznia                                 |
| K7       | strona ma jedno zadanie, podział dałby więcej plików, a nie mniej ryzyka               |

## Weryfikacja twierdzeń (ast-grep)

Pliki `.astro` sprawdzone przez wyjęty górny blok, SQL przez `grep`, bo ast-grep ich nie czyta.

| Twierdzenie                                           | Werdykt                            | Dowód                                                                       | Metoda             |
| ----------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------- | ------------------ |
| `answer_word` ma jedno miejsce wywołania w kodzie     | potwierdzone                       | `src/lib/services/review-session.ts:36`                                     | `$C.rpc($$$A)`     |
| `answer_word` wołają wszystkie pliki testów bazy      | potwierdzone: 6 plików, 27 wierszy | `supabase/tests/`                                                           | `grep`             |
| `getWordSet` woła cztery strony                       | potwierdzone                       | `[id].astro:78`, `delete.astro:28`, `[wordId].astro:50`, `session.astro:52` | `getWordSet($$$A)` |
| Podgląd i zapis listy obsługuje jedna strona          | potwierdzone                       | `addWords` w `[id].astro:136`, `listPairKeys` w `[id].astro:109`            | `grep`             |
| Żadne zapytanie nie wybiera po `word_progress.set_id` | potwierdzone                       | w migracjach tylko definicja, indeks i zapis                                | `grep`             |
| `[id].astro` zmieniało dziewięć commitów              | potwierdzone                       | `git log` dla pliku                                                         | git                |

## Nieznane

- Czy ktoś poza stroną woła funkcje bazy wprost. Logi produkcji nie były sprawdzane.
- Ile czasu zajmie refaktor K1; planowanie to osobny krok.
