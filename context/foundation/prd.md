---
project: "Wortweg"
version: 1
status: draft
created: 2026-12-22
context_type: greenfield
product_type: web-app
target_scale:
  users: medium
  qps: "# TODO: target_scale.qps — see Open Questions"
  data_volume: "# TODO: target_scale.data_volume — see Open Questions"
timeline_budget:
  mvp_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
---

# Wortweg — PRD

## Vision & Problem Statement

Uczeń uczący się niemieckiego (kursanci autora) uczy się słówek z kartek i dokumentów, bez planu. Słówka ma rozproszone, nie wie, co powtarzać, i nie widzi postępu. Odczuwa to, gdy siada do nauki i nie wie, od czego zacząć, oraz przed lekcją lub sprawdzianem. Dziś powtarza wszystko po kolei (także to, co już umie), zapomina słówka, do których nie wraca, i traci motywację, bo nie widzi postępu.

Gotowym fiszkom brakuje pracy na własnym materiale ucznia i porównania „gdzie zacząłem i gdzie jestem teraz”; nawet gdy pozwalają wgrać własne listy, nie pokazują porównania „start” i „teraz”. Wortweg to mały trener słownictwa niemieckiego, który pracuje na listach ucznia i pokazuje oba punkty. Przy 100 razy większej liczbie użytkowników reguła opanowania wymagałaby porównania w grupie (widok nauczyciela lub grupy). Cel dodatkowy autora: nauczyć się pracy z agentami AI.

## User & Persona

- **Główna persona:** uczeń uczący się niemieckiego z własnych list słówek — kursanci autora (konkretna, znana grupa).
- **Moment sięgnięcia po produkt:** siada do nauki słówek; zbliża się lekcja lub sprawdzian.
- Jedna rola w pierwszej wersji.

### Secondary persona

- Nauczyciel (widok postępów uczniów) — dopiero w drugiej wersji; poza pierwszą wersją.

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

## User Stories

### US-01: Uczeń odbywa sesję powtórek

- **Given** zalogowany uczeń z zestawem, w którym są powtórki zaplanowane na dziś lub nowe słówka
- **When** zaczyna sesję, widzi polskie znaczenie i wpisuje słówko niemieckie
- **Then** widzi, czy odpowiedź była poprawna, a słówko dostaje termin kolejnej powtórki

#### Acceptance Criteria

- Sesja zawiera powtórki zaplanowane na dziś i dzienną pulę nowych słówek.
- Różnice w wielkości liter, spacjach i zapisie ae/oe/ue/ss nie czynią odpowiedzi błędną.
- Po sesji postęp zestawu pokazuje „teraz” i „start”.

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

## Non-Functional Requirements

- Uczeń widzi werdykt (poprawna / błędna) w czasie krótszym niż 1 s od zatwierdzenia odpowiedzi.
- Produkt jest używalny na telefonie i na komputerze, w aktualnych wersjach popularnych przeglądarek.

## Business Logic

Słówko jest opanowane, gdy następna powtórka jest odłożona o co najmniej 7 dni albo gdy pierwsza odpowiedź była poprawna i od tamtej pory nie było błędu.

„Start” to odsetek słówek z poprawną pierwszą odpowiedzią; ustala się stopniowo, bez testu wstępnego. „Teraz” to odsetek opanowanych słówek; nie spada poniżej „startu” bez błędu ucznia.

Oba odsetki liczone są tylko od słówek, na które uczeń już odpowiedział — słówka jeszcze niewidziane nie wchodzą do mianownika.

Dane wejściowe reguły to odpowiedzi ucznia w sesjach powtórek (poprawna / błędna, w tym pierwsza odpowiedź na dane słówko) oraz termin kolejnej powtórki wyznaczony gotową metodą SM-2. Uczeń spotyka regułę na ekranie postępu zestawu jako dwie wartości: „start” i „teraz”.

## Access Control

- **Model:** logowanie — adres e-mail + hasło. Rejestracja otwarta: konto może założyć każdy, kto trafi na stronę.
- **Role:** jedna rola (uczeń); model płaski. Rola nauczyciela dopiero w drugiej wersji.
- **Separacja danych:** dane ucznia (zestawy, słówka, postęp) są niewidoczne dla innych użytkowników.
- **Niezalogowany na chronionej stronie:** trafia na stronę logowania.
- **Zapomniane hasło:** samodzielne odzyskiwanie hasła jest poza pierwszą wersją; kursant zgłasza się do autora, który ręcznie ustawia nowe hasło (dane ucznia zostają).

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

## Open Questions

1. **Ręczne resety haseł przy ok. 100 kontach** — bez odzyskiwania hasła obsługa spada na autora („ręczne resety haseł zjedzą mi czas”). Owner: autor.
2. **Wielkość dziennej puli nowych słówek** — rozstrzygnięte 2026-12-23: 10 nowych słówek dziennie, osobno dla każdego zestawu; uczeń nie może tego zmienić. Owner: autor.
3. **Jaki jest szacunkowy ruch (target_scale.qps)?** — brak w notatkach wejściowych. Owner: autor.
4. **Jaki jest szacunkowy wolumen danych (target_scale.data_volume)?** — brak w notatkach wejściowych. Owner: autor.
