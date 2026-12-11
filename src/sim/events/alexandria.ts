import { LAMP } from '../../data/bonus/alexandria';
import { steamed } from '../abilities/alexandria';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const WARN = sec(LAMP.warn);
const SWEEP = sec(LAMP.sweep);
/** A lamp lit out of turn burns for one swing out and one back. */
const CALLED = WARN + 2 * SWEEP;
const RAD = Math.PI / 180;

/** The Lamp only belongs to the stage that names it: a boss that visits another island brings no lighthouse with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'theLamp';
}

/**
 * Ticks since the scripted lamp was first tended in the wave being fought, or -1 when it is dark. The same wave
 * number and start tick always give the same light, so a run resumed from a wave-boundary save sees the same beam.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < LAMP.fromWave) return -1;
  return sim.tick - sim.waveStartTick;
}

/** Ticks since a lamp lit out of turn was tended, or -1 when none burns. `lampFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.lampFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + CALLED ? sim.tick + 1 - from : -1;
}

/** Ticks since whichever lamp is burning was tended (the scripted one wins), or -1 in the dark. */
function burning(sim: Sim): number {
  const s = scripted(sim);
  return s >= 0 ? s : called(sim);
}

/** True once the wick is trimmed and the beam is out. */
export function lampLit(sim: Sim): boolean {
  return burning(sim) >= WARN;
}

/**
 * How bright the lamp is, for the view: 0 dark, rising to 1 over the warning while the keeper trims the wick, and 1
 * for as long as the beam is out.
 */
export function lampLevel(sim: Sim): number {
  const at = burning(sim);
  return at < 0 ? 0 : Math.min(1, at / WARN);
}

/**
 * Where the beam points, in radians from +x towards +z. It rests on the city end of its arc while the wick is
 * trimmed, then swings to the island end and back, easing at both ends so that it never jerks.
 */
export function lampBearing(sim: Sim): number {
  const at = Math.max(0, burning(sim) - WARN);
  const swing = 0.5 - 0.5 * Math.cos((Math.PI * at) / SWEEP);
  return (LAMP.from + (LAMP.to - LAMP.from) * swing) * RAD;
}

/** The point the beam turns about: the lamp, which stands a little behind the middle of Her tile. */
export function lampAt(sim: Sim): { x: number; z: number } {
  const m = sim.map.monument;
  return { x: m.x + LAMP.at.x, z: m.z + LAMP.at.z };
}

/** How much of the beam lies on a point: 1 well inside the bar of light, 0 outside it. The view shades by it; the rule is `inBeam`. */
export function beamOn(sim: Sim, x: number, z: number, bearing = lampBearing(sim)): number {
  const o = lampAt(sim), dx = x - o.x, dz = z - o.z;
  const along = dx * Math.cos(bearing) + dz * Math.sin(bearing);
  if (along < LAMP.near) return 0;
  const across = Math.abs(dz * Math.cos(bearing) - dx * Math.sin(bearing));
  return Math.min(1, Math.max(0, (LAMP.half - across) / 0.5 + 0.5));
}

/** Whether the lit beam falls on a point of the board. */
export function inBeam(sim: Sim, x: number, z: number): boolean {
  if (!lampLit(sim)) return false;
  const bearing = lampBearing(sim), o = lampAt(sim), dx = x - o.x, dz = z - o.z;
  return dx * Math.cos(bearing) + dz * Math.sin(bearing) >= LAMP.near && Math.abs(dz * Math.cos(bearing) - dx * Math.sin(bearing)) <= LAMP.half;
}

function warn(sim: Sim): void {
  const m = sim.map.monument;
  sim.emit('stageEventWarn', 'lamp', 0, LAMP.warn, m.x, m.z);
}

/**
 * The Lamp. Whoever its beam falls on, on the road or in the air, is shown up and takes more harm for as long as the
 * light is on them (and a moment after). Steam hides what it wraps: the beam does not pick out anything the
 * Aeolipile has vented over. Only a lamp lit out of turn lives in `sim.g`, and that is cleared with the rest of the
 * field when the wave ends.
 */
export const theLamp: StageEventImpl = {
  tick(sim) {
    if (!home(sim)) return;
    const at = burning(sim);
    // The warning is given once, as the keeper starts on the wick; the beam is announced once, as it comes out.
    if (at === 0 && scripted(sim) === 0) warn(sim);
    if (at === WARN) sim.emit('stageEvent', 'lamp', 0, LAMP.sweep * 2);
    if (at < WARN) return;
    for (const e of sim.enemies) {
      if (e.dead || steamed(e, sim.tick) || !inBeam(sim, e.x, e.z)) continue;
      sim.amplify(e, LAMP.shown, LAMP.cling);
    }
  },
  trigger(sim) {
    // A lamp already burning is not lit twice.
    if (!home(sim) || burning(sim) >= 0) return;
    sim.g.lampFrom = sim.tick + 1;
    warn(sim);
  },
};

/** The Lighthouse of Alexandria's stage events, keyed by WorldDef.stageEvent. */
export const alexandriaEvents: Record<string, StageEventImpl> = { theLamp };
