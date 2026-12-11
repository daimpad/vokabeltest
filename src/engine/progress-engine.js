/**
 * Progress engine: applies learning events to the progress object (mutating it)
 * and returns an outcome { xp, levelUp, achievements, challenge, ... } for the UI.
 *
 * `ctx` = { today: 'YYYY-MM-DD', config } where config holds
 *   { levels, xpRules, reviewConfig, challenges, achievements }.
 */
import { levelForXp, xpForAnswer } from './xp-engine.js';
import { applyResult, applySelfAssessment } from './review-engine.js';
import { registerActivity, emptyStreak } from './streak-engine.js';
import { ensureDaily, incrementCounter, emptyDaily } from './challenge-engine.js';
import { findNewAchievements } from './achievement-engine.js';
import { isPositive, RESULT } from './answer-evaluator.js';
import { isDifficult } from './vocab.js';

export const SCHEMA_VERSION = 1;
export const RECENT_LIMIT = 8;
export const pairKey = (source, target) => `${source}>${target}`;

export function emptyStats() {
  return { answered: 0, correctAnswers: 0, partialAnswers: 0, wrongAnswers: 0, lessonsCompleted: 0, perfectLessons: 0, bossesPassed: 0, comebacks: 0 };
}

export function createProgress({ today, settings = {}, challenges = [] } = {}) {
  return {
    app: 'language-quest',
    schemaVersion: SCHEMA_VERSION,
    createdAt: today ?? null,
    lastActivity: null,
    settings: { uiLang: 'de', sourceLang: 'de', targetLang: 'en', ...settings },
    xp: 0,
    level: 1,
    lessons: {},
    bosses: {},
    vocab: {},
    stats: emptyStats(),
    achievements: {},
    streak: emptyStreak(),
    daily: today ? emptyDaily(today, challenges) : null,
    records: { survival: {} },
    recent: [],
    flags: { comebackPending: false },
  };
}

function newOutcome() {
  return { xp: 0, levelUp: null, achievements: [], challenge: null };
}

function addXp(progress, amount, outcome, levels) {
  if (!amount) return;
  const before = levelForXp(progress.xp, levels).level;
  progress.xp += amount;
  const after = levelForXp(progress.xp, levels).level;
  progress.level = after;
  outcome.xp += amount;
  if (after > before) outcome.levelUp = { from: outcome.levelUp?.from ?? before, to: after };
}

function bumpDaily(progress, counter, amount, outcome, ctx) {
  progress.daily = ensureDaily(progress.daily, ctx.today, ctx.config.challenges);
  const { daily, completed } = incrementCounter(progress.daily, counter, amount, ctx.config.challenges);
  progress.daily = daily;
  if (completed) {
    outcome.challenge = completed;
    addXp(progress, completed.xp, outcome, ctx.config.levels);
  }
}

function finish(progress, outcome, ctx) {
  for (const id of findNewAchievements(progress, ctx.config.achievements)) {
    progress.achievements[id] = ctx.today;
    outcome.achievements.push(id);
  }
  return outcome;
}

/** Registers activity for today: streak, daily reset, comeback detection. */
export function touch(progress, ctx) {
  const { streak, gapDays } = registerActivity(progress.streak, ctx.today);
  const comebackGap = ctx.config.achievements.find((a) => a.condition.type === 'comeback')?.condition.gapDays ?? 3;
  if (gapDays >= comebackGap) progress.flags.comebackPending = true;
  progress.streak = streak;
  progress.daily = ensureDaily(progress.daily, ctx.today, ctx.config.challenges);
  progress.lastActivity = ctx.today;
}

function vocabRecord(progress, lang, id) {
  progress.vocab[lang] ??= {};
  return progress.vocab[lang][id];
}

function pushRecent(progress, lang, id) {
  progress.recent = [{ lang, id }, ...progress.recent.filter((r) => !(r.lang === lang && r.id === id))].slice(0, RECENT_LIMIT);
}

/**
 * Records one evaluated answer.
 * @param {object} e { vocab, lang (target language), result, mode }
 */
export function recordAnswer(progress, e, ctx) {
  const outcome = newOutcome();
  touch(progress, ctx);
  const before = vocabRecord(progress, e.lang, e.vocab.id);
  const isNew = !before;
  progress.vocab[e.lang][e.vocab.id] = applyResult(before, e.result, ctx.today, ctx.config.reviewConfig);
  pushRecent(progress, e.lang, e.vocab.id);

  progress.stats.answered += 1;
  if (isPositive(e.result)) progress.stats.correctAnswers += 1;
  else if (e.result === RESULT.PARTIAL) progress.stats.partialAnswers += 1;
  else progress.stats.wrongAnswers += 1;

  const xp = xpForAnswer({ result: e.result, difficult: isDifficult(e.vocab, ctx.config.xpRules), mode: e.mode }, ctx.config.xpRules);
  addXp(progress, xp, outcome, ctx.config.levels);
  outcome.answerXp = xp;

  if (isNew) bumpDaily(progress, 'newWords', 1, outcome, ctx);
  if (isPositive(e.result)) bumpDaily(progress, 'correctAnswers', 1, outcome, ctx);
  if (e.mode === 'review') bumpDaily(progress, 'reviewAnswers', 1, outcome, ctx);
  return finish(progress, outcome, ctx);
}

