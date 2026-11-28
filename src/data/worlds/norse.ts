import { makeElevation } from '../mapUtil';
import type { WorldDef } from '../types';

// One long route that passes itself twice: from the longship landing (front left) east along the shore,
// up the cliff stair, back west along the high terrace, down to the rope bridge, which crosses the
// stair it came from at (13, 9), then up the far side, round the frozen tarn and west to Her.
const terrain = [
  '       ssssssssssss   ',
  '     ss..........#ss  ',
  '    s..............s  ',
  '   s...#...MPPPPPP.ss ',
  '   ..............P..s ',
  '  s...........~~~P..s ',
  '  ..PPPPPPPPPP~~~P..s ',
  ' s..P.HHHH...P~~~P.s  ',
  ' ...P.HHHH...P...P..s ',
  ' s..PPPPPPPPPPPPPP.s  ',
  's............P..#..s  ',
  '~~s..........P.....s  ',
  'EPPPPPPPPPPPPP....s   ',
  '~~~~s.........sss     ',
  '~~~~~~~~~             ',
];

// The tarn sits in a hollow one step below the terrace around it.
const tarn: Record<string, number> = {};
for (let x = 14; x <= 16; x++) for (let z = 5; z <= 7; z++) tarn[`${x},${z}`] = 3;

