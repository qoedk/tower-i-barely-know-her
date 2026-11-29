import { LESSONS, lessonPart, type LessonDef, type LessonPart, type LessonPartNo, type LessonStatus, type LessonStep, type Tile } from '../data/lessons';
import { TARGETING, type TowerId } from '../data/types';
import type { Sim } from '../sim/sim';
import type { Enemy, Tower } from '../sim/types';

/**
 * The Training Ground's lessons as a small state machine, in the manner of tutorial.ts: it only ever watches.
 * `lessonAdvance` is handed what the yard looks like now and what has just happened, and ticks steps off.
 * Pure: no DOM, no clock of its own, so the unit tests can drive it with plain objects.
 */
export interface LessonProgress {
  id: string;
  /** Which of the lesson's parts this is (1 when the lesson has only the one). */
  part: LessonPartNo;
  /** One flag per step. `have`, `near`, `reach` and `mixed` steps follow the yard (sell the tower and the tick goes); the rest stay ticked. */
  met: boolean[];
  /** What each measuring step has counted so far: kills, damage, tiles of road, enemies under one stone (0 elsewhere). */
  counts: number[];
  /** A step's own note between two looks: the health last seen, the modes already tried, when it began. */
  mem: number[];
  done: boolean;
}

type ViewTower = Pick<Tower, 'def' | 'tier' | 'power' | 'high' | 'nearWater' | 'auraRate' | 'x' | 'z'> & Partial<Pick<Tower, 'dealt' | 'targeting'>>;
type ViewEnemy = Pick<Enemy, 'dead' | 'slows' | 'burnUntil' | 'sunderUntil' | 'soakedUntil' | 'markedUntil'> & Partial<Pick<Enemy, 'boss' | 'hp' | 'vulnUntil' | 'vulnMul'>>;

/** The little of the simulation a lesson looks at. A `Sim` fits; `lessonView` adds what has to be worked out. */
export interface LessonView {
  tick: number;
  towers: readonly ViewTower[];
  enemies: readonly ViewEnemy[];
  /** Tiles of road inside a tower's range as it stands. Absent in the plainest tests, where it counts as none. */
  reach?(tower: ViewTower): number;
}

export interface LessonEvent { type: string; s?: string; v?: number }

/** Tiles of road within a tower's range right now (high ground, tiers and auras included). */
export function roadInReach(sim: Sim, tower: Tower): number {
  const r2 = sim.towerRange(tower, tower.stats.range ?? tower.stats.aura ?? 0) ** 2;
  let n = 0;
  for (const tl of sim.map.tiles) if (tl.type === 'PATH' && (tl.x - tower.cx) ** 2 + (tl.z - tower.cz) ** 2 <= r2) n++;
  return n;
}

/** A simulation as a lesson sees it. */
export function lessonView(sim: Sim): LessonView {
  return { tick: sim.tick, towers: sim.towers, enemies: sim.enemies, reach: (tw) => roadInReach(sim, tw as Tower) };
}

export function lessonStart(def: LessonDef, part: LessonPartNo = 1): LessonProgress {
  const steps = (lessonPart(def, part) ?? def).steps;
  return { id: def.id, part, met: steps.map(() => false), counts: steps.map(() => 0), mem: steps.map(() => 0), done: false };
}

/** The part a progress record is following. */
export const partOf = (def: LessonDef, p: Pick<LessonProgress, 'part'>): LessonPart => lessonPart(def, p.part) ?? def;

const STATUS: Record<LessonStatus, (e: ViewEnemy, tick: number) => boolean> = {
  slowed: (e, tick) => e.slows.some((s) => s.until > tick && s.pct > 0),
  burning: (e, tick) => tick < e.burnUntil,
  sundered: (e, tick) => tick < e.sunderUntil,
  soaked: (e, tick) => tick < e.soakedUntil,
  marked: (e, tick) => tick < e.markedUntil,
};

