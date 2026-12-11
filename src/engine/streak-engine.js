/** Learning streaks without penalties: a gap simply starts a new series. */
import { daysBetween } from '../utils/dates.js';

export function emptyStreak() {
  return { current: 0, longest: 0, lastActiveDate: null };
}

/** Registers activity on `today`. Returns { streak, gapDays, extended }. */
export function registerActivity(streak, today) {
  const s = { ...emptyStreak(), ...streak };
  if (s.lastActiveDate === today) return { streak: s, gapDays: 0, extended: false };
  const gap = s.lastActiveDate ? daysBetween(s.lastActiveDate, today) : null;
  if (gap !== null && gap < 0) return { streak: s, gapDays: 0, extended: false }; // clock moved backwards
  s.current = gap === 1 ? s.current + 1 : 1;
  s.longest = Math.max(s.longest, s.current);
  s.lastActiveDate = today;
  return { streak: s, gapDays: gap ?? 0, extended: gap === 1 };
}
