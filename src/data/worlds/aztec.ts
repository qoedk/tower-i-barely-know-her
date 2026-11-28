import type { WorldDef } from '../types';

// Two causeways cross the lake: the north one (top) and the west one (left). They meet at the plaza
// (10, 8), loop round the southern gardens and climb the temple stair east to Her. Build ground is a
// scatter of small garden islands, so every tile matters.
const terrain = [
  '     ~~~E~~~  sssssss  ',
  '   ~~..~P~..~s..HH..ss ',
  '  ~~...~P...~~.HHHH.#s ',
  '  ~....~P..~~PPPPPPPMs ',
  ' ~~..~~~PPP~~P..HH..ss ',
  ' ~~~~~..~.P..P..~~~ss  ',
  '~~..~~..~.P..P..~..~~~ ',
  '~~..~~~~~.P.~PPPPP..~~ ',
  '~~~~~.PPPPP.~~..~P..~~~',
  '~~....P..~P..~..~P.~~~ ',
  'EPPPPPP..~P..~..~P..~~ ',
  '~~....~~~.P.~~...P..~  ',
  ' ~~..~~~~.PPPPPPPP.~~  ',
  '  ~~~~~~~~....~..~~    ',
  '   ~~~~~~~~~~~~~~~~    ',
];

/** The temple mound: terraces step up eastwards from the foot of the stair (x = 13) to Her. */
function level(ch: string, x: number, z: number): number {
  if (ch === '~') return 0;
  let l = 1;
  if (z <= 4 && x >= 13) l = x <= 14 ? 2 : x <= 16 ? 3 : x <= 18 ? 4 : 5;
  return ch === 'H' || ch === 'M' ? l + 1 : l;
}
const elevation = terrain.map((row, z) => [...row].map((ch, x) => (ch === ' ' ? ' ' : String(level(ch, x, z)))).join(''));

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
    routes: {
      north: [[8, 0], [8, 4], [10, 4], [10, 12], [17, 12], [17, 7], [13, 7], [13, 3], [20, 3]],
      west: [[0, 10], [6, 10], [6, 8], [10, 8], [10, 12], [17, 12], [17, 7], [13, 7], [13, 3], [20, 3]],
    },
    airRoutes: {
      north: [[8, 0], [9, 5], [12, 9], [15, 6], [20, 3]],
      west: [[0, 10], [6, 9], [11, 10.5], [15, 7], [20, 3]],
    },
    scenery: [
      // The temple precinct behind and beside Her.
      { type: 'templeWall', x: 17, z: 0, rot: 0, scale: 1, n: 7 },
      { type: 'marigolds', x: 21, z: 3.2, rot: 0, scale: 1, n: 5 },
      { type: 'brazier', x: 20, z: 1, rot: 0, scale: 1 },
      { type: 'brazier', x: 20, z: 4.9, rot: 0, scale: 1 },
      { type: 'stela', x: 21, z: 1, rot: 0, scale: 1.1 },
      { type: 'stela', x: 21, z: 4, rot: 0, scale: 0.9 },
      { type: 'stela', x: 13, z: 1, rot: 0, scale: 1 },
      { type: 'jaguarStatue', x: 20, z: 2, rot: 0, scale: 1 },
      { type: 'calendarStone', x: 21, z: 2.1, rot: 0, scale: 1 },
      { type: 'maize', x: 19.5, z: 5, rot: 0, scale: 1, n: 7 },
      { type: 'marigolds', x: 20.3, z: 5.3, rot: 0, scale: 1, n: 5 },
      // The canal that pours back into its own source.
      { type: 'loopCanal', x: 17, z: 5, rot: 0, scale: 1 },
      // The plaza where the causeways meet.
      { type: 'plaza', x: 10, z: 8, rot: 0, scale: 1 },
      { type: 'gate', x: 8, z: 0, rot: 0, scale: 1 },
      { type: 'gate', x: 0, z: 10, rot: Math.PI / 2, scale: 1 },
      // Life on the lake: canoes, reeds, lilies, floating gardens, mooring posts.
      { type: 'canoe', x: 7, z: 2.4, rot: 0.5, scale: 1 },
      { type: 'canoe', x: 1.2, z: 8.2, rot: -0.2, scale: 0.9 },
      { type: 'canoe', x: 19.5, z: 12.2, rot: 0.9, scale: 1 },
      { type: 'canoe', x: 12.4, z: 8.3, rot: 1.4, scale: 0.8 },
      { type: 'raft', x: 6, z: 13.6, rot: 0, scale: 1, n: 1 },
      { type: 'raft', x: 20.6, z: 9.2, rot: 0, scale: 1, n: 1 },
      { type: 'raft', x: 5, z: 6.6, rot: 0, scale: 0.9, n: 2 },
      { type: 'raft', x: 11.4, z: 2.6, rot: 0, scale: 0.9, n: 2 },
      { type: 'raft', x: 16.6, z: 13.8, rot: 0, scale: 1, n: 2 },
      { type: 'raft', x: 2, z: 4, rot: 0, scale: 0.8, n: 2 },
      { type: 'raft', x: 7.4, z: 11.6, rot: 0, scale: 0.85, n: 1 },
      { type: 'calendarStone', x: 22, z: 8.2, rot: 0, scale: 1, n: 1 },
      { type: 'calendarStone', x: 2.6, z: 13.4, rot: 0, scale: 1, n: 1 },
      { type: 'reeds', x: 1, z: 5, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 4.6, z: 7.4, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 12.2, z: 4.4, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 9, z: 9.6, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 13, z: 10.3, rot: 0, scale: 1, n: 5 },
      { type: 'reeds', x: 20.6, z: 6.6, rot: 0, scale: 1, n: 6 },
      { type: 'reeds', x: 16, z: 9.5, rot: 0, scale: 0.9, n: 4 },
      { type: 'reeds', x: 9.4, z: 14, rot: 0, scale: 1, n: 7 },
      { type: 'reeds', x: 3.4, z: 1.2, rot: 0, scale: 1, n: 4 },
      { type: 'reeds', x: 12.6, z: 11.4, rot: 0, scale: 0.9, n: 4 },
      { type: 'lilies', x: 6, z: 4.2, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 7, z: 12, rot: 0, scale: 1, n: 6 },
      { type: 'lilies', x: 12.6, z: 13.9, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 21, z: 10.2, rot: 0, scale: 1, n: 5 },
      { type: 'lilies', x: 3, z: 8.2, rot: 0, scale: 1, n: 4 },
      { type: 'lilies', x: 10.6, z: 0.2, rot: 0, scale: 1, n: 4 },
      { type: 'lilies', x: 16.2, z: 6.2, rot: 0, scale: 0.8, n: 3 },
      { type: 'lilies', x: 13.2, z: 8.8, rot: 0, scale: 0.8, n: 3 },
      { type: 'posts', x: 7, z: 1.5, rot: 0, scale: 1, n: 3 },
      { type: 'posts', x: 9, z: 0.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 1, z: 11, rot: Math.PI / 2, scale: 1, n: 2 },
      { type: 'posts', x: 18, z: 13.2, rot: Math.PI / 2, scale: 1, n: 3 },
      { type: 'posts', x: 11.6, z: 3.6, rot: 0, scale: 1, n: 2 },
      { type: 'posts', x: 5.6, z: 11.6, rot: Math.PI / 2, scale: 1, n: 3 },
      { type: 'steppingStones', x: 4.6, z: 4.6, rot: 0.3, scale: 1, n: 4 },
      { type: 'steppingStones', x: 19.6, z: 6.6, rot: 1.2, scale: 1, n: 3 },
      { type: 'marigolds', x: 13.2, z: 0.9, rot: 0, scale: 1, n: 4 },
      { type: 'marigolds', x: 20.4, z: 0.5, rot: 0, scale: 1, n: 5 },
    ],
    shiftSite: { x: 10, z: 8, kind: 'drawbridge', note: 'A canoe bridge at the plaza could swing to send the west causeway straight to the temple stair.' },
  },
  miniBoss: {
    id: 'eagleCaptain', defence: 'none', healthMul: 1.57, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'rally', every: 12, telegraph: 1, params: { radius: 3, speedMul: 1.3, duration: 4 } }],
  },
  boss: {
    id: 'jaguarColossus', defence: 'armour', healthMul: 0.75, speedMul: 0.62, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'leap', every: 15, telegraph: 1.5, params: { tiles: 2.5, roarRadius: 3, halt: 1, cancelable: 1 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'frost',
  music: { key: 'A', scale: [0, 3, 5, 7, 10], bpm: 72 },
  eggs: [
    { id: 'aztec.axolotl', spots: [{ x: 11, y: -0.1, z: 13.66 }, { x: 19.66, y: -0.1, z: 10 }, { x: 4, y: -0.1, z: 12.66 }], cycle: [3, 8] },
    { id: 'aztec.cacao', spots: [{ x: 6.15, y: 0.12, z: 13.75 }, { x: 20.75, y: 0.12, z: 9.35 }, { x: 19.9, y: 0.58, z: 5.2 }] },
    { id: 'aztec.disc', spots: [{ x: 21, y: 2.74, z: 2.1 }, { x: 22, y: 0.24, z: 8.2 }, { x: 2.6, y: 0.24, z: 13.4 }] },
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
