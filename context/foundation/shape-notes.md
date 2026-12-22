---
project: "Wortweg"
context_type: greenfield
created: 2026-12-22
updated: 2026-12-22
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: "moment bólu"
      decision: "uczeń siada do nauki i nie wie, od czego zacząć; oraz przed lekcją lub sprawdzianem"
    - topic: "koszt dziś"
      decision: "powtarza wszystko po kolei; zapomina słówka, do których nie wraca; traci motywację, bo nie widzi postępu"
    - topic: "wgląd"
      decision: "gotowym narzędziom do fiszek brakuje porównania „start” i „teraz”"
    - topic: "zakres głównej persony"
      decision: "kursanci autora (konkretna grupa)"
    - topic: "identyfikator konta"
      decision: "adres e-mail + hasło"
    - topic: "kto może się zarejestrować"
      decision: "każdy, kto trafi na stronę"
    - topic: "zapomniane hasło (bez odzyskiwania w v1)"
      decision: "kursant zgłasza się do autora, który ręcznie ustawia nowe hasło"
    - topic: "niezalogowany na chronionej stronie"
      decision: "trafia na stronę logowania"
    - topic: "zakres MVP wobec 12 wieczorów"
      decision: "pełny zakres zostaje; autor świadomie przyjął koszt"
    - topic: "wylogowanie"
      decision: "dodane jako must-have (FR-003)"
    - topic: "Sokrates: logowanie hasłem bez odzyskiwania"
      decision: "FR zostaje; ryzyko ręcznych resetów haseł zapisane w Open Questions"
    - topic: "mianownik odsetków „start” i „teraz”"
      decision: "tylko słówka, na które uczeń już odpowiedział"
    - topic: "reguła przy skali ×100"
      decision: "potrzebne byłoby porównanie w grupie"
    - topic: "dodatkowe non-goals"
      decision: "import z plików (PDF, arkusz, zdjęcie)"
  frs_drafted: 15
  quality_check_status: accepted
---

# Wortweg — shape notes

## Seed idea (dosłownie)

Projekt: Wortweg — mały trener słownictwa niemieckiego (aplikacja webowa).

Problem: uczeń (moi kursanci) uczy się słówek z kartek i dokumentów, bez planu. Nie wie, co powtarzać, nie widzi postępu, a słówka ma rozproszone. Gotowym fiszkom brakuje pracy na własnym materiale ucznia i porównania „gdzie zacząłem i gdzie jestem teraz”. Dodatkowo buduję to, żeby nauczyć się pracy z agentami AI.

Użytkownik: uczeń uczący się niemieckiego z własnych list słówek. Jedna rola w pierwszej wersji. Widok nauczyciela (postępy uczniów) — dopiero w drugiej wersji.

Pierwsza wersja (minimum):
1. Konto: rejestracja i logowanie hasłem. Dane ucznia niewidoczne dla innych.
2. Zestawy słówek: tworzenie, zmiana nazwy, usuwanie; dodawanie słówek przez wklejenie listy w jednym formacie („niemieckie ; polskie”, jedno słówko w wierszu) z podglądem rozpoznanych i odrzuconych wierszy; poprawianie i usuwanie słówek.
3. Sesja powtórek: powtórki zaplanowane na dziś + dzienna pula nowych słówek. Uczeń widzi polskie znaczenie i wpisuje słówko niemieckie. Wielkość liter, spacje i zapis ae/oe/ue/ss są tolerowane. Po odpowiedzi widzi, czy była poprawna, a aplikacja wyznacza termin kolejnej powtórki gotową metodą SM-2.
4. Postęp zestawu: opanowanie „teraz” i punkt „start”.

Reguła biznesowa: słówko jest opanowane, gdy następna powtórka jest odłożona o co najmniej 7 dni albo gdy pierwsza odpowiedź była poprawna i od tamtej pory nie było błędu. „Start” to odsetek słówek z poprawną pierwszą odpowiedzią (ustala się stopniowo, bez testu wstępnego). „Teraz” to odsetek opanowanych słówek; nie spada poniżej „startu” bez błędu ucznia.