export const norse: WorldDef = {
  id: 'norse',
  palette: {
    colors: { night: '#0D1B2A', fjord: '#1B3A4B', ice: '#A9D6E5', snow: '#F1F4F6', auroraViolet: '#7B2CBF', auroraGreen: '#2EC4B6' },
    sky: ['#0D1B2A', '#14293A', '#1B3A4B'],
    ground: '#CBDCE8', path: '#4A6E82', high: '#EAF1F5', cliff: '#1B3A4B', water: '#1F4A5E', waterDeep: '#0D1B2A',
    accent: '#2EC4B6', enemy: '#7B2CBF', enemyTrim: '#A9D6E5',
  },
  map: {
    terrain,
    elevation: makeElevation(terrain, [5, 5, 5, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 1], { H: { add: 1 }, M: { add: 1 }, '~': { set: 0 } }, tarn),
    routes: { landing: [[0, 12], [13, 12], [13, 6], [4, 6], [4, 9], [17, 9], [17, 3], [11, 3]] },
    airRoutes: { landing: [[0, 12], [7, 11], [12.5, 8.5], [8, 6], [11, 3]] },
    scenery: [
      // The back ridge: pines, a mead hall, standing stones.
      { type: 'pines', x: 8, z: 0, rot: 0, scale: 1.2, n: 4 },
      { type: 'pines', x: 15, z: 0, rot: 0, scale: 1.1, n: 4 },
      { type: 'hall', x: 11.5, z: 0, rot: 0, scale: 1 },
      { type: 'pine', x: 5, z: 1, rot: 0, scale: 1.1 },
      { type: 'pine', x: 6, z: 1, rot: 0, scale: 0.8 },
      { type: 'pine', x: 4, z: 2, rot: 0, scale: 1 },
      { type: 'pine', x: 3, z: 3, rot: 0, scale: 0.9 },
      { type: 'pine', x: 18, z: 1, rot: 0, scale: 1 },
      { type: 'pine', x: 19, z: 2, rot: 0, scale: 1.2 },
      { type: 'pine', x: 20, z: 5, rot: 0, scale: 1 },
      { type: 'pine', x: 19, z: 7, rot: 0, scale: 1.1 },
      { type: 'pine', x: 19, z: 9, rot: 0, scale: 0.9 },
      { type: 'pine', x: 19, z: 10.4, rot: 0, scale: 1.1 },
      { type: 'pine', x: 19, z: 11.3, rot: 0, scale: 0.8 },
      { type: 'pine', x: 2, z: 5, rot: 0, scale: 1 },
      { type: 'pine', x: 1, z: 7, rot: 0, scale: 1.2 },
      { type: 'pine', x: 1, z: 9, rot: 0, scale: 0.9 },
      { type: 'pine', x: 14.5, z: 13, rot: 0, scale: 0.8 },
      { type: 'crag', x: 17, z: 1, rot: 0, scale: 1.2 },
      { type: 'crag', x: 7, z: 3, rot: 0, scale: 0.9 },
      { type: 'crag', x: 16, z: 10, rot: 0, scale: 1 },
      // Rune stones (one of them smiles) and troll-shaped boulders (one of them is a troll).
      { type: 'runeStone', x: 14, z: 13.1, rot: 0, scale: 1, n: 0 },
      { type: 'runeStone', x: 0, z: 10, rot: 0, scale: 1, n: 1 },
      { type: 'runeStone', x: 19, z: 1, rot: 0, scale: 1, n: 2 },
      { type: 'runeStone', x: 20, z: 3, rot: 0, scale: 0.8, n: 3 },
      { type: 'trollStone', x: 16, z: 13, rot: 0, scale: 1 },
      { type: 'trollStone', x: 20, z: 8, rot: 0, scale: 1 },
      { type: 'trollStone', x: 20, z: 4, rot: 0, scale: 1 },
      { type: 'trollStone', x: 4, z: 13, rot: 0, scale: 0.8 },
      // Raven perches (one raven is not a raven).
      { type: 'perch', x: 18, z: 12, rot: 0, scale: 1 },
      { type: 'perch', x: 20, z: 6, rot: 0, scale: 1 },
      { type: 'perch', x: 2, z: 11, rot: 0, scale: 1 },
      // The landing, the longship and the fjord.
      { type: 'pier', x: 0.2, z: 13, rot: 0, scale: 1 },
      { type: 'longship', x: 3.6, z: 14.1, rot: 0, scale: 1 },
      { type: 'floes', x: 1.5, z: 13.2, rot: 0, scale: 1, n: 3 },
      { type: 'floes', x: 7, z: 14.2, rot: 0, scale: 1, n: 4 },
      { type: 'floes', x: 0.6, z: 11, rot: 0, scale: 0.8, n: 2 },
      { type: 'landingArch', x: 0, z: 12, rot: 0, scale: 1 },
      // The frozen tarn and the bridge that should not work.
      { type: 'tarnIce', x: 15, z: 6, rot: 0, scale: 1 },
      { type: 'ropeBridge', x: 13, z: 9, rot: 0, scale: 1, n: 5 },
      { type: 'skyBridge', x: 17, z: 1, rot: 0, scale: 1 },
      // Small things at the edges of the terraces.
      { type: 'drift', x: 4, z: 2.4, rot: 0, scale: 1 },
      { type: 'drift', x: 20, z: 3.6, rot: 0, scale: 0.8 },
      { type: 'drift', x: 15.3, z: 13.3, rot: 0, scale: 0.9 },
      { type: 'drift', x: 1.3, z: 9.3, rot: 0, scale: 0.9 },
      { type: 'drift', x: 2, z: 4.7, rot: 0, scale: 0.8 },
      { type: 'shields', x: 3, z: 3.3, rot: 0, scale: 1, n: 3 },
      { type: 'shields', x: 18, z: 0.2, rot: 0, scale: 1, n: 4 },
      { type: 'torch', x: 19.6, z: 3, rot: 0, scale: 1 },
      { type: 'torch', x: 0.3, z: 9.7, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 13, z: 9, kind: 'ropeBridge', note: 'The rope bridge could be cut and re-hung so the route skips the western terrace.' },
  },
  miniBoss: {
    id: 'draugrJarl', defence: 'none', healthMul: 3.46, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'shieldWall', every: 10, telegraph: 1, params: { radius: 3, duration: 4 } }],
  },
  boss: {
    id: 'hrimkaldr', defence: 'none', healthMul: 1.83, speedMul: 0.8, immuneFrost: true, immuneKnockback: false,
    abilities: [
      { type: 'blizzard', every: 18, telegraph: 1.5, params: { radius: 3, duration: 3, thawRadius: 2 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'sun',
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 58 },
  eggs: [
    { id: 'norse.troll', spots: [{ x: 16, y: 0.92, z: 13.3 }, { x: 20, y: 1.92, z: 8.3 }, { x: 20, y: 2.92, z: 4.3 }], cycle: [5, 9] },
    { id: 'norse.puffin', spots: [{ x: 18.2, y: 1.12, z: 12 }, { x: 20.2, y: 2.62, z: 6 }, { x: 2.2, y: 1.12, z: 11 }] },
    { id: 'norse.rune', spots: [{ x: 14, y: 0.98, z: 13.2 }, { x: 0, y: 1.48, z: 10.1 }, { x: 19, y: 2.98, z: 1.1 }] },
  ],
  unlocks: ['hourglass'],
  // Greece's counts grown by about 40% (12% per world, three times). Mixed roles arrive from wave 2.
  waves: [
    { groups: [{ unit: 'runner', count: 14, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 11, delay: 0 }, { unit: 'runner', count: 8, delay: 18 }, { unit: 'flyer', count: 4, delay: 26 },
        { unit: 'runner', count: 22, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 8, delay: 0 }, { unit: 'runner', count: 14, delay: 2 }, { unit: 'shieldbearer', count: 2, delay: 22 },
        { unit: 'soldier', count: 4, delay: 26 }, { unit: 'soldier', count: 17, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 11, delay: 3 }, { unit: 'runner', count: 10, delay: 22 },
        { unit: 'runner', count: 22, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 5 }, { unit: 'runner', count: 11, delay: 16 },
        { unit: 'shieldbearer', count: 3, delay: 26 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 17, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 14, delay: 16 },
        { unit: 'soldier', count: 6, delay: 26 }, { unit: 'soldier', count: 17, delay: 35 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 17, delay: 2 }, { unit: 'runner', count: 14, delay: 20 },
        { unit: 'flyer', count: 6, delay: 28 }, { unit: 'flyer', count: 17, delay: 37 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 28, spacing: 0.55, delay: 0 }, { unit: 'flyer', count: 11, delay: 5 }, { unit: 'shieldbearer', count: 6, delay: 9 },
        { unit: 'soldier', count: 11, delay: 18 }, { unit: 'runner', count: 10, delay: 34 }, { unit: 'soldier', count: 17, delay: 45 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'shieldbearer', count: 11, delay: 3 }, { unit: 'soldier', count: 14, delay: 6 },
        { unit: 'runner', count: 17, delay: 24 }, { unit: 'flyer', count: 6, delay: 32 }, { unit: 'runner', count: 22, delay: 41 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 4 }] },
  ],
};
