// German Wordle. ß is kept as one letter (toUpperCase would turn it into SS).
export const upper = (s) => Array.from(String(s).normalize('NFC'), (c) => (c === 'ß' || c === 'ẞ' ? 'ẞ' : c.toUpperCase())).join('');

export const validWords = (list) => (list ?? []).map(upper).filter((w) => /^[A-ZÄÖÜẞ]{5}$/.test(w));

/** @returns {('hit'|'near'|'miss')[]} with correct handling of repeated letters. */
export function scoreGuess(guess, answer) {
  const g = Array.from(upper(guess));
  const a = Array.from(upper(answer));
  const result = g.map(() => 'miss');
  const left = {};
  a.forEach((c, i) => {
    if (g[i] === c) result[i] = 'hit';
    else left[c] = (left[c] ?? 0) + 1;
  });
  g.forEach((c, i) => {
    if (result[i] !== 'hit' && left[c] > 0) {
      result[i] = 'near';
      left[c]--;
    }
  });
  return result;
}

/** Today's game: a new word each local calendar day, never one already played through "Another word". */
export function dailyGame(prev, now = new Date()) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5);
  if (prev?.day === day) return prev;
  return { day, n: Math.max(day, (prev?.n ?? 0) + 1), guesses: [] };
}

export function wordFor(words, n) {
  return words[((n % words.length) + words.length) % words.length];
}
