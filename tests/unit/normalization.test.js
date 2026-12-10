import { describe, it, expect } from 'vitest';
import {
  normalizeBasic, foldCase, stripLatinDiacritics, germanTransliterate,
  stripArabicMarks, normalizeArabicHamza, normalizeArabicLetters, levenshtein,
} from '../../src/utils/normalization.js';

describe('normalizeBasic', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeBasic('  der   Apfel \t')).toBe('der Apfel');
  });
  it('strips punctuation at the edges, including Spanish and Arabic marks', () => {
    expect(normalizeBasic('¿qué tal?')).toBe('qué tal');
    expect(normalizeBasic('¡Hola!')).toBe('Hola');
    expect(normalizeBasic('كيف حالك؟')).toBe('كيف حالك');
  });
  it('unifies typographic apostrophes', () => {
    expect(normalizeBasic('wie geht’s')).toBe("wie geht's");
    expect(normalizeBasic('l’école')).toBe("l'école");
  });
  it('composes Unicode to NFC', () => {
    const decomposed = 'école'; // e + combining acute
    expect(normalizeBasic(decomposed)).toBe('école');
    expect(normalizeBasic(decomposed).length).toBe(5);
  });
  it('returns an empty string for non-strings', () => {
    expect(normalizeBasic(undefined)).toBe('');
    expect(normalizeBasic(42)).toBe('');
  });
});

describe('case and diacritics', () => {
  it('folds case locale-aware', () => {
    expect(foldCase('ÉCOLE', 'fr')).toBe('école');
  });
  it('removes Latin diacritics', () => {
    expect(stripLatinDiacritics('árbol')).toBe('arbol');
    expect(stripLatinDiacritics('año')).toBe('ano');
    expect(stripLatinDiacritics('fenêtre')).toBe('fenetre');
  });
  it('transliterates German umlauts', () => {
    expect(germanTransliterate('Schlüssel')).toBe('Schluessel');
    expect(germanTransliterate('Straße')).toBe('Strasse');
  });
});

describe('Arabic normalisation', () => {
  it('removes harakat and tatweel', () => {
    expect(stripArabicMarks('شُكْرًا')).toBe('شكرا');
    expect(stripArabicMarks('كـتـاب')).toBe('كتاب');
  });
  it('unifies hamza forms of alef', () => {
    expect(normalizeArabicHamza('أم')).toBe('ام');
    expect(normalizeArabicHamza('إجابة')).toBe('اجابة');
  });
  it('unifies ta marbuta and alef maqsura', () => {
    expect(normalizeArabicLetters('مدرسة')).toBe('مدرسه');
    expect(normalizeArabicLetters('على')).toBe('علي');
  });
});

describe('levenshtein', () => {
  it('computes edit distances on code points', () => {
    expect(levenshtein('poisson', 'poison')).toBe(1);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('كتاب', 'كتب')).toBe(1);
  });
});
