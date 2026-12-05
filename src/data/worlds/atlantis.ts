import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The Current runs down the Colonnade, the street that goes round the old island
 * and over the arch to the citadel, and keeps time with the wave being fought: counted from the wave's first
 * spawn the water lies still for `calm` seconds, the weed on the columns leans and the road's arrows show for
 * `warn`, and the current then runs for `flow`. It turns about each time: first with the march, then against
 * it, and so on until the wave is cleared. Between waves the water is always still.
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
  /**
   * The Colonnade: the stretch of the road the current runs along, as its first and last tile counted along the
   * road from the sea gate. Fourteen tiles: from the head of the stair, round three sides of the island and over
   * the arch. The march goes from `from` to `to`.
   */
  from: 27,
  to: 40,
};

// A drowned city on the sea bed (decisions 44 and 50, .claude/rules/worlds-and-maps.md). The city was built in rings, and the road
// is a squared spiral through them. Three levels only: the sea bed (0), the old island inside the ring canal (2)
// and the citadel (4), where the last lit tower stands.
//
//   the sea gate → south down the outer ring → west along the front, outside the canal → north up the cut,
//   under the arch → up the worn stair on to the island → round three sides of it (the Colonnade) → west over
//   the arch, above the road just walked, on to the citadel → round the citadel's court and up between the
//   slabs to the rotunda.
//
// The road meets itself twice: the arch carries it over its own way up the cut, and on the citadel's edge it
// walks back along the top of the wall it passed under. The ring canal (the cut, the front and the east side)
// is where the four water forms ride (decision 39): under the sea a `~` tile is open deep water with no floor
// to stand on. Everything rises to the back and to the left, so nothing stands between the camera and the road
// but the arch itself.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '                        ', //   0
  '  ssssssssssssssss      ', //   1  the back wall: what is left of the temple front, and the kelp forest
  '  ssM.s.ssssssssssss    ', //   2  Her at (4, 2); the fallen head lies at (3, 2); the precinct
  '  s.PH.H.sssss.sss~s    ', //   3  the standing columns at (13, 3), (15, 3) and (17, 3)
  '  s.PPP.s.PPPPPP.s~s    ', //   4  the worn stair at (11, 4); the Colonnade begins at (12, 4)
  '  s...P..sP~~HHP.s~s    ', //   5  the island's old square inside the Colonnade
  '  s.PPP.ssP~~..PHs~.s   ', //   6
  '  s.P.H.PsP~~PPP.s~..s  ', //   7  the arch crosses (9..12, 7), over the road at (10, 7)
  '  s.P.H.P.P~~....s~.PE  ', //   8  the citadel's court; the sea gate at (21, 8)
  '  s.PPPPPHP~~~~~~~~.Ps  ', //   9  the ring canal
  '  ss....s.P~~~~~~~~.Ps  ', //  10
  '      ss..PPPPPPPP..Ps  ', //  11  the front road, along the canal's bank
  '       ss........P..Ps  ', //  12
  '         sss.....PPPPs  ', //  13
  '         ssssssss       ', //  14
];