Poza pierwszą wersją: odzyskiwanie hasła, wybór odpowiedzi z listy, przyciski ä/ö/ü/ß, zestaw startowy, dobieranie kolejnych porcji słówek, widok nauczyciela, własny algorytm powtórek, praca offline.

Skala: od kilkudziesięciu do stu użytkowników. Budżet: praca po godzinach, ok. 12 wieczorów; twardy termin 10.01.2027.

## Vision & Problem Statement

- **Ból:** uczeń uczy się słówek z kartek i dokumentów, bez planu. Słówka ma rozproszone, nie wie, co powtarzać, i nie widzi postępu.
- **Moment:** gdy siada do nauki i nie wie, od czego zacząć; oraz przed lekcją lub sprawdzianem.
- **Koszt dziś:** powtarza wszystko po kolei (także to, co już umie); zapomina słówka, do których nie wraca; traci motywację, bo nie widzi postępu.
- **Wgląd:** gotowym fiszkom brakuje pracy na własnym materiale ucznia i porównania „gdzie zacząłem i gdzie jestem teraz”. Zapytany, co nie działa mimo możliwości wgrania własnych list do gotowych narzędzi, autor wskazał: brak porównania „start” i „teraz”.
- **Cel dodatkowy autora:** nauczyć się pracy z agentami AI.
- **Notatka o skali:** przy 100 razy większej liczbie użytkowników reguła opanowania wymagałaby porównania w grupie (widok nauczyciela lub grupy).

## User & Persona

- **Główna persona:** uczeń uczący się niemieckiego z własnych list słówek — kursanci autora (konkretna, znana grupa).
- **Moment sięgnięcia po produkt:** siada do nauki słówek; zbliża się lekcja lub sprawdzian.
- Jedna rola w pierwszej wersji.

### Secondary persona
- Nauczyciel (widok postępów uczniów) — dopiero w drugiej wersji; poza pierwszą wersją.

## Access Control

- **Model:** logowanie — adres e-mail + hasło. Rejestracja otwarta: konto może założyć każdy, kto trafi na stronę.
- **Role:** jedna rola (uczeń); model płaski. Rola nauczyciela dopiero w drugiej wersji.
- **Separacja danych:** dane ucznia (zestawy, słówka, postęp) są niewidoczne dla innych użytkowników.
- **Niezalogowany na chronionej stronie:** trafia na stronę logowania.
- **Zapomniane hasło:** samodzielne odzyskiwanie hasła jest poza pierwszą wersją; kursant zgłasza się do autora, który ręcznie ustawia nowe hasło (dane ucznia zostają).

## Success Criteria

### Primary
- Kursant sam przechodzi cały przepływ — od rejestracji po ekran postępu — bez pomocy autora.
- Po kilku sesjach „teraz” jest wyżej niż „start”.

### Secondary
- Autor nauczył się pracy z agentami AI.

### Guardrails
- Dane ucznia są niewidoczne dla innych użytkowników.
- Poprawna odpowiedź nie jest uznana za błąd (tolerancja wielkości liter, spacji i zapisu ae/oe/ue/ss działa zawsze).
- Postęp i terminy powtórek nie giną między sesjami.
- Żaden wklejony wiersz nie znika po cichu — każdy jest albo rozpoznany, albo pokazany jako odrzucony.

## MVP flow (najmniejszy kompletny przepływ)

1. Uczeń rejestruje się e-mailem i hasłem, loguje się.
2. Tworzy zestaw słówek.
3. Wkleja listę „niemieckie ; polskie”, widzi podgląd rozpoznanych i odrzuconych wierszy, zatwierdza.
4. Zaczyna sesję: powtórki na dziś + dzienna pula nowych słówek.
5. Widzi polskie znaczenie, wpisuje słówko niemieckie.
6. Widzi, czy odpowiedź była poprawna; aplikacja wyznacza termin kolejnej powtórki.
7. Ogląda postęp zestawu: „start” i „teraz”.

