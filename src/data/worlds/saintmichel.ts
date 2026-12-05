import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The tide keeps time with the wave being fought: counted from the wave's first
 * spawn, the sea is out for `low` seconds, comes in over `rise` (the warning), stands for `high` and goes out
 * again, and so on until the wave is cleared. Between waves it is always out, so the sands can be read and built on.
 */
export const TIDE = {
  /** The first wave is fought on dry sand, so the island is learnt before the sea joins in. */
  fromWave: 2,
  low: 20,
  rise: 4,
  high: 11,
  /** Share of their speed that walkers lose while they wade through a flooded tile. */
  wade: 0.2,
};

// A granite mount in a tidal bay (.claude/rules/worlds-and-maps.md, DECISIONS 25). Three levels only: the sands the sea covers (0),
// the village inside its ramparts (2) and the abbey terrace (4), where Her spire stands at the back.
//
//   the far shore → west over the east sands → south down the causeway's dog-leg → west along the low causeway →
//   up through the gate → west along the front rampart, over the one stone bridge at the harbour mouth → round
//   the west tower → east along the village street → up the great stair → west along the terrace to the abbey.
//
// The road climbs the mount in three passes, each a level or a row above the last, so the eye follows it as a
// single zigzag. Everything at level 0 that is not open water is tide ground.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  0
  '~~~~~ssssssss~~~~~~~~~~~', //  1  the abbey's north range, the tallest wall on the island after Her
  '~~~~~sssssss....~~~~~~~~', //  2  the church; the east end of the terrace
  '~~~~~sssMss.....~~~~~~~~', //  3  Her at (8, 3)
  '~~~~~HHHP.s.....ssss..s~', //  4  the west platform looks down on the tower road
  '~~~~~HHHPPPPPPPHss....s~', //  5  the terrace road
  '~~~~s..s...s..P..s.PPPPE', //  6  the great stair at (14, 6); the far shore at (23, 6)
  '~~~~PPPPPPPPPPP....P..s~', //  7  the village street
  '~~~~P.s....s....H..P~~.~', //  8  a tide pool inside the causeway's dog-leg
  '~~~~PPPP~~PPPPHHH.sP~~s~', //  9  the front rampart; the bridge crosses (8, 9) and (9, 9); the gate at (13, 9)
  '~~~~~~~~~~s..P.~~..P..s~', // 10  the gate pool, under the bastion
  '~~~~~~~~~~...P.~~..P.s~~', // 11
  '~~~~~~~~~~s..PPPPPPPs~~~', // 12  the low causeway
  '~~~~~~~~~~~ss....ss~~~~~', // 13
];

// Heights in half units, written out in full. 0 is the sands and the sea, 2 the village, 4 the abbey terrace.
const elevation = [
  '000000000000000000000000',
  '000004444444400000000000',
  '000004444444444400000000',
  '000004444444444400000000',
  '000004444444444400000000',
  '000004444444444400000000',
  '000022222222222220000000',
  '000022222222222220000000',
  '000022222222222220000000',
  '000022220022222220000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
];

/** The tide reaches every tile of sand and every tile of the low causeway. */
const tide = elevation.map((row, z) => [...row].map((ch, x) => (ch === '0' && terrain[z]![x] !== '~' ? 't' : ' ')).join(''));

