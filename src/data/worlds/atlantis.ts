import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The Current runs down the Colonnade, the long street on the middle terrace, and
 * keeps time with the wave being fought: counted from the wave's first spawn the water lies still for `calm`
 * seconds, the weed on the columns leans and the road's arrows show for `warn`, and the current then runs for
 * `flow`. It turns about each time: first with the march, then against it, and so on until the wave is cleared.
 * Between waves the water is always still.
 */
export const CURRENT = {
  /** The first wave is fought in still water, so the island is learnt before the sea joins in. */
  fromWave: 2,
  calm: 15,
  warn: 4,
  flow: 9,
  /** Share of their speed that walkers gain while the current carries them towards Her. */
  hurry: 0.3,
  /** Share of their speed that walkers lose while they lean into it. */
  drag: 0.35,
  /** The Colonnade: the row of the road the current runs along, and its first and last tile. The march goes from `x0` to `x1`. */
  z: 7,
  x0: 5,
  x1: 18,
};

// A drowned city on the sea bed (decision 44, docs/WORLDS.md). Three levels only, rising to the back: the lower
// sea bed (0), the Colonnade's terrace (2) and the sanctuary (4), where the last lit tower stands.
//
//   the sea gate → west along the sand, round the end of the rift → west again along the front → up the worn
//   stair → east down the whole Colonnade, over the one arch where a cleft runs in under the terrace → up the
//   east stair → west along the sanctuary to the rotunda.
//
// One long S in three passes, each a level above the last. The rift between the first pass and the Colonnade,
// the blue hole by the gate and the pool at the foot of the west stair are where the four water forms ride
// (decision 39): under the sea a `~` tile is open deep water with no floor to stand on.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '                        ', //   0
  '     ssssssssssssss     ', //   1  the back wall: what is left of the temple front, and the kelp forest
  '    sssMsssssssssssss   ', //   2  Her at (7, 2), in the temple precinct
  '   sssHPH...HHsssssss   ', //   3  the fallen head lies at (4, 3)
  '   sss.PPPPPPPPPPPPss   ', //   4  the sanctuary road
  '   ss....s......s.Pss   ', //   5  the east stair at (18, 5)
  '   s..s..sH..Hs..sPss   ', //   6  the standing columns at (6, 6), (9, 6), (14, 6) and (17, 6)
  '   s.PPPPPP~~PPPPPP.s   ', //   7  the Colonnade; the arch crosses (11, 7) and (12, 7)
  '   s.P...H.~~.H....ss   ', //  8  the terrace's edge; the cleft runs in at (11, 8) and (12, 8)
  ' s~~.P.~~~~~~~~...s..ss ', //   9  the west stair at (5, 9); the rift
  ' s~~.P.~~~~~~~~.PPPPPPE ', //  10  the sea gate at (22, 10)
  '  s..P......s...P.~~~ss ', //  11  the blue hole
  '   ssPPPPPPPPPPPP.~~~s  ', //  12  the sand road
  '       ..sss..s  ssss   ', //  13
];

// Heights in half units, written out in full. 0 is the lower sea bed, 2 the Colonnade, 4 the sanctuary.
const elevation = [
  '                        ',
  '     44444444444444     ',
  '    44444444444444444   ',
  '   444444444444444444   ',
  '   444444444444444444   ',
  '   222222222222222322   ',
  '   222222222222222222   ',
  '   222222220022222222   ',
  '   222222220022222222   ',
  ' 0000100000000000000000 ',
  ' 0000000000000000000000 ',
  '  000000000000000000000 ',
  '   0000000000000000000  ',
  '       00000000  0000   ',
];