/** Flashcard self-assessment: no XP (not verifiable), but introduces the word. */
export function recordSelfAssessment(progress, { vocab, lang, rating }, ctx) {
  const outcome = newOutcome();
  touch(progress, ctx);
  const before = vocabRecord(progress, lang, vocab.id);
  progress.vocab[lang][vocab.id] = applySelfAssessment(before, rating, ctx.today);
  pushRecent(progress, lang, vocab.id);
  if (!before) bumpDaily(progress, 'newWords', 1, outcome, ctx);
  return finish(progress, outcome, ctx);
}

export function starsForScore(score, thresholds) {
  return thresholds.filter((t) => score >= t - 1e-9).length;
}

/**
 * Completes a lesson attempt (final test). Perfect bonus is granted once per lesson and pair.
 * @param {object} e { pair, lessonId, score, perfect, minScore, starThresholds }
 */
export function completeLesson(progress, e, ctx) {
  const outcome = newOutcome();
  touch(progress, ctx);
  progress.lessons[e.pair] ??= {};
  const rec = progress.lessons[e.pair][e.lessonId] ?? { completed: false, bestScore: 0, stars: 0, attempts: 0, perfect: false, completedAt: null };
  const passed = e.score >= e.minScore - 1e-9;
  const firstCompletion = passed && !rec.completed;
  const firstPerfect = Boolean(e.perfect) && !rec.perfect;
  rec.attempts += 1;
  rec.bestScore = Math.max(rec.bestScore, e.score);
  rec.stars = Math.max(rec.stars, starsForScore(e.score, e.starThresholds));
  if (passed) { rec.completed = true; rec.completedAt ??= ctx.today; }
  if (firstPerfect) rec.perfect = true;
  progress.lessons[e.pair][e.lessonId] = rec;

  if (passed) {
    progress.stats.lessonsCompleted += 1;
    if (progress.flags.comebackPending) { progress.stats.comebacks += 1; progress.flags.comebackPending = false; }
    bumpDaily(progress, 'lessonsCompleted', 1, outcome, ctx);
  }
  if (firstPerfect) {
    progress.stats.perfectLessons += 1;
    addXp(progress, ctx.config.xpRules.perfectLessonBonus, outcome, ctx.config.levels);
    outcome.perfectBonus = ctx.config.xpRules.perfectLessonBonus;
  }
  Object.assign(outcome, { passed, firstCompletion, stars: rec.stars, score: e.score });
  return finish(progress, outcome, ctx);
}

/** Completes a boss battle. Bonus XP only for the first pass. */
export function completeBoss(progress, { pair, bossId, score, passThreshold }, ctx) {
  const outcome = newOutcome();
  touch(progress, ctx);
  progress.bosses[pair] ??= {};
  const rec = progress.bosses[pair][bossId] ?? { passed: false, bestScore: 0, attempts: 0, passedAt: null };
  const passed = score >= passThreshold - 1e-9;
  const firstPass = passed && !rec.passed;
  rec.attempts += 1;
  rec.bestScore = Math.max(rec.bestScore, score);
  if (passed) { rec.passed = true; rec.passedAt ??= ctx.today; }
  progress.bosses[pair][bossId] = rec;
  if (firstPass) {
    progress.stats.bossesPassed += 1;
    addXp(progress, ctx.config.xpRules.bossBonus, outcome, ctx.config.levels);
    outcome.bossBonus = ctx.config.xpRules.bossBonus;
  }
  Object.assign(outcome, { passed, firstPass, score });
  return finish(progress, outcome, ctx);
}

/** Stores a survival run; returns whether it is a new personal best. */
export function recordSurvival(progress, { pair, correct }, ctx) {
  const outcome = newOutcome();
  touch(progress, ctx);
  const best = progress.records.survival[pair] ?? 0;
  outcome.newRecord = correct > best;
  outcome.previousBest = best;
  if (outcome.newRecord) progress.records.survival[pair] = correct;
  bumpDaily(progress, 'survivalRuns', 1, outcome, ctx);
  return finish(progress, outcome, ctx);
}

/** Aggregates for the dashboard. */
export function completedLessonCount(progress, pair) {
  const lessons = pair ? { [pair]: progress.lessons[pair] ?? {} } : progress.lessons;
  return Object.values(lessons).reduce((n, l) => n + Object.values(l).filter((r) => r.completed).length, 0);
}
