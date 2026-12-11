import { HOISTS } from '../../data/bonus/halicarnassus';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const PERIOD = sec(HOISTS.calm + HOISTS.warn + HOISTS.down);
const WARN = sec(HOISTS.warn);
const END = sec(HOISTS.warn + HOISTS.down);
/** How long the block takes to go back up once its time on the road is over. Only the view cares. */
const LIFT = sec(1.5);

/** The hoists only belong to the stage that names them: a boss that visits another island brings none with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'theHoists';
}

/**
 * Where the scripted work stands in the wave being fought: negative while every block hangs still, then the ticks
 * since one began to come down (so `WARN` and above is a block on the road, and `END` and above is one going back
 * up). The same wave number and start tick always give the same hoist, so a run resumed from a wave-boundary save
 * sees exactly the same blocks.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < HOISTS.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(HOISTS.calm);
}

/** Which hoist the scripted turn belongs to: each in order, a different one first every wave. */
function scriptedHoist(sim: Sim): number {
  return (sim.waveIndex + Math.floor((sim.tick - sim.waveStartTick) / PERIOD)) % HOISTS.landings.length;
}

/** Ticks since a block called out of turn began to come down, or -1 when none is. `hoistFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.hoistFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END + LIFT ? sim.tick + 1 - from : -1;
}

/**
 * The hoist at work and how far down its block is, for the view: 0 hanging, falling to 1 over the warning, 1 while
 * it stands on the road, and back to 0 as it is hauled up. Null while all three hang still.
 */
export function hoistAtWork(sim: Sim): { hoist: number; level: number } | null {
  const s = scripted(sim), c = called(sim);
  const at = c >= 0 ? c : s, hoist = c >= 0 ? (sim.g.hoistAt ?? 0) : scriptedHoist(sim);
  if (at < 0 || at >= END + LIFT) return null;
  return { hoist, level: at < WARN ? at / WARN : at < END ? 1 : 1 - (at - END) / LIFT };
}

/** The hoist whose block stands on the road just now, or -1. */
export function blockDown(sim: Sim): number {
  const c = called(sim);
  if (c >= WARN && c < END) return sim.g.hoistAt ?? 0;
  const s = scripted(sim);
  return s >= WARN && s < END ? scriptedHoist(sim) : -1;
}

/** How far along the road a hoist's landing is. The road is one tile a step, so that is the landing tile's index. */
export function landingDist(sim: Sim, hoist: number): number {
  const [x, z] = HOISTS.landings[hoist]!;
  return sim.map.groundRoutes[0]!.points.findIndex((p) => p.x === x && p.z === z);
}

function announce(sim: Sim, type: 'stageEventWarn' | 'stageEvent', hoist: number, seconds: number): void {
  const [x, z] = HOISTS.landings[hoist]!;
  sim.emit(type, 'theHoists', hoist, seconds, x, z);
}

/**
 * The Masons' Hoists. While a block stands on the road nobody on foot gets past it: walkers who come up behind it
 * wait there, bunched, until it lifts, and then they all come on at once. Whoever was already under it or beyond it
 * walks on, flyers pass over the top, and a boss puts its shoulder to the block and loses `shoulder` of its pace.
 *
 * The rhythm is derived from the wave number and the wave's start tick alone; only a block called out of turn lives
 * in `sim.g`, and that is cleared with the rest of the field when the wave ends.
 */
export const theHoists: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the block starts down; a called one gave its own.
    if (s === 0) announce(sim, 'stageEventWarn', scriptedHoist(sim), HOISTS.warn);
    if (s === WARN) announce(sim, 'stageEvent', scriptedHoist(sim), HOISTS.down);
    if (c === WARN) announce(sim, 'stageEvent', sim.g.hoistAt ?? 0, HOISTS.down);
    if (s === END || c === END) {
      const [x, z] = HOISTS.landings[c === END ? (sim.g.hoistAt ?? 0) : scriptedHoist(sim)]!;
      sim.emit('fx', 'hoistUp', 0, 0, x, z);
    }
    const down = blockDown(sim);
    if (down < 0) return;
    const at = landingDist(sim, down), route = sim.map.routeIndex(undefined, false);
    if (at < 0) return;
    for (const e of sim.enemies) {
      if (e.dead || e.flying || e.route !== route || e.dist < at - HOISTS.wait) continue;
      if (e.boss) {
        if (e.dist <= at + HOISTS.clear) sim.holdSlow(e, 'hoist', HOISTS.shoulder);
      } else if (e.dist <= at - HOISTS.clear) e.haltUntil = Math.max(e.haltUntil, sim.tick + 2);
    }
  },
  trigger(sim) {
    if (!home(sim) || hoistAtWork(sim)) return;
    // Called out of turn: the hoist nearest the front of the march goes to work, or the first if the road is empty.
    let lead = -1;
    for (const e of sim.enemies) if (!e.dead && !e.flying) lead = Math.max(lead, e.dist);
    let pick = 0;
    for (let i = 0; i < HOISTS.landings.length; i++) if (landingDist(sim, i) >= lead + 1) { pick = i; break; }
    sim.g.hoistAt = pick;
    sim.g.hoistFrom = sim.tick + 1;
    announce(sim, 'stageEventWarn', pick, HOISTS.warn);
  },
};

/** The Mausoleum's stage events, keyed by WorldDef.stageEvent. */
export const halicarnassusEvents: Record<string, StageEventImpl> = { theHoists };
