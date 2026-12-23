# Pierwsza sesja powtórek na zestawie z terminami SM-2 — Plan Brief

> Full plan: `context/changes/first-review-session/plan.md`

## What & Why

Uczeń ma wreszcie uczyć się ze swoich słówek: na stronie zestawu uruchamia sesję, widzi polskie znaczenie, wpisuje słówko niemieckie, od razu widzi werdykt i poprawną formę, a słówko dostaje termin kolejnej powtórki według SM-2. To sedno produktu (roadmapa S-03; PRD US-01, FR-011..FR-014) i źródło danych dla postępu „start” / „teraz” w S-04.

## Starting Point

Są zestawy (S-01) i słówka dodawane wklejaniem listy z podglądem (S-02), z RLS tylko na odczyt i dodawanie. Nie ma żadnego stanu powtórek, funkcji SQL ani testów bazy; CI ma lint, typy, build i test dymny przez HTTP.

## Desired End State

Przycisk „Rozpocznij sesję” na stronie zestawu prowadzi do `/sets/<id>/session`: liczniki „Do powtórki dziś · Nowe”, pytanie po polsku, odpowiedź, werdykt z poprawną formą i datą następnej powtórki, „Dalej”, a na końcu „Na dziś koniec.”. Każda odpowiedź jest w dzienniku, stan SM-2 w bazie; ponowne wysłanie formularza niczego nie psuje. Testy pgTAP sprawdzają reguły i izolację kont w CI.

## Key Decisions Made

| Decision          | Choice                                                           | Why (1 sentence)                                                                                 |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Ocena dla SM-2    | 5 dokładnie, 4 tylko dzięki ae/oe/ue/ss, 2 błąd                  | Odstępy rosną przy pewnej wiedzy, zapis zastępczy nie przyspiesza postępu.                       |
| Błędna odpowiedź  | Termin jutro, dziś już nie wraca                                 | Prosty, jednoznaczny zapis zgodny z SM-2.                                                        |
| Granica dnia      | Europe/Warsaw, terminy jako daty                                 | Kursanci są w Polsce; baza i Node liczą tak samo.                                                |
| Zakres sesji      | Jeden zestaw                                                     | Zgodne z postępem na zestaw (S-04) i pulą nowych słówek (S-05).                                  |
| Kolejność         | Zaległe i dzisiejsze powtórki, potem nowe w kolejności wklejenia | Chroni rozpoczętą naukę, przewidywalne i testowalne.                                             |
| Po odpowiedzi     | Werdykt, odpowiedź ucznia, poprawna forma, termin, „Dalej”       | Uczeń uczy się z błędu i widzi termin.                                                           |
| Miejsce reguł     | Funkcja SQL `answer_word` (SECURITY DEFINER) + pgTAP w CI        | Postępu nie da się dopisać przez API, zapis jest atomowy, testy obejmują RLS (domyka F3 z S-02). |
| Zapis             | Stan słówka + dopisywany dziennik odpowiedzi                     | „Start” i „teraz” z S-04 da się policzyć i sprawdzić wstecz.                                     |
| SM-2 po błędzie   | Seria 0, odstęp 1, łatwość − 0.32 (min 1.3)                      | Standardowy odczyt SM-2: wzór łatwości działa przy każdej odpowiedzi.                            |
| Podwójne wysłanie | Licznik odpowiedzi z formularza; inny w bazie → bez zapisu       | Odświeżenie strony werdyktu nie zmienia terminu drugi raz.                                       |

## Scope

**In scope:** tabele `word_progress` i `word_answers`, funkcje `answer_word` i `session_next`, typy, testy pgTAP (reguły i RLS wszystkich tabel), krok `supabase test db` w CI, strona sesji, przycisk na stronie zestawu, test dymny sesji z czasem odpowiedzi, README.

**Out of scope:** dzienny limit nowych słówek (S-05), ekran postępu (S-04), powtórka błędnego słówka tego samego dnia, sesja na wielu zestawach, tolerancja rodzajnika i literówek, przyciski ä/ö/ü/ß, edycja słówek (S-08), vitest, JavaScript w przeglądarce.

## Architecture / Approach

Strona Astro na zwykłych formularzach (jak S-02) woła dwie funkcje bazy przez supabase-js z sesją ucznia: `session_next` (SECURITY INVOKER, RLS) podaje kolejne słówko bez niemieckiej odpowiedzi i liczniki; `answer_word` (SECURITY DEFINER, sprawdza `auth.uid()` i zestaw) ocenia odpowiedź (NFC, małe litery z kolacją ICU, spacje, potem ae/oe/ue/ss), liczy SM-2 z blokadą wiersza i zapisuje stan oraz dziennik. Uczeń ma do nowych tabel tylko `SELECT`; `anon` nie ma `EXECUTE`.

## Phases at a Glance

| Phase                           | What it delivers                                   | Key risk                                                             |
| ------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------- |
| 1. Postęp, ocena i SM-2 w bazie | Migracja, funkcje, typy, testy pgTAP, krok w CI    | Uprawnienia funkcji (domyślne `EXECUTE` dla `anon`), poprawność SM-2 |
| 2. Strona sesji                 | `/sets/<id>/session`, przycisk na stronie zestawu  | Wyciek niemieckiej odpowiedzi w HTML, data przesunięta o dzień       |
| 3. Test dymny i dokumentacja    | Kroki sesji z czasem odpowiedzi, README            | Zależność od kolejności kroków S-02                                  |
| 4. Wydanie                      | Migracja na produkcji, scalenie, test na produkcji | Kolejność: baza przed kodem                                          |

**Prerequisites:** S-02 na produkcji (jest), lokalny Supabase, Docker z obejściem `DOCKER_CONFIG` dla `supabase test db`.
**Estimated effort:** ~1 sesja pracy na 4 fazy.

## Open Risks & Assumptions

- `Masse` i `Maße` są uznane za równe (tolerancja ß→ss) — świadomie akceptowane.
- `supabase test db` w CI pobiera obraz `pg_prove`; jeśli runner go nie pobierze, krok CI trzeba będzie dostosować.
- Werdykt poniżej 1 s zakłada jedno wywołanie RPC na odpowiedź z Workera do Supabase we Frankfurcie.

## Success Criteria (Summary)

- Uczeń przechodzi sesję na telefonie i komputerze; poprawna odpowiedź (także z ae/oe/ue/ss) nigdy nie jest błędem.
- Terminy i dziennik odpowiedzi zostają w bazie, odświeżenie nie psuje postępu, inne konto nic nie widzi.
- Testy pgTAP i test dymny przechodzą w CI i na produkcji; werdykt poniżej 1 s.
