// Learner state and course progress. Pure functions.
import { enrol } from './srs.js';

export const PASS_MARK = 0.8;
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const SESSIONS = ['morning', 'evening'];

export function emptyState() {
  return {
    v: 1,
    settings: { name: 'Sam', model: DEFAULT_MODEL },
    cards: {},      // itemId -> FSRS card
    done: {},       // stepId -> ISO date
    pos: {},        // run key -> {i, right, total, ...}
    passed: {},     // day number -> ISO date (tested out)
    scenes: {},     // day number -> chosen option
    wordle: null,   // {n, guesses}
    sprintBest: 0,
  };
}

export const reviewStepId = (day, session) => `d${day}.${session}.review`;

export const isDayComplete = (state, day) =>
  Boolean(state.passed[day.day]) || SESSIONS.every((s) => (day[s] ?? []).every((step) => state.done[step.id]));

export const isSessionComplete = (state, day, session) =>
  Boolean(state.passed[day.day]) || (day[session] ?? []).every((step) => state.done[step.id]);

export const currentDay = (state, days) => days.find((d) => !isDayComplete(state, d)) ?? null;

export const completedCount = (state, days) => days.filter((d) => isDayComplete(state, d)).length;

/** A review finished on an earlier calendar day counts as not done while cards are due. */
export function reviewDone(state, reviewId, dueCount, now = new Date()) {
  const at = state.done[reviewId];
  if (!at) return false;
  const then = new Date(at);
  return !dueCount || Number.isNaN(then.getTime()) || then.toDateString() === now.toDateString();
}

/** The Review row of a session: null when there is nothing to show, so no unticked row lingers. */
export function reviewRow(state, day, session, dueCount, now = new Date()) {
  const id = reviewStepId(day.day, session);
  if (isSessionComplete(state, day, session)) return state.done[id] ? { id, done: true } : null;
  const done = reviewDone(state, id, dueCount, now);
  if (state.done[id] || state.pos[id]) return { id, done };
  const started = (day[session] ?? []).some((s) => state.done[s.id] || state.pos[s.id]);
  return dueCount && !started ? { id, done: false } : null;
}

/** Lesson steps finished and in total, for the week's progress bar. */
export function stepProgress(state, days) {
  let done = 0;
  let total = 0;
  for (const day of days) {
    for (const step of SESSIONS.flatMap((s) => day[s] ?? [])) {
      total++;
      if (state.passed[day.day] || state.done[step.id]) done++;
    }
  }
  return { done, total };
}

/** The next thing to do today: {day, session, stepId, review} or null when the course is finished. */
export function nextStep(state, days, dueCount, now = new Date()) {
  const day = currentDay(state, days);
  if (!day) return null;
  for (const session of SESSIONS) {
    if (isSessionComplete(state, day, session)) continue;
    const steps = day[session] ?? [];
    const reviewId = reviewStepId(day.day, session);
    const started = steps.some((s) => state.done[s.id] || state.pos[s.id]);
    const stale = state.done[reviewId] && !reviewDone(state, reviewId, dueCount, now);
    if (stale || (!state.done[reviewId] && (state.pos[reviewId] || (!started && dueCount > 0)))) {
      return { day, session, stepId: reviewId, review: true };
    }
    return { day, session, stepId: steps.find((s) => !state.done[s.id]).id, review: false };
  }
  return null;
}

export const isQuestUnlocked = (state, days, quest) => {
  const need = (quest.unlockDay ?? 1) - 1;
  return days.filter((d) => d.day <= need).every((d) => isDayComplete(state, d));
};

export function dayItemIds(day) {
  const ids = new Set();
  const all = [...SESSIONS.flatMap((s) => (day[s] ?? []).flatMap((step) => step.exercises ?? [])), ...(day.check ?? [])];
  for (const ex of all) if (ex.itemId) ids.add(ex.itemId);
  return [...ids];
}

export const checkPassed = (right, total) => total > 0 && right / total >= PASS_MARK;

export function passDay(state, day, now = new Date()) {
  state.passed[day.day] = now.toISOString();
  enrol(state.cards, dayItemIds(day), now, true);
  return state;
}