export const saintmichel: WorldDef = {
  id: 'saintmichel',
  palette: {
    colors: { granite: '#8E9095', slate: '#44586C', sand: '#DCCDAA', seaGrey: '#6F9CA4', moss: '#7F9A6C', gilt: '#D9A441' },
    sky: ['#B7C9D3', '#E4E2D6', '#F2E9D8'],
    ground: '#D6D2C6', path: '#AE9370', high: '#EFEADB', cliff: '#96938C', water: '#6F9CA4', waterDeep: '#4D7C88',
    accent: '#D9A441', enemy: '#4E6E78', enemyTrim: '#2C3A44',
  },
  map: {
    terrain,
    elevation,
    tide,
    routes: {
      causeway: [[23, 6], [19, 6], [19, 12], [13, 12], [13, 9], [4, 9], [4, 7], [14, 7], [14, 5], [8, 5], [8, 3]],
    },
    airRoutes: { causeway: [[23, 6], [20, 9], [16, 11], [12, 9.5], [8, 8], [7, 6.5], [10, 5.5], [9, 4], [8, 3]] },
    bridges: [
      // The rampart walk carried over the harbour mouth on one stone arch. The sea passes under it.
      { from: [10, 9], to: [7, 9], style: 'arch' },
    ],
    // Granite skerries in the bay. None stands beside the road or in a pool, where the floats want to be.
    reefs: [[2, 12], [3, 13], [6, 13], [1, 4], [17, 1], [21, 2], [23, 13]],
    scenery: [
      // One merged item each for the low, map-wide dressing, so the bay stays within a few draw calls.
      { type: 'flats', x: 8, z: 3, rot: 0, scale: 1 },
      { type: 'ramparts', x: 8, z: 3, rot: 0, scale: 1 },
      { type: 'skerries', x: 8, z: 3, rot: 0, scale: 1 },
      // The abbey: the north range along the back, the church either side of Her.
      { type: 'range', x: 8.5, z: 1, rot: 0, scale: 1, n: 8 },
      { type: 'nave', x: 6, z: 2.5, rot: 0, scale: 1 },
      { type: 'choir', x: 9.6, z: 2.5, rot: 0, scale: 1 },
      { type: 'cloister', x: 10.5, z: 2, rot: 0, scale: 1 },
      { type: 'well', x: 10, z: 4, rot: 0, scale: 1 },
      // The village: houses against the terrace wall, a tower at each end of the rampart, a garden by the street.
      { type: 'tower', x: 4, z: 6, rot: 0, scale: 1 },
      { type: 'houses', x: 7, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'houses', x: 11, z: 6, rot: 0, scale: 1, n: 2 },
      { type: 'garden', x: 6, z: 8, rot: 0, scale: 1 },
      { type: 'inn', x: 11, z: 8, rot: 0, scale: 1 },
      // The sands: beached boats, tide gauges, mussel stakes, a salt-meadow sheep or two.
      { type: 'gauge', x: 17, z: 6, rot: 0, scale: 1 },
      { type: 'gauge', x: 18, z: 9, rot: 0, scale: 1 },
      { type: 'gauge', x: 10, z: 10, rot: 0, scale: 1 },
      { type: 'gauge', x: 20, z: 12, rot: 0, scale: 1 },
      { type: 'beached', x: 10, z: 12, rot: 0.5, scale: 1 },
      { type: 'beached', x: 22, z: 9.9, rot: -0.4, scale: 0.9 },
      { type: 'meadow', x: 11.5, z: 13, rot: 0, scale: 1 },
      { type: 'meadow', x: 17.5, z: 13, rot: 0, scale: 1 },
      { type: 'meadow', x: 22, z: 4.5, rot: 0, scale: 1 },
      { type: 'stakes', x: 18.5, z: 4, rot: 0, scale: 1 },
      { type: 'stakes', x: 22, z: 7, rot: 1.57, scale: 0.8 },
      { type: 'stakes', x: 17, z: 5, rot: 0.6, scale: 0.7 },
      { type: 'beached', x: 21, z: 11, rot: 0.2, scale: 0.8 },
      // Afloat: fishing boats out in the bay, clear of the water beside the road.
      { type: 'boat', x: 2.2, z: 8.2, rot: 0.3, scale: 1 },
      { type: 'boat', x: 5.4, z: 12.3, rot: -0.2, scale: 0.9 },
      { type: 'boat', x: 19.5, z: 1.4, rot: 0.1, scale: 0.9 },
    ],
    shiftSite: { x: 13, z: 12, kind: 'tidalRoad', note: 'At a spring tide the causeway could vanish for a whole wave and send the march round by the sands.' },
  },
  miniBoss: {
    id: 'quickmire', defence: 'none', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'quicksand', every: 11, telegraph: 1, params: { radius: 2.5, duration: 5, rateMul: 0.5, sink: 3 } }],
  },
  boss: {
    id: 'tideWarden', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'springTide', atHp: [0.7, 0.4], telegraph: 1.2, params: {} },
      { type: 'tideborne', telegraph: 0, params: { speedMul: 1.4 } },
      { type: 'anchorCast', every: 13, telegraph: 1.2, params: { range: 4.5, stun: 4, halt: 1 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'storm',
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 56 },
  eggs: [
    // A weathervane that is a fish, not a cock: on the west tower, the inn or the abbey's stair turret. Each has
    // road or scenery ground in front of it, so no tower can stand between it and the camera.
    { id: 'saintmichel.vane', spots: [{ x: 4, y: 2.62, z: 6 }, { x: 11, y: 1.92, z: 7.94 }, { x: 4.66, y: 3.65, z: 1 }] },
    // A sheep of the salt meadows that has put on a diver's helmet for the tide. Each meadow has the road, the
    // rim or more meadow in front of it, so nothing can be built between the sheep and the camera.
    { id: 'saintmichel.sheep', spots: [{ x: 22.3, y: 0.02, z: 4.7 }, { x: 17.8, y: 0.02, z: 13.1 }, { x: 11.3, y: 0.02, z: 13.1 }] },
    // A message in a bottle, caught against a skerry where nothing can float in front of it.
    { id: 'saintmichel.bottle', spots: [{ x: 2.32, y: -0.08, z: 12.34 }, { x: 6.3, y: -0.08, z: 13.28 }, { x: 23.2, y: -0.08, z: 13.25 }] },
  ],
  unlocks: [],
  stageEvent: 'theTide',
  // Kanagawa's counts grown a little (§10.2): the road is as long and the tide takes the low towers for a third of the time.
  waves: [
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
        { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 20, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 18 },
        { unit: 'flyer', count: 20, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
        { unit: 'soldier', count: 18, delay: 18 }, { unit: 'soldier', count: 20, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'runner', count: 26, delay: 38 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 9 }, { unit: 'runner', count: 13, delay: 30 }] },
  ],
};
