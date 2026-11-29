import type { PowerChoice, Role, Toughness, TowerId } from '../types';

/**
 * The Training Ground's lessons (v1.1, grown in v1.3). Every lesson says why (strings under `training.lesson.<id>`,
 * `training.place.<id>` and `training.grow`), sends the matching enemies down the road, points at tiles, and is
 * finished when every step has been seen to happen. Nothing here blocks anything: the steps only watch.
 *
 * A tower's lesson comes in three parts, each a list of steps of its own:
 *   1  What it does      the lesson as it always was. This part alone makes the lesson "learned".
 *   2  Where to put it   one or two placement ideas on marked tiles, each finished by a measured result.
 *   3  Growing it        the four upgrades one at a time, the fork, the superpower in use (built by `growPart`).
 * Parts 2 and 3 are optional: they are kept as stars and nobody is walked through them.
 *
 * A part starts with an empty yard (so what happens next is plainly the new tower's doing) unless it is marked
 * `keep`. Every threshold a step measures against is in this file.
 *
 * A step is one of:
 *   have    a tower of this kind stands in the yard (optionally on HIGH ground, beside water, at a tier, with a
 *           superpower). `tile` is where the lesson suggests putting it; any tile will do, unless `on` is set,
 *           which asks for that very tile (part 2 is about where).
 *   near    a Bell Tower is ringing over at least `n` other towers (1 if absent)
 *   status  some enemy on the road has this status right now
 *   down    `n` enemies of this role have fallen since the steps before it were met
 *   event   the simulation reported this (an upgrade, a superpower chosen or used, a sale, a rewind, a boss's
 *           charge cancelled); `min` asks for the event's number to be at least that (the third link of a chain)
 *   dealt   towers of this kind have dealt `n` damage; with `at`, only those standing on one of these tiles count
 *   reach   a tower of this kind has `n` tiles of road inside its range (`was` is what the part 1 tile sees)
 *   splash  one Catapult stone has landed on `n` enemies at once
 *   modes   one tower has been set to `n` different targets, one after another
 *   mixed   at least `towers` towers stand, holding at least `modes` different targets between them
 *   window  a boss has taken `n` damage while it was open to it (kneeling, in pieces), or a superpower was
 *           unleashed during such a moment
 *   used    an ACTIVE superpower has been unleashed, or an ALWAYS ON one has been at work for `seconds`
 */
export type LessonStatus = 'slowed' | 'burning' | 'sundered' | 'soaked' | 'marked';
export type Tile = [number, number];

export type LessonStep =
  | { kind: 'have'; tower?: TowerId; tile?: Tile; on?: boolean; high?: boolean; water?: boolean; tier?: number; power?: PowerChoice | 'any' }
  | { kind: 'near'; n?: number }
  | { kind: 'status'; status: LessonStatus }
  | { kind: 'down'; role: Role; n: number }
  | { kind: 'event'; type: 'towerUpgraded' | 'powerChosen' | 'powerUsed' | 'towerSold' | 'fx' | 'bossAbility'; s?: string; min?: number }
  | { kind: 'dealt'; tower: TowerId; n: number; at?: Tile[] }
  | { kind: 'reach'; tower: TowerId; n: number; was: number }
  | { kind: 'splash'; n: number }
  | { kind: 'modes'; n: number }
  | { kind: 'mixed'; towers: number; modes: number }
  | { kind: 'window'; n: number }
  | { kind: 'used'; seconds: number };

/** A stretch of road a part 2 idea is about, outlined on the island with a word: the kill zone, the bend, the straight. */
export interface LessonZone { label: 'killzone' | 'bend' | 'straight'; tiles: Tile[] }

export type LessonPartNo = 1 | 2 | 3;
export const LESSON_PARTS: readonly LessonPartNo[] = [1, 2, 3];

export interface LessonPart {
  /** Who marches while the part runs, and how sturdy they are. May be nobody when a boss is the lesson. */
  roles: Role[];
  toughness: Toughness;
  /** Leave the towers already in the yard where they are when the part starts. */
  keep?: boolean;
  /** A boss from the practice roster, sent as the part starts and again whenever it has left. */
  boss?: string;
  zone?: LessonZone;
  steps: LessonStep[];
}

export type LessonSection = 'tower' | 'combo' | 'boss' | 'command';
export const LESSON_SECTIONS: readonly LessonSection[] = ['tower', 'combo', 'boss', 'command'];

export interface LessonDef extends LessonPart {
  id: string;
  section: LessonSection;
  /** The tower the lesson is about, for its icon in the list. */
  tower?: TowerId;
  /** Part 2, "Where to put it" (tower lessons only). */
  place?: LessonPart;
  /** Part 3, "Growing it" (tower lessons only). */
  grow?: LessonPart;
}

