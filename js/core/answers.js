// Answer checking: forgives case, punctuation and ae/oe/ue/ss spellings.
export function fillName(text, name) {
  return String(text ?? '').split('{name}').join(name || 'Sam');
}

export function normalize(text) {
  return String(text ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const surface = (s) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** @returns {{correct:boolean, exact:boolean, expected:string}} expected is the form to show. */
export function checkAnswer(input, answers) {
  const list = (Array.isArray(answers) ? answers : [answers]).filter(Boolean);
  const n = normalize(input);
  const match = n ? list.find((a) => surface(a) === surface(input)) ?? list.find((a) => normalize(a) === n) : undefined;
  return {
    correct: match !== undefined,
    exact: match !== undefined && surface(match) === surface(input),
    expected: match ?? list[0] ?? '',
  };
}

/** Share of the target's words heard by speech recognition (0..1). */
export function speechScore(heard, target) {
  const want = normalize(target).split(' ').filter(Boolean);
  const got = normalize(heard).split(' ');
  if (!want.length) return 0;
  let hit = 0;
  for (const w of want) {
    const i = got.indexOf(w);
    if (i >= 0) { hit++; got.splice(i, 1); }
  }
  return hit / want.length;
}
