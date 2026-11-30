import { DRIFT } from '../../data/worlds/india';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const WARN = sec(DRIFT.warn);
const TRAVEL = sec((DRIFT.from - DRIFT.to) / DRIFT.speed);
const PERIOD = sec(DRIFT.quiet) + WARN + TRAVEL;

/** One cloud of colour hanging over the court: where it is and how far it reaches. */
export interface Cloud { x: number; z: number; r: number }

/**
 * Where the scripted cloud stands in the wave being fought: negative while the air is clear, then the ticks since
 * the warning (so `WARN` and above is a cloud on the move). The same wave number and start tick always give the
 * same cloud.
 */
function scripted(sim: Sim): number {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < DRIFT.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(DRIFT.quiet);
}

/** Ticks since a cloud thrown out of turn began to gather, or -1 when none is in the air. `driftFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.driftFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + WARN + TRAVEL ? sim.tick + 1 - from : -1;
}

const driftX = (at: number): number => DRIFT.from - (DRIFT.speed * (at - WARN)) / 60;

/**
 * Every cloud in the air now: the one that drifts in from the gate, one thrown out of turn, and those a boss has
 * shaken out or sprayed (zones of kind `colour`). The view draws exactly these, so what is seen is what counts.
 */
export function cloudsOf(sim: Sim, out: Cloud[] = []): Cloud[] {
  out.length = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= WARN) out.push({ x: driftX(at), z: DRIFT.z, r: DRIFT.radius });
  for (const zn of sim.zones) if (zn.kind === 'colour' && sim.tick < zn.until) out.push({ x: zn.x, z: zn.z, r: zn.r });
  return out;
}

/** How nearly the next cloud is ready at the gate, for the view: 0 with nothing coming, rising to 1 over the warning. */
export function gathering(sim: Sim): number {
  let k = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0 && at < WARN) k = Math.max(k, (at + 1) / WARN);
  return k;
}

const clouds: Cloud[] = [];

/**
 * What a cloud does, every tick, to whatever it covers. A tower whose middle is inside sees less far until the
 * cloud has passed; a walker inside is dusted, and stays dusted for a moment after stepping out. Flyers are above it.
 */
export function applyClouds(sim: Sim): void {
  if (cloudsOf(sim, clouds).length === 0) return;
  for (const c of clouds) {
    const r2 = c.r * c.r;
    for (const t of sim.towers) {
      if ((t.cx - c.x) ** 2 + (t.cz - c.z) ** 2 > r2) continue;
      // Said once, as the cloud reaches the tower.
      if (sim.tick >= t.rangeMulUntil) sim.emit('fx', 'blinded', t.id, 0, t.cx, t.cz);
      t.rangeMul = DRIFT.rangeMul;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, sim.tick + 2);
    }
    for (const e of sim.enemies) {
      if (e.dead || e.flying || (e.x - c.x) ** 2 + (e.z - c.z) ** 2 > r2) continue;
      sim.amplify(e, DRIFT.dusted, DRIFT.cling);
    }
  }
}

/** A cloud that stays where it is thrown (a boss's doing): a harmless zone, so it has a place and a lifetime. */
export function throwColour(sim: Sim, x: number, z: number, radius: number, seconds: number): void {
  sim.addZone('colour', null, x, z, radius, seconds, 0, 0);
}

function warn(sim: Sim): void {
  sim.emit('stageEventWarn', 'colours', 0, DRIFT.warn);
  sim.emit('fx', 'coloursGather', 0, DRIFT.warn, DRIFT.from - DRIFT.radius, DRIFT.z);
}

/**
 * The Colours. The drift's rhythm is derived from the wave number and the wave's start tick alone, so a run
 * resumed from a wave-boundary save sees exactly the same evening; only a cloud thrown out of turn lives in
 * `sim.g`, and that is cleared with the rest of the field when the wave ends.
 */
export const theColours: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'colours', 0, TRAVEL / 60);
    applyClouds(sim);
  },
  trigger(sim) {
    // One extra cloud at a time: a second call while it gathers or drifts is not heard.
    if (called(sim) >= 0) return;
    sim.g.driftFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Maharaja India's stage events, keyed by WorldDef.stageEvent. */
export const indiaEvents: Record<string, StageEventImpl> = { theColours };
