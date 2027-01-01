// Runs a list of exercises and saves the position after each one, so a closed app resumes there.
import { h, btn, de, show as fillRoot } from './dom.js';
import { renderExercise } from './exercises.js';
import { audioButtons, stop } from './audio.js';
import { state, save } from './store.js';
import { enrol, rateCard, dueIds } from './core/srs.js';
import { reviewExercise, contextSentence } from './core/review.js';
import { fillName } from './core/answers.js';
import { checkPassed, passDay, isDayComplete, nextStep } from './core/progress.js';

/** Finds what a run key refers to: a lesson step, a side quest step, a review or a day check. */
export function resolveRun(key, content) {
  let m = /^check\.(\d+)$/.exec(key);
  if (m) {
    const day = content.days.find((d) => d.day === Number(m[1]));
    return day && { kind: 'check', day, title: `Day ${day.day} check`, exercises: day.check ?? [] };
  }
  m = /^(?:d(\d+)\.(morning|evening)|bonus)\.review$/.exec(key);
  if (m) return { kind: 'review', day: content.days.find((d) => d.day === Number(m[1])), title: 'Review' };
  for (const day of content.days) {
    for (const session of ['morning', 'evening']) {
      const step = (day[session] ?? []).find((s) => s.id === key);
      if (step) return { kind: 'step', day, title: step.title, exercises: step.exercises };
    }
  }
  for (const quest of content.sidequests) {
    const step = (quest.steps ?? []).find((s) => s.id === key);
    if (step) return { kind: 'quest', quest, title: step.title, exercises: step.exercises };
  }
  return null;
}

export function playRun(key, content, root, go) {
  const run = resolveRun(key, content);
  if (!run) return go('today');
  const pos = (state.pos[key] ??= { i: 0, right: 0, total: 0 });
  if (run.kind === 'review' && !pos.ids) pos.ids = dueIds(state.cards).filter((id) => content.items.has(id));
  if (run.kind === 'review') pos.ids = pos.ids.filter((id) => content.items.has(id));
  save();
  const length = () => (run.kind === 'review' ? pos.ids.length : run.exercises.length);

  const show = () => {
    stop();
    if (pos.i >= length()) return end();
    const id = run.kind === 'review' ? pos.ids[pos.i] : null;
    const ex = id ? reviewExercise(content.items.get(id), state.cards[id], [...content.items.values()]) : run.exercises[pos.i];
    const reps = id ? state.cards[id]?.reps ?? 0 : 0;
    fillRoot(root, 
      h('header', { class: 'run-head' },
        btn('✕ Close', () => go('today'), 'small'),
        h('h1', {}, run.title),
        h('progress', { max: length(), value: pos.i, 'aria-label': 'Step progress' }),
        h('span', { class: 'muted' }, `${pos.i + 1}/${length()}`)),
      renderExercise(ex, content, (ok) => answered(ex, ok, id, reps)));
    scrollTo(0, 0);
  };

  const answered = (ex, ok, reviewId, reps) => {
    if (ok !== null) { pos.total++; if (ok) pos.right++; }
    if (reviewId) {
      if (ok !== null) state.cards[reviewId] = rateCard(state.cards[reviewId], ok);
    } else if (run.kind !== 'check' && ex.itemId && content.items.has(ex.itemId)) {
      enrol(state.cards, [ex.itemId]);
    }
    pos.i++;
    save();
    const context = reviewId && contextSentence(content.items.get(reviewId), reps, content.sentences);
    if (!context) return show();
    root.querySelector('.exercise').replaceWith(h('div', { class: 'exercise' },
      h('p', { class: 'kicker' }, 'The same word in a sentence'),
      h('p', { class: 'big' }, de(fillName(context.de, state.settings.name))),
      h('p', {}, fillName(context.en, state.settings.name)),
      audioButtons(context.de),
      btn('Continue', show, 'primary')));
  };

  const end = () => {
    const { right, total } = pos;
    const dayWasDone = run.day && isDayComplete(state, run.day);
    delete state.pos[key];
    let message = total ? `You got ${right} of ${total}.` : run.kind === 'review' ? 'Nothing to review right now.' : 'Step done.';
    let passed = false;
    if (run.kind === 'check') {
      passed = checkPassed(right, total);
      if (passed) { passDay(state, run.day); message += ' Day passed. Its words are now in your review.'; }
      else message += ' You need 80% to skip this day. Do the lessons and it will be easy.';
    } else {
      state.done[key] = new Date().toISOString();
    }
    save();
    const dayDone = run.day && !dayWasDone && isDayComplete(state, run.day);
    // Offer the next lesson step right here, so there is no detour through Today.
    const next = run.kind === 'quest' || (dayDone && run.day.scene) ? null
      : nextStep(state, content.days, dueIds(state.cards).filter((id) => content.items.has(id)).length);
    const nextTitle = next && (next.review ? 'Review' : next.day[next.session].find((s) => s.id === next.stepId)?.title);
    fillRoot(root, h('section', { class: 'card center' },
      h('h1', {}, run.kind === 'check' && !passed ? 'Check finished' : 'Well done!'),
      h('p', {}, message),
      dayDone ? h('p', {}, `Day ${run.day.day} complete. Your reward is unlocked.`) : null,
      dayDone && run.day.scene ? btn('🎬 Watch the story scene', () => go(`scene/${run.day.day}`), 'primary') : null,
      next ? btn(`▶ Next: ${nextTitle}`, () => go(`run/${next.stepId}`), 'primary big-btn') : null,
      btn('Back to Today', () => go('today'), next || (dayDone && run.day.scene) ? '' : 'primary')));
    root.querySelector('button.primary')?.focus();
  };

  show();
}

