import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

// The Impossible Stair (v1.2, DECISIONS 31): a bonus stage of architecture that cannot be built, drawn with a
// camera that cannot be argued with. An original composition; nothing here copies the layout of any one print.
//
// The road is in three short pieces on the low ground, joined by two pairs of doors, then the stair block at
// the back left, then the rampart up to Her:
//
//   1. In at the east gate, west along the front, north to the Sun door.
//   2. Out of the Sun door's twin in the west, down and along the front, north to the Moon door.
//   3. Out of the Moon door's twin in the middle, north and west along the lane to the foot of the stair.
//   4. The endless stair: once round, a flight on every side, always climbing, and back at the first step.
//      Then up the first two sides again and off along the back rampart to Her.
//
// How the stair works. It is a real spiral, honestly modelled: sixteen tiles in four legs that climb two units
// (5, 4) → (5, 2) → (2, 2) → (2, 7) → (7, 7). The camera looks down the diagonal (1, 1, 1), so anything raised
// k units is drawn exactly over the ground k tiles behind it. The top landing (7, 7) stands two units above and
// two tiles in front of where the stair would have begun, (5, 5), and so is drawn precisely there: the last
// step meets the first. The `seam` portal carries walkers from the landing to (5, 4), one tile away on screen,
// and nobody sees a jump because on screen there is none.
//
//   x: 0         1         2
//      0123456789012345678901
const terrain = [
  ' ssssssssssssssss     ', //  0  the back rim: balustrades, turrets
  ' s....ssPPPPMs.ss~~~~ ', //  1  the rampart's last stretch and Her (12, 1)
  ' sPPPPPPP..H.H..s~~~~ ', //  2  leg 2 of the stair (2..5), the rampart stair (6, 7), the head of the rampart (8)
  ' sP..P..HHHHH...s~~~~ ', //  3  the stair's court (3..4); the plateau's front edge, HIGH over the lane
  ' sP..PPPP........s~~~ ', //  4  the foot of the stair: (7, 4), (6, 4) climb to the first step (5, 4)
  ' sPssss.PPPPP.......s ', //  5  the lane; (5, 5) is where the landing is drawn
  ' sPsssss....P...P...s ', //  6  the Sun door (16, 6)
  ' sPPPPPP....P.s.P...s ', //  7  leg 4 of the stair; the landing (7, 7)
  ' s.......s..P.HHP.s.s ', //  8  the Moon door's twin (12, 8)
  ' s....H..P.s....P...s ', //  9  the Moon door (9, 9)
  ' sP..sH..P......PPPPE ', // 10  the Sun door's twin (2, 10); the east gate (20, 10)
  ' sP......P..s.......s ', // 11
  ' sPPPPPPPP.........s  ', // 12  the front stretch
  '  sssssssssssssssss   ', // 13
  '    ssssssssssss      ', // 14
];
// Heights in half units, written out in full. Three masses: the low ground 1 (its pedestals 2, the pool 0), the
// stair block 3 to 7, and the plateau 7 with Her on 8. The stair's four legs read 3 4 4 | 4 5 5 | 5 5 6 6 6 |
// 6 6 7 7 7: a flight on every side.
const elevation = [
  ' 6554456777777777     ',
  ' 65544567777877770000 ',
  ' 65544567777777770000 ',
  ' 65334117777777770000 ',
  ' 65333211111111111000 ',
  ' 66333111111111111111 ',
  ' 66333111111111111111 ',
  ' 66667771111111111111 ',
  ' 11111111111112211111 ',
  ' 11111211111111111111 ',
  ' 11111211111111111111 ',
  ' 11111111111111111111 ',
  ' 1111111111111111111  ',
  '  11111111111111111   ',
  '    111111111111      ',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

/** Door marks by `n`: 0 is the Sun (a disc under a round head), 1 the Moon (a lozenge under a pointed head). */
export const DOOR_MARKS = ['sun', 'moon'] as const;

// Every prop stands on scenery or water, never on build ground. The four door frames are the exception: each
// stands at the edge of the road tile it belongs to (0.45 from its centre, on the side walkers go in or come out).
const scenery: SceneryItem[] = [
  // The doors. `n` is the pair's mark; all four frames span x.
  S('door', 16, 5.55, 1, 0), S('door', 2, 9.55, 1, 0),
  S('door', 9, 8.55, 1, 1), S('door', 12, 8.45, 1, 1),
  // The back rim of the stair block and the plateau: balustrades with a turret at each end.
  S('turret', 1, 0, 1, 0), S('balustrade', 2.5, -0.25, 1, 4), S('turret', 7, 0, 0.9, 1), S('balustrade', 9.5, -0.25, 1, 5), S('turret', 16, 0, 1, 0),
  S('turret', 1, 4, 0.8, 1), S('figure', 1, 2, 1, 0), S('figure', 1, 6, 1, 2), S('balustrade', 0.7, 5.6, 1, 2, Math.PI / 2),
  S('figure', 6, 1, 1, 1), S('urn', 7, 1, 1), S('urn', 13, 1, 1), S('urn', 15, 1, 0.9), S('figure', 16, 2.1, 1, 3), S('turret', 16, 3, 0.8, 1),
  S('balustrade', 16.3, 1.5, 1, 2, Math.PI / 2),
  // The endless stair's four legs are ruled across with treads, so that it reads as one staircase all the way
  // round: `n` tiles from (x, z), heading east (rot 0), south (1), west (2) or north (3).
  S('treads', 5, 4, 1, 3, 3), S('treads', 4, 2, 1, 3, 2), S('treads', 2, 3, 1, 5, 1), S('treads', 3, 7, 1, 5, 0),
  // The stair block. The court behind the landing is paved in birds, and the tall wall under the last leg
  // carries a blind arcade (a few centimetres of relief on the wall's face, so it is in nobody's way).
  S('plaza', 3, 5, 2, 2), S('plaza', 5, 5, 2, 1), S('plaza', 6, 5, 2, 1), S('arcade', 5, 7.5, 1, 5), S('urn', 6, 6, 0.8), S('figure', 7, 6, 1, 1),
  // The pool at the back right. The water that feeds itself stands in it: a level channel from the foot of its
  // own fall, round a corner, to the top of it. On the plateau's wall above the pool a stair has been built
  // on the wrong side, and its walkers see nothing odd in that.
  S('aqueduct', 20, 3, 1), S('rock', 17.3, 1.2, 1, 0), S('rock', 20.3, 1.4, 0.8, 1), S('wallStair', 16.5, 2, 1, 3),
  // Low ground: small paved squares with something impossible on each.
  S('plaza', 9, 8, 1, 1), S('tribar', 9, 8, 0.8),
  S('plaza', 14, 7, 1, 1), S('cubeFrame', 14, 7, 0.9),
  S('plaza', 5, 10, 1, 1), S('figure', 4.8, 10.1, 1, 2), S('urn', 5.25, 9.8, 0.7),
  S('plaza', 11, 9, 1, 1), S('swapArch', 11, 9, 1),
  S('plaza', 12, 11, 1, 1), S('figure', 12.2, 11.1, 1, 0), S('figure', 11.8, 10.85, 1, 3),
  S('plaza', 18, 8, 1, 1), S('tribar', 18, 8, 0.6),
  // The rims.
  S('turret', 1, 8, 0.8, 0), S('figure', 1, 9.3, 1, 1), S('urn', 1, 11, 1), S('turret', 1, 12.2, 0.7, 1),
  S('turret', 20, 5, 0.9, 0), S('figure', 20, 6.4, 1, 2), S('urn', 20, 7.6, 1), S('figure', 20, 8.8, 1, 0), S('gate', 20, 10, 1), S('urn', 20, 11.2, 0.9), S('turret', 19, 12.2, 0.7, 1),
  S('urn', 17, 4, 0.9), S('figure', 17, 4.4, 1, 1),
  S('balustrade', 3, 13.2, 1, 5), S('figure', 9, 13, 1, 3), S('urn', 10.5, 13.1, 0.8), S('balustrade', 12, 13.2, 1, 5), S('figure', 2.2, 13, 1, 0), S('urn', 18, 13, 0.8),
  S('plaza', 5, 14, 1, 10), S('figure', 6, 14, 1, 2), S('urn', 13.5, 14, 0.8), S('tribar', 9.5, 14, 0.5),
  // Far off: towers standing on nothing in particular.
  S('farTower', -2.5, 9.5, 0.6, 0), S('farTower', 23.5, 7.5, 0.6, 1), S('farTower', 5, -3.5, 0.55, 2), S('farTower', 22.5, 12.5, 0.5, 1), S('farTower', 22.5, -1.5, 0.5, 0),
];

/** Japan's counts, a little lighter in the middle: the two doors split the defence in three, which is hard enough. */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 12, delay: 0 }] },
  {
    groups: [
      { unit: 'runner', count: 8, delay: 0 }, { unit: 'soldier', count: 6, spacing: 1.8, delay: 5 }, { unit: 'runner', count: 8, delay: 15 },
      { unit: 'flyer', count: 2, delay: 20 },
    ],
  },
  { groups: [{ unit: 'runner', count: 20, delay: 0 }, { unit: 'flyer', count: 7, spacing: 1.6, delay: 4 }, { unit: 'shieldbearer', count: 2, delay: 14 }] },
  { groups: [{ unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 12, delay: 3 }, { unit: 'runner', count: 18, delay: 16 }] },
  {
    groups: [
      { unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, spacing: 1.6, delay: 4 }, { unit: 'runner', count: 16, delay: 16 },
      { unit: 'flyer', count: 6, delay: 22 },
    ],
  },
  { groups: [{ unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 34, delay: 14 }] },
  { groups: [{ unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 28, delay: 2 }, { unit: 'runner', count: 34, delay: 20 }] },
  {
    groups: [
      { unit: 'runner', count: 52, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 14, delay: 5 }, { unit: 'shieldbearer', count: 7, delay: 10 },
      { unit: 'soldier', count: 14, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 12, delay: 3 }, { unit: 'soldier', count: 24, delay: 8 },
      { unit: 'runner', count: 44, delay: 24 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 4 }, { unit: 'runner', count: 12, delay: 14 }] },
];

