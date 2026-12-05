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

// Two green islands and the sound between them (.claude/rules/worlds-and-maps.md, DECISIONS 25 and 50). Three levels only: the black
// cove, the strand and the sea (0), the village island's shelf (2) and the headland (4), where the lighthouse
// stands above a lake that falls straight off the cliff into the ocean.
//
//   the landing in the cove under the falls → a hairpin on the black beach → north along the strand at the foot of
//   the headland's cliff, under the stair-bridge → east across the head of the sound and up the steps → round the
//   village by its back street, its lanes and its front street → west over the stair-bridge, above the strand it
//   walked → along the lip, over the plank bridge at the very top of the falls → round the lake → the lighthouse.
//
// The road is a knot: one loop round the sound, tied where the stair-bridge crosses its own lower stretch, and one
// round the lake. Everything at level 0 is under the fog when it comes; the shelf, the headland and the lake are
// above it. The lake lies half a unit down in its hollow, so the plank bridge clears the water.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~ssssssssssssssss..~~~~~', //  0  the headland's back wall; the head of the sound; the village's back row
  '~ssssss..sPPPPPPP..s~~~~', //  1  the beach at the head of the sound, the steps at (12, 1), the back street
  '~sPPM....HP.~...P...s~~~', //  2  Her at (4, 2), the end of the lake path
  '~sPH.....HP~~...PPP.s~~~', //  3  two clifftop tiles over the strand; the lane
  '~sPH~~.PPPP~~PP.ssP.s~~~', //  4  the lake; the stair-bridge: deck over (10..12, 4), the strand beneath at (10, 4)
  '~sP.~~.PHHP~~~P...P.s~~~', //  5  the best clifftop corner: the strand, the cove and the lip in reach
  '~sPP~~PP..P~~~PPPPP.s~~~', //  6  the lip: the plank bridge over the falls, deck over (4..5, 6); the front street
  '~~~~~~s...P~~~..s...s~~~', //  7  the falls come down at (4..5, 7); the cove under the cliff
  '~~~~~sPPPPP.~~..s..ss~~~', //  8  the cove road; the village's front wall
  '~~~~~sP.....~s....ss~~~~', //  9  the village's own black shore
  '~~~~~sPPE...~~~sss~~~~~~', // 10  the landing at (8, 10)
  '~~~~~~s.s.s.~~~~~~~~~~~~', // 11  boathouses either side of the landing
  '~~~~~~~sss~~~~~~~~~~~~~~', // 12
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 13
];

// Heights in half units, written out in full. 0 is the cove, the strand and the sea, 2 the village shelf, 4 the
// headland; the lake is 3. The only other height is the one step up from the beach at (12, 1).
const elevation = [
  '044444444400022222200000',
  '044444444400122222220000',
  '044444444400022222222000',
  '044444444400022222222000',
  '044433444400022222222000',
  '044433444400002222222000',
  '044433444400002222222000',
  '000000000000002222222000',
  '000000000000002222222000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
];

