import type { PowerChoice, Role, Toughness, TowerId } from './types';

/**
 * The Training Ground's tour: one lesson per tower, then a few on how they work together. Each lesson says why
 * (strings under `training.lesson.<id>`), sends the matching enemies down the road, points at a tile, and is
 * finished when every step has been seen to happen. Nothing here blocks anything: the steps only watch.
 * A lesson starts with an empty yard (so what happens next is plainly the new tower's doing) unless it is
 * marked `keep`: the last three are about towers already standing.
 *
 * A step is one of:
 *   have    a tower of this kind stands in the yard (optionally on HIGH ground, beside water, at a tier, with a
 *           superpower). `tile` is where the lesson suggests putting it; any tile will do.
 *   near    a Bell Tower is ringing over at least one other tower
 *   status  some enemy on the road has this status right now
 *   down    `n` enemies of this role have fallen since the steps before it were met
 *   event   the simulation reported this (an upgrade, a superpower chosen or used, a sale, a rewind)
 */
export type LessonStatus = 'slowed' | 'burning' | 'sundered' | 'soaked' | 'marked';

export type LessonStep =
  | { kind: 'have'; tower?: TowerId; tile?: [number, number]; high?: boolean; water?: boolean; tier?: number; power?: PowerChoice | 'any' }
  | { kind: 'near' }
  | { kind: 'status'; status: LessonStatus }
  | { kind: 'down'; role: Role; n: number }
  | { kind: 'event'; type: 'towerUpgraded' | 'powerChosen' | 'powerUsed' | 'towerSold' | 'fx'; s?: string };

export interface LessonDef {
  id: string;
  group: 'tower' | 'together';
  /** The tower the lesson is about, for its icon in the list. */
  tower?: TowerId;
  /** Who marches while the lesson runs, and how sturdy they are. */
  roles: Role[];
  toughness: Toughness;
  /** Leave the towers already in the yard where they are when the lesson starts. */
  keep?: boolean;
  steps: LessonStep[];
}

const ALL: Role[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'];

export const LESSONS: LessonDef[] = [
  // ── one per tower, in tower bar order ──
  { id: 'archer', group: 'tower', tower: 'archer', roles: ['runner', 'flyer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'flyer', n: 1 }] },
  { id: 'catapult', group: 'tower', tower: 'catapult', roles: ['runner', 'soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'catapult', tile: [10, 7] }, { kind: 'down', role: 'runner', n: 3 }] },
  { id: 'frost', group: 'tower', tower: 'frost', roles: ['soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'frost', tile: [4, 6] }, { kind: 'status', status: 'slowed' }] },
  { id: 'storm', group: 'tower', tower: 'storm', roles: ['runner'], toughness: 'normal', steps: [{ kind: 'have', tower: 'storm', tile: [12, 6] }, { kind: 'down', role: 'runner', n: 4 }] },
  { id: 'sun', group: 'tower', tower: 'sun', roles: ['brute'], toughness: 'normal', steps: [{ kind: 'have', tower: 'sun', tile: [15, 7] }, { kind: 'status', status: 'burning' }, { kind: 'down', role: 'brute', n: 1 }] },
  { id: 'arcane', group: 'tower', tower: 'arcane', roles: ['shieldbearer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'arcane', tile: [13, 10] }, { kind: 'status', status: 'sundered' }, { kind: 'down', role: 'shieldbearer', n: 1 }] },
  { id: 'bell', group: 'tower', tower: 'bell', roles: ['soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'bell', tile: [6, 6] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'near' }] },
  { id: 'tide', group: 'tower', tower: 'tide', roles: ['runner', 'soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'tide', tile: [5, 10], water: true }, { kind: 'status', status: 'soaked' }] },
  { id: 'hourglass', group: 'tower', tower: 'hourglass', roles: ['soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'hourglass', tile: [14, 4] }, { kind: 'event', type: 'fx', s: 'rewind' }] },
  { id: 'crane', group: 'tower', tower: 'crane', roles: ['flyer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'crane', tile: [11, 3] }, { kind: 'status', status: 'marked' }, { kind: 'down', role: 'flyer', n: 3 }] },
  // ── working together ──
  { id: 'slow', group: 'together', tower: 'frost', roles: ['soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'frost', tile: [4, 6] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'soldier', n: 3 }] },
  { id: 'air', group: 'together', tower: 'crane', roles: ['flyer'], toughness: 'tough', steps: [{ kind: 'have', tower: 'crane', tile: [11, 3] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'flyer', n: 5 }] },
  { id: 'armour', group: 'together', tower: 'arcane', roles: ['shieldbearer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'arcane', tile: [13, 10] }, { kind: 'have', tower: 'archer', tile: [12, 10] }, { kind: 'status', status: 'sundered' }, { kind: 'down', role: 'shieldbearer', n: 2 }] },
  { id: 'high', group: 'together', tower: 'archer', roles: ['soldier', 'flyer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'archer', tile: [8, 4], high: true }, { kind: 'down', role: 'soldier', n: 2 }] },
  { id: 'fork', group: 'together', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'have' }, { kind: 'event', type: 'towerUpgraded' }, { kind: 'have', tier: 4 }, { kind: 'event', type: 'powerChosen' }] },
  { id: 'power', group: 'together', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'have', power: 'active' }, { kind: 'event', type: 'powerUsed' }] },
  { id: 'sell', group: 'together', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'event', type: 'towerSold' }] },
];

export const LESSON_IDS: string[] = LESSONS.map((l) => l.id);
export const lessonById = (id: string): LessonDef | undefined => LESSONS.find((l) => l.id === id);
