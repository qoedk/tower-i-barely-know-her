import { FOG } from '../../data/worlds/faroe';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Tower } from '../types';

const PERIOD = sec(FOG.clear + FOG.roll + FOG.lie);
const ROLL = sec(FOG.roll);
const END = sec(FOG.roll + FOG.lie);

/** The fog only belongs to a stage that names it: a boss that visits another island brings none with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'seaFog';
}

/**
 * Where the scripted fog stands in the wave being fought: negative while the air is clear, then the ticks since
 * the warning (so `ROLL` and above is fog). The same wave number and start tick always give the same weather.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < FOG.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(FOG.clear);
}

/** Ticks since a fog called out of turn began to roll in, or -1 when none is running. `fogFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.fogFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the fog lies on the low ground. */
export function fogLies(sim: Sim): boolean {
  return scripted(sim) >= ROLL || called(sim) >= ROLL;
}

/**
 * How far in the fog is, for the view: 0 clear, rising to 1 over the warning, 1 while it lies, and thinning away
 * again over the last two seconds.
 */
export function fogLevel(sim: Sim): number {
  const lift = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < ROLL ? at / ROLL : Math.min(1, (END - at) / lift));
  return level;
}

/** Whether a point of ground lies under the fog's ceiling: the shore, the cove and the sea, never the clifftops or the lake. */
export function lowGround(sim: Sim, x: number, z: number): boolean {
  const t = sim.map.tile(Math.round(x), Math.round(z));
  return !!t && t.type !== 'VOID' && t.y < FOG.ceiling;
}

/** A tower is in the fog if any tile under it is low. A float on the sea is; one on the lake is not. */
export function standsLow(sim: Sim, t: Tower): boolean {
  const fp = sim.towerDef(t).footprint;
  for (let dz = 0; dz < fp; dz++) for (let dx = 0; dx < fp; dx++) if (lowGround(sim, t.x + dx, t.z + dz)) return true;
  return false;
}

function warn(sim: Sim): void {
  sim.emit('stageEventWarn', 'seaFog', 0, FOG.roll);
  sim.emit('fx', 'fogRoll', 0, FOG.roll);
}

/**
 * The Sea Fog. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from
 * a wave-boundary save sees exactly the same weather; only a fog called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 */
export const seaFog: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the bank starts in.
    if (s === 0) warn(sim);
    if (s === ROLL || c === ROLL) sim.emit('stageEvent', 'seaFog', 0, FOG.lie);
    if (s < ROLL && c < ROLL) return;
    // Every tower under the ceiling sees a fraction of its range for as long as the fog lies. It is renewed tick
    // by tick, so a tower built into the fog is in it at once and the fog's end is the end of it. A shorter sight
    // from something else (a boss's mist) is left alone while it lasts.
    for (const t of sim.towers) {
      if (!standsLow(sim, t)) continue;
      if (t.rangeMulUntil > sim.tick + 2 && t.rangeMul < FOG.rangeMul) continue;
      t.rangeMul = FOG.rangeMul;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, sim.tick + 2);
    }
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (fogLies(sim)) {
      // Called while the fog already lies: it stays for a whole spell more, counted from now.
      sim.g.fogFrom = sim.tick + 1 - ROLL;
      return;
    }
    // A bank already on its way is not called twice.
    if (fogLevel(sim) > 0) return;
    sim.g.fogFrom = sim.tick + 1;
    warn(sim);
  },
};

/** The Faroe Islands' stage events, keyed by WorldDef.stageEvent. */
export const faroeEvents: Record<string, StageEventImpl> = { seaFog };
