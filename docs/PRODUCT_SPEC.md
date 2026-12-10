# Product Spec – LANGUAGE QUEST (MVP)

## Zielgruppe und Leitidee
Lernende zwischen 15 und 22 Jahren. Vokabellernen wird als Lernpfad mit Level-, Fortschritts- und Herausforderungslogik gestaltet, nicht als digitaler Karteikasten. Gamification dient der Selbststeuerung (Transparenz über Fortschritt), nicht der Sanktion: unterbrochene Serien werden nicht bestraft.

## Sprachen
`de`, `en`, `fr`, `es`, `ar` – jeweils als Ausgangs-, Ziel- und Oberflächensprache. Arabisch mit vollständiger RTL-Darstellung. Oberflächensprache und Lernsprachen sind voneinander unabhängig. Sprachsymbole statt Flaggen (Sprache ≠ Nationalstaat).

## Bereiche
| Bereich | Route | Kerninhalt |
|---|---|---|
| Dashboard | `#/` | XP, Level, Fortschritt, Serie, Tages-Challenge, nächste Lektion, zuletzt gelernte Wörter |
| Sprachen | `#/languages` | 5 Sprachkarten, Wahl von Ausgangs-/Zielsprache, Oberflächensprache |
| Knowledge Map | `#/map` | 3 Lernwelten, 10 Lektionen, 3 Boss Battles, Freischaltungszustände, Sterne |
| Lektion | `#/lesson/:id` | Einführung → Training → Übungen → Abschlusstest → Ergebnis → Wiederholung |
| Boss Battle | `#/boss/:worldId` | längerer, gemischter Test, Bonus-XP, schaltet nächste Welt frei |
| Wiederholung | `#/review` | fällige und unsichere Vokabeln (Spaced Repetition) |
| Survival | `#/survival` | 20 Fragen, 3 erlaubte Fehler, persönlicher Rekord |
| Erfolge | `#/achievements` | 10 Achievements |
| Einstellungen | `#/settings` | Export, Import, Zurücksetzen, Content-Qualität |

## Übungsformate
Multiple Choice, Schreibtest, Matching (Klick/Tastatur, kein Drag-and-drop-Zwang), Flashcards mit Selbsteinschätzung, Bildassoziation (lokale Piktogramme, sonst neutraler Platzhalter), Lückentext.

## Bewertung
Deterministische Bewertungs-Engine mit vier Kategorien: `correct`, `variant`, `partial`, `wrong`. Ähnliche Zeichenfolgen werden nie automatisch als richtig gewertet.

## Annahmen
- Lektionen sind sprachneutrale Vorlagen; jede Kombination Ausgangs-/Zielsprache (20 Paare) erhält dieselben 10 Lektionen.
- Vokabelfortschritt wird je Zielsprache geführt, Lektionsfortschritt je Sprachpaar.
- Alle Inhalte sind maschinell erstellt (`machine_drafted`) und linguistisch ungeprüft; dies wird in der Oberfläche ausgewiesen.
- Keine Konten, keine Server, kein Tracking; Daten nur im LocalStorage.
