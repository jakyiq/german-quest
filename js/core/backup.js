// Backup files. The Gemini key is stored outside the state and is never exported.
import { emptyState } from './progress.js';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const entries = (x, ok) => Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter(([k, v]) => k !== '__proto__' && ok(v)));
const isDate = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));
const isNum = (n) => Number.isFinite(n);
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isCard = (c) => isObj(c) && isDate(c.due) && (c.last_review === undefined || isDate(c.last_review))
  && ['stability', 'difficulty', 'reps', 'lapses'].every((k) => isNum(c[k])) && [0, 1, 2, 3].includes(c.state);
export const isModelName = (s) => typeof s === 'string' && /^[a-z0-9][a-z0-9.\-]{0,80}$/i.test(s);

/** Rebuilds state from known fields only, so unknown data (such as a key) is dropped. */
export function cleanState(raw) {
  const s = emptyState();
  if (!isObj(raw)) return s;
  const set = isObj(raw.settings) ? raw.settings : {};
  if (typeof set.name === 'string' && set.name.trim()) s.settings.name = set.name.trim().slice(0, 30);
  if (isModelName(set.model)) s.settings.model = set.model;
  s.cards = entries(raw.cards, isCard);
  s.done = entries(raw.done, isDate);
  s.passed = entries(raw.passed, isDate);
  s.pos = entries(raw.pos, (p) => isObj(p) && isCount(p.i) && isCount(p.right) && isCount(p.total) && (p.ids === undefined || Array.isArray(p.ids)));
  s.scenes = entries(raw.scenes, isNum);
  if (isObj(raw.wordle) && isCount(raw.wordle.n) && Array.isArray(raw.wordle.guesses)) {
    s.wordle = { ...(isCount(raw.wordle.day) && { day: raw.wordle.day }), n: raw.wordle.n, guesses: raw.wordle.guesses.filter((g) => typeof g === 'string').slice(0, 6) };
  }
  if (isNum(raw.sprintBest)) s.sprintBest = raw.sprintBest;
  return s;
}

export function makeBackup(state, recordings = [], now = new Date()) {
  return JSON.stringify({ app: 'german-quest', version: 1, exportedAt: now.toISOString(), state: cleanState(state), recordings });
}

export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!isObj(data) || data.app !== 'german-quest' || data.version !== 1 || !isObj(data.state)) {
    throw new Error('This is not a German Quest backup.');
  }
  const recordings = (Array.isArray(data.recordings) ? data.recordings : []).filter(
    (r) => isObj(r) && isDate(r.date) && typeof r.data === 'string' && /^data:(audio|video)\/[^,]*;base64,/.test(r.data));
  // Decode everything before anything is written, so a damaged file changes nothing.
  for (const r of recordings) {
    try { atob(r.data.slice(r.data.indexOf(',') + 1)); } catch { throw new Error('A recording in this file is damaged. Nothing was imported.'); }
  }
  return { state: cleanState(data.state), recordings };
}
