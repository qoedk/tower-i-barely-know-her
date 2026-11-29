import type { SceneryItem, WorldDef } from '../types';

// The river runs from the back of the island to the front and splits it in two (DECISIONS 16 and 23,
// docs/MAPS.md). Three levels and no more: the river bank on both sides at the front, a middle terrace on the
// east bank, and the top, which is the temple platform on the west bank and the upper terrace on the east,
// with the gorge between them. Her stands on a mound on the platform. The road: along the bank → over the
// rope bridge → the zigzag causeway up the east bank → round the obelisk shelf → back west over the gorge on
// the stone causeway → a turn round the mound to Her.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '   ssssss~~~ssssssssss  ', //  0  back wall: the pylon gate (west), the glyph wall (east)
  '  s......~~~s.PPPPP..s  ', //  1  the top of the zigzag, under the glyph wall
  '  sPPPPP.~~~..P...P..s  ', //  2  the back of the mound (west)
  '  sPHHHPs~~~s.PHHHP..s  ', //  3  the perch on the mound; the obelisk shelf (east)
  '  sMHHHPP~~~PPPHHHP..s  ', //  4  the stone causeway: deck over (9..11, 4). Her at (3, 4)
  ' sss.....~~~......P..s  ', //  5  the middle terrace
  ' ss.....s~~~......P.s   ', //  6
  ' s.......~~~.PPPPPPss   ', //  7  the foot of the facade (west); the causeway's middle leg (east)
  ' s....s..~~..P....s#s   ', //  8
  's.....PPP~~PPP......s   ', //  9  the rope bridge: deck over (9..10, 9)
  's.s...P..~~..s......ss  ', // 10
  'EPPPPPP..~~.....ss..ss  ', // 11  the river bank
  's....s.~~~~.........s   ', // 12  the harbour basin
  ' s....s~~~~........ss   ', // 13
  '  ssss~~~~~sssssss      ', // 14
];
// Heights in half units: river 0, the bank 2, the middle terrace 4, the top 6, Her mound and the back wall 7.
// The only other heights are single stair tiles on the road: (13, 8) and (18, 5). The east bank only ever
// stands in front of water, and each terrace is lower than the one behind it.
const elevation = [
  '   7777770007777777777  ',
  '  77777760006666666666  ',
  '  77777760006666666666  ',
  '  77777760006666666666  ',
  '  77777660006666666666  ',
  ' 666666660004444445444  ',
  ' 66666666000444444444   ',
  ' 22222222000444444444   ',
  ' 22222222002232222222   ',
  '222222222002222222222   ',
  '2222222220022222222222  ',
  '2222222220022222222222  ',
  '222222200002222222222   ',
  ' 22222200002222222222   ',
  '  2222000002222222      ',
];

const p = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, n });

/**
 * Low props (all under 1.5 units tall). The renderer bakes the whole list into one mesh, so density
 * costs one draw call. Every item stands on scenery, blocked or water tiles, never on buildable ground.
 */
