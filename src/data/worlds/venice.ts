import type { WorldDef } from '../types';

/**
 * Where the gondolas travel (the art's `animate` reads this): each is [x0, z0, x1, z1] over open water, to and fro.
 * Every tile a lane crosses is listed in `reefs` below, so nothing can float where a gondola passes and a
 * gondola never hides a water form. Two share the middle of the Grand Canal, end to end (the second passes
 * under the high bridge); the third crosses the western lagoon behind the islands.
 */
export const GONDOLA_LANES: [number, number, number, number][] = [
  [1, 10, 10, 10],
  [12, 10, 21, 10],
  [0, 2, 0, 8],
];

// A city on the water (decision 44, .claude/rules/worlds-and-maps.md), and a walk through it (decision 50). Three islands of pale
// stone lie one behind the other with a canal between each pair: the little landing island in front, the middle
// island with its boat basin and its campo, and the long north bank where She stands. The road:
//
//   the landing stage → a dog-leg up the alley behind the customs house → the stair of the high bridge, which
//   leaps the Grand Canal and the far quay in one arch → down its far stair, round the boat basin and back along
//   that quay, UNDER the bridge it came over → up the alley by the campo → the little bridge over the rio →
//   the north bank: east, down to the water's edge (the stretch that faces the basin across the rio), up the
//   alley between the houses, and round into the square to Her bell tower.
//
// So the road goes over itself once, and twice it runs along both banks of a narrow water: the best places to
// stand are afloat (decision 39). Two levels and the stairs between them: the quays (0), and the north bank with
// the heads of both bridges (3). The only other heights are the two landings of a stair (1 and 2).
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  0  the palaces stand in this water
  '~~~HHsHHsHHsHHHPPPHsHHH~', //  1  the north bank: perches between the houses; the alley's top from (15, 1) to (17, 1)
  '~~~..s..PPPP...P.PPPM..~', //  2  Her at (20, 2)
  '~~~s....P.sPPPPP..s..ss~', //  3  the north quay; the road walks the water's edge from (11, 3) to (15, 3)
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  4  the rio: two tiles wide in the west, one where it passes the basin
  '~~~~~~~~~~~~~~PPPPP.~~~~', //  5  the middle island: the high bridge's stair comes down column 14 to (14, 5)
  '~~~~~~~.PPPP.sP~~~P.~~~~', //  6  the little bridge's head at (8, 6); the boat basin, (15..17, 6..7), with the road all round it
  '~~~~~~~...sP.sP~~~P.~~~~', //  7  the campo and its tree at (10, 7); the high bridge's head at (14, 7)
  '~~~~~~~....PPPPPPPP.~~~~', //  8  the south quay: the road passes under the high bridge at (14, 8)
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  9  the Grand Canal: three tiles wide,
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 10  the gondolas keep its middle
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 11
  '~~~~~ss..PPPPPP..~~~~~~~', // 12  the landing island: the high bridge's stair climbs east to its head at (14, 12)
  '~~~~~~EPPP...s....~~~~~~', // 13  the landing stage at (6, 13)
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 14  the lagoon
];

// Heights in half units, written out in full.
const elevation = [
  '000000000000000000000000',
  '000333333333333333333330',
  '000333333333333333333330',
  '000333333333333333333330',
  '000000000000000000000000',
  '000000000000001000000000', // (14, 5): the foot of the high bridge's north stair
  '000000003210002000000000', // (8, 6): the head of the little bridge, its stair climbing west from (10, 6)
  '000000000000003000000000', // (14, 7): the north head of the high bridge
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000123000000000', // the south stair, and the head at (14, 12)
  '000000000000000000000000',
  '000000000000000000000000',
];

const row = (z: number, from: number, to: number, skip: number[] = []): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = from; x <= to; x++) if (!skip.includes(x)) out.push([x, z]);
  return out;
};

