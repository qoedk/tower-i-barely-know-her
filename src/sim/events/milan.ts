import { CROSS, FASHION } from '../../data/worlds/milan';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(FASHION.calm + FASHION.warn + FASHION.lights);
const WARN = sec(FASHION.warn);
const END = sec(FASHION.warn + FASHION.lights);

/** The show only belongs to the stage that names it: a boss that visits another island brings no runway with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'fashionWeek';
}

/**
 * Where the scripted show stands in the wave being fought: negative while the road is only a road, then the ticks
 * since the lights began to warm (so `WARN` and above is lights on). The same wave number and start tick always give
 * the same show.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < FASHION.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(FASHION.calm);
}

/** Ticks since a show called out of turn began to warm, or -1 when none is running. `showFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.showFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the runway lights are on and everybody on foot struts. */
export function runwayLit(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/** How bright the runway lights are, for the view: 0 off, rising to 1 over the warning, 1 while they are on, and down over their last second. */
export function runwayLevel(sim: Sim): number {
  const fade = sec(1);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / fade));
  return level;
}

/** Who struts: those on foot and without a title. A pigeon does not do catwalks, and nobody tells a tram or a serpent how to walk. */
export function struts(e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss;
}

function warn(sim: Sim): void {
  const at = sim.map.groundRoutes[0]!.points[CROSS.first]!;
  sim.emit('stageEventWarn', 'fashionWeek', 0, FASHION.warn, at.x, at.z);
}

/**
 * Fashion Week. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same show; only a show called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 *
 * While the lights are on a walker's pace is its own times `strut`, held from tick to tick: a slow does not bite
 * and a hurry is forgotten. Freezes, stuns and shoves are untouched, and so is every kind of harm.
 */
export const fashionWeek: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the lights begin to warm.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'fashionWeek', 0, FASHION.lights);
    if (s >= WARN || c >= WARN) {
      sim.g.showOn = 1;
      for (const e of sim.enemies) {
        if (!struts(e)) continue;
        e.speedMul = FASHION.strut;
        e.speedUntil = sim.tick + 2;
        e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, sim.tick + 2);
      }
      return;
    }
    if (!sim.g.showOn) return;
    sim.g.showOn = 0;
    const at = sim.map.groundRoutes[0]!.points[CROSS.first]!;
    sim.emit('fx', 'lightsDown', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (runwayLit(sim)) {
      // Called while the lights are already on: the show runs a whole turn more, counted from now.
      sim.g.showFrom = sim.tick + 1 - WARN;
      return;
    }
    // A show already warming up is not called twice.
    if (runwayLevel(sim) > 0) return;
    sim.g.showFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Milan's stage events, keyed by WorldDef.stageEvent. */
export const milanEvents: Record<string, StageEventImpl> = { fashionWeek };
