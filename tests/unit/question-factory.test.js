import { describe, it, expect } from 'vitest';
import { pickDistractors, buildMultipleChoice, buildMatching, buildCloze, buildImage, buildQuestionSet } from '../../src/engine/question-factory.js';
import { createRng } from '../../src/utils/random.js';
import { vocabulary, vocabById, lessons, languageCodes } from '../../src/app/data.js';

const pairs = languageCodes.flatMap((s) => languageCodes.filter((t) => t !== s).map((t) => [s, t]));

describe('multiple choice', () => {
  it('has four unique options with exactly one correct answer for every word and pair', () => {
    for (const [source, target] of pairs) {
      const rng = createRng(`${source}${target}`);
      for (const v of vocabulary) {
        const q = buildMultipleChoice(v, vocabulary, { source, target, rng });
        expect(q.options).toHaveLength(4);
        expect(q.options.filter((o) => o.id === q.answerId)).toHaveLength(1);
        const texts = q.options.map((o) => o.text.toLocaleLowerCase(target));
        expect(new Set(texts).size).toBe(4);
      }
    }
  });
  it('prefers distractors from the same topic', () => {
    const v = vocabById.get('food_001');
    const d = pickDistractors(v, vocabulary, { promptLang: 'de', answerLang: 'fr', rng: createRng(1) });
    expect(d.every((x) => x.topic === 'food')).toBe(true);
  });
  it('never offers a distractor that shares a translation with the answer', () => {
    // "Prüfung|Test" vs. "exam|test" – any record sharing "test" must be excluded
    const v = vocabById.get('school_008');
    const d = pickDistractors(v, vocabulary, { promptLang: 'de', answerLang: 'en', count: 50, rng: createRng(2) });
    for (const x of d) expect(x.translations.en.map((s) => s.toLowerCase())).not.toContain('test');
  });
  it('is reproducible with the same seed', () => {
    const v = vocabById.get('nature_011');
    const a = buildMultipleChoice(v, vocabulary, { source: 'de', target: 'es', rng: createRng(7) });
    const b = buildMultipleChoice(v, vocabulary, { source: 'de', target: 'es', rng: createRng(7) });
    expect(a.options.map((o) => o.id)).toEqual(b.options.map((o) => o.id));
  });
});

describe('matching, cloze and image', () => {
  it('builds matching sets with unique texts on both sides', () => {
    const words = lessons[0].vocabIds.map((id) => vocabById.get(id));
    const q = buildMatching(words, { source: 'de', target: 'ar', rng: createRng(3), size: 5 });
    expect(q.left).toHaveLength(5);
    expect(new Set(q.left.map((x) => x.id))).toEqual(new Set(q.right.map((x) => x.id)));
  });
  it('builds a cloze for every word in every target language', () => {
    for (const target of languageCodes) {
      for (const v of vocabulary) {
        const q = buildCloze(v, vocabulary, { source: target === 'de' ? 'en' : 'de', target, rng: createRng(4) });
        expect(q, `${v.id}/${target}`).not.toBeNull();
        expect(q.options.some((o) => o.id === v.id && o.text === q.gapAnswer)).toBe(true);
      }
    }
  });
  it('falls back to a neutral placeholder when no image exists', () => {
    const v = vocabById.get('numbers_009');
    expect(v.image).toBeUndefined();
    const q = buildImage(v, vocabulary, { source: 'de', target: 'fr', rng: createRng(5) });
    expect(q.image).toBeNull();
    expect(q.placeholder.text).toBe('die Woche');
  });
  it('builds a question set of the requested length', () => {
    const words = lessons[1].vocabIds.map((id) => vocabById.get(id));
    const set = buildQuestionSet(words, vocabulary, ['mc', 'typing', 'cloze'], 20, { source: 'en', target: 'es', rng: createRng(6) });
    expect(set).toHaveLength(20);
    expect(set.map((q) => q.type)).toContain('typing');
  });
});
