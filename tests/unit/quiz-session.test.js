import { describe, it, expect } from 'vitest';
import { QuizSession } from '../../src/engine/quiz-session.js';
import { buildMultipleChoice, buildTyping, buildMatching } from '../../src/engine/question-factory.js';
import { createRng } from '../../src/utils/random.js';
import { vocabulary, vocabById, languageByCode } from '../../src/app/data.js';

const opts = { source: 'de', target: 'fr', rng: createRng(1) };
const session = (questions, extra = {}) => new QuizSession({ questions, mode: 'test', vocabById, languages: languageByCode, ...extra });

describe('QuizSession', () => {
  it('scores each question only once (no double XP by repeated clicks)', () => {
    const q = buildMultipleChoice(vocabById.get('food_001'), vocabulary, opts);
    const s = session([q]);
    expect(s.answer(q.id, { optionId: q.answerId }).result).toBe('correct');
    expect(s.answer(q.id, { optionId: q.answerId })).toBeNull();
    expect(s.correctCount()).toBe(1);
  });
  it('computes weighted scores and perfection', () => {
    const qs = ['food_001', 'food_002'].map((id) => buildTyping(vocabById.get(id), opts));
    const s = session(qs);
    s.answer(qs[0].id, { text: 'pomme' });
    s.answer(qs[1].id, { text: 'xyz' });
    expect(s.score()).toBe(0.5);
    expect(s.isPerfect()).toBe(false);
    expect(s.difficultVocabIds()).toEqual(['food_002']);
  });
  it('handles matching pairs and records mistakes', () => {
    const words = ['food_001', 'food_002', 'food_003'].map((id) => vocabById.get(id));
    const q = buildMatching(words, { ...opts, size: 3 });
    const s = session([q]);
    expect(s.answerPair(q.id, 'food_001', 'food_002').correct).toBe(false);
    expect(s.answerPair(q.id, 'food_001', 'food_001')).toMatchObject({ correct: true, firstTry: false });
    expect(s.answerPair(q.id, 'food_001', 'food_001')).toBeNull();
    expect(s.answerPair(q.id, 'food_002', 'food_002')).toMatchObject({ correct: true, firstTry: true, done: false });
    expect(s.answerPair(q.id, 'food_003', 'food_003').done).toBe(true);
    expect(s.results.get(q.id).result).toBe('partial');
    expect(s.difficultVocabIds()).toEqual(['food_001']);
  });
  it('ends a survival run after too many mistakes', () => {
    const qs = ['food_001', 'food_002', 'food_003', 'food_004', 'food_005'].map((id) => buildTyping(vocabById.get(id), opts));
    const s = session(qs, { mode: 'survival', maxMistakes: 3 });
    for (const q of qs.slice(0, 3)) { s.answer(q.id, { text: '?' }); s.next(); }
    expect(s.finished).toBe(false);
    s.answer(qs[3].id, { text: '?' });
    expect(s.finished).toBe(true);
    expect(s.failedOut).toBe(true);
  });
});
