// Can-do list, voice recordings, settings, backup and credits.
import { h, btn, show } from './dom.js';
import { state, save, replaceState, getKey, setKey, recordings } from './store.js';
import { isDayComplete, DEFAULT_MODEL } from './core/progress.js';
import { isModelName, makeBackup, readBackup } from './core/backup.js';

let stopRecording = () => {};
export const leaveMe = () => stopRecording();

const MONTH = 30 * 864e5;

function voiceSection() {
  const list = h('ul', { class: 'plain' });
  const note = h('p', { role: 'status', class: 'muted' });
  const refresh = async () => {
    try {
      const all = (await recordings.all()).sort((a, b) => a.date.localeCompare(b.date));
      const last = all.at(-1);
      note.textContent = !last || Date.now() - Date.parse(last.date) > MONTH ? '🎙️ This month’s recording is due.' : 'Done for this month. Play old and new to compare.';
      list.replaceChildren(...all.map((r) => h('li', {},
        h('span', {}, new Date(r.date).toLocaleDateString()),
        h('audio', { controls: true, src: URL.createObjectURL(r.blob) }),
        btn('Delete', async () => { if (confirm('Delete this recording?')) { await recordings.remove(r.date); refresh(); } }, 'small'))));
    } catch { note.textContent = 'Recordings cannot be stored in this browser.'; }
  };
  let recorder = null;
  const record = btn('● Record', async () => {
    if (recorder) return recorder.stop();
    if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) { note.textContent = 'Recording is not supported here.'; return; }
    record.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!record.isConnected) { stream.getTracks().forEach((t) => t.stop()); return; }
      const chunks = [];
      const rec = new MediaRecorder(stream);
      recorder = rec;
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        clearTimeout(limit);
        stream.getTracks().forEach((t) => t.stop());
        recorder = null;
        record.textContent = '● Record';
        try {
          await recordings.put({ date: new Date().toISOString(), blob: new Blob(chunks, { type: rec.mimeType }) });
          refresh();
        } catch { note.textContent = 'Could not save the recording: storage is full or blocked.'; }
      };
      const limit = setTimeout(() => rec.state === 'recording' && rec.stop(), 120000);
      rec.start();
      record.textContent = '■ Stop';
    } catch { note.textContent = 'Microphone permission was refused.'; }
    finally { record.disabled = false; }
  }, 'primary');
  stopRecording = () => recorder?.stop();
  refresh();
  return h('section', { class: 'card' }, h('h2', {}, 'My voice (monthly)'),
    h('p', {}, 'Introduce yourself in German for up to 2 minutes: name, where you are from, what you study.'),
    note, record, list);
}

const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

async function fromDataUrl(url) {
  const [head, b64] = [url.slice(0, url.indexOf(',')), url.slice(url.indexOf(',') + 1)];
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: head.slice(5).replace(';base64', '') });
}

async function exportBackup() {
  const recs = await recordings.all().catch(() => []);
  const data = await Promise.all(recs.map(async (r) => ({ date: r.date, data: await toDataUrl(r.blob) })));
  const url = URL.createObjectURL(new Blob([makeBackup(state, data)], { type: 'application/json' }));
  h('a', { href: url, download: `german-quest-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function renderMe(content, root, go, section) {
  const saved = h('p', { role: 'status' });
  const name = h('input', { type: 'text', value: state.settings.name, maxlength: 30 });
  const model = h('input', { type: 'text', value: state.settings.model, autocapitalize: 'off', spellcheck: 'false' });
  const key = h('input', { type: 'password', autocomplete: 'off', placeholder: getKey() ? 'Key saved (type to replace)' : 'Paste your key' });

  const settings = h('form', { class: 'card', onsubmit: (e) => {
    e.preventDefault();
    const m = model.value.trim() || DEFAULT_MODEL;
    if (!isModelName(m)) { saved.textContent = 'That model name is not valid.'; return; }
    state.settings.name = name.value.trim() || 'Sam';
    state.settings.model = m;
    if (key.value.trim()) setKey(key.value.trim());
    save();
    key.value = '';
    key.placeholder = getKey() ? 'Key saved (type to replace)' : 'Paste your key';
    saved.textContent = 'Saved.';
  } },
    h('h2', {}, 'Settings'),
    h('label', {}, 'Your character’s name', name),
    h('label', {}, 'Gemini API key (optional, stays on this device)', key),
    h('label', {}, 'Gemini model', model),
    h('p', { class: 'muted' }, 'Get a key at aistudio.google.com. Do not use real patient or personal data: free tier data may be used by Google.'),
    h('button', { type: 'submit', class: 'primary' }, 'Save'),
    btn('Remove key', () => { setKey(''); key.placeholder = 'Paste your key'; saved.textContent = 'Key removed.'; }),
    saved);

  const backupNote = h('p', { role: 'status' });
  const file = h('input', { type: 'file', accept: 'application/json,.json', onchange: async () => {
    try {
      const data = readBackup(await file.files[0].text());
      if (!confirm('Replace your progress with this backup?')) return;
      for (const r of data.recordings) await recordings.put({ date: r.date, blob: await fromDataUrl(r.data) });
      replaceState(data.state);
      renderMe(content, root, go);
    } catch (e) { backupNote.textContent = `Import failed: ${e.message}`; }
    finally { file.value = ''; }
  } });

  const canDo = content.days.flatMap((d) => (d.canDo ?? []).map((c) => ({ text: c, done: isDayComplete(state, d) })));

  show(root, 
    h('h1', {}, 'Me'),
    h('section', { class: 'card' }, h('h2', {}, `I can… (${canDo.filter((c) => c.done).length} of ${canDo.length})`),
      h('ul', { class: 'plain' }, canDo.map((c) =>
        h('li', {}, `${c.done ? '✅' : '⬜'} ${c.text.split('{name}').join(state.settings.name)}`)))),
    voiceSection(),
    settings,
    h('section', { class: 'card' }, h('h2', {}, 'Backup'),
      h('p', { class: 'muted' }, 'Includes progress and voice recordings. Never includes the API key. Keep the file private.'),
      btn('Export backup', () => exportBackup().catch((e) => { backupNote.textContent = `Export failed: ${e.message}`; })),
      h('label', {}, 'Import backup', file), backupNote),
    h('section', { class: 'card' }, h('h2', {}, 'Credits'),
      h('p', {}, 'Review scheduling: ts-fsrs by Open Spaced Repetition (MIT licence, in vendor/ts-fsrs).'),
      h('p', {}, 'Lessons were written for this app. Ask a teacher to spot-check them.'),
      h('p', {}, 'Speech: recorded files where available, otherwise your device’s voice. Speech recognition, if you use it, may send audio to your browser maker.')));
  if (section === 'settings') settings.scrollIntoView();
}
