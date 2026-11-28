// Take a screenshot of a stage without a human: starts its own Vite server on a free port.
//
//   node tools/shot.mjs --world greece --out /tmp/greece.png
//   node tools/shot.mjs --world egypt --difficulty superEasy --seed 3 --size 1280x720 \
//     --script "g.place('archer',5,11); g.play(); g.advance(1500)" --out shots/egypt-battle.png
//
// --script runs in the page with `g` bound to window.__game (see src/app/debug.ts) after the stage starts.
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
  await page.waitForTimeout(Number(arg('wait', '600')));
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out });
  console.log(`saved ${out}${errors.length ? `\nconsole errors:\n  ${errors.join('\n  ')}` : ''}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(errors.length ? 1 : 0);
