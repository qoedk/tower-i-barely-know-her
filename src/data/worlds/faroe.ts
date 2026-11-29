import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The sea fog keeps time with the wave being fought: counted from the wave's first
 * spawn, the air is clear for `clear` seconds, the bank rolls in over `roll` (the warning), lies for `lie` and
 * lifts, and so on until the wave is cleared. Between waves it is always clear, so the island can be read.
 */
export const FOG = {
  /** The first wave is fought in clear air, so the island is learnt before the weather joins in. */
  fromWave: 2,
  clear: 18,
  roll: 4,
  lie: 12,
  /** Share of its range a tower in the fog keeps. */
  rangeMul: 0.6,
  /** The fog lies on everything whose ground is lower than this, in world units: the shore, the cove and the sea. */
  ceiling: 1,
};

// Two green islands and the sound between them (docs/MAPS.md, DECISIONS 25). Three levels only: the black shore
// and the sea (0), the village shelf of the east island (2) and the west headland (4), where the lighthouse
// stands at the back and a lake falls straight off the cliff into the ocean.
//
//   the landing → west along the black shore → up the steps → east along the village street → north → west along
//   the back street, up the one stair-bridge over the sound → onto the headland → north → west along the lake
//   path → north → east to the lighthouse.
//
// The road is one anticlockwise turn round the east island and one S on the headland. Everything at level 0 is
// under the fog when it comes; the shelf, the headland and the lake are above it.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~sssssssss~~~~~~~~~~~~~', //  0  the headland's back rim: a dry-stone wall
  '~~sPPPMss.s~~~~~~~~~~~~~', //  1  Her at (6, 1); the keeper's house beside Her
  '~~sPHHs....~~~~~~~~~~~~~', //  2  the two best clifftop tiles, between the last two passes
  '~~sPPPPPP..~~~s...s..s~~', //  3  the lake path; the back of the east island
  '~~s..s.HPH.~~.........s~', //  4
  '~~s.~~..PPP~~PPPPPPPP.s~', //  5  the lake; the stair-bridge crosses the sound at (11, 5) and (12, 5)
  '~~ss~~s..HH~~..ssss.P.s~', //  6  the lake's lip: it falls from (4, 6) and (5, 6) into the sea; the village
  '~~~~~~s...s~~..ssss.P.s~', //  7  the black cove under the headland; the village's houses
  '~~~~~~s...s~~PPPPPPPP.s~', //  8  the village street
  '~~~~~~~sss~~~P........s~', //  9  the steps up from the shore at (13, 9)
  '~~~~~~~~~~~~sP..s......~', // 10  the black shore
  '~~~~~~~~~~~~sPPPPPPPPPPE', // 11  the shore road; the landing at (23, 11)
  '~~~~~~~~~~~~~s........s~', // 12
  '~~~~~~~~~~~~~~~sss~~~~~~', // 13
];

// Heights in half units, written out in full. 0 is the shore and the sea, 2 the village shelf, 4 the headland.
const elevation = [
  '004444444440000000000000',
  '004444444440000000000000',
  '004444444440000000000000',
  '004444444440002222222200',
  '004444444440022222222220',
  '004444444440022222222220',
  '004444444440022222222220',
  '000000000000022222222220',
  '000000000000022222222220',
  '000000000000010000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
];

/** Where the giant and the witch stand in the sea as two stacks, until wave 10 wakes them. */
export const STACKS = { giant: [17, 1], witch: [19, 1] } as const;

