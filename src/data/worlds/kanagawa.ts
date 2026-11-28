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

// A slab of sea with four boardwalk legs running to and fro between sea rocks. Columns 0 to 2 are open water
// where the great wave stands. Every leg has a one-tile water lane on one side: Umibōzu wades in it.
const terrain = [
  '~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~sH~~~~~~~~.s.~',
  '~~~PPPPPP~HH~PPPPPP~...~',
  '~~~P.s..P~HH~P....P~.HH~',
  '~~~P....P~HH~P....P~.HH~',
  '~~~P....P~HH~P.#..P~...~',
  '~~~P....P~~~~P....P~~s.~',
  '~~~P~~~~P~HH~P~~~~P~~~~~',
  '~~~P....P~HH~P...~PPPMs~',
  '~~~P....P~HH~P..~~~....~',
  '~~~P....P~~~~P..~~~~..#~',
  '~~~P..~~PPPPPP~~~~~~~~~~',
  '~~~E.~~~......~~~~~~~~~~',
  '~~sss~~~~~~~~~~~~~~~~~~~',
];

// Half-unit levels. Level 1 is the low ground the tide reaches; the last rock climbs to Her at level 5.
const elevation = [
  '000000000000000000000000',
  '000000000033000000003330',
  '000111222033022222203330',
  '000122222033022222203440',
  '000122222033022222203440',
  '000122222033022222203330',
  '000122222000022222300330',
  '000100001033020000300000',
  '000111221033022220334540',
  '000111221033011000034440',
  '000111221000011000004440',
  '000111001111110000000000',
  '000110001111110000000000',
  '001110000000000000000000',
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
    routes: { boat: [[3, 12], [3, 2], [8, 2], [8, 11], [13, 11], [13, 2], [18, 2], [18, 8], [21, 8]] },
    airRoutes: { boat: [[3, 12], [5, 7], [9, 4.5], [11, 9], [14.5, 8], [16, 4], [19.5, 5], [21, 8]] },
    scenery: [
      // One merged item each for the low, map-wide dressing, so the print stays within a few draw calls.
      { type: 'boardwalk', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'tideMarks', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'cliffs', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'foam', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'seaRocks', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'shoreDetail', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'beachedBoat', x: 3.1, z: 13.05, rot: 0.35, scale: 1 },
      { type: 'pine', x: 10, z: 1, scale: 1.15, rot: 0 },
      { type: 'pine', x: 5, z: 3, scale: 0.9, rot: 0 },
      { type: 'pine', x: 21, z: 1, scale: 1, rot: 0 },
      { type: 'pine', x: 22.1, z: 10, scale: 0.8, rot: 0 },
      { type: 'lantern', x: 21, z: 6, rot: 0, scale: 1 },
      { type: 'lantern', x: 22, z: 8, rot: 0, scale: 1 },
      { type: 'stack', x: 15, z: 5, scale: 1, rot: 0 },
      { type: 'stack', x: 22.6, z: 12.2, scale: 1.2, rot: 0 },
      { type: 'stack', x: 6.5, z: 0.2, scale: 0.9, rot: 0 },
      { type: 'boat', x: 16.5, z: 12.3, rot: 0, scale: 1 },
      { type: 'boat', x: 20.5, z: 0.1, rot: 0, scale: 1 },
      { type: 'boat', x: 11, z: 13, rot: 0, scale: 1 },
      { type: 'nets', x: 2.2, z: 13.2, rot: 0, scale: 1 },
      { type: 'tribar', x: 17.2, z: 10.3, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 8, z: 7, kind: 'drawPier', note: 'The pier over the channel could draw back with the tide and send the route round the sandbar.' },
  },
  miniBoss: {
    id: 'inkOctopus', defence: 'none', healthMul: 0.45, speedMul: 0.75, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'inkCloud', every: 12, telegraph: 1, params: { radius: 2.5, duration: 4, rangeMul: 0.5 } }],
  },
  boss: {
    id: 'umibozu', defence: 'none', healthMul: 0.6, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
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
    // A claw of foam on the great wave that is really a beckoning paw.
    { id: 'kanagawa.paw', spots: [{ x: 2.95, y: 6.23, z: 9.5 }, { x: 2.59, y: 4.8, z: 6.7 }, { x: 2.2, y: 3.26, z: 11.5 }] },
    // A far fisherman who has caught a boot.
    { id: 'kanagawa.boot', spots: [{ x: 17.33, y: 0, z: 12.6 }, { x: 21.33, y: 0, z: 0.4 }, { x: 11.83, y: 0, z: 13.3 }] },
    // The print's red seal, standing in a corner of the sheet.
    { id: 'kanagawa.seal', spots: [{ x: 22.9, y: 0.1, z: 13.0 }, { x: 22.9, y: 0.1, z: 0.1 }, { x: 6.2, y: 0.1, z: 13.1 }] },
  ],
  unlocks: [],
  stageEvent: 'theWave',
  // §10.2 asks for Greece's counts grown 12% a world (about double here). Waves 6 to 9 carry exactly that.
  // Waves 1 to 5 cannot: every enemy has 3.3 times Greece's health but the stage still opens on the same
  // 300 coins, so the early waves are thinner and widely spaced, and grow as the bounty comes in. Light,
  // well-paid enemies (Runners, Flyers) carry the growth so that a varied defence stays affordable. The two
  // bosses are slower and less tough than the baseline for the same reason (tuned with the competent bot).
  waves: [
    { groups: [{ unit: 'runner', count: 8, spacing: 5, delay: 0 }] },
    { groups: [{ unit: 'soldier', count: 4, spacing: 10, delay: 0 }, { unit: 'runner', count: 5, spacing: 6, delay: 20 }] },
    { groups: [{ unit: 'flyer', count: 8, spacing: 5.5, delay: 0 }, { unit: 'runner', count: 14, spacing: 3.4, delay: 3 }] },
    { groups: [{ unit: 'shieldbearer', count: 3, spacing: 16, delay: 0 }, { unit: 'soldier', count: 6, spacing: 8, delay: 5 }, { unit: 'runner', count: 8, spacing: 4, delay: 25 }] },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, spacing: 6, delay: 6 }, { unit: 'runner', count: 10, spacing: 3, delay: 28 }] },
    { groups: [{ unit: 'flyer', count: 18, spacing: 2.8, delay: 0 }, { unit: 'shieldbearer', count: 8, spacing: 6, delay: 2 }, { unit: 'runner', count: 18, spacing: 1.7, delay: 25 }] },
    { groups: [{ unit: 'brute', count: 4, spacing: 11, delay: 0 }, { unit: 'soldier', count: 24, spacing: 2.1, delay: 3 }, { unit: 'runner', count: 20, spacing: 1.3, delay: 24 }] },
    { groups: [{ unit: 'runner', count: 40, spacing: 0.9, delay: 0 }, { unit: 'flyer', count: 16, spacing: 2.4, delay: 6 }, { unit: 'shieldbearer', count: 8, spacing: 4.5, delay: 10 }, { unit: 'soldier', count: 16, spacing: 1.7, delay: 22 }] },
    { groups: [{ unit: 'brute', count: 8, spacing: 6.5, delay: 0 }, { unit: 'shieldbearer', count: 16, spacing: 3.2, delay: 3 }, { unit: 'soldier', count: 20, spacing: 2.2, delay: 8 }, { unit: 'runner', count: 24, spacing: 1.2, delay: 26 }] },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, spacing: 4, delay: 9 }, { unit: 'runner', count: 12, spacing: 2.5, delay: 30 }] },
  ],
};
