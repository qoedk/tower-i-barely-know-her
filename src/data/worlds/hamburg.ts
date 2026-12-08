import type { WorldDef } from '../types';

/**
 * Numbers for the stage event, Hamburg's drizzle. It comes in with the wave being fought: counted from the wave's first
 * spawn the sky holds for `calm` seconds, the cloud comes over the Elbe for `warn`, and it drizzles for `rain`, and so
 * on until the wave is cleared. While it drizzles everybody out in it, on foot or on the wing, is soaked through (so a
 * Storm tower's lightning finds them, as it finds anyone wet), and the Sun Prism, with no sun to gather, works at `dim`
 * of its pace.
 */
export const DRIZZLE = {
  /** The first wave is fought under a dry sky, so the city is learnt before the weather turns. */
  fromWave: 2,
  calm: 20,
  warn: 4,
  rain: 12,
  /** Share of its own pace at which a Sun Prism works while it drizzles. */
  dim: 0.7,
};

// Hamburg (.claude/rules/worlds-and-maps.md, "Real cities"), on a grey day with the sun coming and going. The board is
// the city with north at the top of the page: the Elbe along the south, with the Landungsbrücken's piers in the west
// and across the water the harbour's cranes; the Michel's tower above the piers; the parks and Dammtor in the
// north-west, where a grand hotel stands beside the Moorweide; the Außenalster across the north-east and the small
// Binnenalster below it, the Lombard bridge between them; the Jungfernstieg along the Binnenalster's south side and
// the Alster arcades below it; the Rathaus with its tall green tower; the Speicherstadt's red warehouses on their
// canal; and on the HafenCity's point on the Elbe, Her: the Elbphilharmonie.
//
//   in off the river at the Landungsbrücken → along the piers → up under the Michel → north up the hill to Dammtor →
//   east past the hotel and the Moorweide → over the Lombard bridge between the two Alsters → down the Ballindamm →
//   west along the Jungfernstieg → round the arcades → east again a street lower, beside the way it came → over the
//   Speicherstadt's canal → along the HafenCity → back west along the Elbe and up the long climb into Her.
//
// So the road runs beside itself twice: on the Jungfernstieg and the street below it, two tiles apart round the
// arcades, and on the HafenCity's two streets at its end.
// Three levels and the steps between them: the harbour and the Speicherstadt (0), the old town round the Binnenalster
// and the Rathaus at half a unit, and at 1 unit the hill at Dammtor, the parks and the Außenalster's banks. The
// Elbphilharmonie stands a unit up on her warehouse, the HafenCity half a unit up on its mounds. The ground only ever
// falls towards the camera, except where the road climbs into Her.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ..s...ssssss~~~~~~~~~s ', //  0  Planten un Blomen; the hotel's garden (7..9) and the Moorweide (10..12); the Außenalster
  '.H.ss.Hsss.s.~~~~~~~~~.s', //  1  the grand hotel, (7..9, 1)
  '..s.......ss.~~~~~~~~~..', //  2
  '..s.....H..sPP~~~~PP.H.s', //  3  Dammtor station at (11, 3); the Lombard bridge over (14..17, 3)
  '.s....PPPPPPPs~~~~sP..s.', //  4  the Binnenalster, (14..17, 4..5); the Ballindamm down x = 19
  '..s...P.s....s~~~~sP...s', //  5
  '..ss..P..ss.PPPPPPPP.H. ', //  6  the Michel, (2..3, 6..7); the Jungfernstieg, (12..19, 6)
  '.sss..P.ssssPs~~......s ', //  7  the Rathaus, (9..10, 7..8), and its square at x = 11; the arcades at (13, 7) on the Kleine Alster
  ' .....P.ssssPPPPPPPP...s', //  8  the street below the arcades
  ' .H.PPP....ss~~~~~~~~~.s', //  9  the Speicherstadt's canal, (13..21, 9), bridged at (19, 9)
  ' s..P...H...sssss..PPPPs', // 10  the warehouses, (12..16, 10..11); the HafenCity's upper street
  ' sssP..H...sssssss..H.Ps', // 11  the Landungsbrücken's hall, (1..3, 11)
  'EPPPP...s..s~~~~~MPPPPPs', // 12  in at the piers; Her at (17, 12) on the point
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 13  the Elbe
  '  ~~~~~~~~~~~~~~~~~~~   ', // 14  the Elbe, and the far bank's quay with its cranes and boxes standing at its edge
];

