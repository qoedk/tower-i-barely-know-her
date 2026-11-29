// npm run perf: the stress scene of §22.7 against the budgets of §4.3, as a pass/fail table.
//
//   npm run build && npm run perf                       measure the production build (the dev server if dist/ is missing)
//   npm run perf -- --world egypt --seconds 30         any campaign world, or a bonus stage (--world paradox)
//   npm run perf -- --gate draws,size                   exit 1 if these groups fail (frame, draws, heap, size, all, none)
//   npm run perf -- --frame-ms 50 --gate frame          a looser frame budget for a slow machine
//   npm run perf -- --cycles 10                         open and close ten stages and look for leaks
//   npm run perf -- --size 412x915 --dpr 2.625 --touch --throttle 4 --quality medium     a phone: its screen, a slower processor, one quality tier
//   npm run perf -- --headed                            a real window with the real GPU, as §22.7 asks for the record
//
// Headless Chromium draws with software GL here, which is many times slower than any real GPU: the frame numbers
// are for comparing one build with another on the same machine, so nothing is gated unless --gate says so.
// Draw calls, heap growth and bundle size do not depend on the GPU and are safe to gate anywhere.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { BONUS_IDS, type PlayId as WorldId } from '../../src/data/types';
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

/**
 * Open and close stages over and over and watch what is left behind: the JavaScript heap after a forced
 * collection, and the geometries and textures the renderer holds once the stage has gone and the title is back.
 * Each cycle is title diorama → stage (assembled, a wave under way) → quit with the collapse → title again,
 * walking through the worlds in order so every map's bridges and props are built and torn down.
 */
