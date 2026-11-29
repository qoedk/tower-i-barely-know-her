// A real busy battle as a list of simulation events, for the mix measurements (tools/audio/mix.ts) and the
// browser test that keeps the mix calm. The competent bot plays the stage headless up to the wanted wave; from
// there every event is kept with its time. Deterministic: the same arguments always give the same battle.
import { stageWorld } from '../../src/data/practice';
import type { DifficultyId, TowerId, PlayId as WorldId } from '../../src/data/types';
import { Sim } from '../../src/sim/sim';
import type { SimEvent } from '../../src/sim/types';
import { competentBot } from '../sim/bots';
import { BOT_PERIOD, makeConfig } from '../sim/runner';

export interface Battle {
  world: WorldId; wave: number;
  /** [simulation seconds from the start of the busiest stretch, event]; negative times are the lead-in. */
  events: [number, SimEvent][];
  towers: Record<number, TowerId>;
  /** What stood when the window opened, for the report. */
  build: string;
}

/** Events that make the repeated battle sounds; the busiest stretch is the one with most of these. */
const COMBAT = new Set(['fire', 'hit', 'enemyDied', 'status', 'fx']);

/**
 * Play `world` on `difficulty` to `wave`, then keep `seconds` simulation seconds starting at the busiest
 * `busy`-second stretch of that wave and the next, with `lead` seconds before it to set the scene.
 */
export function captureBattle(world: WorldId, difficulty: DifficultyId, wave: number, seconds: number, opts: { seed?: number; busy?: number; lead?: number } = {}): Battle {
  const seed = opts.seed ?? 3, busy = opts.busy ?? 20, lead = opts.lead ?? 10;
  const sim = new Sim(makeConfig(world, difficulty, seed), { world: stageWorld(world), recordEvents: true });
  const bot = competentBot(seed);
  const all: [number, SimEvent][] = [];
  const towers: Record<number, TowerId> = {};
  let from = -1;
  for (let guard = 0; guard < 40 * 3600 && sim.phase !== 'victory' && sim.phase !== 'defeat'; guard++) {
    if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
    sim.step();
    if (from < 0 && sim.waveIndex === wave - 1 && sim.phase === 'wave') from = sim.tick;
    const events = sim.drainEvents();
    // `invalid` is the bot fumbling a command, which a player's battle does not contain.
    if (sim.waveIndex >= wave - 2) for (const e of events) if (e.type !== 'invalid') all.push([sim.tick, e]);
    for (const t of sim.towers) towers[t.id] = t.def;
    if (from >= 0 && sim.tick > from + (seconds + busy + 90) * 60) break;
  }
  if (from < 0) throw new Error(`the bot never reached wave ${wave} of ${world}`);
  // The busiest stretch: slide a window across the wave in whole seconds and count combat events.
  let best = from, bestCount = -1;
  for (let start = from; start <= from + 90 * 60; start += 60) {
    const count = all.filter(([t, e]) => t >= start && t < start + busy * 60 && COMBAT.has(e.type)).length;
    if (count > bestCount) { bestCount = count; best = start; }
  }
  const events = all.filter(([t]) => t >= best - lead * 60 && t < best + seconds * 60).map(([t, e]): [number, SimEvent] => [(t - best) / 60, e]);
  const count = new Map<string, number>();
  for (const t of sim.towers) count.set(t.def, (count.get(t.def) ?? 0) + 1);
  return { world, wave, events, towers, build: [...count].map(([d, n]) => `${n} ${d}`).join(', ') };
}
