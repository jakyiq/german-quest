// Turns a review card into an exercise. Forms get harder as the card succeeds.
import { normalize } from './answers.js';

export function germanOf(item) {
  const de = item.de ?? '';
  if (!item.article || /^(der|die|das)\s/i.test(de)) return de;
  return `${item.article} ${de}`;
}

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function options(item, items, field, random) {
  const right = field(item);
  const pool = shuffle(items.filter((x) => x.id !== item.id && x.type === item.type), random)
    .concat(shuffle(items.filter((x) => x.id !== item.id && x.type !== item.type), random));
  const opts = [right];
  for (const x of pool) {
    const v = field(x);
    if (opts.length < 4 && v && !opts.some((o) => normalize(o) === normalize(v))) opts.push(v);
  }
  const mixed = shuffle(opts, random);
  return { options: mixed, answer: mixed.indexOf(right) };
}

export function reviewExercise(item, card, items, random = Math.random) {
  const de = germanOf(item);
  const reps = card?.reps ?? 0;
  const base = { itemId: item.id };
  const en = (x) => x.en;
  const easy = [
    () => ({ ...base, type: 'choose', prompt: `What does “${de}” mean?`, ...options(item, items, en, random) }),
    () => ({ ...base, type: 'choose', prompt: `How do you say “${item.en}” in German?`, ...options(item, items, germanOf, random) }),
  ];
  if (reps < 2) return easy[reps % 2]();
  const hard = [
    () => ({ ...base, type: 'type', prompt: `Write in German: ${item.en}`, answers: [de] }),
    () => ({ ...base, type: 'listen', de, ...options(item, items, en, random) }),
    () => ({ ...base, type: 'dictation', de, en: item.en }),
    () => ({ ...base, type: 'speak', de, en: item.en }),
  ];
  const words = de.split(/\s+/);
  if (words.length >= 3) hard.push(() => ({ ...base, type: 'arrange', de, en: item.en, tiles: words.map((w) => w.replace(/[.,!?]/g, '')), alts: [] }));
  return hard[(reps - 2) % hard.length]();
}

/** A sentence from the course that uses the word, a different one on each repetition. */
export function contextSentence(item, reps, sentences) {
  if (item.type === 'sentence') return null;
  const word = normalize(germanOf(item).replace(/^(der|die|das)\s+/i, ''));
  if (!word) return null;
  const hits = sentences.filter((s) => {
    const n = ` ${normalize(s.de)} `;
    return n.includes(` ${word} `) && normalize(s.de) !== normalize(germanOf(item));
  });
  return hits.length ? hits[reps % hits.length] : null;
}
