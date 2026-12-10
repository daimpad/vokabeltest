/**
 * Builds exercise/test questions from vocabulary records.
 * Pure functions; randomness is injected (rng) for reproducibility.
 */
import { shuffle, sample } from '../utils/random.js';
import { foldCase, normalizeBasic } from '../utils/normalization.js';
import { displayForm, parseCloze, primary } from './vocab.js';

export const QUESTION_TYPES = ['mc', 'typing', 'matching', 'flashcard', 'image', 'cloze'];

let counter = 0;
const nextId = (type, vocabId) => `${type}-${vocabId ?? 'set'}-${++counter}`;

const norm = (s, lang) => foldCase(normalizeBasic(s), lang);

function overlaps(a, b, lang) {
  const A = new Set((a.translations?.[lang] ?? []).map((s) => norm(s, lang)));
  return (b.translations?.[lang] ?? []).some((s) => A.has(norm(s, lang)));
}

/**
 * Chooses up to `count` distractors for `vocab`, preferring the same topic, then the same word type.
 * Excludes records whose answer-language or prompt-language translations overlap with the correct item,
 * so that no option can accidentally also be right.
 */
export function pickDistractors(vocab, pool, { promptLang, answerLang, count = 3, rng = Math.random }) {
  const usable = pool.filter((v) => v.id !== vocab.id
    && v.translations?.[answerLang]?.length
    && !overlaps(vocab, v, answerLang)
    && !overlaps(vocab, v, promptLang));
  const chosen = [];
  const seenText = new Set([norm(displayForm(vocab, answerLang), answerLang)]);
  const tiers = [
    usable.filter((v) => v.topic === vocab.topic),
    usable.filter((v) => v.topic !== vocab.topic && v.wordType === vocab.wordType),
    usable.filter((v) => v.topic !== vocab.topic && v.wordType !== vocab.wordType),
  ];
  for (const tier of tiers) {
    for (const v of shuffle(tier, rng)) {
      if (chosen.length >= count) break;
      const key = norm(displayForm(v, answerLang), answerLang);
      if (seenText.has(key)) continue;
      seenText.add(key);
      chosen.push(v);
    }
  }
  return chosen;
}

function options(vocab, pool, promptLang, answerLang, rng) {
  const distractors = pickDistractors(vocab, pool, { promptLang, answerLang, rng });
  return shuffle([vocab, ...distractors], rng).map((v) => ({
    id: v.id, text: displayForm(v, answerLang), lang: answerLang,
  }));
}

export function buildMultipleChoice(vocab, pool, { source, target, reverse = false, rng = Math.random }) {
  const promptLang = reverse ? target : source;
  const answerLang = reverse ? source : target;
  return {
    id: nextId('mc', vocab.id), type: 'mc', vocabId: vocab.id,
    prompt: { text: displayForm(vocab, promptLang), lang: promptLang },
    answerLang, options: options(vocab, pool, promptLang, answerLang, rng), answerId: vocab.id,
  };
}

export function buildTyping(vocab, { source, target }) {
  return {
    id: nextId('typing', vocab.id), type: 'typing', vocabId: vocab.id,
    prompt: { text: displayForm(vocab, source), lang: source }, answerLang: target,
  };
}

export function buildImage(vocab, pool, { source, target, rng = Math.random }) {
  return {
    id: nextId('image', vocab.id), type: 'image', vocabId: vocab.id,
    image: typeof vocab.image === 'string' ? vocab.image : null,
    // Fallback for records without a picture: a neutral placeholder plus the source word.
    placeholder: { text: displayForm(vocab, source), lang: source },
    answerLang: target, options: options(vocab, pool, source, target, rng), answerId: vocab.id,
  };
}

export function canBuildCloze(vocab, target) {
  return Boolean(parseCloze(vocab.exampleSentences?.[target]));
}

export function buildCloze(vocab, pool, { source, target, rng = Math.random, typed = false }) {
  const parts = parseCloze(vocab.exampleSentences?.[target]);
  if (!parts) return null;
  const q = {
    id: nextId('cloze', vocab.id), type: 'cloze', vocabId: vocab.id,
    sentence: { before: parts.before, after: parts.after, lang: target },
    hint: { text: displayForm(vocab, source), lang: source },
    gapAnswer: parts.answer, answerLang: target, typed,
    answerId: vocab.id,
  };
  if (!typed) {
    q.options = shuffle([vocab, ...pickDistractors(vocab, pool, { promptLang: source, answerLang: target, rng })], rng)
      .map((v) => ({ id: v.id, text: v.id === vocab.id ? parts.answer : primary(v, target), lang: target }));
  }
  return q;
}

export function buildFlashcard(vocab, { source, target }) {
  return {
    id: nextId('flashcard', vocab.id), type: 'flashcard', vocabId: vocab.id,
    front: { text: displayForm(vocab, target), lang: target },
    back: { text: displayForm(vocab, source), lang: source },
  };
}

/** Matching set: pairs whose texts are unique on both sides. */
export function buildMatching(vocabs, { source, target, rng = Math.random, size = 5 }) {
  const pairs = [];
  const left = new Set();
  const right = new Set();
  for (const v of vocabs) {
    if (pairs.length >= size) break;
    const l = norm(displayForm(v, source), source);
    const r = norm(displayForm(v, target), target);
    if (left.has(l) || right.has(r)) continue;
    left.add(l); right.add(r);
    pairs.push({ id: v.id, left: displayForm(v, source), right: displayForm(v, target) });
  }
  return {
    id: nextId('matching', null), type: 'matching', vocabIds: pairs.map((p) => p.id),
    sourceLang: source, targetLang: target,
    left: shuffle(pairs.map((p) => ({ id: p.id, text: p.left })), rng),
    right: shuffle(pairs.map((p) => ({ id: p.id, text: p.right })), rng),
  };
}

/** Builds a question of the requested type, falling back to multiple choice when impossible. */
export function buildQuestion(type, vocab, pool, opts) {
  if (type === 'typing') return buildTyping(vocab, opts);
  if (type === 'image') return buildImage(vocab, pool, opts);
  if (type === 'cloze' || type === 'cloze-typed') {
    return buildCloze(vocab, pool, { ...opts, typed: type === 'cloze-typed' }) ?? buildMultipleChoice(vocab, pool, opts);
  }
  if (type === 'mc-reverse') return buildMultipleChoice(vocab, pool, { ...opts, reverse: true });
  return buildMultipleChoice(vocab, pool, opts);
}

/** Builds a sequence of questions cycling through `pattern` over a sample of `vocabs`. */
export function buildQuestionSet(vocabs, pool, pattern, count, opts) {
  const rng = opts.rng ?? Math.random;
  const chosen = [];
  while (chosen.length < count && vocabs.length) {
    chosen.push(...sample(vocabs, Math.min(vocabs.length, count - chosen.length), rng));
  }
  return chosen.map((v, i) => {
    // Records without a picture still work in the image format via a neutral placeholder.
    return buildQuestion(pattern[i % pattern.length], v, pool, opts);
  });
}
