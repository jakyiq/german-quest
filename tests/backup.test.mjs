import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, readBackup, cleanState } from '../js/core/backup.js';
import { emptyState } from '../js/core/progress.js';
import { enrol } from '../js/core/srs.js';

test('round trip keeps progress and recordings', () => {
  const s = emptyState();
  s.settings.name = 'Noor';
  enrol(s.cards, ['w-name']);
  s.done.d1m1 = new Date().toISOString();
  s.pos.d1e1 = { i: 2, right: 1, total: 2 };
  const recs = [{ date: s.done.d1m1, data: 'data:audio/webm;codecs=opus;base64,AAAA' }];
  const back = readBackup(makeBackup(s, recs));
  assert.deepEqual(back.state, JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.recordings, recs);
});
test('a key never reaches the backup', () => {
  const s = { ...emptyState(), geminiKey: 'SECRET', settings: { name: 'a', model: 'gemini-x', key: 'SECRET' } };
  assert.ok(!makeBackup(s).includes('SECRET'));
});
test('rejects foreign files and drops bad data', () => {
  assert.throws(() => readBackup('nope'), /JSON/);
  assert.throws(() => readBackup('{"app":"other"}'), /not a German Quest/);
  const s = cleanState({ cards: { x: { due: 'bad' } }, settings: { model: '../evil?' }, sprintBest: 'many' });
  assert.deepEqual(s, emptyState());
});
