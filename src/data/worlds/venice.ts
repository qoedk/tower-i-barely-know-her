import type { WorldDef } from '../types';

/**
 * Where the gondolas travel (the art's `animate` reads this): each is [x0, z0, x1, z1] over open water, to and fro.
 * Every tile a lane crosses is listed in `reefs` below, so nothing can float where a gondola passes and a
 * gondola never hides a water form. Two share the middle of the Grand Canal, end to end (the second passes
 * under the high bridge); the third crosses the western lagoon behind the islands.
 */
export const GONDOLA_LANES: [number, number, number, number][] = [
  [1, 9, 7, 9],
  [9, 9, 20, 9],
  [0, 2, 0, 8],
];

// A city on the water (decision 44, docs/WORLDS.md). Three thin islands of pale stone lie one behind the other
// with a canal between each pair, and the road is one long S:
//
//   the landing stage → east along the Riva, the southern quay → the high bridge over the Grand Canal →
//   back west along the middle island → the little bridge over the rio → east along the north bank, with one
//   jog down to the water's edge and back → the square, and Her bell tower.
//
// So each canal has a leg of the road on both of its banks: the best places to stand are afloat (decision 39),
// and dry ground is three narrow strips. Three levels only: the quays (0), the landing half-way up each bridge
// stair (1), and the bridge heads and the north bank where She stands (2).
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  0  the palaces stand in this water
  '~~~HHHsHHsHHsHHsHsHsHHH~', //  1  the north bank: perches between the houses
  '~~~..PPPPPPP...PPPPPM..~', //  2  Her at (20, 2)
  '~~~s.P..s..PPPPP..s..ss~', //  3  the north quay; the road comes down to the water from (11, 3) to (15, 3)
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  4  the rio: two tiles wide and open all the way
  '~~~~~~~~~...~~~~~~~~~~~~', //  5  where the middle island swells into a little square
  '~~~~sP.........ss..~~~~~', //  6  the middle island
  '~~~~sPPPPPPPPPPPP..~~~~~', //  7
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  8  the Grand Canal: three tiles wide,
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  9  the gondolas keep its middle
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 10
  '~ss......s......P..~~~~~', // 11  the south bank
  '~EPPPPPPPPPPPPPPP..~~~~~', // 12  the Riva: the lagoon laps at its foot
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 13
];

