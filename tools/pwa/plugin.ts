// Vite plugin for the installable, offline-capable build (§4.4). It does three small things:
//   1. adds the manifest, theme colour and touch icon to index.html, under whatever base path is configured;
//   2. in production builds only, adds a few lines that register public/sw.js;
//   3. after the build, writes the list of built files into dist/sw.js so the worker can cache them.
// The worker itself is hand-written in public/sw.js.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

export const PRECACHE_PLACEHOLDER = "/*__PRECACHE__*/ { version: 'dev', audioVersion: 'dev', shell: [], audio: [] }";
/** Milliseconds after load before the music starts downloading in the background, so first play is not slowed. */
const AUDIO_DELAY_MS = 15000;

export interface Precache { version: string; audioVersion: string; shell: string[]; audio: string[] }

/** Every file under `dir`, as forward-slash paths relative to it, sorted. */
function walk(dir: string, root = dir): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, root));
    else out.push(relative(root, p).split(sep).join('/'));
  }
  return out.sort();
}

/**
 * Split a built folder into the shell (cached at install) and the music (cached in the background).
 * Source maps, the worker itself, the promo video and the legacy .woff copies of fonts that every target browser skips are left out.
 */
export function buildPrecache(dist: string): Precache {
  // The promo teaser is a large video for sharing by link; the game never plays it, so it is not cached.
  const files = walk(dist).filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.endsWith('.woff') && !f.endsWith('.DS_Store') && !f.startsWith('promo/'));
  const isMusic = (f: string): boolean => f.startsWith('audio/') && !f.endsWith('.json');
  const shell = files.filter((f) => !isMusic(f));
  const audio = files.filter(isMusic);
  // Unhashed files (index.html, icons, the manifests) change in place, so the version covers contents, not names.
  const shellHash = createHash('sha256');
  for (const f of shell) shellHash.update(f).update(readFileSync(join(dist, f)));
  // Music is big; name and size are enough to notice a regenerated track.
  const audioHash = createHash('sha256');
  for (const f of audio) audioHash.update(`${f}:${statSync(join(dist, f)).size};`);
  return { version: shellHash.digest('hex').slice(0, 12), audioVersion: audioHash.digest('hex').slice(0, 12), shell, audio };
}

/** The registration snippet. Automated browsers skip it unless the address says ?sw=1, so tests start from a clean cache every time. */
export function registerSnippet(base: string): string {
  return [
    `if ('serviceWorker' in navigator && (!navigator.webdriver || /[?&]sw=1(&|$)/.test(location.search))) {`,
    `  addEventListener('load', function () {`,
    `    navigator.serviceWorker.register(${JSON.stringify(`${base}sw.js`)}).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {`,
    `      if (navigator.connection && navigator.connection.saveData) return;`,
    `      setTimeout(function () { if (reg.active) reg.active.postMessage('precache-audio'); }, ${AUDIO_DELAY_MS});`,
    `    }).catch(function () {});`,
    `  });`,
    `}`,
  ].join('\n');
}

export function pwa(): Plugin {
  let base = './';
  let outDir = 'dist';
  let production = false;
  return {
    name: 'tower-pwa',
    configResolved(config) {
      base = config.base;
      outDir = config.build.outDir;
      production = config.command === 'build';
    },
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = [
        { tag: 'link', attrs: { rel: 'manifest', href: `${base}manifest.webmanifest` }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#f4efe6' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${base}icons/apple-touch-icon.png` }, injectTo: 'head' },
        // Added to the home screen: opens without browser bars on Android and iOS, under the game's short name.
        { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'Tower' }, injectTo: 'head' },
      ];
      if (production) tags.push({ tag: 'script', children: registerSnippet(base), injectTo: 'body' });
      return tags;
    },
    closeBundle() {
      const sw = join(outDir, 'sw.js');
      if (!production || !existsSync(sw)) return;
      const source = readFileSync(sw, 'utf8');
      if (!source.includes(PRECACHE_PLACEHOLDER)) throw new Error('public/sw.js has lost its PRECACHE placeholder; the offline build would cache nothing.');
      writeFileSync(sw, source.replace(PRECACHE_PLACEHOLDER, JSON.stringify(buildPrecache(outDir))));
    },
  };
}
