# Wklejenie listy słówek z podglądem — Plan Brief

> Full plan: `context/changes/paste-word-list/plan.md`

## What & Why

Uczeń dodaje słówka do zestawu, wklejając listę „niemieckie ; polskie” (jedno słówko w wierszu), widzi podgląd rozpoznanych i odrzuconych wierszy i zapisuje rozpoznane. To jedyna droga dodawania słówek w pierwszej wersji (S-02, FR-007, FR-008), więc błąd w rozpoznawaniu psuje materiał każdej późniejszej sesji. Guardrail PRD: żaden wklejony wiersz nie znika po cichu.

## Starting Point

Po S-01 uczeń tworzy zestawy i widzi ich listę na `/sets`, ale nazwy nie są linkami, nie ma strony zestawu ani tabeli słówek. Widoczność danych wynika wyłącznie z RLS, a test dymny sprawdza izolację dwóch kont.

## Desired End State

Uczeń klika zestaw, wkleja listę, klika „Pokaż podgląd” i widzi tabelę wierszy z powodami odrzucenia, potem „Zapisz rozpoznane (N)”. Po zapisie widzi liczby zapisanych i odrzuconych, nowe słówka w kolejności z listy, a w polu zostają tylko odrzucone wiersze do poprawy. Ponowny zapis tej samej listy niczego nie dubluje; cudzy zestaw daje 404.

## Key Decisions Made

| Decision                  | Choice                                                                                               | Why (1 sentence)                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Duplikat                  | Ta sama para niemieckie+polskie (bez wielkości liter i nadmiarowych spacji), pokazana jako odrzucona | Nic nie znika po cichu, a różne znaczenia tego samego słowa zostają osobnymi pytaniami w sesji.    |
| Reguła wiersza            | Dokładnie jeden `;`, obie strony niepuste; puste wiersze pomijane; 2+ `;` odrzucone                  | Jednoznaczny format z PRD; błąd widać w podglądzie, a nie dopiero w sesji.                         |
| Limity                    | 200 niepustych wierszy na wklejenie, 100 znaków na stronę                                            | Rozdział podręcznika mieści się z zapasem, a żądanie zostaje daleko od limitu CPU Workera.         |
| Podgląd                   | Dwa kroki na serwerze (podgląd → zapis), bez JavaScriptu                                             | Jedna reguła parsowania, całość sprawdzalna testem dymnym przez HTTP.                              |
| Odrzucone po zapisie      | Do pola wracają wiersze odrzucone za format; duplikaty tylko w raporcie                              | Odrzucony wiersz nigdy nie przepada — uczeń poprawia go w miejscu, a duplikat jest już w zestawie. |
| Kolejność listy           | Jak na wklejonej liście (`created_at`, potem `position`)                                             | Łatwo porównać z kartką lub podręcznikiem.                                                         |
| Ochrona przed dublowaniem | Unikalny indeks `(set_id, pair_key)` + `ON CONFLICT DO NOTHING`                                      | Podwójne kliknięcie i ponowne wysłanie formularza nie dublują słówek.                              |
| Obsługa formularza        | POST do strony `/sets/[id]` zamiast endpointu w `api/`                                               | Przekierowanie zgubiłoby odrzucone wiersze; zod i kontrola Origin zostają.                         |

## Scope

**In scope:** tabela `words` z RLS (odczyt i dodawanie tylko we własnych zestawach), parser listy, strona `/sets/[id]` z listą słówek, podglądem i zapisem, linki z listy zestawów, kroki testu dymnego, README, wydanie z migracją produkcyjną.

**Out of scope:** poprawianie i usuwanie słówek (S-08), zmiana nazwy i usuwanie zestawu (S-07), pola SM-2 (S-03), podgląd na żywo, inne formaty listy i import z plików, runner testów jednostkowych.

## Architecture / Approach

Baza → serwis → strona. `parseWordList(text)` (czysta funkcja) dzieli tekst na rozpoznane i odrzucone z powodem. Strona `/sets/[id]` obsługuje GET (lista słówek), POST `intent=preview` (podgląd z oznaczeniem par już obecnych w zestawie) i POST `intent=save` (ponowne parsowanie, `upsert` z pominięciem konfliktów, raport z wierszy zwróconych przez bazę). Widoczność i prawo zapisu rozstrzyga RLS: polityka `insert` sprawdza, że zestaw należy do ucznia.

## Phases at a Glance

| Phase                              | What it delivers                                              | Key risk                                              |
| ---------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------- |
| 1. Schemat słówek i reguły dostępu | Tabela `words`, RLS, unikalna para, typy                      | Polityka `insert` bez sprawdzenia właściciela zestawu |
| 2. Strona zestawu: podgląd i zapis | Parser, serwis, `/sets/[id]`, linki                           | Rozjazd normalizacji pary w TypeScript i SQL          |
| 3. Test dymny i dokumentacja       | Kroki wklejania, duplikatów i izolacji w `smoke.mjs`, README  | Odczyt id zestawu z HTML w teście                     |
| 4. Wydanie                         | PR, CI, migracja produkcyjna, scalenie, sprawdzenie produkcji | Kod przed migracją — kolejność jak w S-01             |

**Prerequisites:** S-01 na produkcji (zarchiwizowany); lokalny Supabase (Docker); dostęp CLI do produkcyjnego projektu.
**Estimated effort:** jeden–dwa wieczory w 4 fazach.

## Open Risks & Assumptions

- `upsert` z `on_conflict` na kolumnie generowanej `pair_key` sprawdzony na lokalnej bazie (działa z samymi uprawnieniami `select`/`insert`); na produkcji potwierdzi go test dymny w fazie 4.
- Produkcja ma dostawcę locale ICU, lokalna baza libc (oba `en_US.UTF-8`). Dla polskich i niemieckich liter `lower()` daje ten sam wynik co `toLowerCase()` w JS; rozstrzyga baza, więc rozjazd na egzotycznych znakach najwyżej zmieni powód z „powtórzone na liście” na „już jest w zestawie”.
- Test dymny sprawdza unikalny indeks dwoma równoczesnymi zapisami — to jedyny przypadek, którego nie złapie sprawdzenie w aplikacji.

## Success Criteria (Summary)

- Uczeń sam wkleja listę, widzi każdy niepusty wiersz w podglądzie i zapisuje rozpoznane słówka.
- Ponowne wklejenie tej samej listy nie dubluje słówek; drugi uczeń nie widzi ani nie zmienia cudzego zestawu.
- Rozszerzony test dymny przechodzi w CI i na produkcji.