export const atlantis: WorldDef = {
  id: 'atlantis',
  palette: {
    colors: { marble: '#EFEBDD', sand: '#C9DDD0', kelp: '#3E8C6C', coral: '#E9836B', abyss: '#17466E', bronze: '#E0AE4C' },
    // Not a sky: the water over the city, light where the sun comes down and dark where the sea bed falls away.
    sky: ['#8FD6D2', '#3C8FB0', '#123250'],
    ground: '#C9DDD0', path: '#E2B58C', high: '#F4F1E4', cliff: '#5C93A1', water: '#1D5480', waterDeep: '#14406A',
    accent: '#E0AE4C', enemy: '#3D4C7E', enemyTrim: '#E0AE4C',
  },
  map: {
    terrain,
    elevation,
    routes: {
      colonnade: [[22, 10], [16, 10], [16, 12], [5, 12], [5, 7], [18, 7], [18, 4], [7, 4], [7, 2]],
    },
    airRoutes: { colonnade: [[22, 10], [18.5, 9.4], [15, 8.4], [11.5, 7], [9.6, 5.6], [8, 4.2], [7, 2]] },
    bridges: [
      // One marble arch where a cleft of the rift runs in under the terrace. Nothing rides beneath it.
      { from: [10, 7], to: [13, 7], style: 'arch' },
    ],
    // The cleft in front of the arch is choked with coral: a hull there would sit a whole level below its banks.
    reefs: [[11, 8], [12, 8]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'seabed', x: 7, z: 2, rot: 0, scale: 1 },
      { type: 'deeps', x: 7, z: 2, rot: 0, scale: 1 },
      { type: 'ledges', x: 7, z: 2, rot: 0, scale: 1 },
      { type: 'race', x: 7, z: 2, rot: 0, scale: 1 },
      // The back wall: the temple front in pieces. The kelp forest that stands through it is the art's own.
      { type: 'templeFront', x: 11.5, z: 1, rot: 0, scale: 1, n: 14 },
      // The sanctuary: the colossus's head where it fell, beside Her; jars, a mosaic floor, coral on the east end.
      { type: 'head', x: 4, z: 3, rot: 0, scale: 1 },
      { type: 'coral', x: 5, z: 2, rot: 0, scale: 0.8, n: 1 },
      { type: 'urns', x: 8, z: 2, rot: 0, scale: 0.9 },
      { type: 'drums', x: 13, z: 2, rot: 0.3, scale: 1 },
      { type: 'mosaic', x: 16, z: 3, rot: 0, scale: 1, n: 0 },
      { type: 'coral', x: 17.5, z: 2, rot: 0, scale: 1.1, n: 2 },
      { type: 'seagrass', x: 19, z: 2, rot: 0, scale: 1 },
      { type: 'vent', x: 20, z: 3, rot: 0, scale: 1 },
      { type: 'seagrass', x: 3, z: 4, rot: 0, scale: 1 },
      // The precinct behind the sanctuary road: bronze tripods gone green, a statue, jars and what fell from the roof.
      { type: 'tripod', x: 9, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 11, z: 2, rot: 0, scale: 0.9 },
      { type: 'statue', x: 12, z: 2, rot: 0, scale: 0.9 },
      { type: 'tripod', x: 15, z: 2, rot: 0, scale: 1 },
      { type: 'seagrass', x: 5, z: 3, rot: 0, scale: 0.8 },
      { type: 'drums', x: 14, z: 3, rot: 0.9, scale: 1 },
      { type: 'coral', x: 17.6, z: 3, rot: 0, scale: 0.7, n: 7 },
      { type: 'coral', x: 5, z: 4, rot: 0, scale: 0.6, n: 9 },
      { type: 'tripod', x: 19, z: 4, rot: 0, scale: 1 },
      // The Colonnade: four bays still standing behind the street, mosaic floors on the terrace, low things at its ends.
      { type: 'columns', x: 6, z: 6, rot: 0, scale: 1, n: 0 },
      { type: 'columns', x: 9, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'columns', x: 14, z: 6, rot: 0, scale: 1, n: 2 },
      { type: 'columns', x: 17, z: 6, rot: 0, scale: 1, n: 3 },
      { type: 'mosaic', x: 9, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'mosaic', x: 16, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'coral', x: 3, z: 5, rot: 0, scale: 1, n: 3 },
      { type: 'seagrass', x: 3, z: 6, rot: 0, scale: 1 },
      { type: 'statue', x: 3, z: 7, rot: 0, scale: 1 },
      { type: 'urns', x: 3, z: 8, rot: 0, scale: 0.9 },
      { type: 'seagrass', x: 4, z: 5, rot: 0, scale: 0.9 },
      { type: 'seagrass', x: 19, z: 5, rot: 0, scale: 0.9 },
      { type: 'urns', x: 20, z: 5, rot: 0, scale: 0.9 },
      { type: 'seagrass', x: 19, z: 6, rot: 0, scale: 0.9 },
      { type: 'coral', x: 20, z: 6, rot: 0, scale: 1, n: 4 },
      { type: 'vent', x: 20, z: 7, rot: 0, scale: 1 },
      { type: 'drums', x: 19, z: 8, rot: 0.4, scale: 1 },
      { type: 'coral', x: 20, z: 8, rot: 0, scale: 0.9, n: 8 },
      // The lower sea bed: the sea gate over the way in, the colossus's hand, a wreck's ribs, jars and weed.
      // The gate is anchored on its north pier: the road passes through one tile south of that.
      { type: 'gate', x: 22, z: 9, rot: 0, scale: 1 },
      { type: 'urns', x: 18, z: 9, rot: 0, scale: 0.9 },
      { type: 'coral', x: 1, z: 9, rot: 0, scale: 1, n: 5 },
      { type: 'drums', x: 12, z: 11, rot: 0, scale: 1 },
      { type: 'coral', x: 21, z: 11, rot: 0, scale: 0.8, n: 6 },
      { type: 'vent', x: 3, z: 12, rot: 0, scale: 1 },
      { type: 'seagrass', x: 4, z: 12, rot: 0, scale: 0.8 },
      { type: 'hand', x: 10, z: 13, rot: 0, scale: 1 },
      { type: 'wreck', x: 18.5, z: 13, rot: 0, scale: 1 },
      { type: 'coral', x: 21, z: 9, rot: 0, scale: 0.7, n: 10 },
    ],
    shiftSite: { x: 11.5, z: 7, kind: 'fallenArch', note: 'The arch could give way for a wave and send the march down into the cleft and up the other side.' },
  },
  miniBoss: {
    id: 'lanternjaw', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'falseLight', every: 11, telegraph: 1.2, params: { ahead: 3.5, duration: 5, hp: 0.14, keep: 4 } }],
  },
  boss: {
    id: 'drownedColossus', defence: 'armour', healthMul: 1, speedMul: 0.95, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'riptide', atHp: [0.75, 0.5, 0.25], telegraph: 1.2, params: {} },
      { type: 'unmoved', telegraph: 0, params: {} },
      { type: 'coralMend', every: 12, telegraph: 2, params: { heal: 0.05 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'F', scale: [0, 2, 4, 7, 9], bpm: 48 },
  eggs: [
    // A hermit crab that has moved into a bronze helmet. Each spot has scenery ground or the rim in front of it,
    // so no tower can stand between it and the camera.
    { id: 'atlantis.crab', spots: [{ x: 1.1, y: 0.02, z: 10.1 }, { x: 20.1, y: 2.02, z: 4.1 }, { x: 21, y: 0.02, z: 12.1 }] },
    // A starfish lying on a mosaic floor, exactly where the pattern wants a star.
    { id: 'atlantis.star', spots: [{ x: 16, y: 1.03, z: 5 }, { x: 16, y: 2.03, z: 3 }] },
    // A sea-horse tied up at a hitching ring like any other horse.
    { id: 'atlantis.seahorse', spots: [{ x: 2, y: 0.3, z: 11.1 }, { x: 19.1, y: 2.3, z: 3 }, { x: 14, y: 0.3, z: 13 }] },
  ],
  unlocks: [],
  stageEvent: 'theCurrent',
  // The longest march of the campaign and the last (§10.2): Mont-Saint-Michel's counts grown again, with a
  // rearguard behind the Colossus.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 16, delay: 10 }, { unit: 'flyer', count: 6, delay: 18 },
        { unit: 'runner', count: 26, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 14, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 20, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 14, delay: 18 },
        { unit: 'runner', count: 26, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 20, delay: 16 }] },
    {
      groups: [
        { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 22, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 18, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'runner', count: 28, delay: 38 },
      ],
    },
    {
      groups: [
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 14, delay: 9 }, { unit: 'runner', count: 14, delay: 30 },
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
