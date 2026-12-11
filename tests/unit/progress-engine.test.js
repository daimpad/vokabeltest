import { describe, it, expect } from 'vitest';
import { createProgress, recordAnswer, recordSelfAssessment, completeLesson, completeBoss, recordSurvival, touch, starsForScore, pairKey } from '../../src/engine/progress-engine.js';
import { engineConfig, vocabById } from '../../src/app/data.js';

const ctx = (today = '2026-12-10') => ({ today, config: engineConfig });
const fresh = () => createProgress({ today: '2026-12-10', challenges: engineConfig.challenges });

describe('progress engine', () => {
  it('awards XP per answer and updates statistics and vocabulary status', () => {
    const p = fresh();
    const o = recordAnswer(p, { vocab: vocabById.get('food_001'), lang: 'fr', result: 'correct', mode: 'exercise' }, ctx());
    expect(o.answerXp).toBe(10);
    expect(p.stats).toMatchObject({ answered: 1, correctAnswers: 1 });
    expect(p.vocab.fr.food_001).toMatchObject({ box: 1, correct: 1 });
    expect(p.recent[0]).toEqual({ lang: 'fr', id: 'food_001' });
  });
  it('awards 15 XP for difficult vocabulary and none for wrong answers', () => {
    const p = fresh();
    expect(recordAnswer(p, { vocab: vocabById.get('nature_013'), lang: 'es', result: 'correct', mode: 'test' }, ctx()).answerXp).toBe(15);
    expect(recordAnswer(p, { vocab: vocabById.get('food_002'), lang: 'es', result: 'wrong', mode: 'test' }, ctx()).answerXp).toBe(0);
    expect(p.vocab.es.food_002.last).toBe('wrong');
  });
  it('reports a level-up', () => {
    const p = fresh();
    p.xp = 95;
    const o = recordAnswer(p, { vocab: vocabById.get('food_001'), lang: 'fr', result: 'correct', mode: 'test' }, ctx());
    expect(o.levelUp).toEqual({ from: 1, to: 2 });
    expect(p.level).toBe(2);
  });
  it('gives the perfect bonus only once per lesson and pair', () => {
    const p = fresh();
    const e = { pair: 'de>fr', lessonId: 'l01_greetings', score: 1, perfect: true, minScore: 0.7, starThresholds: [0.7, 0.85, 1] };
    const first = completeLesson(p, e, ctx());
    expect(first).toMatchObject({ passed: true, firstCompletion: true, stars: 3, perfectBonus: 50 });
    expect(first.achievements).toEqual(expect.arrayContaining(['first_steps', 'perfect_score']));
    const second = completeLesson(p, e, ctx());
    expect(second.perfectBonus).toBeUndefined();
    expect(second.firstCompletion).toBe(false);
    expect(p.lessons['de>fr'].l01_greetings.attempts).toBe(2);
  });
  it('does not complete a lesson below the threshold but keeps the best score', () => {
    const p = fresh();
    const o = completeLesson(p, { pair: 'de>fr', lessonId: 'l01_greetings', score: 0.5, perfect: false, minScore: 0.7, starThresholds: [0.7, 0.85, 1] }, ctx());
    expect(o.passed).toBe(false);
    expect(p.lessons['de>fr'].l01_greetings).toMatchObject({ completed: false, bestScore: 0.5, stars: 0 });
  });
  it('awards the boss bonus once', () => {
    const p = fresh();
    expect(completeBoss(p, { pair: 'de>es', bossId: 'boss_world_1', score: 0.8, passThreshold: 0.75 }, ctx()).bossBonus).toBe(30);
    expect(completeBoss(p, { pair: 'de>es', bossId: 'boss_world_1', score: 0.9, passThreshold: 0.75 }, ctx()).bossBonus).toBeUndefined();
    expect(p.achievements.spanish_challenger).toBe('2026-12-10');
  });
  it('detects a comeback after a break and rewards it on the next completed lesson', () => {
    const p = fresh();
    touch(p, ctx('2026-12-01'));
    const e = { pair: 'de>en', lessonId: 'l01_greetings', score: 0.8, perfect: false, minScore: 0.7, starThresholds: [0.7, 0.85, 1] };
    const o = completeLesson(p, e, ctx('2026-12-05'));
    expect(o.achievements).toContain('comeback');
    expect(p.streak.current).toBe(1);
  });
  it('stores survival records', () => {
    const p = fresh();
    expect(recordSurvival(p, { pair: 'de>fr', correct: 12 }, ctx()).newRecord).toBe(true);
    expect(recordSurvival(p, { pair: 'de>fr', correct: 8 }, ctx()).newRecord).toBe(false);
    expect(p.records.survival['de>fr']).toBe(12);
  });
  it('counts new words for the daily challenge', () => {
    const p = fresh();
    p.daily = { date: '2026-12-10', challengeId: 'new_words_10', counters: { newWords: 9, lessonsCompleted: 0, correctAnswers: 0, reviewAnswers: 0, survivalRuns: 0 }, rewarded: false };
    const o = recordSelfAssessment(p, { vocab: vocabById.get('food_003'), lang: 'ar', rating: 'known' }, ctx());
    expect(o.challenge.id).toBe('new_words_10');
    expect(o.xp).toBe(20);
    expect(recordSelfAssessment(p, { vocab: vocabById.get('food_003'), lang: 'ar', rating: 'known' }, ctx()).challenge).toBeNull();
  });
  it('computes stars and pair keys', () => {
    expect(starsForScore(0.69, [0.7, 0.85, 1])).toBe(0);
    expect(starsForScore(0.875, [0.7, 0.85, 1])).toBe(2);
    expect(pairKey('ar', 'de')).toBe('ar>de');
  });
});
