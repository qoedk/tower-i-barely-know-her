// Render the teaser's footage offline, frame by frame, from the built game (run `npm run build` first).
//
//   node tools/promo/capture.mjs                    every shot in tools/promo/shots.mjs
//   node tools/promo/capture.mjs --only open,greece only these
//   node tools/promo/capture.mjs --every 15         a quick look: step every frame, save every 15th
//
// There is no GPU here, so nothing is recorded in real time. The page's clock is virtual
// (tools/promo/lib/page.js): each frame the capture advances it by exactly one frame's worth, the
// game's own loop steps the simulation and draws, CSS animations are set to the same time, and the
// page is screenshotted. Shots are staged through window.__game with fixed seeds, so they repeat.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const only = arg('only', '').split(',').filter(Boolean);
const every = Number(arg('every', '1'));
const outRoot = resolve(arg('out', join(here, 'out/frames')));
const FPS = 30;
// --shots <module> swaps in another shot list (handy for trying a framing).
const { SHOTS } = await import(resolve(arg('shots', join(here, 'shots.mjs'))));
// PROMO_CHROMIUM or E2E_CHROMIUM_PATH names a browser; otherwise the container's, otherwise Playwright's own.
const CHROMIUM =
  process.env.PROMO_CHROMIUM ||
  process.env.E2E_CHROMIUM_PATH ||
  (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

if (!existsSync(join(root, 'dist/index.html'))) {
  console.error('dist/ is missing: run `npm run build` first.');
  process.exit(1);
}
const server = await preview({ root, preview: { port: Number(arg('port', '4391')), strictPort: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const mac = process.platform === 'darwin';
const browser = await chromium.launch({
  executablePath: CHROMIUM,
  args: mac
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const pageJs = readFileSync(join(here, 'lib/page.js'), 'utf8');
const call = (fn, ...args) => [`(async (a) => (${fn.toString()})(window.__promo, window.__game, ...a))`, args];
let failed = false;

try {
  for (const shot of SHOTS) {
    if (only.length && !only.includes(shot.id)) continue;
    const t0 = Date.now();
    const dir = join(outRoot, shot.id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(pageJs);
    await page.goto(`${base}?debug=1`);
    await page.waitForFunction(() => '__game' in window && document.fonts.status === 'loaded', null, { timeout: 60000 });
    await page.waitForTimeout(400);
    const run = (fn, ...args) => {
      const [src, a] = call(fn, ...args);
      return page.evaluate(([s, av]) => (0, eval)(s)(av), [src, a]);
    };
    const step = (ms) => page.evaluate((m) => window.__promo.step(m), ms);
    const dt = shot.dt ?? 1000 / FPS;
    await page.evaluate(() => window.__promo.freeze());
    if (shot.world) {
      await run((P, g, world, seed, difficulty, hud) => {
        P.start(world, seed, difficulty);
        P.hud(hud);
      }, shot.world, shot.seed ?? 7, shot.difficulty ?? 'medium', shot.hud ?? 'none');
      // The island assembles on the wall clock: step past it unless the shot is the assembly itself.
      if (!shot.assembly) for (let i = 0; i < 30; i++) await step(100);
    }
    if (shot.setup) await run(shot.setup);
    if (shot.pre) await run((P, g, n) => g.advance(n), shot.pre);
    if (shot.afterPre) await run(shot.afterPre);
    for (let i = 0; i < (shot.warm ?? (shot.world && !shot.assembly ? 20 : 0)); i++) await step(dt);
    // Note what the game does during the shot (a leak, a power, an egg) so the sound can be laid to it.
    await run((P, g) => {
      P.store.frame = 0;
      P.store.events = [];
      const keep = ['bossEnter', 'leak', 'powerUsed', 'egg', 'victory', 'stageEvent', 'stageEventWarn'];
      g.game.onEvents((events) => {
        for (const e of events) if (keep.includes(e.type)) P.store.events.push({ type: e.type, s: e.s, v: e.v, frame: P.store.frame });
      });
    });
    for (let i = 0; i < shot.frames; i++) {
      await page.evaluate((n) => void (window.__promo.store.frame = n), i);
      if (shot.frame) await run(shot.frame, i, shot.frames);
      await step(dt);
      if (i % every === 0)
        await page.screenshot({ path: join(dir, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 });
    }
    writeFileSync(join(dir, 'events.json'), JSON.stringify(await page.evaluate(() => window.__promo.store.events)));
    if (errors.length) {
      failed = true;
      console.error(`${shot.id}: console errors\n  ${[...new Set(errors)].slice(0, 5).join('\n  ')}`);
    }
    console.log(`${shot.id}: ${shot.frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
process.exit(failed ? 1 : 0);
