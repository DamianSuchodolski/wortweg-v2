---
project: "Wortweg"
version: 1
status: draft
created: 2026-12-22
updated: 2026-12-23
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: own-list-to-progress
milestone_seq: 1
milestone_status: open
---

# Roadmap: Wortweg

> Derived from `context/foundation/prd.md` (v1) + auto-researched codebase baseline.
> Edit-in-place; the next milestone continues this file. Archive only when an independent roadmap replaces it.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-1: Od własnej listy słówek do postępu** — Status: open

- **Intent:** Uczeń sam przechodzi cały przepływ pierwszej wersji: zakłada konto, tworzy zestaw, wkleja własną listę, odbywa sesje powtórek i widzi postęp zestawu jako „start” i „teraz”.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** every F-NN and S-NN below is `done`.
- **Scope anchors:** FR-001–FR-015, US-01.

## Vision recap

Uczeń uczy się niemieckich słówek z kartek i dokumentów, bez planu: nie wie, co powtarzać, i nie widzi postępu. Wortweg to mały trener słownictwa, który pracuje na listach samego ucznia, planuje powtórki gotową metodą SM-2 i pokazuje dwa punkty, których brakuje gotowym fiszkom: gdzie uczeń zaczął („start”) i gdzie jest („teraz”).

## North star

**S-03: uczeń może odbyć sesję powtórek na własnej liście** — po tym wycinku działa sedno produktu (pytanie, wpisana odpowiedź, werdykt, termin kolejnej powtórki), a cel kolejności `speed` każe dojść do niego najkrótszą drogą.

> „Gwiazda przewodnia” (north star) oznacza tu najmniejszy przepływ od początku do końca, którego dostarczenie dowodzi, że produkt działa; stoi tak wcześnie, jak pozwalają zależności, bo reszta ma sens dopiero wtedy, gdy on działa.

## At a glance

| ID   | Change ID              | Outcome (user can …)                                                                  | Prerequisites | PRD refs                              | Status |
| ---- | ---------------------- | ------------------------------------------------------------------------------------- | ------------- | ------------------------------------- | ------ |
| S-01 | first-word-set         | uczeń może utworzyć zestaw słówek i zobaczyć go na liście swoich zestawów             | —             | FR-004                                | done   |
| S-02 | paste-word-list        | uczeń może wkleić listę słówek, zobaczyć podgląd wierszy i zapisać rozpoznane słówka  | S-01          | FR-007, FR-008                        | done   |
| S-03 | first-review-session   | uczeń może odbyć sesję powtórek: wpisuje słówko, widzi werdykt, słówko dostaje termin | S-02          | US-01, FR-011, FR-012, FR-013, FR-014 | done   |
| S-04 | set-progress-start-now | uczeń może zobaczyć postęp zestawu: „start” i „teraz”                                 | S-03          | US-01, FR-015                         | done   |
| S-05 | daily-new-word-pool    | uczeń może odbyć sesję z ograniczoną dzienną pulą nowych słówek                       | S-03          | US-01, FR-011                         | done   |
| S-06 | account-path-to-sets   | uczeń może sam zarejestrować się, zalogować i wylogować, trafiając do swoich zestawów | S-01          | FR-001, FR-002, FR-003                | done   |
| S-07 | rename-delete-set      | uczeń może zmienić nazwę zestawu i usunąć zestaw                                      | S-01          | FR-005, FR-006                        | done   |
| S-08 | edit-delete-word       | uczeń może poprawić i usunąć słówko                                                   | S-02          | FR-009, FR-010                        | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                   | Chain                             | Note                                                                                  |
| ------ | ----------------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| A      | Główna ścieżka nauki    | `S-01` → `S-02` → `S-03` → `S-04` | Ścisła ścieżka od listy do postępu; cel `speed` stawia ją przed wszystkim innym.      |
| B      | Plan dnia               | `S-05`                            | Dołącza do strumienia A po `S-03`; pula to stałe 10 nowych słówek dziennie.           |
| C      | Konto                   | `S-06`                            | Dołącza do strumienia A po `S-01`; logowanie już działa, zostaje ścieżka do zestawów. |
| D      | Porządkowanie materiału | `S-07`, `S-08`                    | Dwa niezależne wycinki: `S-07` po `S-01`, `S-08` po `S-02`; mogą iść równolegle z A.  |

