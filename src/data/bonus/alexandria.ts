import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

/**
 * Numbers for the stage event, the Lamp. It keeps time with the wave being fought: counted from the wave's first
 * spawn, the keeper trims the wick for `warn` seconds (the warning), then the beam swings from one end of its arc to
 * the other and back, `sweep` seconds each way, slowest at the two ends, until the wave is cleared. Between waves the
 * lamp is dark, so the board can be read.
 */
export const LAMP = {
  /** The first wave is fought by daylight alone, so the board is learnt before the lamp joins in. */
  fromWave: 2,
  warn: 4,
  sweep: 20,
  /** The two ends of the arc, as bearings from Her in degrees: 0 looks along +x (at the city), 90 along +z (down the island). */
  from: -22,
  to: 98,
  /**
   * Where the lamp stands, in tiles from the middle of Her tile: the Pharos is too broad for one tile and is built
   * out over the bare rock behind it, so that the road ends at its door. The beam turns about this point.
   */
  at: { x: -0.55, z: -0.55 },
  /** Half the width of the beam on the ground, in tiles: the mirror throws a bar of light, not a fan. */
  half: 1.5,
  /** The beam first touches the ground this many tiles from the lamp: her own foot is in her shadow. */
  near: 1.6,
  /** Whoever the light falls on takes this many times the harm, for as long as it is on them. */
  shown: 1.3,
  /** Seconds the light clings after somebody steps out of it. */
  cling: 0.4,
};

