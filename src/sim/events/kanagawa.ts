import { GREAT_WAVE } from '../../data/worlds/kanagawa';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

/** True if the wave now being fought is one the great wave breaks into (it follows waves 3, 6 and 9). */
export function waveIsDue(sim: Sim): boolean {
  const n = sim.waveIndex;
  return GREAT_WAVE.afterWaves.includes(n) || (n >= 10 && n % GREAT_WAVE.endlessEvery === 0);
}

function onTide(sim: Sim, x: number, z: number): boolean {
  return sim.map.tile(Math.round(x), Math.round(z))?.tide === true;
}

function breakWave(sim: Sim): void {
  let caught = 0;
  for (const e of sim.enemies) {
    if (e.dead || e.flying || !onTide(sim, e.x, e.z)) continue;
    const from = e.dist;
    sim.knockback(e, GREAT_WAVE.pushTiles);
    if (e.dist < from) {
      caught++;
      sim.emit('fx', 'waveWash', e.id, from - e.dist, e.x, e.z);
    }
  }
  for (const t of sim.towers) {
    const fp = sim.towerDef(t).footprint;
    let low = false;
    for (let dz = 0; dz < fp; dz++) for (let dx = 0; dx < fp; dx++) low = low || onTide(sim, t.x + dx, t.z + dz);
    if (low) sim.disableTower(t, GREAT_WAVE.disable, 'tide');
  }
  sim.emit('stageEvent', 'wave', 0, caught);
  sim.emit('fx', 'waveBreak', 0, GREAT_WAVE.disable);
}

/**
 * The Wave (§9.7). The scripted breaks are derived from the wave number and the wave's start tick alone, so a
 * run resumed from a wave-boundary save sees exactly the same sea. Only the swell in progress lives in `sim.g`.
 */
export const theWave: StageEventImpl = {
  onWaveCleared(sim, waveNumber) {
    // Nothing changes yet: the view and the audio are told the sea is gathering for the next wave.
    if (GREAT_WAVE.afterWaves.includes(waveNumber)) sim.emit('fx', 'waveGather', 0, waveNumber);
  },
  tick(sim) {
    if (sim.phase === 'wave' && sim.tick === sim.waveStartTick + sec(GREAT_WAVE.delay) && waveIsDue(sim)) theWave.trigger(sim);
    const at = sim.g.waveBreakAt ?? 0;
    if (at > 0 && sim.tick >= at) {
      sim.g.waveBreakAt = 0;
      breakWave(sim);
    }
  },
  trigger(sim) {
    // A swell already rising is not restarted.
    if ((sim.g.waveBreakAt ?? 0) > 0) return;
    sim.g.waveBreakAt = sim.tick + sec(GREAT_WAVE.swell);
    sim.emit('stageEventWarn', 'wave', 0, GREAT_WAVE.swell);
    sim.emit('fx', 'waveSwell', 0, GREAT_WAVE.swell);
  },
};

/** Kanagawa's stage events, keyed by WorldDef.stageEvent. */
export const kanagawaEvents: Record<string, StageEventImpl> = { theWave };
