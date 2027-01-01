// One view per exercise type. done(result) is called once: true, false, or null (not scored).
import { h, btn, de, arabic, add } from './dom.js';
import { audioButtons, speak, stop } from './audio.js';
import { checkAnswer, fillName, speechScore, normalize } from './core/answers.js';
import { germanOf, shuffle } from './core/review.js';
import { state } from './store.js';

const fill = (t) => fillName(t, state.settings.name);

function findItem(ex, content) {
  if (ex.itemId) return content.items.get(ex.itemId);
  const text = ex.de ?? ex.answers?.[0];
  return text ? [...content.items.values()].find((i) => normalize(germanOf(i)) === normalize(text)) : undefined;
}

function feedback(ok, ...body) {
  return h('div', { class: `feedback ${ok === null ? '' : ok ? 'good' : 'bad'}`, role: 'status' },
    ok === null ? null : h('strong', {}, ok ? 'Right!' : 'Not quite.'), ...body);
}

/** @returns {HTMLElement} */
export function renderExercise(ex, content, done) {
  const item = findItem(ex, content);
  const box = h('div', { class: 'exercise' });
  const result = h('div', {});
  let finished = false;
  const finish = (ok, ...body) => {
    if (finished) return;
    finished = true;
    box.querySelectorAll('.answering').forEach((el) => { el.disabled = true; });
    const next = btn('Continue', () => { stop(); done(ok); }, 'primary');
    result.replaceChildren(feedback(ok, ...body), next);
    next.focus();
  };
  const typed = (answers, label, extra) => {
    const input = h('input', { type: 'text', class: 'answering', lang: 'de', 'aria-label': label, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    const chars = h('div', { class: 'chars' }, ['ä', 'ö', 'ü', 'ß'].map((c) => btn(c, () => {
      input.setRangeText(c, input.selectionStart, input.selectionEnd, 'end');
      input.focus();
    }, 'small answering')));
    return h('form', { onsubmit: (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      const r = checkAnswer(input.value, answers.map(fill));
      finish(r.correct,
        r.exact ? null : h('p', {}, r.correct ? 'Correct spelling: ' : 'Answer: ', de(r.expected)),
        audioButtons(answers[0]), extra ?? null);
    } }, input, chars, h('button', { type: 'submit', class: 'primary answering' }, 'Check'));
  };
  const choices = (options, answer, german, extra) => h('div', { class: 'options' }, options.map((o, i) => {
    const b = btn(fill(o), () => {
      b.classList.add(i === answer ? 'right' : 'wrong');
      finish(i === answer,
        i === answer ? null : h('p', {}, 'Answer: ', h('b', {}, fill(options[answer]))),
        extra?.() ?? null);
    }, 'option answering', { 'data-key': i + 1, lang: german ? 'de' : null });
    return b;
  }));

  switch (ex.type) {
    case 'teach': {
      if (!item) { add(box, h('p', {}, 'This item is missing from the course file.')); finish(null); break; }
      const text = germanOf(item);
      add(box, 
        h('p', { class: 'kicker' }, `New ${item.type}`),
        h('p', { class: `big ${item.article ?? ''}` }, de(text)),
        item.plural ? h('p', {}, 'Plural: ', de(item.plural)) : null,
        h('p', {}, item.en),
        item.note ? h('p', { class: 'muted' }, item.note) : null,
        audioButtons(text), arabic(item.ar),
        btn('Got it', () => { stop(); done(null); }, 'primary'));
      speak(text);
      break;
    }
    case 'explain':
      add(box, 
        h('h2', {}, ex.title),
        h('p', { class: 'body' }, fill(ex.body)),
        h('ul', { class: 'examples' }, (ex.examples ?? []).map((e) => h('li', {}, de(fill(e.de)), h('span', { class: 'muted' }, fill(e.en)), audioButtons(e.de)))),
        arabic(ex.arBody),
        btn('Got it', () => { stop(); done(null); }, 'primary'));
      break;
    case 'choose':
      add(box, h('p', { class: 'prompt' }, fill(ex.prompt)), arabic(item?.ar),
        choices(ex.options, ex.answer, false, () => (ex.why ? h('p', {}, fill(ex.why)) : null)), result);
      break;
    case 'listen':
      add(box, h('p', { class: 'prompt' }, 'Listen and choose.'), audioButtons(ex.de), arabic(item?.ar),
        choices(ex.options, ex.answer, false, () => h('p', {}, de(fill(ex.de)))), result);
      speak(ex.de);
      break;
    case 'dictation':
      add(box, h('p', { class: 'prompt' }, 'Listen and write what you hear.'), audioButtons(ex.de), arabic(item?.ar),
        typed([ex.de], 'What you heard', ex.en ? h('p', {}, fill(ex.en)) : null), result);
      speak(ex.de);
      break;
    case 'type':
      add(box, h('p', { class: 'prompt' }, fill(ex.prompt)), arabic(item?.ar), typed(ex.answers, 'Your answer in German'), result);
      break;
    case 'arrange': {
      const picked = [];
      const line = h('div', { class: 'tiles line', 'aria-label': 'Your sentence', lang: 'de' });
      const pool = h('div', { class: 'tiles', lang: 'de' });
      const check = btn('Check', () => {
        const r = checkAnswer(picked.map((t) => t.textContent).join(' '), [ex.de, ...(ex.alts ?? [])].map(fill));
        finish(r.correct, h('p', {}, de(r.correct ? r.expected : fill(ex.de))), audioButtons(ex.de));
      }, 'primary answering', { disabled: true });
      shuffle(ex.tiles).forEach((t) => {
        const tile = btn(fill(t), () => {
          const at = picked.indexOf(tile);
          if (at < 0) { picked.push(tile); line.append(tile); }
          else { picked.splice(at, 1); pool.append(tile); }
          check.disabled = picked.length === 0;
          tile.focus();
        }, 'tile answering');
        pool.append(tile);
      });
      add(box, h('p', { class: 'prompt' }, 'Build the sentence: ', fill(ex.en)), arabic(item?.ar), line, pool, check, result);
      break;
    }
    case 'speak': {
      const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
      const heard = h('p', { role: 'status', class: 'muted' }, Recognition ? '' : 'Speech recognition is not available here. Say it aloud and rate yourself.');
      let rec = null;
      const mic = Recognition && btn('🎤 Speak', () => {
        stop();
        rec?.abort();
        rec = new Recognition();
        rec.lang = 'de-DE';
        rec.maxAlternatives = 3;
        heard.textContent = 'Listening…';
        rec.onresult = (e) => {
          const alts = Array.from(e.results[0], (a) => a.transcript);
          const best = Math.max(...alts.map((a) => speechScore(a, fill(ex.de))));
          if (best >= 0.8) finish(true, h('p', {}, 'Heard: ', de(alts[0])));
          else heard.textContent = `Heard: “${alts[0]}”. Try again, or rate yourself.`;
        };
        rec.onerror = () => { heard.textContent = 'Could not hear you (microphone or network). Rate yourself instead.'; };
        rec.onend = () => { if (heard.textContent === 'Listening…') heard.textContent = 'Nothing heard. Try again.'; };
        rec.start();
      }, 'primary answering');
      add(box, h('p', { class: 'prompt' }, 'Say it aloud.'), h('p', { class: 'big' }, de(fill(ex.de))), h('p', {}, fill(ex.en ?? '')),
        audioButtons(ex.de), arabic(item?.ar), mic || null, heard,
        h('div', { class: 'row' },
          btn('I said it well', () => { rec?.abort(); finish(true); }, 'answering'),
          btn('Not yet', () => { rec?.abort(); finish(false, h('p', {}, 'Listen again and repeat.')); }, 'answering'),
          btn('Skip', () => { rec?.abort(); stop(); done(null); }, 'answering')),
        result);
      break;
    }
    default:
      add(box, h('p', {}, `Unknown exercise type: ${ex.type}`), btn('Continue', () => done(null), 'primary'));
  }
  return box;
}
