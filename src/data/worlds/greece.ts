import { makeElevation } from '../mapUtil';
import type { WorldDef } from '../types';

// One long S-curve: pier (front left) → east → up the amphitheatre steps → west → up → east to Her.
const terrain = [
  '      ssssssssss      ',
  '    ss..........sss   ',
  '   s..............#s  ',
  '   .PPPPPPPPPPPPPPM.  ',
  '   .P..............s  ',
  '  ..P..HHHHHHHH....s  ',
  '  ..P..HHHHHHHH.....  ',
  '  s.P...............  ',
  '  ..PPPPPPPPPPPPPPP.  ',
  ' s................P.  ',
  ' ....####.........P.. ',
  ' .................P.. ',
  '~EPPPPPPPPPPPPPPPPP.. ',
  '~~~~.............ss   ',
];

export const greece: WorldDef = {
  id: 'greece',
  palette: {
    colors: { marble: '#F4EFE6', sand: '#E8C9A0', aegean: '#2E7F9F', deepSea: '#1B4965', terracotta: '#C8623F', cobalt: '#3A5BA0' },
    sky: ['#2E7F9F', '#9CC9D6', '#F4EFE6'],
    ground: '#F4EFE6', path: '#E8C9A0', high: '#FBF8F2', cliff: '#D9CDB8', water: '#2E7F9F', waterDeep: '#1B4965',
    accent: '#C8623F', enemy: '#3A5BA0', enemyTrim: '#C8623F',
  },
  map: {
    terrain,
    elevation: makeElevation(terrain, [6, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1], { H: { add: 1 }, M: { add: 1 }, '~': { set: 0 } }),
    routes: { pier: [[1, 12], [18, 12], [18, 8], [4, 8], [4, 3], [18, 3]] },
    airRoutes: { pier: [[1, 12], [7, 12.5], [13, 10], [10, 6.5], [12, 3.5], [18, 3]] },
    scenery: [
      { type: 'colonnade', x: 6, z: 0, rot: 0, scale: 1, n: 10 },
      { type: 'amphitheatre', x: 19.5, z: 10, rot: 0, scale: 1 },
      { type: 'olive', x: 2, z: 7, rot: 0, scale: 1 },
      { type: 'olive', x: 1, z: 9, rot: 0, scale: 1.1 },
      { type: 'olive', x: 19, z: 4, rot: 0, scale: 0.9 },
      { type: 'dome', x: 18, z: 1, rot: 0, scale: 1 },
      { type: 'house', x: 4.5, z: 1, rot: 0, scale: 1 },
      { type: 'house', x: 17.5, z: 13, rot: 0, scale: 0.9 },
      { type: 'rocks', x: 6.5, z: 10, rot: 0, scale: 1, n: 4 },
      { type: 'endlessStair', x: 19, z: 5.5, rot: 0, scale: 1 },
      { type: 'pier', x: 0, z: 12, rot: 0, scale: 1 },
      { type: 'amphorae', x: 3, z: 2, rot: 0, scale: 1, n: 5 },
    ],
    shiftSite: { x: 4, z: 8, kind: 'rotatingStair', note: 'The corner where the amphitheatre steps meet the upper terrace could swing to skip the western leg.' },
  },
  miniBoss: {
    id: 'minotaur', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'charge', every: 10, telegraph: 1.2, params: { tiles: 3, speedMul: 4, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'talos', defence: 'armour', healthMul: 0.9, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'vent', every: 12, telegraph: 1, params: { duration: 3, vuln: 2 } },
      { type: 'enrage', atHp: [0.5], telegraph: 1, params: { shedArmour: 1, speedMul: 1.25 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 66 },
  eggs: [
    { id: 'greece.owl', spots: [{ x: 2, y: 4.6, z: 7 }, { x: 1, y: 3.8, z: 9 }, { x: 19, y: 5.2, z: 4 }], cycle: [6, 3] },
    { id: 'greece.horse', spots: [{ x: 7.4, y: 3.2, z: 0.6 }, { x: 13.4, y: 3.2, z: 0.6 }] },
    { id: 'greece.amphora', spots: [{ x: 3, y: 3.3, z: 2 }, { x: 3.8, y: 3.3, z: 2 }] },
  ],
  unlocks: ['storm', 'tide'],
  // Owner feedback: the boss felt too hard, so waves 6 to 9 carry extra easy enemies (more bounty before
  // the boss) and the boss wave opens with a soft warm-up group.
  waves: [
    { groups: [{ unit: 'runner', count: 10, delay: 0 }] },
    { groups: [{ unit: 'soldier', count: 8, delay: 0 }, { unit: 'runner', count: 6, delay: 11 }] },
    { groups: [{ unit: 'flyer', count: 6, delay: 0 }, { unit: 'runner', count: 10, delay: 2 }] },
    { groups: [{ unit: 'shieldbearer', count: 5, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 6, delay: 14 }] },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 8, delay: 14 }] },
    { groups: [{ unit: 'flyer', count: 12, delay: 0 }, { unit: 'shieldbearer', count: 6, delay: 2 }, { unit: 'runner', count: 10, delay: 14 }] },
    { groups: [{ unit: 'brute', count: 2, delay: 0 }, { unit: 'soldier', count: 12, delay: 2 }, { unit: 'runner', count: 10, delay: 18 }] },
    { groups: [{ unit: 'runner', count: 20, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 8, delay: 4 }, { unit: 'shieldbearer', count: 4, delay: 8 }, { unit: 'soldier', count: 8, delay: 16 }] },
    { groups: [{ unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 3 }, { unit: 'soldier', count: 10, delay: 6 }, { unit: 'runner', count: 12, delay: 20 }] },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 6, delay: 4 }] },
  ],
};
