import { STORKS } from '../../data/worlds/strasbourg';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

const PERIOD = sec(STORKS.calm + STORKS.warn + STORKS.home);
const WARN = sec(STORKS.warn);
const END = sec(STORKS.warn + STORKS.home);

/** The storks only belong to the stage that names them: a boss that visits another island brings no nests with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'theStorks';
}

/**
 * Where the storks' scripted return stands in the wave being fought: negative while the roofs are empty, then the
 * ticks since the first clatter of bills (so `WARN` and above is storks on the nests). The same wave number and start
 * tick always give the same storks.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < STORKS.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(STORKS.calm);
}

/** Ticks since a return called out of turn began, or -1 when none is under way. `storksFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.storksFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the storks stand on their nests. */
export function storksHome(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How near the storks are, for the view: 0 with the roofs empty, rising to 0.5 over the clattering as they circle in,
 * 1 while they stand on the nests, and down again over their last two seconds as they lift off.
 */
export function storkLevel(sim: Sim): number {
  const off = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.5 : Math.min(1, (END - at) / off));
  return level;
}

/** A tower within reach of a nest: a stork on the roof next door is luck. */
export function underStork(t: Tower): boolean {
  const r2 = STORKS.reach ** 2;
  return STORKS.nests.some(([x, z]) => (t.cx - x) ** 2 + (t.cz - z) ** 2 <= r2);
}

/** Who keeps out of the storks' way: whatever flies, unless it has a title. */
export function flutters(e: Enemy): boolean {
  return !e.dead && e.flying && !e.boss;
}

function warn(sim: Sim): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', 'theStorks', 0, STORKS.warn, at.x, at.z);
}

/**
 * The Storks Come Home. Their rhythm is derived from the wave number and the wave's start tick alone, so a run
 * resumed from a wave-boundary save sees exactly the same storks; only a return called out of turn lives in `sim.g`,
 * and that is cleared with the rest of the field when the wave ends.
 *
 * While they are home every tower within reach of a nest works at `luck` times its rate, unless something else is
 * already holding its rate (a boss's fright, a quicksand): that wins. Everything that flies hurries at `flutter` of
 * its pace, held from tick to tick so that it ends with them.
 */
export const theStorks: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the bills begin to clatter.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'theStorks', 0, STORKS.home);
    if (s >= WARN || c >= WARN) {
      sim.g.storksOn = 1;
      for (const t of sim.towers) {
        if (!underStork(t)) continue;
        if (t.rateMulUntil > sim.tick + 2 && t.rateMul !== STORKS.luck) continue;
        t.rateMul = STORKS.luck;
        t.rateMulUntil = sim.tick + 2;
      }
      for (const e of sim.enemies) {
        if (!flutters(e)) continue;
        e.speedMul = STORKS.flutter;
        e.speedUntil = sim.tick + 2;
      }
      return;
    }
    if (!sim.g.storksOn) return;
    sim.g.storksOn = 0;
    const at = sim.map.monument;
    sim.emit('fx', 'storksLeave', 0, 0, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (storksHome(sim)) {
      // Called while they are already home: they stay a whole visit more, counted from now.
      sim.g.storksFrom = sim.tick + 1 - WARN;
      return;
    }
    // A return already under way is not called twice.
    if (storkLevel(sim) > 0) return;
    sim.g.storksFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Strasbourg's stage events, keyed by WorldDef.stageEvent. */
export const strasbourgEvents: Record<string, StageEventImpl> = { theStorks };
