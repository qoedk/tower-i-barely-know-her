import type { WorldDef } from '../types';

// Stepping stones in a lake, on three levels only (DECISIONS 25): the causeways and lake gardens, the middle
// terrace, the temple rock. Two causeways cross the lake gardens and never come near each other: the north one
// comes in at the top right and runs down the east side, the west one wanders along the front. They meet once,
// at the plaza (15, 11). From there one road takes the stair up to the terrace, sweeps round its far side,
// climbs the rope bridge to the temple rock and takes the temple stair to Her. No road crosses another.
// Build ground is a scatter of garden islands, so every tile matters.
//
//   x: 0         1         2
//      01234567890123456789012
const terrain = [
  ' ssssss~~~~~~~~~~~E~~  ', //  0  the precinct wall; the north gate
  '~ssssss~~~~~~~~~~~P~~~ ', //  1
  '~sss...~~~~~~~~~~~PPPP~', //  2
  '~sssHH.~~.s....s.~..~P~', //  3  the middle terrace (x 9 to 16, rows 3 to 7)
  '~.sMsH.~~.PPPPPP.~.s.P~', //  4  Her at (3, 4), on the temple rock
  '~..P...~~.PHH.HP.~...P~', //  5
  '~..P...~~.P.ss.P.~s..P~', //  6
  '~s.PPP~~~PPH..HP.~~..P~', //  7  the rope bridge climbs from (9, 7) to (5, 7)
  '~....~~~~~~....P..PPPP~', //  8  the terrace stair, (15, 9) and (15, 8)
  '~.s..~.~~..s...Ps.P.~~~', //  9
  'EPPPP...PPPPP..P..P.s~ ', // 10  the west gate
  '~...P.~.P.s.P..PPPP~~  ', // 11  the plaza at (15, 11), where the causeways meet
  ' ~~~PPPPP~..PPPP...~   ', // 12
  '  ~~..~.~~s~~...~~~    ', // 13
  '   ~~~~~~~~~~~~~~~     ', // 14
];
// Heights in half units. The lake is 0; the causeways and every lake garden are 1; the middle terrace is 4;
// the temple rock, Her with it, is 7: three units from the causeways to the temple.
// Only stair treads stand in between: two on the terrace stair and two cut into the front of the rock.
const elevation = [
  ' 77777700000000000100  ',
  '0777777000000000001000 ',
  '07777770000000000011110',
  '07777770044444444011010',
  '07777770044444444011110',
  '07777770044444444011110',
  '07777770044444444011110',
  '07765500044444444001110',
  '01111000000111131111110',
  '01111010011111121111000',
  '1111111111111111111110 ',
  '011111011111111111100  ',
  ' 0001111101111111110   ',
  '  00110100100111000    ',
  '   000000000000000     ',
];

