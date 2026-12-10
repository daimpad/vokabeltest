# Teststrategie

| Ebene | Werkzeug | Ort | Inhalt |
|---|---|---|---|
| Datenqualität | Node-Skript + Vitest | `scripts/validate-data.mjs`, `tests/unit/data-validation.test.js` | IDs, Sprachcodes, Referenzen, Übersetzungen, Lücken-Marker, Level/Achievements |
| Unit | Vitest | `tests/unit` | Normalisierung, Bewertung (inkl. Akzente, Arabisch), XP/Level, Achievements, Review, Challenges, Streak, Freischaltung, Storage, Import/Export |
| Integration | Vitest (In-Memory-Storage) | `tests/integration` | vollständiger Lernzyklus, Persistenz und Wiederherstellung |
| E2E | Playwright | `tests/e2e` | 15 Szenarien (Start, Sprache, Lektion, Formate, XP, Reload, RTL, Export/Import/Reset) |
| Cross-Browser | Playwright-Projekte | `playwright.config.js` | Chromium, Firefox, WebKit (in CI) |

Grundsätze: Engines sind DOM-frei und deterministisch (injizierbarer Zufall und Datum). E2E-Tests lesen Antworten aus der Wissensbasis über `data-vocab-id`. Ein grüner Test ersetzt keine linguistische Prüfung.
