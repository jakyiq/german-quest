// State in localStorage, recordings in IndexedDB. The API key has its own entry and is never backed up.
import { cleanState } from './core/backup.js';

const STATE = 'german-quest.state';
const KEY = 'german-quest.gemini-key';

function load() {
  try { return cleanState(JSON.parse(localStorage.getItem(STATE))); } catch { return cleanState(null); }
}

export let state = load();

export function save() {
  try { localStorage.setItem(STATE, JSON.stringify(state)); }
  catch { alert('Could not save progress: device storage is full or blocked.'); }
}

export function replaceState(next) { state = next; save(); }

export const getKey = () => localStorage.getItem(KEY) ?? '';
export const setKey = (k) => (k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY));

// Another tab saved: take its state so this tab does not overwrite it.
addEventListener('storage', (e) => { if (e.key === STATE) state = load(); });

function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('german-quest', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('recordings', { keyPath: 'date' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('recordings', mode);
    const req = fn(tx.objectStore('recordings'));
    tx.oncomplete = () => { d.close(); resolve(req?.result); };
    tx.onerror = tx.onabort = () => { d.close(); reject(tx.error); };
  });
}

export const recordings = {
  all: () => run('readonly', (s) => s.getAll()),
  put: (r) => run('readwrite', (s) => s.put(r)),
  remove: (date) => run('readwrite', (s) => s.delete(date)),
};
