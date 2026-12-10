import { describe, it, expect } from 'vitest';
import { createLessonPlan, createReviewSession, createBossSession } from '../../src/engine/lesson-engine.js';
import { createProgress, recordAnswer, recordSelfAssessment, completeLesson, completeBoss, pairKey } from '../../src/engine/progress-engine.js';
import { loadProgress, saveProgress } from '../../src/engine/storage-engine.js';
import { getMapState } from '../../src/engine/unlock-engine.js';
import { getReviewQueue } from '../../src/engine/review-engine.js';
import { levelForXp } from '../../src/engine/xp-engine.js';
import { primary } from '../../src/engine/vocab.js';
import { vocabulary, vocabById, lessonsData, languageByCode, engineConfig, worlds } from '../../src/app/data.js';
import { createMemoryStorage } from '../fixtures/memory-storage.js';

const T = '2026-12-10';
const ctx = { today: T, config: engineConfig };

/** Answers a question correctly (or deliberately wrong) the way the UI would. */
function answer(session, q, correct = true) {
  if (q.type === 'matching') {
    return q.left.map((l) => session.answerPair(q.id, l.id, correct ? l.id : q.right.find((r) => r.id !== l.id).id));
  }
  const vocab = vocabById.get(q.vocabId);
  if (q.type === 'typing' || (q.type === 'cloze' && q.typed)) {
    return session.answer(q.id, { text: correct ? (q.type === 'cloze' ? q.gapAnswer : primary(vocab, q.answerLang)) : 'zzz' });
  }
  return session.answer(q.id, { optionId: correct ? q.answerId : q.options.find((o) => o.id !== q.answerId).id });
}

function runSession(progress, session, { wrongIds = new Set(), lang }) {
  for (const q of session.questions) {
    const r = answer(session, q, !wrongIds.has(q.vocabId));
    if (q.type === 'matching') {
      r.filter((x) => x?.correct).forEach((x) => recordAnswer(progress, { vocab: vocabById.get(x.vocabId), lang, result: x.firstTry ? 'correct' : 'wrong', mode: session.mode }, ctx));
    } else {
      recordAnswer(progress, { vocab: vocabById.get(q.vocabId), lang, result: r.result, mode: session.mode }, ctx);
    }
    session.next();
  }
}

describe('complete learning cycle (de → ar)', () => {
  it('runs a lesson, awards XP, builds the review list, unlocks and survives a reload', () => {
    const storage = createMemoryStorage();
    const progress = createProgress({ today: T, challenges: engineConfig.challenges, settings: { sourceLang: 'de', targetLang: 'ar' } });
    const pair = pairKey('de', 'ar');
    const lesson = lessonsData.lessons[0];
    const plan = createLessonPlan({ lesson, structure: lessonsData.structure, vocabById, vocabulary, languages: languageByCode, source: 'de', target: 'ar', seed: 'it-1' });

    // 1–2: intro and flashcards
    expect(plan.words).toHaveLength(lesson.vocabIds.length);
    for (const card of plan.flashcards) recordSelfAssessment(progress, { vocab: vocabById.get(card.vocabId), lang: 'ar', rating: 'known' }, ctx);
    expect(Object.keys(progress.vocab.ar)).toHaveLength(lesson.vocabIds.length);
    expect(progress.xp).toBe(0); // self-assessment gives no XP

    // 3: exercises
    runSession(progress, plan.exercises, { lang: 'ar' });
    expect(plan.exercises.finished).toBe(true);
    const xpAfterExercises = progress.xp;
    expect(xpAfterExercises).toBeGreaterThan(0);

    // 4: final test with one deliberate mistake
    const wrongId = plan.test.questions[0].vocabId;
    runSession(progress, plan.test, { lang: 'ar', wrongIds: new Set([wrongId]) });
    const score = plan.test.score();
    expect(score).toBeLessThan(1);
    expect(score).toBeGreaterThanOrEqual(0.7);

    // 5: results
    const outcome = completeLesson(progress, { pair, lessonId: lesson.id, score, perfect: plan.test.isPerfect(), minScore: plan.minScore, starThresholds: plan.starThresholds }, ctx);
    expect(outcome.passed).toBe(true);
    expect(outcome.achievements).toEqual(expect.arrayContaining(['first_steps', 'arabic_starter']));
    expect(progress.level).toBe(levelForXp(progress.xp, engineConfig.levels).level);

    // 6: review of difficult words
    expect(plan.test.difficultVocabIds()).toContain(wrongId);
    expect(getReviewQueue(progress.vocab.ar, T, engineConfig.reviewConfig)[0]).toBe(wrongId);
    const review = createReviewSession({ vocabIds: plan.test.difficultVocabIds(), vocabById, vocabulary, languages: languageByCode, source: 'de', target: 'ar', rng: plan.rng });
    const xpBeforeReview = progress.xp;
    runSession(progress, review, { lang: 'ar' });
    expect(progress.xp - xpBeforeReview).toBe(5 * review.questions.length);

    // unlocking
    expect(getMapState(lessonsData, { lessons: progress.lessons[pair], bosses: progress.bosses[pair] }).currentId).toBe('l02_numbers_time');

    // reload
    saveProgress(storage, progress);
    const restored = loadProgress(storage, { today: T }).progress;
    expect(restored).toEqual(progress);
  });

  it('passes a boss battle and unlocks the next world', () => {
    const progress = createProgress({ today: T, challenges: engineConfig.challenges });
    const pair = pairKey('fr', 'es');
    progress.lessons[pair] = Object.fromEntries(worlds[0].lessonIds.map((id) => [id, { completed: true, bestScore: 1, stars: 3, attempts: 1, perfect: true, completedAt: T }]));
    const boss = createBossSession({ world: worlds[0], lessons: lessonsData.lessons, vocabById, vocabulary, languages: languageByCode, source: 'fr', target: 'es', seed: 'boss' });
    expect(boss.questions).toHaveLength(worlds[0].boss.questionCount);
    runSession(progress, boss, { lang: 'es' });
    const o = completeBoss(progress, { pair, bossId: worlds[0].boss.id, score: boss.score(), passThreshold: worlds[0].boss.passThreshold }, ctx);
    expect(o).toMatchObject({ passed: true, bossBonus: 30 });
    expect(getMapState(lessonsData, { lessons: progress.lessons[pair], bosses: progress.bosses[pair] }).currentId).toBe('l04_food');
  });
});
