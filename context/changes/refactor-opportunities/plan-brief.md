# Ocena i SM-2 poza `answer_word` — Plan Brief

> Full plan: `context/changes/refactor-opportunities/plan.md`
> Research: `context/changes/refactor-opportunities/research.md`

## What & Why

Najważniejsza funkcja aplikacji robi cztery rzeczy naraz. Wydzielamy ocenę odpowiedzi i liczenie terminu, żeby zmieniać je i sprawdzać osobno.

## Starting Point

Reguły działają i mają testy, ale każda poprawka kopiuje całą funkcję, a termin można sprawdzić tylko przez pełny zapis odpowiedzi.

## Desired End State

Uczeń nie widzi różnicy. Ocena i SM-2 mają po jednej małej funkcji, a `answer_word` pilnuje dostępu i zapisu.

## Key Decisions Made

| Decision          | Choice                        | Why (1 sentence)                                      | Source   |
| ----------------- | ----------------------------- | ----------------------------------------------------- | -------- |
| Co naprawiamy     | Ocena i SM-2 (K1)             | Najważniejsza reguła i największe ryzyko z mapy.      | Research |
| Miejsce reguł     | Zostają w bazie               | Postępu nie da się wtedy dopisać z pominięciem oceny. | Research |
| Kolejność         | Najpierw test, potem migracja | Każda różnica w wyniku będzie widoczna.               | Plan     |
| Dostęp do funkcji | Uczeń ich nie wywoła          | Tak samo jak obecne funkcje pomocnicze.               | Plan     |
| Termin i pula     | Poza zakresem                 | To zmiana reguły, a nie układu kodu.                  | Research |

## Scope

**In scope:** jedna migracja, testy bazy, wygenerowane typy, wydanie.

**Out of scope:** zasady oceny, wzór SM-2, tabele, strony, sprawdzanie terminu i puli.

## Architecture / Approach

`answer_word` sprawdza dostęp i powtórzone wysłanie → `answer_quality` ocenia → `sm2_next` liczy termin → `answer_word` zapisuje wszystko w jednej transakcji.

## Phases at a Glance

| Phase                        | What it delivers                | Key risk                                    |
| ---------------------------- | ------------------------------- | ------------------------------------------- |
| 1. Zapis obecnego zachowania | Test porównawczy                | Test utrwali błąd, jeśli skopiuje wyniki    |
| 2. Dwie funkcje              | Migracja, testy, typy           | Niezauważona zmiana terminu                 |
| 3. Wydanie                   | Migracja na produkcji, scalenie | Pomyłka zmienia terminy prawdziwych uczniów |

**Prerequisites:** lokalny Supabase, zielone CI na `main`.
**Estimated effort:** ~1 sesja pracy na 3 fazy.

## Open Risks & Assumptions

- Próba na lokalnej bazie nie wykazała różnic (21 024 stany, 154 testy), ale produkcji jeszcze nie sprawdzano.

## Success Criteria (Summary)

- Uczeń dostaje te same werdykty i terminy co dziś.
- Zmiana wzoru SM-2 dotyka jednej małej funkcji.
- Terminy da się sprawdzić bez zakładania konta i słówek.
