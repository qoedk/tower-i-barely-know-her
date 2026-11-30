import { CURRENT } from '../../data/worlds/atlantis';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(CURRENT.calm + CURRENT.warn + CURRENT.flow);
const WARN = sec(CURRENT.warn);
const END = sec(CURRENT.warn + CURRENT.flow);

/** Which way the current runs: 1 with the march (towards Her), -1 against it, 0 while the water is still. */
export type Flow = -1 | 0 | 1;

interface Turn { at: number; dir: Flow }
const STILL: Turn = { at: -1, dir: 0 };

/**
 * Where the scripted current stands in the wave being fought: `at` is negative while the water is still, then the
 * ticks since the warning began (so `WARN` and above is the current running). It turns about every time, starting
 * with the march. The same wave number and start tick always give the same water.
 */
function scripted(sim: Sim): Turn {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < CURRENT.fromWave) return STILL;
  const t = sim.tick - sim.waveStartTick;
  return { at: (t % PERIOD) - sec(CURRENT.calm), dir: Math.floor(t / PERIOD) % 2 === 0 ? 1 : -1 };
}

/** A current called out of turn always runs with the march. `currentFrom` is its first tick plus one, so 0 means none. */
function called(sim: Sim): Turn {
  const from = sim.g.currentFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? { at: sim.tick + 1 - from, dir: 1 } : STILL;
}

/** The turn in force: one called out of turn overrides the wave's own from its first warning to its last tick. */
function turn(sim: Sim): Turn {
  const c = called(sim);
  if (c.at >= 0) return c;
  const s = scripted(sim);
  return s.at >= 0 ? s : STILL;
}

/** Which way the current is running right now; 0 while the water is still or only warning. */
export function currentFlow(sim: Sim): Flow {
  const now = turn(sim);
  return now.at >= WARN ? now.dir : 0;
}

/**
 * For the view: which way the water is turning or running, and how strongly from 0 to 1. It gathers over the
 * warning, holds while the current runs and slackens over its last second and a half.
 */
export function currentState(sim: Sim): { dir: Flow; level: number; running: boolean } {
  const now = turn(sim);
  if (now.at < 0) return { dir: 0, level: 0, running: false };
  return { dir: now.dir, level: now.at < WARN ? now.at / WARN : Math.min(1, (END - now.at) / sec(1.5)), running: now.at >= WARN };
}

/**
 * True for a walker on the Colonnade, the arch included. It is a stretch of the road and not a row of tiles: the
 * road passes under its own arch on the way in, and whoever is down there is not on it. Whatever swims above the
 * road is out of the current.
 */
export function inColonnade(e: Enemy): boolean {
  return !e.flying && e.dist >= CURRENT.from - 0.5 && e.dist <= CURRENT.to + 0.5;
}

const flowName = (dir: Flow): string => (dir > 0 ? 'currentWith' : 'currentAgainst');

/** The middle of the Colonnade, where the warning and the turn are announced. */
function middle(sim: Sim): { x: number; z: number } {
  return sim.map.groundRoutes[0]!.points[(CURRENT.from + CURRENT.to) >> 1]!;
}

function warn(sim: Sim, dir: Flow): void {
  const at = middle(sim);
  sim.emit('stageEventWarn', flowName(dir), 0, CURRENT.warn, at.x, at.z, dir);
}

/**
 * The Current. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from
 * a wave-boundary save sees exactly the same water; only a current called out of turn lives in `sim.g`, and that
 * is cleared with the rest of the field when the wave ends.
 */
export const theCurrent: StageEventImpl = {
  tick(sim) {
    // A false light goes out when its time is up, whether or not the fish that cast it is still there to see.
    for (const e of sim.enemies) {
      if (e.dead || !e.c.lure || sim.tick < e.c.lure) continue;
      e.dead = true;
      sim.emit('fx', 'lureOut', e.id, 0, e.x, e.z, 0.45);
    }
    const c = called(sim), s = scripted(sim);
    // The warning is given once, as the water starts to turn. A called current gives its own (see `trigger`).
    if (c.at < 0 && s.at === 0) warn(sim, s.dir);
    const now = turn(sim);
    if (now.at === WARN) {
      const at = middle(sim);
      sim.emit('stageEvent', flowName(now.dir), 0, CURRENT.flow, at.x, at.z, now.dir);
    }
    if (now.at < WARN) return;
    for (const e of sim.enemies) {
      if (e.dead || !inColonnade(e)) continue;
      if (now.dir > 0) {
        // Carried along: a boost that is re-applied every tick, so it ends where the Colonnade does.
        const m = 1 + CURRENT.hurry;
        if (sim.tick >= e.speedUntil || e.speedMul < m) e.speedMul = m;
        e.speedUntil = Math.max(e.speedUntil, sim.tick + 2);
      } else if ((e.c.unmoved ?? 0) <= sim.tick) sim.holdSlow(e, 'current', CURRENT.drag);
    }
  },
  trigger(sim) {
    // Only Atlantis has a Colonnade for it to run down.
    if (sim.config.world !== 'atlantis') return;
    const now = turn(sim);
    if (now.dir > 0 && now.at >= WARN) {
      // Called while it is already carrying them: it runs for a whole turn more, counted from now.
      sim.g.currentFrom = sim.tick + 1 - WARN;
      return;
    }
    // One already gathering that way is not called twice.
    if (now.dir > 0 && now.at >= 0) return;
    sim.g.currentFrom = sim.tick + 1;
    warn(sim, 1);
  },
};

/** Atlantis's stage events, keyed by WorldDef.stageEvent. */
export const atlantisEvents: Record<string, StageEventImpl> = { theCurrent };
