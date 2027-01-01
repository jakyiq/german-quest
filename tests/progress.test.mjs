import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyState, nextStep, isDayComplete, currentDay, passDay, checkPassed, isQuestUnlocked, dayItemIds } from '../js/core/progress.js';

const { days, sidequests } = JSON.parse(readFileSync(new URL('./fixtures/week.json', import.meta.url)));

test('next step walks review, morning, evening', () => {
  const s = emptyState();
  assert.equal(nextStep(s, days, 0).stepId, 'd1m1');
  assert.equal(nextStep(s, days, 3).stepId, 'd1.morning.review');
  s.done['d1m1'] = 'x';
  assert.equal(nextStep(s, days, 3).stepId, 'd1.evening.review');
  s.done['d1.evening.review'] = 'x';
  assert.equal(nextStep(s, days, 3).stepId, 'd1e1');
  s.done['d1e1'] = 'x';
  assert.equal(isDayComplete(s, days[0]), true);
  assert.equal(currentDay(s, days), null);
  assert.equal(nextStep(s, days, 3), null);
});
test('testing out needs 80% and puts the day into review', () => {
  assert.equal(checkPassed(8, 10), true);
  assert.equal(checkPassed(7, 10), false);
  assert.equal(checkPassed(0, 0), false);
  const s = emptyState();
  assert.equal(isQuestUnlocked(s, days, sidequests[0]), false);
  passDay(s, days[0]);
  assert.equal(isDayComplete(s, days[0]), true);
  assert.equal(isQuestUnlocked(s, days, sidequests[0]), true);
  assert.deepEqual(Object.keys(s.cards).sort(), dayItemIds(days[0]).sort());
});
