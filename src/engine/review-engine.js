/**
 * Rule-based spaced repetition (Leitner boxes), configured in data/review-config.json.
 * A record: { box, due, correct, wrong, last, lastSeen }.
 */
import { addDays } from '../utils/dates.js';
import { isPositive, RESULT } from './answer-evaluator.js';

export const STATUS = Object.freeze({ NEW: 'new', LEARNING: 'learning', UNCERTAIN: 'uncertain', LEARNED: 'learned', DUE: 'due' });

export function emptyRecord() {
  return { box: 0, due: null, correct: 0, wrong: 0, last: null, lastSeen: null };
}

/** Applies an answer result and returns a new record. */
export function applyResult(record, result, today, config) {
  const r = { ...emptyRecord(), ...record };
  const maxBox = config.intervalsDays.length - 1;
  if (isPositive(result)) {
    r.box = Math.min(maxBox, r.box + 1);
    r.correct += 1;
    r.last = 'correct';
  } else if (result === RESULT.PARTIAL) {
    r.box = Math.max(1, config.partialKeepsBox ? r.box : r.box - 1);
    r.last = 'partial';
  } else {
    r.box = config.wrongResetsToBox;
    r.wrong += 1;
    r.last = 'wrong';
  }
  // Wrong answers are due again immediately; partial ones after the shortest interval.
  const days = r.last === 'wrong' ? 0 : r.last === 'partial' ? config.intervalsDays[1] : config.intervalsDays[r.box];
  r.due = addDays(today, days);
  r.lastSeen = today;
  return r;
}

/** Flashcard self-assessment: introduces the word without moving it up a box. */
export function applySelfAssessment(record, rating, today) {
  const r = { ...emptyRecord(), ...record };
  if (rating === 'unknown') r.last = 'wrong';
  else if (rating === 'unsure') r.last = 'partial';
  else if (!r.last) r.last = 'seen';
  if (!r.due || rating !== 'known') r.due = today;
  r.lastSeen = today;
  return r;
}

export function statusOf(record, today, config) {
  if (!record || (!record.lastSeen && !record.correct && !record.wrong)) return STATUS.NEW;
  if (record.last === 'wrong' || record.last === 'partial') return STATUS.UNCERTAIN;
  if (record.box > 0 && record.due && record.due <= today) return STATUS.DUE;
  if (record.box >= config.learnedBox) return STATUS.LEARNED;
  return STATUS.LEARNING;
}

/** Vocabulary IDs to review: uncertain first, then due (oldest first). */
export function getReviewQueue(vocabRecords, today, config, limit = config.sessionSize) {
  const items = Object.entries(vocabRecords ?? {})
    .map(([id, rec]) => ({ id, rec, status: statusOf(rec, today, config) }))
    .filter((x) => x.status === STATUS.UNCERTAIN || x.status === STATUS.DUE);
  items.sort((a, b) => {
    if (a.status !== b.status) return a.status === STATUS.UNCERTAIN ? -1 : 1;
    return (a.rec.due ?? '').localeCompare(b.rec.due ?? '') || a.id.localeCompare(b.id);
  });
  return items.slice(0, limit).map((x) => x.id);
}

/** Words answered correctly at least once ("gelernte Vokabeln"). */
export function countLearnedWords(vocabByLang) {
  let n = 0;
  for (const records of Object.values(vocabByLang ?? {})) {
    for (const rec of Object.values(records)) if (rec.correct > 0) n += 1;
  }
  return n;
}
