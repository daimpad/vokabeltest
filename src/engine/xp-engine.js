/** XP rules and level calculation (configured in data/level-system.json). */
import { isPositive, RESULT } from './answer-evaluator.js';

/** Level information for an XP total. Levels must be sorted by minXp ascending. */
export function levelForXp(xp, levels) {
  const total = Math.max(0, Math.floor(xp || 0));
  let idx = 0;
  for (let i = 0; i < levels.length; i++) if (total >= levels[i].minXp) idx = i;
  const current = levels[idx];
  const next = levels[idx + 1] ?? null;
  const span = next ? next.minXp - current.minXp : 0;
  const into = total - current.minXp;
  return {
    level: current.level,
    name: current.name,
    minXp: current.minXp,
    nextMinXp: next?.minXp ?? null,
    nextName: next?.name ?? null,
    xpIntoLevel: into,
    xpForNext: next ? next.minXp - total : 0,
    progress: next ? Math.min(1, into / span) : 1,
  };
}

/**
 * XP for one evaluated answer.
 * @param {object} p
 * @param {string} p.result correct | variant | partial | wrong
 * @param {boolean} p.difficult vocabulary difficulty is in rules.difficultLevels
 * @param {string} p.mode exercise | test | boss | review | survival
 */
export function xpForAnswer({ result, difficult = false, mode = 'exercise' }, rules) {
  if (isPositive(result)) {
    if (mode === 'review' || mode === 'survival') return rules.reviewCorrect;
    return difficult ? rules.difficultCorrect : rules.correct;
  }
  if (result === RESULT.PARTIAL) return rules.partial ?? 0;
  return rules.wrong ?? 0;
}
