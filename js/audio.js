// Plays the recorded file when audio/index.json lists the text, otherwise the device's German voice.
import { h, btn } from './dom.js';
import { fillName } from './core/answers.js';
import { state } from './store.js';

let index = {};
let player = null;

export async function loadAudioIndex() {
  try {
    const res = await fetch('audio/index.json');
    if (res.ok) index = await res.json();
  } catch { /* no recordings yet: speech synthesis is used */ }
}

export function stop() {
  player?.pause();
  globalThis.speechSynthesis?.cancel();
}

function synth(text, slow) {
  if (!globalThis.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  const voice = speechSynthesis.getVoices().find((v) => /^de([-_]|$)/i.test(v.lang));
  if (voice) u.voice = voice;
  u.rate = slow ? 0.6 : 0.95;
  speechSynthesis.speak(u);
}

export function speak(raw, slow = false) {
  stop();
  const text = fillName(raw, state.settings.name);
  const file = !String(raw).includes('{name}') && Object.hasOwn(index, raw) ? index[raw] : null;
  if (!file) return synth(text, slow);
  player = new Audio(`audio/${encodeURIComponent(file)}`);
  player.playbackRate = slow ? 0.7 : 1;
  player.play().catch((e) => { if (e.name !== 'AbortError') synth(text, slow); });
}

export const audioButtons = (text) => h('span', { class: 'audio' },
  btn('🔊 Play', () => speak(text), 'small'),
  btn('🐢 Slow', () => speak(text, true), 'small'));
