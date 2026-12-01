import { FIRERUN } from '../../data/worlds/barcelona';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(FIRERUN.quiet + FIRERUN.warn + FIRERUN.burn);
const WARN = sec(FIRERUN.warn);
const END = sec(FIRERUN.warn + FIRERUN.burn);

/**
 * Where the scripted fire-run stands in the wave being fought: negative while the street is quiet, then the ticks
 * since the drums began (so `WARN` and above is sparks in the air). The same wave number and start tick always
 * give the same evening.
 */
function scripted(sim: Sim): number {
  if (sim.phase !== 'wave' || sim.waveIndex + 1 < FIRERUN.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(FIRERUN.quiet);
}

/** Ticks since a fire-run called out of turn began to gather, or -1. `fireFrom` is its first tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.fireFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** The run in force: one called out of turn overrides the wave's own from its first drum to its last spark. */
function now(sim: Sim): number {
  const c = called(sim);
  return c >= 0 ? c : scripted(sim);
}

/** True while sparks are flying over the Diagonal. */
export function fireRunBurning(sim: Sim): boolean {
  return now(sim) >= WARN;
}

/**
 * For the view: how nearly the fire-run is on the street, from 0 to 1. It gathers over the warning, holds while
 * the sparks fly and dies away over its last second and a half.
 */
export function fireRunState(sim: Sim): { level: number; burning: boolean } {
  const at = now(sim);
  if (at < 0) return { level: 0, burning: false };
  return { level: at < WARN ? at / WARN : Math.min(1, (END - at) / sec(1.5)), burning: at >= WARN };
}

/**
 * True for a walker on the Diagonal, the ramp included. It is a stretch of the road and not a patch of the map:
 * whoever flies over it is out of the sparks.
 */
export function onDiagonal(e: Enemy): boolean {
  return !e.flying && e.dist >= FIRERUN.from - 0.5 && e.dist <= FIRERUN.to + 0.5;
}

/**
 * Whether this walker is under sparks right now: on the Diagonal while the fire-run burns, or in a patch of them
 * that a boss has breathed on to the road (a zone of kind `sparks`).
 */
export function underSparks(sim: Sim, e: Enemy): boolean {
  if (e.dead || e.flying) return false;
  if (onDiagonal(e) && fireRunBurning(sim)) return true;
  for (const zn of sim.zones) if (zn.kind === 'sparks' && sim.tick < zn.until && (e.x - zn.x) ** 2 + (e.z - zn.z) ** 2 <= zn.r * zn.r) return true;
  return false;
}

/**
 * What sparks do, every tick, to whoever walks under them. A shot aimed at them is lost in the glare if it is
 * Physical (the sim's parry), and the fire takes `singe` of their full health every second, whatever they wear.
 * The one exception has an ember for a heart (`c.ember`, kept alight by its own ability): sparks mend it instead.
 */
export function applySparks(sim: Sim): void {
  const burning = fireRunBurning(sim);
  if (!burning && !sim.zones.some((zn) => zn.kind === 'sparks')) return;
  for (const e of sim.enemies) {
    if (!underSparks(sim, e)) continue;
    e.parryUntil = Math.max(e.parryUntil, sim.tick + 2);
    e.c.sparks = sim.tick + 2;
    if ((e.c.ember ?? 0) > sim.tick) e.hp = Math.min(e.maxHp, e.hp + (e.maxHp * (e.c.mend ?? 0)) / 60);
    else {
      e.hp -= (e.maxHp * FIRERUN.singe) / 60;
      if (e.hp <= 0) sim.kill(e, null);
    }
  }
}

/** A patch of sparks that stays where it is breathed (a boss's doing): a harmless zone, so it has a place and a lifetime. */
export function breatheSparks(sim: Sim, x: number, z: number, radius: number, seconds: number): void {
  sim.addZone('sparks', null, x, z, radius, seconds, 0, 0);
}

/** The middle of the Diagonal, where the drums and the first sparks are announced. */
function middle(sim: Sim): { x: number; z: number } {
  return sim.map.groundRoutes[0]!.points[(FIRERUN.from + FIRERUN.to) >> 1]!;
}

function warn(sim: Sim): void {
  const at = middle(sim);
  sim.emit('stageEventWarn', 'theFireRun', 0, FIRERUN.warn, at.x, at.z);
}

/**
 * The Fire-Run. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from
 * a wave-boundary save sees exactly the same sparks; only a fire-run called out of turn lives in `sim.g`, and that
 * is cleared with the rest of the field when the wave ends.
 */
export const theFireRun: StageEventImpl = {
  tick(sim) {
    const c = called(sim), s = scripted(sim);
    // The drums are heard once, as the run gathers. One called out of turn gives its own (see `trigger`).
    if (c < 0 && s === 0) warn(sim);
    if (now(sim) === WARN) {
      const at = middle(sim);
      sim.emit('stageEvent', 'theFireRun', 0, FIRERUN.burn, at.x, at.z);
    }
    applySparks(sim);
  },
  trigger(sim) {
    // Only Barcelona has a Diagonal for it to come down.
    if (sim.config.world !== 'barcelona') return;
    const at = now(sim);
    if (at >= WARN) {
      // Called while the sparks are already flying: they fly for a whole run more, counted from now.
      sim.g.fireFrom = sim.tick + 1 - WARN;
      return;
    }
    // One already gathering is not called twice.
    if (at >= 0) return;
    sim.g.fireFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Barcelona's stage events, keyed by WorldDef.stageEvent. */
export const barcelonaEvents: Record<string, StageEventImpl> = { theFireRun };
