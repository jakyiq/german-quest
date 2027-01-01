import { h, btn, show } from './dom.js';
import { state } from './store.js';
import { dueIds, REVIEW_CAP } from './core/srs.js';
import { SESSIONS, nextStep, currentDay, completedCount, isDayComplete, isSessionComplete, isQuestUnlocked, reviewRow, stepProgress } from './core/progress.js';

const due = (content) => dueIds(state.cards, new Date(), Infinity).filter((id) => content.items.has(id)).length;

function stepRow(label, id, done, minutes, go) {
  return h('li', {}, btn(
    [h('span', {}, `${done ? '✅' : state.pos[id] ? '▶️' : '○'} ${label}`), h('span', { class: 'muted' }, done ? 'done' : minutes ? `${minutes} min` : '')],
    () => go(`run/${id}`), 'row-btn'));
}

export function renderToday(content, root, go) {
  const dueCount = due(content);
  const day = currentDay(state, content.days);
  const finished = completedCount(state, content.days);
  const steps = stepProgress(state, content.days);
  const next = nextStep(state, content.days, dueCount);
  const lastDone = [...content.days].reverse().find((d) => isDayComplete(state, d));

  const sessions = day && SESSIONS.map((session) => {
    const review = reviewRow(state, day, session, dueCount);
    return h('section', { class: 'card' },
      h('h2', {}, `${session === 'morning' ? '🌅 Morning' : '🌙 Evening'}${isSessionComplete(state, day, session) ? ' ✅' : ''}`),
      h('ul', { class: 'steps' },
        review ? stepRow('Review', review.id, review.done, 8, go) : null,
        (day[session] ?? []).map((s) => stepRow(s.title, s.id, state.done[s.id], s.minutes, go))));
  });

  const quests = content.sidequests.map((q) => {
    const open = isQuestUnlocked(state, content.days, q);
    return h('div', { class: 'quest' },
      h('h3', {}, `${q.kind === 'dental' ? '🦷' : '🩺'} ${q.title}`),
      open ? h('ul', { class: 'steps' }, (q.steps ?? []).map((s) => stepRow(s.title, s.id, state.done[s.id], s.minutes, go)))
        : h('p', { class: 'muted' }, `Opens on day ${q.unlockDay}.`));
  });

  show(root, 
    h('h1', {}, day ? `Day ${day.day}: ${day.title}` : 'Week 1 complete! 🎉'),
    h('progress', { max: steps.total || 1, value: steps.done, 'aria-label': 'Lesson steps completed this week' }),
    h('p', { class: 'muted' }, `${steps.done} of ${steps.total} steps · ${finished} of ${content.days.length} days · ${Object.keys(state.cards).length} items started · ${Math.min(dueCount, REVIEW_CAP)} to review now`),
    next ? btn(`▶ Next: ${next.review ? 'Review' : content.days.flatMap((d) => d[next.session]).find((s) => s.id === next.stepId)?.title}`, () => go(`run/${next.stepId}`), 'primary big-btn') : null,
    !day && dueCount ? btn('▶ Review', () => go('run/bonus.review'), 'primary big-btn') : null,
    day?.day === 7 ? h('p', { class: 'card' }, '📝 Weekly test day.') : null,
    day && !isDayComplete(state, day) && day.check?.length
      ? btn(`Know this already? Skip day ${day.day} with a check (80%)`, () => go(`run/check.${day.day}`), 'link') : null,
    sessions,
    h('section', { class: 'card' }, h('h2', {}, '⭐ Bonus (optional, 20 min)'),
      dueCount ? btn('Extra review', () => { delete state.done['bonus.review']; go('run/bonus.review'); }) : h('p', { class: 'muted' }, 'No reviews waiting.'),
      quests),
    lastDone?.scene ? btn(`🎬 Story: ${lastDone.scene.title}`, () => go(`scene/${lastDone.day}`)) : null,
  );
}
