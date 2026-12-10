/** Loads the knowledge base (bundled JSON) and builds lookup indexes. */
import languagesJson from '../../data/languages.json';
import vocabulary from '../../data/vocabulary.json';
import lessonsJson from '../../data/lessons.json';
import levelSystem from '../../data/level-system.json';
import achievementsJson from '../../data/achievements.json';
import challengesJson from '../../data/challenges.json';
import reviewConfig from '../../data/review-config.json';
import metadata from '../../data/content-metadata.json';

export const languages = languagesJson.languages;
export const languageCodes = languages.map((l) => l.code);
export const languageByCode = Object.fromEntries(languages.map((l) => [l.code, l]));
export { vocabulary, levelSystem, reviewConfig, metadata };
export const lessonsData = lessonsJson;
export const lessons = lessonsJson.lessons;
export const worlds = lessonsJson.worlds;
export const achievements = achievementsJson.achievements;
export const challenges = challengesJson.challenges;

export const vocabById = new Map(vocabulary.map((v) => [v.id, v]));
export const lessonById = new Map(lessons.map((l) => [l.id, l]));
export const worldById = new Map(worlds.map((w) => [w.id, w]));
export const bossById = new Map(worlds.map((w) => [w.boss.id, w]));

/** Config object expected by the progress engine. */
export const engineConfig = {
  levels: levelSystem.levels,
  xpRules: levelSystem.xpRules,
  reviewConfig,
  challenges,
  achievements,
};

export const knowledgeBase = {
  languages: languagesJson, vocabulary, lessons: lessonsJson, levelSystem,
  achievements: achievementsJson, challenges: challengesJson, reviewConfig, metadata,
};
