import { TIDE } from '../../data/worlds/saintmichel';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Tower } from '../types';

const PERIOD = sec(TIDE.low + TIDE.rise + TIDE.high);
const RISE = sec(TIDE.rise);
const END = sec(TIDE.rise + TIDE.high);

/**
 * Where the scripted tide stands in the wave being fought: negative while the sea is out, then the ticks since the
 * warning (so `RISE` and above is high water). The same wave number and start tick always give the same sea.
 */
function scripted(sim: Sim): number {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < TIDE.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(TIDE.low);
}

/** Ticks since a tide called out of turn began to rise, or -1 when none is running. `tideFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.tideFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the sands are under water. */
export function tideIsHigh(sim: Sim): boolean {
  return scripted(sim) >= RISE || called(sim) >= RISE;
}

/**
 * How far in the sea is, for the view: 0 out, rising to 1 over the warning, 1 while it stands, and falling away
 * again over the last second and a half of high water.
 */
export function tideLevel(sim: Sim): number {
  const ebb = sec(1.5);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < RISE ? at / RISE : Math.min(1, (END - at) / ebb));
  return level;
}

/** Ticks of high water still to come, from whichever tide lasts longer. */
function highLeft(sim: Sim): number {
  const s = scripted(sim), c = called(sim);
  return Math.max(s >= RISE ? END - s : 0, c >= RISE ? END - c : 0);
}

function onTide(sim: Sim, x: number, z: number): boolean {
  return sim.map.tile(Math.round(x), Math.round(z))?.tide === true;
}

/** A tower floods if any tile under it does. Water forms stand on open water, which is never tide ground. */
export function standsOnSand(sim: Sim, t: Tower): boolean {
  const fp = sim.towerDef(t).footprint;
  for (let dz = 0; dz < fp; dz++) for (let dx = 0; dx < fp; dx++) if (onTide(sim, t.x + dx, t.z + dz)) return true;
  return false;
}

function warn(sim: Sim): void {
  sim.emit('stageEventWarn', 'tide', 0, TIDE.rise);
  sim.emit('fx', 'tideRise', 0, TIDE.rise);
}

/**
 * The Tide. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same sea; only a tide called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 */
export const theTide: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the sea starts in.
    if (s === 0) warn(sim);
    if (s === RISE || c === RISE) sim.emit('stageEvent', 'tide', 0, TIDE.high);
    const left = highLeft(sim);
    if (left <= 0) return;
    // Towers on the sands stop until the ebb; one built into the flood stops as soon as it stands.
    for (const t of sim.towers) {
      if (t.disabledUntil >= sim.tick + left || !standsOnSand(sim, t)) continue;
      sim.disableTower(t, left / 60, 'tide');
    }
    // Whoever walks the flooded road wades. Flyers are above it, and the Warden is at home in it.
    for (const e of sim.enemies) {
      if (e.dead || e.flying || e.kind === 'boss' || !onTide(sim, e.x, e.z)) continue;
      sim.holdSlow(e, 'wade', TIDE.wade);
    }
  },
  trigger(sim) {
    // On a stage with no tide ground there is nothing to flood.
    if (!sim.map.tiles.some((t) => t.tide)) return;
    if (tideIsHigh(sim)) {
      // Called while the sea is already in: it stays for a whole high water more, counted from now.
      sim.g.tideFrom = sim.tick + 1 - RISE;
      return;
    }
    // A tide already on its way is not called twice.
    if (tideLevel(sim) > 0) return;
    sim.g.tideFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Mont-Saint-Michel's stage events, keyed by WorldDef.stageEvent. */
export const saintmichelEvents: Record<string, StageEventImpl> = { theTide };