const ALL: Role[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'];
const row = (z: number, from: number, to: number): Tile[] => Array.from({ length: to - from + 1 }, (_, i) => [from + i, z] as Tile);

/** How long an ALWAYS ON superpower has to be seen at work before part 3 calls it used. */
export const GROW = { seenSeconds: 5 };

/**
 * Part 3 for a tower, on the tile part 1 suggested: build it, take the four upgrades one at a time, choose at the
 * fork, use the superpower. Sturdy company, so there is always somebody on the road to try it on.
 */
function growPart(tower: TowerId, tile: Tile, roles: Role[], water = false): LessonPart {
  return {
    roles, toughness: 'tough',
    steps: [
      { kind: 'have', tower, tile, ...(water ? { water: true } : {}) },
      { kind: 'have', tower, tier: 1 }, { kind: 'have', tower, tier: 2 }, { kind: 'have', tower, tier: 3 }, { kind: 'have', tower, tier: 4 },
      { kind: 'have', tower, power: 'any' },
      { kind: 'used', seconds: GROW.seenSeconds },
    ],
  };
}

/** The stats part 3 shows changing under the lesson, per tower: keys of the tower's `Stats`, labelled in the strings. */
export const GROW_MEASURES: Record<TowerId, string[]> = {
  archer: ['damage', 'range', 'arrows'],
  catapult: ['damage', 'range', 'radius'],
  frost: ['slow', 'damage', 'range'],
  storm: ['damage', 'chains', 'range'],
  sun: ['dpsMax', 'beams', 'range'],
  arcane: ['damage', 'sunder', 'range'],
  bell: ['rate', 'aura'],
  tide: ['damage', 'push', 'interval'],
  hourglass: ['interval', 'rewind', 'targets'],
  crane: ['damage', 'cranes', 'range'],
};
/** Which of those are fractions shown as a percentage, and which are seconds. */
export const MEASURE_UNIT: Record<string, 'percent' | 'seconds' | 'tiles' | undefined> = {
  slow: 'percent', rate: 'percent', interval: 'seconds', sunder: 'seconds', range: 'tiles', aura: 'tiles', radius: 'tiles', push: 'tiles', rewind: 'tiles',
};

const BEND: LessonZone = { label: 'bend', tiles: [[14, 9], [15, 9], [16, 9], [16, 8], [16, 7]] };

export const LESSONS: LessonDef[] = [
  // ── one per tower, in tower bar order ──
  {
    id: 'archer', section: 'tower', tower: 'archer', roles: ['runner', 'flyer'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'flyer', n: 1 }],
    // The perch sees the middle pass and the last stretch at once; the inside of the east bend sees them coming and going.
    place: {
      roles: ['soldier', 'flyer'], toughness: 'normal', zone: { label: 'bend', tiles: [[14, 5], [15, 5], [16, 5], [16, 6], [16, 7]] },
      steps: [
        { kind: 'have', tower: 'archer', tile: [8, 4], high: true, on: true }, { kind: 'reach', tower: 'archer', n: 14, was: 10 },
        { kind: 'have', tower: 'archer', tile: [15, 6], on: true }, { kind: 'dealt', tower: 'archer', at: [[15, 6]], n: 120 },
      ],
    },
    grow: growPart('archer', [5, 6], ['soldier', 'flyer']),
  },
  {
    id: 'catapult', section: 'tower', tower: 'catapult', roles: ['runner', 'soldier'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'catapult', tile: [10, 7] }, { kind: 'down', role: 'runner', n: 3 }],
    // Between two straights, with nobody flying over: every stone has a crowd to land on.
    place: {
      roles: ['runner', 'soldier'], toughness: 'normal', zone: { label: 'straight', tiles: row(9, 8, 15) },
      steps: [{ kind: 'have', tower: 'catapult', tile: [11, 6], on: true }, { kind: 'splash', n: 2 }, { kind: 'dealt', tower: 'catapult', at: [[11, 6]], n: 300 }],
    },
    grow: growPart('catapult', [10, 7], ['runner', 'soldier']),
  },
  {
    id: 'frost', section: 'tower', tower: 'frost', roles: ['soldier'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'frost', tile: [4, 6] }, { kind: 'status', status: 'slowed' }],
    // At the start of the kill zone: whoever it slows spends the whole zone under the Archers.
    place: {
      roles: ['soldier'], toughness: 'tough', zone: { label: 'killzone', tiles: row(9, 4, 10) },
      steps: [
        { kind: 'have', tower: 'frost', tile: [5, 8], on: true }, { kind: 'have', tower: 'archer', tile: [7, 8], on: true },
        { kind: 'have', tower: 'archer', tile: [8, 10], on: true }, { kind: 'status', status: 'slowed' }, { kind: 'dealt', tower: 'archer', n: 400 },
      ],
    },
    grow: growPart('frost', [4, 6], ['soldier']),
  },
  {
    id: 'storm', section: 'tower', tower: 'storm', roles: ['runner'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'storm', tile: [12, 6] }, { kind: 'down', role: 'runner', n: 4 }],
    // Inside the bend the road doubles back on itself, so the next enemy is never far for the bolt to jump to.
    place: {
      roles: ['runner'], toughness: 'normal', zone: BEND,
      steps: [{ kind: 'have', tower: 'storm', tile: [15, 8], on: true }, { kind: 'event', type: 'fx', s: 'chain', min: 2 }, { kind: 'dealt', tower: 'storm', at: [[15, 8]], n: 250 }],
    },
    grow: growPart('storm', [12, 6], ['runner']),
  },
  {
    id: 'sun', section: 'tower', tower: 'sun', roles: ['brute'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'sun', tile: [15, 7] }, { kind: 'status', status: 'burning' }, { kind: 'down', role: 'brute', n: 1 }],
    // A long straight in front of it: the beam never has to let go.
    place: {
      roles: ['brute'], toughness: 'tough', zone: { label: 'straight', tiles: row(9, 6, 12) },
      steps: [{ kind: 'have', tower: 'sun', tile: [9, 10], on: true }, { kind: 'status', status: 'burning' }, { kind: 'dealt', tower: 'sun', at: [[9, 10]], n: 500 }],
    },
    grow: growPart('sun', [15, 7], ['brute', 'soldier']),
  },
  {
    id: 'arcane', section: 'tower', tower: 'arcane', roles: ['shieldbearer'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'arcane', tile: [13, 10] }, { kind: 'status', status: 'sundered' }, { kind: 'down', role: 'shieldbearer', n: 1 }],
    // Where the armour walks past twice.
    place: {
      roles: ['shieldbearer', 'soldier'], toughness: 'normal', zone: BEND,
      steps: [{ kind: 'have', tower: 'arcane', tile: [15, 8], on: true }, { kind: 'status', status: 'sundered' }, { kind: 'down', role: 'shieldbearer', n: 3 }],
    },
    grow: growPart('arcane', [13, 10], ['shieldbearer', 'soldier']),
  },
  {
    id: 'bell', section: 'tower', tower: 'bell', roles: ['soldier'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'bell', tile: [6, 6] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'near' }],
    // In the middle of several towers. A second Bell beside it would add nothing: rings do not stack.
    place: {
      roles: ['soldier'], toughness: 'normal',
      steps: [
        { kind: 'have', tower: 'bell', tile: [6, 7], on: true }, { kind: 'have', tower: 'archer', tile: [5, 6], on: true },
        { kind: 'have', tower: 'archer', tile: [7, 6], on: true }, { kind: 'have', tower: 'archer', tile: [6, 8], on: true }, { kind: 'near', n: 3 },
      ],
    },
    grow: growPart('bell', [6, 6], ['soldier']),
  },
  {
    id: 'tide', section: 'tower', tower: 'tide', roles: ['runner', 'soldier'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'tide', tile: [5, 10], water: true }, { kind: 'status', status: 'soaked' }],
    // Beside the stretch it sweeps, with the Archers behind it: the wave hands everybody back to them.
    place: {
      roles: ['runner', 'soldier'], toughness: 'tough', zone: { label: 'killzone', tiles: row(9, 2, 7) },
      steps: [
        { kind: 'have', tower: 'tide', tile: [5, 10], water: true, on: true }, { kind: 'have', tower: 'archer', tile: [3, 10], on: true },
        { kind: 'have', tower: 'archer', tile: [4, 8], on: true }, { kind: 'status', status: 'soaked' }, { kind: 'dealt', tower: 'archer', n: 400 },
      ],
    },
    grow: growPart('tide', [5, 10], ['runner', 'soldier'], true),
  },
  {
    id: 'hourglass', section: 'tower', tower: 'hourglass', roles: ['soldier'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'hourglass', tile: [14, 4] }, { kind: 'event', type: 'fx', s: 'rewind' }],
    // Just past a bend, with Archers before it: the leader turns the corner and is sent back in front of them.
    place: {
      roles: ['soldier'], toughness: 'tough', zone: BEND,
      steps: [
        { kind: 'have', tower: 'hourglass', tile: [15, 10], on: true }, { kind: 'have', tower: 'archer', tile: [13, 8], on: true },
        { kind: 'have', tower: 'archer', tile: [14, 8], on: true }, { kind: 'event', type: 'fx', s: 'rewind' }, { kind: 'dealt', tower: 'archer', n: 400 },
      ],
    },
    grow: growPart('hourglass', [14, 4], ['soldier']),
  },
  {
    id: 'crane', section: 'tower', tower: 'crane', roles: ['flyer'], toughness: 'normal',
    steps: [{ kind: 'have', tower: 'crane', tile: [11, 3] }, { kind: 'status', status: 'marked' }, { kind: 'down', role: 'flyer', n: 3 }],
    // Overlooking the corner the Flyers cut: they are in reach coming and going.
    place: {
      roles: ['flyer'], toughness: 'normal',
      steps: [{ kind: 'have', tower: 'crane', tile: [13, 6], on: true }, { kind: 'status', status: 'marked' }, { kind: 'dealt', tower: 'crane', at: [[13, 6]], n: 300 }],
    },
    grow: growPart('crane', [11, 3], ['flyer']),
  },
  // ── combinations ──
  { id: 'slow', section: 'combo', tower: 'frost', roles: ['soldier'], toughness: 'normal', steps: [{ kind: 'have', tower: 'frost', tile: [4, 6] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'soldier', n: 3 }] },
  { id: 'air', section: 'combo', tower: 'crane', roles: ['flyer'], toughness: 'tough', steps: [{ kind: 'have', tower: 'crane', tile: [11, 3] }, { kind: 'have', tower: 'archer', tile: [5, 6] }, { kind: 'down', role: 'flyer', n: 5 }] },
  { id: 'armour', section: 'combo', tower: 'arcane', roles: ['shieldbearer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'arcane', tile: [13, 10] }, { kind: 'have', tower: 'archer', tile: [12, 10] }, { kind: 'status', status: 'sundered' }, { kind: 'down', role: 'shieldbearer', n: 2 }] },
  { id: 'high', section: 'combo', tower: 'archer', roles: ['soldier', 'flyer'], toughness: 'normal', steps: [{ kind: 'have', tower: 'archer', tile: [8, 4], high: true }, { kind: 'down', role: 'soldier', n: 2 }] },
  // ── bosses ──
  // The Minotaur paws the ground before every charge. A freeze in that moment cancels it: Absolute Zero is the sure way.
  {
    id: 'miniBoss', section: 'boss', roles: [], toughness: 'normal', boss: 'minotaur',
    steps: [
      { kind: 'have', tower: 'frost', tile: [4, 8] }, { kind: 'have', tower: 'frost', tier: 4 }, { kind: 'have', tower: 'frost', power: 'active' },
      { kind: 'event', type: 'bossAbility', s: 'cancel:charge' },
    ],
  },
  // Talos kneels to vent every twelve seconds and takes double while he does. The Shrine has his armour off by then.
  {
    id: 'boss', section: 'boss', roles: [], toughness: 'normal', boss: 'talos',
    steps: [{ kind: 'have', tower: 'arcane', tile: [9, 10] }, { kind: 'status', status: 'sundered' }, { kind: 'window', n: 150 }],
  },
  // ── command ──
  { id: 'targeting', section: 'command', tower: 'archer', roles: ['runner', 'brute'], toughness: 'normal', steps: [{ kind: 'have', tower: 'archer', tile: [8, 8] }, { kind: 'modes', n: 3 }] },
  {
    id: 'team', section: 'command', roles: ALL, toughness: 'normal',
    steps: [{ kind: 'have', tower: 'archer', tile: [5, 8] }, { kind: 'have', tower: 'arcane', tile: [8, 8] }, { kind: 'have', tower: 'crane', tile: [11, 10] }, { kind: 'mixed', towers: 3, modes: 2 }],
  },
  { id: 'fork', section: 'command', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'have' }, { kind: 'event', type: 'towerUpgraded' }, { kind: 'have', tier: 4 }, { kind: 'event', type: 'powerChosen' }] },
  { id: 'power', section: 'command', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'have', power: 'active' }, { kind: 'event', type: 'powerUsed' }] },
  { id: 'sell', section: 'command', roles: ALL, toughness: 'normal', keep: true, steps: [{ kind: 'event', type: 'towerSold' }] },
];

export const LESSON_IDS: string[] = LESSONS.map((l) => l.id);
export const lessonById = (id: string): LessonDef | undefined => LESSONS.find((l) => l.id === id);

/** The steps and company of one part of a lesson, or undefined when the lesson has no such part. */
export function lessonPart(def: LessonDef, part: LessonPartNo): LessonPart | undefined {
  return part === 1 ? def : part === 2 ? def.place : def.grow;
}
export const lessonParts = (def: LessonDef): LessonPartNo[] => LESSON_PARTS.filter((p) => lessonPart(def, p));

/** How a part beyond the first is remembered in the profile: `archer:2`. Part 1 is the lesson's bare id, as before. */
export const starKey = (id: string, part: LessonPartNo): string => (part === 1 ? id : `${id}:${part}`);
/** Every star there is to earn. */
export const STAR_KEYS: string[] = LESSONS.flatMap((l) => lessonParts(l).filter((p) => p > 1).map((p) => starKey(l.id, p)));

