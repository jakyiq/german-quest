// Role-play with Gemini. The chat lives in memory only.
import { h, btn, de, show } from './dom.js';
import { state, getKey } from './store.js';
import { audioButtons } from './audio.js';
import { fillName } from './core/answers.js';
import { currentDay } from './core/progress.js';
import { interact, systemPrompt, userStep, modelStep, splitReply } from './core/gemini.js';

const warning = () => h('p', { class: 'warn' }, '⚠️ Never type real patient or personal data. On the free tier Google may use what you send to improve its products.');

export function renderTalk(content, root, go, n) {
  const day = content.days.find((d) => d.day === Number(n));
  if (!day?.roleplay) {
    const last = currentDay(state, content.days)?.day ?? Infinity;
    return show(root, h('h1', {}, 'Conversation'), warning(),
      getKey() ? null : h('section', { class: 'card' }, h('p', {}, 'Optional: add your own Gemini API key to talk with a partner.'), btn('Open Settings', () => go('me/settings'), 'primary')),
      content.days.filter((d) => d.roleplay && d.day <= last).map((d) =>
        btn(`Day ${d.day}: ${d.roleplay.title}`, () => go(`talk/${d.day}`), 'row-btn')));
  }
  if (!getKey()) return go('me/settings');
  const r = day.roleplay;
  const name = state.settings.name;
  const opening = fillName(r.opening, name);
  const steps = [userStep('Start the role-play.'), modelStep(opening)];
  const log = h('div', { class: 'chat', 'aria-live': 'polite' });
  const error = h('p', { class: 'error', role: 'alert' });
  const input = h('textarea', { rows: 2, lang: 'de', 'aria-label': 'Your message in German', maxlength: 500 });
  const send = h('button', { type: 'submit', class: 'primary' }, 'Send');
  const end = btn('Finish and see my mistakes', () => turn('Give me the summary now.', true));
  const partner = (text) => {
    const { reply, fix } = splitReply(text);
    log.append(h('div', { class: 'msg them' }, de(reply), audioButtons(reply), fix ? h('p', { class: 'fix' }, '✏️ ', fix) : null));
  };

  async function turn(text, summary = false) {
    error.textContent = '';
    send.disabled = end.disabled = true;
    const mine = userStep(text);
    // Show the message and a waiting note at once; both are removed if the request fails.
    const bubble = summary ? null : h('div', { class: 'msg me', lang: 'de' }, text);
    const waiting = h('p', { class: 'muted' }, 'Waiting for the reply…');
    log.append(...[bubble, waiting].filter(Boolean));
    waiting.scrollIntoView({ block: 'nearest' });
    try {
      const out = await interact({ key: getKey(), model: state.settings.model, system: systemPrompt(r, name), steps: [...steps, mine] });
      steps.push(mine, ...out.steps);
      waiting.remove();
      if (summary) {
        log.append(h('div', { class: 'msg them summary' }, out.text));
        form.hidden = end.hidden = true;
      } else {
        partner(out.text);
        input.value = '';
      }
      log.lastChild.scrollIntoView({ block: 'nearest' });
    } catch (e) {
      bubble?.remove();
      waiting.remove();
      error.textContent = e.message;
    }
    send.disabled = end.disabled = false;
  }

  const submit = () => { if (input.value.trim() && !send.disabled) turn(input.value.trim()); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); submit(); } }, input, send);
  show(root, btn('← Conversations', () => go('talk'), 'small'), h('h1', {}, r.title), h('p', {}, `Goal: ${fillName(r.goal, name)}`), warning(), log, error, form, end);
  partner(opening);
}
