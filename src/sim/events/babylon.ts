import { WATERING } from '../../data/bonus/babylon';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const PERIOD = sec(WATERING.quiet + WATERING.warn + WATERING.run);
const WARN = sec(WATERING.warn);
const END = sec(WATERING.warn + WATERING.run);
const FORDS = new Set(WATERING.fords.map(([x, z]) => x * 100 + z));

/**
 * Where the scripted watering stands in the wave being fought: negative while the channels are dry, then the
 * ticks since the warning (so `WARN` and above is water running). The same wave number and start tick always give
 * the same water.
 */
function scripted(sim: Sim): number {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < WATERING.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(WATERING.quiet);
}

/** Ticks since a watering called out of turn was warned of, or -1 when none is running. `wateringFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.wateringFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the water is running over the fords. */
export function waterRunning(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How full the channels are, for the view: 0 dry, rising to 1 over the warning as the sluice boards are lifted,
 * 1 while it runs, and falling away again over the last second and a half.
 */
export function waterLevel(sim: Sim): number {
  const ebb = sec(1.5);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? at / WARN : Math.min(1, (END - at) / ebb));
  return level;
}

/** True for a road tile that a channel crosses. */
export function isFord(x: number, z: number): boolean {
  return FORDS.has(Math.round(x) * 100 + Math.round(z));
}

function warn(sim: Sim): void {
  const her = sim.map.monument;
  sim.emit('stageEventWarn', 'theWatering', 0, WATERING.warn, her.x, her.z);
}

/**
 * The Watering. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from
 * a wave-boundary save sees exactly the same water; only a watering called out of turn lives in `sim.g`, and that
 * is cleared with the rest of the field when the wave ends.
 */
export const theWatering: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the boards start to lift.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'theWatering', 0, WATERING.run);
    if (s < WARN && c < WARN) return;
    // Whoever is on a ford on foot wades, and comes out wet. Flyers are above it.
    for (const e of sim.enemies) {
      if (e.dead || e.flying || !isFord(e.x, e.z)) continue;
      // Said once, as they step in: the view splashes.
      if (sim.tick >= e.soakedUntil) sim.emit('fx', 'fordSplash', e.id, 0, e.x, e.z);
      sim.holdSlow(e, 'ford', WATERING.wade);
      sim.soak(e, WATERING.soak);
    }
  },
  trigger(sim) {
    // The fords are this garden's: on any other island there is nothing to open.
    if (sim.world.stageEvent !== 'theWatering') return;
    if (waterRunning(sim)) {
      // Called while the water is already running: it runs for a whole watering more, counted from now.
      sim.g.wateringFrom = sim.tick + 1 - WARN;
      return;
    }
    // Boards that are already lifting are not lifted twice.
    if (waterLevel(sim) > 0) return;
    sim.g.wateringFrom = sim.tick + 1;
    warn(sim);
  },
};

/** The Hanging Gardens' stage events, keyed by WorldDef.stageEvent. */
export const babylonEvents: Record<string, StageEventImpl> = { theWatering };