## Baseline

What's already in place in the codebase as of `2026-12-22` (auto-researched + user-confirmed).
Foundations below assume these are present and do NOT re-scaffold them.

- **Frontend:** present — według `tech-stack.md`; strony i komponenty tylko ze startera (`src/pages/index.astro`, `src/pages/dashboard.astro`, `src/components/auth/`).
- **Backend / API:** partial — tylko `src/pages/api/auth/{signin,signup,signout}.ts`; brak endpointów domenowych, walidacji wejścia i `src/lib/services/`.
- **Data:** partial — jest `supabase/config.toml`; brak `supabase/migrations/`, tabel, reguł dostępu do wierszy, typów (`src/types.ts`) i zapytań do bazy.
- **Auth:** present — logowanie e-mailem i hasłem (`src/lib/supabase.ts`), rejestracja, logowanie i wylogowanie, ochrona tras w `src/middleware.ts` (tylko `/dashboard`). Odzyskiwania hasła brak; jest poza zakresem PRD.
- **Deploy / infra:** present — Cloudflare Workers (`wrangler.jsonc`), wdrożenie po pushu do `main`, CI w `.github/workflows/ci.yml`.
- **Observability:** partial — tylko logi platformy (`wrangler.jsonc:12-14`); brak śledzenia błędów i runnera testów; jedyny test automatyczny to `scripts/smoke.mjs` (przepływ logowania).

## Foundations

Brak. Logowanie, wdrożenie i CI są w punkcie bazowym. Brakujące elementy techniczne wchodzą w pierwszym wycinku, który ich używa: pierwsza tabela, reguły dostępu i ścieżka migracji w `S-01`, automatyczne sprawdzanie reguł odpowiedzi i terminów w `S-03`.

## Slices

### S-01: Pierwszy zestaw słówek

- **Outcome:** uczeń może utworzyć zestaw słówek i zobaczyć go na liście swoich zestawów; innego ucznia zestawy są dla niego niewidoczne.
- **Change ID:** first-word-set
- **PRD refs:** FR-004; Access Control (separacja danych, niezalogowany trafia na logowanie); Guardrail „dane ucznia są niewidoczne dla innych użytkowników”
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Pierwszy wycinek z danymi ucznia: wprowadza pierwszą tabelę, reguły dostępu i drogę migracji z bazy lokalnej na produkcyjną (każdą migrację produkcyjną zatwierdza autor, a cofnięcie kodu nie cofa bazy). Stoi pierwszy, bo wszystkie pozostałe wycinki zapisują dane w zestawie.
- **Status:** done

### S-02: Wklejenie listy słówek z podglądem

- **Outcome:** uczeń może wkleić do zestawu listę w formacie „niemieckie ; polskie”, zobaczyć podgląd rozpoznanych i odrzuconych wierszy i zapisać rozpoznane słówka.
- **Change ID:** paste-word-list
- **PRD refs:** FR-007, FR-008; Guardrail „żaden wklejony wiersz nie znika po cichu”
- **Prerequisites:** S-01
- **Parallel with:** S-06, S-07
- **Blockers:** —
- **Unknowns:**
  - Co dzieje się z wierszem, który powtarza słówko już obecne w zestawie lub na tej samej liście? — Owner: autor. Block: no.
- **Risk:** Jedyna droga dodawania słówek w pierwszej wersji; błąd w rozpoznawaniu wierszy psuje materiał każdej późniejszej sesji.
- **Status:** done

### S-03: Pierwsza sesja powtórek