// The Lighthouse of Alexandria (decision 56, IDEAS 93): the Pharos on its island, seen from out at sea, with the city
// behind it across the harbour.
//
// The board, as a pilot would draw it. The city lies along the back on the right: a grid of straight streets on the
// level (2), with its skyline one step up behind the back street (3) and its quay one step down in front (1). The
// island lies in front on the left and rises towards its own back corner in three steps (1 the shore, 2 the yard,
// 3 the terrace, 4 the rock), with Her on the highest ground of all (5). Between them is the harbour, and across it
// the causeway: a stone mole standing in the middle of the water, joined to the city and to the island by two low
// bridges that the harbour boats pass under.
//
//   in at the Gate of the Sun → west down the long street → round a block by the back street and across its own
//   road at the crossroads (the streets are a grid: of course it crosses) → west along the front street to the
//   quay → over the first bridge to the mole, down the mole, over the second bridge to the island → along the
//   island's east shore, west along its front, up its west side, east along the terrace, up to the rock and west
//   to Her door: once round the island, climbing all the way.
//
// Everything rises towards the back of its own piece of land, so every wall faces the camera and hides nothing:
// behind the island's rock there is only the western harbour.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '~~~~~~~~~~~~~~~sssssssss', //  0  the skyline: the long colonnade, the Library, a needle
  '~~~~~~~~~~~~~~~.PPPPP.ss', //  1  the back street; houses in the corner by the gate
  '~~~~~~~~~~~~~~~.P.sHP.ss', //  2  the fountain in the middle of the block the road walks round
  '~~~~~~~~~~~~~~~sPPPPPPPE', //  3  the long street: the Gate of the Sun (23, 3), the Gate of the Moon (15, 3), the crossroads (20, 3)
  '~~~~~~~~~~~~~~~..H..P.s.', //  4
  '~~~~~~~~~~~~~~~PPPPPP...', //  5  the front street
  'ssssH.s~~~sH.~~P.....H.s', //  6  the rock behind Her; the head of the mole; the quay lane
  'ssMPPP.s~~.PP~~P..s...ss', //  7  Her at (2, 7); the first bridge crosses (13, 7) and (14, 7)
  's.HH.P..s~.P.~~s..ss..ss', //  8  the city's quay
  's....P.P~~PP.~~~~~~~~~~~', //  9  the second bridge crosses (8, 9) and (9, 9)
  'sPPPPP.P.~s.s~~~~~~~~~~~', // 10  the terrace road
  'sP..s..P.~~~~~~~~ss~~~~~', // 11  the yard; the islet in the great harbour
  'sP..H..Ps~~~~~~~~sss~~~~', // 12
  'sPPPPPPP.~~~~~~~~~~~~~~~', // 13  the front shore
  's...s..ss~~~~~~~~~~~~~~~', // 14
];
// Heights in half units, written out in full.
const elevation = [
  '000000000000000333333333',
  '000000000000000222222222',
  '000000000000000222222222',
  '000000000000000222222222',
  '000000000000000222222222',
  '000000000000000222222222',
  '555544300011100222222222',
  '555444320011100122222222',
  '544444321011100111111111',
  '444443210011100000000000',
  '333333211011100000000000',
  '332222211000000001100000',
  '222222211000000001110000',
  '222111111000000000000000',
  '221111111000000000000000',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery ground or in the water, never on build ground or the road. `n` picks a variant or a
// length. Anything taller than a crate stands where only water or the rim is behind it.
const scenery: SceneryItem[] = [
  // One merged item each for the low, map-wide dressing.
  S('seawalls', 0, 6), S('paving', 0, 6), S('surf', 0, 6), S('skerries', 0, 6),
  // The skyline, one step up behind the back street: the long colonnade, the Library and one of the needles.
  S('colonnade', 17.5, 0, 1, 6), S('library', 21.5, 0), S('needle', 23, 0.05), S('palm', 15, 0, 1.1, 0),
  // The Gate of the Moon closes the west end of the long street; behind it is the harbour.
  S('moonGate', 15, 3),
  // Inside the grid, where a street runs behind: nothing taller than a seated lion.
  S('fountain', 18, 2), S('lion', 22, 4), S('palm', 22, 1, 1, 1), S('stall', 18, 7, 1, 0), S('stall', 22, 7, 1, 1), S('jars', 23, 6), S('awning', 23, 7),
  // The houses by the Gate of the Sun: limewash, tiled roofs, a vine over a yard.
  S('houses', 23, 1, 1, 0), S('houses', 22, 2, 1, 1), S('houses', 23, 2, 1, 2),
  // The quay: the treadwheel crane, sacks and jars waiting for a ship, a warehouse at the east end.
  S('bollards', 15, 8), S('sacks', 18, 8), S('crane', 19, 8), S('warehouse', 22.5, 8),
  // The mole: the sea god in bronze at its head, looking out over the western harbour, and rope and jars at its foot.
  S('seaGod', 10, 6), S('coil', 10, 10), S('jars', 12, 10, 0.9),
  // The island's rock, behind and beside Her: the keeper's house, the fuel stack for the lamp, two palms. The three
  // tiles of bare rock behind Her own are kept clear: she stands on them.
  S('keeper', 0.05, 7.1), S('fuel', 0, 8.05), S('palm', 0, 6, 1.2, 2), S('rocks', 3.1, 6, 0.9, 0), S('palm', 6, 6, 1, 1), S('hut', 7, 7), S('nets', 8, 8),
  // The island's west rim: nothing is behind it but the sea.
  S('palm', 0, 9, 1.1, 0), S('rocks', 0, 10, 1, 1), S('palm', 0, 11, 0.9, 2), S('rocks', 0, 12, 0.9, 2), S('palm', 0, 13, 1, 1), S('rocks', 0, 14, 1, 0),
  // The yard and the front shore: a cistern, a boat drawn up, nets, a jetty.
  S('cistern', 4, 11), S('beached', 8, 12, 1, 0, 0.5), S('nets', 4, 14), S('jars', 7, 14, 0.8), S('jetty', 8, 14),
  // The islet in the great harbour: a small pavilion among palms, and nobody home.
  S('pavilion', 18, 11.5), S('palm', 17, 12, 0.9, 2), S('palm', 19, 12, 0.8, 0),
  // Afloat. Round ships at anchor in both harbours, a galley at the quay, a skiff under the island.
  S('ship', 19.6, 9.6, 1, 0, 0), S('ship', 14, 11, 0.9, 1, 0.5), S('galley', 21.5, 12.6, 1, 0, 0.2), S('skiff', 10.4, 12.4, 1, 0, 0.9), S('ship', 22.4, 10.4, 0.85, 2, -0.3),
  S('ship', 11.2, 2.2, 1, 2, 0.3), S('ship', 6, 3.6, 0.9, 0, -0.4), S('galley', 3, 1.4, 1, 1, 0.1), S('skiff', 13, 4.4, 1, 1, 0.3), S('ship', 15.6, 12.6, 0.8, 1, 1.2),
];

/** Kanagawa's counts, with the pelicans a little thicker: the harbour gives them a short cut that the walkers do not have. */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 20, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 12, delay: 0 }, { unit: 'runner', count: 14, delay: 10 }, { unit: 'flyer', count: 5, delay: 18 },
      { unit: 'runner', count: 24, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 20, delay: 3 }, { unit: 'shieldbearer', count: 3, delay: 12 },
      { unit: 'soldier', count: 18, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 12, delay: 18 },
      { unit: 'runner', count: 24, delay: 28 },
    ],
  },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 5 }, { unit: 'runner', count: 16, delay: 16 }] },
  {
    groups: [
      { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 18, delay: 18 },
      { unit: 'soldier', count: 18, delay: 32 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 24, delay: 3 }, { unit: 'runner', count: 20, delay: 18 },
      { unit: 'flyer', count: 18, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 16, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
      { unit: 'soldier', count: 16, delay: 18 }, { unit: 'soldier', count: 18, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 16, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
      { unit: 'runner', count: 24, delay: 20 }, { unit: 'runner', count: 24, delay: 38 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, delay: 9 }, { unit: 'runner', count: 12, delay: 30 }] },
];

export const alexandria: BonusWorldDef = {
  id: 'alexandria',
  palette: {
    // Six hues: pale limestone, sea teal, terracotta, bronze, lamp gold and the green of a date palm.
    colors: { limestone: '#EADFC6', teal: '#3A98A0', terracotta: '#C46A43', bronze: '#9A7440', lampGold: '#F4C653', palm: '#6F9A62' },
    sky: ['#8DC4CF', '#CFE4DC', '#F7E9C8'],
    ground: '#E7DBC0', path: '#CFA77C', high: '#F5EEDB', cliff: '#C3AF8B', water: '#3A98A0', waterDeep: '#236F7E',
    accent: '#C46A43', enemy: '#3F5A78', enemyTrim: '#B58D4C',
  },
  map: {
    terrain,
    elevation,
    // 58 tiles of walking and fourteen turns: round a city block and over its own road, out along the causeway by
    // its two bridges, and once round the island, climbing.
    routes: {
      causeway: [
        [23, 3], [16, 3], [16, 1], [20, 1], [20, 5], [15, 5], [15, 7], [11, 7], [11, 9], [7, 9], [7, 13], [1, 13], [1, 10], [5, 10], [5, 7], [2, 7],
      ],
    },
    bridges: [
      // The causeway's two openings, where harbour boats pass from one harbour to the other.
      { from: [15, 7], to: [12, 7], style: 'arches' },
      { from: [10, 9], to: [7, 9], style: 'arches' },
    ],
    // Pelicans do not use the causeway: over the city, straight across the great harbour and up the island's yard.
    airRoutes: { causeway: [[23, 3], [19.5, 4.2], [15.4, 6.4], [11.4, 8.4], [7.6, 10.2], [5, 8.8], [2, 7]] },
    // Rocks in the harbour mouths, each in its ring of foam; nothing floats on them.
    reefs: [[12, 13], [14, 14], [22, 14], [9, 3], [2, 4], [13, 0]],
    scenery,
    shiftSite: { x: 13, z: 7, kind: 'drawSpan', note: 'The first bridge could be drawn up for a tall ship and send the road round by the mole.' },
  },
  miniBoss: {
    id: 'aeolipile', defence: 'armour', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    // A bronze steam engine on three legs. It lets off steam, and everything near it is hard to see for a while:
    // what is wrapped in steam takes less harm, and the Lamp cannot pick it out.
    abilities: [{ type: 'steamVent', every: 11, telegraph: 1.5, params: { radius: 2.4, duration: 5, wardMul: 0.6, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'proteus', defence: 'none', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // The Old Man of the Sea changes shape to slip whatever holds him: first a lion, quick and bare, then a boar,
      // slow and armoured. Every hold on him is shed as he changes.
      { type: 'shapeShift', atHp: [0.66, 0.33], telegraph: 1.5, params: { lionSpeed: 1.3, boarSpeed: 0.8, halt: 1 } },
      // He whistles up his flock: seals haul out of the harbour behind him.
      { type: 'sealHerd', every: 13, telegraph: 1, params: { role: 0, count: 3 } },
    ],
  },
  // Things of the harbour do not mind getting wet. A burning mirror is another matter.
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'B', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 54 },
  eggs: [
    // A scroll that should have gone back to the Library some time ago.
    { id: 'alexandria.scroll', spots: [{ x: 18.32, y: 1.05, z: 2.34 }, { x: 16.2, y: 1.55, z: 0.36 }, { x: 22.3, y: 1.05, z: 7.36 }] },
    // The harbour cat, asleep on the warmest stone there is.
    { id: 'alexandria.cat', spots: [{ x: 8.2, y: 0.55, z: 8.25 }, { x: 3.3, y: 2.55, z: 6.3 }, { x: 7.3, y: 0.55, z: 14.25 }] },
    // An empty jar, corked and adrift, going round the harbour on its own.
    { id: 'alexandria.jar', spots: [{ x: 9.3, y: -0.06, z: 14.25 }, { x: 14.36, y: -0.06, z: 13.7 }, { x: 21.66, y: -0.06, z: 13.72 }] },
  ],
  unlocks: [],
  stageEvent: 'theLamp',
  waves,
};
