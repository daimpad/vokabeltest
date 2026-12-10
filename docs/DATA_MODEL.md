# Datenmodell

## Wissensbasis (`/data`)
| Datei | Inhalt |
|---|---|
| `languages.json` | Code, Endonym, Schreibrichtung, Artikelsystem |
| `vocabulary.json` | Vokabeldatensätze (sprachübergreifend verknüpft) |
| `lessons.json` | Lernwelten, Lektionsvorlagen, Freischaltungsregeln |
| `level-system.json` | Level-Tabelle und XP-Regeln |
| `achievements.json` | Achievements mit deklarativen Bedingungen |
| `challenges.json` | Pool der Tages-Challenges |
| `review-config.json` | Spaced-Repetition-Intervalle |
| `content-metadata.json` | Version, Lizenz, Review-Status-Definitionen |

## Vokabel
```json
{
  "id": "food_001",
  "topic": "food",
  "difficulty": "A1",
  "wordType": "noun",
  "translations": { "de": ["Apfel"], "en": ["apple"], "fr": ["pomme"], "es": ["manzana"], "ar": ["تفاحة"] },
  "acceptedVariants": { "en": ["…"] },
  "grammar": { "de": { "gender": "m", "article": "der" }, "fr": { "gender": "f", "article": "la" } },
  "exampleSentences": { "fr": "Je mange une {{pomme}}." },
  "notes": { "de": "…" },
  "lessonIds": ["l04_food"],
  "image": "🍎",
  "tags": [],
  "review": { "status": "machine_drafted", "flags": [] }
}
```
- `translations[lang][0]` ist die Hauptform (ohne Artikel); weitere Einträge sind gleichwertige Übersetzungen.
- `acceptedVariants` werden als „akzeptierte Variante“ gewertet (z. B. britische Schreibung).
- `{{…}}` markiert im Beispielsatz die Lücke für den Lückentext.
- `review.status`: `machine_drafted` (alle) – zusätzlich `needs_review` in `flags`, wenn Mehrdeutigkeit oder Registerfragen bestehen.
- Mehrdeutige Wörter erhalten getrennte IDs.

## Spielstand (LocalStorage `language-quest:progress`)
`schemaVersion`, `settings` (uiLang, sourceLang, targetLang), `xp`, `level`, `lessons[pair][lessonId]`, `bosses[pair][worldId]`, `vocab[targetLang][vocabId]` (box, status, correct, wrong, due), `stats`, `achievements`, `streak`, `daily`, `records`, `recent`, `lastActivity`.
Paar-Schlüssel: `de>fr`. Import/Export als JSON mit Kennung `app: "language-quest"`.
