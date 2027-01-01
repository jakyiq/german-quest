import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newCard, rateCard, enrol, dueIds } from '../js/core/srs.js';
import { reviewExercise, germanOf, contextSentence } from '../js/core/review.js';

const now = new Date('2027-01-01T08:00:00Z');
const week = JSON.parse(readFileSync(new URL('./fixtures/week.json', import.meta.url)));
const later = (days) => new Date(now.getTime() + days * 864e5);

test('good answers push the card out, wrong ones bring it back sooner', () => {
  const a = rateCard(newCard(now), true, now);
  assert.ok(Date.parse(a.due) >= later(1).getTime());
  const b = rateCard(a, true, new Date(a.due));
  const wrong = rateCard(a, false, new Date(a.due));
  assert.ok(Date.parse(b.due) > Date.parse(wrong.due));
  assert.equal(JSON.parse(JSON.stringify(b)).due, b.due);
  assert.ok(rateCard(JSON.parse(JSON.stringify(b)), true, later(30)).reps === 3);
});
test('enrol keeps existing cards; due list is capped and oldest first', () => {
  const cards = enrol({}, Array.from({ length: 30 }, (_, i) => `i${i}`), now);
  cards.old = newCard(later(-10));
  const before = cards.i0;
  enrol(cards, ['i0'], later(1), true);
  assert.equal(cards.i0, before);
  const due = dueIds(cards, later(100));
  assert.equal(due.length, 20);
  assert.equal(due[0], 'old');
  assert.deepEqual(dueIds(enrol({}, ['k'], now, true), now), []);
});
test('review exercises are valid and get harder', () => {
  for (const item of week.items) {
    for (let reps = 0; reps < 8; reps++) {
      const ex = reviewExercise(item, { reps }, week.items);
      if (ex.options) assert.ok(ex.answer >= 0 && ex.answer < ex.options.length);
      assert.equal(ex.type === 'choose', reps < 2);
    }
  }
  assert.equal(germanOf({ de: 'Zahn', article: 'der' }), 'der Zahn');
  assert.equal(contextSentence(week.items[1], 0, week.items.filter((i) => i.type === 'sentence')).de, 'Der Name ist Sam.');
});
