// npm run perf: the stress scene of §22.7 against the budgets of §4.3, as a pass/fail table.
//
//   npm run build && npm run perf                       measure the production build (the dev server if dist/ is missing)
//   npm run perf -- --world egypt --seconds 30
//   npm run perf -- --gate draws,size                   exit 1 if these groups fail (frame, draws, heap, size, all, none)
//   npm run perf -- --frame-ms 50 --gate frame          a looser frame budget for a slow machine
//   npm run perf -- --headed                            a real window with the real GPU, as §22.7 asks for the record
//
// Headless Chromium draws with software GL here, which is many times slower than any real GPU: the frame numbers
// are for comparing one build with another on the same machine, so nothing is gated unless --gate says so.
// Draw calls, heap growth and bundle size do not depend on the GPU and are safe to gate anywhere.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { WorldId } from '../../src/data/types';
import { WORLD_LIST } from '../../src/data/worlds';
import { launch, openGame, serve, startWithBuild, watchErrors, type DebugApi } from '../lib/browser';
import { planHeavy } from '../sim/plan';
import { BUDGETS, GATES, judge, percentile, renderTable, type Gate } from './budgets';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};

/** Sizes from dist/: the scripts index.html loads up front (gzipped), and everything except audio. */
function bundleSizes(dist = 'dist'): { initialJsGzip: number; firstLoad: number } | null {
  if (!existsSync(join(dist, 'index.html'))) return null;
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]!.replace(/^(\.\/|\/)/, '').replace(/^.*?(assets\/)/, '$1'));
  let initialJsGzip = 0;
  for (const s of new Set(scripts)) if (existsSync(join(dist, s))) initialJsGzip += gzipSync(readFileSync(join(dist, s))).length;
  let firstLoad = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { if (name !== 'audio') walk(p); continue; }
      // Source maps are never fetched by a player, and a font is served in one format, not two.
      if (!name.endsWith('.map') && !name.endsWith('.woff')) firstLoad += statSync(p).size;
    }
  };
  walk(dist);
  return { initialJsGzip, firstLoad };
}

async function main(): Promise<void> {
  const worldId = arg('world', WORLD_LIST[0]!.id) as WorldId;
  if (!WORLD_LIST.some((w) => w.id === worldId)) throw new Error(`--world: ${worldId} is not registered.`);
  const seconds = Number(arg('seconds', '12'));
  const gateArg = arg('gate', 'none');
  const gated: Gate[] = gateArg === 'all' ? [...GATES] : gateArg === 'none' ? [] : (gateArg.split(',') as Gate[]);
  const badGate = gated.filter((g) => !GATES.includes(g));
  if (badGate.length) throw new Error(`--gate: unknown ${badGate.join(', ')}. Choose from ${GATES.join(', ')}, all, none.`);
  const [w, h] = arg('size', '1920x1080').split('x').map(Number) as [number, number];

  const plan = planHeavy(worldId, BUDGETS.towers);
  const server = await serve(true);
  const browser = await launch(['--enable-precise-memory-info', '--js-flags=--expose-gc', ...(process.argv.includes('--headed') ? ['--headless=false'] : [])]);
  let result: { frames: number[]; draws: number; heapStart: number | null; heapEnd: number | null; enemies: number; towers: number };
  let errors: string[];
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    errors = watchErrors(page);
    await openGame(page, server.url);
    const towers = await startWithBuild(page, worldId, 1, plan);
    result = await page.evaluate(async ([want, ms]) => {
      const g = (window as unknown as { __game: DebugApi }).__game;
      const kinds = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'];
      const heap = (): number | null => {
        (window as unknown as { gc?: () => void }).gc?.();
        return (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;
      };
      // Forty maxed towers would empty the field at once, so the crowd is kept topped up while it is measured.
      g.dev('invulnerable');
      let n = 0;
      const topUp = (): void => {
        for (let have = g.state().enemies.length; have < want; have++) g.dev('spawn', 0, kinds[n++ % kinds.length]);
      };
      // Spread the crowd along the path before measuring.
      for (let i = 0; i < 40; i++) { topUp(); g.advance(45); }
      topUp();
      g.setSpeed(1);
      const heapStart = heap();
      const frames: number[] = [];
      let draws = 0, peak = 0;
      await new Promise<void>((done) => {
        const t0 = performance.now();
        let last = t0;
        const frame = (now: number): void => {
          frames.push(now - last);
          last = now;
          draws = Math.max(draws, g.drawCalls());
          // Reading the state costs a little, so the crowd is only checked a few times a second.
          if (frames.length % 20 === 0) {
            topUp();
            peak = Math.max(peak, g.state().enemies.length);
          }
          if (now - t0 < ms) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      });
      return { frames: frames.slice(1), draws, heapStart, heapEnd: heap(), enemies: peak, towers: g.state().towers.length };
    }, [BUDGETS.enemies, seconds * 1000] as const);
    if (towers < BUDGETS.towers) console.log(`note: only ${towers} of ${BUDGETS.towers} towers fit on ${worldId}.`);
  } finally {
    await browser.close();
    await server.close();
  }

  const sizes = bundleSizes();
  const frames = result.frames;
  const rows = judge({
    frameMsMean: frames.reduce((a, b) => a + b, 0) / Math.max(1, frames.length), frameMsP95: percentile(frames, 0.95), drawCallsMax: result.draws,
    heapStart: result.heapStart, heapEnd: result.heapEnd, initialJsGzip: sizes?.initialJsGzip ?? null, firstLoad: sizes?.firstLoad ?? null,
  }, Number(arg('frame-ms', String(BUDGETS.frameMs))));
  const table = renderTable(rows, gated);
  console.log(`Stress scene on ${worldId}: ${result.towers} towers, ${result.enemies} enemies, ${w}x${h}, ${seconds}s, ${frames.length} frames, ${server.built ? 'production build' : 'dev server'}.`);
  console.log(table.text);
  if (!sizes) console.log('Bundle sizes skipped: run `npm run build` first.');
  if (errors.length) console.log(`console errors:\n  ${[...new Set(errors.map((e) => e.split('\n')[0]))].join('\n  ')}`);
  console.log(table.failed ? 'PERF: FAIL' : `PERF: PASS${gated.length ? '' : ' (nothing gated; see --gate)'}`);
  process.exit(table.failed ? 1 : 0);
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