export const aztec: WorldDef = {
  id: 'aztec',
  palette: {
    colors: { jade: '#1F7A6C', deepLake: '#0B3C49', marigold: '#F28F3B', cochineal: '#B23A48', obsidian: '#2B2D42', leaf: '#A7C957' },
    sky: ['#0B3C49', '#1F7A6C', '#BFD9B4'],
    ground: '#A7C957', path: '#EAD9B0', high: '#C3DC7C', cliff: '#4F7F52', water: '#1F7A6C', waterDeep: '#0B3C49',
    accent: '#F28F3B', enemy: '#B23A48', enemyTrim: '#2B2D42',
  },
  map: {
    terrain,
    elevation,
    // North 45 tiles, west 47, as before the untangling; the last 25 are shared.
    routes: {
      north: [[18, 0], [18, 2], [21, 2], [21, 8], [18, 8], [18, 11], [15, 11], [15, 4], [10, 4], [10, 7], [3, 7], [3, 4]],
      west: [[0, 10], [4, 10], [4, 12], [8, 12], [8, 10], [12, 10], [12, 12], [15, 12], [15, 4], [10, 4], [10, 7], [3, 7], [3, 4]],
    },
    // One bridge: rope, from the terrace up to the temple rock, over open water.
    bridges: [{ from: [9, 7], to: [5, 7], style: 'rope' }],
    airRoutes: {
      north: [[18, 0], [20.5, 5], [17, 10], [11, 7.5], [3, 4]],
      west: [[0, 10], [6, 11.5], [12, 10.5], [8, 7.5], [3, 4]],
    },
    scenery: [
      // The temple precinct on the rock, behind and beside Her.
      { type: 'templeWall', x: 3.5, z: 0, rot: 0, scale: 1, n: 6 },
      { type: 'stela', x: 1, z: 1, rot: 0, scale: 1.1 },
      { type: 'brazier', x: 2, z: 1, rot: 0, scale: 1 },
      { type: 'marigolds', x: 3.5, z: 1.1, rot: 0, scale: 1, n: 5 },
      { type: 'stela', x: 5, z: 1, rot: 0, scale: 0.9 },
      { type: 'brazier', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'maize', x: 1.1, z: 2, rot: 0, scale: 1, n: 6 },
      { type: 'marigolds', x: 2, z: 2.1, rot: 0, scale: 1, n: 5 },
      { type: 'stela', x: 1, z: 3, rot: 0, scale: 0.8 },
      { type: 'marigolds', x: 2.9, z: 2.9, rot: 0, scale: 1, n: 4 },
      { type: 'jaguarStatue', x: 1.9, z: 4.1, rot: 0, scale: 1 },
      { type: 'brazier', x: 4.1, z: 4.2, rot: 0, scale: 1 },
      { type: 'calendarStone', x: 1, z: 7, rot: 0, scale: 1 },
      // Inside the islands: maize and an ember bowl in the middle of the terrace, stelae along its back, a
      // stela by the stair, a jaguar keeping the east gardens, a stela in the west garden, maize at the front.
      { type: 'maize', x: 12, z: 6, rot: 0, scale: 1, n: 6 },
      { type: 'brazier', x: 13, z: 6, rot: 0, scale: 0.9 },
      { type: 'stela', x: 10, z: 3, rot: 0, scale: 0.9 },
      { type: 'marigolds', x: 10.1, z: 3.25, rot: 0, scale: 1, n: 4 },
      { type: 'stela', x: 15, z: 3, rot: 0, scale: 0.8 },
      { type: 'stela', x: 16, z: 9, rot: 0, scale: 0.8 },
      { type: 'marigolds', x: 16.1, z: 9.3, rot: 0, scale: 1, n: 4 },
      { type: 'jaguarStatue', x: 19, z: 4, rot: 0, scale: 1 },
      { type: 'marigolds', x: 19.1, z: 4.3, rot: 0, scale: 1, n: 5 },
      { type: 'maize', x: 18, z: 6, rot: 0, scale: 1, n: 7 },
      { type: 'brazier', x: 18.2, z: 6.3, rot: 0, scale: 1 },
      { type: 'maize', x: 20, z: 10, rot: 0, scale: 1, n: 6 },
      { type: 'marigolds', x: 20.1, z: 10.3, rot: 0, scale: 1, n: 4 },
      { type: 'marigolds', x: 11, z: 9, rot: 0, scale: 1, n: 5 },
      { type: 'brazier', x: 11.2, z: 8.8, rot: 0, scale: 0.9 },
      { type: 'maize', x: 10, z: 11, rot: 0, scale: 1, n: 5 },
      { type: 'stela', x: 2, z: 9, rot: 0, scale: 0.9 },
      { type: 'maize', x: 2.2, z: 9.3, rot: 0, scale: 1, n: 4 },
      { type: 'maize', x: 10, z: 13, rot: 0, scale: 1, n: 7 },
      { type: 'marigolds', x: 10.2, z: 13.3, rot: 0, scale: 1, n: 4 },
      // The canal that pours back into its own source, out in the front water.
      { type: 'loopCanal', x: 16.6, z: 14, rot: 0, scale: 1 },
      // The plaza where the causeways meet, and the two gates.
      { type: 'plaza', x: 15, z: 11, rot: 0, scale: 1 },
      { type: 'gate', x: 18, z: 0, rot: 0, scale: 1 },
      { type: 'gate', x: 0, z: 10, rot: Math.PI / 2, scale: 1 },
      // Life on the lake: canoes, reeds, lilies, floating gardens, mooring posts.
      { type: 'canoe', x: 9.6, z: 2.2, rot: 0.5, scale: 1 },
      { type: 'canoe', x: 7.4, z: 8.6, rot: 0.2, scale: 0.9 },
      { type: 'canoe', x: 17, z: 5.2, rot: 1.5, scale: 0.8 },
      { type: 'canoe', x: 15.4, z: 1.4, rot: 0.3, scale: 1 },
      { type: 'raft', x: 8.6, z: 13.2, rot: 0, scale: 0.9, n: 1 },
      { type: 'raft', x: 21.3, z: 9.4, rot: 0, scale: 0.9, n: 1 },
      { type: 'raft', x: 13, z: 0.4, rot: 0, scale: 0.9, n: 1 },
      { type: 'raft', x: 11.2, z: 13.2, rot: 0, scale: 0.8, n: 2 },
      { type: 'raft', x: 5.2, z: 8.7, rot: 0, scale: 0.9, n: 2 },
      { type: 'raft', x: 6, z: 11, rot: 0, scale: 0.7, n: 2 },
      { type: 'raft', x: 3.2, z: 13.7, rot: 0, scale: 0.8, n: 2 },
      { type: 'raft', x: 20, z: 0.5, rot: 0, scale: 0.8, n: 2 },
      { type: 'calendarStone', x: 22, z: 9.3, rot: 0, scale: 1, n: 1 },
      { type: 'calendarStone', x: 3.4, z: 13.2, rot: 0, scale: 1, n: 1 },
      { type: 'reeds', x: 0.2, z: 5, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 7, z: 9.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 17, z: 3.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 9.2, z: 8.3, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 20.6, z: 11.2, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 9.4, z: 14, rot: 0, scale: 1, n: 7 },
      { type: 'reeds', x: 7, z: 1.2, rot: 0, scale: 1, n: 4 },
      { type: 'reeds', x: 11.2, z: 1.3, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 19.2, z: 12.2, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 1.4, z: 12.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 6, z: 8.2, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 17, z: 1.9, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 8, z: 6, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 17, z: 6.9, rot: 0, scale: 0.8, n: 4 },
      { type: 'lilies', x: 12.6, z: 14, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 21.2, z: 10.3, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 10, z: 0.2, rot: 0, scale: 1, n: 4 },
      { type: 'lilies', x: 20, z: 3, rot: 0, scale: 0.8, n: 4 },
      { type: 'lilies', x: 8.2, z: 8.4, rot: 0, scale: 0.8, n: 3 },
      { type: 'lilies', x: 5.6, z: 14.1, rot: 0, scale: 1, n: 6 },
      { type: 'lilies', x: 12, z: 2.2, rot: 0, scale: 0.8, n: 3 },
      { type: 'lilies', x: 13.2, z: 13.9, rot: 0, scale: 0.8, n: 3 },
      { type: 'posts', x: 17.3, z: 0.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 19, z: 0.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 0.3, z: 11, rot: Math.PI / 2, scale: 1, n: 2 },
      { type: 'posts', x: 19, z: 12.3, rot: Math.PI / 2, scale: 1, n: 3 },
      { type: 'posts', x: 11.1, z: 13.3, rot: Math.PI / 2, scale: 1, n: 2 },
      { type: 'steppingStones', x: 5, z: 8.2, rot: 0.3, scale: 1, n: 3 },
      { type: 'steppingStones', x: 17.7, z: 7.1, rot: 1.2, scale: 1, n: 3 },
    ],
    shiftSite: { x: 15, z: 11, kind: 'drawbridge', note: 'A canoe bridge at the plaza could swing to send the west causeway straight to the terrace stair.' },
  },
  miniBoss: {
    id: 'eagleCaptain', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'rally', every: 12, telegraph: 1, params: { radius: 3, speedMul: 1.3, duration: 4 } }],
  },
  boss: {
    id: 'jaguarColossus', defence: 'armour', healthMul: 1, speedMul: 0.62, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'leap', every: 15, telegraph: 1.5, params: { tiles: 2.5, roarRadius: 3, halt: 1, cancelable: 1 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'frost',
  music: { key: 'A', scale: [0, 3, 5, 7, 10], bpm: 72 },
  // The axolotl peeks out of the water under the front edge of a garden; the cacao pod hangs among maize on
  // two rafts and in the front garden; the three discs are the three calendar stones.
  eggs: [
    { id: 'aztec.axolotl', spots: [{ x: 10, y: -0.1, z: 13.66 }, { x: 18.66, y: -0.1, z: 12 }, { x: 5, y: -0.1, z: 13.66 }], cycle: [3, 8] },
    { id: 'aztec.cacao', spots: [{ x: 8.75, y: 0.12, z: 13.35 }, { x: 21.45, y: 0.12, z: 9.55 }, { x: 10.3, y: 0.58, z: 13.2 }] },
    { id: 'aztec.disc', spots: [{ x: 1, y: 3.74, z: 7 }, { x: 22, y: 0.24, z: 9.3 }, { x: 3.4, y: 0.24, z: 13.2 }] },
  ],
  unlocks: ['arcane', 'crane'],
  // Greece's counts grown by about 25% (12% per world, twice). The north causeway carries the opening
  // waves alone; from wave 4 both entrances are active in every wave (§10.2).
  waves: [
    { groups: [{ unit: 'runner', count: 12, delay: 0, route: 'north' }] },
    {
      groups: [
        { unit: 'soldier', count: 7, delay: 0, route: 'west' }, { unit: 'runner', count: 9, delay: 18, route: 'north' }, { unit: 'flyer', count: 3, delay: 30, route: 'north' },
        { unit: 'runner', count: 14, delay: 35, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 8, delay: 0, route: 'north' }, { unit: 'runner', count: 13, delay: 2, route: 'north' }, { unit: 'soldier', count: 5, delay: 20, route: 'north' },
        { unit: 'soldier', count: 11, delay: 28, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 4, delay: 0, route: 'north' }, { unit: 'soldier', count: 12, delay: 3, route: 'west' }, { unit: 'runner', count: 10, delay: 18, route: 'north' },
        { unit: 'runner', count: 14, delay: 29, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'miniBoss', count: 1, delay: 0, route: 'north' }, { unit: 'soldier', count: 10, delay: 5, route: 'north' }, { unit: 'runner', count: 10, delay: 10, route: 'west' },
        { unit: 'soldier', count: 5, delay: 24, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 8, delay: 0, route: 'north' }, { unit: 'flyer', count: 7, delay: 5, route: 'west' }, { unit: 'shieldbearer', count: 8, delay: 2, route: 'west' },
        { unit: 'runner', count: 14, delay: 16, route: 'north' }, { unit: 'soldier', count: 6, delay: 24, route: 'west' }, { unit: 'soldier', count: 11, delay: 33, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0, route: 'west' }, { unit: 'soldier', count: 15, delay: 2, route: 'north' }, { unit: 'runner', count: 14, delay: 20, route: 'west' },
        { unit: 'flyer', count: 5, delay: 26, route: 'north' }, { unit: 'flyer', count: 11, delay: 35, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 13, spacing: 0.5, delay: 0, route: 'north' }, { unit: 'runner', count: 12, spacing: 0.5, delay: 4, route: 'west' }, { unit: 'flyer', count: 10, delay: 6, route: 'north' },
        { unit: 'shieldbearer', count: 5, delay: 10, route: 'west' }, { unit: 'soldier', count: 10, delay: 18, route: 'north' }, { unit: 'runner', count: 10, delay: 30, route: 'west' },
        { unit: 'soldier', count: 11, delay: 41, route: 'west' },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0, route: 'north' }, { unit: 'brute', count: 2, delay: 8, route: 'west' }, { unit: 'shieldbearer', count: 10, delay: 3, route: 'west' },
        { unit: 'soldier', count: 13, delay: 6, route: 'north' }, { unit: 'runner', count: 15, delay: 24, route: 'west' }, { unit: 'flyer', count: 6, delay: 30, route: 'north' },
        { unit: 'runner', count: 14, delay: 40, route: 'north' },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0, route: 'north' }, { unit: 'soldier', count: 8, delay: 4, route: 'west' }] },
  ],
};
