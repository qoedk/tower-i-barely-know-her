// Vite plugin for the installable, offline-capable build (§4.4). It does three small things:
//   1. adds the manifest, theme colour and touch icon to index.html, under whatever base path is configured;
//   2. in production, adds a policy and a short script to register public/sw.js;
//   3. after the build, writes the list of built files into dist/sw.js so the worker can cache them.
// The worker itself is hand-written in public/sw.js.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

export const PRECACHE_PLACEHOLDER = "/*__PRECACHE__*/ { version: 'dev', shell: [], audio: [], tracks: {} }";

export interface Precache {
  version: string; shell: string[]; audio: string[];
  /** A change to one recording should invalidate that file alone. */
  tracks: Record<string, { hash: string; bytes: number }>;
}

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
 * Split a built folder into the shell (cached at install) and the music (cached as played or on request).
 * Source maps, the worker itself, the promo video and the legacy .woff copies of fonts that every target browser skips are left out.
 */
export function precacheFiles(dist: string): Pick<Precache, 'shell' | 'audio'> {
  // The promo teaser is a large video for sharing by link; the game never plays it, so it is not cached.
  const files = walk(dist).filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.endsWith('.woff') && !f.endsWith('.DS_Store') && !f.startsWith('promo/'));
  const isMusic = (f: string): boolean => f.startsWith('audio/') && !f.endsWith('.json');
  const shell = files.filter((f) => !isMusic(f));
  return { shell, audio: files.filter(isMusic) };
}

export function buildPrecache(dist: string): Precache {
  const { shell, audio } = precacheFiles(dist);
  // Unhashed files (index.html, icons, the manifests) change in place, so the version covers contents, not names.
  const shellHash = createHash('sha256');
  for (const f of shell) shellHash.update(f).update(readFileSync(join(dist, f)));
  const tracks: Precache['tracks'] = {};
  for (const f of audio) {
    const bytes = readFileSync(join(dist, f));
    tracks[f] = { hash: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
  }
  return { version: shellHash.digest('hex').slice(0, 12), shell, audio, tracks };
}

/** The registration snippet. Automated browsers skip it unless the address says ?sw=1, so tests start from a clean cache every time. */
export function registerSnippet(base: string): string {
  return [
    `if ('serviceWorker' in navigator && (!navigator.webdriver || /[?&]sw=1(&|$)/.test(location.search))) {`,
    `  addEventListener('load', function () {`,
    `    navigator.serviceWorker.register(${JSON.stringify(`${base}sw.js`)}).catch(function () {});`,
    `  });`,
    `}`,
  ].join('\n');
}

/** Only the exact registration snippet needs inline script permission. The interface positions its
 * controls with inline styles and the tab icon is a data URL. Keep connections on this origin. */
export function pagePolicy(registration: string): string {
  const digest = createHash('sha256').update(registration).digest('base64');
  return [
    "default-src 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
    `script-src 'self' 'sha256-${digest}'`, "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:",
    "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "media-src 'self'",
  ].join('; ');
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
      if (production) {
        const registration = registerSnippet(base);
        tags.push(
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: pagePolicy(registration) }, injectTo: 'head-prepend' },
          { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
          { tag: 'script', children: registration, injectTo: 'body' },
        );
      }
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
