// Service worker for offline play. Hand-written and small on purpose.
//
// The build (tools/pwa/plugin.ts) replaces the PRECACHE placeholder below with the list of built files, so this
// file changes whenever the game does and the browser installs the new version. Every path is relative to the
// worker's own folder, so the same file serves from "/" and from "/tower-i-barely-know-her/".
//
// - The shell (HTML, scripts, styles, fonts, icons, the audio manifest) is cached when the worker installs.
// - Music is large, so it is cached in the background when the page asks ('precache-audio'), and as it is played.
// - Pages load network-first with a short timeout, so a new release shows up at once when online.
//   Everything else is cache-first: built files carry a content hash in their names.
// - A new version waits until every tab is closed before it takes over, so a running game never loses its files.

const PRECACHE = /*__PRECACHE__*/ { version: 'dev', audioVersion: 'dev', shell: [], audio: [] };
const SHELL_CACHE = `tower-shell-${PRECACHE.version}`;
const AUDIO_CACHE = `tower-audio-${PRECACHE.audioVersion}`;
const SCOPE = new URL('./', self.location.href);
const NAVIGATION_TIMEOUT_MS = 3000;

const absolute = (path) => new URL(path, SCOPE).href;

self.addEventListener('install', (event) => {
  // 'reload' bypasses the HTTP cache, so a new shell is never built from stale files.
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE.shell.map((path) => new Request(absolute(path), { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tower-') && k !== SHELL_CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Fetch the music that is not cached yet, one track at a time so the game's own requests are not starved. */
async function cacheAudio() {
  const cache = await caches.open(AUDIO_CACHE);
  for (const path of PRECACHE.audio) {
    const url = absolute(path);
    if (await cache.match(url, { ignoreVary: true })) continue;
    try {
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response);
    } catch {
      // Offline or interrupted: the next visit carries on from here.
      return;
    }
  }
}

self.addEventListener('message', (event) => {
  if (event.data === 'precache-audio') event.waitUntil(cacheAudio());
});

async function page(request) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT_MS));
  try {
    return await Promise.race([fetch(request), timeout]);
  } catch (error) {
    const cached = await caches.match(absolute('index.html'), { ignoreVary: true });
    if (cached) return cached;
    throw error;
  }
}

async function asset(request) {
  // Some hosts answer with "Vary: Origin"; the files are the same for everyone, so the header is ignored.
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  // Music that is played before the background download reaches it is kept as it arrives.
  if (response.ok && response.status === 200 && request.url.startsWith(absolute('audio/')) && PRECACHE.audio.some((path) => absolute(path) === request.url)) {
    const copy = response.clone();
    caches.open(AUDIO_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Only the game's own files; range requests go straight to the network because a cache cannot answer them.
  if (request.method !== 'GET' || request.headers.has('range') || !request.url.startsWith(SCOPE.href)) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : asset(request));
});