## Timeline budget

- mvp_weeks: 3 (ok. 12 wieczorów pracy po godzinach)
- hard_deadline: 2027-01-10
- after_hours_only: true

## Timeline acknowledgment

Acknowledged on 2026-12-22: przepływ ma 7 kroków plus zarządzanie zestawami i słówkami; autor został przy pełnym zakresie i świadomie przyjął, że wymaga to wszystkich ok. 12 wieczorów bez poślizgu i nie zostawia zapasu przed twardym terminem 2027-01-10.

## Functional Requirements

### Konto
- FR-001: Uczeń can zarejestrować konto adresem e-mail i hasłem. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „konta mogę założyć kursantom ręcznie”; „otwarta rejestracja wpuści obcych”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-002: Uczeń can zalogować się adresem e-mail i hasłem. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „ręczne resety haseł zjedzą mi czas”; „hasło to bariera dla kursanta”. Rozstrzygnięcie: FR zostaje; autor uznał za najmocniejszy kontrargument „ręczne resety haseł zjedzą mi czas” (ok. 100 kont bez odzyskiwania hasła) — zapisane w Open Questions.
- FR-003: Uczeń can wylogować się. Priority: must-have
  > Socrates: FR dodany w trakcie rundy na wyraźną decyzję autora (nie było go w opisie zalążkowym); priorytet must-have wybrany przez autora.

### Zestawy
- FR-004: Uczeń can utworzyć zestaw słówek. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „jeden domyślny zestaw wystarczy”; „zestawy rozproszą powtórki”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-005: Uczeń can zmienić nazwę zestawu. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „wystarczy usunąć i utworzyć ponownie”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-006: Uczeń can usunąć zestaw. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „przypadkowe usunięcie kasuje postęp”; „w v1 nikt nie musi usuwać”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.

### Słówka
- FR-007: Uczeń can dodać słówka do zestawu, wklejając listę w jednym formacie („niemieckie ; polskie”, jedno słówko w wierszu). Priority: must-have
  > Socrates: Rozważono kontrargumenty: „sztywny format odrzuci listy kursantów”; „brak dodania jednego słówka”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-008: Uczeń can zobaczyć podgląd rozpoznanych i odrzuconych wierszy wklejonej listy. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „wystarczy komunikat po dodaniu”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-009: Uczeń can poprawić słówko. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „poprawka unieważnia historię odpowiedzi”; „wystarczy usunąć i wkleić ponownie”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-010: Uczeń can usunąć słówko. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „usunięcie zmienia »start« i »teraz«”; „uczeń usunie trudne słówka”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.

### Sesja powtórek
- FR-011: Uczeń can odbyć sesję złożoną z powtórek zaplanowanych na dziś i dziennej puli nowych słówek. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „pula blokuje naukę przed sprawdzianem”; „niejasne: jeden zestaw czy wszystkie”; „niejasna wielkość puli”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-012: Uczeń can zobaczyć polskie znaczenie i wpisać słówko niemieckie; wielkość liter, spacje i zapis ae/oe/ue/ss są tolerowane. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „rodzajniki i synonimy dadzą fałszywe błędy”; „tolerancja ae/oe/ue utrwala złą pisownię”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-013: Uczeń can po każdej odpowiedzi zobaczyć, czy była poprawna. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „sam werdykt nie uczy”; „literówka jako pełny błąd zniechęca”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.
- FR-014: System can po każdej odpowiedzi wyznaczyć termin kolejnej powtórki słówka gotową metodą SM-2. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „SM-2 wymaga oceny 0–5, tu jest dobrze/źle”; „długie odstępy nie pomogą przed sprawdzianem”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.

### Postęp
- FR-015: Uczeń can zobaczyć postęp zestawu: opanowanie „teraz” i punkt „start”. Priority: must-have
  > Socrates: Rozważono kontrargumenty: „»start« na początku jest niestabilny”; „postęp tylko per zestaw”. Rozstrzygnięcie: brak kontrargumentu; zostaje tak, jak zapisany.

