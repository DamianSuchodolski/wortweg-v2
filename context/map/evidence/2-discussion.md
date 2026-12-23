# Dowody: dyskusja

Źródła: `gh` (DamianSuchodolski/wortweg-v2, tylko odczyt), historia gita, przeglądy w `context/archive/`. Okno: cała historia.

## Uwaga według funkcji

| Funkcja                   | PR-y z kodem     | Uwagi z przeglądów implementacji (ostrzeżenia / obserwacje) | Plany | Ryzyka w `test-plan.md` |
| ------------------------- | ---------------- | ----------------------------------------------------------- | ----: | ----------------------- |
| Zestawy                   | #5, #16          | 3 / 14                                                      |     2 | #3, #7                  |
| Ekran zestawu i wklejanie | #8, #9           | 4 / 6                                                       |     1 | #2, #5                  |
| Sesja powtórek            | #11, #12, #23    | 4 / 6                                                       |     2 | #1, #2                  |
| Postęp                    | #13              | 0 / 5                                                       |     1 | #6                      |
| Poprawianie słówka        | #19              | 1 / 4                                                       |     1 | #3, #6                  |
| Konto                     | #22              | 3 / 5                                                       |     1 | #2                      |
| Dostarczanie              | #1, #2, #20, #26 | —                                                           |     0 | #4                      |

Wszystkie 26 PR-ów jest scalonych, żaden nie ma recenzji ani komentarza człowieka. Zgłoszeń (issues): 0. Znaczniki TODO/FIXME/HACK: 0.

## Tarcia i drugie próby

- **Sesja:** funkcja `answer_word` została zastąpiona nową wersją jeszcze tego samego wieczoru (`b5a1d7b` → `1146bcd`): termin powtórki przepełniał liczbę całkowitą, a podwójne kliknięcie ukrywało werdykt.
- **Ekran zestawu:** ta sama klasa błędu wystąpiła dwa razy. Wklejona, niezapisana lista ginęła przy zmianie nazwy (`rename-delete-set` F4) i przy wejściu w „Edytuj” (`edit-delete-word` F2).
- **Izolacja danych:** pięć uwag w czterech przeglądach mówi, że kontrola izolacji była za słaba albo jej brakowało (`first-word-set` F2, `paste-word-list` F3, `set-progress-start-now` F4, `edit-delete-word` F3 i F4). Same reguły w bazie były poprawne.
- **Konto:** tekst wpisany przed startem skryptu znikał z formularza (`account-path-to-sets` F1).
- **Dostarczanie:** trzy poprawki różnic między komputerem a CI: dwa razy `package-lock.json` (`368366b`, `ff24897`), raz wersja Supabase CLI (`1539da1`). PR #18 został scalony mimo czerwonego zadania `smoke`. Przyczyną był zajęty port lokalnego Supabase, naprawiony w #20.
- **Dostarczanie:** gałąź `main` nie ma ochrony (sprawdzone przez `gh api` 2026-12-23), a każdy push do niej wdraża produkcję.

## Sygnały mechaniczne

- Przewaga dokumentów (209 z 402 zmian) to przebieg pracy z planami, nie gorący obszar.

## Niewiadome

- Błędy na produkcji: repo nie ma narzędzia do ich zbierania poza logami Workera.

Polecenia: `gh pr list --state all`, `gh issue list --state all`, `gh pr view 18`, `grep` nagłówków w `reviews/`.