// Heights in half units, written out in full.
const elevation = [
  '000000000000000000000000',
  '000222222222222222222220',
  '000222222222222222222220',
  '000222222222222222222220',
  '000000000000000000000000',
  '000000000000000000000000',
  '000002000000000000000000', // (5, 6): the head of the little bridge
  '000001000000000120000000', // (5, 7) and (15, 7) are landings; (16, 7) the head of the high bridge
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000020000000', // (16, 11): the south head of the high bridge
  '000000000000000010000000', // (16, 12): its landing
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
      riva: [[1, 12], [16, 12], [16, 7], [5, 7], [5, 2], [11, 2], [11, 3], [15, 3], [15, 2], [20, 2]],
    },
    airRoutes: { riva: [[1, 12], [6, 10.2], [11, 7.6], [15, 4.6], [18, 2.8], [20, 2]] },
    bridges: [
      // The high bridge: one stone arch over the Grand Canal, tall enough for a gondolier to pass under standing.
      { from: [16, 11], to: [16, 7], style: 'high' },
      // The little bridge over the rio.
      { from: [5, 6], to: [5, 3], style: 'little' },
    ],
    // Water nothing floats on. Here it is not rock: the palaces along the back stand in theirs, the gondolas
    // keep their lanes (GONDOLA_LANES), three are mooring places (two off the Riva, one at the square), and the
    // rest lie at the back of a house, where a hull would be hidden from the camera by the walls in front of it.
    // Dry ground two tiles deep, which the Catapult needs, is kept in six places and no more.
    reefs: [
      ...row(0, 2, 23),
      ...row(9, 0, 21, [16]),
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
      [0, 10], [1, 10], [2, 10],
      [14, 5],
      [5, 13], [12, 13],
      [23, 1], [23, 3],
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'waterways', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'palaces', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'poles', x: 20, z: 2, rot: 0, scale: 1 },
      // The north bank: houses between the perches, all with a palace behind them and nothing else.
      { type: 'house', x: 6, z: 1.05, rot: 0, scale: 0.92, n: 1 },
      { type: 'house', x: 9, z: 1.05, rot: 0, scale: 1, n: 2 },
      { type: 'tree', x: 12, z: 1.05, rot: 0, scale: 1 },
      { type: 'house', x: 15, z: 1.05, rot: 0, scale: 0.95, n: 3 },
      { type: 'house', x: 17, z: 1.05, rot: 0, scale: 0.9, n: 4 },
      { type: 'loggia', x: 19, z: 1, rot: 0, scale: 1 },
      { type: 'steps', x: 3, z: 3, rot: 0, scale: 1 },
      { type: 'stall', x: 8, z: 3, rot: 0, scale: 1, n: 1 },
      // Her square: the well-head in front of Her, a flagstaff and a bench at the eastern quay.
      { type: 'well', x: 18, z: 3, rot: 0, scale: 1 },
      { type: 'flagstaff', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'lamp', x: 22, z: 3, rot: 0, scale: 1 },
      // The middle island: low things at its west end, and a house and a pile of cargo by the high bridge.
      { type: 'crates', x: 4, z: 6, rot: 0, scale: 1 },
      { type: 'lamp', x: 4, z: 7, rot: 0, scale: 1 },
      { type: 'house', x: 15, z: 6, rot: 0, scale: 0.9, n: 5 },
      { type: 'crates', x: 16, z: 6, rot: 0.4, scale: 0.9 },
      // The south bank: the customs house by the landing stage, a market stall on the quay.
      { type: 'house', x: 1, z: 11, rot: 0, scale: 0.9, n: 7 },
      { type: 'house', x: 2, z: 11, rot: 0, scale: 0.8, n: 8 },
      { type: 'stall', x: 9, z: 11, rot: 0, scale: 1, n: 0 },
      // Afloat and moored: each keeps its own tile (docs/MAPS.md, AFLOAT).
      { type: 'barge', x: 0, z: 12, rot: 0, scale: 1 },
      { type: 'gondola', x: 5, z: 13.08, rot: 0, scale: 0.78 },
      { type: 'gondola', x: 12, z: 13.08, rot: Math.PI, scale: 0.78 },
      { type: 'gondola', x: 23, z: 2, rot: Math.PI / 2, scale: 1 },
    ],
    shiftSite: { x: 16, z: 9, kind: 'drawBridge', note: 'The high bridge could lift for a passing barge and send the road round by ferry.' },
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
    { id: 'venice.cat', spots: [{ x: 5.05, y: 0.1, z: 13.08 }, { x: 11.95, y: 0.1, z: 13.08 }, { x: 23, y: 0.1, z: 2.05 }] },
    // A carnival mask somebody hung on a mooring pole and forgot.
    { id: 'venice.mask', spots: [{ x: 5.45, y: 0.42, z: 13.42 }, { x: 12.45, y: 0.42, z: 13.42 }, { x: 23.05, y: 0.42, z: 1.3 }] },
    // A pigeon in a paper hat on a palace chimney, far above anything that could stand in front of it.
    { id: 'venice.pigeon', spots: [{ x: 5.62, y: 2.72, z: 0.05 }, { x: 10.62, y: 2.92, z: 0.05 }, { x: 14.12, y: 2.62, z: 0.05 }] },
  ],
  unlocks: [],
  // Kanagawa's counts grown a little and sent closer together, with more in the air: the birds cut the corner
  // across both canals, and of the four water forms only the Ballista barge can reach them.
  waves: [
    { groups: [{ unit: 'runner', count: 22, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 13, delay: 0 }, { unit: 'runner', count: 16, delay: 8 }, { unit: 'flyer', count: 5, delay: 14 },
        { unit: 'runner', count: 26, delay: 19 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 14, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 4, delay: 10 },
        { unit: 'soldier', count: 20, delay: 14 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 20, delay: 4 }, { unit: 'runner', count: 14, delay: 14 },
        { unit: 'runner', count: 26, delay: 22 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 18, delay: 13 }] },
    {
      groups: [
        { unit: 'flyer', count: 24, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 20, delay: 13 },
        { unit: 'soldier', count: 20, delay: 21 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 13 },
        { unit: 'flyer', count: 26, delay: 21 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 22, delay: 5 }, { unit: 'shieldbearer', count: 9, delay: 8 },
        { unit: 'soldier', count: 18, delay: 13 }, { unit: 'soldier', count: 20, delay: 23 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 17, delay: 3 }, { unit: 'soldier', count: 22, delay: 7 },
        { unit: 'runner', count: 26, delay: 15 }, { unit: 'flyer', count: 18, delay: 20 }, { unit: 'runner', count: 26, delay: 25 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 8 }, { unit: 'runner', count: 13, delay: 24 }] },
  ],
};