export const paradox: BonusWorldDef = {
  id: 'paradox',
  palette: {
    // Paper, pencil and ink, with two accents: the ochre of the Sun doors and the slate blue of the Moon doors.
    colors: { paper: '#F4EEDF', stone: '#CFC8B8', pencil: '#8E8A83', ink: '#3B3B45', ochre: '#C98A3C', slate: '#5F7F9C', wash: '#B7C2C4' },
    sky: ['#A9A69F', '#D3CEC2', '#F1ECDF'],
    ground: '#BFB9AB', path: '#F1EADA', high: '#D9D3C4', cliff: '#9A9488', water: '#93A7AF', waterDeep: '#70878F',
    accent: '#C98A3C', enemy: '#3B3B45', enemyTrim: '#C98A3C',
  },
  map: {
    terrain,
    elevation,
    // 60 points, 59 tiles of walking: three door or seam steps among them, each one tile long.
    routes: {
      stair: [
        [20, 10], [16, 10], [16, 6],
        [2, 10], [2, 12], [9, 12], [9, 9],
        [12, 8], [12, 5], [8, 5], [8, 4], [5, 4], [5, 2], [2, 2], [2, 7], [7, 7],
        [5, 4], [5, 2], [8, 2], [8, 1], [12, 1],
      ],
    },
    portals: [
      { from: [16, 6], to: [2, 10], kind: 'door', mark: DOOR_MARKS[0] },
      { from: [9, 9], to: [12, 8], kind: 'door', mark: DOOR_MARKS[1] },
      // The top landing of the endless stair is drawn where its first step would begin.
      { from: [7, 7], to: [5, 4], kind: 'seam' },
    ],
    // Flyers have no use for doors: in over the east gate, across the middle, once over the stair and on to Her.
    airRoutes: { stair: [[20, 10], [16.5, 8.5], [12.5, 6.5], [8.5, 5], [5.5, 5.5], [3, 4], [5, 2.5], [9, 1.6], [12, 1]] },
    scenery,
    shiftSite: { x: 9, z: 9, kind: 'doorSwap', note: 'The two door pairs could trade destinations between waves, so the player defends two routes.' },
  },
  miniBoss: {
    id: 'doorman', defence: 'armour', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    // He carries a door of his own. A freeze, stun or shove during the second and a half it takes to open shuts it.
    abilities: [{ type: 'pocketDoor', atHp: [0.7, 0.4], telegraph: 1.5, params: { tiles: 5, keep: 4, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'vanishingPoint', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // At half health it is in two places: each keeps `share` of what was left, the second a little way behind.
      { type: 'twoPlaces', atHp: [0.5], telegraph: 1.5, params: { share: 0.6, gap: 1.6, halt: 1 } },
      // Up is down for a moment: towers on HIGH tiles see half as far.
      { type: 'upsideDown', every: 13, telegraph: 2, params: { duration: 4, rangeMul: 0.5 } },
    ],
  },
  // Paper and ink: it burns, and it has never minded the cold.
  shrugsOff: 'frost',
  fears: 'sun',
  music: { key: 'C', scale: [0, 2, 3, 7, 9], bpm: 50 },
  eggs: [
    // On the stair built on the plateau's wall: everybody climbs it one way, except one.
    { id: 'paradox.contrary', spots: [{ x: 16.78, y: 1.9, z: 2.45 }, { x: 17.05, y: 1.6, z: 1.43 }] },
    // A small door standing by itself. It opens, now and then, onto a sky that is not this one.
    { id: 'paradox.skyDoor', spots: [{ x: 6.3, y: 0.5, z: 5.2 }, { x: 13.3, y: 0.5, z: 13.1 }, { x: 16.3, y: 3.5, z: 2.6 }], cycle: [7, 6] },
    // One of the birds in the paving is a very small tower.
    { id: 'paradox.tinyTower', spots: [{ x: 9.28, y: 0.5, z: 7.72 }, { x: 5.25, y: 0.5, z: 14.1 }, { x: 13.72, y: 0.5, z: 7.28 }] },
  ],
  unlocks: [],
  waves,
};
