import { describe, it, expect } from 'vitest';
import { evaluateTyped, evaluateChoice, splitArticle, scoreWeight } from '../../src/engine/answer-evaluator.js';
import { vocabById, languageByCode } from '../../src/app/data.js';

const ev = (id, lang, input, extra) => evaluateTyped({ input, vocab: vocabById.get(id), lang, languageInfo: languageByCode[lang], extraCorrect: extra });

describe('evaluateTyped – basic rules', () => {
  it('accepts the exact translation', () => {
    expect(ev('food_001', 'en', 'apple').result).toBe('correct');
  });
  it('is case-insensitive and normalises whitespace/punctuation', () => {
    expect(ev('food_001', 'en', '  APPLE! ').result).toBe('correct');
    expect(ev('greetings_010', 'es', '¿Qué   tal?').result).toBe('correct');
  });
  it('accepts every listed translation as correct', () => {
    expect(ev('travel_003', 'en', 'airplane').result).toBe('correct');
    expect(ev('travel_003', 'en', 'plane').result).toBe('correct');
  });
  it('rates accepted variants as variant', () => {
    const r = ev('family_004', 'fr', 'soeur');
    expect(r.result).toBe('variant');
    expect(r.reason).toBe('variant');
  });
  it('rejects empty input', () => {
    expect(ev('food_001', 'en', '   ').result).toBe('wrong');
  });
  it('never accepts a merely similar string', () => {
    const r = ev('food_008', 'fr', 'poison');
    expect(r.result).toBe('wrong');
    expect(r.reason).toBe('nearMiss');
    expect(ev('food_001', 'en', 'banana').result).toBe('wrong');
  });
  it('reports the expected display form', () => {
    expect(ev('food_001', 'de', 'x').expected).toBe('der Apfel');
    expect(ev('school_005', 'fr', 'x').expected).toBe("l'école");
  });
});

describe('evaluateTyped – German', () => {
  it('flags wrong capitalisation of nouns as variant, not as error', () => {
    const r = ev('food_001', 'de', 'apfel');
    expect(r.result).toBe('variant');
    expect(r.reason).toBe('capitalization');
  });
  it('does not require capitalisation for non-nouns', () => {
    expect(ev('greetings_003', 'de', 'Danke').result).toBe('correct');
  });
  it('accepts the correct article and rates a wrong one as partial', () => {
    expect(ev('food_001', 'de', 'der Apfel').result).toBe('correct');
    expect(ev('food_001', 'de', 'ein Apfel').result).toBe('correct');
    const r = ev('food_001', 'de', 'die Apfel');
    expect(r.result).toBe('partial');
    expect(r.reason).toBe('article');
  });
  it('accepts umlaut transliteration as variant', () => {
    const r = ev('home_010', 'de', 'Schluessel');
    expect(r.result).toBe('variant');
    expect(r.reason).toBe('transliteration');
  });
  it('rates missing umlauts as partial', () => {
    expect(ev('home_010', 'de', 'Schlussel').result).toBe('partial');
  });
});

describe('evaluateTyped – French and Spanish accents', () => {
  it('rates missing accents as partial with reason', () => {
    const r = ev('school_005', 'fr', 'ecole');
    expect(r.result).toBe('partial');
    expect(r.reason).toBe('accents');
  });
  it('handles elided articles', () => {
    expect(ev('school_005', 'fr', "l'école").result).toBe('correct');
    expect(ev('school_005', 'fr', 'l’école').result).toBe('correct');
    expect(ev('school_005', 'fr', 'la école').result).toBe('partial');
  });
  it('treats ñ as significant (año ≠ ano) but explains it', () => {
    const r = ev('numbers_010', 'es', 'ano');
    expect(r.result).toBe('partial');
    expect(ev('numbers_010', 'es', 'año').result).toBe('correct');
  });
  it('knows irregular articles such as "el agua"', () => {
    expect(ev('food_003', 'es', 'el agua').result).toBe('correct');
    expect(ev('food_003', 'es', 'la agua').result).toBe('partial');
  });
  it('treats sí without accent as partial', () => {
    expect(ev('greetings_005', 'es', 'si').result).toBe('partial');
  });
});

describe('evaluateTyped – Arabic', () => {
  it('accepts input with harakat as correct', () => {
    expect(ev('school_001', 'ar', 'كِتَابٌ').result).toBe('correct');
  });
  it('accepts the definite form', () => {
    const r = ev('school_001', 'ar', 'الكتاب');
    expect(r.result).toBe('correct');
    expect(r.reason).toBe('definite');
  });
  it('rates missing hamza as accepted variant', () => {
    const r = ev('family_001', 'ar', 'ام');
    expect(r.result).toBe('variant');
    expect(r.reason).toBe('hamza');
  });
  it('rates ta marbuta written as ha as partial', () => {
    const r = ev('school_005', 'ar', 'مدرسه');
    expect(r.result).toBe('partial');
    expect(r.reason).toBe('arabicLetters');
  });
  it('accepts tanwin spelling variants listed in the data', () => {
    expect(ev('greetings_003', 'ar', 'شكراً').result).not.toBe('wrong');
  });
  it('rejects other words', () => {
    expect(ev('school_001', 'ar', 'قلم').result).toBe('wrong');
  });
});

describe('cloze gap token and choices', () => {
  it('accepts the gap token as extra correct form', () => {
    expect(ev('food_007', 'ar', 'الأرز', ['الأرز']).result).toBe('correct');
  });
  it('evaluates choices by id', () => {
    expect(evaluateChoice({ selectedId: 'a', correctId: 'a' }).result).toBe('correct');
    expect(evaluateChoice({ selectedId: 'b', correctId: 'a' }).result).toBe('wrong');
  });
  it('weights results for scoring', () => {
    expect(scoreWeight('correct')).toBe(1);
    expect(scoreWeight('variant')).toBe(1);
    expect(scoreWeight('partial')).toBe(0.5);
    expect(scoreWeight('wrong')).toBe(0);
  });
  it('splits articles only at word boundaries', () => {
    expect(splitArticle('derApfel', 'de', languageByCode.de)).toBeNull();
    expect(splitArticle('der Apfel', 'de', languageByCode.de)).toEqual({ article: 'der', rest: 'Apfel' });
  });
});