- **Outcome:** uczeń może odbyć sesję na zestawie: widzi polskie znaczenie, wpisuje słówko niemieckie, od razu widzi, czy odpowiedź była poprawna, a słówko dostaje termin kolejnej powtórki. Sesja zawiera powtórki zaplanowane na dziś i nowe słówka, na razie bez dziennego limitu.
- **Change ID:** first-review-session
- **PRD refs:** US-01, FR-011 (powtórki zaplanowane na dziś), FR-012, FR-013, FR-014; NFR „werdykt w czasie krótszym niż 1 s”; Guardrails „poprawna odpowiedź nie jest uznana za błąd” i „postęp i terminy powtórek nie giną między sesjami”
- **Prerequisites:** S-02
- **Parallel with:** S-06, S-07, S-08
- **Blockers:** —
- **Unknowns:**
  - Jak odpowiedź poprawna / błędna przekłada się na ocenę 0–5 wymaganą przez SM-2? — Owner: autor. Block: no.
  - Czy sesja obejmuje jeden zestaw, czy wszystkie zestawy ucznia? Roadmapa zakłada jeden zestaw, bo postęp jest liczony na zestaw. — Owner: autor. Block: no.
- **Risk:** Sedno produktu i najwięcej reguł naraz (tolerancja zapisu, SM-2, trwały zapis odpowiedzi łącznie z pierwszą odpowiedzią na słówko); wymaga automatycznego sprawdzania tych reguł, którego punkt bazowy nie ma. Zapis odpowiedzi musi wystarczyć regule „start” i „teraz” z `S-04`.
- **Status:** done

### S-04: Postęp zestawu „start” i „teraz”

- **Outcome:** uczeń może zobaczyć postęp zestawu jako dwie wartości: „start” i „teraz”, liczone tylko od słówek, na które już odpowiedział.
- **Change ID:** set-progress-start-now
- **PRD refs:** US-01, FR-015; Business Logic (reguła opanowania, „start”, „teraz”, mianownik)
- **Prerequisites:** S-03
- **Parallel with:** S-05, S-06, S-07, S-08
- **Blockers:** —
- **Unknowns:**
  - Co ekran pokazuje, zanim uczeń odpowie na jakiekolwiek słówko (pusty mianownik)? — Owner: autor. Block: no.
- **Risk:** Zamyka ścisłą ścieżkę i pierwsze kryterium sukcesu. Ekran liczy z kilku zapytań, a `infrastructure.md` wskazuje limit czasu procesora na żądanie jako ryzyko właśnie dla tego ekranu.
- **Status:** done

### S-05: Dzienna pula nowych słówek

- **Outcome:** uczeń może odbyć sesję złożoną z powtórek zaplanowanych na dziś i dziennej puli 10 nowych słówek; puli nie da się zmienić.
- **Change ID:** daily-new-word-pool
- **PRD refs:** US-01, FR-011 (dzienna pula nowych słówek)
- **Prerequisites:** S-03
- **Parallel with:** S-04, S-06, S-07, S-08
- **Blockers:** —
- **Unknowns:** — (rozstrzygnięte 2026-12-23: pula liczy się osobno dla każdego zestawu)
- **Risk:** Bez limitu duża lista trafia w całości do pierwszej sesji. Stoi po `S-03`, bo ogranicza sesję, która musi już działać.
- **Status:** done

### S-06: Ścieżka konta do zestawów

- **Outcome:** uczeń może sam zarejestrować się, zalogować i wylogować w Wortweg, a po zalogowaniu trafia do swoich zestawów.
- **Change ID:** account-path-to-sets
- **PRD refs:** FR-001, FR-002, FR-003; Access Control; Success Criteria „kursant sam przechodzi cały przepływ — od rejestracji po ekran postępu”
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-07, S-08
- **Blockers:** —
- **Unknowns:** — (rozstrzygnięte 2026-12-23: potwierdzenie adresu e-mail zostaje wyłączone, rejestracja od razu otwiera zestawy)
- **Risk:** Mechanika konta już działa (punkt bazowy), więc wycinek obejmuje tylko to, co kursant widzi po drodze: ekrany startera i przekierowania po rejestracji i logowaniu. Stoi po `S-01`, bo wcześniej nie ma dokąd prowadzić.
- **Status:** done

