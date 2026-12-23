# Słownik domeny

Krótka ściąga dla ludzi i agentów. Źródła i dowody są w `01-domain-distillation.md`.

| Termin              | Co znaczy                                                     | W kodzie                          | Nie myl z                                       |
| ------------------- | ------------------------------------------------------------- | --------------------------------- | ----------------------------------------------- |
| Uczeń               | Osoba z kontem; widzi tylko swoje dane                        | `user_id`                         | rolą nauczyciela (nie istnieje)                 |
| Zestaw              | Nazwana lista słówek jednego ucznia                           | `word_sets`, `WordSet`            | sesją                                           |
| Słówko              | Para: niemieckie i polskie                                    | `words`, `Word`                   | wierszem wklejonej listy                        |
| Wiersz listy        | Linia wklejonego tekstu: rozpoznana albo odrzucona z powodem  | `RecognizedLine`, `RejectedLine`  | zapisanym słówkiem                              |
| Nauka słówka        | Stan jednego słówka: termin, odstęp, seria, błędy             | `word_progress`                   | postępem zestawu                                |
| Odpowiedź           | To, co wpisał uczeń, wraz z oceną; nie zmienia się po zapisie | `word_answers`                    | nauką słówka                                    |
| Jakość              | Ocena odpowiedzi: 5 dokładna, 4 dzięki ae/oe/ue/ss, 2 błędna  | `quality`                         | werdyktem (poprawna albo błędna)                |
| Powtórka na dziś    | Słówko, którego termin minął albo jest dzisiaj                | `due_on`, `due_count`             | `repetitions`: serią poprawnych odpowiedzi      |
| Nowe słówko         | Słówko bez żadnej odpowiedzi                                  | brak wiersza w `word_progress`    | `new_count`: ile z nich zostało na dziś         |
| Dzienna pula        | Najwyżej 10 nowych słówek dziennie z zestawu                  | `session_next`                    | limitem powtórek (nie istnieje)                 |
| Dzień               | Data w Polsce                                                 | `Europe/Warsaw`                   | datą serwera (UTC)                              |
| Powtórzone wysłanie | Ta sama odpowiedź wysłana drugi raz; nic nie zmienia          | `answer_count`, `applied = false` | powtórką                                        |
| Start               | Odsetek słówek z poprawną pierwszą odpowiedzią                | `start_count`                     | wynikiem z pierwszego dnia                      |
| Teraz               | Odsetek opanowanych słówek                                    | `now_count`                       | wynikiem ostatniej sesji                        |
| Opanowane           | Odstęp co najmniej 7 dni albo ani jednego błędu               | warunek w `set_progress`          | słówkiem, na które dziś odpowiedziano poprawnie |
