# Architektur

## Entscheidungen
| Thema | Entscheidung | Begründung |
|---|---|---|
| Framework | Vanilla JS (ES Modules) | Vorgabe; geringe Bundle-Größe |
| Build | Vite, `base: './'` | relative Pfade funktionieren lokal und unter jedem GitHub-Pages-Unterpfad |
| Routing | Hash-Router (`#/…`) | keine Server-Rewrites auf GitHub Pages nötig |
| Daten | JSON in `/data`, per ES-Import gebündelt | getrennt vom Code, offline nach initialem Laden, kein Fetch-Pfadproblem |
| UI-Texte | `/i18n/*.json`, je Sprache lazy geladen | Oberflächensprache unabhängig, kleine Startlast |
| Rendering | eigener `h()`-Helfer (DOM-API, `textContent`) | kein `innerHTML` mit Daten → kein XSS über Import/LocalStorage |
| Zustand | zentraler Store + Progress-Engine | ein Ort für Persistenz, Validierung, Migration |
| Persistenz | LocalStorage, Schema-Version, Migrationen | Vorgabe; nicht vertrauenswürdig → Sanitizer |

## Schichten
```
data/, i18n/            Wissensbasis und UI-Texte (JSON)
src/engine/             reine Geschäftslogik, DOM-frei, voll unit-testbar
src/utils/              Normalisierung, Datum, Validierung, Zufall
src/app/                Bootstrapping, Router, Store
src/components/         wiederverwendbare DOM-Bausteine
src/features/*          Ansichten (Dashboard, Map, Lektion, Quiz …)
src/styles/             CSS-Variablen, logische Properties, RTL
```

## Engines
- `answer-evaluator` – Bewertung von Eingaben und Auswahlantworten
- `question-factory` – erzeugt Übungsfragen inkl. Distraktoren derselben Kategorie
- `lesson-engine` – Phasenablauf, Schutz gegen Mehrfachwertung
- `xp-engine` – XP-Regeln, Levelberechnung
- `review-engine` – Leitner-artiges Spaced-Repetition-System
- `unlock-engine` – konfigurierbare Freischaltung von Lektionen/Bossen
- `achievement-engine`, `challenge-engine`, `streak` – Gamification
- `progress-engine` – Aggregation aller Ereignisse in den Spielstand
- `storage-engine` – Laden, Validieren, Migrieren, Export/Import

## Datenfluss
Ansicht → `lesson-engine` (Antwort) → `answer-evaluator` → Ereignis → `progress-engine` (XP, Vokabelstatus, Statistik, Challenges, Achievements) → `storage-engine` → Store-Benachrichtigung → Ansicht.
