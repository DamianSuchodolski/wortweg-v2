---
change_id: refactor-opportunities
title: Które problemy z analizy przepływu warto naprawić i w jakiej kolejności
status: impl_reviewed
created: 2026-12-23
updated: 2026-12-23
archived_at: null
---

## Notes

Punkt wyjścia: `context/changes/answer-flow-analysis/research.md`. Tamta analiza zapisuje dług techniczny, ta odpowiada, co z niego warto naprawić, w jakim kształcie i w jakiej kolejności.

Etapy: badanie, decyzja i plan, wdrożenie. Na etapie badania kod się nie zmienia i żadna decyzja nie zapada. Wybór należy do autora projektu.

**Wybór autora (2026-12-23): K1, wydzielenie oceny i SM-2 z `answer_word`.** Za tą opcją przemawia, że to najważniejsza reguła aplikacji i największe ryzyko z mapy projektu. Zmiana mieści się w jednej migracji i nie rusza stron ani uprawnień ucznia.
