import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('service worker precaches every app module and vendor file', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const dir of ['js/', 'js/core/']) {
    for (const f of readdirSync(new URL(`../${dir}`, import.meta.url)).filter((n) => n.endsWith('.js'))) {
      assert.ok(sw.includes(`'${dir}${f}'`), `${dir}${f}`);
    }
  }
});
