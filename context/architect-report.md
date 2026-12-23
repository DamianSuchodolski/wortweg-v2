# Raport architekta: Wortweg

Autor: Damian Suchodolski, praca z agentem AI (Claude). Stan na 2026-12-23, kod `ab98907`.

## 1. Projekt

Jeden projekt: [Wortweg](https://github.com/DamianSuchodolski/wortweg-v2), aplikacja do nauki niemieckich słówek z własnych list ucznia. Pokazuje, od czego uczeń zaczął („start”) i co umie dziś („teraz”). Działa na Astro, Cloudflare Workers i Supabase. Produkcja: https://wortweg-v2.wortweg.workers.dev.

To mały i młody projekt: 43 pliki w `src/`, 8 migracji, 78 commitów z dwóch dni i jeden autor. Wszystkie artefakty dotyczą tego repozytorium.

## 2. Mapa projektu

Artefakt: `context/map/repo-map.md`.

- **Najważniejsze reguły są w bazie**, a nie w TypeScript: ocena odpowiedzi, termin powtórki, dzienna pula, postęp i dostęp do danych.
- **Najdroższych powiązań nie widać w importach.** Strona sesji i funkcja w bazie muszą się zgadzać, a kompilator pilnuje tylko nazw i typów.
- **Cztery strefy ryzyka:** zapis odpowiedzi, wklejanie listy, izolacja danych uczniów i wdrażanie na produkcję.
- **Powody decyzji są w planach** w `context/archive/`, bo większość commitów powstała z AI.

## 3. Analiza przepływu (stan przed refaktorem)

Artefakt: `context/changes/answer-flow-analysis/research.md`. Wybrałem zapis odpowiedzi, bo to strefa największego ryzyka.

Formularz trafia do strony sesji, ta woła funkcję `answer_word`. Funkcja sprawdza ucznia, ocenia odpowiedź, liczy termin i zapisuje wynik w jednej transakcji. Podwójne kliknięcie nie liczy się dwa razy.

**Dług techniczny:**

- Jedna funkcja robi cztery rzeczy, więc poprawka jednej reguły wymaga skopiowania całości.
- Termin i dzienną pulę sprawdza pytanie, a zapis odpowiedzi już nie. Potwierdziła to próba na lokalnej bazie.
- Nie ma testu powrotu następnego dnia ani dwóch odpowiedzi w tej samej chwili.

Osiem twierdzeń o budowie kodu sprawdzono narzędziem ast-grep i wyszukiwaniem. Jedno okazało się błędne (postęp pokazują trzy strony, nie dwie) i zostało poprawione.

## 4. Plan refaktoryzacji

Artefakty: `context/changes/refactor-opportunities/` (`research.md`, `plan.md`, `plan-brief.md`, `reviews/plan-review.md`).

| Miejsce | Refaktor                                     | Decyzja                                |
| ------- | -------------------------------------------- | -------------------------------------- |
| 1       | Wydzielić ocenę i SM-2 z `answer_word`       | **wybrany, zaplanowany i wdrożony**    |
| 2       | Wyjąć logikę wklejania ze strony zestawu     | później, razem z testami jednostkowymi |
| 3       | Przenieść `getWordSet` do właściwego serwisu | przy okazji innej pracy                |

Plan ma trzy fazy: test obecnego zachowania, migracja z dwiema małymi funkcjami, wydanie. Przegląd planu dał trzy uwagi, wszystkie poprawione.

Refaktor jest wdrożony. Ocenę liczy `answer_quality`, termin `sm2_next`, a `answer_word` pilnuje dostępu i zapisu. Osobny agent porównał starą i nową funkcję na 6000 wywołań i nie znalazł różnic. Wskazał dwie słabości testów, obie poprawione (`reviews/impl-review.md`).

## 5. Domena

Artefakty: `context/domain/` (`01-domain-distillation.md`, `glossary.md`, `02-invariant-aggregate-refactor.md`, `03-anti-corruption-layer.md`).

- **Rdzeń:** postęp „start” i „teraz”, plan nauki oraz ocena odpowiedzi. Konta, logowanie i sam wzór SM-2 to gotowe klocki.
- **Mylące słowo:** „powtórka” znaczy w kodzie trzy różne rzeczy. Słownik je rozdziela.
- **Najważniejsza reguła do wzmocnienia:** uczeń ćwiczy tylko to, co jest na dziś. Projekt opisuje jedno miejsce, z którego skorzystają pytanie i zapis.
- **Zależność od Supabase:** zna go 19 plików. Zalecany jest dziś tylko pierwszy krok, czyli tworzenie klienta w jednym miejscu.

## 6. Decyzje, które należą do mnie

**Podjęte:**

1. Pierwszy refaktor to ocena i SM-2, bo to najważniejsza reguła aplikacji i największe ryzyko z mapy.
2. Dzienna pula to 10 nowych słówek, osobno dla każdego zestawu.

**Otwarte:**

1. Czy uczeń ma móc ćwiczyć przed terminem, na przykład przed sprawdzianem? Od tego zależy, czy zapis ma odrzucać takie odpowiedzi.
2. Co pokazać, gdy dwa słówka w zestawie mają to samo polskie znaczenie?

## 7. Ograniczenia

- Dwa dni historii to za mało na wnioski o trendach.
- Dowody zebrał jeden agent zamiast kilku niezależnych, bo repozytorium jest małe. Przegląd planu zrobił ten sam agent, a przegląd wdrożenia osobny.
- Zachowanie funkcji sprawdzono na lokalnej bazie, a nie na produkcji.
