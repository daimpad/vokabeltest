import { describe, it, expect } from 'vitest';
import { registerActivity } from '../../src/engine/streak-engine.js';
import { challengeForDate, ensureDaily, incrementCounter, challengeProgress } from '../../src/engine/challenge-engine.js';
import { findNewAchievements, conditionValue } from '../../src/engine/achievement-engine.js';
import { getMapState, isUnlocked } from '../../src/engine/unlock-engine.js';
import { createProgress } from '../../src/engine/progress-engine.js';
import { challenges, achievements, lessonsData } from '../../src/app/data.js';

describe('streaks', () => {
  it('extends on consecutive days and restarts after a gap without penalty', () => {
    let { streak } = registerActivity(undefined, '2026-12-01');
    expect(streak.current).toBe(1);
    ({ streak } = registerActivity(streak, '2026-12-01'));
    expect(streak.current).toBe(1);
    ({ streak } = registerActivity(streak, '2026-12-02'));
    expect(streak).toMatchObject({ current: 2, longest: 2 });
    const r = registerActivity(streak, '2026-12-06');
    expect(r.gapDays).toBe(4);
    expect(r.streak).toMatchObject({ current: 1, longest: 2 });
  });
  it('works across month and year boundaries', () => {
    const { streak } = registerActivity({ current: 5, longest: 5, lastActiveDate: '2026-12-31' }, '2027-01-01');
    expect(streak.current).toBe(6);
  });
});

describe('daily challenges', () => {
  it('chooses deterministically from the date', () => {
    expect(challengeForDate('2026-12-10', challenges)).toEqual(challengeForDate('2026-12-10', challenges));
    const picked = new Set(Array.from({ length: 30 }, (_, i) => challengeForDate(`2026-11-${String(i + 1).padStart(2, '0')}`, challenges).id));
    expect(picked.size).toBeGreaterThan(1);
  });
  it('resets counters on a new day', () => {
    const d1 = ensureDaily(null, '2026-12-10', challenges);
    const { daily } = incrementCounter(d1, 'correctAnswers', 3, challenges);
    expect(ensureDaily(daily, '2026-12-10', challenges)).toBe(daily);
    expect(ensureDaily(daily, '2026-12-11', challenges).counters.correctAnswers).toBe(0);
  });
  it('completes and rewards only once', () => {
    const pool = [{ id: 'c', type: 'correctAnswers', target: 2, xp: 20 }];
    let daily = ensureDaily(null, '2026-12-10', pool);
    let r = incrementCounter(daily, 'correctAnswers', 1, pool);
    expect(r.completed).toBeNull();
    r = incrementCounter(r.daily, 'correctAnswers', 1, pool);
    expect(r.completed.id).toBe('c');
    r = incrementCounter(r.daily, 'correctAnswers', 1, pool);
    expect(r.completed).toBeNull();
    expect(challengeProgress(r.daily, pool)).toMatchObject({ value: 2, done: true });
  });
});

describe('achievements', () => {
  it('unlocks from actual progress events', () => {
    const p = createProgress({ today: '2026-12-10' });
    expect(findNewAchievements(p, achievements)).toEqual([]);
    p.lessons['de>ar'] = { l01_greetings: { completed: true } };
    expect(findNewAchievements(p, achievements).sort()).toEqual(['arabic_starter', 'first_steps']);
  });
  it('counts distinct target languages for Polyglot', () => {
    const p = createProgress({});
    p.lessons = { 'de>fr': { l01_greetings: { completed: true } }, 'en>fr': { l01_greetings: { completed: true } }, 'de>es': { l01_greetings: { completed: true } } };
    expect(conditionValue({ type: 'distinctTargetLanguages' }, p)).toBe(2);
    p.lessons['fr>ar'] = { l01_greetings: { completed: true } };
    expect(findNewAchievements(p, achievements)).toContain('polyglot');
  });
  it('requires all ten French lessons for French Master (independent of the source language)', () => {
    const p = createProgress({});
    const ids = lessonsData.lessons.map((l) => l.id);
    p.lessons['de>fr'] = Object.fromEntries(ids.slice(0, 5).map((id) => [id, { completed: true }]));
    p.lessons['en>fr'] = Object.fromEntries(ids.slice(4).map((id) => [id, { completed: true }]));
    expect(findNewAchievements(p, achievements)).toContain('french_master');
  });
  it('does not unlock twice', () => {
    const p = createProgress({});
    p.lessons['de>en'] = { l01_greetings: { completed: true } };
    p.achievements.first_steps = '2026-12-01';
    expect(findNewAchievements(p, achievements)).not.toContain('first_steps');
  });
});

describe('unlocking', () => {
  it('starts with only the first lesson available', () => {
    const map = getMapState(lessonsData, {});
    expect(map.currentId).toBe('l01_greetings');
    const states = map.worlds.flatMap((w) => [...w.lessons, w.boss]).map((n) => n.state);
    expect(states.filter((s) => s === 'current')).toHaveLength(1);
    expect(states.filter((s) => s === 'locked')).toHaveLength(12);
  });
  it('unlocks the next lesson after completing the previous one', () => {
    const pair = { lessons: { l01_greetings: { completed: true, stars: 2 } } };
    const map = getMapState(lessonsData, pair);
    expect(map.currentId).toBe('l02_numbers_time');
    expect(map.worlds[0].lessons[0]).toMatchObject({ state: 'completed', stars: 2 });
  });
  it('gates the next world behind the boss battle', () => {
    const done = { completed: true };
    const pair = { lessons: { l01_greetings: done, l02_numbers_time: done, l03_family: done } };
    let map = getMapState(lessonsData, pair);
    expect(map.currentId).toBe('boss_world_1');
    expect(map.worlds[1].lessons[0].state).toBe('locked');
    map = getMapState(lessonsData, { ...pair, bosses: { boss_world_1: { passed: true } } });
    expect(map.currentId).toBe('l04_food');
  });
  it('supports an open unlock mode via configuration', () => {
    const lesson = lessonsData.lessons[5];
    expect(isUnlocked(lesson, {}, { mode: 'sequential' })).toBe(false);
    expect(isUnlocked(lesson, {}, { mode: 'open' })).toBe(true);
  });
});