### S-07: Zmiana nazwy i usunięcie zestawu

- **Outcome:** uczeń może zmienić nazwę zestawu i usunąć zestaw.
- **Change ID:** rename-delete-set
- **PRD refs:** FR-005, FR-006
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-06, S-08
- **Blockers:** —
- **Unknowns:**
  - Czy usunięcie zestawu wymaga potwierdzenia? PRD odnotował zarzut „przypadkowe usunięcie kasuje postęp” i zostawił wymaganie bez zmian. — Owner: autor. Block: no.
- **Risk:** Poza ścisłą ścieżką, więc przy braku czasu idzie po niej. Usunięcie zestawu usuwa też jego słówka i odpowiedzi; im później powstaje, tym więcej tabel musi uwzględnić.
- **Status:** done

### S-08: Poprawienie i usunięcie słówka

- **Outcome:** uczeń może poprawić słówko i usunąć słówko z zestawu.
- **Change ID:** edit-delete-word
- **PRD refs:** FR-009, FR-010
- **Prerequisites:** S-02
- **Parallel with:** S-03, S-04, S-05, S-06, S-07
- **Blockers:** —
- **Unknowns:**
  - Czy poprawka słówka zachowuje historię odpowiedzi i termin powtórki? PRD odnotował zarzut „poprawka unieważnia historię odpowiedzi” bez rozstrzygnięcia. — Owner: autor. Block: no. Rozstrzygnięte 2026-12-23: tak, poprawka nie zmienia postępu ani terminu.
- **Risk:** Poza ścisłą ścieżką. Usunięcie słówka zmienia „start” i „teraz”; jeśli powstaje równolegle z `S-04`, oba plany muszą przyjąć tę samą regułę.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID              | Suggested issue title                                     | Ready for `/10x-plan` | Notes                          |
| ---------- | ---------------------- | --------------------------------------------------------- | --------------------- | ------------------------------ |
| S-01       | first-word-set         | Uczeń tworzy zestaw słówek i widzi listę swoich zestawów  | yes                   | Run `/10x-plan first-word-set` |
| S-02       | paste-word-list        | Uczeń wkleja listę słówek z podglądem wierszy             | no                    | Po `S-01`                      |
| S-03       | first-review-session   | Uczeń odbywa sesję powtórek z werdyktem i terminem SM-2   | no                    | Po `S-02`; gwiazda przewodnia  |
| S-04       | set-progress-start-now | Uczeń widzi postęp zestawu „start” i „teraz”              | no                    | Po `S-03`                      |
| S-05       | daily-new-word-pool    | Sesja z dzienną pulą nowych słówek                        | no                    | Po `S-03`                      |
| S-06       | account-path-to-sets   | Rejestracja, logowanie i wylogowanie prowadzą do zestawów | no                    | Po `S-01`                      |
| S-07       | rename-delete-set      | Uczeń zmienia nazwę zestawu i usuwa zestaw                | no                    | Po `S-01`                      |
| S-08       | edit-delete-word       | Uczeń poprawia i usuwa słówko                             | no                    | Po `S-02`                      |

## Open Roadmap Questions

1. **Ręczne resety haseł przy ok. 100 kontach** — bez odzyskiwania hasła obsługa spada na autora („ręczne resety haseł zjedzą mi czas”). Owner: autor. Block: —.
2. **Wielkość dziennej puli nowych słówek** — Rozstrzygnięte 2026-12-22: 10 nowych słówek dziennie, stała; uczeń nie zmienia jej w pierwszej wersji. Owner: autor. Block: —.
3. **Jaki jest szacunkowy ruch (target_scale.qps)?** — brak w notatkach wejściowych. Owner: autor. Block: —.
4. **Jaki jest szacunkowy wolumen danych (target_scale.data_volume)?** — brak w notatkach wejściowych. Owner: autor. Block: —.

