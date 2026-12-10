/** Daily challenges chosen deterministically from the local date (works offline). */
import { hashSeed } from '../utils/random.js';

export const COUNTERS = ['newWords', 'lessonsCompleted', 'correctAnswers', 'reviewAnswers', 'survivalRuns'];

export function challengeForDate(dateStr, pool) {
  if (!pool.length) return null;
  return pool[hashSeed(`lq-${dateStr}`) % pool.length];
}

export function emptyDaily(dateStr, pool) {
  const c = challengeForDate(dateStr, pool);
  return { date: dateStr, challengeId: c?.id ?? null, counters: Object.fromEntries(COUNTERS.map((k) => [k, 0])), rewarded: false };
}

/** Returns today's daily state, resetting counters when the date changed. */
export function ensureDaily(daily, dateStr, pool) {
  if (daily?.date === dateStr && pool.some((c) => c.id === daily.challengeId)) return daily;
  return emptyDaily(dateStr, pool);
}

/**
 * Increments a counter and reports whether today's challenge was completed by this step.
 * @returns {{ daily: object, completed: object|null }}
 */
export function incrementCounter(daily, counter, amount, pool) {
  if (!COUNTERS.includes(counter) || amount <= 0) return { daily, completed: null };
  const d = { ...daily, counters: { ...daily.counters, [counter]: (daily.counters[counter] ?? 0) + amount } };
  const challenge = pool.find((c) => c.id === d.challengeId);
  if (challenge && !d.rewarded && challenge.type === counter && d.counters[counter] >= challenge.target) {
    d.rewarded = true;
    return { daily: d, completed: challenge };
  }
  return { daily: d, completed: null };
}

export function challengeProgress(daily, pool) {
  const challenge = pool.find((c) => c.id === daily?.challengeId);
  if (!challenge) return null;
  const value = Math.min(challenge.target, daily.counters[challenge.type] ?? 0);
  return { challenge, value, done: daily.rewarded, ratio: value / challenge.target };
}
