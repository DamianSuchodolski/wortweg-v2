# Postęp zestawu jako „start” i „teraz” — Plan Brief

> Full plan: `context/changes/set-progress-start-now/plan.md`

## What & Why

Uczeń ma zobaczyć, gdzie zaczął i gdzie jest teraz: „start” to odsetek słówek z poprawną pierwszą odpowiedzią, „teraz” to odsetek opanowanych. To porównanie odróżnia Wortweg od zwykłych fiszek i zamyka pierwsze kryterium sukcesu z PRD (roadmapa S-04; US-01, FR-015).

## Starting Point

Po S-03 baza ma stan każdego słówka, na które uczeń odpowiedział (pierwsza odpowiedź, liczba błędów, odstęp SM-2). Żaden ekran jeszcze go nie pokazuje.

## Desired End State

Strona zestawu i ekran „Na dziś koniec.” pokazują „Start: 75% (3 z 4)”, „Teraz: 75% (3 z 4)” i „Odpowiedziano na 4 z 4 słówek.”. Przed pierwszą odpowiedzią jest krótka wskazówka.

## Key Decisions Made

| Decision        | Choice                                 | Why (1 sentence)                                             |
| --------------- | -------------------------------------- | ------------------------------------------------------------ |
| Reguła 7 dni    | Odstęp z ostatniej odpowiedzi ≥ 7 dni  | „Teraz” nie spada samo z upływem dni, tylko po błędzie.      |
| Miejsce         | Strona zestawu i koniec sesji          | Spełnia US-01 bez nowej strony.                              |
| Stan pusty      | Krótka wskazówka                       | 0% przy pustym mianowniku byłoby nieprawdą.                  |
| Forma           | Procent i liczby                       | Widać, z ilu słówek liczony jest wynik.                      |
| Zakres          | Linia „Odpowiedziano na N z M słówek.” | Tłumaczy zmianę procentu, gdy rośnie mianownik.              |
| Liczenie        | Funkcja SQL + pgTAP                    | Worker dostaje jeden wiersz, a reguła jest w jednym miejscu. |
| Limit procesora | Pomiar po wdrożeniu                    | Prawdziwe liczby zamykają ryzyko z `infrastructure.md`.      |

## Scope

**In scope:** funkcja `set_progress`, testy pgTAP reguły i izolacji, usługa i komponent, dwa ekrany, test dymny, README, pomiar `cpuTime`.

**Out of scope:** postęp na liście zestawów, osobna strona, wykresy i historia, zmiany w SM-2, przejście na płatny plan Workers.

## Architecture / Approach

`set_progress(set_id)` z prawami wywołującego (RLS) zwraca cztery liczby. Usługa `set-progress.ts` woła ją przez RPC, a komponent `SetProgress.astro` zamienia liczby na tekst w dwóch miejscach. Błąd odczytu postępu nie blokuje strony.

## Phases at a Glance

| Phase                        | What it delivers                        | Key risk                                        |
| ---------------------------- | --------------------------------------- | ----------------------------------------------- |
| 1. Reguła postępu w bazie    | Migracja, typy, testy pgTAP             | Granica reguły (6 a 7 dni), uprawnienia funkcji |
| 2. Postęp na ekranach        | Komponent na stronie zestawu i po sesji | Mylące zaokrąglenia, stan pusty                 |
| 3. Test dymny i dokumentacja | Kroki postępu, README                   | Zależność od wcześniejszych kroków sesji        |
| 4. Wydanie                   | Migracja, scalenie, pomiar procesora    | Kolejność: baza przed kodem                     |

**Prerequisites:** S-03 na produkcji (jest), lokalny Supabase.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- Zaległe słówko z długim odstępem liczy się jako opanowane do pierwszego błędu — świadoma decyzja.
- Strona logowania już dziś zużywa ponad 10 ms czasu procesora (28 ms w jednym pomiarze) bez błędu; jeśli ekran postępu wypadnie wyraźnie gorzej, potrzebna będzie osobna decyzja.

## Success Criteria (Summary)

- Po sesji uczeń widzi „start” i „teraz” bez szukania.
- „Teraz” spada tylko po błędzie albo gdy przybywa słówek z odpowiedzią.
- Testy przechodzą w CI i na produkcji, a czas procesora jest znany.
