// The responsiveness audit (docs/history/RESPONSIVE.md): every main screen at a list of window sizes, as a screenshot and
// as measurements: where the island is, how many road and building tiles lie under a piece of interface, every
// control under 44 by 44, and anything that runs off the screen.
//
//   node tools/qa/responsive.mjs --out /tmp/audit                     all twelve sizes
//   node tools/qa/responsive.mjs --out /tmp/audit --sizes phone-p-412x915,phone-l-915x412
//
// Starts its own Vite server. Set E2E_CHROMIUM_PATH to use a machine's own Chromium. Writes <size>--<screen>.png
// and report.json, and prints one line per screen.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const out = resolve(arg('out', 'responsive-audit'));
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error', clearScreen: false });
await server.listen();
const base = server.resolvedUrls.local[0];
const ALL = {
  'phone-p-412x915': [412, 915, 1], 'phone-p-360x640': [360, 640, 1], 'phone-p-390x844': [390, 844, 1],
  'phone-l-915x412': [915, 412, 1], 'phone-l-740x360': [740, 360, 1],
  'tablet-p-768x1024': [768, 1024, 1], 'tablet-l-1024x768': [1024, 768, 1], 'tablet-l-1366x1024': [1366, 1024, 1],
  'laptop-1366x768': [1366, 768, 0], 'desktop-1280x720': [1280, 720, 0], 'desktop-1920x1080': [1920, 1080, 0], 'ultra-3440x1440': [3440, 1440, 0],
};
const pick = arg('sizes', Object.keys(ALL).join(',')).split(',');
const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = {};
const measure = (page) => page.evaluate(() => {
  const W = innerWidth, H = innerHeight, g = window.__game, sim = g.sim;
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const name = (el) => el.dataset.testid || el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 24) || el.className;
  const small = [], off = [];
  for (const el of document.querySelectorAll('#ui button, #ui [role=button], #ui [role=switch], #ui input, #ui a, #ui label.seg, #ui .seg label')) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const el of document.querySelectorAll('#ui .panel, #ui button, #ui .card')) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect();
    if (el.closest('.towerbar, .islands, .tabs, .picker, .page-body, .sheet-body, .body')) continue;
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) off.push(`${name(el)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
  }
  let island = null;
  if (sim && g.game.session) {
    const v = g.game.session.view; const pts = sim.map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'PATH').map((t) => ({ t, p: v.toScreen(t.x, v.groundY(t.x, t.z), t.z) }));
    const xs = pts.map((q) => q.p.x), ys = pts.map((q) => q.p.y);
    const a = v.toScreen(0, 0, 0), b = v.toScreen(1, 0, 0);
    const panels = [...document.querySelectorAll('#ui .panel, #ui .slot, #ui .btn')].filter(vis).map((e) => ({ r: e.getBoundingClientRect(), n: e.dataset.testid || e.className.split(' ').slice(0, 2).join('.') }));
    const covered = {};
    for (const q of pts) { for (const p of panels) if (q.p.x >= p.r.left && q.p.x <= p.r.right && q.p.y >= p.r.top && q.p.y <= p.r.bottom) { covered[p.n] = (covered[p.n] || 0) + 1; break; } }
    const top = document.querySelector('.hud-top')?.getBoundingClientRect(), bot = document.querySelector('.hud-bottom')?.getBoundingClientRect();
    island = { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round), tilePx: +Math.hypot(a.x - b.x, a.y - b.y).toFixed(1), view: v.viewAngle.name, topH: top && Math.round(top.bottom), botTop: bot && Math.round(bot.top), covered, tiles: pts.length };
  }
  return { small, off, island, scrollW: document.documentElement.scrollWidth, W, H };
});
for (const key of pick) {
  const [w, h, touch] = ALL[key];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: false, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  const r = (report[key] = {});
  const snap = async (name, wait = 500) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${key}--${name}.png` }); r[name] = await measure(page); };
  const G = (fn, ...a) => page.evaluate(([f, a]) => new Function('g', 'a', `return (${f})(g, ...a)`)(window.__game, a), [fn.toString(), a]);
  try {
    await page.goto(`${base}?debug=1`); await page.waitForFunction(() => '__game' in window && document.documentElement.dataset.booted === '1', null, { timeout: 90000 });
    await snap('1-title', 2500);
    await G((g) => { g.profile(); g.goto('map'); }); await snap('2-map', 800);
    await page.locator('[data-testid="world-greece"]').click(); await snap('3-briefing', 800);
    await G((g) => g.start('greece', 'superEasy', 1)); await snap('4-prepare', 3200);
    await G((g) => { g.dev('coins', 5000); const f = g.freeTiles(40); [3, 9, 15, 22].forEach((i, k) => g.place(k % 2 ? 'frost' : 'archer', f[i].x, f[i].z)); g.play(); g.advance(500); });
    await snap('5-wave', 600);
    const pos = await G((g) => { const t = g.state().towers[0]; return g.tileScreen(t.x, t.z); });
    if (touch) await page.touchscreen.tap(pos.x, pos.y - 6); else await page.mouse.click(pos.x, pos.y - 6);
    await snap('6-panel', 700);
    await G((g) => g.selectAll()); await snap('7-group', 600);
    await G((g) => { const id = g.state().towers[0].id; g.game.session.dropGroup?.(); for (let i = 0; i < 4; i++) g.upgrade(id); });
    await G((g) => g.game.session.select(-1)); await page.waitForTimeout(700);
    if (touch) await page.touchscreen.tap(pos.x, pos.y - 6); else await page.mouse.click(pos.x, pos.y - 6);
    await page.waitForTimeout(600);
    const up = page.locator('[data-testid="upgrade"], [data-testid="open-fork"]').first();
    if (await up.count()) { await up.click({ timeout: 3000 }).catch(() => {}); }
    await snap('8-fork', 600);
    await page.getByTestId('fork-cancel').click({ timeout: 2000 }).catch(() => {});
    await G((g) => g.game.session.select(-1));
    await G((g) => { g.dev('jumpWave', 10); }).catch(() => {});
    await G((g) => { for (let i = 0; i < 40 && g.state().wave < 10; i++) g.advance(600); if (g.state().phase !== 'wave') g.play(); g.advance(120); });
    await snap('9-boss', 900);
    await G((g) => { g.goto('map'); g.game.startTraining(); }).catch((e) => errs.push('training: ' + e));
    await snap('10-training', 3200);
  } catch (e) { errs.push(String(e).slice(0, 300)); }
  r.errors = errs;
  await ctx.close();
  console.log(key, 'done', errs.length ? errs : '');
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
for (const [size, screens] of Object.entries(report))
  for (const [name, m] of Object.entries(screens)) {
    if (name === 'errors') { if (m.length) console.log(size, 'errors', m); continue; }
    const i = m.island;
    console.log(`${size} ${name}: ${i ? `island ${i.box.join(',')} ${i.view}; covered ${JSON.stringify(i.covered)}; ` : ''}small [${m.small.join(' | ')}]; off-screen [${m.off.join(' | ')}]`);
  }
await browser.close();
await server.close();
process.exit(0);
