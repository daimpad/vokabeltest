// Reads the knowledge base and UI translations from disk (Node scripts only).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

export function loadKnowledgeBase() {
  const i18nDir = join(root, 'i18n');
  const i18n = existsSync(i18nDir)
    ? Object.fromEntries(readdirSync(i18nDir).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), read(`i18n/${f}`)]))
    : null;
  return {
    languages: read('data/languages.json'),
    vocabulary: read('data/vocabulary.json'),
    lessons: read('data/lessons.json'),
    levelSystem: read('data/level-system.json'),
    achievements: read('data/achievements.json'),
    challenges: read('data/challenges.json'),
    reviewConfig: read('data/review-config.json'),
    metadata: read('data/content-metadata.json'),
    i18n: i18n && Object.keys(i18n).length ? i18n : null,
  };
}
