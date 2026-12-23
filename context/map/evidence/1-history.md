# Dowody: historia

Okno: cała historia, 2026-12-22 12:57 – 2026-12-23 16:42 (HEAD `ab98907`), 78 commitów bez scaleń, przedziały dzienne. Wykluczony szum: `package-lock.json`, obrazy, generowany `src/lib/database.types.ts`, pliki kursu w `.claude/`.

## Aktywność według funkcji

| Funkcja                                     | Zmiany plików | Commity | Udział w zmianach kodu | 22.12 / 23.12 (commity) | Commity `fix` |
| ------------------------------------------- | ------------: | ------: | ---------------------: | ----------------------- | ------------: |
| Dostarczanie (CI, test dymny, konfiguracja) |            52 |      28 |                    27% | 16 / 12                 |             7 |
| Konto i logowanie                           |            47 |       8 |                    24% | 4 / 4                   |             2 |
| Części wspólne                              |            25 |      12 |                    13% | 5 / 7                   |             0 |
| Zestawy (lista, nazwa, usuwanie)            |            24 |      12 |                    12% | 5 / 7                   |             3 |
| Sesja powtórek                              |            15 |      10 |                     8% | 3 / 7                   |             1 |
| Ekran zestawu i wklejanie listy             |            14 |      11 |                     7% | 4 / 7                   |             3 |
| Poprawianie i usuwanie słówka               |            10 |       7 |                     5% | 3 / 4                   |             2 |
| Postęp                                      |             6 |       4 |                     3% | 0 / 4                   |             0 |
| Dokumenty i planowanie                      |           209 |      73 |                      — | 32 / 41                 |             — |

Razem 402 zmiany, z tego 193 w kodzie. Nieprzypisanych: 0.

## Najczęściej zmieniane pliki

16 `scripts/smoke.mjs`, 9 `src/pages/sets/[id].astro`, po 6 `src/pages/sets/[id]/session.astro`, `src/pages/sets/index.astro` i `.github/workflows/ci.yml`, po 5 `package.json`, `src/types.ts`, `src/middleware.ts`, po 4 `src/lib/services/words.ts` i `src/lib/services/word-sets.ts`. Wszystkie istnieją w HEAD.

## Trend

Dwa dni to za mało na trend. Kolejność prac: szkielet i wdrożenie, zestawy, wklejanie, sesja (22.12), potem postęp, edycja i usuwanie, konto, dzienna pula, testy w przeglądarce (23.12).

## Poprawki

Heurystyka: temat zaczyna się od `fix` albo zawiera `bug`, `hotfix`, `revert`. Wycofań: 0. Sześć z dziewięciu commitów `fix` to zbiorcze poprawki po przeglądzie, trzy dotyczą `package-lock.json` i wersji narzędzi w CI. Sam odsetek poprawek nie wskazuje więc psującej się funkcji.

## Co zmienia się razem

| Para                               | Wspólne commity | % mniej aktywnej strony |
| ---------------------------------- | --------------: | ----------------------: |
| Dostarczanie + zestawy             |               7 |                     58% |
| Ekran zestawu + poprawianie słówka |               5 |                     71% |
| Dostarczanie + konto               |               4 |                     50% |
| Ekran zestawu + zestawy            |               4 |                     36% |
| Zestawy + poprawianie słówka       |               3 |                     43% |
| Ekran zestawu + sesja              |               3 |                     30% |

Pominięte dwa commity dotykające ponad czterech obszarów (`c67dc1d`, `4a64264`).

Pliki zmieniane z największą liczbą obszarów: `scripts/smoke.mjs` (6), `src/pages/sets/[id].astro` (5), `src/pages/sets/index.astro` (5).

## Sygnały mechaniczne

- `scripts/smoke.mjs` i `ci.yml`: każda funkcja dopisuje swój krok. To przepływ pracy, nie ukryta zależność.
- 24% zmian w koncie to głównie szkielet startera (`c022a9f`) i jeden commit z polskimi ekranami (`4a64264`, 24 pliki).

## Niewiadome

- Pary, które powinny zmieniać się razem, a nic tego nie pilnuje: limity i strefa czasowa w SQL i w TypeScript.

Polecenia: `git log --no-merges --name-status -M`, `git ls-files`, skrypt zliczający.