// Heights in half units, written out in full. 2 is the hill and the Außenalster's banks, and Her; 1 the old town, the
// HafenCity and both lakes' water; 0 the harbour, the Speicherstadt and the Elbe.
const elevation = [
  ' 2222222222221111111112 ',
  '222222222222211111111122',
  '222222222222211111111122',
  '222222222222221111222222', // (13, 3) and (18, 3): the Lombard bridge's heads, half a unit over the water
  '222222222222221111222222',
  '222222222222221111211111', // (19, 5): halfway down the Ballindamm
  '11111111111111111111111 ',
  '11111111111111111111111 ',
  ' 11111111111111111111111',
  ' 00000000000000000000011', // the HafenCity's mound begins at (22, 9)
  ' 00000000000000000011111', // (19..22, 10): the HafenCity's upper street, half a unit up
  ' 00000000000000000111111',
  '000000000000000002211000', // (17, 12) Her and (18, 12) her door, a unit up; the climb from the quay
  '000000000000000000000000',
  '  0000000000000000000   ',
];

export const hamburg: WorldDef = {
  id: 'hamburg',
  palette: {
    colors: { brick: '#A84A3B', harbour: '#5F7C72', alster: '#4D7FA8', copper: '#6FA390', sail: '#F3F1EA', slate: '#3A4150' },
    sky: ['#6E8AA3', '#AFC0CB', '#E9E3D3'],
    ground: '#D9D5C8', path: '#B5AC9F', high: '#E8E4D8', cliff: '#9C8F85', water: '#56808F', waterDeep: '#36596A',
    accent: '#A84A3B', enemy: '#3A4150', enemyTrim: '#A84A3B',
  },
  map: {
    terrain,
    elevation,
    routes: {
      elbe: [
        [0, 12], [4, 12], [4, 9], [6, 9], [6, 4], [12, 4], [12, 3], [19, 3], [19, 6], [12, 6], [12, 8], [19, 8], [19, 10], [22, 10],
        [22, 12], [17, 12],
      ],
    },
    // The gulls come up the Elbe, over the Michel and the parks, across both lakes and the Speicherstadt to Her.
    airRoutes: { elbe: [[0, 12], [4, 8], [9, 4], [15, 3.5], [18, 7], [17, 9.5], [17, 12]] },
    bridges: [
      // The Lombard bridge between the two Alsters: stone arches and lamps.
      { from: [13, 3], to: [18, 3], style: 'lombard' },
      // A brick bridge over the Speicherstadt's canal.
      { from: [19, 8], to: [19, 10], style: 'speicher' },
    ],
    // Water nothing floats on: the Landungsbrücken's pontoons, the old barque moored by them, the two barges moored in
    // the canal, and the whole of the river's far half, under the far bank's quay and its cranes. (Two tiles of river
    // read as a river; one reads as a ditch.)
    reefs: [
      [1, 13], [2, 13], [3, 13], [7, 13], [15, 9], [17, 9],
      ...Array.from({ length: 19 }, (_, i): [number, number] => [i + 2, 14]),
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 17, z: 12, rot: 0, scale: 1 },
      { type: 'pontoons', x: 17, z: 12, rot: 0, scale: 1 },
      { type: 'farBank', x: 17, z: 12, rot: 0, scale: 1 },
      { type: 'lawns', x: 17, z: 12, rot: 0, scale: 1 },
      // Planten un Blomen and the gardens in the north-west.
      { type: 'tree', x: 3, z: 0, rot: 0, scale: 0.9 },
      { type: 'tree', x: 3, z: 1, rot: 0, scale: 0.8 },
      { type: 'tree', x: 4, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 2, z: 2, rot: 0, scale: 0.85 },
      { type: 'tree', x: 2, z: 3, rot: 0, scale: 0.9 },
      { type: 'tree', x: 1, z: 4, rot: 0, scale: 0.8 },
      { type: 'tree', x: 2, z: 5, rot: 0, scale: 0.75 },
      { type: 'tree', x: 8, z: 5, rot: 0, scale: 0.7 },
      // The grand hotel by the park: a long pale block of seven storeys, its garden behind it.
      { type: 'hotel', x: 8, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 7, z: 0, rot: 0, scale: 0.7 },
      { type: 'tree', x: 9, z: 0, rot: 0, scale: 0.7 },
      // The Moorweide: a lawn under old trees, and Dammtor's arched station hall at its foot.
      { type: 'tree', x: 10, z: 0, rot: 0, scale: 1.05 },
      { type: 'tree', x: 12, z: 0, rot: 0, scale: 0.95 },
      { type: 'tree', x: 10, z: 2, rot: 0, scale: 0.9 },
      { type: 'tree', x: 11, z: 1, rot: 0, scale: 0.8 },
      { type: 'dammtor', x: 11, z: 3, rot: 0, scale: 1 },
      // The Außenalster's banks: villas among trees.
      { type: 'villa', x: 22, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'villa', x: 23, z: 1, rot: 0, scale: 1, n: 1 },
      { type: 'tree', x: 23, z: 3, rot: 0, scale: 0.8 },
      { type: 'tree', x: 22, z: 4, rot: 0, scale: 0.8 },
      { type: 'villa', x: 23, z: 5, rot: 0, scale: 1, n: 2 },
      // The Binnenalster's west and east banks: the pavilion and a trading house.
      { type: 'pavilion', x: 13, z: 4.5, rot: 0, scale: 1 },
      { type: 'kontor', x: 18, z: 4.5, rot: 0, scale: 1 },
      // The Michel: a brick church with its tall copper-topped tower; architecture only.
      { type: 'michel', x: 2.5, z: 6.6, rot: 0, scale: 1 },
      { type: 'tree', x: 1, z: 7, rot: 0, scale: 0.7 },
      // The Rathaus, its square and the arcades on the Kleine Alster.
      { type: 'rathaus', x: 9.5, z: 7.5, rot: 0, scale: 1 },
      { type: 'tree', x: 9, z: 6, rot: 0, scale: 0.6 },
      { type: 'tree', x: 10, z: 6, rot: 0, scale: 0.6 },
      { type: 'square', x: 11, z: 7.5, rot: 0, scale: 1 },
      { type: 'arcades', x: 13, z: 7, rot: 0, scale: 1 },
      // The Speicherstadt: red-brick warehouses along the canal, their gables to the water, and two barges moored in the canal.
      // `n` is each warehouse's length in tenths of a tile.
      { type: 'speicher', x: 11.5, z: 9, rot: 0, scale: 1, n: 17 },
      { type: 'speicher', x: 13, z: 10, rot: 0, scale: 1, n: 18 },
      { type: 'speicher', x: 15.3, z: 10, rot: 0, scale: 1, n: 22 },
      { type: 'speicher', x: 12.4, z: 11, rot: 0, scale: 1, n: 26 },
      { type: 'speicher', x: 15.5, z: 11, rot: 0, scale: 1, n: 22 },
      { type: 'barge', x: 15, z: 9, rot: 0, scale: 1 },
      { type: 'barge', x: 17, z: 9, rot: 0, scale: 1 },
      // The HafenCity: pale new blocks on their mound.
      { type: 'block', x: 23, z: 9, rot: 0, scale: 1, n: 1 },
      { type: 'block', x: 23, z: 10, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 23, z: 11, rot: 0, scale: 1, n: 0 },
      { type: 'lamp', x: 23, z: 12, rot: 0, scale: 1 },
      { type: 'lamp', x: 23, z: 8, rot: 0, scale: 1 },
      // The Landungsbrücken's hall with its two towers, and the old barque moored off it.
      { type: 'landungsbruecken', x: 2, z: 11, rot: 0, scale: 1 },
      { type: 'barque', x: 7, z: 13, rot: 0, scale: 1 },
      { type: 'bollards', x: 8, z: 12, rot: 0, scale: 1 },
      { type: 'stall', x: 11, z: 12, rot: 0, scale: 1 },
      { type: 'tree', x: 1, z: 10, rot: 0, scale: 0.7 },
    ],
    shiftSite: { x: 19, z: 9, kind: 'canal', note: 'The Speicherstadt bridge could be lifted for a passing barge and close the street for a wave.' },
  },
  // Too heavy under his load to be shoved: a weak build that shoved him at the gate could hold him there for good.
  miniBoss: {
    id: 'hummel', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // He swings the yoke off his shoulder and empties a bucket over the nearest towers, which splutter for a while.
      { type: 'douse', every: 9, telegraph: 1.2, params: { count: 2, range: 3, rate: 0.5, seconds: 4, halt: 1, cancelable: 1 } },
      // Half his health gone, the children shout his name; he shouts back the old answer and stomps off in a huff.
      { type: 'morsMors', atHp: [0.5], telegraph: 1, params: { speedMul: 1.7, seconds: 5 } },
    ],
  },
  boss: {
    id: 'stoertebeker', defence: 'armour', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // He stops, lifts the great tankard and empties it in one go: the name means just that. It mends him.
      { type: 'downInOne', every: 12, telegraph: 2, params: { heal: 0.08, halt: 1, cancelable: 1 } },
      // An equal share for every man aboard: he helps himself to some of your purse.
      { type: 'plunder', every: 10, telegraph: 1, params: { share: 0.06 } },
      // The walk of the legend: past his crew, and every one he passes is spared.
      { type: 'lastWalk', atHp: [0.3], telegraph: 1, params: { seconds: 6, speedMul: 1.25, reach: 1.5 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'G', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 58 },
  eggs: [
    // A fish roll with an onion ring on top, put down for a moment: under the tree by the piers, on the far bank, by the lamp on the HafenCity's point.
    { id: 'hamburg.fischbroetchen', spots: [{ x: 1.3, y: 0.05, z: 10.35 }, { x: 6.4, y: 0.05, z: 14.3 }, { x: 23.2, y: 0.05, z: 12.3 }] },
    // A sailor's peaked cap, navy with a black band, blown off by the wind: in front of the arcades, on the Alster's far bank, among the boxes across the Elbe.
    { id: 'hamburg.cap', spots: [{ x: 13.35, y: 0.55, z: 7.4 }, { x: 22.4, y: 0.55, z: 7.3 }, { x: 12.3, y: 0.05, z: 14.3 }] },
    // A heavy brass room key on a tassel, from the grand hotel by the park: at the hotel's door, on the Moorweide's lawn, by the station.
    { id: 'hamburg.roomKey', spots: [{ x: 9.0, y: 1.05, z: 1.45 }, { x: 9.9, y: 1.05, z: 2.0 }, { x: 11.35, y: 1.05, z: 2.3 }] },
  ],
  unlocks: [],
  stageEvent: 'drizzle',
  // Oslo's march with more gulls (the harbour is theirs) and dockers in place of some runners. At wave 5 the soldiers
  // go first so that the Hummel has somebody to stomp after; at wave 10 the crew come up behind their captain.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 10, delay: 18 },
        { unit: 'runner', count: 22, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 6, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 22, delay: 5 }, { unit: 'brute', count: 2, delay: 14 },
        { unit: 'runner', count: 16, delay: 18 }, { unit: 'flyer', count: 12, delay: 26 }, { unit: 'runner', count: 20, delay: 30 },
      ],
    },
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
    {
      groups: [
        { unit: 'flyer', count: 24, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 22, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 24, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 22, delay: 6 }, { unit: 'shieldbearer', count: 12, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 24, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'flyer', count: 16, delay: 30 }, { unit: 'runner', count: 26, delay: 38 },
      ],
    },
    {
      groups: [
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 6 }, { unit: 'runner', count: 18, delay: 28 },
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
