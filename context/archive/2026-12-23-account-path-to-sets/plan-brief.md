# Ścieżka konta do zestawów — Plan Brief

> Full plan: `context/changes/account-path-to-sets/plan.md`

## What & Why

Kursant ma sam przejść od rejestracji do swoich zestawów (roadmapa S-06; FR-001, FR-002, FR-003). Dziś po drodze widzi angielski starter i stronę „Check your email”, choć żaden mail nie przyjdzie.

## Starting Point

Rejestracja, logowanie i wylogowanie działają. Prowadzą jednak na stronę główną startera, a błędy są po angielsku.

## Desired End State

Strona główna mówi, czym jest Wortweg. Rejestracja i logowanie otwierają zestawy, wszystkie komunikaty są po polsku, a README opisuje ten projekt.

## Key Decisions Made

| Decision                  | Choice                         | Why (1 sentence)                                           |
| ------------------------- | ------------------------------ | ---------------------------------------------------------- |
| Potwierdzanie adresu      | Zostaje wyłączone              | Najkrótsza droga do nauki, bez wysyłki maili.              |
| Dokąd po rejestracji      | Decyduje obecność sesji        | Po włączeniu potwierdzania kod zadziała bez zmian.         |
| Ekrany startera           | Po polsku, `/dashboard` znika  | Kursant widzi Wortweg, nie szablon.                        |
| Zalogowany na stronie `/` | Przekierowanie do zestawów     | Strona główna i logowanie nie mają mu nic do zaoferowania. |
| Reguły pól                | Wspólny moduł formularz–serwer | Serwer nie może polegać na sprawdzeniu w przeglądarce.     |

## Scope

**In scope:** przekierowania, polskie ekrany i błędy, usunięcie resztek startera, test dymny, README.

**Out of scope:** potwierdzanie adresu, odzyskiwanie hasła, powrót na wcześniej otwieraną stronę, własna strona 404.

## Architecture / Approach

Moduł `src/lib/auth-rules.ts` daje reguły i komunikaty formularzom i endpointom; middleware odsyła niezalogowanych do logowania, a zalogowanych do zestawów. Bez migracji.

## Phases at a Glance

| Phase                            | What it delivers                | Key risk                            |
| -------------------------------- | ------------------------------- | ----------------------------------- |
| 1. Przekierowania i reguły konta | Droga do `/sets`, polskie błędy | Utrata sesji przy przekierowaniu    |
| 2. Ekrany po polsku              | Strona główna, formularze       | Pominięty angielski tekst           |
| 3. Test dymny i README           | Kroki S-06, nowe README         | Kolejność kroków zależnych od sesji |
| 4. Wydanie                       | Scalenie, test na produkcji     | Mieszanka wersji tuż po wdrożeniu   |

**Prerequisites:** S-01 na produkcji (jest), lokalny Supabase.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- Bez potwierdzania można założyć konto na błędny adres; hasło resetuje wtedy autor ręcznie, zgodnie z PRD.

## Success Criteria (Summary)

- Kursant bez pomocy zakłada konto i tworzy pierwszy zestaw.
- Nigdzie po drodze nie widzi startera ani angielskiego tekstu.
- Testy przechodzą w CI i na produkcji.
