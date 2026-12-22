# Pierwszy zestaw słówek — Plan Brief

> Full plan: `context/changes/first-word-set/plan.md`

## What & Why

Zalogowany uczeń tworzy zestaw słówek i widzi go na liście swoich zestawów; cudzych zestawów nie widzi. To pierwszy wycinek roadmapy (S-01, FR-004) i warunek wszystkich następnych, bo każdy z nich zapisuje dane w zestawie. Przy okazji ustala wzorce, które powtórzą kolejne wycinki: tabela z regułami dostępu, endpoint z walidacją, droga migracji na produkcję.

## Starting Point

Aplikacja ma działające logowanie i wdrożenie, ale żadnych danych: nie ma migracji, tabel ani zapytań do bazy. Jedyny test zachowania to test dymny logowania na jednym koncie.

## Desired End State

Pod `/sets` uczeń wpisuje nazwę, zatwierdza i widzi nowy zestaw na górze swojej listy — po polsku, w obecnym wyglądzie aplikacji. Drugie konto tego zestawu nie widzi, a niezalogowany trafia na logowanie. Test dymny pilnuje tego w CI na dwóch kontach, a zmiana działa na produkcji.

## Key Decisions Made

| Decision              | Choice                                                | Why (1 sentence)                                                               |
| --------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| Miejsce listy         | Nowa chroniona strona `/sets`; `/dashboard` bez zmian | Adres pasuje do przyszłych stron zestawu, a test logowania zostaje nietknięty. |
| Reguły nazwy          | Wymagana, do 100 znaków, powtórki dozwolone           | Najmniej reguł i komunikatów błędów.                                           |
| Sprawdzanie izolacji  | Test dymny z drugim kontem                            | Działa w CI na lokalnej bazie bez nowych narzędzi.                             |
| Migracja na produkcję | Ręcznie przez autora, przed scaleniem                 | Każdą migrację produkcyjną zatwierdza człowiek; scalenie od razu wdraża kod.   |
| Język i wygląd        | Po polsku, w wyglądzie startera                       | Polski ekran bez osobnej pracy nad stylem.                                     |
| Widoczność danych     | Tylko reguły dostępu w bazie, bez filtra w kodzie     | Test z drugim kontem sprawdza wtedy same reguły.                               |
| Zakres reguł dostępu  | Odczyt i dodawanie; zmiana i usuwanie w S-07          | Bez reguły baza odmawia, więc nic nie jest otwarte na zapas.                   |
| Formularz             | Zwykły HTML w pliku `.astro`                          | Nie ma stanu, więc React nie jest potrzebny.                                   |

## Scope

**In scope:**

- Tabela `word_sets` z regułami dostępu i typami bazy w kodzie
- `POST /api/sets` z walidacją zod
- Strona `/sets`: formularz, lista, pusty stan, komunikaty błędów
- Ochrona `/sets` i link „Zestawy” w górnym pasku
- Test dymny z dwoma kontami; poprawka README
- Pierwsza migracja na produkcyjnej bazie

**Out of scope:**

- Zmiana nazwy i usuwanie zestawu (S-07)
- Strona zestawu i słówka (S-02)
- `/dashboard`, przekierowania po logowaniu, tłumaczenie stron logowania (S-06)
- Nowy wygląd, unikalność nazw, runner testów, migracje w CI

## Architecture / Approach

Od bazy w górę: migracja tworzy tabelę, w której właściciela wiersza ustawia baza, a reguły dostępu pokazują uczniowi tylko jego wiersze. Serwis w `src/lib/services/` zawiera dwa zapytania (lista, utworzenie), z których korzystają strona `/sets` i endpoint `POST /api/sets`. Endpoint waliduje formularz i przekierowuje z powrotem na stronę, z komunikatem w `?error=` przy niepowodzeniu. Migracja tylko dodaje tabelę, więc trafia na produkcję przed kodem.

## Phases at a Glance

| Phase                           | What it delivers                                                    | Key risk                                                                       |
| ------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1. Schemat i reguły dostępu     | Gałąź robocza, tabela z regułami na lokalnej bazie, typy w kliencie | Domyślne uprawnienia tabeli różne lokalnie i na produkcji — stąd jawne nadanie |
| 2. Tworzenie i lista zestawów   | Działająca strona `/sets` i endpoint                                | Endpoint poza ochroną middleware — sprawdza logowanie sam                      |
| 3. Test izolacji i dokumentacja | Test dymny z dwoma kontami, aktualne README                         | Test, który przechodzi także bez reguł — stąd ręczna próba z wyłączonym RLS    |
| 4. Wydanie                      | Zmiana na produkcji                                                 | Kod wdrożony przed migracją                                                    |

**Prerequisites:** działający lokalny Supabase (Docker), dostęp autora do produkcyjnego projektu Supabase (identyfikator projektu i hasło bazy).
**Estimated effort:** ok. 1–2 sesje pracy, 4 fazy; faza 4 wymaga obecności autora.

## Open Risks & Assumptions

- Zakładam, że polecenia `supabase link` i `supabase db push` działają w wersji CLI z projektu (2.122) tak, jak opisano; `--dry-run` przed właściwym poleceniem to weryfikuje.
- Nie potwierdziłem uruchomieniem, że `supabase start` w CI samo stosuje migracje; plan ma drogę wyjścia (krok `supabase migration up` w workflow).
- Plik typów generowany w PowerShell może mieć złe kodowanie — plan każe generować go w Git Bash.
- Test dymny uruchomiony na produkcji zostawia tam testowe konta i zestawy.
- Czas procesora żądania `/sets` na darmowym planie nie był mierzony.

## Success Criteria (Summary)

- Uczeń tworzy zestaw i widzi go na swojej liście, lokalnie i na produkcji.
- Drugie konto nie widzi tego zestawu — potwierdzone testem w CI i ręcznie na produkcji.
- Niezalogowany nie wejdzie na `/sets` ani nie utworzy zestawu.
