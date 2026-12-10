/**
 * A sequence of questions with answer bookkeeping.
 * Guarantees that every question (and every matching pair) is scored at most once,
 * so repeated clicks can never produce XP twice.
 */
import { evaluateTyped, evaluateChoice, scoreWeight, RESULT, isPositive } from './answer-evaluator.js';
import { displayForm } from './vocab.js';

export class QuizSession {
  /**
   * @param {object} p
   * @param {object[]} p.questions
   * @param {string} p.mode exercise | test | review | boss | survival
   * @param {Map<string, object>} p.vocabById
   * @param {object} p.languages map code -> language info
   * @param {number} [p.maxMistakes] ends the session when exceeded (survival)
   */
  constructor({ questions, mode, vocabById, languages, maxMistakes = Infinity }) {
    this.questions = questions;
    this.mode = mode;
    this.vocabById = vocabById;
    this.languages = languages;
    this.maxMistakes = maxMistakes;
    this.index = 0;
    this.results = new Map(); // questionId -> result
    this.matched = new Map(); // questionId -> Set of matched vocabIds
    this.pairMistakes = new Map(); // questionId -> Set of vocabIds with a wrong attempt
    this.mistakes = 0;
  }

  get current() { return this.questions[this.index] ?? null; }

  get finished() {
    return this.index >= this.questions.length || this.mistakes > this.maxMistakes;
  }

  get failedOut() { return this.mistakes > this.maxMistakes; }

  isAnswered(questionId) { return this.results.has(questionId); }

  /** Answer a single-answer question. Returns null if it was already answered. */
  answer(questionId, payload) {
    const q = this.questions.find((x) => x.id === questionId);
    if (!q || this.results.has(questionId) || q.type === 'matching' || q.type === 'flashcard') return null;
    const vocab = this.vocabById.get(q.vocabId);
    let evaluation;
    if (q.type === 'typing' || (q.type === 'cloze' && q.typed)) {
      evaluation = evaluateTyped({
        input: payload?.text ?? '', vocab, lang: q.answerLang, languageInfo: this.languages[q.answerLang],
        extraCorrect: q.type === 'cloze' ? [q.gapAnswer] : [],
      });
    } else {
      const expected = q.type === 'cloze' ? q.gapAnswer : displayForm(vocab, q.answerLang);
      evaluation = evaluateChoice({ selectedId: payload?.optionId, correctId: q.answerId, expected });
    }
    const record = { ...evaluation, questionId, vocabId: q.vocabId, type: q.type };
    this.results.set(questionId, record);
    if (record.result === RESULT.WRONG) this.mistakes += 1;
    return record;
  }

  /** Answer one pair of a matching question. Returns null for invalid or already matched pairs. */
  answerPair(questionId, leftId, rightId) {
    const q = this.questions.find((x) => x.id === questionId);
    if (!q || q.type !== 'matching' || this.results.has(questionId)) return null;
    const matched = this.matched.get(questionId) ?? new Set();
    const mistakes = this.pairMistakes.get(questionId) ?? new Set();
    this.matched.set(questionId, matched);
    this.pairMistakes.set(questionId, mistakes);
    if (matched.has(leftId) || matched.has(rightId) || !q.vocabIds.includes(leftId)) return null;
    const correct = leftId === rightId;
    let firstTry = false;
    if (correct) {
      matched.add(leftId);
      firstTry = !mistakes.has(leftId);
    } else {
      mistakes.add(leftId);
    }
    const done = matched.size === q.vocabIds.length;
    if (done) {
      const result = mistakes.size === 0 ? RESULT.CORRECT : RESULT.PARTIAL;
      this.results.set(questionId, { result, questionId, type: 'matching', vocabIds: q.vocabIds, mistakes: [...mistakes] });
    }
    return { correct, firstTry, vocabId: correct ? leftId : leftId, done };
  }

  next() {
    if (this.index < this.questions.length) this.index += 1;
    return this.current;
  }

  /** Weighted score in [0, 1]. */
  score() {
    if (!this.questions.length) return 0;
    let sum = 0;
    for (const q of this.questions) sum += scoreWeight(this.results.get(q.id)?.result);
    return sum / this.questions.length;
  }

  correctCount() {
    return [...this.results.values()].filter((r) => isPositive(r.result)).length;
  }

  isPerfect() {
    return this.questions.length > 0 && this.questions.every((q) => isPositive(this.results.get(q.id)?.result));
  }

  /** Vocabulary IDs answered wrong or partially (for the review phase). */
  difficultVocabIds() {
    const ids = new Set();
    for (const r of this.results.values()) {
      if (r.type === 'matching') r.mistakes.forEach((id) => ids.add(id));
      else if (!isPositive(r.result)) ids.add(r.vocabId);
    }
    for (const set of this.pairMistakes.values()) set.forEach((id) => ids.add(id));
    return [...ids];
  }
}