## Parked

- **Odzyskiwanie hasła** — Why parked: PRD §Non-Goals; zapomniane hasło obsługuje autor ręcznie.
- **Wybór odpowiedzi z listy** — Why parked: PRD §Non-Goals; uczeń wpisuje słówko.
- **Przyciski ä/ö/ü/ß** — Why parked: PRD §Non-Goals; tolerowany jest zapis ae/oe/ue/ss.
- **Zestaw startowy** — Why parked: PRD §Non-Goals; uczeń pracuje na własnych listach.
- **Dobieranie kolejnych porcji słówek** — Why parked: PRD §Non-Goals.
- **Widok nauczyciela (postępy uczniów)** — Why parked: PRD §Non-Goals; druga wersja.
- **Własny algorytm powtórek** — Why parked: PRD §Non-Goals; terminy wyznacza SM-2.
- **Praca offline** — Why parked: PRD §Non-Goals.
- **Import z plików (PDF, arkusz, zdjęcie)** — Why parked: PRD §Non-Goals; jedyna droga to wklejenie tekstu.
- **Śledzenie błędów poza logami platformy** — Why parked: cel `speed` i ryzyko `time`; logi platformy wystarczają przy tej skali.
- **Przejście na nowszą wersję adaptera wdrożeniowego** — Why parked: `infrastructure.md` odkłada je na osobną zmianę po terminie.

## Milestone History

(Append-only. Carried forward verbatim into each successor milestone's roadmap; empty on the very first milestone.)

## Done

(Empty on first generation. `/10x-archive` appends an entry here — and flips that item's `Status` to `done` — when a change whose `Change ID` matches the item is archived.)

- **S-01: uczeń może utworzyć zestaw słówek i zobaczyć go na liście swoich zestawów; innego ucznia zestawy są dla niego niewidoczne.** — Archived 2026-12-22 → `context/archive/2026-12-22-first-word-set/`. Lesson: —.
- **S-02: uczeń może wkleić do zestawu listę w formacie „niemieckie ; polskie”, zobaczyć podgląd rozpoznanych i odrzuconych wierszy i zapisać rozpoznane słówka.** — Archived 2026-12-22 → `context/archive/2026-12-22-paste-word-list/`. Lesson: —.
- **S-03: uczeń może odbyć sesję na zestawie: widzi polskie znaczenie, wpisuje słówko niemieckie, od razu widzi, czy odpowiedź była poprawna, a słówko dostaje termin kolejnej powtórki. Sesja zawiera powtórki zaplanowane na dziś i nowe słówka, na razie bez dziennego limitu.** — Archived 2026-12-22 → `context/archive/2026-12-22-first-review-session/`. Lesson: —.
- **S-04: uczeń może zobaczyć postęp zestawu jako dwie wartości: „start” i „teraz”, liczone tylko od słówek, na które już odpowiedział.** — Archived 2026-12-23 → `context/archive/2026-12-22-set-progress-start-now/`. Lesson: —.
- **S-07: uczeń może zmienić nazwę zestawu i usunąć zestaw.** — Archived 2026-12-23 → `context/archive/2026-12-23-rename-delete-set/`. Lesson: —.
- **S-08: uczeń może poprawić słówko i usunąć słówko z zestawu.** — Archived 2026-12-23 → `context/archive/2026-12-23-edit-delete-word/`. Lesson: —.
- **S-06: uczeń może sam zarejestrować się, zalogować i wylogować w Wortweg, a po zalogowaniu trafia do swoich zestawów.** — Archived 2026-12-23 → `context/archive/2026-12-23-account-path-to-sets/`. Lesson: —.
- **S-05: uczeń może odbyć sesję złożoną z powtórek zaplanowanych na dziś i dziennej puli 10 nowych słówek; puli nie da się zmienić.** — Archived 2026-12-23 → `context/archive/2026-12-23-daily-new-word-pool/`. Lesson: —.
