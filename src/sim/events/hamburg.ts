import { DRIZZLE } from '../../data/worlds/hamburg';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

const PERIOD = sec(DRIZZLE.calm + DRIZZLE.warn + DRIZZLE.rain);
const WARN = sec(DRIZZLE.warn);
const END = sec(DRIZZLE.warn + DRIZZLE.rain);

/** The drizzle only belongs to the stage that names it: a boss that visits another island brings no weather with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'drizzle';
}

/**
 * Where the scripted shower stands in the wave being fought: negative while the sky holds, then the ticks since the
 * cloud came over (so `WARN` and above is raining). The same wave number and start tick always give the same weather.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < DRIZZLE.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(DRIZZLE.calm);
}

/** Ticks since a shower called out of turn began, or -1 when none is falling. `rainFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.rainFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while it drizzles: everybody out in it is soaked and the Sun Prisms dim. */
export function raining(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/** How wet it is, for the view: 0 dry, rising to 0.5 as the cloud comes over, 1 while it rains, and easing off over its last two seconds. */
export function rainLevel(sim: Sim): number {
  const ease = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / ease));
  return level;
}

/** Who gets wet: everybody out in it, walking or flying. Nothing with a title notices weather. */
export function soaks(e: Enemy): boolean {
  return !e.dead && !e.boss;
}

/** Which towers the cloud dims: the Sun Prism, with no sun to gather. */
export function dims(t: Tower): boolean {
  return t.def === 'sun';
}

function warn(sim: Sim): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', 'drizzle', 0, DRIZZLE.warn, at.x, at.z);
}

/**
 * Hamburg's drizzle. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same weather; only a shower called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 *
 * While it rains everybody without a title is soaked, held from tick to tick, so a Storm tower's lightning finds them
 * half as hard again; and every Sun Prism works at `dim` of its pace, unless something else already slows it more.
 */
export const drizzle: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the cloud comes over.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'drizzle', 0, DRIZZLE.rain);
    if (s >= WARN || c >= WARN) {
      sim.g.rainOn = 1;
      for (const e of sim.enemies) if (soaks(e)) e.soakedUntil = Math.max(e.soakedUntil, sim.tick + 2);
      for (const t of sim.towers) {
        if (!dims(t)) continue;
        if (t.rateMulUntil > sim.tick + 2 && t.rateMul < DRIZZLE.dim) continue;
        t.rateMul = DRIZZLE.dim;
        t.rateMulUntil = Math.max(t.rateMulUntil, sim.tick + 2);
      }
      return;
    }
    if (!sim.g.rainOn) return;
    sim.g.rainOn = 0;
    const at = sim.map.monument;
    sim.emit('fx', 'drizzleStops', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (raining(sim)) {
      // Called while it is already raining: it rains a whole shower more, counted from now.
      sim.g.rainFrom = sim.tick + 1 - WARN;
      return;
    }
    // A shower already coming over is not called twice.
    if (rainLevel(sim) > 0) return;
    sim.g.rainFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Hamburg's stage events, keyed by WorldDef.stageEvent. */
export const hamburgEvents: Record<string, StageEventImpl> = { drizzle };
