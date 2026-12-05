import type { SceneryItem, WaveDef, WorldDef } from '../types';

// A castle on its stone base, reworked with real relief (DECISIONS 16, .claude/rules/worlds-and-maps.md). One clockwise spiral,
// the way castle approaches wound to slow attackers. In at the east gate and over the moat by the first red
// bridge; west along the lane at the foot of the great wall; round the barbican court, up its stair and back
// over the lane by the second red bridge onto the wall top. Then west along the front terrace, up the west
// stair into the main bailey, east along the back rampart, and inward round the keep to its south door.
//
//   x: 0         1         2
//      0123456789012345678901
const terrain = [
  ' s#sssssssssssss#ssss ', //  0  the back rim: turrets, the tea house, the veranda
  ' s...PPPPPPP.....s~~s ', //  1  the back rampart
  ' sPPPP.....P.....s~~s ', //  2
  ' sP..s...HHPPP....~~s ', //  3  high shelves round the keep's base
  ' sP.....H###HP...s~~s ', //  4
  ' sP...s.H#M#HP....~~s ', //  5  Her: the keep, in the middle of the main bailey
  ' sP.....H#P#.P.s..~~s ', //  6  the south door
  ' sPPP..s..PPPP....~~s ', //  7
  ' s..P......ss.....~~. ', //  8  the garden court; the west stair climbs (4, 9) to (4, 8)
  ' s..P....PPPPPP...~~E ', //  9  the front terrace, a unit below the bailey; the east gate
  ' s..PPPPPP....P..P~~P ', // 10  the wall top; the second bridge lands at (14, 10)
  '  ..........PPPPPP~~s ', // 11  the lane, two units below; the first bridge crosses the moat
  '  ..........P.P...~~s ', // 12  the barbican: its court at (13, 12), the bridge foot at (14, 12)
  '  ssssssss..PPP..sss  ', // 13
  '    ssssssssssss      ', // 14
];
// Heights in half units, written out in full so the relief can be read off the page. Three levels of ground
// and Her's base, kept as big simple masses: the outer bailey with the lane 1 (the moat in it 0), the front
// and east terraces 5, the main bailey 7 and Her 8, three and a half units. The barbican stair (2 and 3) and
// the west stair (6) are single road tiles. The front and east faces of the stone base stand two to three
// units over the lane and the moat, facing the camera, and nothing in front of the road stands more than
// half a unit above it except the barbican's own stair.
const elevation = [
  ' 77777777777777771111 ',
  ' 77777777777777771001 ',
  ' 77777777777777771001 ',
  ' 77777777777777551001 ',
  ' 77777777777777551001 ',
  ' 77777777787777551001 ',
  ' 77777777777777551001 ',
  ' 77777777777777551001 ',
  ' 77767777777777551001 ',
  ' 55555555555555551001 ',
  ' 55555555555555551001 ',
  '  1111111111111111001 ',
  '  1111111111123111001 ',
  '  111111111112311111  ',
  '    111111111111      ',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery, blocked or water tiles, never on build ground. The gates are the exception:
// their posts stand at the edges of the road tile they span.
const scenery: SceneryItem[] = [
  // Corner turrets on the blocked tiles and plaster walls along the back rampart.
  S('turret', 2, 0, 1), S('turret', 16, 0, 0.9), S('wall', 5.8, -0.3, 1, 5), S('wall', 11.2, -0.3, 1, 1),
  S('teaHouse', 13.7, -0.2, 1), S('veranda', 4, -0.3, 1), S('basin', 11.6, 0.1, 1),
  S('gate', 20, 9, 1), S('gate', 2, 4, 1),
  // Cherry trees shedding round the rim and along the foot of the east wall.
  S('cherry', 3, 0.1, 0.9), S('cherry', 10.5, -0.1, 0.8),
  S('cherry', 1, 1, 1), S('cherry', 1, 3, 1.1), S('cherry', 1, 6, 0.9), S('cherry', 1, 8, 1.1), S('cherry', 1, 10, 0.8),
  S('cherry', 17, 0, 1), S('cherry', 19, 0, 0.9), S('cherry', 17, 2, 0.8),
  S('cherry', 20, 1, 1), S('cherry', 20, 4, 0.9), S('cherry', 20, 7, 0.8), S('cherry', 20, 12, 0.8),
  S('cherry', 3, 14, 0.7), S('cherry', 17, 13, 0.75), S('cherry', 19, 13, 0.7),
  S('islet', -3, 4, 1, 0), S('islet', 23.5, 1.5, 0.9, 1), S('islet', 9, -4, 1.1, 2), S('islet', 24.5, 9, 0.8, 3), S('islet', -4, 11, 0.7, 4), S('islet', 17, -4.5, 0.7, 5),
  // Stone lanterns, cloud-pruned pines, banners.
  S('stoneLantern', 1, 2, 1), S('stoneLantern', 1, 5, 1), S('stoneLantern', 20, 3, 1), S('stoneLantern', 20, 6, 1), S('stoneLantern', 17, 4, 1),
  S('stoneLantern', 5, 14, 0.9), S('stoneLantern', 14, 14, 0.9), S('stoneLantern', 9.4, 0.2, 0.9),
  S('pine', 1, 4, 1), S('pine', 1, 7, 0.9), S('pine', 20, 2, 0.9), S('pine', 20, 5, 1), S('pine', 20, 8, 0.8),
  S('pine', 1, 9, 0.9), S('pine', 4, 14, 0.6), S('pine', 15.4, 14, 0.6), S('pine', 18, 13, 0.7),
  S('banner', 20, 0.2, 1), S('banner', 1, 0.2, 1, 1), S('banner', 18, 0.2, 0.8), S('banner', 2, 13, 0.9, 1), S('banner', 20, 13, 0.8),
  // The raked gravel garden lies in the outer bailey under the front wall; low, so it hides nothing.
  S('raked', 5.5, 13, 1, 8), S('gardenRock', 3.6, 13, 1, 0), S('gardenRock', 6.5, 13.1, 0.8, 1), S('gardenRock', 8.3, 12.9, 1.1, 2),
  S('fence', 10, 14.3, 1, 5),
  // Inside the walls, on scenery tiles of their own: a young cherry and a lantern in the west bailey, a
  // boulder and a lantern by the inner road, a small raked bed in the garden court, and mossy boulders
  // against the keep's base.
  S('cherry', 5, 2.9, 0.6), S('stoneLantern', 5.2, 3.3, 0.8),
  S('gardenRock', 7, 7, 0.9, 1), S('stoneLantern', 6.8, 6.75, 0.8), S('cherry', 6, 4.9, 0.7), S('stoneLantern', 6.25, 5.3, 0.8),
  S('raked', 15, 6, 1, 1), S('gardenRock', 15, 6, 0.6, 1),
  S('raked', 11.5, 8, 1, 2), S('gardenRock', 11.2, 8, 0.7, 2), S('gardenRock', 12.1, 8.1, 0.5, 0),
  S('gardenRock', 11.3, 6.3, 0.7, 1), S('gardenRock', 9, 6.35, 0.6, 2), S('gardenRock', 11.2, 4, 0.6, 0),
  // The moat doubles as the koi pond.
  S('pondRock', 18.2, 9.2, 1), S('pondRock', 19.2, 12.3, 0.8), S('lily', 18.4, 10.1, 1, 3), S('lily', 19.1, 12, 1, 2), S('lily', 18.6, 8, 1, 2), S('lily', 19, 5, 1, 3),
  S('lily', 18.4, 2.6, 1, 2), S('reeds', 19.3, 9.9, 1, 3), S('reeds', 18, 6.3, 1, 3), S('reeds', 19.3, 3.4, 1, 2), S('pondRock', 18.9, 1.3, 0.8),
];

/**
 * Greece's counts grown by 12% a world (Japan is the sixth, about x1.76 over the whole stage). As in China
 * the growth leans on the later waves and on Shinobi Shades, which pay well for their health.
 */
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
  { groups: [{ unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 36, delay: 14 }] },
  { groups: [{ unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 30, delay: 2 }, { unit: 'runner', count: 36, delay: 20 }] },
  {
    groups: [
      { unit: 'runner', count: 56, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 14, delay: 5 }, { unit: 'shieldbearer', count: 7, delay: 10 },
      { unit: 'soldier', count: 14, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 13, delay: 3 }, { unit: 'soldier', count: 26, delay: 8 },
      { unit: 'runner', count: 46, delay: 24 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 4 }, { unit: 'runner', count: 12, delay: 14 }] },
];

