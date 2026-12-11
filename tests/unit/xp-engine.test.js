import { describe, it, expect } from 'vitest';
import { levelForXp, xpForAnswer } from '../../src/engine/xp-engine.js';
import { levelSystem } from '../../src/app/data.js';

const { levels, xpRules } = levelSystem;

describe('xpForAnswer', () => {
  it('follows the configured rules', () => {
    expect(xpForAnswer({ result: 'correct' }, xpRules)).toBe(10);
    expect(xpForAnswer({ result: 'variant' }, xpRules)).toBe(10);
    expect(xpForAnswer({ result: 'correct', difficult: true }, xpRules)).toBe(15);
    expect(xpForAnswer({ result: 'correct', mode: 'review' }, xpRules)).toBe(5);
    expect(xpForAnswer({ result: 'partial' }, xpRules)).toBe(0);
    expect(xpForAnswer({ result: 'wrong' }, xpRules)).toBe(0);
  });
});

describe('levelForXp', () => {
  it.each([
    [0, 1, 'Rookie'], [99, 1, 'Rookie'], [100, 2, 'Explorer'], [249, 2, 'Explorer'],
    [250, 3, 'Challenger'], [500, 4, 'Advanced'], [900, 5, 'Master'], [1500, 6, 'Legend'], [99999, 6, 'Legend'],
  ])('%i XP → level %i (%s)', (xp, level, name) => {
    expect(levelForXp(xp, levels)).toMatchObject({ level, name });
  });
  it('reports progress to the next level', () => {
    const info = levelForXp(175, levels);
    expect(info.xpIntoLevel).toBe(75);
    expect(info.xpForNext).toBe(75);
    expect(info.progress).toBeCloseTo(0.5);
    expect(levelForXp(2000, levels).progress).toBe(1);
  });
  it('treats invalid values as zero', () => {
    expect(levelForXp(-5, levels).level).toBe(1);
    expect(levelForXp(undefined, levels).level).toBe(1);
  });
});
