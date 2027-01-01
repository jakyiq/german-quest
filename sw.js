// Network first (so updates arrive on the next online load), cache as the offline fallback.
// Every app file, content file and recording listed in audio/index.json is precached.
const CACHE = 'german-quest-v1';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/audio.js', 'js/content.js', 'js/dom.js', 'js/exercises.js', 'js/games.js', 'js/me.js',
  'js/player.js', 'js/scene.js', 'js/store.js', 'js/talk.js', 'js/today.js',
  'js/core/answers.js', 'js/core/backup.js', 'js/core/gemini.js', 'js/core/progress.js',
  'js/core/review.js', 'js/core/srs.js', 'js/core/wordle.js',
  'vendor/ts-fsrs/index.mjs', 'vendor/ts-fsrs/LICENSE',
];
const DATA = ['content/week1.json', 'content/extra.json', 'audio/index.json'];
const absolute = (path) => new URL(path, self.registration.scope).href;

async function fetchInto(cache, url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  await cache.put(url, res);
}

// Fetches missing recordings and drops ones no longer listed. Safe to run repeatedly.
async function sync() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(DATA.map((p) => fetchInto(cache, absolute(p))));
  const res = await cache.match(absolute('audio/index.json'));
  if (!res) return;
  const files = new Set(Object.values(await res.json()).map((f) => absolute(`audio/${encodeURIComponent(f)}`)));
  for (const req of await cache.keys()) {
    if (req.url.endsWith('.mp3') && !files.has(req.url)) await cache.delete(req);
  }
  const missing = [];
  for (const url of files) if (!(await cache.match(url))) missing.push(url);
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.allSettled(missing.slice(i, i + 6).map((u) => fetchInto(cache, u)));
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map((p) => fetchInto(cache, absolute(p))));
    await sync();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('german-quest-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'sync') event.waitUntil(sync());
});

// Safari asks for byte ranges when playing audio.
async function ranged(request, response) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!m || !response.ok) return response;
  const data = await response.arrayBuffer();
  const start = m[1] ? Number(m[1]) : Math.max(0, data.byteLength - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), data.byteLength - 1) : data.byteLength - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${data.byteLength}` } });
  return new Response(data.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': response.headers.get('Content-Type') ?? 'audio/mpeg',
    'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
  } });
}

async function respond(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const cached = await cache.match(url.href);
  const network = async () => {
    const res = await fetch(url.href, { cache: 'no-cache' });
    if (res.status === 200) await cache.put(url.href, res.clone());
    return res;
  };
  if (url.pathname.endsWith('.mp3')) {
    // File names are hashes of the text, so a cached copy never goes stale. Saves mobile data.
    return ranged(request, cached ?? await network());
  }
  if (!cached) return network();
  const fresh = network();
  event.waitUntil(fresh.catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  try {
    const res = await Promise.race([fresh, timeout]);
    return res?.ok ? res : cached;
  } catch {
    return cached;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) event.respondWith(respond(event));
});
