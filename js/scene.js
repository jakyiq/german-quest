import { h, btn, de, arabic, show } from './dom.js';
import { audioButtons } from './audio.js';
import { state, save } from './store.js';
import { fillName } from './core/answers.js';
import { isDayComplete } from './core/progress.js';

export function renderScene(content, root, go, n) {
  const day = content.days.find((d) => d.day === Number(n));
  if (!day?.scene || !isDayComplete(state, day)) return go('today');
  const fill = (t) => fillName(t, state.settings.name);
  const { scene } = day;

  const lines = scene.lines.map((line) => {
    const en = h('p', { class: 'muted', hidden: true }, fill(line.en));
    return h('li', { class: 'card' },
      h('b', {}, fill(line.speaker)),
      btn(de(fill(line.de)), () => { en.hidden = !en.hidden; }, 'line-btn', { 'aria-label': `${fill(line.de)}. Tap for translation` }),
      en, audioButtons(line.de), arabic(line.ar));
  });

  const q = scene.question;
  const reply = h('div', { role: 'status' });
  const choose = (i) => {
    const o = q.options[i];
    state.scenes[day.day] = i;
    save();
    reply.replaceChildren(h('div', { class: 'feedback' },
      h('p', { class: 'muted' }, fill(o.en)), h('p', {}, de(fill(o.reply))), audioButtons(o.reply)));
  };

  show(root, 
    h('h1', {}, `🎬 ${scene.title}`),
    h('p', { class: 'muted' }, 'Tap a German line to see the English.'),
    h('ul', { class: 'plain' }, lines),
    q ? h('section', { class: 'card' }, h('h2', {}, fill(q.prompt)),
      h('div', { class: 'options' }, q.options.map((o, i) => btn(fill(o.text), () => choose(i), 'option'))), reply) : null,
    btn('Back to Today', () => go('today'), 'primary'));
  if (q?.options[state.scenes[day.day]]) choose(state.scenes[day.day]);
}
