# Zmiana nazwy i usunięcie zestawu — Plan Brief

> Full plan: `context/changes/rename-delete-set/plan.md`

## What & Why

Uczeń ma móc poprawić nazwę zestawu i usunąć zestaw, którego już nie potrzebuje (roadmapa S-07; FR-005, FR-006). To pierwsza część brakującej edycji i usuwania w CRUD, wymaganej do certyfikatu 10xBuilder.

## Starting Point

Zestawy można tworzyć i czytać. Baza nie pozwala uczniowi ich zmieniać ani usuwać, ale klucze obce już kasują słówka i postęp razem z zestawem.

## Desired End State

Na dole strony zestawu jest sekcja „Ustawienia zestawu” z polem nazwy i linkiem „Usuń zestaw”. Usunięcie prowadzi przez stronę, która mówi, ile słówek zniknie i że tego nie da się cofnąć.

## Key Decisions Made

| Decision                | Choice                        | Why (1 sentence)                                                             |
| ----------------------- | ----------------------------- | ---------------------------------------------------------------------------- |
| Potwierdzenie usunięcia | Osobna strona                 | Odpowiada na zarzut z PRD o przypadkowym usunięciu i działa bez JavaScriptu. |
| Miejsce                 | Strona zestawu                | Lista zostaje prosta, a na telefonie trudniej o pomyłkę.                     |
| Po akcji                | Powrót z komunikatem          | Uczeń wie, że się udało, a odświeżenie niczego nie powtarza.                 |
| Zakres zmiany           | Tylko kolumna `name`          | Klient z kluczem publicznym nie przepisze właściciela zestawu.               |
| Podwójne usunięcie      | Neutralny komunikat na liście | Bez błędu 500 i bez fałszywego potwierdzenia.                                |

## Scope

**In scope:** uprawnienia i testy pgTAP, dwa endpointy, sekcja ustawień, strona potwierdzenia, test dymny, README.

**Out of scope:** akcje na liście, kosz i cofanie, blokada powtórzonych nazw, edycja słówek (S-08).

## Architecture / Approach

Formularze wysyłają się do `/api/sets/<id>/rename` i `/api/sets/<id>/delete`, które zapisują przez RLS i przekierowują, jak istniejące `POST /api/sets`.

## Phases at a Glance

| Phase                             | What it delivers                      | Key risk                       |
| --------------------------------- | ------------------------------------- | ------------------------------ |
| 1. Uprawnienia w bazie            | Migracja, testy pgTAP                 | Za szerokie uprawnienie zmiany |
| 2. Zmiana nazwy i strona usuwania | Endpointy i ekrany                    | Mylące komunikaty po POST      |
| 3. Test dymny i dokumentacja      | Kroki S-07, README                    | Zależność od kolejności kroków |
| 4. Wydanie                        | Migracja, scalenie, test na produkcji | Kolejność: baza przed kodem    |

**Prerequisites:** S-01 na produkcji (jest), lokalny Supabase.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- Usunięcia nie da się cofnąć; jedyną ochroną jest strona potwierdzenia.

## Success Criteria (Summary)

- Uczeń zmienia nazwę i usuwa zestaw bez pomocy autora.
- Nikt nie zmieni ani nie usunie cudzego zestawu.
- Testy przechodzą w CI i na produkcji.
