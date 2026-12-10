import { describe, it, expect } from 'vitest';
import { applyResult, applySelfAssessment, statusOf, getReviewQueue, countLearnedWords, STATUS } from '../../src/engine/review-engine.js';
import { reviewConfig } from '../../src/app/data.js';

const T = '2026-12-10';

describe('spaced repetition', () => {
  it('moves correct answers up a box with growing intervals', () => {
    let r = applyResult(undefined, 'correct', T, reviewConfig);
    expect(r).toMatchObject({ box: 1, due: '2026-12-11', correct: 1 });
    r = applyResult(r, 'correct', '2026-12-11', reviewConfig);
    expect(r).toMatchObject({ box: 2, due: '2026-12-13' });
    r = applyResult(r, 'correct', '2026-12-13', reviewConfig);
    expect(r).toMatchObject({ box: 3, due: '2026-12-17' });
  });
  it('resets wrong answers and makes them due immediately', () => {
    let r = { box: 4, due: '2027-01-01', correct: 4, wrong: 0, last: 'correct', lastSeen: T };
    r = applyResult(r, 'wrong', T, reviewConfig);
    expect(r).toMatchObject({ box: 1, due: T, wrong: 1, last: 'wrong' });
    expect(statusOf(r, T, reviewConfig)).toBe(STATUS.UNCERTAIN);
  });
  it('derives the five learning states', () => {
    expect(statusOf(undefined, T, reviewConfig)).toBe(STATUS.NEW);
    expect(statusOf({ box: 1, due: '2026-12-11', last: 'correct', correct: 1, lastSeen: T }, T, reviewConfig)).toBe(STATUS.LEARNING);
    expect(statusOf({ box: 3, due: '2026-12-20', last: 'correct', correct: 3, lastSeen: T }, T, reviewConfig)).toBe(STATUS.LEARNED);
    expect(statusOf({ box: 3, due: '2026-12-09', last: 'correct', correct: 3, lastSeen: T }, T, reviewConfig)).toBe(STATUS.DUE);
    expect(statusOf({ box: 1, due: T, last: 'partial', correct: 0, lastSeen: T }, T, reviewConfig)).toBe(STATUS.UNCERTAIN);
  });
  it('orders the review queue: uncertain first, then oldest due', () => {
    const records = {
      a: { box: 2, due: '2026-12-08', last: 'correct', correct: 2, lastSeen: '2026-12-06' },
      b: { box: 1, due: T, last: 'wrong', wrong: 1, lastSeen: T },
      c: { box: 2, due: '2026-12-05', last: 'correct', correct: 2, lastSeen: '2026-12-03' },
      d: { box: 3, due: '2027-01-01', last: 'correct', correct: 3, lastSeen: T },
    };
    expect(getReviewQueue(records, T, reviewConfig)).toEqual(['b', 'c', 'a']);
  });
  it('handles flashcard self-assessment without promoting the word', () => {
    const r = applySelfAssessment(undefined, 'known', T);
    expect(r.box).toBe(0);
    expect(statusOf(r, T, reviewConfig)).toBe(STATUS.LEARNING);
    expect(statusOf(applySelfAssessment(r, 'unknown', T), T, reviewConfig)).toBe(STATUS.UNCERTAIN);
  });
  it('counts words answered correctly at least once', () => {
    expect(countLearnedWords({ fr: { a: { correct: 1 }, b: { correct: 0 } }, es: { a: { correct: 2 } } })).toBe(2);
  });
});
