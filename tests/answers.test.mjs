import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, speechScore, fillName } from '../js/core/answers.js';

test('forgives case, punctuation and spacing, and shows the correct form', () => {
  const r = checkAnswer('  ich heisse  sam ', ['Ich heiße Sam.']);
  assert.deepEqual(r, { correct: true, exact: false, expected: 'Ich heiße Sam.' });
});
test('accepts ae, oe, ue and ss', () => {
  for (const [typed, want] of [['Maedchen', 'Mädchen'], ['schoen', 'schön'], ['Tschuess', 'Tschüss'], ['ZAEHNE', 'Zähne']]) {
    assert.equal(checkAnswer(typed, want).correct, true, typed);
  }
});
test('exact answers, decomposed umlauts and alternatives', () => {
  assert.equal(checkAnswer('Schön!', 'Schön').exact, true);
  assert.equal(checkAnswer('scho\u0308n', 'schön').correct, true);
  assert.equal(checkAnswer('Hi', ['Hallo', 'Hi']).expected, 'Hi');
});
test('rejects wrong, empty and umlaut-less answers', () => {
  assert.equal(checkAnswer('schon', 'schön').correct, false);
  assert.equal(checkAnswer('', 'Ja').correct, false);
  assert.equal(checkAnswer('?!', 'Ja').correct, false);
  assert.equal(checkAnswer('die Name', 'der Name').correct, false);
});
test('speech score and name', () => {
  assert.equal(speechScore('guten morgen', 'Guten Morgen!'), 1);
  assert.equal(speechScore('guten', 'Guten Morgen'), 0.5);
  assert.equal(fillName('Hallo {name}, {name}!', 'Noor'), 'Hallo Noor, Noor!');
});