// Heights in half units, written out in full. 0 is the sea bed, 2 the island, 4 the citadel. The one stair
// tile is (11, 4); the arch climbs the other unit.
const elevation = [
  '                        ',
  '  4444444444444444      ',
  '  444444444442222200    ',
  '  444444444442222200    ',
  '  444444400122222200    ',
  '  444444400002222200    ',
  '  4444444000022222000   ',
  '  44444440000222220000  ',
  '  44444440000222220000  ',
  '  44444440000000000000  ',
  '  44444440000000000000  ',
  '      0000000000000000  ',
  '       000000000000000  ',
  '         0000000000000  ',
  '         00000000       ',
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
      colonnade: [[21, 8], [20, 8], [20, 13], [17, 13], [17, 11], [10, 11], [10, 4], [15, 4], [15, 7], [8, 7], [8, 9], [4, 9], [4, 6], [6, 6], [6, 4], [4, 4], [4, 2]],
    },
    airRoutes: { colonnade: [[21, 8], [18.5, 8.6], [15.5, 8.8], [11.5, 7.5], [8, 5.5], [5.5, 3.5], [4, 2]] },
    bridges: [
      // One marble arch from the island up to the citadel, over the ring canal and over the road in the cut.
      { from: [13, 7], to: [8, 7], style: 'arch' },
    ],
    // Coral has choked the canal under the island's wall and behind the arch: a hull there would be hidden.
    reefs: [[12, 5], [12, 6], [11, 6], [12, 8]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'seabed', x: 4, z: 2, rot: 0, scale: 1 },
      { type: 'deeps', x: 4, z: 2, rot: 0, scale: 1 },
      { type: 'ledges', x: 4, z: 2, rot: 0, scale: 1 },
      { type: 'race', x: 4, z: 2, rot: 0, scale: 1 },
      // The back wall: the temple front in pieces. The kelp forest that stands through it is the art's own.
      { type: 'templeFront', x: 10.5, z: 1, rot: 0, scale: 1, n: 14 },
      // The citadel: the colossus's head where it fell, beside Her; the precinct along the back, as far as the head of the cut.
      { type: 'head', x: 3, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 6, z: 2, rot: 0, scale: 0.9 },
      { type: 'tripod', x: 8, z: 2, rot: 0, scale: 1 },
      { type: 'statue', x: 9, z: 2, rot: 0, scale: 0.9 },
      { type: 'mosaic', x: 10, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'urns', x: 11, z: 2, rot: 0, scale: 0.9 },
      { type: 'tripod', x: 12, z: 2, rot: 0, scale: 1 },
      { type: 'coral', x: 9, z: 3, rot: 0, scale: 0.7, n: 7 },
      { type: 'drums', x: 10, z: 3, rot: 0.3, scale: 1 },
      { type: 'seagrass', x: 11, z: 3, rot: 0, scale: 0.8 },
      { type: 'drums', x: 12, z: 3, rot: 0.9, scale: 1 },
      // Its west rim and its court: low things, and one bay of columns where the arch comes up.
      { type: 'seagrass', x: 2, z: 3, rot: 0, scale: 1 },
      { type: 'coral', x: 2, z: 4, rot: 0, scale: 1, n: 3 },
      { type: 'statue', x: 2, z: 6, rot: 0, scale: 1 },
      { type: 'urns', x: 2, z: 8, rot: 0, scale: 0.9 },
      { type: 'coral', x: 2, z: 10, rot: 0, scale: 0.8, n: 1 },
      { type: 'coral', x: 8, z: 4, rot: 0, scale: 0.6, n: 9 },
      { type: 'columns', x: 8, z: 6, rot: 0, scale: 1, n: 2 },
      { type: 'tripod', x: 8, z: 10, rot: 0, scale: 1 },
      // The island: the precinct behind the Colonnade, three bays of it still standing, low things along its east edge.
      { type: 'tripod', x: 13, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 14, z: 2, rot: 0, scale: 0.9 },
      { type: 'mosaic', x: 15, z: 2, rot: 0, scale: 1, n: 1 },
      { type: 'statue', x: 16, z: 2, rot: 0, scale: 0.9 },
      { type: 'coral', x: 17, z: 2, rot: 0, scale: 1, n: 2 },
      { type: 'columns', x: 13, z: 3, rot: 0, scale: 1, n: 0 },
      { type: 'columns', x: 15, z: 3, rot: 0, scale: 1, n: 1 },
      { type: 'seagrass', x: 16, z: 3, rot: 0, scale: 0.8 },
      { type: 'columns', x: 17, z: 3, rot: 0, scale: 1, n: 3 },
      { type: 'urns', x: 17, z: 4, rot: 0, scale: 0.9 },
      { type: 'seagrass', x: 17, z: 5, rot: 0, scale: 0.9 },
      { type: 'drums', x: 17, z: 6, rot: 0.4, scale: 1 },
      { type: 'coral', x: 17, z: 7, rot: 0, scale: 0.9, n: 8 },
      { type: 'seagrass', x: 17, z: 8, rot: 0, scale: 0.9 },
      // The cut: what has slid down the citadel's wall on to the bank.
      { type: 'coral', x: 9, z: 5, rot: 0, scale: 0.7, n: 5 },
      { type: 'seagrass', x: 9, z: 6, rot: 0, scale: 0.9 },
      // The outer ring: the sea gate over the way in, anchored on its north pier (the road passes through one
      // tile south of that), and low things along the rim.
      { type: 'seagrass', x: 18, z: 2, rot: 0, scale: 1 },
      { type: 'coral', x: 19, z: 2, rot: 0, scale: 1, n: 6 },
      { type: 'vent', x: 19, z: 3, rot: 0, scale: 1 },
      { type: 'urns', x: 19, z: 4, rot: 0, scale: 0.9 },
      { type: 'coral', x: 20, z: 6, rot: 0, scale: 0.7, n: 10 },
      { type: 'gate', x: 21, z: 7, rot: 0, scale: 1 },
      { type: 'vent', x: 21, z: 10, rot: 0, scale: 1 },
      { type: 'seagrass', x: 21, z: 12, rot: 0, scale: 0.9 },
      { type: 'coral', x: 21, z: 13, rot: 0, scale: 0.8, n: 6 },
      // The front: the colossus's hand under the citadel's wall, a wreck's ribs on the rim, jars and weed.
      { type: 'hand', x: 6, z: 11, rot: 0, scale: 1 },
      { type: 'vent', x: 7, z: 12, rot: 0, scale: 1 },
      { type: 'coral', x: 8, z: 12, rot: 0, scale: 1, n: 5 },
      { type: 'coral', x: 10, z: 13, rot: 0, scale: 0.9, n: 4 },
      { type: 'drums', x: 11, z: 13, rot: 0, scale: 1 },
      { type: 'coral', x: 10, z: 14, rot: 0, scale: 0.8, n: 6 },
      { type: 'seagrass', x: 12, z: 14, rot: 0, scale: 0.8 },
      { type: 'wreck', x: 14.5, z: 14, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 10.5, z: 7, kind: 'fallenArch', note: 'The arch could give way for a wave and send the march round by the citadel stair instead.' },
  },
  miniBoss: {
    id: 'lanternjaw', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'falseLight', every: 11, telegraph: 1.2, params: { ahead: 3.5, duration: 5, hp: 0.14, keep: 4 } }],
  },
  boss: {
    id: 'drownedColossus', defence: 'armour', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: true,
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
    { id: 'atlantis.crab', spots: [{ x: 21.1, y: 0.02, z: 11.1 }, { x: 2.1, y: 2.02, z: 9.1 }, { x: 9, y: 0.02, z: 13.1 }] },
    // A starfish lying on a mosaic floor, exactly where the pattern wants a star.
    { id: 'atlantis.star', spots: [{ x: 15, y: 1.03, z: 2 }, { x: 10, y: 2.03, z: 2 }] },
    // A sea-horse tied up at a hitching ring like any other horse.
    { id: 'atlantis.seahorse', spots: [{ x: 19, y: 0.3, z: 5.1 }, { x: 3.1, y: 2.3, z: 10 }, { x: 7, y: 0.3, z: 11 }] },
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
