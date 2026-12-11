// Validates all JSON data; exits with code 1 on errors.
import { loadKnowledgeBase } from './load-data.mjs';
import { validateKnowledgeBase } from '../src/engine/data-validator.js';

let kb;
try {
  kb = loadKnowledgeBase();
} catch (err) {
  console.error(`✖ JSON konnte nicht gelesen werden: ${err.message}`);
  process.exit(1);
}
const { errors, warnings } = validateKnowledgeBase(kb);
for (const w of warnings) console.warn(`⚠ ${w}`);
for (const e of errors) console.error(`✖ ${e}`);
console.log(`\nDatenvalidierung: ${kb.vocabulary.length} Vokabeln, ${kb.lessons.lessons.length} Lektionen – ${errors.length} Fehler, ${warnings.length} Warnungen.`);
process.exit(errors.length ? 1 : 0);
