import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The storks come home with the wave being fought: counted from the wave's first spawn
 * the roofs are empty for `calm` seconds, the clattering of bills is heard for `warn`, and the storks stand on their
 * nests for `home`, and so on until the wave is cleared. While they are home every tower within `reach` of a nest is
 * lucky and works at `luck` times its rate, and everything that flies hurries at `flutter` of its pace to keep out
 * of their way.
 */
export const STORKS = {
  /** The first wave is fought with the roofs empty, so the city is learnt before the storks come back. */
  fromWave: 2,
  calm: 20,
  warn: 4,
  home: 10,
  /** Tiles from a nest's middle to a tower's middle for the tower to be lucky. */
  reach: 2.5,
  /** Rate of a tower under a stork that is home. */
  luck: 1.3,
  /** Pace of a flyer while the storks are in the air about their nests. */
  flutter: 1.25,
  /** The three nests, on roofs beside the road: a tanners' house, the carved house on the cathedral square, a house on the east quay. */
  nests: [[1, 6], [12, 6], [21, 7]] as [number, number][],
};

/** Where the glass-roofed boat runs (the art's `animate` reads this): to and fro along row `z` of the Ill. */
export const BOAT_LINE = { z: 11, from: 5, to: 20 };

// Strasbourg (.claude/rules/worlds-and-maps.md, "Real cities"), in early autumn. The board is the city with north at
// the top of the page: the Grande Ile ringed by the Ill, its main arm along the south and the narrow Faux-Rempart
// along the north, the two meeting again past the island's east end. In the west, where the river comes in, the
// Barrage Vauban across it and, parallel to it, the Ponts Couverts with their four square towers; Petite France at
// the island's west end, the tanners' tall houses on the west bank and the lock on its channel; Place Kleber north of
// the middle; the cathedral east of the middle with its square and the carved house on it, the Palais Rohan on the
// quay south of it, and the Neustadt across the canal to the north. The cathedral is turned a quarter so that her
// west front faces the camera (the face that names her could never be seen from the east), as the Duomo was in Milan.
//
//   in on the south bank → north over the Ponts Couverts, between the towers → up the lane beside the tanners'
//   houses → east through Petite France and up in steps to the Faux-Rempart → south down the old street → east
//   along the lane in front of the cathedral, across the foot of her square → round the east end of the island →
//   back west along the quay below the Palais Rohan → north up the square, over its own way east, to Her.
//
// So the road crosses itself at the foot of the square, (14, 7), and runs beside itself there.
// Three levels: the river (0), the city (1) and the cathedral's close, half a unit higher (2). The bridge's deck is
// half a unit over the channels, level with both banks.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssss..ssss..ssssssssss ', //  0  the Neustadt across the canal; the Palais du Rhin at (18..20, 0)
  ' ~~~~~~~~~~~~~~~~~~~~~~ ', //  1  the Faux-Rempart
  'ss..s......sssss..s..s~ ', //  2  the cathedral's apse at (13..15, 2); the Ill's arm down the east side, column 22
  's.H..s..PPPsssss..H..s~ ', //  3  the old street's top at (8..10, 3)
  'ss..s...P.P.ssss.....s~ ', //  4  the nave, (13..15, 2..4), on its close
  'ss....PPP.P..sMsPPPP.s~ ', //  5  her two towers at (13, 5) and (15, 5), the spire on the north one; Her at (14, 5)
  'ss....P..HP.ssPsP..P.s~ ', //  6  the carved house at (12, 6); the square at her feet
  'sssPPPP...PPPPPPP..P.s~ ', //  7  the lane in front of the cathedral; the tanners' houses at (0..1, 5..8)
  'sssP.H..s...H.PssssPHs~ ', //  8  the Palais Rohan's court, (15..18, 8)
  'sssP.......H..PssssP..~ ', //  9  the Palais Rohan, (15..18, 9); the first of the four towers at (2, 9)
  '#~#~~~~.......PPPPPP.s~ ', // 10  the Barrage Vauban, (0, 10..12); towers on islets at (2, 10) and (2, 12); the lock at (5, 10)
  '#~~~~~~~~~~~~~~~~~~~~~~ ', // 11  the Ill
  '#~#~~~~~~~~~~~~~~~~~~~~ ', // 12
  ' ssP..s..s...s..s...ss  ', // 13  the south bank; the fourth tower at (2, 13)
  '  sEs..ss..ss..ss..s    ', // 14  the way in at (3, 14)
];