## User Stories

### US-01: Uczeń odbywa sesję powtórek

- **Given** zalogowany uczeń z zestawem, w którym są powtórki zaplanowane na dziś lub nowe słówka
- **When** zaczyna sesję, widzi polskie znaczenie i wpisuje słówko niemieckie
- **Then** widzi, czy odpowiedź była poprawna, a słówko dostaje termin kolejnej powtórki

#### Acceptance Criteria
- Sesja zawiera powtórki zaplanowane na dziś i dzienną pulę nowych słówek.
- Różnice w wielkości liter, spacjach i zapisie ae/oe/ue/ss nie czynią odpowiedzi błędną.
- Po sesji postęp zestawu pokazuje „teraz” i „start”.

## Business Logic

Słówko jest opanowane, gdy następna powtórka jest odłożona o co najmniej 7 dni albo gdy pierwsza odpowiedź była poprawna i od tamtej pory nie było błędu.

„Start” to odsetek słówek z poprawną pierwszą odpowiedzią; ustala się stopniowo, bez testu wstępnego. „Teraz” to odsetek opanowanych słówek; nie spada poniżej „startu” bez błędu ucznia.

Oba odsetki liczone są tylko od słówek, na które uczeń już odpowiedział — słówka jeszcze niewidziane nie wchodzą do mianownika.

Dane wejściowe reguły to odpowiedzi ucznia w sesjach powtórek (poprawna / błędna, w tym pierwsza odpowiedź na dane słówko) oraz termin kolejnej powtórki wyznaczony gotową metodą SM-2. Uczeń spotyka regułę na ekranie postępu zestawu jako dwie wartości: „start” i „teraz”.

## Non-Functional Requirements

- Uczeń widzi werdykt (poprawna / błędna) w czasie krótszym niż 1 s od zatwierdzenia odpowiedzi.
- Produkt jest używalny na telefonie i na komputerze, w aktualnych wersjach popularnych przeglądarek.

## Non-Goals

- Odzyskiwanie hasła — poza pierwszą wersją (z opisu autora); zapomniane hasło obsługuje autor ręcznie.
- Wybór odpowiedzi z listy — poza pierwszą wersją (z opisu autora); uczeń wpisuje słówko.
- Przyciski ä/ö/ü/ß — poza pierwszą wersją (z opisu autora); tolerowany jest zapis ae/oe/ue/ss.
- Zestaw startowy — poza pierwszą wersją (z opisu autora); uczeń pracuje na własnych listach.
- Dobieranie kolejnych porcji słówek — poza pierwszą wersją (z opisu autora).
- Widok nauczyciela (postępy uczniów) — dopiero w drugiej wersji; pierwsza wersja ma jedną rolę.
- Własny algorytm powtórek — poza pierwszą wersją (z opisu autora); terminy wyznacza gotowa metoda SM-2.
- Praca offline — poza pierwszą wersją (z opisu autora).
- Import z plików (PDF, arkusz, zdjęcie) — wykluczone przez autora w fazie 6; jedyna droga dodawania słówek to wklejenie tekstu.

## Product framing

- product_type: web-app
- target_scale.users: medium (od kilkudziesięciu do stu użytkowników)
- timeline_budget: mvp_weeks 3, hard_deadline 2027-01-10, after_hours_only true

## Open Questions

1. **Ręczne resety haseł przy ok. 100 kontach** — bez odzyskiwania hasła obsługa spada na autora („ręczne resety haseł zjedzą mi czas”). Owner: autor.
2. **Wielkość dziennej puli nowych słówek** — nie ustalono, ile nowych słówek dziennie trafia do sesji i czy uczeń może to zmienić. Owner: autor.

## Quality cross-check

Wszystkie elementy obecne: Access Control, Business Logic (reguła w jednym zdaniu), artefakty projektu, potwierdzenie kosztu harmonogramu, Non-Goals. Brak luk.