export const faroe: WorldDef = {
  id: 'faroe',
  palette: {
    colors: { turf: '#5FA24B', basalt: '#4B5058', tar: '#2D2B30', sea: '#3D8798', wool: '#EEF0E6', puffin: '#E8742A' },
    sky: ['#8FAAB8', '#C5D5D6', '#E4EBDD'],
    ground: '#74B257', path: '#D9CFB4', high: '#C9E28A', cliff: '#565B62', water: '#3D8798', waterDeep: '#2A6676',
    accent: '#E8742A', enemy: '#6E4E7C', enemyTrim: '#2D2B30',
  },
  map: {
    terrain,
    elevation,
    routes: {
      landing: [[23, 11], [13, 11], [13, 8], [20, 8], [20, 5], [8, 5], [8, 3], [3, 3], [3, 1], [6, 1]],
    },
    airRoutes: { landing: [[23, 11], [18, 10], [14, 8.5], [15, 6], [11.5, 5], [8.5, 4.2], [5.5, 3], [3.6, 1.6], [6, 1]] },
    bridges: [
      // The one bridge: a tarred timber stair from the village shelf up to the headland, over the sound.
      { from: [13, 5], to: [10, 5], style: 'stair' },
    ],
    // The two great stacks at the back of the sound, and low skerries out in the sea. None stands where a float
    // wants to be: beside the road, under the bridge or on the lake.
    reefs: [[STACKS.giant[0], STACKS.giant[1]], [STACKS.witch[0], STACKS.witch[1]], [1, 10], [4, 12], [9, 12], [0, 2], [22, 1], [10, 13]],
    scenery: [
      // One merged item each for the map-wide dressing, so the islands stay within a few draw calls.
      { type: 'shore', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'cliffs', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'skerries', x: 6, z: 1, rot: 0, scale: 1 },
      // The headland: a dry-stone wall along the back and the west, the keeper's house, cairns, sheep.
      { type: 'wall', x: 6, z: 0, rot: 0, scale: 1, n: 9 },
      { type: 'wall', x: 2, z: 3, rot: 1.5708, scale: 1, n: 5 },
      { type: 'cairn', x: 2, z: 0, rot: 0, scale: 1.1 },
      { type: 'cairn', x: 10, z: 0, rot: 0, scale: 0.9 },
      { type: 'keeper', x: 7.6, z: 1, rot: 0, scale: 1 },
      { type: 'windsock', x: 10, z: 1, rot: 0, scale: 1 },
      { type: 'gauge', x: 6, z: 2, rot: 0, scale: 1 },
      { type: 'flock', x: 5, z: 4, rot: 0, scale: 1 },
      { type: 'falls', x: 4.5, z: 7.2, rot: 0, scale: 1 },
      { type: 'lip', x: 3, z: 6, rot: 0, scale: 1 },
      { type: 'lip', x: 6, z: 6, rot: 0, scale: 1 },
      { type: 'tufts', x: 2, z: 6, rot: 0, scale: 1 },
      // The cove under the headland: boathouses, a boat drawn up, weed on the rocks.
      { type: 'rocks', x: 6, z: 7, rot: 0, scale: 1 },
      { type: 'rocks', x: 6, z: 8, rot: 1, scale: 0.8 },
      { type: 'boathouse', x: 10, z: 7, rot: 0, scale: 1 },
      { type: 'boathouse', x: 10, z: 8, rot: 0, scale: 0.9 },
      { type: 'hauled', x: 8, z: 9, rot: 0.4, scale: 1 },
      { type: 'rocks', x: 7, z: 9, rot: 2, scale: 0.7 },
      { type: 'kelp', x: 9, z: 9, rot: 0, scale: 1 },
      // The village in the middle of the shelf, between the two streets: turf-roofed houses of black tarred timber
      // in front, and what is low behind them (a potato patch, a well, hay on its rack, sheep).
      { type: 'house', x: 15, z: 7, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 16.2, z: 7, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 17.8, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'patch', x: 15, z: 6, rot: 0, scale: 1 },
      { type: 'well', x: 16, z: 6, rot: 0, scale: 1 },
      { type: 'hayrack', x: 17, z: 6, rot: 0, scale: 1 },
      { type: 'flock', x: 18, z: 6, rot: 0.6, scale: 0.9 },
      // The back of the east island: one house, the drying shed, a corner of wall.
      { type: 'house', x: 14, z: 3, rot: 0, scale: 1, n: 3 },
      { type: 'dryshed', x: 18, z: 3, rot: 0, scale: 1 },
      { type: 'tufts', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'wall', x: 22, z: 6, rot: 1.5708, scale: 1, n: 5 },
      { type: 'flock', x: 22, z: 4, rot: 1.2, scale: 0.9 },
      // The shore: a slip, a fish rack, boats drawn up above the weed.
      { type: 'slip', x: 12, z: 10.5, rot: 0, scale: 1 },
      { type: 'rack', x: 16, z: 10, rot: 0, scale: 1 },
      { type: 'hauled', x: 13, z: 12, rot: -0.3, scale: 0.9 },
      { type: 'hauled', x: 22, z: 12, rot: 0.2, scale: 0.9 },
      { type: 'rocks', x: 22, z: 9, rot: 0.5, scale: 0.9 },
      { type: 'rocks', x: 16, z: 13, rot: 1.4, scale: 1 },
      { type: 'kelp', x: 15, z: 13, rot: 0, scale: 0.9 },
      { type: 'rocks', x: 17, z: 13, rot: 2.6, scale: 0.7 },
      // Afloat: two rowing boats out in the sea, clear of the water beside the road.
      { type: 'rowboat', x: 2.3, z: 8.6, rot: 0.5, scale: 1 },
      { type: 'rowboat', x: 21.4, z: 13.2, rot: -0.2, scale: 0.9 },
    ],
    shiftSite: { x: 12, z: 5, kind: 'stormBridge', note: 'In a gale the stair-bridge could be closed for a wave and send the march round by boat.' },
  },
  miniBoss: {
    id: 'nykur', defence: 'none', healthMul: 1, speedMul: 0.95, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'mistMane', every: 12, telegraph: 1, params: { radius: 2.6, duration: 5, rangeMul: 0.55 } },
      { type: 'lakeBolt', atHp: [0.5], telegraph: 1.2, params: { tiles: 5, speedMul: 3.5, halt: 1, cancelable: 1 } },
    ],
  },
  boss: {
    id: 'stackGiant', defence: 'armour', healthMul: 1, speedMul: 0.78, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'landslip', every: 12, telegraph: 1.5, params: { radius: 3.4, stun: 3.5, halt: 1 } },
      { type: 'witchFog', atHp: [0.7, 0.4], telegraph: 1.2, params: {} },
    ],
  },
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'E', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 52 },
  eggs: [
    // A puffin in a knitted jumper, on a skerry or the rocks at the front of the shore: nothing floats or builds
    // between it and the camera.
    { id: 'faroe.puffin', spots: [{ x: 10, y: 0.2, z: 13 }, { x: 9, y: 0.2, z: 12 }, { x: 16, y: 0.24, z: 13 }] },
    // A sheep that has gone up to graze a turf roof. Every village house has the street in front of it.
    { id: 'faroe.roofSheep', spots: [{ x: 16.2, y: 1.62, z: 6.9 }, { x: 15, y: 1.58, z: 6.92 }, { x: 17.8, y: 1.55, z: 6.92 }] },
    // A letter box at the edge of the world, flag up: by the slip, at the headland's far corner, at the back of the village.
    { id: 'faroe.letterBox', spots: [{ x: 11.9, y: 0.08, z: 10.6 }, { x: 2, y: 2, z: 0.5 }, { x: 21.1, y: 1, z: 3.2 }] },
  ],
  unlocks: [],
  stageEvent: 'seaFog',
  // Mont-Saint-Michel's counts with more in the air (§10.2): this is a windy place and the skuas know it.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 15, delay: 10 }, { unit: 'flyer', count: 7, delay: 18 },
        { unit: 'runner', count: 26, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 15, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 20, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 14, delay: 18 },
        { unit: 'runner', count: 26, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'flyer', count: 10, delay: 12 }, { unit: 'runner', count: 18, delay: 18 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 20, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
        { unit: 'soldier', count: 18, delay: 18 }, { unit: 'soldier', count: 20, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'flyer', count: 16, delay: 30 }, { unit: 'runner', count: 26, delay: 38 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 9 }, { unit: 'flyer', count: 10, delay: 20 }, { unit: 'runner', count: 13, delay: 30 }] },
  ],
};
