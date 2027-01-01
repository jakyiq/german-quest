import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGuess, validWords, wordFor, upper } from '../js/core/wordle.js';

test('all hits', () => assert.deepEqual(scoreGuess('apfel', 'APFEL'), Array(5).fill('hit')));
test('repeated letters are counted once each', () => {
  assert.deepEqual(scoreGuess('EEEEE', 'APFEL'), ['miss', 'miss', 'miss', 'hit', 'miss']);
  assert.deepEqual(scoreGuess('LLAMA', 'APFEL'), ['near', 'miss', 'near', 'miss', 'miss']);
});
test('umlauts are their own letters', () => {
  assert.equal(scoreGuess('ÖFFEN', 'OFFEN')[0], 'miss');
  assert.equal(upper('füße'), 'FÜẞE');
  assert.deepEqual(validWords(['apfel', 'Füße', 'süße!', 'Löffel', 'Größe']), ['APFEL', 'GRÖẞE']);
});
test('word selection wraps', () => assert.equal(wordFor(['A', 'B'], 5), 'B'));
