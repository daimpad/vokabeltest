/** Helpers for reading vocabulary records (pure functions). */

export function primary(vocab, lang) {
  return vocab?.translations?.[lang]?.[0] ?? '';
}

export function getArticle(vocab, lang) {
  return vocab.wordType === 'noun' ? vocab.grammar?.[lang]?.article ?? null : null;
}

/** Display form with article for de/fr/es nouns: "der Apfel", "l'école", "la manzana". */
export function displayForm(vocab, lang, { withArticle = true, word } = {}) {
  const base = word ?? primary(vocab, lang);
  if (!withArticle) return base;
  const article = getArticle(vocab, lang);
  if (!article) return base;
  return article.endsWith("'") ? `${article}${base}` : `${article} ${base}`;
}

/** Splits "Je mange une {{pomme}}." into { before, answer, after }. */
export function parseCloze(sentence) {
  if (typeof sentence !== 'string') return null;
  const m = /^(.*?)\{\{(.+?)\}\}(.*)$/su.exec(sentence);
  if (!m) return null;
  return { before: m[1], answer: m[2], after: m[3] };
}

/** Sentence with the marker removed (for display as an example). */
export function plainSentence(sentence) {
  return typeof sentence === 'string' ? sentence.replace(/\{\{(.+?)\}\}/gu, '$1') : '';
}

export function isDifficult(vocab, rules) {
  return (rules?.difficultLevels ?? []).includes(vocab.difficulty);
}

export function needsReview(vocab) {
  return vocab.review?.status !== 'verified' || (vocab.review?.flags ?? []).includes('needs_review');
}
