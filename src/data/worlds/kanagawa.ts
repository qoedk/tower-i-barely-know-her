import type { WorldDef } from '../types';

/**
 * Numbers for the stage event (§9.7). The Wave breaks during the wave that follows waves 3, 6 and 9, so that
 * there is something on the low piers for it to catch; `delay` is seconds from that wave's first spawn to the swell.
 */
export const GREAT_WAVE = {
  afterWaves: [3, 6, 9],
  /** Endless mode keeps the rhythm: every third wave past the tenth. */
  endlessEvery: 3,
  delay: 12,
  swell: 3,
  pushTiles: 2,
  disable: 3,
};

// A woodblock print of three sea rocks (DECISIONS 16 and 25, .claude/rules/worlds-and-maps.md). Columns 0 to 2 are open water
// where the great wave stands. Three levels only: the beaches the tide reaches (1), the flat heads of the
// rocks (3), and the high ground at the back (5) where Her lighthouse and the perches stand.
//
//   beach → up the west side of the first rock, along its back and down its east side to the tide again →
//   a plank span over the channel → up the west side of the great rock, along its back, round the cleft
//   (the one switchback) and a little way down its east side → the red drum bridge → up the lighthouse rock.
//
// The route always keeps a lane of open water on its left hand: Umibōzu wades in it.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  0
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  1
  '~~~~~~~~~~~~~~~~~~~~~sss', //  2  the crag behind the lighthouse
  '~~~~s....s~~s..s...~~sss', //  3  the back ridges of the two rocks
  '~~~~HHHHHH~~HHHsHHH~~Mss', //  4  Her at (21, 4)
  '~~~~~~~~~~~~~~~~~~~~~PHH', //  5  the wading lane behind both rocks
  '~~~PPPPPPP~~PPP~PPP~~PHH', //  6  the cleft at (15, 6..9)
  '~~~P....sP~~P.P~P.P~~PH.', //  7
  '~~~P.....P~~P.P~P.P~~P..', //  8
  '~~~P.....P~~P.P~P.P~~P..', //  9
  '~~~P.....P~~P.PPP.P~~P..', // 10  the drum bridge crosses (19, 10) and (20, 10)
  '~~~P.....P~~P......~~s..', // 11  the beaches
  '~~~E....sP~~P.....s~~~~~', // 12  the plank span crosses (10, 12) and (11, 12)
  '~~ssss....~~~....~~~~~~~', // 13
];

// Heights in half units, written out in full. 1 is the beach, 3 the head of a rock, 5 the high ground.
const elevation = [
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000555',
  '000055555500555555500555',
  '000055555500555555500555',
  '000000000000000000000555',
  '000333333300333033300555',
  '000333333300333033300555',
  '000333333300333033300555',
  '000333333300333033300555',
  '000333333300333333300333',
  '000111111100111111100333',
  '000111111100111111100000',
  '001111111100011110000000',
];

/** The tide reaches every tile of low ground. */
const tide = elevation.map((row, z) => [...row].map((ch, x) => (ch === '1' && terrain[z]![x] !== '~' ? 't' : ' ')).join(''));

