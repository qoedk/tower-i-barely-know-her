import { CHAIN } from '../../data/bonus/rhodes';
import { ROLE_ORDER } from '../../data/enemies';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const PERIOD = sec(CHAIN.up + CHAIN.warn + CHAIN.down);
const WARN = sec(CHAIN.warn);
const LAND = sec(CHAIN.warn + CHAIN.row);
const END = sec(CHAIN.warn + CHAIN.down);

/** The chain belongs to the harbour that names it: a boss that visits another island brings no galley with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'harbourChain';
}

/**
 * Where the scripted chain stands in the wave being fought: negative while it is taut, then the ticks since the
 * signal ball started down (so `WARN` and above is the chain on the sea bed). The same wave number and start tick
 * always give the same harbour.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < CHAIN.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(CHAIN.up);
}

/** Ticks since a lowering called out of turn began, or -1 when none is running. `chainFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.chainFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/**
 * Ticks since the signal ball started down, from whichever lowering is under way (the scripted one first), or -1
 * while the chain is taut. The view moves the ball, the chain and the galley by this clock alone.
 */
export function chainClock(sim: Sim): number {
  const s = scripted(sim);
  return s >= 0 ? s : called(sim);
}

/** True while the chain lies on the sea bed and the mouth is open. */
export function chainIsDown(sim: Sim): boolean {
  return chainClock(sim) >= WARN;
}

/**
 * How far up the chain is, for the view: 1 taut, falling to 0 over the warning, 0 while the mouth is open, and
 * hauled up again over the last second and a half.
 */
export function chainLevel(sim: Sim): number {
  const at = chainClock(sim), haul = sec(1.5);
  if (at < 0) return 1;
  return at < WARN ? 1 - at / WARN : Math.max(0, 1 - (END - at) / haul);
}

/** The sea stair as the road knows it: the ground route it is on and how far along. */
export function seaStair(sim: Sim): { route: number; dist: number; x: number; z: number } {
  const route = sim.map.routeIndex(undefined, false), r = sim.map.routes[route]!;
  const [x, z] = CHAIN.stair;
  const i = r.points.findIndex((p) => p.x === x && p.z === z);
  return { route, dist: r.cum[Math.max(0, i)]!, x, z };
}

/** Who is in the boat this wave: [kind, how many] for every crew whose wave has come. */
export function crewOf(waveNumber: number): [(typeof ROLE_ORDER)[number], number][] {
  return CHAIN.crew.filter((c) => waveNumber >= c.fromWave).map((c) => [ROLE_ORDER[c.role]!, c.count]);
}

/** The keel touches the steps: the crew comes up onto the road one after another, and is on the road from then on. */
function land(sim: Sim): void {
  const at = seaStair(sim);
  let n = 0;
  for (const [kind, count] of crewOf(sim.waveIndex + 1))
    for (let i = 0; i < count; i++) {
      const e = sim.spawnEnemy(kind, at.route, at.dist);
      e.haltUntil = sim.tick + sec(CHAIN.step * n++);
    }
  sim.emit('fx', 'chainLanding', 0, n, at.x, at.z);
}

function warn(sim: Sim): void {
  const at = seaStair(sim);
  sim.emit('stageEventWarn', 'chain', 0, CHAIN.warn, at.x, at.z);
}

/**
 * The harbour chain. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed
 * from a wave-boundary save sees exactly the same harbour; only a lowering called out of turn lives in `sim.g`,
 * and that is cleared with the rest of the field when the wave ends. A galley still on its way in when the last
 * of a wave falls turns back with the chain: the landing needs a wave to land in.
 */
export const harbourChain: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the ball starts down.
    if (s === 0) warn(sim);
    for (const at of [s, c]) {
      if (at === WARN) sim.emit('stageEvent', 'chain', 0, CHAIN.down);
      if (at === LAND) land(sim);
      if (at === END - 1) sim.emit('fx', 'chainUp', 0, 0, sim.map.monument.x, sim.map.monument.z);
    }
  },
  trigger(sim) {
    if (!home(sim) || sim.phase !== 'wave') return;
    // A lowering already under way is not called twice.
    if (chainClock(sim) >= 0) return;
    sim.g.chainFrom = sim.tick + 1;
    warn(sim);
  },
};

/** The Colossus of Rhodes' stage events, keyed by WorldDef.stageEvent. */
export const rhodesEvents: Record<string, StageEventImpl> = { harbourChain };
