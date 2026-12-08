import { DOCTOR } from '../../data/worlds/capetown';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(DOCTOR.calm + DOCTOR.warn + DOCTOR.blow);
const WARN = sec(DOCTOR.warn);
const END = sec(DOCTOR.warn + DOCTOR.blow);

/** The wind only belongs to the stage that names it: a boss that visits another island brings no mountain with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'capeDoctor';
}

/**
 * Where the scripted wind stands in the wave being fought: negative while the air is still, then the ticks since the
 * cloth began to gather on the mountain (so `WARN` and above is the wind blowing). The same wave number and start tick
 * always give the same weather.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < DOCTOR.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(DOCTOR.calm);
}

/** Ticks since a wind called out of turn began to gather, or -1 when none is blowing. `doctorFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.doctorFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the Cape Doctor blows. */
export function blowing(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How hard it blows, for the view (the tablecloth on the mountain, the grass and the sea): 0 still, rising to 0.5 as
 * the cloth gathers, 1 while it blows, and dropping away over its last two seconds.
 */
export function windLevel(sim: Sim): number {
  const drop = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / drop));
  return level;
}

/** Who feels it: everybody but those with a title, who do not notice weather. */
export function feels(e: Enemy): boolean {
  return !e.dead && !e.boss;
}

/**
 * Which way a walker is going, against the wind: 1 with the wind at their back (walking away from the mountain,
 * towards +x or +z on this board), -1 into it (towards the mountain), from the stretch of road they are on.
 */
export function withWind(sim: Sim, e: Enemy): 1 | -1 {
  const r = sim.map.routes[e.route]!,
    pts = r.points,
    cum = r.cum;
  let i = 0;
  while (i + 2 < pts.length && cum[i + 1]! <= e.dist) i++;
  const a = pts[i]!,
    b = pts[i + 1] ?? a;
  return b.x - a.x + (b.z - a.z) > 0 ? 1 : -1;
}

/** The pace the wind gives somebody now, as a share of their own. */
export function windPace(sim: Sim, e: Enemy): number {
  if (e.flying) return DOCTOR.hang;
  return withWind(sim, e) > 0 ? DOCTOR.tail : DOCTOR.head;
}

function warn(sim: Sim): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', 'capeDoctor', 0, DOCTOR.warn, at.x, at.z);
}

/**
 * The Cape Doctor. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same weather; only a wind called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 *
 * While it blows a walker's pace is its own times `tail` or `head`, by which way the stretch of road they are on runs,
 * and a gull's is its own times `hang`; held from tick to tick, with slows still biting on top.
 */
export const capeDoctor: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim),
      c = called(sim);
    // The warning is given once, as the cloth starts to pour over the mountain.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'capeDoctor', 0, DOCTOR.blow);
    if (s >= WARN || c >= WARN) {
      sim.g.doctorOn = 1;
      for (const e of sim.enemies) {
        if (!feels(e)) continue;
        e.speedMul = windPace(sim, e);
        e.speedUntil = sim.tick + 2;
      }
      return;
    }
    if (!sim.g.doctorOn) return;
    sim.g.doctorOn = 0;
    const at = sim.map.monument;
    sim.emit('fx', 'doctorDrops', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (blowing(sim)) {
      // Called while it is already blowing: it blows a whole spell more, counted from now.
      sim.g.doctorFrom = sim.tick + 1 - WARN;
      return;
    }
    // A wind already gathering is not called twice.
    if (windLevel(sim) > 0) return;
    sim.g.doctorFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Cape Town's stage events, keyed by WorldDef.stageEvent. */
export const capetownEvents: Record<string, StageEventImpl> = { capeDoctor };
