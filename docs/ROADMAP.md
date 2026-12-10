# Roadmap

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Repository-Analyse, Planung, Projektstruktur | erledigt |
| 2 | Wissensbasis, Validierung, Content-Report | offen |
| 3 | Engines (Bewertung, Fortschritt, XP, Review, Gamification) | offen |
| 4 | Benutzeroberfläche, Übungsformate, RTL | offen |
| 5 | Unit-, Integrations-, E2E-Tests | offen |
| 6 | CI, GitHub-Pages-Deployment, README | offen |

## Repository-Ausgangslage (Phase 1)
- Ein Commit, eine Datei: `.github/workflows/static.yml` (lädt das gesamte Repository ungebaut zu GitHub Pages hoch).
- Entscheidung: wird durch `deploy.yml` (Vite-Build) ersetzt, da ein ungebautes Vite-Projekt nicht lauffähig wäre.

## Risiken
- Linguistische Qualität: Inhalte ungeprüft → transparente Kennzeichnung, Muttersprachler-Review nötig.
- Bildassoziation: Piktogramme (Emoji) hängen von Systemschriften ab.
- Firefox/WebKit lokal nicht installiert → Cross-Browser-Lauf nur in CI.

## Nach dem MVP
Muttersprachliches Review, Audio (lokal), Service Worker für echtes Offline-Caching, weitere Themen und Niveaustufen, Lehrkraft-Export.
