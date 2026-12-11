import { RACE } from '../../data/bonus/olympia';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(RACE.calm + RACE.warn + RACE.run);
const WARN = sec(RACE.warn);
const END = sec(RACE.warn + RACE.run);

/** The race only belongs to the stage that names it: a boss that visits another island brings no stadium with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'theRace';
}

/**
 * Where the scripted race stands in the wave being fought: negative while the track is only a road, then the ticks
 * since the trumpet began (so `WARN` and above is the race being run). The same wave number and start tick always
 * give the same race.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < RACE.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(RACE.calm);
}

/** Ticks since a race called out of turn was first trumpeted, or -1 when none is under way. `raceFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.raceFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the race is being run. */
export function raceOn(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How far the race has got, for the view: 0 with the track quiet, rising to 0.5 over the trumpet call, 1 while it
 * is run, and down again over its last second.
 */
export function raceLevel(sim: Sim): number {
  const fade = sec(1);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / fade));
  return level;
}

/**
 * Who runs: whoever is on foot on the track and has no title. A gadfly does not race, and nobody tells the runner
 * in armour or the Frightener when to start.
 */
export function onTrack(sim: Sim, e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss && !sim.map.routes[e.route]!.air && e.dist >= RACE.from && e.dist <= RACE.to;
}

function warn(sim: Sim): void {
  const at = sim.map.groundRoutes[0]!.points[RACE.from]!;
  sim.emit('stageEventWarn', 'theRace', 0, RACE.warn, at.x, at.z);
}

/**
 * The Race is Called. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed
 * from a wave-boundary save sees exactly the same races; only a race called out of turn lives in `sim.g`, and that
 * is cleared with the rest of the field when the wave ends.
 *
 * While it is run a walker on the track goes at `sprint` times its own pace and no slow bites, held from tick to tick
 * so that it ends with the race or at the track's end, whichever comes first. A walker already hurried by something
 * stronger (a fright) keeps that pace. Freezes, stuns, shoves and every kind of harm are untouched.
 */
export const theRace: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the trumpet is raised.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'theRace', 0, RACE.run);
    if (s >= WARN || c >= WARN) {
      sim.g.raceOn = 1;
      for (const e of sim.enemies) {
        if (!onTrack(sim, e)) continue;
        if (e.speedUntil > sim.tick + 2 && e.speedMul >= RACE.sprint) {
          // Already hurried by something stronger (a fright): it keeps that pace, and is no easier to slow.
          e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, sim.tick + 2);
          continue;
        }
        e.speedMul = RACE.sprint;
        e.speedUntil = sim.tick + 2;
        e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, sim.tick + 2);
      }
      return;
    }
    if (!sim.g.raceOn) return;
    sim.g.raceOn = 0;
    const at = sim.map.groundRoutes[0]!.points[RACE.from]!;
    sim.emit('fx', 'raceOver', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (raceOn(sim)) {
      // Called while one is already being run: it goes a whole race more, counted from now.
      sim.g.raceFrom = sim.tick + 1 - WARN;
      return;
    }
    // A race already being trumpeted is not called twice.
    if (raceLevel(sim) > 0) return;
    sim.g.raceFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Olympia's stage events, keyed by WorldDef.stageEvent. */
export const olympiaEvents: Record<string, StageEventImpl> = { theRace };
