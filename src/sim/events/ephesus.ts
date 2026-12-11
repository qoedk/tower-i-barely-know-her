import { HIGH_WATER } from '../../data/bonus/ephesus';
import type { GameMap } from '../map';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(HIGH_WATER.low + HIGH_WATER.rise + HIGH_WATER.high);
const RISE = sec(HIGH_WATER.rise);
const END = sec(HIGH_WATER.rise + HIGH_WATER.high);

/** The river only belongs to the stage that names it: a boss that visits another island brings no marsh with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'highWater';
}

/**
 * Where the scripted water stands in the wave being fought: negative while the river is in its bed, then the ticks
 * since it began to back up (so `RISE` and above is high water). The same wave number and start tick always give
 * the same river.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < HIGH_WATER.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(HIGH_WATER.low);
}

/** Ticks since a rise called out of turn began, or -1 when none is running. `waterFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.waterFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the water stands over the plank bridges. */
export function waterIsHigh(sim: Sim): boolean {
  return scripted(sim) >= RISE || called(sim) >= RISE;
}

/**
 * How high the water stands, for the view: 0 in its bed, rising to 1 over the warning, 1 while it stands, and
 * going down again over the last second and a half of high water.
 */
export function waterLevel(sim: Sim): number {
  const ebb = sec(1.5);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < RISE ? at / RISE : Math.min(1, (END - at) / ebb));
  return level;
}

/**
 * Where a walker on ground route `route` steps off the bank on to planks: the distance of each bank tile that is
 * followed by a deck, in the order the road meets them.
 */
export function plankHeads(map: GameMap, route: number): number[] {
  const r = map.routes[route]!, out: number[] = [];
  if (r.air) return out;
  for (let i = 0; i + 1 < r.deck.length; i++) if (!r.deck[i] && r.deck[i + 1]) out.push(i);
  return out;
}

/** Who waits for the river: those on foot and without a title. A bee flies over it, and nothing with a title waits. */
export function waits(e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss;
}

/** How far along the road the first in line stands at the bridge whose bank tile is at `head`: just short of the planks. */
export function waitingLine(head: number): number {
  return head + 0.5 - HIGH_WATER.gap;
}

/**
 * Hold everybody who has not yet set foot on the planks, in a line back from each bridge. Given again every tick, so
 * the wait ends with the water. Whoever stands waiting stands in the flood, and stays soaked for `soaked` seconds
 * after walking on.
 */
function holdAtBridges(sim: Sim): void {
  const wet = sim.tick + sec(HIGH_WATER.soaked);
  for (let ri = 0; ri < sim.map.routes.length; ri++) {
    let from = -Infinity;
    for (const head of plankHeads(sim.map, ri)) {
      // Everybody still on the bank: a step carries a walker a little past its place, never on to the planks.
      const first = waitingLine(head), edge = head + 0.5, line: Enemy[] = [];
      for (const e of sim.enemies) if (e.route === ri && waits(e) && e.dist > from && e.dist < edge) line.push(e);
      // Nearest the planks first; the id settles a tie the same way on every run.
      line.sort((a, b) => b.dist - a.dist || a.id - b.id);
      for (let k = 0; k < line.length; k++) {
        const e = line[k]!;
        if (e.dist < first - k * HIGH_WATER.gap - 1e-6) continue;
        e.haltUntil = Math.max(e.haltUntil, sim.tick + 2);
        e.soakedUntil = Math.max(e.soakedUntil, wet);
      }
      from = edge;
    }
  }
}

/** The warning and the rise are announced at the first plank bridge. */
function at(sim: Sim): { x: number; z: number } {
  const b = sim.map.bridges[0];
  return b ? { x: b.ax, z: (b.az + b.bz) / 2 } : sim.map.monument;
}

function warn(sim: Sim): void {
  const p = at(sim);
  sim.emit('stageEventWarn', 'highWater', 0, HIGH_WATER.rise, p.x, p.z);
}

/**
 * High Water. Its rhythm is derived from the wave number and the wave's start tick alone, so a run resumed from a
 * wave-boundary save sees exactly the same river; only a rise called out of turn lives in `sim.g`, and that is
 * cleared with the rest of the field when the wave ends.
 *
 * While the water stands over the planks nobody on foot sets out across them: each waits on the bank, a short step
 * behind the one in front, soaked to the knees, and all of them cross together when the planks show again. Whoever
 * is already on a bridge finishes the crossing. Nothing is done to the towers.
 */
export const highWater: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the river starts to back up.
    if (s === 0) warn(sim);
    if (s === RISE || c === RISE) {
      const p = at(sim);
      sim.emit('stageEvent', 'highWater', 0, HIGH_WATER.high, p.x, p.z);
    }
    if (s >= RISE || c >= RISE) {
      sim.g.waterOn = 1;
      holdAtBridges(sim);
      return;
    }
    if (!sim.g.waterOn) return;
    sim.g.waterOn = 0;
    const p = at(sim);
    sim.emit('fx', 'waterFalls', 0, 0, p.x, p.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (waterIsHigh(sim)) {
      // Called while the water already stands: it stands for a whole high water more, counted from now.
      sim.g.waterFrom = sim.tick + 1 - RISE;
      return;
    }
    // A rise already on its way is not called twice.
    if (waterLevel(sim) > 0) return;
    sim.g.waterFrom = sim.tick + 1;
    warn(sim);
  },
};

/** The Temple of Artemis's stage events, keyed by WorldDef.stageEvent. */
export const ephesusEvents: Record<string, StageEventImpl> = { highWater };
