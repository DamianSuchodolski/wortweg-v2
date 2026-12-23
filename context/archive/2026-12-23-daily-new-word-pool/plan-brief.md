# Dzienna pula nowych słówek — Plan Brief

> Full plan: `context/changes/daily-new-word-pool/plan.md`

## What & Why

Sesja ma podawać najwyżej 10 nowych słówek dziennie z zestawu (roadmapa S-05; US-01, FR-011). Bez limitu długa lista trafia w całości do pierwszej sesji i cała wraca następnego dnia.

## Starting Point

Sesja działa: najpierw powtórki na dziś, potem wszystkie nowe słówka bez ograniczenia.

## Desired End State

Uczeń kończy dzień po 10 nowych słówkach, widzi, ile zostało, i jutro dostaje kolejne.

## Key Decisions Made

| Decision               | Choice                                     | Why (1 sentence)                             |
| ---------------------- | ------------------------------------------ | -------------------------------------------- |
| Zakres puli            | Osobno dla każdego zestawu                 | Sesja też dotyczy jednego zestawu.           |
| Wielkość               | 10, bez możliwości zmiany                  | Tak ustala roadmapa.                         |
| Kiedy słówko ją zużywa | W dniu pierwszej odpowiedzi, także błędnej | Liczy się wprowadzenie słówka, nie wynik.    |
| Miejsce reguły         | Funkcja `session_next`                     | Jedno miejsce, bez zmiany tabel i sygnatury. |
| Usunięte słówko        | Zwalnia miejsce                            | Poprawianie listy nie zabiera nauki.         |

## Scope

**In scope:** funkcja bazy, testy pgTAP, teksty sesji, test dymny, README, PRD.

**Out of scope:** ustawienia puli, dobieranie porcji, limit powtórek, pula dla konta.

## Architecture / Approach

Funkcja liczy dzisiejsze pierwsze odpowiedzi z dziennika i ogranicza nowe słówka; strona pokazuje licznik i ekran końca.

## Phases at a Glance

| Phase                        | What it delivers              | Key risk                      |
| ---------------------------- | ----------------------------- | ----------------------------- |
| 1. Reguła w bazie            | Migracja, testy pgTAP         | Granica dnia w polskim czasie |
| 2. Strona sesji              | Licznik, koniec sesji         | Mylący tekst o pozostałych    |
| 3. Test dymny i dokumentacja | Cała pula w teście            | Dłuższy test                  |
| 4. Wydanie                   | Migracja, scalenie, produkcja | Kolejność: baza przed kodem   |

**Prerequisites:** S-03 na produkcji (jest), lokalny Supabase.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- Przy kilku zestawach uczeń może wziąć więcej niż 10 nowych słówek dziennie; to świadomy wybór właściciela.

## Success Criteria (Summary)

- Długa lista rozkłada się na kolejne dni.
- Uczeń wie, dlaczego sesja się skończyła i kiedy będzie reszta.
- Testy przechodzą w CI i na produkcji.