async function cycles(count: number): Promise<void> {
  const server = await serve(true);
  const browser = await launch(['--enable-precise-memory-info', '--js-flags=--expose-gc']);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = watchErrors(page);
    await openGame(page, server.url);
    const worlds = WORLD_LIST.map((w) => w.id);
    const rows: { world: string; heap: number | null; geometries: number; textures: number; canvases: number }[] = [];
    for (let i = -1; i < count; i++) {
      const world = worlds[Math.max(0, i) % worlds.length]!;
      const row = await page.evaluate(async (w) => {
        interface View { renderer: { info: { memory: { geometries: number; textures: number } } }; assemble(): Promise<void> }
        const g = (window as unknown as { __game: DebugApi & { goto(s: string): void; game: { session: { view: View } | null } } }).__game;
        const wait = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
        g.start(w, 'superEasy', 1);
        const view = g.game.session!.view;
        await view.assemble();
        g.dev('coins', 100_000);
        g.play();
        for (let n = 0; n < 6; n++) { g.dev('spawn', 0, 'soldier'); g.advance(60); }
        await wait(300);
        g.goto('title');
        // The collapse plays, then the title brings its diorama up.
        for (let n = 0; n < 60 && g.game.session; n++) await wait(100);
        await wait(3200);
        (window as unknown as { gc?: () => void }).gc?.();
        await wait(100);
        (window as unknown as { gc?: () => void }).gc?.();
        const left = view.renderer.info.memory;
        return {
          world: w, heap: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
          geometries: left.geometries, textures: left.textures, canvases: document.querySelectorAll('canvas, .sky').length,
        };
      }, world);
      // The first pass warms caches (fonts, shader programs, shared materials) and is not counted.
      if (i >= 0) rows.push(row);
    }
    const mbs = (n: number | null): string => (n === null ? 'n/a' : `${(n / 1048576).toFixed(2)} MB`);
    console.log(`Stage open and close, ${count} cycles, ${server.built ? 'production build' : 'dev server'}.`);
    console.log('Cycle  World     Heap after gc  Geometries held  Textures held  Canvas and sky nodes');
    rows.forEach((r, i) => console.log(`${String(i + 1).padEnd(5)}  ${r.world.padEnd(8)}  ${mbs(r.heap).padEnd(13)}  ${String(r.geometries).padEnd(15)}  ${String(r.textures).padEnd(13)}  ${r.canvases}`));
    const first = rows[0]!, last = rows[rows.length - 1]!;
    // Each world builds its models and textures once and keeps them, so the first visit to every world grows
    // the heap honestly. A leak is growth between later visits: compare whole rounds of the worlds once there
    // are three of them (the second against the last), otherwise the first and last visit to the same world.
    const per = worlds.length, rounds = Math.floor(rows.length / per);
    const mean = (from: number): number => rows.slice(from, from + per).reduce((a, r) => a + (r.heap ?? 0), 0) / per;
    const same = rows.find((r) => r.world === last.world)!;
    const [from, to, what] = rounds >= 3 ? [mean(per), mean((rounds - 1) * per), `round 2 to round ${rounds}`] : [same.heap ?? 0, last.heap ?? 0, `the first to the last visit to ${last.world}`];
    const growth = from > 0 ? to / from - 1 : 0;
    // The renderer is shared by every stage and by the title's diorama, which is on screen when these are
    // read, so the counts are never zero: what matters is that they do not climb from one visit to the next.
    const leftover = last.geometries > first.geometries + 2 || last.textures > first.textures + 2 || last.canvases > first.canvases;
    console.log(`Heap growth from ${what}: ${(growth * 100).toFixed(1)}% (budget ${BUDGETS.heapGrowth * 100}%).`);
    if (errors.length) console.log(`console errors:\n  ${[...new Set(errors.map((e) => e.split('\n')[0]))].join('\n  ')}`);
    const fail = growth > BUDGETS.heapGrowth || leftover || errors.length > 0;
    console.log(fail ? 'PERF CYCLES: FAIL' : 'PERF CYCLES: PASS');
    process.exitCode = fail ? 1 : 0;
  } finally {
    await browser.close();
    await server.close();
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--cycles')) return cycles(Number(arg('cycles', '10')) || 10);
  const worldId = arg('world', WORLD_LIST[0]!.id) as WorldId;
  if (!WORLD_LIST.some((w) => w.id === worldId) && !(BONUS_IDS as readonly string[]).includes(worldId)) throw new Error(`--world: ${worldId} is not registered.`);
  const seconds = Number(arg('seconds', '12'));
  const gateArg = arg('gate', 'none');
  const gated: Gate[] = gateArg === 'all' ? [...GATES] : gateArg === 'none' ? [] : (gateArg.split(',') as Gate[]);
  const badGate = gated.filter((g) => !GATES.includes(g));
  if (badGate.length) throw new Error(`--gate: unknown ${badGate.join(', ')}. Choose from ${GATES.join(', ')}, all, none.`);
  const [w, h] = arg('size', '1920x1080').split('x').map(Number) as [number, number];

  const plan = planHeavy(worldId, BUDGETS.towers);
  const server = await serve(true);
  const browser = await launch(['--enable-precise-memory-info', '--js-flags=--expose-gc', ...(process.argv.includes('--headed') ? ['--headless=false'] : [])]);
  let result: { frames: number[]; draws: number; heapStart: number | null; heapEnd: number | null; enemies: number; towers: number; res: { dpr: number; scale: number } };
  let errors: string[];
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(arg('dpr', '1')), hasTouch: process.argv.includes('--touch') });
    errors = watchErrors(page);
    await openGame(page, server.url);
    // A phone's processor: Chromium slows the page's main thread by this factor (drawing in software GL is on
    // another thread and is not slowed, so this weighs the game's own script the way a slow phone would).
    const throttle = Number(arg('throttle', '1'));
    if (throttle > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
    const quality = arg('quality', '');
    if (quality) await page.evaluate((q) => (window as unknown as { __game: { settings(p: { quality: string }): void } }).__game.settings({ quality: q }), quality);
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
      const res = (g as unknown as { game: { session: { view: { resolution: { dpr: number; scale: number } } } } }).game.session.view.resolution;
      return { frames: frames.slice(1), draws, heapStart, heapEnd: heap(), enemies: peak, towers: g.state().towers.length, res };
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
  console.log(`Drawn at ${result.res.dpr.toFixed(2)} device pixels per CSS pixel (${Math.round(w * h * result.res.dpr ** 2 / 10000) / 100} million pixels)${result.res.scale < 1 ? `, ${Math.round(result.res.scale * 100)}% of the tier's resolution after adapting` : ''}.`);
  console.log(table.text);
  if (!sizes) console.log('Bundle sizes skipped: run `npm run build` first.');
  if (errors.length) console.log(`console errors:\n  ${[...new Set(errors.map((e) => e.split('\n')[0]))].join('\n  ')}`);
  console.log(table.failed ? 'PERF: FAIL' : `PERF: PASS${gated.length ? '' : ' (nothing gated; see --gate)'}`);
  process.exit(table.failed ? 1 : 0);
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