export const japan: WorldDef = {
  id: 'japan',
  palette: {
    colors: { blossom: '#F7CAD0', peach: '#FFE5D9', charcoal: '#353535', plaster: '#E5E5E5', bridgeRed: '#9D0208', indigo: '#2B2D42', moss: '#84A98C' },
    sky: ['#2B2D42', '#8D6E8F', '#F7B9A8'],
    ground: '#D7AFB6', path: '#FFEDE3', high: '#E6C6CB', cliff: '#877C8E', water: '#5E7D8C', waterDeep: '#3E5568',
    accent: '#F7CAD0', enemy: '#2B2D42', enemyTrim: '#9D0208',
  },
  map: {
    terrain,
    elevation,
    // 62 tiles (the flat map was 72, which made the stage overrun).
    routes: {
      spiral: [
        [20, 9], [20, 10], [17, 10], [17, 11], [12, 11], [12, 13], [14, 13], [14, 9], [9, 9], [9, 10], [4, 10], [4, 7], [2, 7], [2, 2], [5, 2], [5, 1], [11, 1], [11, 3],
        [13, 3], [13, 7], [10, 7], [10, 5],
      ],
    },
    bridges: [
      // Over the moat, level with its banks.
      { from: [20, 10], to: [17, 10], style: 'moat' },
      // From the head of the barbican stair up to the wall top, over the lane.
      { from: [14, 12], to: [14, 10], style: 'barbican' },
    ],
    airRoutes: { spiral: [[20, 9], [18.5, 10.3], [16, 11.6], [13, 11.6], [8, 10.5], [4, 8], [4, 3], [9, 1.5], [13, 3.5], [12.5, 6.5], [10, 5]] },
    scenery,
    shiftSite: { x: 4, z: 8, kind: 'slidingScreen', note: 'A screen wall in the inner court could slide aside and open a short cut from the west leg straight to the keep gate.' },
  },
  miniBoss: {
    id: 'ronin', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    // One second of visible stance-taking, two of parrying, three of walking: 2 s in every 6.
    abilities: [{ type: 'parry', every: 3, telegraph: 1, params: { duration: 2 } }],
  },
  boss: {
    id: 'gashadokuro', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'bonePile', atHp: [0.66, 0.33], telegraph: 1, params: { duration: 5, vuln: 2, count: 10, halt: 1 } },
      { type: 'escort', every: 7, telegraph: 0, params: { role: 0, count: 3 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'frost',
  music: { key: 'D', scale: [0, 1, 5, 7, 8], bpm: 54 },
  eggs: [
    // Either side of the tea house door.
    { id: 'japan.tanuki', spots: [{ x: 12.35, y: 3.5, z: 0.3 }, { x: 15.05, y: 3.5, z: 0.3 }] },
    // It settles on a lantern cap now and then, and is otherwise somewhere among the petals.
    { id: 'japan.butterfly', spots: [{ x: 20, y: 1.42, z: 6 }, { x: 1, y: 4.42, z: 5 }, { x: 14, y: 1.33, z: 14 }], cycle: [6, 9] },
    { id: 'japan.daruma', spots: [{ x: 20.3, y: 0.5, z: 3.5 }, { x: 0.8, y: 3.5, z: 2.5 }, { x: 16.6, y: 0.5, z: 13.3 }] },
  ],
  unlocks: [],
  waves,
};
