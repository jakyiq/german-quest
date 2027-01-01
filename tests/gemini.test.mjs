import test from 'node:test';
import assert from 'node:assert/strict';
import { interact, splitReply, errorMessage, userStep } from '../js/core/gemini.js';

const args = { key: 'k', model: 'm', system: 's', steps: [userStep('Hallo')] };

test('sends the key in a header and reads model output', async () => {
  let seen;
  const fetchFn = async (url, init) => {
    seen = { url, ...init };
    return { ok: true, json: async () => ({ steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: 'Hi' }] }] }) };
  };
  const out = await interact({ ...args, fetchFn });
  assert.equal(out.text, 'Hi');
  assert.equal(out.steps.length, 2);
  assert.equal(seen.headers['x-goog-api-key'], 'k');
  assert.ok(!seen.url.includes('key='));
  assert.equal(JSON.parse(seen.body).store, false);
});
test('clear errors', async () => {
  const bad = [{ error: { message: 'API key not valid.' } }];
  assert.match(errorMessage(400, bad), /key was refused/);
  assert.match(errorMessage(429, {}), /quota/);
  assert.match(errorMessage(404, {}), /Model not found/);
  await assert.rejects(interact({ ...args, fetchFn: async () => { throw new TypeError(); } }), /No connection/);
});
test('splits the correction from the reply', () => {
  assert.deepEqual(splitReply('Gut!\nFIX: Say "ich bin".'), { reply: 'Gut!', fix: 'Say "ich bin".' });
  assert.deepEqual(splitReply('Gut!'), { reply: 'Gut!', fix: '' });
});
