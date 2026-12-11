import { describe, it, expect } from 'vitest';
import { validateKnowledgeBase, contentStats } from '../../src/engine/data-validator.js';
import { knowledgeBase, languageCodes } from '../../src/app/data.js';

const clone = () => structuredClone(knowledgeBase);

describe('knowledge base', () => {
  it('is valid', () => {
    const { errors } = validateKnowledgeBase(knowledgeBase);
    expect(errors).toEqual([]);
  });
  it('meets the MVP size requirements', () => {
    const s = contentStats(knowledgeBase.vocabulary, languageCodes);
    expect(s.total).toBeGreaterThanOrEqual(100);
    expect(s.topics).toBeGreaterThanOrEqual(10);
    for (const l of languageCodes) expect(s.perLang[l].translations).toBe(s.total);
    expect(knowledgeBase.lessons.lessons).toHaveLength(10);
  });
  it('never marks machine-drafted content as verified', () => {
    for (const v of knowledgeBase.vocabulary) expect(v.review.status).not.toBe('verified');
    expect(contentStats(knowledgeBase.vocabulary, languageCodes).unreviewed).toBe(knowledgeBase.vocabulary.length);
  });
});

describe('validator detects errors', () => {
  const expectError = (mutate, pattern) => {
    const kb = clone();
    mutate(kb);
    const { errors } = validateKnowledgeBase(kb);
    expect(errors.join('\n')).toMatch(pattern);
  };
  it('duplicate IDs', () => expectError((kb) => { kb.vocabulary[1].id = kb.vocabulary[0].id; }, /doppelte ID/));
  it('missing translations', () => expectError((kb) => { delete kb.vocabulary[0].translations.ar; }, /Übersetzung "ar" fehlt/));
  it('invalid language codes', () => expectError((kb) => { kb.vocabulary[0].notes.xx = 'x'; }, /ungültiger Sprachcode "xx"/));
  it('broken lesson references', () => expectError((kb) => { kb.lessons.lessons[0].vocabIds.push('nope_001'); }, /unbekannte Vokabel/));
  it('invalid difficulty', () => expectError((kb) => { kb.vocabulary[0].difficulty = 'Z9'; }, /Schwierigkeitsstufe/));
  it('cloze sentences without a gap', () => expectError((kb) => { kb.vocabulary[0].exampleSentences.fr = 'Sans lacune.'; }, /Lücke/));
  it('duplicate meanings', () => expectError((kb) => {
    kb.vocabulary[1].translations = structuredClone(kb.vocabulary[0].translations);
  }, /gleiche Bedeutung/));
  it('invalid dates', () => expectError((kb) => { kb.metadata.updated = '2026-13-01'; }, /gültiges Datum/));
  it('unordered levels', () => expectError((kb) => { kb.levelSystem.levels[2].minXp = 50; }, /nicht aufsteigend/));
  it('unknown achievement conditions', () => expectError((kb) => { kb.achievements.achievements[0].condition.type = 'magic'; }, /Bedingungstyp/));
  it('cycles in the unlock graph', () => expectError((kb) => { kb.lessons.lessons[0].requires = ['l03_family']; }, /Zyklus/));
  it('missing i18n keys', () => expectError((kb) => { kb.i18n = { de: { a: 'x', b: 'y {n}' }, en: { a: 'x', b: 'y {n}' }, fr: { a: 'x' }, es: { a: 'x', b: 'y {n}' }, ar: { a: 'x', b: 'y' } }; }, /fr: Schlüssel "b" fehlt[\s\S]*ar: Platzhalter/));
});
