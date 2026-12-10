/**
 * Persistence in LocalStorage. LocalStorage and imported files are treated as untrusted:
 * every value is validated and coerced (sanitizeProgress) and old schemas are migrated.
 */
import { SCHEMA_VERSION, createProgress, emptyStats } from './progress-engine.js';
import { emptyStreak } from './streak-engine.js';
import { COUNTERS } from './challenge-engine.js';
import { isValidDateString } from '../utils/dates.js';
import { isPlainObject, toInt, toNumber, toBool, toStringOf, toSafeKey, mapObject } from '../utils/validation.js';

export const STORAGE_KEY = 'language-quest:progress';
export const MAX_IMPORT_BYTES = 2_000_000;
export const LANGS = ['de', 'en', 'fr', 'es', 'ar'];

const ID_RE = /^[a-z0-9_]{1,64}$/;
const PAIR_RE = /^(de|en|fr|es|ar)>(de|en|fr|es|ar)$/;
const dateOrNull = (v) => (isValidDateString(v) ? v : null);
const pairKey = (k) => (PAIR_RE.test(k) && k.slice(0, 2) !== k.slice(3) ? k : null);
const idKey = (k) => toSafeKey(k, ID_RE);
const langKey = (k) => (LANGS.includes(k) ? k : null);

/**
 * Migrations: migrations[n] upgrades a raw object from schema n to n + 1.
 * Schema 0 = unversioned prototype format ({ xpTotal, completed: { pair: [lessonIds] } }).
 */
export const migrations = {
  0: (raw) => {
    const out = { ...raw, schemaVersion: 1 };
    if (typeof raw.xpTotal === 'number' && typeof raw.xp !== 'number') out.xp = raw.xpTotal;
    if (isPlainObject(raw.completed) && !raw.lessons) {
      out.lessons = {};
      for (const [pair, ids] of Object.entries(raw.completed)) {
        if (!Array.isArray(ids)) continue;
        out.lessons[pair] = Object.fromEntries(ids.map((id) => [id, { completed: true, bestScore: 0.7, stars: 1, attempts: 1 }]));
      }
    }
    delete out.xpTotal;
    delete out.completed;
    return out;
  },
};

export function migrate(raw) {
  let obj = raw;
  let version = Number.isInteger(obj.schemaVersion) ? obj.schemaVersion : 0;
  if (version > SCHEMA_VERSION) throw new Error('newerSchema');
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new Error('noMigration');
    obj = step(obj);
    version += 1;
  }
  return obj;
}

function sanitizeVocabRecord(v) {
  if (!isPlainObject(v)) return undefined;
  return {
    box: toInt(v.box, { max: 20 }),
    due: dateOrNull(v.due),
    correct: toInt(v.correct),
    wrong: toInt(v.wrong),
    last: toStringOf(v.last, ['correct', 'partial', 'wrong', 'seen'], null),
    lastSeen: dateOrNull(v.lastSeen),
  };
}

/** Returns a fully valid progress object built only from validated fields of `raw`. */
export function sanitizeProgress(raw, { today } = {}) {
  const base = createProgress({ today });
  if (!isPlainObject(raw)) return base;
  const s = isPlainObject(raw.settings) ? raw.settings : {};
  const sourceLang = toStringOf(s.sourceLang, LANGS, base.settings.sourceLang);
  let targetLang = toStringOf(s.targetLang, LANGS, base.settings.targetLang);
  if (targetLang === sourceLang) targetLang = LANGS.find((l) => l !== sourceLang);
  const stats = emptyStats();
  for (const k of Object.keys(stats)) stats[k] = toInt(raw.stats?.[k]);
  const streak = emptyStreak();
  streak.current = toInt(raw.streak?.current, { max: 100000 });
  streak.longest = Math.max(streak.current, toInt(raw.streak?.longest, { max: 100000 }));
  streak.lastActiveDate = dateOrNull(raw.streak?.lastActiveDate);
  let daily = null;
  if (isPlainObject(raw.daily) && isValidDateString(raw.daily.date)) {
    daily = {
      date: raw.daily.date,
      challengeId: toSafeKey(raw.daily.challengeId, ID_RE),
      counters: Object.fromEntries(COUNTERS.map((k) => [k, toInt(raw.daily.counters?.[k])])),
      rewarded: toBool(raw.daily.rewarded),
    };
  }
  return {
    ...base,
    createdAt: dateOrNull(raw.createdAt) ?? base.createdAt,
    lastActivity: dateOrNull(raw.lastActivity),
    settings: { uiLang: toStringOf(s.uiLang, LANGS, base.settings.uiLang), sourceLang, targetLang },
    xp: toInt(raw.xp, { max: 10_000_000 }),
    level: toInt(raw.level, { min: 1, max: 1000, fallback: 1 }),
    lessons: mapObject(raw.lessons, pairKey, (lessons) => mapObject(lessons, idKey, (r) => (isPlainObject(r) ? {
      completed: toBool(r.completed),
      bestScore: toNumber(r.bestScore),
      stars: toInt(r.stars, { max: 3 }),
      attempts: toInt(r.attempts),
      perfect: toBool(r.perfect),
      completedAt: dateOrNull(r.completedAt),
    } : undefined))),
    bosses: mapObject(raw.bosses, pairKey, (bosses) => mapObject(bosses, idKey, (r) => (isPlainObject(r) ? {
      passed: toBool(r.passed), bestScore: toNumber(r.bestScore), attempts: toInt(r.attempts), passedAt: dateOrNull(r.passedAt),
    } : undefined))),
    vocab: mapObject(raw.vocab, langKey, (records) => mapObject(records, idKey, sanitizeVocabRecord)),
    stats,
    achievements: mapObject(raw.achievements, idKey, (v) => dateOrNull(v) ?? undefined),
    streak,
    daily: daily ?? base.daily,
    records: { survival: mapObject(raw.records?.survival, pairKey, (v) => toInt(v, { max: 1000 })) },
    recent: (Array.isArray(raw.recent) ? raw.recent : [])
      .filter((r) => isPlainObject(r) && langKey(r.lang) && idKey(r.id))
      .slice(0, 8).map((r) => ({ lang: r.lang, id: r.id })),
    flags: { comebackPending: toBool(raw.flags?.comebackPending) },
  };
}

/** Loads progress from a Storage-like object. Never throws. */
export function loadProgress(storage, { today } = {}) {
  let text = null;
  try { text = storage.getItem(STORAGE_KEY); } catch { /* storage unavailable */ }
  if (!text) return { progress: createProgress({ today }), status: 'new' };
  try {
    const raw = JSON.parse(text);
    return { progress: sanitizeProgress(migrate(raw), { today }), status: 'loaded' };
  } catch {
    return { progress: createProgress({ today }), status: 'corrupt' };
  }
}

export function saveProgress(storage, progress) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function resetProgress(storage) {
  try { storage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

export function exportProgress(progress, { exportedAt = new Date().toISOString() } = {}) {
  return JSON.stringify({ app: 'language-quest', format: 1, exportedAt, progress }, null, 2);
}

/** Parses an exported file. Returns { ok: true, progress } or { ok: false, error }. */
export function importProgress(text, { today } = {}) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'empty' };
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'tooLarge' };
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'invalidJson' }; }
  if (!isPlainObject(data) || data.app !== 'language-quest' || !isPlainObject(data.progress)) {
    return { ok: false, error: 'notLanguageQuest' };
  }
  try {
    return { ok: true, progress: sanitizeProgress(migrate(data.progress), { today }) };
  } catch (err) {
    return { ok: false, error: err.message === 'newerSchema' ? 'newerSchema' : 'invalidData' };
  }
}
