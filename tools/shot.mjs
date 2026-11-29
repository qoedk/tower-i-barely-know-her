// Take a screenshot of a stage without a human: starts its own Vite server on a free port.
//
//   node tools/shot.mjs --world greece --out /tmp/greece.png        (any campaign world, or the bonus stage: --world paradox;
//                                                                    a .jpg name saves a JPEG)
//   node tools/shot.mjs --world egypt --difficulty superEasy --seed 3 --size 1280x720 \
//     --script "g.place('archer',5,11); g.play(); g.advance(1500)" --out shots/egypt-battle.png
//
//   node tools/shot.mjs --world greece --focus 7,3,2.5 --hud 0 --enemies 43,44.5,51,52 --out /tmp/bridge.png
//
// --script runs in the page with `g` bound to window.__game (see src/app/debug.ts) after the stage starts.
// --enemies <d,d,...> stands a Soldier at each distance along the first route (map previews: put
//   them on, under and just behind a bridge to see what the camera hides). --focus <x,z,zoom> zooms onto a
//   tile and --hud 0 hides the interface; both are applied after --script. --settle 600 catches the island
//   mid-assembly.
// --view <yaw,pitch> holds the camera at an angle in degrees (45,35.26 is the classic diagonal) instead of the one
//   the stage chooses for the window's shape; use it to compare views of one island.
// --wait <ms> lets animation settle before the capture (default 600). --url <path> opens a path instead of a stage.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const [w, h] = arg('size', '1280x720').split('x').map(Number);
const out = resolve(arg('out', 'shot.png'));
const server = await createServer({
  server: { port: 0, strictPort: false },
  logLevel: 'error',
  clearScreen: false,
});
await server.listen();
const base = server.resolvedUrls.local[0];
// macOS needs the Metal flags for WebGL; elsewhere software GL is the safe default.
const mac = process.platform === 'darwin';
const browser = await chromium.launch({
  executablePath: process.env.E2E_CHROMIUM_PATH || undefined,
  args: mac
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({
  viewport: { width: w, height: h },
  deviceScaleFactor: Number(arg('dpr', '1')),
  hasTouch: arg('touch', '') === '1',
});
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(String(e)));
try {
  await page.goto(`${base}${arg('url', '')}${arg('url', '').includes('?') ? '&' : '?'}debug=1`);
  await page.waitForFunction(() => '__game' in window, null, { timeout: 30000 });
  if (!arg('url', '') || arg('world', '')) {
    await page.evaluate(
      ([world, difficulty, seed]) => window.__game.start(world, difficulty, seed),
      [arg('world', 'greece'), arg('difficulty', 'superEasy'), Number(arg('seed', '1'))],
    );
    // Let the island finish assembling (about 1.6 s) before any script or capture; --settle 0 catches it mid-build.
    await page.waitForTimeout(Number(arg('settle', '2200')));
  }
  const script = arg('script', '');
  if (script)
    await page.evaluate(
      (src) => new Function('g', `return (async () => { ${src} })()`)(window.__game),
      script,
    );
  const enemies = arg('enemies', '');
  if (enemies)
    await page.evaluate((dists) => {
      const g = window.__game,
        sim = g.game.session.sim;
      sim.phase = 'wave';
      for (const d of dists) sim.spawnEnemy('soldier', 0, d).baseSpeed = 0;
      g.advance(2);
    }, enemies.split(',').map(Number));
  if (arg('hud', '1') === '0') await page.evaluate(() => window.__game.hud(false));
  const held = arg('view', '');
  if (held) await page.evaluate(([yaw, pitch]) => window.__game.game.session?.view.lockView(yaw, pitch), held.split(',').map(Number));
  const focus = arg('focus', '');
  if (focus) await page.evaluate(([x, z, zoom]) => window.__game.focus(x, z, zoom ?? 2.5), focus.split(',').map(Number));
  await page.waitForTimeout(Number(arg('wait', '600')));
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out });
  console.log(`saved ${out}${errors.length ? `\nconsole errors:\n  ${errors.join('\n  ')}` : ''}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(errors.length ? 1 : 0);
