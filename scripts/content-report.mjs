// Writes docs/CONTENT_QUALITY.md (linguistic review status of the knowledge base).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadKnowledgeBase, root } from './load-data.mjs';
import { contentStats } from '../src/engine/data-validator.js';

const kb = loadKnowledgeBase();
const langs = kb.languages.languages.map((l) => l.code);
const s = contentStats(kb.vocabulary, langs);
const flagged = kb.vocabulary.filter((v) => v.review.flags.includes('needs_review'));
const lines = [
  '# Content-Qualitätsbericht',
  '',
  `Automatisch erzeugt mit \`npm run report:content\` (Inhaltsversion ${kb.metadata.contentVersion}, Stand ${kb.metadata.updated}).`,
  '',
  `> ${kb.metadata.disclaimer}`,
  '',
  '## Überblick',
  '',
  '| Kennzahl | Wert |',
  '|---|---:|',
  `| Vokabeldatensätze | ${s.total} |`,
  `| Themenbereiche | ${s.topics} |`,
  `| Linguistisch ungeprüft (nicht \`verified\`) | ${s.unreviewed} |`,
  ...Object.entries(s.byStatus).map(([k, n]) => `| Status \`${k}\` | ${n} |`),
  `| Zusätzlich markiert \`needs_review\` | ${s.flagged} |`,
  `| Akzeptierte Varianten und Alternativübersetzungen | ${s.variants} |`,
  `| Beispielsätze | ${s.sentences} |`,
  '',
  '## Vollständigkeit je Sprache',
  '',
  '| Sprache | Übersetzungen | Beispielsätze | Varianten |',
  '|---|---:|---:|---:|',
  ...langs.map((l) => `| ${l} | ${s.perLang[l].translations}/${s.total} | ${s.perLang[l].sentences}/${s.total} | ${s.perLang[l].variants} |`),
  '',
  '## Vorrangig zu prüfen (`needs_review`)',
  '',
  '| ID | de | Hinweis |',
  '|---|---|---|',
  ...flagged.map((v) => `| ${v.id} | ${v.translations.de[0]} | ${Object.entries(v.notes).map(([l, n]) => `${l}: ${n}`).join(' · ').replaceAll('|', '/') || '–'} |`),
  '',
];
writeFileSync(join(root, 'docs/CONTENT_QUALITY.md'), lines.join('\n'));
console.log(`docs/CONTENT_QUALITY.md geschrieben: ${s.total} Vokabeln, ${s.unreviewed} ungeprüft, ${s.flagged} needs_review.`);
