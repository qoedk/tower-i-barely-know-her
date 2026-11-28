import { makeElevation } from '../mapUtil';
import type { SceneryItem, WorldDef } from '../types';

// Along the south bank of the river, over the bridge, then a zigzag causeway up four terraces to Her.
// The river splits the build area in two; the north quay, the bank east of the bridge and the ground
// round the little harbour basin are all BUILD tiles beside water.
const terrain = [
  '       ssssssssssssssss ',
  '     ss....PPPPPPPPPMss ',
  '    s......P.........ss ',
  '   s.......PPPPPPPP...s ',
  '   ..HHH..........P...s ',
  '  s..HHHPPPPPPPPPPP..s  ',
  ' ss.....P...........s   ',
  ' ss.....PPPPPPP.....s   ',
  ' s............P...#ss   ',
  '~~~~~~~~~~~~~~P~~~~~~~  ',
  '~~~~~~~~~~~~~~P~~~~~~~  ',
  'EPPPPPPPPPPPPPP.....ss  ',
  's...............HHH.s   ',
  ' s....s~~s........ss    ',
  '  ssss~~~~sssssss       ',
];

const p = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, n });

/**
 * Low props (all under 1.5 units tall). The renderer bakes the whole list into one mesh, so density
 * costs one draw call. Every item stands on scenery, blocked or water tiles, never on buildable ground.
 */
export const EGYPT_PROPS: SceneryItem[] = [
  // Back wall, either side of the pylon gate.
  p('palm', 7.1, 0.1, 0.85), p('palm', 11.3, -0.1, 0.95), p('glyphWall', 14.5, -0.15, 1, 5), p('jars', 17.6, 0.2, 1, 3),
  p('obelisk', 18.6, 0, 0.42), p('palm', 19.7, 0.1, 0.9), p('kiosk', 21.5, 0.2, 0.9), p('palm', 22.3, -0.2, 0.8),
  // Beside Her, and the east rim stepping down to the river.
  p('obelisk', 21.3, 1.4, 0.36), p('wall', 22.2, 2.5, 1, 2, Math.PI / 2), p('jars', 21.2, 2.3, 1, 2), p('obelisk', 22, 4, 0.4),
  p('palm', 21, 5, 1), p('dune', 21.2, 5.3, 0.6), p('hut', 20, 6, 0.85), p('palm', 20.2, 7, 0.9), p('jars', 19.8, 7.3, 1, 3),
  p('outcrop', 18, 8, 1), p('shaduf', 19.3, 8.3, 1), p('column', 20.1, 8, 0.8, 0), p('reeds', 20.3, 8.45, 0.8),
  // West rim.
  p('hut', 5.6, 1, 0.9, 1), p('palm', 6.4, 0.8, 0.8), p('palm', 4, 2, 1), p('column', 3, 3, 0.9, 1), p('column', 3.3, 3.3, 0.9, 0),
  p('palm', 2, 5, 0.95), p('jars', 2.3, 5.3, 1, 2), p('palm', 1, 8, 0.9), p('dune', 1.2, 8.2, 0.7),
  // The river: reed boats, lotus pads, reed beds, the quay stair and the bridge.
  p('boat', 3.4, 9.7, 1, 1, 0.12), p('boat', 9.6, 9.3, 0.85, 0, -0.1), p('boat', 18.4, 9.8, 0.9, 0, 0.3), p('boat', 20.6, 9.3, 0.7, 1, 1.3),
  p('lotus', 1, 10.1, 1, 4), p('lotus', 6.2, 9.1, 1, 3), p('lotus', 11.6, 10.2, 1, 5), p('lotus', 16.4, 9.2, 1, 3), p('lotus', 12.4, 9.1, 0.8, 2),
  p('reeds', 0.2, 9, 1), p('reeds', 5, 10.4, 1), p('reeds', 7.3, 10.4, 0.9), p('reeds', 12.7, 10.4, 1), p('reeds', 16.2, 10.4, 0.9), p('reeds', 21.2, 10.2, 1.1),
  p('reeds', 3, 8.7, 0.8), p('reeds', 15.6, 8.7, 0.8),
  p('quayStair', 10.5, 9, 1), p('quayStair', 6.5, 9, 1), p('bridge', 14, 9.5, 1), p('mooring', 8, 8.62, 1, 3), p('mooring', 17, 10.42, 1, 2),
  // South bank and the harbour basin.
  p('hut', 0, 12.1, 0.8), p('palm', 1, 13, 1), p('jars', 0.6, 12.6, 1, 2), p('palm', 2.2, 14, 0.9), p('hut', 3.4, 14, 0.75, 1), p('palm', 4.6, 14.1, 1),
  p('dune', 5.2, 13.9, 0.7), p('stall', 6, 13, 1), p('jars', 9, 13.2, 1, 3), p('mooring', 8.6, 13.45, 1, 2), p('boat', 7.5, 13.5, 0.7, 0, 0.2),
  p('boat', 8.3, 14.2, 0.8, 1, -0.3), p('lotus', 6.4, 14.2, 1, 3), p('reeds', 9.4, 14.3, 0.8),
  p('catRow', 10.1, 14.1, 1, 6), p('palm', 13.5, 14, 0.95), p('dune', 14.4, 14.1, 0.9), p('jars', 15.2, 13.9, 1, 4), p('obelisk', 16.2, 14.1, 0.3),
  p('hut', 18.2, 13, 0.8), p('palm', 19, 13.1, 0.9), p('palm', 20, 12.2, 0.8), p('wall', 20.6, 10.8, 1, 1.6), p('jars', 20.4, 11.3, 1, 2), p('dune', 21, 11.2, 0.6),
];

