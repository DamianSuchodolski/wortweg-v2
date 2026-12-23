# Poprawienie i usunięcie słówka — Plan Brief

> Full plan: `context/changes/edit-delete-word/plan.md`

## What & Why

Uczeń ma móc poprawić literówkę w słówku i usunąć słówko, którego nie chce się uczyć (roadmapa S-08; FR-009, FR-010). To ostatnia funkcja wymagana do certyfikatu 10xBuilder.

## Starting Point

Słówka można wklejać i czytać. Baza nie pozwala ich zmieniać ani usuwać, ale postęp jest już powiązany z identyfikatorem słówka i znika razem z nim.

## Desired End State

Przy każdym słówku jest link „Edytuj”. Strona słówka pozwala poprawić obie strony pary albo usunąć słówko, a potem wraca do zestawu z komunikatem.

## Key Decisions Made

| Decision                | Choice                                    | Why (1 sentence)                                         |
| ----------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Postęp po poprawce      | Zostaje bez zmian                         | Poprawienie literówki nie może kasować nauki.            |
| Miejsce edycji          | Osobna strona słówka                      | Lista zostaje czytelna, a na telefonie jest wygodniej.   |
| Potwierdzenie usunięcia | Przycisk z ostrzeżeniem na stronie słówka | Dwa kroki wystarczą, bo strata to jedno słówko.          |
| Zakres zmiany           | Tylko kolumny `german` i `polish`         | Słówka nie da się przenieść do innego zestawu ani konta. |
| Powtórzona para         | Komunikat, tekst zostaje w polach         | Decyduje indeks unikalny, jak przy wklejaniu.            |

## Scope

**In scope:** uprawnienia i testy pgTAP, strona słówka, link na liście, test dymny, README.

**Out of scope:** zerowanie postępu, edycja na liście, operacje na wielu słówkach, przenoszenie między zestawami.

## Architecture / Approach

Strona `/sets/<id>/words/<id>` obsługuje własny POST jak strona sesji; zapis idzie przez RLS, a po sukcesie następuje przekierowanie do zestawu.

## Phases at a Glance

| Phase                        | What it delivers                      | Key risk                       |
| ---------------------------- | ------------------------------------- | ------------------------------ |
| 1. Uprawnienia w bazie       | Migracja, testy pgTAP                 | Za szerokie uprawnienie zmiany |
| 2. Strona słówka             | Edycja, usuwanie, link na liście      | Przypadkowe usunięcie Enterem  |
| 3. Test dymny i dokumentacja | Kroki S-08, README                    | Zależność od kolejności kroków |
| 4. Wydanie                   | Migracja, scalenie, test na produkcji | Kolejność: baza przed kodem    |

**Prerequisites:** S-02 i S-07 na produkcji (są), lokalny Supabase.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- Kto wpisze zupełnie inne słówko zamiast poprawki, zachowa postęp starego; to świadomy wybór właściciela.

## Success Criteria (Summary)

- Uczeń poprawia i usuwa słówko bez pomocy autora i bez utraty postępu innych słówek.
- Nikt nie zmieni ani nie usunie cudzego słówka.
- Testy przechodzą w CI i na produkcji.
