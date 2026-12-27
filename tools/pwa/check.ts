// bun run check:pwa: proves the production build installs its service worker and boots with the network off.
//
//   bun run build && bun run check:pwa            shell only
//   bun run check:pwa --audio                  download music from Settings, then load one track offline
//
// Automated browsers do not register the worker unless the address says ?sw=1, which is what this check uses.
import { existsSync, readFileSync } from 'node:fs';
import { launch, serve, watchErrors } from '../lib/browser';
import type { Precache } from './plugin';

async function main(): Promise<void> {
  if (!existsSync('dist/sw.js')) throw new Error('dist/sw.js is missing: run `bun run build` first.');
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

    const privacy = await page.evaluate(() => {
      const policy = document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')?.content.split('; ') ?? [];
      return policy.includes("connect-src 'self'") && policy.includes("form-action 'none'") &&
        document.querySelector<HTMLMetaElement>('meta[name="referrer"]')?.content === 'no-referrer';
    });
    results.push(['the page restricts connections and referrers', privacy, privacy ? 'same origin, no referrer' : 'missing policy']);

    // Fail within a minute if registration was blocked or the shell could not be cached.
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60_000 });
    const cached = await page.evaluate(async () => {
      const prefix = 'tower-shell-' + encodeURIComponent(new URL('./', location.href).pathname) + ':';
      const keys = (await caches.keys()).filter((k) => k.startsWith(prefix));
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
      await page.getByTestId('title-settings').click();
      const button = page.getByTestId('download-music');
      await button.waitFor({ timeout: 60_000 });
      const publicAudio = async (): Promise<number> => page.evaluate(async () => {
        const key = 'tower-audio-' + encodeURIComponent(new URL('./', location.href).pathname) + ':tracks';
        return (await (await caches.open(key)).keys()).length;
      });
      const before = await publicAudio();
      results.push(['the full soundtrack waits for a request', before < precache.audio.length, `${before} cached before download`]);
      await button.click();
      await page.getByTestId('offline-music-status').filter({
        hasText: `${precache.audio.length} of ${precache.audio.length} tracks saved.`,
      }).waitFor({ timeout: 120_000 });
      const tracks = await publicAudio();
      results.push(['all requested music is cached', tracks === precache.audio.length, `${tracks} of ${precache.audio.length} tracks`]);
      await page.getByTestId('back').click();
      await page.getByTestId('title').waitFor();
    }

    await context.setOffline(true);
    await page.reload();
    const booted = await page.waitForSelector('html[data-booted="1"]', { state: 'attached', timeout: 30_000 }).then(() => true, () => false);
    results.push(['the game boots with the network off', booted, booted ? 'booted' : 'did not boot']);
    if (withAudio && precache.audio[0]) {
      const ok = await page.evaluate(async (path) => (await fetch(path)).ok, precache.audio[0]).catch(() => false);
      results.push(['a music track loads with the network off', ok, precache.audio[0]]);
    }
    if (booted) {
      await page.getByTestId('title-training').click();
      const island = await page.getByTestId('training-intro').waitFor({ timeout: 60_000 }).then(() => true, () => false);
      results.push(['the deferred scenery loads offline', island, island ? 'Training Ground' : 'could not start']);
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