// Heights in half units, written out in full. 2 is the cathedral's close; 1 the city and its banks; 0 the water.
const elevation = [
  ' 1111111111111111111111 ',
  ' 0000000000000000000000 ',
  '11111111111112221111110 ',
  '11111111111112221111110 ',
  '11111111111112221111110 ',
  '11111111111112221111110 ',
  '11111111111111111111110 ',
  '11111111111111111111110 ',
  '11111111111111111111110 ',
  '11111111111111111111110 ',
  '10100001111111111111110 ',
  '10000000000000000000000 ',
  '10100000000000000000000 ',
  ' 111111111111111111111  ',
  '  111111111111111111    ',
];

export const strasbourg: WorldDef = {
  id: 'strasbourg',
  palette: {
    colors: { sandstone: '#B5544B', timber: '#6B4532', cream: '#F1E4C8', sweet: '#E7A3A0', river: '#4F8A78', slate: '#4E5866' },
    sky: ['#7FA6C4', '#C9D9E0', '#F3E2C6'],
    ground: '#E3DDCB', path: '#C9B8A0', high: '#F2ECDD', cliff: '#B7A58E', water: '#5A9583', waterDeep: '#386A5C',
    accent: '#B5544B', enemy: '#4A4458', enemyTrim: '#B5544B',
  },
  map: {
    terrain,
    elevation,
    routes: {
      grandeIle: [
        [3, 14], [3, 7], [6, 7], [6, 5], [8, 5], [8, 3], [10, 3], [10, 7], [16, 7], [16, 5], [19, 5], [19, 10], [14, 10], [14, 5],
      ],
    },
    // The jackdaws cut over Petite France, Place Kleber and the square.
    airRoutes: { grandeIle: [[3, 14], [4, 9], [8, 6], [11, 5], [13, 8], [14, 5]] },
    bridges: [
      // The Ponts Couverts: the road north over the channels of the Ill, between the four towers.
      { from: [3, 13], to: [3, 9], style: 'stone' },
    ],
    // Water nothing floats on: a glass-roofed boat moored below the Palais Rohan.
    reefs: [[17, 12]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 14, z: 5, rot: 0, scale: 1 },
      { type: 'setts', x: 14, z: 5, rot: 0, scale: 1 },
      { type: 'flowers', x: 14, z: 5, rot: 0, scale: 1 },
      // The Barrage Vauban across the river, and the four towers of the Ponts Couverts in a line beside the bridge.
      { type: 'barrage', x: 0, z: 11, rot: 0, scale: 1 },
      { type: 'pontTower', x: 2, z: 9, rot: 0, scale: 1, n: 0 },
      { type: 'pontTower', x: 2, z: 10, rot: 0, scale: 1, n: 1 },
      { type: 'pontTower', x: 2, z: 12, rot: 0, scale: 1, n: 2 },
      { type: 'pontTower', x: 2, z: 13, rot: 0, scale: 1, n: 3 },
      // Petite France: the tanners' houses on the west bank with their open lofts, a willow, and the lock.
      { type: 'tannery', x: 1, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'tannery', x: 1, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'tannery', x: 1, z: 7, rot: 0, scale: 1, n: 2 },
      { type: 'tannery', x: 0, z: 8, rot: 0, scale: 1, n: 3 },
      { type: 'willow', x: 0, z: 6, rot: 0, scale: 0.9 },
      { type: 'willow', x: 1, z: 9, rot: 0, scale: 0.8 },
      { type: 'tree', x: 2, z: 8, rot: 0, scale: 0.7 },
      { type: 'tree', x: 2, z: 7, rot: 0, scale: 0.6 },
      { type: 'lock', x: 5, z: 10, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 9, rot: 0, scale: 0.8 },
      // The west bank north of Petite France.
      { type: 'house', x: 0, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 1, z: 2, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 0, z: 3, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 0, z: 4, rot: 0, scale: 1, n: 5 },
      { type: 'tree', x: 1, z: 4, rot: 0, scale: 0.8 },
      { type: 'house', x: 0, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'tree', x: 0, z: 7, rot: 0, scale: 0.7 },
      // The old town: half-timbered houses in sweet-shop colours, and plane trees.
      { type: 'house', x: 4, z: 2, rot: 0, scale: 1, n: 4 },
      { type: 'house', x: 5, z: 3, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 4, z: 4, rot: 0, scale: 1, n: 2 },
      { type: 'tree', x: 8, z: 8, rot: 0, scale: 0.8 },
      { type: 'house', x: 11, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 12, z: 2, rot: 0, scale: 1, n: 5 },
      { type: 'tree', x: 11, z: 3, rot: 0, scale: 0.7 },
      { type: 'house', x: 12, z: 3, rot: 0, scale: 1, n: 3 },
      { type: 'tree', x: 12, z: 4, rot: 0, scale: 0.7 },
      // The cathedral's square: the carved house on its corner, and the paving at her feet.
      { type: 'kammerzell', x: 12, z: 6, rot: 0, scale: 1 },
      { type: 'parvis', x: 13, z: 6, rot: 0, scale: 1 },
      { type: 'parvis', x: 15, z: 6, rot: 0, scale: 1 },
      // The Palais Rohan on the quay, its court towards the cathedral.
      { type: 'rohan', x: 16.5, z: 8.5, rot: 0, scale: 1 },
      // The east end of the island and its quay.
      { type: 'house', x: 18, z: 2, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 21, z: 2, rot: 0, scale: 1, n: 4 },
      { type: 'house', x: 21, z: 3, rot: 0, scale: 1, n: 0 },
      { type: 'tree', x: 21, z: 4, rot: 0, scale: 0.8 },
      { type: 'house', x: 21, z: 5, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 21, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 21, z: 7, rot: 0, scale: 1, n: 5 },
      { type: 'tree', x: 21, z: 8, rot: 0, scale: 0.8 },
      { type: 'tree', x: 21, z: 10, rot: 0, scale: 0.7 },
      // The Neustadt across the Faux-Rempart: tall stone blocks, and the Palais du Rhin with its dome.
      { type: 'stoneHouse', x: 1, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'stoneHouse', x: 2, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'tree', x: 3, z: 0, rot: 0, scale: 0.8 },
      { type: 'stoneHouse', x: 4, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'stoneHouse', x: 7, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'tree', x: 8, z: 0, rot: 0, scale: 0.8 },
      { type: 'stoneHouse', x: 9, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'stoneHouse', x: 10, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'tree', x: 13, z: 0, rot: 0, scale: 0.8 },
      { type: 'stoneHouse', x: 14, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'tree', x: 15, z: 0, rot: 0, scale: 0.8 },
      { type: 'stoneHouse', x: 16, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'tree', x: 17, z: 0, rot: 0, scale: 0.7 },
      { type: 'rhin', x: 19, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 21, z: 0, rot: 0, scale: 0.8 },
      { type: 'tree', x: 22, z: 0, rot: 0, scale: 0.7 },
      // The south bank: low houses and trees along the water.
      { type: 'house', x: 1, z: 13, rot: 0, scale: 0.9, n: 2 },
      { type: 'tree', x: 6, z: 13, rot: 0, scale: 0.8 },
      { type: 'house', x: 9, z: 13, rot: 0, scale: 0.9, n: 4 },
      { type: 'tree', x: 13, z: 13, rot: 0, scale: 0.8 },
      { type: 'house', x: 16, z: 13, rot: 0, scale: 0.9, n: 1 },
      { type: 'tree', x: 20, z: 13, rot: 0, scale: 0.8 },
      { type: 'house', x: 21, z: 13, rot: 0, scale: 0.9, n: 3 },
      { type: 'tree', x: 2, z: 14, rot: 0, scale: 0.7 },
      { type: 'tree', x: 4, z: 14, rot: 0, scale: 0.6 },
      { type: 'tree', x: 7, z: 14, rot: 0, scale: 0.7 },
      { type: 'house', x: 8, z: 14, rot: 0, scale: 0.8, n: 5 },
      { type: 'tree', x: 11, z: 14, rot: 0, scale: 0.7 },
      { type: 'house', x: 12, z: 14, rot: 0, scale: 0.8, n: 0 },
      { type: 'tree', x: 15, z: 14, rot: 0, scale: 0.7 },
      { type: 'house', x: 16, z: 14, rot: 0, scale: 0.8, n: 2 },
      { type: 'tree', x: 19, z: 14, rot: 0, scale: 0.7 },
      // The storks' three nests, each on a roof beside the road (the stage event reads `STORKS.nests`).
      { type: 'nest', x: 1, z: 6, rot: 0, scale: 1 },
      { type: 'nest', x: 12, z: 6, rot: 0, scale: 1 },
      { type: 'nest', x: 21, z: 7, rot: 0, scale: 1 },
      // The boats, moored.
      { type: 'boat', x: 17, z: 12, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 5, z: 10, kind: 'lock', note: 'The lock in Petite France could be left open for a wave and the channel let down.' },
  },
  miniBoss: {
    id: 'wels', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It thrashes its tail on the bottom and the water about it goes brown: the towers near it cannot see far.
      { type: 'silt', every: 10, telegraph: 1.5, params: { radius: 2.8, duration: 5, rangeMul: 0.6, halt: 1, cancelable: 1 } },
      // Hurt, it slides under and comes up further along, and its splash puts out the towers where it surfaces.
      { type: 'dive', atHp: [0.6, 0.3], telegraph: 1, params: { tiles: 3, splash: 2, douse: 2.5, halt: 1 } },
    ],
  },
  boss: {
    id: 'hansTrapp', defence: 'ward', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // He stops and stands with his arms out like a scarecrow in a field, and the towers near him lose their nerve.
      { type: 'scarecrow', every: 12, telegraph: 2, params: { stand: 4, range: 3, rateMul: 0.5, fright: 4, taken: 0.6, halt: 1, cancelable: 1 } },
      // He opens his sack and men of straw climb out behind him.
      { type: 'strawMen', atHp: [0.7, 0.35], telegraph: 1, params: { role: 1, count: 3 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'F', scale: [0, 2, 4, 7, 9], bpm: 56 },
  eggs: [
    // A bretzel, salted and shiny: on the tanners' quay, on the cathedral's square, on the south bank.
    { id: 'strasbourg.bretzel', spots: [{ x: 1.25, y: 0.55, z: 8.25 }, { x: 13.3, y: 0.55, z: 6.3 }, { x: 6.3, y: 0.55, z: 13.3 }] },
    // A kougelhopf on its plate, the fluted ring dusted with sugar: in the Palais Rohan's court, in the Neustadt, on the south bank.
    { id: 'strasbourg.kougelhopf', spots: [{ x: 17.4, y: 0.55, z: 7.9 }, { x: 22.3, y: 0.55, z: 0.3 }, { x: 4.35, y: 0.55, z: 14.3 }] },
    // A single letter of cast metal type, dropped from a printer's case: on the square, under the willows, on the south bank.
    { id: 'strasbourg.type', spots: [{ x: 15.35, y: 0.55, z: 6.35 }, { x: 0.35, y: 0.55, z: 7.4 }, { x: 19.35, y: 0.55, z: 14.3 }] },
  ],
  unlocks: [],
  stageEvent: 'theStorks',
  // Oslo's march, with more jackdaws (the storks are after them) and fewer horses in the narrow streets. The Wels
  // comes up the river behind a file of soldiers at wave 5, so that it has somebody to surface among.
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
        { unit: 'flyer', count: 14, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'brute', count: 2, delay: 14 },
        { unit: 'runner', count: 16, delay: 18 }, { unit: 'flyer', count: 12, delay: 24 }, { unit: 'runner', count: 20, delay: 28 },
      ],
    },
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
    {
      groups: [
        { unit: 'flyer', count: 24, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 24, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 22, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'flyer', count: 16, delay: 16 }, { unit: 'runner', count: 26, delay: 20 }, { unit: 'runner', count: 28, delay: 38 },
      ],
    },
    {
      groups: [
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 7 }, { unit: 'runner', count: 18, delay: 28 },
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
