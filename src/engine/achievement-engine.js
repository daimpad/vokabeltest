/** Achievements unlocked from actual progress state (data/achievements.json). */
import { countLearnedWords } from './review-engine.js';

const pairTarget = (pair) => pair.split('>')[1];

function completedLessonIds(progress, targetLang) {
  const ids = new Set();
  for (const [pair, lessons] of Object.entries(progress.lessons ?? {})) {
    if (targetLang && pairTarget(pair) !== targetLang) continue;
    for (const [id, rec] of Object.entries(lessons)) if (rec.completed) ids.add(targetLang ? id : `${pair}:${id}`);
  }
  return ids;
}

export function conditionValue(condition, progress) {
  switch (condition.type) {
    case 'lessonsCompleted': return completedLessonIds(progress, condition.targetLang).size;
    case 'perfectTests': return progress.stats?.perfectLessons ?? 0;
    case 'wordsLearned': return countLearnedWords(progress.vocab);
    case 'distinctTargetLanguages': {
      const langs = new Set();
      for (const [pair, lessons] of Object.entries(progress.lessons ?? {})) {
        if (Object.values(lessons).some((r) => r.completed)) langs.add(pairTarget(pair));
      }
      return langs.size;
    }
    case 'comeback': return progress.stats?.comebacks ?? 0;
    case 'bossesPassed': {
      let n = 0;
      for (const [pair, bosses] of Object.entries(progress.bosses ?? {})) {
        if (condition.targetLang && pairTarget(pair) !== condition.targetLang) continue;
        n += Object.values(bosses).filter((b) => b.passed).length;
      }
      return n;
    }
    default: return 0;
  }
}

export function conditionTarget(condition) {
  return condition.type === 'comeback' ? 1 : condition.count;
}

/** IDs of achievements whose condition is met but which are not yet unlocked. */
export function findNewAchievements(progress, definitions) {
  return definitions
    .filter((a) => !progress.achievements?.[a.id])
    .filter((a) => conditionValue(a.condition, progress) >= conditionTarget(a.condition))
    .map((a) => a.id);
}
