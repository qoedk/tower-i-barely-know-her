import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

/**
 * Numbers for the stage event. The river keeps time with the wave being fought: counted from the wave's first
 * spawn it runs in its bed for `low` seconds, backs up into the marsh over `rise` (the warning), stands over the
 * plank bridges for `high` and falls again, and so on until the wave is cleared. Between waves it is always in its
 * bed, so the marsh can be read and built on.
 *
 * While it stands nobody on foot sets out over a plank bridge: they wait on the bank in a line, `gap` tiles apart,
 * standing in the flood, and cross together when the planks show again, still soaked for `soaked` seconds (which is
 * when lightning likes them best). Whoever is already on the planks finishes the crossing. The stone causeways stay
 * dry. Flyers are above it, and nothing with a title waits for a river.
 */
export const HIGH_WATER = {
  /** The first wave is fought with the river in its bed, so the marsh is learnt before the water joins in. */
  fromWave: 2,
  low: 24,
  rise: 4,
  high: 8,
  /** Tiles between those who wait on the bank, and from the first of them to the planks. */
  gap: 0.3,
  /** Seconds somebody who has waited in the flood stays soaked after walking on. */
  soaked: 3,
};

// The Temple of Artemis at Ephesus (decision 56, IDEAS 96): "a forest of columns on marshy ground, with the
// goddess's statue within". The board is the plain below the old city with the back of the page inland: the temple
// on its terrace of firm ground at the back, the paved sacred way leading to its steps, and in front of it the
// marsh the river made, down to the harbour the same river was already silting up.
//
//   in at the harbour → east along the harbour street → north over the first plank bridge, across the old basin →
//   east along the stone causeway beside the sacred pool → north, west and south round the pool, over its own way →
//   east along the reed causeway and over the river's mouth → north over the second plank bridge → along the river
//   bank → up on to firm ground → west along the paved sacred way, between the votive columns → up the steps to Her.
//
// So the road goes round the sacred pool and crosses itself at its corner, (9, 8). Four levels, and the marsh is
// the point: the river, the basin and the sea (0); the marsh, its causeways and its pools, which stand brim-full
// (1); the firm ground of the sacred way (2); and the temple's terrace (4), with one stair tread between (3).
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' sssssssssssssssssssss  ', //  0  cypresses behind the temple; the long stoa at the back of the sacred way
  'sssssssss.H.sH.s..ssss  ', //  1  the temple's north flank, (1..7, 1); votive columns at (12, 1) and (15, 1)
  'sssssssMPPPPPPP.H..ssss ', //  2  Her at (7, 2), the temple behind her to (1, 2); the sacred way
  'ssssssss...s..PPPPPP.ss ', //  3  the temple's south flank; a votive column at (11, 3)
  'ssssssss..H.s...s..P.ss ', //  4  the altar court on the terrace; the edge of firm ground
  's..s...s.PPPPP.s.H.P.~~~', //  5  the marsh; the road's turn above the sacred pool
  '..H.~~...P~~~P..PPPP.~~~', //  6  the sacred pool, (10..12, 6..7), with the road all round it
  's..~~~sH.P~~~P~~~~~~~~~~', //  7  the river comes in from the east; the second plank bridge crosses (16, 7..8)
  '..s...PPPPPPPP~~~~~~~~~~', //  8  the stone causeway; the road crosses itself at (9, 8)
  '~~~~~~~~~P.Hs.~~P.s..s~~', //  9  the old harbour basin, silted to a backwater; the first plank bridge crosses (6, 9..10)
  '~~~~~~~~~PPPP.~~P..H.s~~', // 10
  's..sH.P.s...PPPPP..s.s~~', // 11  the reed causeway, over the river's mouth at (14..15, 11)
  'EPPPPPP..s..s.~~..s.s~~~', // 12  the harbour street; the landing at (0, 12)
  '~~~~~~~s~~~~~~~~~~~~~~~~', // 13  the harbour, and the old mole at (7, 13)
  ' ~~~~~~~~~~~~~~~~~~~~~~ ', // 14
];

