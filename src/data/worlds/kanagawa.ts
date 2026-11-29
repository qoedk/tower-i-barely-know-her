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

// A woodblock diorama of sea rocks (DECISIONS 16, docs/MAPS.md). Columns 0 to 2 are open water where the
// great wave stands. The boat lands on the low beach beside it, and the boardwalk climbs from there to Her:
//
//   beach → zigzag past the first rocks → a stilted span along the back → south down the east side of the
//   great stack and west along its tide-washed foot → up the stair on its west side → along its head and
//   east over the red drum bridge, above the boardwalk walked a minute ago → down a stilted stair to the
//   tide again, over a little bridge, up the far side of the channel → the high bridge to the lighthouse.
//
// The route always keeps a lane of open water on its left hand: Umibōzu wades in it.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~ss~~~~~~~~~~~~', //  0  far stacks
  '~~~~~s~~s.HH..~~~~~ssss~', //  1  the back rock; the crag behind the lighthouse
  '~~~~.HH~..HH..~~~~.Hssss', //  2
  '~~~~.HH~~~~~~~~ss~.H.Mss', //  3  row 3 is the wading lane behind the stilted span; Her at (21, 3)
  '~~~s...PP~~~PP~HHH~~~Ps~', //  4  the span (9..11, 4) is a bridge; the perch at (15..17, 4..5)
  '~~~..~~P~~~~~P~...~~~~~~', //  5  the strait under the lighthouse bridge, open to the east
  '~~~..PPP~PPPPP~P~~~~~~~~', //  6  the head of the great stack; the drum bridge crosses (13, 6) and (14, 6)
  '~~~.~P..~P.HHP~P~PPPPP~~', //  7  the stair along the back of the headland
  '~~~~~P..~P.HHP~P~P..HHs~', //  8
  '~~~PPPs.~P..sP~P~P.....s', //  9
  '~~~P....~PPPPP.P~P......', // 10  the foot of the stack, and the little bridge over (16, 10)
  '~~~P....~.~~~~.........~', // 11  the sandbars
  '~~~E..s..........sss~~~~', // 12
  '~~ssss~~~~~~~~~~~~~~~~~~', // 13  the beach
];

