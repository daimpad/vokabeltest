import { describe, it, expect } from 'vitest';
import { loadProgress, saveProgress, resetProgress, exportProgress, importProgress, sanitizeProgress, migrate, STORAGE_KEY } from '../../src/engine/storage-engine.js';
import { createProgress, recordAnswer, SCHEMA_VERSION } from '../../src/engine/progress-engine.js';
import { engineConfig, vocabById } from '../../src/app/data.js';
import { createMemoryStorage, createFailingStorage } from '../fixtures/memory-storage.js';

const T = '2026-12-10';

describe('save and restore', () => {
  it('restores what was saved', () => {
    const storage = createMemoryStorage();
    const p = createProgress({ today: T, challenges: engineConfig.challenges });
    recordAnswer(p, { vocab: vocabById.get('food_001'), lang: 'ar', result: 'correct', mode: 'test' }, { today: T, config: engineConfig });
    p.settings = { uiLang: 'ar', sourceLang: 'de', targetLang: 'ar' };
    expect(saveProgress(storage, p)).toBe(true);
    const { progress, status } = loadProgress(storage, { today: T });
    expect(status).toBe('loaded');
    expect(progress).toEqual(p);
  });
  it('starts fresh when nothing or garbage is stored', () => {
    expect(loadProgress(createMemoryStorage(), { today: T }).status).toBe('new');
    const r = loadProgress(createMemoryStorage({ [STORAGE_KEY]: '{not json' }), { today: T });
    expect(r.status).toBe('corrupt');
    expect(r.progress.xp).toBe(0);
  });
  it('never throws when storage is unavailable', () => {
    expect(loadProgress(createFailingStorage(), { today: T }).status).toBe('new');
    expect(saveProgress(createFailingStorage(), createProgress({}))).toBe(false);
    expect(() => resetProgress(createFailingStorage())).not.toThrow();
  });
  it('resets local data', () => {
    const storage = createMemoryStorage();
    saveProgress(storage, createProgress({}));
    resetProgress(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('sanitizing untrusted data', () => {
  it('drops unknown keys, invalid types and prototype pollution attempts', () => {
    const raw = JSON.parse(`{
      "schemaVersion": 1, "xp": "999", "evil": "<img src=x onerror=alert(1)>",
      "settings": { "uiLang": "xx", "sourceLang": "fr", "targetLang": "fr" },
      "lessons": { "de>fr": { "l01_greetings": { "completed": true, "stars": 99, "bestScore": 7 } }, "bad pair": {}, "__proto__": { "polluted": true } },
      "vocab": { "fr": { "food_001": { "box": -4, "due": "2026-02-31", "correct": 3 } }, "zz": {} },
      "achievements": { "first_steps": "2026-12-01", "<script>": "2026-12-01" },
      "recent": [{ "lang": "fr", "id": "food_001" }, { "lang": "fr", "id": "<b>" }, "x"]
    }`);
    const p = sanitizeProgress(raw, { today: T });
    expect(p.xp).toBe(0);
    expect(p.evil).toBeUndefined();
    expect(p.settings).toEqual({ uiLang: 'de', sourceLang: 'fr', targetLang: 'de' });
    expect(Object.keys(p.lessons)).toEqual(['de>fr']);
    expect(p.lessons['de>fr'].l01_greetings).toMatchObject({ completed: true, stars: 3, bestScore: 1 });
    expect(p.vocab.fr.food_001).toMatchObject({ box: 0, due: null, correct: 3 });
    expect(p.vocab.zz).toBeUndefined();
    expect(Object.keys(p.achievements)).toEqual(['first_steps']);
    expect(p.recent).toEqual([{ lang: 'fr', id: 'food_001' }]);
    expect({}.polluted).toBeUndefined();
  });
});

describe('export and import', () => {
  it('round-trips a progress export', () => {
    const p = createProgress({ today: T, challenges: engineConfig.challenges });
    p.xp = 321;
    const r = importProgress(exportProgress(p), { today: T });
    expect(r.ok).toBe(true);
    expect(r.progress.xp).toBe(321);
  });
  it.each([
    ['', 'empty'],
    ['{broken', 'invalidJson'],
    ['{"app":"other","progress":{}}', 'notLanguageQuest'],
    [JSON.stringify({ app: 'language-quest', progress: { schemaVersion: SCHEMA_VERSION + 1 } }), 'newerSchema'],
  ])('rejects invalid input %#', (text, error) => {
    expect(importProgress(text, { today: T })).toEqual({ ok: false, error });
  });
  it('rejects oversized files', () => {
    expect(importProgress('x'.repeat(2_000_001)).error).toBe('tooLarge');
  });
});

describe('migration', () => {
  it('upgrades the unversioned prototype format (schema 0)', () => {
    const migrated = migrate({ xpTotal: 140, completed: { 'de>fr': ['l01_greetings'] } });
    expect(migrated.schemaVersion).toBe(1);
    const p = sanitizeProgress(migrated, { today: T });
    expect(p.xp).toBe(140);
    expect(p.lessons['de>fr'].l01_greetings.completed).toBe(true);
  });
  it('loads an old save from storage through the migration', () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: JSON.stringify({ xpTotal: 50 }) });
    expect(loadProgress(storage, { today: T }).progress.xp).toBe(50);
  });
});
