/**
 * Text normalisation for deterministic answer comparison.
 * All functions are pure and work on Unicode strings (NFC).
 */

const APOSTROPHES = /[’‘ʼ`´]/g;
const EDGE_PUNCTUATION = /^[\s.,;:!?¡¿"'«»“”„()[\]…-]+|[\s.,;:!?¡¿"«»“”„()[\]…-]+$/gu;
const ARABIC_TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const ARABIC_TATWEEL = /ـ/g;
const ARABIC_PUNCTUATION = /[،؛؟]/g; // ، ؛ ؟

/** NFC, unify apostrophes, collapse whitespace, strip punctuation at the edges. */
export function normalizeBasic(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(APOSTROPHES, "'")
    .replace(ARABIC_PUNCTUATION, ' ')
    .replace(/\s+/gu, ' ')
    .replace(EDGE_PUNCTUATION, '')
    .trim();
}

export function foldCase(value, lang) {
  try {
    return value.toLocaleLowerCase(lang);
  } catch {
    return value.toLowerCase();
  }
}

/** Removes combining marks from Latin script text (é -> e, ñ -> n, ü -> u). Keeps œ, ß. */
export function stripLatinDiacritics(value) {
  return value.normalize('NFD').replace(/\p{Mn}/gu, '').normalize('NFC');
}

/** German transliteration: ä -> ae, ö -> oe, ü -> ue, ß -> ss. */
export function germanTransliterate(value) {
  return value
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss');
}

/** Removes Arabic short vowels (harakat), shadda, sukun, tanwin and tatweel. */
export function stripArabicMarks(value) {
  return value.replace(ARABIC_TASHKEEL, '').replace(ARABIC_TATWEEL, '');
}

/** Unifies alef forms with hamza/madda (أ إ آ ٱ -> ا). */
export function normalizeArabicHamza(value) {
  return value.replace(/[أإآٱ]/g, 'ا');
}

/** Unifies letters that are often interchanged in informal writing: ة -> ه, ى -> ي. */
export function normalizeArabicLetters(value) {
  return value.replace(/ة/g, 'ه').replace(/ى/g, 'ي');
}

/** Levenshtein distance (iterative, O(n*m)) for near-miss feedback only. */
export function levenshtein(a, b) {
  if (a === b) return 0;
  const s = [...a];
  const t = [...b];
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  let prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    const cur = [i];
    for (let j = 1; j <= t.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[t.length];
}
