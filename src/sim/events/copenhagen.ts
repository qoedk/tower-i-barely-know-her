import { RUSH } from '../../data/worlds/copenhagen';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(RUSH.calm + RUSH.warn + RUSH.ride);
const WARN = sec(RUSH.warn);
const END = sec(RUSH.warn + RUSH.ride);
/** How far before the give-way line a walker is counted as standing at it: more than anyone covers in a tick. */
const REACH = 0.2;

/** The lane only belongs to the stage that names it: a boss that visits another island brings no bicycles with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'rushHour';
}

/**
 * Where the scripted rush stands in the wave being fought: negative while the lane is quiet, then the ticks since
 * the bells were first heard (so `WARN` and above is bicycles coming through). The same wave number and start tick
 * always give the same traffic.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < RUSH.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(RUSH.calm);
}

/** Ticks since a rush called out of turn was first heard, or -1 when none is running. `rushFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.rushFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the bicycles are coming through and nobody crosses. */
export function rushRides(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How much traffic is on the lane, for the view: 0 quiet, rising to 1 over the warning, 1 while it rides, and
 * thinning out over its last second and a half.
 */
export function rushLevel(sim: Sim): number {
  const thin = sec(1.5);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? at / WARN : Math.min(1, (END - at) / thin));
  return level;
}

/**
 * Which crossing a walker is standing at, by its number, or -1. Only those on foot and without a title wait: a
 * swan flies over the lane, and the bicycles go round a mini-boss or a boss.
 */
export function crossingOf(e: Enemy): number {
  if (e.flying || e.boss) return -1;
  for (let i = 0; i < RUSH.crossings.length; i++) {
    const line = RUSH.crossings[i]! - RUSH.line;
    if (e.dist >= line - REACH && e.dist <= line + 0.05) return i;
  }
  return -1;
}

function warn(sim: Sim): void {
  const at = sim.map.groundRoutes[0]!.points[RUSH.crossings[0]!]!;
  sim.emit('stageEventWarn', 'rushHour', 0, RUSH.warn, at.x, at.z);
}

/**
 * Rush Hour. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same traffic; only a rush called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 */
export const rushHour: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the first bell is heard.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'rushHour', 0, RUSH.ride);
    if (s >= WARN || c >= WARN) {
      sim.g.rushOn = 1;
      for (const e of sim.enemies) {
        if (e.dead || crossingOf(e) < 0) continue;
        // Held from tick to tick, so the wait ends with the traffic and not a moment later.
        e.haltUntil = Math.max(e.haltUntil, sim.tick + 2);
        e.c.waited = 1;
      }
      return;
    }
    if (!sim.g.rushOn) return;
    // The lane is clear: everybody who waited goes at once, and faster than they came.
    sim.g.rushOn = 0;
    const until = sim.tick + sec(RUSH.dash);
    const gone = RUSH.crossings.map(() => 0);
    for (const e of sim.enemies) {
      if (e.dead || !e.c.waited) continue;
      e.c.waited = 0;
      const m = 1 + RUSH.hurry;
      if (sim.tick >= e.speedUntil || e.speedMul < m) e.speedMul = m;
      e.speedUntil = Math.max(e.speedUntil, until);
      const at = RUSH.crossings.findIndex((x) => Math.abs(e.dist - x) < 1.5);
      if (at >= 0) gone[at]!++;
    }
    const road = sim.map.groundRoutes[0]!.points;
    gone.forEach((n, i) => {
      const p = road[RUSH.crossings[i]!];
      if (n > 0 && p) sim.emit('fx', 'laneClear', 0, n, p.x, p.z);
    });
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (rushRides(sim)) {
      // Called while they are already coming through: the traffic lasts a whole turn more, counted from now.
      sim.g.rushFrom = sim.tick + 1 - WARN;
      return;
    }
    // A rush already on its way is not called twice.
    if (rushLevel(sim) > 0) return;
    sim.g.rushFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Copenhagen's stage events, keyed by WorldDef.stageEvent. */
export const copenhagenEvents: Record<string, StageEventImpl> = { rushHour };
