# Dowody: struktura

## Źródła grafu

| Warstwa                    | Źródło                                                                                         | Pewność | Czego nie widać                       |
| -------------------------- | ---------------------------------------------------------------------------------------------- | ------- | ------------------------------------- |
| TypeScript, TSX i `.astro` | API kompilatora TypeScript z zależności projektu (dla `.astro`: blok na górze pliku i skrypty) | wysoka  | import dynamiczny; brak takich w repo |
| SQL (8 migracji)           | brak grafu; ręcznie: wywołania `.rpc()` i `.from()` oraz treść funkcji                         | średnia | zależności wewnątrz bazy              |
| Formularze i linki         | wyszukane `action=` i `href=`                                                                  | średnia | zgodność nazw pól                     |

93 importy (76 działających, 17 samych typów), 0 nierozwiązanych.

## Graf funkcji

| Funkcja                           | Zależy od niej | Zależy od | Niestabilność |
| --------------------------------- | -------------: | --------: | ------------: |
| Części wspólne                    |              6 |         0 |             0 |
| Konto                             |              4 |         1 |           0,2 |
| Postęp                            |              3 |         1 |          0,25 |
| Poprawianie słówka (z `words.ts`) |              3 |         3 |           0,5 |
| Ekran zestawu i wklejanie         |              1 |         4 |           0,8 |
| Sesja                             |              0 |         4 |             1 |
| Zestawy                           |              0 |         4 |             1 |

```mermaid
graph TB
  n0["Postęp"]
  n1["Części wspólne"]
  n2["Konto"]
  n3["Zestawy"]
  n4["Ekran zestawu i wklejanie"]
  n5["Poprawianie słówka i words.ts"]
  n6["Sesja powtórek"]
  n0 --> n1
  n2 --> n1
  n3 --> n1
  n3 --> n2
  n3 --> n0
  n3 --> n5
  n4 --> n0
  n4 --> n2
  n4 --> n1
  n4 --> n5
  n5 --> n2
  n5 --> n1
  n5 --> n4
  n6 --> n0
  n6 --> n2
  n6 --> n1
  n6 --> n5
```

Strzałki do „Konta” to wspólny pasek `src/components/Topbar.astro`.

## Zasięg zmiany

- `src/lib/supabase.ts`: 12 plików. `src/lib/utils.ts` i `src/layouts/Layout.astro`: po 9. `src/components/Topbar.astro`: 6.
- `src/lib/services/words.ts`: 4 strony. Plik łączy odczyt zestawu, listę słówek, wklejanie i edycję.
- `src/pages/sets/[id].astro` i `src/pages/sets/[id]/session.astro`: po 8 importów, najwięcej w repo.

### Kontrakty poza grafem

| Kod                                  | Baza                                  |
| ------------------------------------ | ------------------------------------- |
| `src/lib/services/review-session.ts` | funkcje `session_next`, `answer_word` |
| `src/lib/services/set-progress.ts`   | funkcja `set_progress`                |
| `src/lib/services/words.ts`          | tabele `words`, `word_sets`           |
| `src/lib/services/word-sets.ts`      | tabela `word_sets`                    |

Wartości zapisane ręcznie po obu stronach: odpowiedź do 200 znaków (`session.astro:17`, `answer_word`, warunek tabeli), nazwa i słówko do 100 znaków, klucz pary (`word-list.ts` i kolumna `pair_key`), doba w strefie `Europe/Warsaw` (`answer_word`, `session_next`, `session.astro:127`).

## Cykle

Między plikami: 0. Między funkcjami jeden: ekran zestawu ↔ poprawianie słówka. Strona zestawu bierze funkcje z `words.ts`, a strona słówka bierze reguły tekstu z `word-list.ts`. To skutek podziału na funkcje, nie pętla w kodzie.

## Złamane granice

Założony układ (wniosek): strony i endpointy → `src/lib/services` → `src/lib/supabase.ts` → baza. Importów w przeciwną stronę: 0. Strony `[id].astro`, `session.astro` i `[wordId].astro` obsługują też wysłane formularze, a zestawy robią to w `src/pages/api/sets`. Są więc dwa wzorce obok siebie.

## Ryzyka testowania

- Ocena odpowiedzi i wyliczanie terminu są w SQL: sprawdzają je testy bazy, nie testy jednostkowe.
- Logika stron `.astro` (450 i 294 wiersze) nie daje się uruchomić w izolacji: sprawdza ją test dymny i przeglądarka.

## Sygnały mechaniczne

- 17 importów samych typów, głównie z `src/types.ts` i generowanego `src/lib/database.types.ts`.

## Niewiadome

- Dla SQL nie ma narzędzia do grafu. Wewnętrzne zależności bazy to `unknown`, nie „brak”.

Polecenia: skrypt z API TypeScript, `graph-metrics.mjs`, `grep`.
