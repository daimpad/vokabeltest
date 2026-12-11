/**
 * Validation of the knowledge base (pure; used by scripts/validate-data.mjs and the tests).
 * Returns { errors: string[], warnings: string[] }.
 */
import { isValidDateString } from '../utils/dates.js';
import { normalizeBasic, foldCase } from '../utils/normalization.js';
import { parseCloze } from './vocab.js';

const CONDITION_TYPES = ['lessonsCompleted', 'perfectTests', 'wordsLearned', 'distinctTargetLanguages', 'comeback', 'bossesPassed'];
const CHALLENGE_TYPES = ['newWords', 'lessonsCompleted', 'correctAnswers', 'reviewAnswers', 'survivalRuns'];
const REVIEW_STATUSES = ['machine_drafted', 'reviewed', 'verified'];
const ID_RE = /^[a-z0-9_]+$/;

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0 && v === v.trim();

function checkMultilingual(obj, langs, label, errors) {
  for (const l of langs) if (!isNonEmptyString(obj?.[l])) errors.push(`${label}: Text für "${l}" fehlt`);
}

export function validateKnowledgeBase(d) {
  const errors = [];
  const warnings = [];
  const langs = (d.languages?.languages ?? []).map((l) => l.code);
  const meta = d.metadata ?? {};

  // languages
  if (new Set(langs).size !== langs.length) errors.push('languages: doppelte Sprachcodes');
  for (const l of d.languages?.languages ?? []) {
    if (!/^[a-z]{2}$/.test(l.code)) errors.push(`languages: ungültiger Code "${l.code}"`);
    if (!['ltr', 'rtl'].includes(l.dir)) errors.push(`languages: ungültige Schreibrichtung bei "${l.code}"`);
    if (!isNonEmptyString(l.endonym)) errors.push(`languages: Endonym fehlt bei "${l.code}"`);
  }

  // metadata
  if (!isValidDateString(meta.updated)) errors.push('content-metadata: "updated" ist kein gültiges Datum');
  const difficulties = meta.difficultyLevels ?? [];
  const wordTypes = meta.wordTypes ?? [];

  // lessons
  const lessons = d.lessons?.lessons ?? [];
  const worlds = d.lessons?.worlds ?? [];
  const lessonIds = new Set();
  const bossIds = new Set(worlds.map((w) => w.boss?.id));
  for (const l of lessons) {
    if (lessonIds.has(l.id)) errors.push(`lessons: doppelte ID "${l.id}"`);
    lessonIds.add(l.id);
  }
  const topics = new Set(lessons.map((l) => l.topic));

  // vocabulary
  const vocab = d.vocabulary ?? [];
  const vocabIds = new Set();
  const meaningKeys = new Map();
  for (const v of vocab) {
    const p = `vocabulary[${v.id}]`;
    if (!ID_RE.test(v.id ?? '')) errors.push(`${p}: ungültige ID`);
    if (vocabIds.has(v.id)) errors.push(`${p}: doppelte ID`);
    vocabIds.add(v.id);
    if (!topics.has(v.topic)) errors.push(`${p}: unbekanntes Thema "${v.topic}"`);
    if (!difficulties.includes(v.difficulty)) errors.push(`${p}: ungültige Schwierigkeitsstufe "${v.difficulty}"`);
    if (!wordTypes.includes(v.wordType)) errors.push(`${p}: ungültige Wortart "${v.wordType}"`);
    for (const l of langs) {
      const t = v.translations?.[l];
      if (!Array.isArray(t) || !t.length) { errors.push(`${p}: Übersetzung "${l}" fehlt`); continue; }
      if (!t.every(isNonEmptyString)) errors.push(`${p}: leere oder nicht getrimmte Übersetzung "${l}"`);
      const norm = t.map((x) => foldCase(normalizeBasic(x), l));
      if (new Set(norm).size !== norm.length) errors.push(`${p}: doppelte Übersetzung in "${l}"`);
      const variants = (v.acceptedVariants?.[l] ?? []).map((x) => foldCase(normalizeBasic(x), l));
      if (variants.some((x) => norm.includes(x))) errors.push(`${p}: Variante doppelt zu Übersetzung in "${l}"`);
      const sentence = v.exampleSentences?.[l];
      if (sentence === undefined) warnings.push(`${p}: kein Beispielsatz für "${l}"`);
      else if (!parseCloze(sentence) || (sentence.match(/\{\{/g) ?? []).length !== 1) errors.push(`${p}: Beispielsatz "${l}" braucht genau eine {{Lücke}}`);
    }
    for (const key of ['acceptedVariants', 'grammar', 'exampleSentences', 'notes']) {
      for (const l of Object.keys(v[key] ?? {})) if (!langs.includes(l)) errors.push(`${p}: ungültiger Sprachcode "${l}" in ${key}`);
    }
    if (v.wordType === 'noun') {
      for (const l of ['de', 'fr', 'es']) if (langs.includes(l) && !v.grammar?.[l]?.gender) warnings.push(`${p}: Genus "${l}" fehlt`);
      if (langs.includes('ar') && !v.grammar?.ar?.gender) warnings.push(`${p}: Genus "ar" fehlt`);
    }
    if (!Array.isArray(v.lessonIds) || !v.lessonIds.length) errors.push(`${p}: keine Lektion zugeordnet`);
    for (const id of v.lessonIds ?? []) if (!lessonIds.has(id)) errors.push(`${p}: unbekannte Lektion "${id}"`);
    if (!REVIEW_STATUSES.includes(v.review?.status)) errors.push(`${p}: ungültiger Review-Status`);
    for (const f of v.review?.flags ?? []) if (!(f in (meta.reviewFlags ?? {}))) errors.push(`${p}: unbekanntes Review-Flag "${f}"`);
    if (v.image !== undefined && !isNonEmptyString(v.image)) errors.push(`${p}: ungültiges Bild`);
    const key = langs.map((l) => foldCase(normalizeBasic(v.translations?.[l]?.[0] ?? ''), l)).join('|');
    if (meaningKeys.has(key)) errors.push(`${p}: gleiche Bedeutung wie "${meaningKeys.get(key)}"`);
    meaningKeys.set(key, v.id);
  }

  // lessons ↔ vocabulary, unlock graph
  const nodeIds = new Set([...lessonIds, ...bossIds]);
  for (const l of lessons) {
    const p = `lessons[${l.id}]`;
    checkMultilingual(l.title, langs, `${p}.title`, errors);
    checkMultilingual(l.description, langs, `${p}.description`, errors);
    if (!difficulties.includes(l.difficulty)) errors.push(`${p}: ungültige Schwierigkeitsstufe`);
    if (!worlds.some((w) => w.id === l.worldId && w.lessonIds.includes(l.id))) errors.push(`${p}: keiner Welt korrekt zugeordnet`);
    if (!Array.isArray(l.vocabIds) || l.vocabIds.length < 5) errors.push(`${p}: zu wenige Vokabeln (mind. 5)`);
    for (const id of l.vocabIds ?? []) {
      const v = vocab.find((x) => x.id === id);
      if (!v) errors.push(`${p}: unbekannte Vokabel "${id}"`);
      else if (!v.lessonIds.includes(l.id)) errors.push(`${p}: Vokabel "${id}" verweist nicht zurück`);
    }
    if (!(l.completion?.minScore > 0 && l.completion.minScore <= 1)) errors.push(`${p}: ungültiges Abschlusskriterium`);
    if (!(l.estimatedMinutes > 0)) errors.push(`${p}: geschätzte Lernzeit fehlt`);
  }
  const graph = new Map([...lessons.map((l) => [l.id, l.requires ?? []]), ...worlds.map((w) => [w.boss.id, w.boss.requires ?? []])]);
  for (const [id, req] of graph) for (const r of req) if (!nodeIds.has(r)) errors.push(`lessons: "${id}" verlangt unbekannten Knoten "${r}"`);
  const state = new Map();
  const visit = (id) => {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    const cyc = (graph.get(id) ?? []).some(visit);
    state.set(id, 2);
    return cyc;
  };
  for (const id of graph.keys()) if (visit(id)) { errors.push('lessons: Freischaltungsgraph enthält einen Zyklus'); break; }
  for (const w of worlds) {
    checkMultilingual(w.title, langs, `worlds[${w.id}].title`, errors);
    if (!(w.boss?.questionCount >= 5)) errors.push(`worlds[${w.id}]: Boss braucht mind. 5 Fragen`);
  }

  // level system
  const levels = d.levelSystem?.levels ?? [];
  if (!levels.length || levels[0].minXp !== 0) errors.push('level-system: erstes Level muss bei 0 XP beginnen');
  levels.forEach((lv, i) => {
    if (lv.level !== i + 1) errors.push(`level-system: Level ${i + 1} falsch nummeriert`);
    if (i > 0 && !(lv.minXp > levels[i - 1].minXp)) errors.push(`level-system: XP-Schwellen nicht aufsteigend bei Level ${lv.level}`);
    if (!isNonEmptyString(lv.name)) errors.push(`level-system: Name fehlt bei Level ${lv.level}`);
  });
  for (const [k, val] of Object.entries(d.levelSystem?.xpRules ?? {})) {
    if (k === 'difficultLevels') continue;
    if (!(Number.isInteger(val) && val >= 0)) errors.push(`level-system: ungültige XP-Regel "${k}"`);
  }

  // achievements
  const achIds = new Set();
  for (const a of d.achievements?.achievements ?? []) {
    if (achIds.has(a.id)) errors.push(`achievements: doppelte ID "${a.id}"`);
    achIds.add(a.id);
    if (!CONDITION_TYPES.includes(a.condition?.type)) errors.push(`achievements[${a.id}]: unbekannter Bedingungstyp`);
    if (a.condition?.type !== 'comeback' && !(a.condition?.count > 0)) errors.push(`achievements[${a.id}]: count fehlt`);
    if (a.condition?.targetLang && !langs.includes(a.condition.targetLang)) errors.push(`achievements[${a.id}]: ungültige Zielsprache`);
  }

  // challenges
  const chIds = new Set();
  for (const c of d.challenges?.challenges ?? []) {
    if (chIds.has(c.id)) errors.push(`challenges: doppelte ID "${c.id}"`);
    chIds.add(c.id);
    if (!CHALLENGE_TYPES.includes(c.type)) errors.push(`challenges[${c.id}]: unbekannter Typ`);
    if (!(c.target > 0 && c.xp >= 0)) errors.push(`challenges[${c.id}]: ungültiges Ziel oder XP`);
  }

  // review config
  const iv = d.reviewConfig?.intervalsDays ?? [];
  if (iv.length < 2 || iv.some((x, i) => x < 0 || (i > 0 && x < iv[i - 1]))) errors.push('review-config: Intervalle müssen aufsteigend und ≥ 0 sein');
  if (!(d.reviewConfig?.learnedBox > 0 && d.reviewConfig.learnedBox < iv.length)) errors.push('review-config: learnedBox außerhalb der Boxen');

  // i18n key parity
  if (d.i18n) {
    const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? flat(v, `${pre}${k}.`) : [[`${pre}${k}`, v]]));
    const ref = new Map(flat(d.i18n.de ?? {}));
    for (const l of langs) {
      const m = new Map(flat(d.i18n[l] ?? {}));
      for (const k of ref.keys()) if (!isNonEmptyString(m.get(k))) errors.push(`i18n/${l}: Schlüssel "${k}" fehlt oder ist leer`);
      for (const k of m.keys()) if (!ref.has(k)) warnings.push(`i18n/${l}: zusätzlicher Schlüssel "${k}"`);
      for (const [k, v] of ref) {
        const ph = (s) => [...String(s ?? '').matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join();
        if (m.has(k) && ph(v) !== ph(m.get(k))) errors.push(`i18n/${l}: Platzhalter in "${k}" weichen ab`);
      }
    }
  }
  return { errors, warnings };
}

/** Content statistics for the quality report and the settings page. */
export function contentStats(vocabulary, langs) {
  const perLang = Object.fromEntries(langs.map((l) => [l, { translations: 0, sentences: 0, variants: 0 }]));
  let flagged = 0;
  let unreviewed = 0;
  for (const v of vocabulary) {
    if (v.review?.status !== 'verified') unreviewed += 1;
    if ((v.review?.flags ?? []).includes('needs_review')) flagged += 1;
    for (const l of langs) {
      if (v.translations?.[l]?.length) perLang[l].translations += 1;
      if (v.exampleSentences?.[l]) perLang[l].sentences += 1;
      perLang[l].variants += (v.translations?.[l]?.length ?? 1) - 1 + (v.acceptedVariants?.[l]?.length ?? 0);
    }
  }
  const topics = [...new Set(vocabulary.map((v) => v.topic))];
  return {
    total: vocabulary.length,
    topics: topics.length,
    byStatus: vocabulary.reduce((acc, v) => ({ ...acc, [v.review?.status]: (acc[v.review?.status] ?? 0) + 1 }), {}),
    unreviewed,
    flagged,
    perLang,
    sentences: Object.values(perLang).reduce((n, x) => n + x.sentences, 0),
    variants: Object.values(perLang).reduce((n, x) => n + x.variants, 0),
  };
}
