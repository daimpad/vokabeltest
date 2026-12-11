# Bekannte Probleme und Einschränkungen

## Inhalte
- **Alle 120 Vokabeln sind linguistisch ungeprüft** (`machine_drafted`); 12 davon zusätzlich `needs_review`. Siehe `docs/CONTENT_QUALITY.md`.
- Hinweise (`notes`) zu Wörtern liegen nur auf Deutsch vor, unabhängig von der Oberflächensprache.
- Generisches Maskulinum bei Personenbezeichnungen (z. B. *Lehrer*); weibliche Formen werden als akzeptierte Variante gewertet.
- Arabisch: Hocharabisch (MSA); regionale Varietäten werden nicht abgebildet. Verben werden vermieden (Zitierform uneinheitlich).

## Bewertung
- Arabisch: fehlende Hamza auf Alif = akzeptierte Variante; ة/ه und ى/ي verwechselt = teilweise richtig. Diese Regeln sind eine didaktische Setzung und sollten fachlich geprüft werden.
- Teilweise richtige Antworten geben derzeit 0 XP (konfigurierbar in `data/level-system.json`, `xpRules.partial`).
- Flashcard-Selbsteinschätzung gibt bewusst keine XP (nicht überprüfbar).

## Technik
- Noch keine Benutzeroberfläche (Phase 4), keine E2E-Tests und kein Deployment-Workflow (Phasen 5–6).
- Der vorhandene Workflow `.github/workflows/static.yml` lädt das ungebaute Repository zu GitHub Pages hoch und wird in Phase 6 ersetzt.
- Firefox und WebKit sind in der Entwicklungsumgebung nicht installiert; Cross-Browser-Tests laufen erst in CI.