export const EGYPT_PROPS: SceneryItem[] = [
  // Back wall: palms either side of the pylon gate (west), the glyph wall and a kiosk (east).
  p('palm', 3.3, 0.1, 0.9), p('palm', 8.5, -0.1, 0.95),
  p('glyphWall', 14.5, -0.15, 1, 5), p('jars', 17.6, 0.2, 1, 3), p('obelisk', 18.6, 0, 0.42), p('palm', 19.7, 0.1, 0.9), p('kiosk', 20.7, 0.1, 0.9),
  // East rim, stepping down the terraces to the quay.
  p('obelisk', 21, 1.1, 0.36), p('wall', 21.2, 2.5, 1, 2, Math.PI / 2), p('jars', 20.9, 3.9, 1, 2), p('palm', 21, 5, 1), p('dune', 21.1, 5.3, 0.6),
  p('hut', 20, 6, 0.85), p('palm', 20.2, 7, 0.9), p('jars', 19.1, 7.2, 1, 3), p('outcrop', 19, 8, 1), p('shaduf', 20, 8, 1),
  p('column', 20.1, 9, 0.8, 0), p('palm', 20.2, 10, 0.8), p('dune', 21, 10.2, 0.6), p('wall', 20.6, 10.8, 1, 1.6), p('jars', 20.4, 11.3, 1, 2),
  p('hut', 20, 12.1, 0.8), p('palm', 19.3, 13.1, 0.9), p('dune', 20, 13.1, 0.6),
  // West rim: the temple's flank above, the landing below.
  p('hut', 2, 1.1, 0.8, 1), p('palm', 2, 2, 0.9), p('column', 2, 3, 0.9, 1), p('column', 2.1, 3.7, 0.9, 0),
  p('palm', 1, 7.1, 0.95), p('jars', 1.1, 8, 1, 2), p('palm', 0.1, 9.2, 0.9), p('dune', 0.2, 10, 0.7), p('hut', 0, 12.1, 0.8),
  p('palm', 1, 13, 1), p('jars', 0.9, 13.4, 1, 2),
  // The river, from the gorge at the back to the harbour basin: reed boats, lotus pads, reed beds, a quay stair.
  p('boat', 10.5, 1.4, 0.9, 1, Math.PI / 2), p('boat', 10.4, 6.5, 0.8, 0, 1.2), p('boat', 8.1, 12.7, 0.7, 0, 0.2), p('boat', 8.6, 13.6, 0.8, 1, -0.3),
  p('lotus', 10.3, 0.3, 1, 3), p('lotus', 11, 2.6, 1, 4), p('lotus', 10.2, 5.5, 1, 3), p('lotus', 9.4, 7.2, 1, 4), p('lotus', 10.3, 8.3, 0.8, 3),
  p('lotus', 9.6, 10.4, 1, 5), p('lotus', 9.2, 12.3, 1, 3), p('lotus', 7.2, 14.1, 1, 3), p('lotus', 9.8, 14.2, 0.8, 2),
  p('reeds', 9.8, 0, 1), p('reeds', 11.3, 1.5, 0.9), p('reeds', 11.3, 5.7, 1), p('reeds', 9.7, 6.6, 0.9), p('reeds', 11.3, 7.3, 0.9), p('reeds', 8.7, 8.2, 0.8),
  p('reeds', 10.3, 10.6, 1), p('reeds', 8.7, 10.7, 0.8), p('reeds', 10.3, 12.5, 0.9), p('reeds', 6.7, 12.6, 0.9), p('reeds', 6.3, 14.3, 0.8), p('reeds', 10.3, 13.8, 1.1),
  p('quayStair', 7.6, 12, 1), p('mooring', 8.6, 11.62, 1, 3), p('mooring', 10.42, 12.3, 1, 2),
  // South bank.
  p('palm', 2.2, 14, 0.9), p('hut', 3.4, 14, 0.75, 1), p('palm', 4.6, 14.1, 1), p('dune', 5.2, 13.9, 0.7), p('stall', 6, 13, 1),
  p('catRow', 11.6, 14.1, 1, 6), p('palm', 15, 14, 0.95), p('jars', 15.6, 14, 1, 3), p('dune', 16.4, 14.2, 0.7), p('obelisk', 17, 14.1, 0.3),
  // Inside the island, on scenery tiles of their own: offerings at Her feet, an obelisk either side of the stone
  // causeway, a kiosk on the corner of the top terrace, jars on the forecourt, a palm and jars behind the first
  // bend, a palm by the landing, a market stall and a hut under a palm on the east bank, a dune beside the outcrop and another by the harbour.
  p('jars', 2.8, 5, 1, 3), p('obelisk', 8, 3, 0.38), p('obelisk', 12, 3, 0.38), p('kiosk', 12, 1, 0.8),
  p('jars', 7.8, 6, 1, 2), p('column', 8.2, 5.8, 0.8, 1),
  p('palm', 6, 7.9, 0.9), p('jars', 5.7, 8, 1, 2), p('palm', 2, 9.9, 0.85), p('dune', 2.2, 10.2, 0.6),
  p('stall', 13, 10, 1), p('jars', 12.8, 10.35, 1, 2), p('dune', 18, 8.1, 0.7), p('jars', 17.8, 8.3, 1, 2),
  p('hut', 16, 11, 0.8, 1), p('palm', 16.9, 10.9, 0.9), p('jars', 17, 11.3, 1, 2), p('dune', 5, 12, 0.7), p('jars', 4.8, 12.3, 1, 2),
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
    elevation,
    // 50 tiles long (the flat map was 56). No straight is longer than seven tiles.
    routes: {
      bank: [[0, 11], [6, 11], [6, 9], [13, 9], [13, 7], [18, 7], [18, 1], [14, 1], [14, 4], [7, 4], [7, 2], [3, 2], [3, 4]],
    },
    // Rope and plank low over the river, then stone on tall piers across the gorge.
    bridges: [{ from: [8, 9], to: [11, 9], style: 'rope' }, { from: [12, 4], to: [8, 4], style: 'causeway' }],
    airRoutes: { bank: [[0, 11], [6, 10.5], [10, 9.2], [13, 8.5], [16, 7], [18, 4.5], [15.5, 1.5], [14, 3.5], [10.5, 4], [6, 3], [3, 4]] },
    scenery: [
      // Tall pieces stay separate so each can fade when it hides the hovered tile.
      { type: 'pylon', x: 6, z: 0, rot: 0, scale: 1 },
      { type: 'canalLoop', x: 1.5, z: 5.5, rot: 0, scale: 1 },
      { type: 'props', x: 14, z: 0, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 9, z: 9, kind: 'swingBridge', note: 'The rope bridge could swing to a second quay and send the road straight up the gorge instead.' },
  },
  // Wrappings, not plate: nothing to sunder, but he arrives with a swarm inside him.
  miniBoss: {
    id: 'vizier', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'unravel', atHp: [0.6, 0.3], telegraph: 1.2, params: { role: 0, count: 6, spread: 0.35, halt: 1 } }],
  },
  boss: {
    id: 'sphinx', defence: 'ward', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: false,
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
    { id: 'egypt.cat', spots: [{ x: 12.1, y: 1.12, z: 14.1 }, { x: 13.1, y: 1.12, z: 14.1 }, { x: 14.1, y: 1.12, z: 14.1 }] },
    // The scarab works along the top of the wall on the east rim, or the one above the east quay.
    { id: 'egypt.scarab', spots: [{ x: 21.2, y: 3.62, z: 2.1 }, { x: 21.2, y: 3.62, z: 3 }, { x: 20.7, y: 1.62, z: 10.8 }] },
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
