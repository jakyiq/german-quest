#!/usr/bin/env node
// Validates content/week1.json and content/extra.json. No dependencies.
import { readFileSync } from 'node:fs';

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const load = (name) => JSON.parse(readFileSync(new URL(`../content/${name}`, import.meta.url), 'utf8'));
const str = (v) => typeof v === 'string' && v.trim() !== '';
const arr = (v) => (Array.isArray(v) ? v : []);
const need = (obj, keys, where) => keys.forEach((k) => str(obj?.[k]) || fail(where, `missing string "${k}"`));
const list = (v, where) => { if (!Array.isArray(v) || !v.length) fail(where, 'expected a non-empty array'); return arr(v); };
const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/[.,!?…"“”]/g, '').replace(/\s+/g, ' ').trim();

const week = load('week1.json');
const extra = load('extra.json');

const ids = new Set();
const unique = (id, where) => {
  if (!str(id)) fail(where, 'missing id');
  else if (ids.has(id)) fail(where, `duplicate id "${id}"`);
  else ids.add(id);
};

const itemIds = new Set();
list(week.items, 'items').forEach((it, i) => {
  const w = `items[${i}] ${it.id}`;
  unique(it.id, w);
  itemIds.add(it.id);
  need(it, ['de', 'en', 'ar'], w);
  if (!['word', 'phrase', 'sentence'].includes(it.type)) fail(w, 'bad type');
  if (![null, 'der', 'die', 'das'].includes(it.article)) fail(w, 'bad article');
  if (it.article && !it.de.startsWith(`${it.article} `)) fail(w, '"de" does not start with its article');
  for (const k of ['plural', 'note']) if (it[k] !== null && !str(it[k])) fail(w, `"${k}" must be a string or null`);
});

const answerIndex = (ex, options, w) => {
  if (!Array.isArray(options) || options.length < 2 || !options.every(str)) return fail(w, 'needs 2+ options');
  if (new Set(options).size !== options.length) fail(w, 'duplicate options');
  if (!Number.isInteger(ex.answer) || ex.answer < 0 || ex.answer >= options.length) fail(w, 'answer index out of range');
};

function exercise(ex, w) {
  if (ex.itemId != null && !itemIds.has(ex.itemId)) fail(w, `unknown itemId "${ex.itemId}"`);
  switch (ex.type) {
    case 'teach': if (!str(ex.itemId)) fail(w, 'teach needs itemId'); break;
    case 'explain':
      need(ex, ['title', 'body'], w);
      list(ex.examples, w).forEach((e) => need(e, ['de', 'en'], w));
      break;
    case 'choose': need(ex, ['prompt'], w); answerIndex(ex, ex.options, w); break;
    case 'listen': need(ex, ['de'], w); answerIndex(ex, ex.options, w); break;
    case 'dictation':
    case 'speak': need(ex, ['de', 'en'], w); break;
    case 'arrange': {
      need(ex, ['de', 'en'], w);
      if (!Array.isArray(ex.alts)) fail(w, 'alts must be an array');
      const built = norm(list(ex.tiles, w).join(' '));
      if (![ex.de, ...arr(ex.alts)].some((s) => norm(s) === built)) fail(w, `tiles do not reconstruct "${ex.de}"`);
      for (const alt of arr(ex.alts)) {
        if (norm(alt).split(' ').sort().join() !== built.split(' ').sort().join()) fail(w, `alt "${alt}" cannot be built from tiles`);
      }
      break;
    }
    case 'type':
      need(ex, ['prompt'], w);
      if (!list(ex.answers, w).every(str)) fail(w, 'empty answer');
      break;
    default: fail(w, `unknown type "${ex.type}"`);
  }
}

function steps(value, where) {
  list(value, where).forEach((s) => {
    const w = `${where} ${s.id}`;
    unique(s.id, w);
    need(s, ['title'], w);
    if (!(s.minutes > 0)) fail(w, 'bad minutes');
    list(s.exercises, w).forEach((ex, i) => exercise(ex, `${w}[${i}]`));
  });
}

const stats = [];
if (arr(week.days).length !== 7) fail('days', 'expected 7 days');
arr(week.days).forEach((d, i) => {
  const w = `day ${d.day}`;
  if (d.day !== i + 1) fail(w, 'days must be numbered 1..7 in order');
  need(d, ['title'], w);
  list(d.canDo, w);
  for (const session of ['morning', 'evening']) {
    steps(d[session], `${w} ${session}`);
    const count = arr(d[session]).reduce((n, s) => n + arr(s.exercises).length, 0);
    const minutes = arr(d[session]).reduce((n, s) => n + s.minutes, 0);
    if (count < 40) fail(`${w} ${session}`, `only ${count} exercises`);
    stats.push(`day ${d.day} ${session}: ${arr(d[session]).length} steps, ${count} exercises, ${minutes} min`);
  }
  const check = list(d.check, `${w} check`);
  if (check.length < 8 || check.length > 10) fail(`${w} check`, `has ${check.length}, needs 8-10`);
  check.forEach((ex, j) => exercise(ex, `${w} check[${j}]`));

  const scene = d.scene ?? {};
  unique(scene.id, `${w} scene`);
  need(scene, ['title'], `${w} scene`);
  const lines = list(scene.lines, `${w} scene`);
  if (lines.length < 10 || lines.length > 16) fail(`${w} scene`, `has ${lines.length} lines, needs 10-16`);
  lines.forEach((l, j) => need(l, ['speaker', 'de', 'en', 'ar'], `${w} line ${j}`));
  need(scene.question, ['prompt'], `${w} question`);
  if (arr(scene.question?.options).length !== 2) fail(`${w} question`, 'needs exactly 2 options');
  arr(scene.question?.options).forEach((o) => need(o, ['text', 'en', 'reply'], `${w} option`));
  need(d.roleplay, ['title', 'goal', 'opening', 'systemHint'], `${w} roleplay`);
});

const kinds = new Set();
list(week.sidequests, 'sidequests').forEach((q) => {
  unique(q.id, `sidequest ${q.id}`);
  need(q, ['title'], `sidequest ${q.id}`);
  kinds.add(q.kind);
  if (!(q.unlockDay >= 1 && q.unlockDay <= 7)) fail(q.id, 'bad unlockDay');
  steps(q.steps, `sidequest ${q.id}`);
});
for (const k of ['dental', 'medical']) if (!kinds.has(k)) fail('sidequests', `no ${k} quest`);

const wordle = list(extra.wordle, 'wordle');
if (wordle.length < 150) fail('wordle', `only ${wordle.length} words`);
if (new Set(wordle).size !== wordle.length) fail('wordle', 'duplicates');
wordle.forEach((x) => /^[A-ZÄÖÜ]{5}$/.test(x.normalize('NFC')) || fail('wordle', `bad word "${x}"`));
const nouns = list(extra.nouns, 'nouns');
if (nouns.length < 80) fail('nouns', `only ${nouns.length} nouns`);
if (new Set(nouns.map((n) => n.de)).size !== nouns.length) fail('nouns', 'duplicates');
nouns.forEach((n) => {
  need(n, ['de', 'en'], `noun ${n.de}`);
  if (!['der', 'die', 'das'].includes(n.article)) fail(`noun ${n.de}`, 'bad article');
});

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log(stats.join('\n'));
console.log(`OK: ${week.items.length} items, ${week.sidequests.length} side quests, ${wordle.length} wordle words, ${nouns.length} nouns`);
