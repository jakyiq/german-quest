import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyGame } from '../js/core/wordle.js';
import { cleanState, readBackup, makeBackup } from '../js/core/backup.js';
import { emptyState, nextStep, stepProgress, reviewRow } from '../js/core/progress.js';
import { enrol, dueIds } from '../js/core/srs.js';

const noon = (d) => new Date(2027, 0, d, 12);

test('wordle starts a new word the next day, also after "Another word"', () => {
  const first = dailyGame(null, noon(5));
  const extra = { ...first, n: first.n + 1, guesses: ['APFEL'] };
  assert.equal(dailyGame(extra, noon(5)), extra);
  const next = dailyGame(extra, noon(6));
  assert.deepEqual(next.guesses, []);
  assert.ok(next.n > extra.n);
  assert.deepEqual(cleanState({ wordle: next }).wordle, next);
});
test('a damaged recording rejects the whole backup', () => {
  const recs = ['AAAA', '!!!'].map((b, i) => ({ date: `2027-01-0${i + 1}`, data: `data:audio/webm;base64,${b}` }));
  assert.throws(() => readBackup(makeBackup(emptyState(), recs)), /damaged/);
});
test('values that would crash the app are dropped', () => {
  const card = { due: '2027-01-01', stability: 1, difficulty: 1, reps: 1, lapses: 0, state: 2 };
  const s = cleanState({
    pos: { a: { i: 1.5, right: 0, total: 0 } },
    cards: { bad: { ...card, state: 99 }, worse: { ...card, last_review: 'zzz' }, ok: card },
    wordle: { n: 1.5, guesses: [] },
  });
  assert.deepEqual(s.pos, {});
  assert.deepEqual(Object.keys(s.cards), ['ok']);
  assert.equal(s.wordle, null);
});
test('a review from an earlier day is offered again; step progress counts up', () => {
  const days = [{ day: 1, morning: [{ id: 'm1' }, { id: 'm2' }], evening: [{ id: 'e1' }] }];
  const s = emptyState();
  s.done['d1.morning.review'] = noon(1).toISOString();
  s.done.m1 = noon(1).toISOString();
  assert.equal(nextStep(s, days, 3, noon(1)).stepId, 'm2');
  assert.equal(nextStep(s, days, 3, noon(4)).stepId, 'd1.morning.review');
  assert.equal(nextStep(s, days, 0, noon(4)).stepId, 'm2');
  assert.deepEqual(stepProgress(s, days), { done: 1, total: 3 });
});

test('no unticked Review row above a started or finished session', () => {
  const day = { day: 1, morning: [{ id: 'm1' }, { id: 'm2' }], evening: [{ id: 'e1' }] };
  const s = emptyState();
  assert.deepEqual(reviewRow(s, day, 'morning', 3, noon(2)), { id: 'd1.morning.review', done: false });
  s.done.m1 = noon(2).toISOString();
  assert.equal(reviewRow(s, day, 'morning', 3, noon(2)), null);
  s.done.m2 = noon(2).toISOString();
  s.done['d1.morning.review'] = noon(2).toISOString();
  assert.equal(reviewRow(s, day, 'morning', 3, noon(3)).done, true);
});
test('newly learned cards first come up for review the next day; earlier cards are untouched', () => {
  const cards = enrol({}, ['a'], new Date(2027, 0, 1, 8));
  assert.deepEqual(dueIds(cards, new Date(2027, 0, 1, 23, 59)), []);
  assert.deepEqual(dueIds(cards, new Date(2027, 0, 2, 0, 0)), ['a']);
  const before = cards.a;
  assert.equal(enrol(cards, ['a'], new Date(2027, 0, 5)).a, before);
});
