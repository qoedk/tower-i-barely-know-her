// Cache only this game's public build files. A page URL, save or unrelated same-origin app
// must never be treated as an asset. Updates wait until the old tabs have closed.
const PRECACHE = /*__PRECACHE__*/ { version: 'dev', shell: [], audio: [], tracks: {} };
const SCOPE = new URL('./', self.location.href);
const scopeName = encodeURIComponent(SCOPE.pathname);
const SHELL_PREFIX = `tower-shell-${scopeName}:`;
const SHELL_CACHE = SHELL_PREFIX + PRECACHE.version;
const AUDIO_CACHE = `tower-audio-${scopeName}:tracks`;
const NAVIGATION_TIMEOUT_MS = 3000;
const absolute = (path) => new URL(path, SCOPE).href;
const shell = new Set(PRECACHE.shell.map(absolute));
const tracks = new Map(PRECACHE.audio.map((path) => {
  const { hash, bytes } = PRECACHE.tracks[path];
  return [absolute(path), { key: absolute(path) + '?v=' + hash, hash, bytes }];
}));
const audioKeys = new Set([...tracks.values()].map((t) => t.key));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) =>
    cache.addAll([...shell].map((url) => new Request(url, { cache: 'reload' })))));
});

// Older versions used origin-wide names. Keep recordings already downloaded by the player
// when their contents match this release. Leave any other app's caches alone.
async function upgrade(key) {
  const old = await caches.open(key);
  const files = await old.keys();
  if (!files.length || !files.every((r) => r.url.startsWith(SCOPE.href))) return;
  if (key.startsWith('tower-audio-')) {
    if (!files.every((r) => r.url.startsWith(absolute('audio/')))) return;
    const cache = await caches.open(AUDIO_CACHE);
    for (const request of files) {
      const track = tracks.get(request.url);
      if (!track || await cache.match(track.key, { ignoreVary: true })) continue;
      const response = await old.match(request, { ignoreVary: true });
      if (!response) continue;
      const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
      const hex = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
      if (hex === track.hash) await cache.put(track.key, response);
    }
  } else if (!files.some((r) => r.url === absolute('index.html'))) return;
  await caches.delete(key);
}

async function activate() {
  for (const key of await caches.keys()) {
    if (key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE) await caches.delete(key);
    if (/^tower-(shell|audio)-[0-9a-f]{12}$/.test(key)) {
      // A low-storage device may not have room for migration. Never block the new game.
      try { await upgrade(key); } catch { /* Leave the old copy for a later upgrade. */ }
    }
  }
  const cache = await caches.open(AUDIO_CACHE);
  for (const file of await cache.keys()) if (!audioKeys.has(file.url)) await cache.delete(file);
  await self.clients.claim();
}

self.addEventListener('activate', (event) => event.waitUntil(activate()));

let download = null;
let failed = false;
let generation = 0;

// The settings page asks for one download at a time across all controlled tabs.
async function cacheAudio(signal) {
  const cache = await caches.open(AUDIO_CACHE);
  for (const [url, track] of tracks) {
    if (signal.aborted) return;
    if (await cache.match(track.key, { ignoreVary: true })) continue;
    const response = await fetch(url, { cache: 'reload', signal });
    if (response.status !== 200 || response.redirected) throw new Error('Track unavailable');
    if (!signal.aborted) await cache.put(track.key, response);
  }
}

async function musicStatus() {
  const cache = await caches.open(AUDIO_CACHE);
  const keys = new Set((await cache.keys()).map((r) => r.url));
  let saved = 0, bytes = 0;
  for (const track of tracks.values()) {
    if (keys.has(track.key)) saved++;
    else bytes += track.bytes;
  }
  return { saved, bytes, total: tracks.size, busy: !!download, failed };
}

self.addEventListener('message', (event) => {
  const what = event.data;
  if (!event.source?.url?.startsWith(SCOPE.href) || !['music-status', 'music-download', 'music-stop', 'music-clear'].includes(what)) return;
  const port = event.ports[0];
  if (!port) return;
  if (what === 'music-download' && !download) {
    const controller = new AbortController();
    failed = false;
    const job = cacheAudio(controller.signal)
      .catch(() => { failed = !controller.signal.aborted; })
      .finally(() => { download = null; });
    download = { controller, job };
    event.waitUntil(job);
  }
  event.waitUntil((async () => {
    try {
      if (what === 'music-stop' || what === 'music-clear') {
        const current = download;
        current?.controller.abort();
        await current?.job;
        failed = false;
        if (what === 'music-clear') {
          generation++;
          await caches.delete(AUDIO_CACHE);
        }
      }
      port.postMessage(await musicStatus());
    } catch {
      port.postMessage({ unavailable: true });
    }
  })());
});

async function lookup(cacheName, key) {
  try {
    return await (await caches.open(cacheName)).match(key, { ignoreVary: true });
  } catch {
    return undefined;
  }
}

async function page(request) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT_MS);
  });
  try {
    return await Promise.race([fetch(request), timeout]);
  } catch (error) {
    const cached = await lookup(SHELL_CACHE, absolute('index.html'));
    if (cached) return cached;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function asset(request, track) {
  const started = generation;
  const cached = track ? await lookup(AUDIO_CACHE, track.key) : await lookup(SHELL_CACHE, request);
  if (cached) return cached;
  const response = await fetch(request, track ? { cache: 'reload' } : {});
  if (track && response.status === 200 && !response.redirected) {
    // Keep the worker alive through the write. A full or disabled cache must never break playback.
    try {
      const cache = await caches.open(AUDIO_CACHE);
      if (started === generation) await cache.put(track.key, response.clone());
    } catch { /* Playback is still available. */ }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range') || !request.url.startsWith(SCOPE.href)) return;
  if (request.mode === 'navigate') {
    const path = new URL(request.url).pathname;
    if (path === SCOPE.pathname || path === SCOPE.pathname + 'index.html') event.respondWith(page(request));
    return;
  }
  const track = tracks.get(request.url);
  if (track || shell.has(request.url)) event.respondWith(asset(request, track));
});