export const venice: WorldDef = {
  id: 'venice',
  palette: {
    colors: { stone: '#EFE5D2', terracotta: '#BF6B48', plaster: '#DDA98F', lagoon: '#4C9A96', brass: '#D3A23F', lacquer: '#27303A' },
    sky: ['#B5D3D6', '#EFE3CF', '#F6E9D8'],
    ground: '#EDE3CF', path: '#CFB28A', high: '#F8F2E5', cliff: '#C79A80', water: '#4C9A96', waterDeep: '#2F7672',
    accent: '#D3A23F', enemy: '#5A4668', enemyTrim: '#D3A23F',
  },
  map: {
    terrain,
    elevation,
    routes: {
      riva: [
        [6, 13], [9, 13], [9, 12], [14, 12], [14, 5], [18, 5], [18, 8], [11, 8], [11, 6], [8, 6], [8, 2], [11, 2], [11, 3], [15, 3], [15, 1], [17, 1],
        [17, 2], [20, 2],
      ],
    },
    airRoutes: { riva: [[6, 13], [9, 11], [13, 8.2], [16, 5], [18.5, 3], [20, 2]] },
    bridges: [
      // The high bridge: one stone arch over the Grand Canal, tall enough for a gondolier to pass under standing,
      // and a second, smaller arch over the quay beyond it, where the road comes back underneath.
      { from: [14, 12], to: [14, 7], style: 'high' },
      // The little bridge over the rio.
      { from: [8, 6], to: [8, 3], style: 'little' },
    ],
    // Water nothing floats on. Here it is not rock: the palaces along the back stand in theirs, the gondolas
    // keep their lanes (GONDOLA_LANES), three are mooring places (two off the landing island, one at the square),
    // and the rest lie at the back of a house or of the high bridge's stair, where a hull would be hidden from the
    // camera by the walls in front of it.
    reefs: [
      ...row(0, 2, 23),
      ...row(10, 0, 22, [14]),
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [4, 11], [5, 11],
      [12, 11], [13, 11],
      [12, 5], [13, 5],
      [8, 14], [15, 14],
      [23, 1], [23, 3],
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'waterways', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'palaces', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'poles', x: 20, z: 2, rot: 0, scale: 1 },
      // The north bank: houses between the perches, all with a palace behind them and nothing else.
      { type: 'house', x: 5, z: 1.05, rot: 0, scale: 0.92, n: 1 },
      { type: 'house', x: 8, z: 1.05, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 11, z: 1.05, rot: 0, scale: 0.95, n: 3 },
      { type: 'loggia', x: 19, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 5, z: 2, rot: 0, scale: 1 },
      { type: 'steps', x: 3, z: 3, rot: 0, scale: 1 },
      { type: 'stall', x: 10, z: 3, rot: 0, scale: 1, n: 1 },
      // Her square: the well-head in front of Her, a flagstaff and a lamp at the eastern quay.
      { type: 'well', x: 18, z: 3, rot: 0, scale: 1 },
      { type: 'flagstaff', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'lamp', x: 22, z: 3, rot: 0, scale: 1 },
      // The middle island: a lamp and cargo in the lee of the high bridge's stair, and the campo's tree.
      { type: 'lamp', x: 13, z: 6, rot: 0, scale: 1 },
      { type: 'crates', x: 13, z: 7, rot: 0.4, scale: 0.9 },
      { type: 'tree', x: 10, z: 7, rot: 0, scale: 1 },
      // The landing island: the customs house by the landing stage, a market stall on the quay.
      { type: 'house', x: 5, z: 12, rot: 0, scale: 0.9, n: 7 },
      { type: 'house', x: 6, z: 12, rot: 0, scale: 0.8, n: 8 },
      { type: 'stall', x: 13, z: 13, rot: 0, scale: 1, n: 0 },
      // Afloat and moored: each keeps its own tile (.claude/rules/worlds-and-maps.md, AFLOAT).
      { type: 'barge', x: 5, z: 13, rot: 0, scale: 1 },
      { type: 'gondola', x: 8, z: 14.08, rot: 0, scale: 0.78 },
      { type: 'gondola', x: 15, z: 14.08, rot: Math.PI, scale: 0.78 },
      { type: 'gondola', x: 23, z: 2, rot: Math.PI / 2, scale: 1 },
    ],
    shiftSite: { x: 14, z: 10, kind: 'drawBridge', note: 'The high bridge could lift for a passing barge and send the road round by ferry.' },
  },
  miniBoss: {
    id: 'clockworkColumbine', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'windUp', every: 11, telegraph: 2, params: { halt: 1, vuln: 1.5, speedMul: 1.9, dash: 3 } }],
  },
  boss: {
    id: 'midnightStriker', defence: 'armour', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'acquaAlta', every: 16, telegraph: 1.5, params: { radius: 5, toss: 3, halt: 1 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      // At half health the bronze cracks: the Armour goes and he comes on faster.
      { type: 'enrage', atHp: [0.5], telegraph: 1, params: { shedArmour: 1, speedMul: 1.25 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'storm',
  music: { key: 'G', scale: [0, 2, 4, 7, 9], bpm: 60 },
  eggs: [
    // A cat asleep in a moored gondola: one for each mooring place.
    { id: 'venice.cat', spots: [{ x: 8.05, y: 0.1, z: 14.08 }, { x: 14.95, y: 0.1, z: 14.08 }, { x: 23, y: 0.1, z: 2.05 }] },
    // A carnival mask somebody hung on a mooring pole and forgot.
    { id: 'venice.mask', spots: [{ x: 8.45, y: 0.42, z: 14.42 }, { x: 15.45, y: 0.42, z: 14.42 }, { x: 23.05, y: 0.42, z: 1.3 }] },
    // A pigeon in a paper hat on a palace chimney, far above anything that could stand in front of it.
    { id: 'venice.pigeon', spots: [{ x: 5.62, y: 3.22, z: 0.05 }, { x: 10.62, y: 3.42, z: 0.05 }, { x: 14.12, y: 3.12, z: 0.05 }] },
  ],
  unlocks: [],
  // Kanagawa's counts grown a little, with more in the air: the birds cut every corner of the road, straight across both canals,
  // and of the four water forms only the Ballista barge can reach them.
  waves: [
    { groups: [{ unit: 'runner', count: 22, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 13, delay: 0 }, { unit: 'runner', count: 16, delay: 9 }, { unit: 'flyer', count: 5, delay: 16 },
        { unit: 'runner', count: 26, delay: 22 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 14, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 4, delay: 11 },
        { unit: 'soldier', count: 20, delay: 16 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 14, delay: 16 },
        { unit: 'runner', count: 26, delay: 25 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 18, delay: 15 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 20, delay: 16 },
        { unit: 'soldier', count: 20, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 24, delay: 3 }, { unit: 'runner', count: 22, delay: 16 },
        { unit: 'flyer', count: 22, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
        { unit: 'soldier', count: 18, delay: 17 }, { unit: 'soldier', count: 18, delay: 30 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 14, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
        { unit: 'runner', count: 24, delay: 19 }, { unit: 'flyer', count: 16, delay: 27 }, { unit: 'runner', count: 24, delay: 34 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 9 }, { unit: 'runner', count: 13, delay: 28 }] },
  ],
};
