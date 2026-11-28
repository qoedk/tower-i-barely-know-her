// npm run check:pwa: proves the production build installs its service worker and boots with the network off.
//
//   npm run build && npm run check:pwa            shell only
//   npm run check:pwa -- --audio                  also wait for every music track to be cached, then load one offline
//
// Automated browsers do not register the worker unless the address says ?sw=1, which is what this check uses.
import { existsSync, readFileSync } from 'node:fs';
import { launch, serve, watchErrors } from '../lib/browser';
import type { Precache } from './plugin';

async function main(): Promise<void> {
  if (!existsSync('dist/sw.js')) throw new Error('dist/sw.js is missing: run `npm run build` first.');
  const stamped = /const PRECACHE = (\{.*?\});/.exec(readFileSync('dist/sw.js', 'utf8'));
  if (!stamped) throw new Error('dist/sw.js was not stamped with a precache list.');
  const precache = JSON.parse(stamped[1]!) as Precache;
  const withAudio = process.argv.includes('--audio');
  const server = await serve(true);
  const browser = await launch();
  const results: [string, boolean, string][] = [];
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = watchErrors(page);
    const url = `${server.url}?sw=1`;
    await page.goto(url);
    await page.waitForSelector('html[data-booted="1"]', { state: 'attached', timeout: 60_000 });

    const cached = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const keys = (await caches.keys()).filter((k) => k.startsWith('tower-shell-'));
      return keys.length === 1 ? (await (await caches.open(keys[0]!)).keys()).length : -1;
    });
    results.push(['service worker installs and caches the shell', cached === precache.shell.length, `${cached} of ${precache.shell.length} files`]);

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      if (!link) return null;
      const m = (await (await fetch(link.href)).json()) as { name: string; icons: { src: string }[] };
      const icons = await Promise.all(m.icons.map(async (i) => (await fetch(new URL(i.src, link.href))).ok));
      return { name: m.name, icons: icons.filter(Boolean).length, wanted: m.icons.length };
    });
    results.push(['web manifest and its icons load', !!manifest && manifest.icons === manifest.wanted, manifest ? `${manifest.name}, ${manifest.icons}/${manifest.wanted} icons` : 'no manifest link']);

    if (withAudio) {
      const tracks = await page.evaluate(async (want) => {
        const reg = await navigator.serviceWorker.ready;
        reg.active!.postMessage('precache-audio');
        for (let i = 0; i < 240; i++) {
          const key = (await caches.keys()).find((k) => k.startsWith('tower-audio-'));
          const n = key ? (await (await caches.open(key)).keys()).length : 0;
          if (n >= want) return n;
          await new Promise((ok) => setTimeout(ok, 500));
        }
        return -1;
      }, precache.audio.length);
      results.push(['music is cached in the background', tracks === precache.audio.length, `${tracks} of ${precache.audio.length} tracks`]);
    }

    await context.setOffline(true);
    await page.reload();
    const booted = await page.waitForSelector('html[data-booted="1"]', { state: 'attached', timeout: 30_000 }).then(() => true, () => false);
    results.push(['the game boots with the network off', booted, booted ? 'booted' : 'did not boot']);
    if (withAudio && precache.audio[0]) {
      const ok = await page.evaluate(async (path) => (await fetch(path)).ok, precache.audio[0]).catch(() => false);
      results.push(['a music track loads with the network off', ok, precache.audio[0]]);
    }
    results.push(['no console errors', errors.length === 0, errors.length ? errors[0]!.split('\n')[0]! : 'none']);
  } finally {
    await browser.close();
    await server.close();
  }
  for (const [name, ok, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} (${detail})`);
  const ok = results.every((r) => r[1]);
  console.log(ok ? 'PWA: PASS' : 'PWA: FAIL');
  process.exit(ok ? 0 : 1);
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