type Have = Extract<LessonStep, { kind: 'have' }>;
const onTile = (tw: ViewTower, tile: Tile): boolean => tw.x === tile[0] && tw.z === tile[1];

function fits(tw: ViewTower, step: Have): boolean {
  if (step.tower && tw.def !== step.tower) return false;
  if (step.on && step.tile && !onTile(tw, step.tile)) return false;
  if (step.high && !tw.high) return false;
  if (step.water && !tw.nearWater) return false;
  if (step.tier !== undefined && tw.tier < step.tier) return false;
  if (step.power && (step.power === 'any' ? !tw.power : tw.power !== step.power)) return false;
  return true;
}

/** A boss that is open to damage right now: kneeling, in pieces, whatever its own word for it is. */
const open = (e: ViewEnemy, tick: number): boolean => !e.dead && !!e.boss && tick < (e.vulnUntil ?? 0) && (e.vulnMul ?? 1) > 1;

const ringing = (view: LessonView): number => view.towers.filter((tw) => tw.def !== 'bell' && tw.auraRate > 0).length;
const dealtBy = (view: LessonView, tower: TowerId, at?: Tile[]): number =>
  view.towers.reduce((n, tw) => (tw.def === tower && (!at || at.some((tile) => onTile(tw, tile))) ? n + (tw.dealt ?? 0) : n), 0);
const bestReach = (view: LessonView, tower: TowerId): number =>
  view.towers.reduce((n, tw) => (tw.def === tower ? Math.max(n, view.reach?.(tw) ?? 0) : n), 0);
/** The most enemies any one stone landed on: the hits that came straight before each impact. */
function bestSplash(events: readonly LessonEvent[]): number {
  let run = 0, best = 0;
  for (const e of events) {
    if (e.type === 'hit') run++;
    else if (e.type === 'fx' && e.s === 'stoneImpact') { best = Math.max(best, run); run = 0; }
    else if (e.type !== 'enemyDied' && e.type !== 'status' && e.type !== 'coins') run = 0;
  }
  return best;
}
const bits = (n: number): number => { let c = 0; for (let v = n; v; v >>= 1) c += v & 1; return c; };
/** One bit per targeting mode, by its place in the game's own list, however long that list is in this build. */
const modeBit = (mode: string): number => 1 << Math.max(0, (TARGETING as readonly string[]).indexOf(mode));

/**
 * Advance a lesson by what the yard shows and what has just happened. Returns the same object when nothing
 * changed. Steps may be met in any order, except that the steps which measure the towers' work (`down`, `dealt`,
 * `splash`, `window`, `used`) only start once every step before them is met: the result has to be this
 * placement's doing, not something that happened earlier.
 */
