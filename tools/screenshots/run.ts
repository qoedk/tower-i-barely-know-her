// npm run screenshots: every registered world at set moments and sizes, into docs/screenshots/ (§22.5).
//
//   npm run screenshots                                       every world: prepare, battle, boss at desktop and phone size
//   npm run screenshots -- --world greece --moments battle    restrict worlds and moments (comma lists)
//   npm run screenshots -- --sizes desktop,tablet,phone       1280x720, 1024x768, 844x390; or any WxH
//   npm run screenshots -- --out /tmp/shots --seed 3
//
// Starts its own server on a free port. Set E2E_CHROMIUM_PATH to use a machine's own Chromium.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { WorldId } from '../../src/data/types';
import { WORLD_LIST } from '../../src/data/worlds';
import { launch, openGame, serve, startWithBuild, watchErrors, type DebugApi } from '../lib/browser';
import { planBuild } from '../sim/plan';

const SIZES: Record<string, { w: number; h: number; touch: boolean }> = {
  desktop: { w: 1280, h: 720, touch: false },
  tablet: { w: 1024, h: 768, touch: true },
  phone: { w: 844, h: 390, touch: true },
};
const MOMENTS = ['prepare', 'battle', 'boss'] as const;
type Moment = (typeof MOMENTS)[number];

/** Wave shown for the battle shot: late enough for a mixed crowd, early enough that the build is still modest. */
const BATTLE_WAVE = 7;
const BOSS_WAVE = 10;
const BOSS_CARD_MS = 3200;

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const csv = (name: string, fallback: string): string[] => arg(name, fallback).split(',').map((s) => s.trim()).filter(Boolean);

function sizeOf(name: string): { name: string; w: number; h: number; touch: boolean } {
  const known = SIZES[name];
  if (known) return { name, ...known };
  const m = /^(\d+)x(\d+)$/.exec(name);
  if (!m) throw new Error(`--sizes: unknown size ${name}. Use ${Object.keys(SIZES).join(', ')} or WxH.`);
  return { name, w: Number(m[1]), h: Number(m[2]), touch: false };
}

async function main(): Promise<void> {
  const registered = WORLD_LIST.map((w) => w.id);
  const worlds = arg('world', 'all') === 'all' ? registered : (csv('world', '') as WorldId[]);
  const unknown = worlds.filter((w) => !registered.includes(w));
  if (unknown.length) throw new Error(`--world: not registered: ${unknown.join(', ')}. Registered: ${registered.join(', ')}.`);
  const moments = arg('moments', 'all') === 'all' ? [...MOMENTS] : (csv('moments', '') as Moment[]);
  const sizes = csv('sizes', 'desktop,phone').map(sizeOf);
  const seed = Number(arg('seed', '1'));
  const settle = Number(arg('wait', '700'));
  const out = resolve(arg('out', 'docs/screenshots'));
  mkdirSync(out, { recursive: true });

  // The headless bot decides where towers go, so the pictures show a believable defence in any world.
  const builds = new Map(worlds.map((w) => [w, { battle: planBuild(w, BATTLE_WAVE, seed), boss: planBuild(w, BOSS_WAVE, seed) }]));
  const server = await serve();
  const browser = await launch();
  const problems: string[] = [];
  let saved = 0;
  try {
    for (const size of sizes) {
      const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: Number(arg('dpr', '1')), hasTouch: size.touch });
      const page = await context.newPage();
      const errors = watchErrors(page);
      await openGame(page, server.url);
      for (const worldId of worlds) {
        for (const moment of moments) {
          if (moment === 'prepare') {
            await page.evaluate(([w, s]) => (window as unknown as { __game: DebugApi }).__game.start(w, 'superEasy', s), [worldId, seed] as const);
          } else {
            await startWithBuild(page, worldId, seed, builds.get(worldId)![moment]);
            // Step by hand until the moment is on screen: a good crowd, or the boss a little way down the path.
            const reached = await page.evaluate(([wave, boss]) => {
              const g = (window as unknown as { __game: DebugApi }).__game;
              g.dev('jumpWave', wave);
              g.play();
              let peak = 0;
              for (let i = 0; i < 200; i++) {
                g.advance(30);
                const s = g.state();
                if (s.phase !== 'wave' && s.phase !== 'countdown') return false;
                if (boss) {
                  if (s.enemies.some((e) => e.kind === 'boss' && e.dist > 3)) return true;
                } else {
                  // Stop once the crowd has stopped growing, so the shot is the busiest part of the wave.
                  if (s.enemies.length >= 8 && s.enemies.length < peak) return true;
                  peak = Math.max(peak, s.enemies.length);
                }
              }
              return false;
            }, [moment === 'boss' ? BOSS_WAVE : BATTLE_WAVE, moment === 'boss'] as const);
            if (!reached) problems.push(`${worldId}/${moment}/${size.name}: the moment was not reached; captured what was there`);
          }
          // The boss's name card covers the field for three seconds of real time; let it clear before the capture.
          await page.waitForTimeout(moment === 'boss' ? settle + BOSS_CARD_MS : settle);
          const file = resolve(out, `${worldId}-${moment}-${size.name}.png`);
          await page.screenshot({ path: file });
          saved++;
          console.log(`saved ${file}`);
        }
      }
      // The same warning can repeat every frame; one line each is enough.
      const counts = new Map<string, number>();
      for (const e of errors) { const line = e.split('\n')[0]!.trim(); counts.set(line, (counts.get(line) ?? 0) + 1); }
      for (const [line, n] of counts) problems.push(`${size.name}: console error (${n}×): ${line}`);
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`${saved} screenshot(s) in ${out}.`);
  if (problems.length) {
    console.error(`problems:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