// Heights in half units, written out in full.
const elevation = [
  ' 444444442222222222222  ',
  '4444444442222222222222  ',
  '44444444432222222222222 ',
  '44444444422222222222222 ',
  '44444444422222222222222 ',
  '111111111111111111111000',
  '111111111111111111111000',
  '111111111111110000000000',
  '111111111111110000000000',
  '000000000111110011111100',
  '000000000111110011111100',
  '111111111111111111111100',
  '111111111111110011111000',
  '000000010000000000000000',
  ' 0000000000000000000000 ',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

/**
 * Reed beds: water too choked with reeds for anything to float in (the art plants every one of them). The open
 * water is the river, the basin, the sacred pool and the harbour; these are their margins.
 */
const REED_BEDS: [number, number][] = [
  [4, 6], [3, 7], [5, 7],
  [21, 5], [22, 5], [23, 5], [23, 6],
  [0, 9], [1, 9], [0, 10], [8, 9], [8, 10],
  [14, 7], [23, 7], [22, 9], [23, 10], [22, 11], [23, 12],
  [14, 12], [21, 13],
];

const scenery: SceneryItem[] = [
  // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
  S('paving', 7, 2), S('banks', 7, 2), S('reedBeds', 7, 2),
  // Behind the temple and along the back of the terrace: cypresses, dark and narrow, so the columns stand against them.
  S('cypress', 1, 0, 1.1, 0), S('cypress', 2, 0, 0.9, 1), S('cypress', 4, 0, 1, 2), S('cypress', 6, 0, 0.85, 0), S('cypress', 8, 0, 1, 1),
  S('cypress', 0, 1, 0.9, 2), S('cypress', 0, 3, 1, 0),
  // The altar court in front of the temple's long side: the great altar, a tripod either side, a laurel.
  S('altar', 3.5, 4), S('tripod', 1, 4, 1, 0), S('tripod', 6, 4, 1, 1), S('laurel', 7, 4, 0.8), S('laurel', 0, 4, 0.7),
  // The back of the sacred way: the long stoa, hives in its shelter, more cypresses to the east.
  S('stoa', 11.5, 0, 1, 4), S('cypress', 9, 0, 0.8, 2), S('cypress', 15, 0, 0.8, 0), S('cypress', 16, 0, 1, 1), S('hives', 17, 0),
  S('cypress', 19, 0, 0.9, 2), S('cypress', 20, 0, 1.1, 0), S('cypress', 21, 0, 0.8, 1),
  // The votive columns of the sacred way, each with something small and gilt on top.
  S('votive', 12, 1, 1, 0), S('votive', 15, 1, 1, 1), S('votive', 11, 3, 1, 2),
  // The east end of firm ground: a treasury, a fig tree, a well.
  S('treasury', 19.5, 1.4), S('laurel', 18, 1, 0.8), S('cypress', 21, 1, 0.9, 2), S('laurel', 21, 2, 0.9), S('hives', 22, 2), S('well', 21, 3),
  S('cypress', 22, 3, 0.8, 0), S('laurel', 21, 4, 0.8), S('tamarisk', 22, 4, 0.9),
  // The edge of firm ground, looking down on the marsh.
  S('laurel', 12, 4, 0.7), S('tripod', 16, 4, 1, 2),
  // The west marsh, under the terrace wall: tussocks, a tamarisk, a heron by its pond.
  S('tamarisk', 0, 5, 1), S('tussock', 3, 5, 1, 0), S('tussock', 7, 5, 1, 1), S('heron', 6.2, 6.8, 1, 0), S('tussock', 0, 7, 1, 2), S('tussock', 2, 8, 1, 1),
  // Round the sacred pool and along the river.
  S('tussock', 15, 5, 1, 0), S('lilies', 11, 6), S('lilies', 12, 7), S('lilies', 10, 7, 0.8),
  // Between the causeways.
  S('tussock', 12, 9, 1, 1), S('heron', 18, 9, 1, 1), S('tamarisk', 21, 9, 0.9), S('tamarisk', 21, 10, 0.8), S('tussock', 19, 11, 1, 2), S('tussock', 21, 11, 1, 0),
  // The front marsh and the harbour street: nets, jars and mooring posts, all low.
  S('tussock', 0, 11, 1, 1), S('amphorae', 3, 11, 1, 0), S('nets', 8, 11), S('amphorae', 9, 12, 1, 1), S('nets', 12, 12, 1, 1), S('tussock', 18, 12, 1, 0), S('amphorae', 20, 12, 1, 2),
  // The harbour: the old mole with its beacon, boats drawn up or riding, clear of the open water beside the road.
  S('mole', 7, 13), S('boat', 2, 13.3, 1, 0, 0.2), S('boat', 11, 14, 0.9, 1, -0.3), S('boat', 19, 13.7, 1, 0, 0.15),
  // A skiff in the old basin, half sunk in the silt.
  S('skiff', 2, 10, 1, 0, 0.5),
];

/**
 * Mont-Saint-Michel's counts (the campaign's own stage at this tier), with the later groups of the late waves sent
 * sooner: the road is a fifth longer and the river holds the walkers up twice, so the same gaps made a long evening.
 */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 22, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 13, delay: 0 }, { unit: 'runner', count: 15, delay: 10 }, { unit: 'flyer', count: 5, delay: 18 },
      { unit: 'runner', count: 26, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 13, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 4, delay: 12 },
      { unit: 'soldier', count: 20, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 13, delay: 18 },
      { unit: 'runner', count: 26, delay: 28 },
    ],
  },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 18, delay: 16 }] },
  {
    groups: [
      { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 20, delay: 14 },
      { unit: 'soldier', count: 20, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 16 },
      { unit: 'flyer', count: 20, delay: 26 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
      { unit: 'soldier', count: 18, delay: 16 }, { unit: 'soldier', count: 20, delay: 26 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
      { unit: 'runner', count: 26, delay: 18 }, { unit: 'runner', count: 26, delay: 30 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 8 }, { unit: 'runner', count: 13, delay: 24 }] },
];

export const ephesus: BonusWorldDef = {
  id: 'ephesus',
  palette: {
    // Six hues: marble cream (the temple, the paving, the road), reed green (the marsh), marsh water, honey gold
    // (the hives, the gilding, the statue's crown), dusk violet (the sky and everything that comes up the road)
    // and cypress, the one dark, kept for the trees behind Her and the planks.
    colors: { marble: '#EFE6D2', reed: '#93AC6A', marsh: '#5F9E9A', honey: '#D9A441', dusk: '#6C5C8E', cypress: '#3E5A4B' },
    sky: ['#8E86B8', '#E6BBA6', '#F7E0BA'],
    ground: '#9BAE78', path: '#EADBB8', high: '#D2DCA4', cliff: '#C2B698', water: '#6FA9A3', waterDeep: '#407F80',
    accent: '#D9A441', enemy: '#5A4C78', enemyTrim: '#D9A441',
  },
  map: {
    terrain,
    elevation,
    // 61 tiles of walking and fourteen turns.
    routes: {
      sacredWay: [
        [0, 12], [6, 12], [6, 8], [13, 8], [13, 5], [9, 5], [9, 10], [12, 10], [12, 11], [16, 11], [16, 6], [19, 6], [19, 3], [14, 3], [14, 2], [7, 2],
      ],
    },
    // The bees do not go round the pool: over the basin and the causeways, along the river, and in over the sacred way.
    airRoutes: { sacredWay: [[0, 12], [6, 10.4], [10.5, 9], [14.5, 9.5], [17.5, 6.5], [17, 3.6], [12, 2.4], [7, 2]] },
    bridges: [
      // Planks on trestles over the old basin, and again over the river. High water covers both (HIGH_WATER).
      { from: [6, 11], to: [6, 8], style: 'plank' },
      { from: [16, 9], to: [16, 6], style: 'plank' },
    ],
    reefs: REED_BEDS,
    scenery,
    shiftSite: { x: 16, z: 8, kind: 'plankBridge', note: 'After a flood the planks could be laid over a different reach of the river, so the road crosses in another place.' },
  },
  miniBoss: {
    id: 'moonStag', defence: 'ward', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    // It gathers itself and clears a stretch of the road in one bound, landing at a run: no slow holds it for a moment after.
    abilities: [{ type: 'bound', every: 10, telegraph: 1.5, params: { tiles: 3, keep: 6, fleet: 2, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'marshBoar', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It gets its tusks under the ground and heaves: every tower near it is thrown out of true for a while.
      { type: 'rootUp', every: 13, telegraph: 1.5, params: { radius: 2.6, duration: 3, halt: 1, cancelable: 1 } },
      // Hurt, it lies down in the mud. Whatever was on it is put out or washed off, and it gets up caked: the cake takes part of every blow.
      { type: 'wallow', atHp: [0.66, 0.33], telegraph: 1.2, params: { duration: 2.5, caked: 6, taken: 0.5, halt: 1 } },
    ],
  },
  // It lives in a marsh: more water is no trouble to it. Lightning, to anything that wet, is.
  shrugsOff: 'tide',
  fears: 'storm',
  music: { key: 'E', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 52 },
  eggs: [
    // The hundred and twenty-eighth column: one drum too many, left where it was rolled.
    { id: 'ephesus.drum', spots: [{ x: 3.2, y: 0.55, z: 5.25 }, { x: 21.2, y: 0.55, z: 10.25 }, { x: 22.2, y: 1.05, z: 4.25 }] },
    // A piece of honeycomb, left out by the hives.
    { id: 'ephesus.comb', spots: [{ x: 2.3, y: 2.05, z: 4.3 }, { x: 22.3, y: 1.05, z: 2.35 }, { x: 18.2, y: 1.05, z: 0.35 }] },
    // One sandal, sunk to the strap in the mud: the marsh keeps one of every pair.
    { id: 'ephesus.sandal', spots: [{ x: 5.75, y: 0.55, z: 7.3 }, { x: 19.3, y: 0.55, z: 11.3 }, { x: 0.3, y: 0.55, z: 11.3 }] },
  ],
  unlocks: [],
  stageEvent: 'highWater',
  waves,
};
