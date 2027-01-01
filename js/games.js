import { h, btn, de, show } from './dom.js';
import { state, save } from './store.js';
import { completedCount } from './core/progress.js';
import { validWords, scoreGuess, wordFor, upper, dailyGame } from './core/wordle.js';
import { shuffle, germanOf } from './core/review.js';

let cleanup = () => {};
export const leaveGames = () => { cleanup(); cleanup = () => {}; };

export function renderGames(content, root, go, which) {
  leaveGames();
  if (!completedCount(state, content.days)) {
    return show(root, h('h1', {}, 'Games'), h('p', { class: 'card' }, '🔒 Finish a day to unlock Wordle and the der/die/das sprint.'));
  }
  if (which === 'wordle') return wordle(content, root, go);
  if (which === 'sprint') return sprint(content, root, go);
  show(root, h('h1', {}, 'Games'),
    btn('🟩 German Wordle', () => go('games/wordle'), 'primary big-btn'),
    btn(`⚡ der / die / das sprint (best ${state.sprintBest})`, () => go('games/sprint'), 'primary big-btn'));
}

function wordle(content, root, go) {
  const words = validWords(content.extra.wordle);
  if (!words.length) return show(root, h('p', {}, 'No words available yet.'), btn('Back', () => go('games')));
  state.wordle = dailyGame(state.wordle);
  const answer = wordFor(words, state.wordle.n);
  let current = [];
  const grid = h('div', { class: 'wordle', lang: 'de' });
  const status = h('p', { role: 'status' });
  const keys = h('div', { class: 'keyboard', lang: 'de' });
  const over = () => state.wordle.guesses.includes(answer) || state.wordle.guesses.length >= 6;

  const draw = () => {
    const { guesses } = state.wordle;
    const best = {};
    const rank = { miss: 0, near: 1, hit: 2 };
    grid.replaceChildren(...Array.from({ length: 6 }, (_, row) => {
      const guess = guesses[row];
      const letters = guess ? Array.from(guess) : row === guesses.length ? current : [];
      const score = guess ? scoreGuess(guess, answer) : [];
      return h('div', { class: 'wordle-row' }, Array.from({ length: 5 }, (_, i) => {
        const c = letters[i] ?? '';
        if (guess && !(rank[best[c]] >= rank[score[i]])) best[c] = score[i];
        const mark = { hit: '✓', near: '?', miss: '' }[score[i]];
        return h('span', { class: `cell ${score[i] ?? ''}`, 'aria-label': score[i] ? `${c} ${score[i]}` : c }, c, mark ? h('small', {}, mark) : null);
      }));
    }));
    const rows = ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', `⏎YXCVBNM${words.some((w) => w.includes('ẞ')) ? 'ẞ' : ''}⌫`];
    const focused = keys.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    keys.replaceChildren(...rows.map((r) => h('div', { class: 'key-row' }, Array.from(r, (c) =>
      btn(c, () => press(c), `key ${best[c] ?? ''}`, { 'aria-label': c === '⏎' ? 'Enter' : c === '⌫' ? 'Delete' : c })))));
    if (focused) keys.querySelector(`[aria-label="${focused}"]`)?.focus();
    status.replaceChildren(over()
      ? h('span', {}, guesses.includes(answer) ? 'Solved! ' : 'The word was ', de(answer), ' ', btn('Another word', () => {
        state.wordle = { ...state.wordle, n: state.wordle.n + 1, guesses: [] };
        save();
        wordle(content, root, go);
      }, 'small'))
      : '✓ right place, ? wrong place.');
  };

  const press = (c) => {
    if (over()) return;
    if (c === '⌫') current.pop();
    else if (c === '⏎') {
      if (current.length !== 5) { status.textContent = 'Five letters needed.'; return; }
      state.wordle.guesses.push(current.join(''));
      current = [];
      save();
    } else if (current.length < 5) current.push(c);
    draw();
  };

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter on a focused button presses that button.
    if (e.key === 'Enter' && e.target.closest?.('button, a')) return;
    if (e.key === 'Enter') { e.preventDefault(); press('⏎'); }
    else if (e.key === 'Backspace') press('⌫');
    else if (/^[a-zäöüß]$/i.test(e.key)) press(upper(e.key));
  };
  cleanup();
  addEventListener('keydown', onKey);
  cleanup = () => removeEventListener('keydown', onKey);
  show(root, btn('← Games', () => go('games'), 'small'), h('h1', {}, 'Wordle'), grid, status, keys);
  draw();
}

function sprint(content, root, go) {
  const all = [...(content.extra.nouns ?? []), ...[...content.items.values()].filter((i) => i.article && i.type === 'word')];
  const nouns = new Map();
  for (const n of all) {
    if (!n.article) continue;
    const bare = germanOf(n).replace(/^(der|die|das)\s+/i, '');
    nouns.set(bare, { bare, article: n.article, en: n.en });
  }
  if (!nouns.size) return show(root, h('p', {}, 'No nouns available yet.'), btn('Back', () => go('games')));
  let queue = [];
  let score = 0;
  let left = 45;
  let noun;
  const word = h('p', { class: 'big', lang: 'de' });
  const info = h('p', { role: 'status' });
  const time = h('p', { class: 'muted' });
  const clock = () => { time.textContent = `${left}s · score ${score}`; };
  const next = () => {
    if (!queue.length) queue = shuffle([...nouns.values()]);
    noun = queue.pop();
    word.textContent = noun.bare;
  };
  const pick = (article) => {
    if (left <= 0) return;
    const ok = article === noun.article;
    if (ok) score++;
    info.textContent = `${ok ? '✓' : '✗'} ${noun.article} ${noun.bare} = ${noun.en}`;
    clock();
    next();
  };
  const buttons = h('div', { class: 'row' }, ['der', 'die', 'das'].map((a, i) => btn(a, () => pick(a), `option ${a}`, { 'data-key': i + 1 })));
  const timer = setInterval(() => {
    left--;
    clock();
    if (left > 0) return;
    clearInterval(timer);
    state.sprintBest = Math.max(state.sprintBest, score);
    save();
    buttons.replaceChildren(btn('Play again', () => { cleanup(); sprint(content, root, go); }, 'primary'));
    word.textContent = `Score: ${score}`;
  }, 1000);
  cleanup = () => clearInterval(timer);
  show(root, btn('← Games', () => go('games'), 'small'), h('h1', {}, 'der / die / das'), time, word, buttons, info);
  clock();
  next();
}
