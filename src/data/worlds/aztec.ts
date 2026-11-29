import type { WorldDef } from '../types';

// Stepping stones in a lake, each island higher than the last. Two causeways cross the water: the north one
// (top right) and the west one (left). They meet at the plaza (12, 10). From there the shared road runs round
// to the east gardens, winds up their three terraces, turns back west over the north causeway on a stone
// bridge to the middle island, climbs a rope bridge to the temple rock and takes the temple stair to Her.
// Build ground is a scatter of garden islands, so every tile matters.
//
//   x: 0         1         2
//      01234567890123456789012
const terrain = [
  ' ssssss~~~~~E~~~~      ', //  0  the precinct wall; the north gate
  '~ssssss~...~P~...~     ', //  1
  '~sss...~~~~~PP...~~    ', //  2
  '~sssHH.~~...~P~~~~~~   ', //  3  the middle island (x 9 to 11)
  '~.sMsH.~~.s.~P~~~~~~~  ', //  4  Her at (3, 4), on the temple rock
  '~..P...~~PPP~P~PHH.ss~ ', //  5  the stone bridge, (15, 5) to (11, 5), over the north causeway at (13, 5)
  '~..P...~~PHHPP~PH...s~ ', //  6
  '~s.PPP~~~P..P~~PPP..s~~', //  7  the rope bridge climbs from (9, 7) to (5, 7)
  '~....~~~~~..P~~..P..~~~', //  8  the east gardens step down towards the front
  '~.s..~.~~...~~~.sP.s~~~', //  9  a causeway arch at (12, 9)
  'EP~PP...PPPPP..PPP..~~ ', // 10  the west gate, an arch at (2, 10), the plaza at (12, 10)
  '~...PPPPP...P..P....~  ', // 11
  ' ~~....~....PPPP...~   ', // 12
  '  ~~~..~..s~...~~~~    ', // 13
  '   ~~~~~~~~~~~~~~~     ', // 14
];
// Heights in half units. The lake is 0, the causeways and low gardens 1, the east gardens 2, 3 and 4 from
// front to back, the middle island 4, the temple rock 5, 6 and 7, and Her 8: three and a half units from
// the causeways to the temple. Every island is higher than the ones in front of it, and the two tall
// bridgeheads stand two tiles clear of the causeway they cross, so nothing walks out of sight.
const elevation = [
  ' 7777770000010000      ',
  '077777701110101110     ',
  '0777776000001111100    ',
  '07777760044401000000   ',
  '077877600444010000000  ',
  '0777776004440104554440 ',
  '0666666004551104544440 ',
  '05555500044410044444400',
  '01111000001110033333000',
  '01111020011100033333000',
  '1101122211111112222200 ',
  '011111111111111222220  ',
  ' 0011110111111111110   ',
  '  00011011101110000    ',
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
    // North 45 tiles, west 47 (the flat map was 41 and 43); the last 33 are shared.
    routes: {
      north: [[12, 0], [12, 2], [13, 2], [13, 6], [12, 6], [12, 10], [12, 12], [15, 12], [15, 10], [17, 10], [17, 7], [15, 7], [15, 5], [9, 5], [9, 7], [3, 7], [3, 4]],
      west: [[0, 10], [4, 10], [4, 11], [8, 11], [8, 10], [12, 10], [12, 12], [15, 12], [15, 10], [17, 10], [17, 7], [15, 7], [15, 5], [9, 5], [9, 7], [3, 7], [3, 4]],
    },
    // Two tall bridges carry the shared road: stone over the north causeway, rope up to the temple rock. Two
    // low arches let the canoes through the causeways.
    bridges: [
      { from: [15, 5], to: [11, 5], style: 'causeway' },
      { from: [9, 7], to: [5, 7], style: 'rope' },
      { from: [12, 8], to: [12, 10], style: 'arch' },
      { from: [1, 10], to: [3, 10], style: 'arch' },
    ],
    airRoutes: {
      north: [[12, 0], [13, 5], [12, 9], [8, 8], [3, 4]],
      west: [[0, 10], [6, 10.5], [10, 9], [7, 6.5], [3, 4]],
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
      // Inside the islands: maize and an ember bowl on the middle island, a stela among the east gardens,
      // a jaguar keeping the high terrace, a stela in the west garden, maize by the front water.
      { type: 'maize', x: 10, z: 4, rot: 0, scale: 1, n: 6 },
      { type: 'brazier', x: 10.3, z: 4.3, rot: 0, scale: 0.9 },
      { type: 'stela', x: 16, z: 9, rot: 0, scale: 0.8 },
      { type: 'marigolds', x: 16.1, z: 9.3, rot: 0, scale: 1, n: 4 },
      { type: 'jaguarStatue', x: 19, z: 5, rot: 0, scale: 1 },
      { type: 'stela', x: 20, z: 5, rot: 0, scale: 1 },
      { type: 'maize', x: 20, z: 6, rot: 0, scale: 1, n: 7 },
      { type: 'marigolds', x: 20, z: 7, rot: 0, scale: 1, n: 5 },
      { type: 'brazier', x: 20.2, z: 7.3, rot: 0, scale: 1 },
      { type: 'maize', x: 19, z: 9, rot: 0, scale: 1, n: 6 },
      { type: 'marigolds', x: 19.1, z: 9.3, rot: 0, scale: 1, n: 4 },
      { type: 'stela', x: 2, z: 9, rot: 0, scale: 0.9 },
      { type: 'maize', x: 2.2, z: 9.3, rot: 0, scale: 1, n: 4 },
      { type: 'maize', x: 10, z: 13, rot: 0, scale: 1, n: 7 },
      { type: 'marigolds', x: 10.2, z: 13.3, rot: 0, scale: 1, n: 4 },
      // The canal that pours back into its own source, out in the front water.
      { type: 'loopCanal', x: 16.6, z: 14, rot: 0, scale: 1 },
      // The plaza where the causeways meet, and the two gates.
      { type: 'plaza', x: 12, z: 10, rot: 0, scale: 1 },
      { type: 'gate', x: 12, z: 0, rot: 0, scale: 1 },
      { type: 'gate', x: 0, z: 10, rot: Math.PI / 2, scale: 1 },
      // Life on the lake: canoes, reeds, lilies, floating gardens, mooring posts.
      { type: 'canoe', x: 9.6, z: 2.2, rot: 0.5, scale: 1 },
      { type: 'canoe', x: 7.4, z: 8.6, rot: 0.2, scale: 0.9 },
      { type: 'canoe', x: 13.6, z: 8.3, rot: 1.4, scale: 0.8 },
      { type: 'canoe', x: 21.2, z: 7.2, rot: 1.1, scale: 1 },
      { type: 'raft', x: 7, z: 12.6, rot: 0, scale: 1, n: 1 },
      { type: 'raft', x: 20.4, z: 9.2, rot: 0, scale: 1, n: 1 },
      { type: 'raft', x: 15, z: 0.3, rot: 0, scale: 0.9, n: 1 },
      { type: 'raft', x: 11, z: 13.2, rot: 0, scale: 0.9, n: 2 },
      { type: 'raft', x: 5.2, z: 8.7, rot: 0, scale: 0.9, n: 2 },
      { type: 'raft', x: 13.5, z: 9.1, rot: 0, scale: 0.85, n: 2 },
      { type: 'raft', x: 3.2, z: 13.7, rot: 0, scale: 0.8, n: 2 },
      { type: 'raft', x: 21.2, z: 5.8, rot: 0, scale: 0.8, n: 2 },
      { type: 'calendarStone', x: 21, z: 8.2, rot: 0, scale: 1, n: 1 },
      { type: 'calendarStone', x: 3.4, z: 13.2, rot: 0, scale: 1, n: 1 },
      { type: 'reeds', x: 0.2, z: 5, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 7, z: 9.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 13, z: 7.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 14, z: 9.4, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 20.6, z: 10.3, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 9.4, z: 14, rot: 0, scale: 1, n: 7 },
      { type: 'reeds', x: 7, z: 1.2, rot: 0, scale: 1, n: 4 },
      { type: 'reeds', x: 11.2, z: 1.3, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 19.2, z: 12.2, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 1.4, z: 12.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 6, z: 8.2, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 17, z: 2.2, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 8, z: 6, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 14, z: 6.4, rot: 0, scale: 0.8, n: 4 },
      { type: 'lilies', x: 12.6, z: 14, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 21, z: 9.3, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 10, z: 0.2, rot: 0, scale: 1, n: 4 },
      { type: 'lilies', x: 16, z: 4.2, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 8.2, z: 8.4, rot: 0, scale: 0.8, n: 3 },
      { type: 'lilies', x: 5.6, z: 14.1, rot: 0, scale: 1, n: 6 },
      { type: 'lilies', x: 14.2, z: 3.4, rot: 0, scale: 0.8, n: 3 },
      { type: 'lilies', x: 13.2, z: 13.9, rot: 0, scale: 0.8, n: 3 },
      { type: 'posts', x: 11.3, z: 0.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 13, z: 0.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 0.3, z: 11, rot: Math.PI / 2, scale: 1, n: 2 },
      { type: 'posts', x: 19, z: 12.3, rot: Math.PI / 2, scale: 1, n: 3 },
      { type: 'posts', x: 11.1, z: 13.3, rot: Math.PI / 2, scale: 1, n: 2 },
      { type: 'steppingStones', x: 5, z: 8.2, rot: 0.3, scale: 1, n: 3 },
      { type: 'steppingStones', x: 20.3, z: 8.4, rot: 1.2, scale: 1, n: 3 },
    ],
    shiftSite: { x: 12, z: 10, kind: 'drawbridge', note: 'A canoe bridge at the plaza could swing to send the west causeway straight to the middle island.' },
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
    { id: 'aztec.axolotl', spots: [{ x: 9, y: -0.1, z: 13.66 }, { x: 18.66, y: -0.1, z: 12 }, { x: 5, y: -0.1, z: 13.66 }], cycle: [3, 8] },
    { id: 'aztec.cacao', spots: [{ x: 7.15, y: 0.12, z: 12.75 }, { x: 20.55, y: 0.12, z: 9.35 }, { x: 10.3, y: 0.58, z: 13.2 }] },
    { id: 'aztec.disc', spots: [{ x: 1, y: 2.74, z: 7 }, { x: 21, y: 0.24, z: 8.2 }, { x: 3.4, y: 0.24, z: 13.2 }] },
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
