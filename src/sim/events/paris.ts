import { FLOOD } from '../../data/worlds/paris';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Tower } from '../types';

const PERIOD = sec(FLOOD.low + FLOOD.rise + FLOOD.high);
const RISE = sec(FLOOD.rise);
const END = sec(FLOOD.rise + FLOOD.high);

/**
 * Where the scripted flood stands in the wave being fought: negative while the river keeps its bed, then the
 * ticks since the warning (so `RISE` and above is high water). The same wave number and start tick always give
 * the same river.
 */
function scripted(sim: Sim): number {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < FLOOD.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(FLOOD.low);
}

/** Ticks since a flood called out of turn began to rise, or -1 when none is running. `floodFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.floodFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the lower quays are under water. */
export function floodIsHigh(sim: Sim): boolean {
  return scripted(sim) >= RISE || called(sim) >= RISE;
}

/**
 * How high the river stands, for the view: 0 in its bed, rising to 1 over the warning, 1 while it stands, and
 * going down again over the last second and a half of high water.
 */
export function floodLevel(sim: Sim): number {
  const ebb = sec(1.5);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < RISE ? at / RISE : Math.min(1, (END - at) / ebb));
  return level;
}

/** Ticks of high water still to come, from whichever flood lasts longer. */
function highLeft(sim: Sim): number {
  const s = scripted(sim), c = called(sim);
  return Math.max(s >= RISE ? END - s : 0, c >= RISE ? END - c : 0);
}

function onQuay(sim: Sim, x: number, z: number): boolean {
  return sim.map.tile(Math.round(x), Math.round(z))?.tide === true;
}

/** A tower floods if any tile under it does. Water forms ride the river, which is never a quay. */
export function standsOnQuay(sim: Sim, t: Tower): boolean {
  const fp = sim.towerDef(t).footprint;
  for (let dz = 0; dz < fp; dz++) for (let dx = 0; dx < fp; dx++) if (onQuay(sim, t.x + dx, t.z + dz)) return true;
  return false;
}

function warn(sim: Sim): void {
  sim.emit('stageEventWarn', 'flood', 0, FLOOD.rise);
  sim.emit('fx', 'floodRise', 0, FLOOD.rise);
}

/**
 * The Seine in flood. Its rhythm is derived from the wave number and the wave's start tick alone, so a run
 * resumed from a wave-boundary save sees exactly the same river; only a flood called out of turn lives in
 * `sim.g`, and that is cleared with the rest of the field when the wave ends.
 *
 * While the river is up three things hold. Towers on the lower quays stop until it goes down. Whoever walks a
 * flooded quay wades. And everything afloat is carried up with the water and sees further for as long as it lasts.
 */
export const theFlood: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the river starts to rise.
    if (s === 0) warn(sim);
    if (s === RISE || c === RISE) sim.emit('stageEvent', 'flood', 0, FLOOD.high);
    const left = highLeft(sim);
    if (left <= 0) return;
    for (const t of sim.towers) {
      if (t.water) {
        // Carried high: a boost that is given again every tick, so it ends when the river goes down. Whatever
        // else has a hold on the tower's range is left alone.
        if (sim.tick >= t.rangeMulUntil || t.rangeMul === FLOOD.lift) {
          t.rangeMul = FLOOD.lift;
          t.rangeMulUntil = Math.max(t.rangeMulUntil, sim.tick + 2);
        }
        continue;
      }
      // Towers on the lower quays stop until the river goes down; one built into the flood stops as soon as it stands.
      if (t.disabledUntil >= sim.tick + left || !standsOnQuay(sim, t)) continue;
      sim.disableTower(t, left / 60, 'tide');
    }
    // Whoever walks the flooded quay wades. Flyers are above it.
    for (const e of sim.enemies) {
      if (e.dead || e.flying || !onQuay(sim, e.x, e.z)) continue;
      sim.holdSlow(e, 'wade', FLOOD.wade);
    }
  },
  trigger(sim) {
    // On a stage with no quay for the river to cover there is nothing to flood.
    if (!sim.map.tiles.some((t) => t.tide)) return;
    if (floodIsHigh(sim)) {
      // Called while the river is already up: it stays for a whole high water more, counted from now.
      sim.g.floodFrom = sim.tick + 1 - RISE;
      return;
    }
    // A flood already on its way is not called twice.
    if (floodLevel(sim) > 0) return;
    sim.g.floodFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Paris's stage events, keyed by WorldDef.stageEvent. */
export const parisEvents: Record<string, StageEventImpl> = { theFlood };
