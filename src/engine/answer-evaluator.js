/**
 * Central, deterministic evaluation engine.
 *
 * Result categories:
 *   correct  – matches a translation (case-insensitive, punctuation/whitespace-normalised)
 *   variant  – matches an accepted variant or an accepted spelling convention
 *   partial  – right word with a defined, explainable deviation (accents, article, Arabic letters)
 *   wrong    – anything else. A merely similar string is never accepted (only reported as nearMiss).
 */
import {
  normalizeBasic, foldCase, stripLatinDiacritics, germanTransliterate,
  stripArabicMarks, normalizeArabicHamza, normalizeArabicLetters, levenshtein,
} from '../utils/normalization.js';
import { displayForm } from './vocab.js';

export const RESULT = Object.freeze({ CORRECT: 'correct', VARIANT: 'variant', PARTIAL: 'partial', WRONG: 'wrong' });
const RANK = { correct: 3, variant: 2, partial: 1, wrong: 0 };

const INDEFINITE = {
  de: { m: ['ein', 'einen'], f: ['eine'], n: ['ein'], pl: [] },
  fr: { m: ['un'], f: ['une'], mf: ['un', 'une'], mpl: ['des'], fpl: ['des'] },
  es: { m: ['un'], f: ['una'], mf: ['un', 'una'], mpl: ['unos'], fpl: ['unas'] },
};

/** Splits a leading article from the input. Returns { article, rest } or null. */
export function splitArticle(input, lang, languageInfo) {
  if (lang === 'ar') {
    const prefix = languageInfo?.definitePrefix ?? 'ال';
    if (input.startsWith(prefix) && [...input].length > prefix.length + 1) {
      return { article: prefix, rest: input.slice(prefix.length) };
    }
    return null;
  }
  const articles = languageInfo?.articles ?? [];
  const lower = foldCase(input, lang);
  for (const a of articles) {
    if (a.endsWith("'")) {
      if (lower.startsWith(a) && input.length > a.length) return { article: a, rest: input.slice(a.length).trim() };
    } else if (lower.startsWith(`${a} `)) {
      return { article: a, rest: input.slice(a.length + 1).trim() };
    }
  }
  return null;
}

function compareForm(input, vocab, lang, extraCorrect = []) {
  const translations = [...(vocab.translations?.[lang] ?? []), ...extraCorrect].map(normalizeBasic);
  const variants = (vocab.acceptedVariants?.[lang] ?? []).map(normalizeBasic);
  const f = (s) => foldCase(s, lang);
  const fin = f(input);

  if (translations.includes(input)) return { result: RESULT.CORRECT, matched: input };
  const ciMatch = translations.find((t) => f(t) === fin);
  if (ciMatch) {
    const isGermanNoun = lang === 'de' && vocab.wordType === 'noun';
    if (isGermanNoun && ciMatch[0] !== input[0]) return { result: RESULT.VARIANT, reason: 'capitalization', matched: ciMatch };
    return { result: RESULT.CORRECT, matched: ciMatch };
  }
  const varMatch = variants.find((v) => f(v) === fin);
  if (varMatch) return { result: RESULT.VARIANT, reason: 'variant', matched: varMatch };

  const all = [...translations, ...variants];
  if (lang === 'ar') {
    const core = (s) => stripArabicMarks(s);
    const hamza = (s) => normalizeArabicHamza(core(s));
    const loose = (s) => normalizeArabicLetters(hamza(s));
    let m = translations.find((t) => core(t) === core(input)) ?? variants.find((t) => core(t) === core(input));
    if (m) return { result: translations.includes(m) ? RESULT.CORRECT : RESULT.VARIANT, reason: 'harakat', matched: m };
    m = all.find((t) => hamza(t) === hamza(input));
    if (m) return { result: RESULT.VARIANT, reason: 'hamza', matched: m };
    m = all.find((t) => loose(t) === loose(input));
    if (m) return { result: RESULT.PARTIAL, reason: 'arabicLetters', matched: m };
    return null;
  }
  if (lang === 'de') {
    const m = all.find((t) => f(germanTransliterate(t)) === f(germanTransliterate(input)) && /[äöüßÄÖÜ]/.test(t));
    if (m) return { result: RESULT.VARIANT, reason: 'transliteration', matched: m };
  }
  const strip = (s) => f(stripLatinDiacritics(s)).replace(/œ/g, 'oe');
  const m = all.find((t) => strip(t) === strip(input));
  if (m) return { result: RESULT.PARTIAL, reason: 'accents', matched: m };
  return null;
}

function articleFits(article, vocab, lang) {
  if (vocab.wordType !== 'noun') return true;
  const g = vocab.grammar?.[lang];
  if (!g) return true;
  if (lang === 'en' || lang === 'ar') return true;
  const a = foldCase(article, lang);
  if (g.article && foldCase(g.article, lang) === a) return true;
  if ((INDEFINITE[lang]?.[g.gender] ?? []).includes(a)) return true;
  // German accusative/dative forms of the definite article are grammatical in context; accept for m/n.
  if (lang === 'de' && ((g.gender === 'm' && ['den', 'dem', 'des'].includes(a)) || (g.gender === 'n' && ['dem', 'des'].includes(a)))) return true;
  return false;
}

/**
 * Evaluate free text input against a vocabulary record in `lang`.
 * @param {object} p
 * @param {string} p.input
 * @param {object} p.vocab
 * @param {string} p.lang
 * @param {object} [p.languageInfo] entry of languages.json
 * @param {string[]} [p.extraCorrect] additional fully correct forms (e.g. cloze gap token)
 */
export function evaluateTyped({ input, vocab, lang, languageInfo, extraCorrect = [] }) {
  const expected = displayForm(vocab, lang);
  const clean = normalizeBasic(input);
  if (!clean) return { result: RESULT.WRONG, reason: 'empty', expected, input: clean };

  let best = compareForm(clean, vocab, lang, extraCorrect);
  const split = splitArticle(clean, lang, languageInfo);
  if (split && split.rest) {
    const viaRest = compareForm(split.rest, vocab, lang, extraCorrect);
    if (viaRest && (!best || RANK[viaRest.result] > RANK[best.result])) {
      if (!articleFits(split.article, vocab, lang)) {
        best = { result: RESULT.PARTIAL, reason: 'article', matched: viaRest.matched };
      } else {
        best = { ...viaRest, reason: viaRest.reason ?? (lang === 'ar' ? 'definite' : undefined) };
      }
    }
  }
  if (best) return { ...best, expected, input: clean };

  const candidates = [...(vocab.translations?.[lang] ?? []), ...extraCorrect];
  const target = split?.rest ?? clean;
  const near = candidates.some((t) => {
    const a = foldCase(normalizeBasic(t), lang);
    const b = foldCase(target, lang);
    return a.length >= 3 && levenshtein(a, b) <= (a.length > 6 ? 2 : 1);
  });
  return { result: RESULT.WRONG, reason: near ? 'nearMiss' : undefined, expected, input: clean };
}

/** Evaluate a selection (multiple choice, image, cloze, matching pair). */
export function evaluateChoice({ selectedId, correctId, expected }) {
  return { result: selectedId === correctId ? RESULT.CORRECT : RESULT.WRONG, expected };
}

/** Score weight of a category for test results. */
export function scoreWeight(result) {
  return { correct: 1, variant: 1, partial: 0.5, wrong: 0 }[result] ?? 0;
}

export const isPositive = (result) => result === RESULT.CORRECT || result === RESULT.VARIANT;
