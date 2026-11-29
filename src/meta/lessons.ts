import { LESSONS, type LessonDef, type LessonStatus, type LessonStep } from '../data/lessons';
import type { Enemy, Tower } from '../sim/types';

/**
 * The Training Ground's lessons as a small state machine, in the manner of tutorial.ts: it only ever watches.
 * `lessonAdvance` is handed what the yard looks like now and what has just happened, and ticks steps off.
 * Pure: no DOM, no clock of its own, so the unit tests can drive it with plain objects.
 */
export interface LessonProgress {
  id: string;
  /** One flag per step. `have` and `near` steps follow the yard (sell the tower and the tick goes); the rest stay ticked. */
  met: boolean[];
  /** Kills counted so far for each `down` step (0 elsewhere). */
  counts: number[];
  done: boolean;
}

/** The little of the simulation a lesson looks at. A `Sim` fits. */
export interface LessonView {
  tick: number;
  towers: readonly Pick<Tower, 'def' | 'tier' | 'power' | 'high' | 'nearWater' | 'auraRate' | 'x' | 'z'>[];
  enemies: readonly Pick<Enemy, 'dead' | 'slows' | 'burnUntil' | 'sunderUntil' | 'soakedUntil' | 'markedUntil'>[];
}

export interface LessonEvent { type: string; s?: string }

export function lessonStart(def: LessonDef): LessonProgress {
  return { id: def.id, met: def.steps.map(() => false), counts: def.steps.map(() => 0), done: false };
}

const STATUS: Record<LessonStatus, (e: LessonView['enemies'][number], tick: number) => boolean> = {
  slowed: (e, tick) => e.slows.some((s) => s.until > tick && s.pct > 0),
  burning: (e, tick) => tick < e.burnUntil,
  sundered: (e, tick) => tick < e.sunderUntil,
  soaked: (e, tick) => tick < e.soakedUntil,
  marked: (e, tick) => tick < e.markedUntil,
};

type Have = Extract<LessonStep, { kind: 'have' }>;

function fits(tw: LessonView['towers'][number], step: Have): boolean {
  if (step.tower && tw.def !== step.tower) return false;
  if (step.high && !tw.high) return false;
  if (step.water && !tw.nearWater) return false;
  if (step.tier !== undefined && tw.tier < step.tier) return false;
  if (step.power && (step.power === 'any' ? !tw.power : tw.power !== step.power)) return false;
  return true;
}

function holds(step: LessonStep, view: LessonView): boolean {
  switch (step.kind) {
    case 'have': return view.towers.some((tw) => fits(tw, step));
    case 'near': return view.towers.some((tw) => tw.def !== 'bell' && tw.auraRate > 0);
    case 'status': return view.enemies.some((e) => !e.dead && STATUS[step.status](e, view.tick));
    default: return false;
  }
}

/**
 * Advance a lesson by what the yard shows and what has just happened. Returns the same object when nothing
 * changed. Steps may be met in any order, except that a `down` step only starts counting once every step
 * before it is met: the kill has to be the tower's doing, not something that happened earlier.
 */
export function lessonAdvance(def: LessonDef, was: LessonProgress, view: LessonView, events: readonly LessonEvent[]): LessonProgress {
  if (was.done) return was;
  const met = [...was.met], counts = [...was.counts];
  def.steps.forEach((step, i) => {
    if (step.kind === 'have' || step.kind === 'near') met[i] = holds(step, view);
    else if (step.kind === 'status') met[i] = met[i]! || holds(step, view);
    else if (step.kind === 'event') met[i] = met[i]! || events.some((e) => e.type === step.type && (step.s === undefined || e.s === step.s));
    else if (!met[i] && met.slice(0, i).every(Boolean)) {
      counts[i] = counts[i]! + events.filter((e) => e.type === 'enemyDied' && e.s === step.role).length;
      met[i] = counts[i]! >= step.n;
    }
  });
  const same = met.every((m, i) => m === was.met[i]) && counts.every((c, i) => c === was.counts[i]);
  return same ? was : { id: was.id, met, counts, done: met.every(Boolean) };
}

/**
 * Where the lesson would like the next tower: the first `have` step that is not yet met and names a tile.
 * Null when there is nothing left to place, or when that tile is already taken by something else.
 */
export function lessonHint(def: LessonDef, p: LessonProgress, view: LessonView): { tower: NonNullable<Have['tower']>; x: number; z: number } | null {
  if (p.done) return null;
  for (let i = 0; i < def.steps.length; i++) {
    const step = def.steps[i]!;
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
