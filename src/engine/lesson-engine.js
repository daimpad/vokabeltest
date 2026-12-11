/**
 * Lesson flow: intro → training (flashcards) → exercises → final test → results → review.
 * Builds the question sets for lessons, boss battles, survival and review sessions.
 */
import { createRng } from '../utils/random.js';
import { buildFlashcard, buildMatching, buildQuestionSet, buildQuestion } from './question-factory.js';
import { QuizSession } from './quiz-session.js';

export const PHASES = ['intro', 'training', 'exercises', 'test', 'results', 'review'];

export const EXERCISE_PATTERN = ['mc', 'image', 'cloze', 'mc-reverse', 'image', 'cloze', 'typing'];
export const TEST_PATTERN = ['mc', 'typing', 'cloze', 'mc-reverse', 'typing', 'image', 'cloze-typed', 'typing'];
export const BOSS_PATTERN = ['typing', 'mc', 'cloze-typed', 'mc-reverse', 'typing', 'image', 'cloze', 'typing'];
export const SURVIVAL_PATTERN = ['mc', 'typing', 'cloze', 'mc-reverse', 'image'];
export const REVIEW_PATTERN = ['typing', 'mc', 'cloze'];

function resolve(ids, vocabById) {
  return ids.map((id) => vocabById.get(id)).filter(Boolean);
}

/**
 * @param {object} p { lesson, structure, vocabById, vocabulary, languages, source, target, seed }
 */
export function createLessonPlan({ lesson, structure, vocabById, vocabulary, languages, source, target, seed }) {
  const rng = createRng(seed ?? `${lesson.id}-${Date.now()}`);
  const words = resolve(lesson.vocabIds, vocabById);
  const opts = { source, target, rng };
  const exercises = [
    buildMatching(words, { ...opts, size: 5 }),
    ...buildQuestionSet(words, vocabulary, EXERCISE_PATTERN, Math.max(0, structure.exerciseCount - 1), opts),
  ];
  const test = buildQuestionSet(words, vocabulary, TEST_PATTERN, structure.testCount, opts);
  return {
    lesson,
    words,
    flashcards: words.map((v) => buildFlashcard(v, opts)),
    exercises: new QuizSession({ questions: exercises, mode: 'exercise', vocabById, languages }),
    test: new QuizSession({ questions: test, mode: 'test', vocabById, languages }),
    minScore: lesson.completion.minScore,
    starThresholds: structure.starThresholds,
    rng,
    source,
    target,
  };
}

/** Review phase at the end of a lesson: difficult words once more. */
export function createReviewSession({ vocabIds, vocabById, vocabulary, languages, source, target, rng, mode = 'review' }) {
  const words = resolve(vocabIds, vocabById);
  const questions = words.map((v, i) => buildQuestion(REVIEW_PATTERN[i % REVIEW_PATTERN.length], v, vocabulary, { source, target, rng }));
  return new QuizSession({ questions, mode, vocabById, languages });
}

export function createBossSession({ world, lessons, vocabById, vocabulary, languages, source, target, seed }) {
  const rng = createRng(seed ?? `${world.boss.id}-${Date.now()}`);
  const ids = lessons.filter((l) => world.lessonIds.includes(l.id)).flatMap((l) => l.vocabIds);
  const questions = buildQuestionSet(resolve(ids, vocabById), vocabulary, BOSS_PATTERN, world.boss.questionCount, { source, target, rng });
  return new QuizSession({ questions, mode: 'boss', vocabById, languages });
}

export function createSurvivalSession({ vocabIds, vocabById, vocabulary, languages, source, target, seed, count = 20, maxMistakes = 3 }) {
  const rng = createRng(seed ?? `survival-${Date.now()}`);
  const questions = buildQuestionSet(resolve(vocabIds, vocabById), vocabulary, SURVIVAL_PATTERN, count, { source, target, rng });
  return new QuizSession({ questions, mode: 'survival', vocabById, languages, maxMistakes });
}
