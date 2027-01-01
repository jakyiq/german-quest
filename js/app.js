import { h, btn, show } from './dom.js';
import { loadContent } from './content.js';
import { loadAudioIndex, stop } from './audio.js';
import { renderToday } from './today.js';
import { playRun } from './player.js';
import { renderScene } from './scene.js';
import { renderGames, leaveGames } from './games.js';
import { renderTalk } from './talk.js';
import { renderMe, leaveMe } from './me.js';

const root = document.getElementById('app');
const nav = document.getElementById('nav');
const go = (route) => { if (location.hash === `#${route}`) render(); else location.hash = route; };
let content;

function render() {
  stop();
  leaveGames();
  leaveMe();
  const [view, arg] = location.hash.slice(1).split('/');
  const tab = { games: 'games', talk: 'talk', me: 'me' }[view] ?? 'today';
  nav.querySelectorAll('a').forEach((a) => a.toggleAttribute('aria-current', a.hash === `#${tab}`));
  if (view === 'run') playRun(arg, content, root, go);
  else if (view === 'scene') renderScene(content, root, go, arg);
  else if (view === 'games') renderGames(content, root, go, arg);
  else if (view === 'talk') renderTalk(content, root, go, arg);
  else if (view === 'me') renderMe(content, root, go, arg);
  else renderToday(content, root, go);
  root.focus({ preventScroll: true });
}

// Number keys pick an option.
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (/^[1-9]$/.test(e.key)) root.querySelector(`[data-key="${e.key}"]:not(:disabled)`)?.click();
});

function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage('sync'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  let shown = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || shown) return;
    shown = true;
    document.body.append(h('div', { class: 'update', role: 'status' }, 'A new version is ready.', btn('Reload', () => location.reload(), 'small')));
  });
}

async function start() {
  registerWorker();
  try {
    [content] = await Promise.all([loadContent(), loadAudioIndex()]);
  } catch {
    show(root, h('h1', {}, 'Could not load the lessons'), h('p', {}, 'Connect to the internet once, then try again.'), btn('Retry', () => location.reload(), 'primary'));
    return;
  }
  nav.hidden = false;
  addEventListener('hashchange', render);
  render();
  navigator.storage?.persist?.().catch(() => {});
}

start();