export function lessonAdvance(def: LessonDef, was: LessonProgress, view: LessonView, events: readonly LessonEvent[]): LessonProgress {
  if (was.done) return was;
  const steps = partOf(def, was).steps;
  const met = [...was.met], counts = [...was.counts], mem = [...was.mem];
  steps.forEach((step, i) => {
    const ready = met.slice(0, i).every(Boolean);
    switch (step.kind) {
      case 'have': met[i] = view.towers.some((tw) => fits(tw, step)); break;
      case 'near': counts[i] = ringing(view); met[i] = counts[i]! >= (step.n ?? 1); break;
      case 'reach': counts[i] = bestReach(view, step.tower); met[i] = counts[i]! >= step.n; break;
      case 'mixed': {
        counts[i] = new Set(view.towers.map((tw) => tw.targeting ?? 'first')).size;
        met[i] = view.towers.length >= step.towers && counts[i]! >= step.modes;
        break;
      }
      case 'status': met[i] = met[i]! || view.enemies.some((e) => !e.dead && STATUS[step.status](e, view.tick)); break;
      case 'event': met[i] = met[i]! || events.some((e) => e.type === step.type && (step.s === undefined || e.s === step.s) && (step.min === undefined || (e.v ?? 0) >= step.min)); break;
      case 'modes': {
        // The modes one tower has been through; a tower fresh from the box counts as one already.
        for (const tw of view.towers) mem[i] = mem[i]! | modeBit(tw.targeting ?? 'first');
        counts[i] = bits(mem[i]!);
        met[i] = met[i]! || counts[i]! >= step.n;
        break;
      }
      case 'down':
        if (!met[i] && ready) {
          counts[i] = counts[i]! + events.filter((e) => e.type === 'enemyDied' && e.s === step.role).length;
          met[i] = counts[i]! >= step.n;
        }
        break;
      case 'dealt': {
        // Measured from the moment the steps before it were met: `mem` holds one more than the total at that moment.
        const total = dealtBy(view, step.tower, step.at);
        if (met[i]) break;
        if (!ready || total + 1 < mem[i]!) { mem[i] = 0; counts[i] = 0; break; }
        if (mem[i] === 0) mem[i] = total + 1;
        counts[i] = Math.floor(total + 1 - mem[i]!);
        met[i] = counts[i]! >= step.n;
        break;
      }
      case 'splash':
        if (!met[i] && ready) {
          counts[i] = Math.max(counts[i]!, bestSplash(events));
          met[i] = counts[i]! >= step.n;
        }
        break;
      case 'window': {
        if (met[i]) break;
        const boss = view.enemies.find((e) => !e.dead && e.boss);
        // `mem` is the health it had at the last look, plus one (0 when nobody was there): what it has lost since
        // counts if it is open now.
        if (boss && ready && open(boss, view.tick)) {
          if (mem[i]! > 0) counts[i] = Math.floor(counts[i]! + Math.max(0, mem[i]! - 1 - (boss.hp ?? 0)));
          met[i] = counts[i]! >= step.n || events.some((e) => e.type === 'powerUsed');
        }
        mem[i] = boss ? (boss.hp ?? 0) + 1 : 0;
        break;
      }
      case 'used': {
        if (met[i] || !ready) break;
        // ACTIVE: the moment it is unleashed. ALWAYS ON: once it has been standing there at work for a while.
        const on = view.towers.some((tw) => tw.power === 'alwaysOn');
        if (!on) mem[i] = 0;
        else if (mem[i] === 0) mem[i] = view.tick + 1;
        counts[i] = on ? Math.floor((view.tick + 1 - mem[i]!) / 60) : 0;
        met[i] = events.some((e) => e.type === 'powerUsed') || (on && counts[i]! >= step.seconds);
        break;
      }
    }
  });
  const same = met.every((m, i) => m === was.met[i]) && counts.every((c, i) => c === was.counts[i]) && mem.every((c, i) => c === was.mem[i]);
  return same ? was : { id: was.id, part: was.part, met, counts, mem, done: met.every(Boolean) };
}

export interface LessonHint { tower: TowerId; x: number; z: number }

/**
 * Where the lesson would like the next tower: the first `have` step that is not yet met and names a tile.
 * Null when there is nothing left to place, or when that tile is already taken by something else.
 */
export function lessonHint(def: LessonDef, p: LessonProgress, view: LessonView): LessonHint | null {
  if (p.done) return null;
  const steps = partOf(def, p).steps;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (step.kind !== 'have' || p.met[i] || !step.tile || !step.tower) continue;
    const [x, z] = step.tile;
    return view.towers.some((tw) => tw.x === x && tw.z === z) ? null : { tower: step.tower, x, z };
  }
  return null;
}

/** The lesson after this one in the tour that is not finished yet, wrapping round; null when all are. */
export function nextLesson(after: string | null, finished: readonly string[]): LessonDef | null {
  const at = after ? LESSONS.findIndex((l) => l.id === after) : -1;
  for (let n = 1; n <= LESSONS.length; n++) {
    const l = LESSONS[(at + n + LESSONS.length) % LESSONS.length]!;
    if (!finished.includes(l.id)) return l;
  }
  return null;
}