export const egypt: WorldDef = {
  id: 'egypt',
  palette: {
    colors: { sand: '#E6C388', ochre: '#C98F4B', river: '#2A9D8F', deepTeal: '#264653', coral: '#E07A5F', duskViolet: '#5B3E8A' },
    sky: ['#5B3E8A', '#C77B7E', '#F0CF9C'],
    ground: '#E6C388', path: '#F7E9CB', high: '#EFD3A2', cliff: '#C98F4B', water: '#2A9D8F', waterDeep: '#264653',
    accent: '#E07A5F', enemy: '#5B3E8A', enemyTrim: '#E07A5F',
  },
  map: {
    terrain,
    elevation: makeElevation(
      terrain, [7, 7, 6, 6, 5, 5, 4, 4, 3, 1, 1, 2, 2, 2, 1], { H: { add: 1 }, M: { add: 1 }, '~': { set: 1 } },
      // The bridge deck runs level with the south bank.
      { '14,9': 2, '14,10': 2 },
    ),
    routes: { bank: [[0, 11], [14, 11], [14, 7], [8, 7], [8, 5], [18, 5], [18, 3], [11, 3], [11, 1], [20, 1]] },
    airRoutes: { bank: [[0, 11], [6, 10.5], [11, 8.5], [13, 5.5], [16, 3], [20, 1]] },
    scenery: [
      // Tall pieces stay separate so each can fade when it hides the hovered tile.
      { type: 'pylon', x: 9, z: 0, rot: 0, scale: 1 },
      { type: 'canalLoop', x: 1.5, z: 6.5, rot: 0, scale: 1 },
      { type: 'props', x: 14, z: 0, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 14, z: 9, kind: 'swingBridge', note: 'The bridge could swing to a second quay and send the causeway up the western terraces instead.' },
  },
  // Wrappings, not plate: nothing to sunder, but he arrives with a swarm inside him.
  miniBoss: {
    id: 'vizier', defence: 'none', healthMul: 2.15, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'unravel', atHp: [0.6, 0.3], telegraph: 1.2, params: { role: 0, count: 6, spread: 0.35, halt: 1 } }],
  },
  boss: {
    id: 'sphinx', defence: 'ward', healthMul: 2.8, speedMul: 0.8, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'riddle', every: 20, telegraph: 1.5, params: { count: 3, duration: 4, halt: 1 } },
      { type: 'escort', every: 5, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'tide',
  music: { key: 'E', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 60 },
  // Every spot stands where no tower the player could build is able to hide it.
  eggs: [
    // One of the six cats on the front quay.
    { id: 'egypt.cat', spots: [{ x: 10.6, y: 0.62, z: 14.1 }, { x: 11.6, y: 0.62, z: 14.1 }, { x: 12.6, y: 0.62, z: 14.1 }] },
    // The scarab works along the top of the wall beside Her, or the one east of the bridge.
    { id: 'egypt.scarab', spots: [{ x: 22.2, y: 3.62, z: 2.1 }, { x: 22.2, y: 3.62, z: 3 }, { x: 20.7, y: 1.62, z: 10.8 }] },
    // One cell of the glyph wall behind the top causeway.
    { id: 'egypt.glyph', spots: [{ x: 13.1, y: 4.14, z: 0.01 }, { x: 14.9, y: 3.84, z: 0.01 }, { x: 16.1, y: 4.14, z: 0.01 }] },
  ],
  unlocks: ['sun', 'bell'],
  // §10.2: counts are Greece's plus 12%, and any role may appear from wave 2. Income stays generous:
  // every wave after the first trails a group of easy enemies.
  waves: [
    { groups: [{ unit: 'runner', count: 11, delay: 0 }] },
    { groups: [{ unit: 'soldier', count: 9, delay: 0 }, { unit: 'flyer', count: 3, delay: 6 }, { unit: 'runner', count: 7, delay: 12 }] },
    { groups: [{ unit: 'flyer', count: 7, delay: 0 }, { unit: 'runner', count: 11, delay: 2 }, { unit: 'shieldbearer', count: 3, delay: 12 }] },
    { groups: [{ unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 9, delay: 3 }, { unit: 'runner', count: 8, delay: 15 }, { unit: 'brute', count: 1, delay: 20 }] },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 9, delay: 3 }, { unit: 'runner', count: 9, delay: 15 }, { unit: 'flyer', count: 4, delay: 22 }] },
    { groups: [{ unit: 'flyer', count: 14, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 11, delay: 15 }, { unit: 'brute', count: 1, delay: 18 }, { unit: 'soldier', count: 9, delay: 27 }] },
    { groups: [{ unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 13, delay: 2 }, { unit: 'flyer', count: 6, delay: 12 }, { unit: 'runner', count: 11, delay: 20 }, { unit: 'flyer', count: 9, delay: 33 }] },
    { groups: [{ unit: 'runner', count: 22, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 11, delay: 4 }, { unit: 'shieldbearer', count: 7, delay: 8 }, { unit: 'soldier', count: 9, delay: 17 }, { unit: 'runner', count: 16, spacing: 0.45, delay: 34 }] },
    { groups: [{ unit: 'brute', count: 6, delay: 0 }, { unit: 'shieldbearer', count: 12, delay: 3 }, { unit: 'soldier', count: 11, delay: 6 }, { unit: 'runner', count: 13, delay: 22 }, { unit: 'flyer', count: 11, delay: 38 }] },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 4 }, { unit: 'flyer', count: 6, delay: 20 }, { unit: 'shieldbearer', count: 4, delay: 34 }] },
  ],
};