export const kanagawa: WorldDef = {
  id: 'kanagawa',
  palette: {
    colors: { prussian: '#1D3557', midBlue: '#457B9D', foam: '#A8DADC', paper: '#F1E9D2', sand: '#E0C9A6', keyLine: '#2B2B33', sealRed: '#B5121B' },
    sky: ['#B9CBC8', '#F1E9D2', '#F1E9D2'],
    ground: '#E0C9A6', path: '#C9AD80', high: '#F1E9D2', cliff: '#B39C74', water: '#28487A', waterDeep: '#1D3557',
    accent: '#457B9D', enemy: '#457B9D', enemyTrim: '#2B2B33',
  },
  map: {
    terrain,
    elevation,
    tide,
    routes: {
      boat: [[3, 12], [3, 6], [9, 6], [9, 12], [12, 12], [12, 6], [14, 6], [14, 10], [16, 10], [16, 6], [18, 6], [18, 10], [21, 10], [21, 4]],
    },
    airRoutes: { boat: [[3, 12], [5, 8], [9, 7], [11, 11], [13, 8], [16, 7.5], [19, 8], [21, 7], [21, 4]] },
    bridges: [
      // The boardwalk carried over the channel between the two beaches: an open span on stilts.
      { from: [9, 12], to: [12, 12], style: 'stilts' },
      // The red drum bridge to the lighthouse rock.
      { from: [18, 10], to: [21, 10], style: 'drum' },
    ],
    // Rocks standing in the open sea, each in its ring of foam (drawn by the print's `seaRocks`). None stands in a
    // wading lane, under a bridge, at the wave's foot, or beside a boat, a stack or an egg.
    reefs: [[8, 0], [9, 0], [9, 2], [17, 2], [20, 4], [14, 5], [18, 5], [19, 5]],
    scenery: [
      // One merged item each for the low, map-wide dressing, so the print stays within a few draw calls.
      { type: 'boardwalk', x: 21, z: 4, rot: 0, scale: 1 },
      { type: 'tideMarks', x: 21, z: 4, rot: 0, scale: 1 },
      { type: 'cliffs', x: 21, z: 4, rot: 0, scale: 1 },
      { type: 'foam', x: 21, z: 4, rot: 0, scale: 1 },
      { type: 'seaRocks', x: 21, z: 4, rot: 0, scale: 1 },
      { type: 'shoreDetail', x: 21, z: 4, rot: 0, scale: 1 },
      // The beach.
      { type: 'beachedBoat', x: 3.1, z: 13.05, rot: 0.35, scale: 1 },
      { type: 'nets', x: 2.2, z: 13.2, rot: 0, scale: 1 },
      { type: 'lantern', x: 5, z: 13, rot: 0, scale: 1 },
      // Inside the print: a pine on the first rock, drying nets on both beaches, a lantern
      // between the perches of the great rock, a wayside shrine under the lighthouse, a boat in the bay.
      { type: 'pine', x: 8.05, z: 7.05, scale: 0.7, rot: 0 },
      { type: 'nets', x: 8, z: 12, rot: 0, scale: 1 },
      { type: 'lantern', x: 15, z: 4, rot: 0, scale: 1 },
      { type: 'nets', x: 18, z: 12, rot: 0, scale: 1 },
      { type: 'shrine', x: 21, z: 11, rot: 0, scale: 1 },
      { type: 'lantern', x: 22, z: 4, rot: 0, scale: 1 },
      { type: 'boat', x: 21.8, z: 12.1, rot: 0, scale: 0.85 },
      { type: 'tribar', x: 19.3, z: 12.6, rot: 0, scale: 1 },
      // The back and the rim: tall things that hide nothing.
      { type: 'pine', x: 4.1, z: 3, scale: 1.0, rot: 0 },
      { type: 'pine', x: 9, z: 3.05, scale: 0.85, rot: 0 },
      { type: 'pine', x: 12.1, z: 3, scale: 1.1, rot: 0 },
      { type: 'pine', x: 15, z: 3.05, scale: 0.9, rot: 0 },
      { type: 'pine', x: 21.1, z: 2, scale: 0.8, rot: 0 },
      { type: 'pine', x: 22.1, z: 2.05, scale: 1.2, rot: 0 },
      { type: 'pine', x: 23, z: 2.1, scale: 0.85, rot: 0 },
      { type: 'pine', x: 22, z: 3.1, scale: 0.9, rot: 0 },
      { type: 'pine', x: 23, z: 4.1, scale: 0.9, rot: 0 },
      { type: 'stack', x: 10.6, z: 1.6, scale: 1.2, rot: 0 },
      { type: 'stack', x: 6.6, z: 0.9, scale: 0.9, rot: 0 },
      { type: 'stack', x: 19.6, z: 1.2, scale: 0.9, rot: 0 },
      { type: 'boat', x: 11.0, z: 13.2, rot: 0, scale: 0.9 },
      { type: 'boat', x: 17.9, z: 13.2, rot: 0, scale: 0.9 },
    ],
    shiftSite: { x: 10, z: 12, kind: 'drawPier', note: 'The plank span could draw back with the tide and send the route round by boat.' },
  },
  miniBoss: {
    id: 'inkOctopus', defence: 'none', healthMul: 1, speedMul: 0.75, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'inkCloud', every: 12, telegraph: 1, params: { radius: 2.5, duration: 4, rangeMul: 0.5 } }],
  },
  boss: {
    id: 'umibozu', defence: 'none', healthMul: 1, speedMul: 0.75, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'capsize', every: 20, telegraph: 1.2, params: { radius: 2, stun: 2.5, near: 3, speedMul: 1.3, haste: 3, halt: 1 } },
      { type: 'greatWave', atHp: [0.4], telegraph: 1, params: { every: 10 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'storm',
  music: { key: 'A', scale: [0, 2, 5, 7, 9], bpm: 60 },
  eggs: [
    // A claw of foam on the great wave that is really a beckoning paw. Every spot hangs over the open water
    // of column 2 (§13: never over path or buildable ground), on the lower stretches of the lip.
    { id: 'kanagawa.paw', spots: [{ x: 2.38, y: 3.93, z: 2.3 }, { x: 2.09, y: 2.78, z: 5.3 }, { x: 2.2, y: 3.26, z: 11.5 }] },
    // A far fisherman who has caught a boot: one per anchored boat, at the end of the rod.
    { id: 'kanagawa.boot', spots: [{ x: 11.75, y: 0, z: 13.47 }, { x: 22.51, y: 0, z: 12.36 }, { x: 18.65, y: 0, z: 13.47 }] },
    // The print's red seal, standing in a corner of the sheet.
    { id: 'kanagawa.seal', spots: [{ x: 22.9, y: 0.1, z: 13.0 }, { x: 22.9, y: 0.1, z: 0.1 }, { x: 3.4, y: 0.1, z: 0.3 }] },
  ],
  unlocks: [],
  stageEvent: 'theWave',
  // §10.2: Greece's counts grown 12% a world, which is about double here, at the default spacings. Coins scale
  // with the world (decision 17), so the opening waves no longer have to be thin.
  waves: [
    { groups: [{ unit: 'runner', count: 20, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 12, delay: 0 }, { unit: 'runner', count: 14, delay: 10 }, { unit: 'flyer', count: 4, delay: 18 },
        { unit: 'runner', count: 24, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 20, delay: 3 }, { unit: 'shieldbearer', count: 3, delay: 12 },
        { unit: 'soldier', count: 18, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 12, delay: 18 },
        { unit: 'runner', count: 24, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 5 }, { unit: 'runner', count: 16, delay: 16 }] },
    {
      groups: [
        { unit: 'flyer', count: 18, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 18, delay: 18 },
        { unit: 'soldier', count: 18, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 24, delay: 3 }, { unit: 'runner', count: 20, delay: 18 },
        { unit: 'flyer', count: 18, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 16, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
        { unit: 'soldier', count: 16, delay: 18 }, { unit: 'soldier', count: 18, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 16, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
        { unit: 'runner', count: 24, delay: 20 }, { unit: 'runner', count: 24, delay: 38 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, delay: 9 }, { unit: 'runner', count: 12, delay: 30 }] },
  ],
};
