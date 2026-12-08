import { DUES } from '../../data/worlds/helsingor';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(DUES.calm + DUES.warn + DUES.toll);
const WARN = sec(DUES.warn);
const END = sec(DUES.warn + DUES.toll);

/** The dues belong to the stage that names them: a boss that visits another island brings no customs house with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'soundDues';
}

/**
 * Where the scripted toll stands in the wave being fought: negative while the customs house is shut, then the ticks
 * since the trumpeters began (so `WARN` and above is the bar down). The same wave number and start tick always give
 * the same toll.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < DUES.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(DUES.calm);
}

/** Ticks since a toll called out of turn began, or -1 when none is being taken. `duesFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.duesFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the bar is down and the dues are being taken. */
export function tolling(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/** How far down the bar is, for the view: 0 up, rising to 0.3 over the trumpets, 1 while it is down, and up again over its last second. */
export function barLevel(sim: Sim): number {
  const lift = sec(1);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? (at / WARN) * 0.3 : Math.min(1, (END - at) / lift));
  return level;
}

/** Who pays: those on foot and without a title. A cormorant flies over the bar, and nobody asks a title for money. */
export function pays(e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss;
}

function warn(sim: Sim): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', 'soundDues', 0, DUES.warn, at.x, at.z);
}

/**
 * The Sound Dues. The rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same tolls; only a toll called out of turn lives in `sim.g`, and that is cleared
 * with the rest of the field when the wave ends.
 *
 * Each toll is known by the tick its bar came down, and a walker pays once a toll: it is stopped where it stands at
 * the bar for `stop` seconds, `levy` of the health it has left is taken from it (never the last of it), and from then
 * until `papers` seconds after it walks on no slow touches it. Freezes, stuns and shoves still do.
 */
export const soundDues: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The trumpets are heard once, as the customs house opens.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'soundDues', 0, DUES.toll);
    const at = s >= WARN ? s : c >= WARN ? c : -1;
    if (at >= 0) {
      sim.g.duesOn = 1;
      // The toll's name: the tick its bar came down, the same for the whole toll.
      const toll = sim.tick - (at - WARN) + 1;
      for (const e of sim.enemies) {
        if (!pays(e) || e.route !== 0 || e.c.paid === toll) continue;
        if (e.dist < DUES.bar || e.dist >= DUES.bar + DUES.reach) continue;
        e.c.paid = toll;
        const stop = sim.tick + sec(DUES.stop);
        e.haltUntil = Math.max(e.haltUntil, stop);
        e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, stop + sec(DUES.papers));
        const levy = e.hp * DUES.levy;
        e.hp = Math.max(1, e.hp - levy);
        // v is what it paid.
        sim.emit('fx', 'duesPaid', e.id, levy, e.x, e.z);
      }
      return;
    }
    if (!sim.g.duesOn) return;
    sim.g.duesOn = 0;
    const m = sim.map.monument;
    sim.emit('fx', 'barUp', 0, 0, m.x, m.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (tolling(sim)) {
      // Called while the bar is already down: it stays down a whole toll more, counted from now.
      sim.g.duesFrom = sim.tick + 1 - WARN;
      return;
    }
    // A toll already being sounded is not called twice.
    if (barLevel(sim) > 0) return;
    sim.g.duesFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Helsingør's stage events, keyed by WorldDef.stageEvent. */
export const helsingorEvents: Record<string, StageEventImpl> = { soundDues };
