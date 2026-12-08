import { SNOW } from '../../data/worlds/oslo';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

const PERIOD = sec(SNOW.calm + SNOW.warn + SNOW.snow);
const WARN = sec(SNOW.warn);
const END = sec(SNOW.warn + SNOW.snow);

/** The snow only belongs to the stage that names it: a boss that visits another island brings no weather with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'snowfall';
}

/**
 * Where the scripted shower stands in the wave being fought: negative while the sky is clear, then the ticks since
 * the first flakes (so `WARN` and above is snowing). The same wave number and start tick always give the same weather.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < SNOW.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(SNOW.calm);
}

/** Ticks since a shower called out of turn began, or -1 when none is falling. `snowFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.snowFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while it snows: everybody on foot trudges and the towers see less far. */
export function snowing(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/** How thick the snow is, for the view: 0 clear, rising to 0.5 over the warning, 1 while it snows, and thinning over its last two seconds. */
export function snowLevel(sim: Sim): number {
  const thin = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / thin));
  return level;
}

/** Who trudges: those on foot and without a title. A gull flies above it, and nothing with a title notices weather. */
export function trudges(e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss;
}

/** Whose sight the snow shortens: every tower but the Frost tower, whose weather it is. */
export function snowBlind(t: Tower): boolean {
  return t.def !== 'frost';
}

function warn(sim: Sim): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', 'snowfall', 0, SNOW.warn, at.x, at.z);
}

/**
 * Snowfall. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same weather; only a shower called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 *
 * While it snows a walker's pace is its own times `trudge`, held from tick to tick; slows still bite on top of it.
 * Every tower but the Frost sees `sight` of its range, unless something else already shortens it further.
 */
export const snowfall: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the first flakes fall.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'snowfall', 0, SNOW.snow);
    if (s >= WARN || c >= WARN) {
      sim.g.snowOn = 1;
      for (const e of sim.enemies) {
        if (!trudges(e)) continue;
        // Held from tick to tick, so it ends with the snow. Slows are kept apart from pace and still bite on top of it.
        e.speedMul = SNOW.trudge;
        e.speedUntil = sim.tick + 2;
      }
      for (const t of sim.towers) {
        if (!snowBlind(t)) continue;
        if (t.rangeMulUntil > sim.tick + 2 && t.rangeMul < SNOW.sight) continue;
        t.rangeMul = SNOW.sight;
        t.rangeMulUntil = Math.max(t.rangeMulUntil, sim.tick + 2);
      }
      return;
    }
    if (!sim.g.snowOn) return;
    sim.g.snowOn = 0;
    const at = sim.map.monument;
    sim.emit('fx', 'snowStops', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (snowing(sim)) {
      // Called while it is already snowing: it snows a whole shower more, counted from now.
      sim.g.snowFrom = sim.tick + 1 - WARN;
      return;
    }
    // A shower already gathering is not called twice.
    if (snowLevel(sim) > 0) return;
    sim.g.snowFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Oslo's stage events, keyed by WorldDef.stageEvent. */
export const osloEvents: Record<string, StageEventImpl> = { snowfall };