/** Where the giant and the witch stand in the sea as two stacks, until wave 10 wakes them. */
export const STACKS = { giant: [21, 1], witch: [23, 1] } as const;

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
      landing: [[8, 10], [6, 10], [6, 8], [10, 8], [10, 1], [16, 1], [16, 3], [18, 3], [18, 6], [14, 6], [14, 4], [7, 4], [7, 6], [2, 6], [2, 2], [4, 2]],
    },
    // The skuas come in off the sea, wheel round the village and cross the sound to the light.
    airRoutes: { landing: [[8, 10], [11.5, 8.6], [15, 8], [19, 6.5], [19.4, 3.6], [16, 2.2], [12, 3.2], [8.5, 4.4], [6, 3.6], [4, 2]] },
    bridges: [
      // A tarred timber stair from the village shelf up to the headland, over the sound and over the strand the
      // road came north along.
      { from: [13, 4], to: [9, 4], style: 'stair' },
      // Planks across the lip of the lake, where it goes over the edge.
      { from: [6, 6], to: [3, 6], style: 'plank' },
    ],
    // The two great stacks in the sea behind the village, and low skerries further out. None stands where a float
    // wants to be: in the sound, off the cove or on the lake.
    reefs: [[STACKS.giant[0], STACKS.giant[1]], [STACKS.witch[0], STACKS.witch[1]], [1, 9], [3, 12], [9, 13], [0, 3], [22, 6], [17, 13], [14, 12], [20, 10]],
    scenery: [
      // One merged item each for the map-wide dressing, so the islands stay within a few draw calls.
      { type: 'shore', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'cliffs', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'skerries', x: 6, z: 1, rot: 0, scale: 1 },
      // The headland: a dry-stone wall along the back and the west, the keeper's house, cairns, sheep.
      { type: 'wall', x: 5, z: 0, rot: 0, scale: 1, n: 9 },
      { type: 'wall', x: 1, z: 3, rot: 1.5708, scale: 1, n: 5 },
      { type: 'cairn', x: 1, z: 0, rot: 0, scale: 1.1 },
      { type: 'cairn', x: 9, z: 0, rot: 0, scale: 0.9 },
      { type: 'keeper', x: 5.6, z: 1, rot: 0, scale: 1 },
      { type: 'windsock', x: 9, z: 1, rot: 0, scale: 1 },
      { type: 'gauge', x: 2, z: 1, rot: 0, scale: 1 },
      { type: 'flock', x: 1.2, z: 5.2, rot: 0, scale: 0.9 },
      { type: 'falls', x: 4.5, z: 7.2, rot: 0, scale: 1 },
      { type: 'tufts', x: 1, z: 6, rot: 0, scale: 1 },
      // The cove under the headland: the slip, boathouses either side of the landing, weed on the rocks.
      { type: 'rocks', x: 6, z: 7, rot: 0, scale: 0.8 },
      { type: 'rocks', x: 5, z: 8, rot: 1, scale: 0.9 },
      { type: 'slip', x: 5.1, z: 9.5, rot: 0, scale: 1 },
      { type: 'boathouse', x: 6, z: 11, rot: 0, scale: 1 },
      { type: 'rack', x: 8, z: 11, rot: 0, scale: 1 },
      { type: 'boathouse', x: 10, z: 11, rot: 0, scale: 0.9 },
      { type: 'kelp', x: 7, z: 12, rot: 0, scale: 1 },
      { type: 'rocks', x: 8, z: 12, rot: 1.4, scale: 0.9 },
      { type: 'hauled', x: 9, z: 12, rot: 0.4, scale: 0.9 },
      // The head of the sound: rocks and weed behind the beach.
      { type: 'rocks', x: 10, z: 0, rot: 0.5, scale: 0.9 },
      { type: 'hauled', x: 11, z: 0, rot: -0.3, scale: 0.9 },
      { type: 'kelp', x: 12, z: 0, rot: 0, scale: 0.9 },
      // The village: turf-roofed houses of black tarred timber along the back street and in the middle of the
      // lanes, and what is low between them (a potato patch, a well, hay on its rack, sheep).
      { type: 'cairn', x: 13, z: 0, rot: 0, scale: 0.8 },
      { type: 'house', x: 14, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 15.2, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'dryshed', x: 16, z: 0, rot: 0, scale: 1 },
      { type: 'patch', x: 16, z: 4, rot: 0, scale: 1 },
      { type: 'house', x: 17, z: 4, rot: 0, scale: 1, n: 3 },
      { type: 'tufts', x: 19, z: 1, rot: 0, scale: 1 },
      { type: 'house', x: 20, z: 2, rot: 0, scale: 0.95, n: 1 },
      { type: 'wall', x: 20, z: 5, rot: 1.5708, scale: 1, n: 5 },
      { type: 'flock', x: 20, z: 8, rot: 1.2, scale: 0.9 },
      { type: 'flock', x: 16, z: 8, rot: 0.6, scale: 0.9 },
      { type: 'tufts', x: 19, z: 8, rot: 0, scale: 1 },
      { type: 'hayrack', x: 16, z: 7, rot: 0, scale: 1 },
      // The village's own shore: a boathouse, a boat drawn up above the weed.
      { type: 'rocks', x: 13, z: 9, rot: 0.5, scale: 0.9 },
      { type: 'boathouse', x: 18, z: 9, rot: 0, scale: 0.9 },
      { type: 'rocks', x: 19, z: 9, rot: 1.1, scale: 0.8 },
      { type: 'hauled', x: 15, z: 10, rot: -0.3, scale: 0.9 },
      { type: 'kelp', x: 16, z: 10, rot: 0, scale: 0.9 },
      { type: 'rocks', x: 17, z: 10, rot: 2.6, scale: 0.7 },
      // Afloat: two rowing boats out in the sea, clear of the water beside the road.
      { type: 'rowboat', x: 2.3, z: 10.6, rot: 0.5, scale: 1 },
      { type: 'rowboat', x: 21.4, z: 11.2, rot: -0.2, scale: 0.9 },
    ],
    shiftSite: { x: 11, z: 4, kind: 'stormBridge', note: 'In a gale the stair-bridge could be closed for a wave and send the march round by boat.' },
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
    // A puffin in a knitted jumper, on the rocks in front of the landing or on a skerry: nothing floats or builds
    // between it and the camera.
    { id: 'faroe.puffin', spots: [{ x: 8, y: 0.24, z: 12 }, { x: 9, y: 0.2, z: 13 }, { x: 17, y: 0.2, z: 13 }] },
    // A sheep that has gone up to graze a turf roof. Every one of these houses has the road in front of it.
    { id: 'faroe.roofSheep', spots: [{ x: 15.2, y: 1.62, z: -0.1 }, { x: 14, y: 1.58, z: -0.08 }, { x: 17, y: 1.55, z: 3.92 }] },
    // A letter box at the edge of the world, flag up: by the landing, at the headland's far corner, at the back of the village.
    { id: 'faroe.letterBox', spots: [{ x: 8, y: 0.08, z: 11.35 }, { x: 1, y: 2, z: 0.5 }, { x: 19.1, y: 1, z: 1.2 }] },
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