// Heights in half units, written out in full. Level 1 is the low ground the tide reaches: the beach, the
// sandbars and the foot of the great stack. The stack's head is 5 and its crown 6, the perch 6, the headland
// climbs 2 to 7 from the front to the back, and Her stands at 8: three and a half units above the beach.
// Ground in front of a stretch of path (larger x or z) is never more than a half step above it.
const elevation = [
  '000000000077000000000000',
  '000005005555550000077880',
  '000034404444440000567886',
  '000034400000000660566876',
  '000233333000330666000770',
  '000220030000020666000000',
  '000112220555520500000000',
  '000102330466620404567700',
  '000001330356610303566650',
  '000111220245510202444443',
  '000111110111111101333333',
  '000111110100001112222220',
  '000111111111111112220000',
  '001111000000000000000000',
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
      boat: [[3, 12], [3, 9], [5, 9], [5, 6], [7, 6], [7, 4], [13, 4], [13, 10], [9, 10], [9, 6], [15, 6], [15, 10], [17, 10], [17, 7], [21, 7], [21, 3]],
    },
    airRoutes: { boat: [[3, 12], [5, 8], [8, 4.5], [11, 8], [14, 6.5], [16, 9], [18, 7.5], [21, 6], [21, 3]] },
    bridges: [
      // The back boardwalk: an open span on stilts.
      { from: [8, 4], to: [12, 4], style: 'stilts' },
      // The drum bridge off the head of the great stack, over the boardwalk below and the channel beyond it.
      { from: [12, 6], to: [15, 6], style: 'drum' },
      // A little arched bridge at the bottom of the dip: the only dry step between two tide tiles.
      { from: [15, 10], to: [17, 10], style: 'drum' },
      // The high bridge over the strait to the lighthouse rock.
      { from: [21, 7], to: [21, 4], style: 'drum' },
    ],
    scenery: [
      // One merged item each for the low, map-wide dressing, so the print stays within a few draw calls.
      { type: 'boardwalk', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'tideMarks', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'cliffs', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'foam', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'seaRocks', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'shoreDetail', x: 21, z: 3, rot: 0, scale: 1 },
      // The beach.
      { type: 'beachedBoat', x: 3.1, z: 13.05, rot: 0.35, scale: 1 },
      { type: 'nets', x: 2.2, z: 13.2, rot: 0, scale: 1 },
      { type: 'lantern', x: 6, z: 12, rot: 0, scale: 1 },
      // Inside the print: a lantern on the first rock, a pine inside the loop, a boat moored between the
      // sandbars and another under the lighthouse, drying nets on the long sandbar, a wayside shrine.
      { type: 'lantern', x: 6, z: 9, rot: 0, scale: 1 },
      { type: 'pine', x: 12.05, z: 9.05, scale: 0.72, rot: 0 },
      { type: 'boat', x: 8.05, z: 12.75, rot: 0, scale: 0.9 },
      { type: 'boat', x: 22.5, z: 5.6, rot: 0, scale: 0.85 },
      { type: 'shrine', x: 22, z: 8, rot: 0, scale: 1 },
      { type: 'pine', x: 15.1, z: 3, scale: 0.9, rot: 0 },
      { type: 'lantern', x: 16, z: 3, rot: 0, scale: 1 },
      { type: 'nets', x: 17.5, z: 12, rot: 0, scale: 1 },
      { type: 'pine', x: 19, z: 12.1, scale: 0.6, rot: 0 },
      // The back and the rim: tall things that hide nothing.
      { type: 'pine', x: 5, z: 1, scale: 1.1, rot: 0 },
      { type: 'pine', x: 3, z: 4, scale: 0.8, rot: 0 },
      { type: 'pine', x: 8, z: 1, scale: 0.9, rot: 0 },
      { type: 'pine', x: 10.1, z: 0, scale: 1.2, rot: 0 },
      { type: 'lantern', x: 11, z: 0, rot: 0, scale: 1 },
      { type: 'pine', x: 19.1, z: 1, scale: 1.05, rot: 0 },
      { type: 'pine', x: 20.1, z: 1.1, scale: 0.8, rot: 0 },
      { type: 'pine', x: 22.1, z: 1.1, scale: 1.2, rot: 0 },
      { type: 'pine', x: 23, z: 2.1, scale: 0.85, rot: 0 },
      { type: 'lantern', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'lantern', x: 22, z: 4, rot: 0, scale: 1 },
      { type: 'pine', x: 23, z: 3.1, scale: 0.9, rot: 0 },
      { type: 'pine', x: 23, z: 9.1, scale: 0.8, rot: 0 },
      { type: 'stack', x: 14.2, z: 2.2, scale: 1.2, rot: 0 },
      { type: 'stack', x: 17, z: 1.6, scale: 0.9, rot: 0 },
      { type: 'stack', x: 6.6, z: 0.1, scale: 0.9, rot: 0 },
      { type: 'stack', x: 22.6, z: 12.4, scale: 0.9, rot: 0 },
      { type: 'boat', x: 13.4, z: 13.1, rot: 0, scale: 1 },
      { type: 'tribar', x: 20.3, z: 12.25, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 16, z: 10, kind: 'drawPier', note: 'The little bridge could draw back with the tide and send the route round the sandbar.' },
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
    { id: 'kanagawa.boot', spots: [{ x: 8.8, y: 0, z: 13.02 }, { x: 23.21, y: 0, z: 5.86 }, { x: 14.23, y: 0, z: 13.4 }] },
    // The print's red seal, standing in a corner of the sheet.
    { id: 'kanagawa.seal', spots: [{ x: 22.9, y: 0.1, z: 13.0 }, { x: 22.9, y: 0.1, z: 0.1 }, { x: 6.2, y: 0.1, z: 13.1 }] },
  ],
  unlocks: [],
  stageEvent: 'theWave',
  // §10.2: Greece's counts grown 12% a world, which is about double here, at the default spacings. Coins scale
  // with the world (decision 17), so the opening waves no longer have to be thin.
  waves: [
    { groups: [{ unit: 'runner', count: 20, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 12, delay: 0 }, { unit: 'runner', count: 14, delay: 14 }, { unit: 'flyer', count: 4, delay: 24 },
        { unit: 'runner', count: 24, delay: 31 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 20, delay: 3 }, { unit: 'shieldbearer', count: 3, delay: 16 },
        { unit: 'soldier', count: 18, delay: 23 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 12, delay: 22 },
        { unit: 'runner', count: 24, delay: 35 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 6 }, { unit: 'runner', count: 16, delay: 22 }] },
    {
      groups: [
        { unit: 'flyer', count: 18, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 18, delay: 25 },
        { unit: 'soldier', count: 18, delay: 43 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 24, delay: 3 }, { unit: 'runner', count: 20, delay: 24 },
        { unit: 'flyer', count: 18, delay: 44 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 16, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
        { unit: 'soldier', count: 16, delay: 22 }, { unit: 'soldier', count: 18, delay: 43 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 8, delay: 0 }, { unit: 'shieldbearer', count: 16, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
        { unit: 'runner', count: 24, delay: 26 }, { unit: 'runner', count: 24, delay: 50 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, delay: 9 }, { unit: 'runner', count: 12, delay: 30 }] },
  ],
};
