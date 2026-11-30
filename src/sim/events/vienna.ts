import { WALTZ } from '../../data/worlds/vienna';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

/** Ticks to a bar and to a beat: three beats to the bar. */
export const BAR = sec(WALTZ.bar);
export const BEAT = BAR / 3;
const PLAY = BAR * WALTZ.bars;
const WARN = sec(WALTZ.warn);
const END = WARN + PLAY;
const PERIOD = sec(WALTZ.calm) + END;

/** The pavilion only belongs to the stage that names it: a boss that visits another island brings no band with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'theWaltz';
}

/**
 * Where the scripted waltz stands in the wave being fought: negative while the pavilion is quiet, then the ticks
 * since the band began to tune (so `WARN` and above is the band playing). The same wave number and start tick
 * always give the same music.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < WALTZ.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(WALTZ.calm);
}

/** Ticks since a waltz called out of turn began to tune, or -1 when none is running. `waltzFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.waltzFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** The waltz in force: one called out of turn overrides the wave's own from its first note to its last. */
function turn(sim: Sim): number {
  const c = called(sim);
  return c >= 0 ? c : scripted(sim);
}

/** True while the band is playing. */
export function waltzPlays(sim: Sim): boolean {
  return turn(sim) >= WARN;
}

/**
 * For the view: how much music there is, 0 quiet, rising to 1 as the band tunes, 1 while it plays and falling
 * away over its last second; and where the bar stands, from 0 to 3 beats, while it plays (-1 otherwise).
 */
export function waltzState(sim: Sim): { level: number; beat: number } {
  const at = turn(sim);
  if (at < 0) return { level: 0, beat: -1 };
  if (at < WARN) return { level: at / WARN, beat: -1 };
  return { level: Math.min(1, (END - at) / sec(1)), beat: ((at - WARN) % BAR) / BEAT };
}

/**
 * True for whoever can dance at all: on foot, without a title, and not a Brute. A Brute is the one thing on the
 * road that a defence can hold in one place for minutes on end; if it mended on every downbeat while it was held
 * on the floor it need never leave, and the wave would never end.
 */
export function dances(e: Enemy): boolean {
  return !e.flying && !e.boss && e.kind !== 'brute';
}

/** True for whoever would dance if the band were playing: a dancer within earshot of the pavilion. */
export function onTheFloor(e: Enemy): boolean {
  return dances(e) && Math.hypot(e.x - WALTZ.pavilion.x, e.z - WALTZ.pavilion.z) <= WALTZ.earshot;
}

/**
 * One tick of the dance for one dancer, `into` ticks into the bar. The simulation has already moved the dancer its
 * usual step this tick; this makes that step up to two beats forward at `lead` times its pace and one beat back at
 * `back` times it. Whatever holds a walker still (a freeze, a stun, a halt) holds a dancer still: it misses the
 * step. On the first tick of the bar the dancer mends. A dancer is marked for the tick, so that two bands playing
 * at once do not make it dance twice as hard.
 */
export function waltzStep(sim: Sim, e: Enemy, into: number): void {
  if (e.c.danced === sim.tick) return;
  e.c.danced = sim.tick;
  if (into === 0 && e.hp < e.maxHp) {
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * WALTZ.mend);
    sim.emit('fx', 'waltzMend', e.id, e.hp - before, e.x, e.z);
  }
  const v = sim.speedOf(e);
  if (v <= 0) return;
  const pace = into < BEAT * 2 ? WALTZ.lead : -WALTZ.back;
  const len = sim.map.routes[e.route]!.length;
  e.dist = Math.max(0, Math.min(len - 0.01, e.dist + ((pace - 1) * v) / 60));
  sim.map.posAt(e.route, e.dist, e);
}

function warn(sim: Sim): void {
  sim.emit('stageEventWarn', 'theWaltz', 0, WALTZ.warn, WALTZ.pavilion.x, WALTZ.pavilion.z, WALTZ.earshot);
}

/**
 * The Waltz. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save hears exactly the same music; only a waltz called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 */
export const theWaltz: StageEventImpl = {
  tick(sim) {
    const c = called(sim), s = scripted(sim);
    // The warning is given once, as the band starts to tune. A called waltz gives its own (see `trigger`).
    if (c < 0 && s === 0) warn(sim);
    const at = turn(sim);
    if (at === WARN) sim.emit('stageEvent', 'theWaltz', 0, WALTZ.bars * WALTZ.bar, WALTZ.pavilion.x, WALTZ.pavilion.z, WALTZ.earshot);
    if (at < WARN) return;
    const into = (at - WARN) % BAR;
    // The downbeat, for the view and the sound: v is which bar it is.
    if (into === 0) sim.emit('fx', 'waltzBar', 0, Math.floor((at - WARN) / BAR) + 1, WALTZ.pavilion.x, WALTZ.pavilion.z, WALTZ.earshot);
    for (const e of sim.enemies) if (!e.dead && onTheFloor(e)) waltzStep(sim, e, into);
  },
  trigger(sim) {
    if (!home(sim)) return;
    const at = turn(sim);
    if (at >= WARN) {
      // Called while the band is already playing: it plays a whole waltz more, counted from the next downbeat.
      const into = (at - WARN) % BAR;
      sim.g.waltzFrom = sim.tick + 1 - WARN - into;
      return;
    }
    // One that is already tuning is not called twice.
    if (at >= 0) return;
    sim.g.waltzFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Vienna's stage events, keyed by WorldDef.stageEvent. */
export const viennaEvents: Record<string, StageEventImpl> = { theWaltz };
