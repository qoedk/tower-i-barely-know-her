import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The Seine keeps time with the wave being fought: counted from the wave's first
 * spawn the river keeps its bed for `low` seconds, rises over `rise` (the warning), stands over the lower quays
 * for `high` and goes down again, and so on until the wave is cleared. Between waves it is always down, so the
 * quays can be read and built on.
 */
export const FLOOD = {
  /** The first wave is fought with the river in its bed, so the city is learnt before the Seine joins in. */
  fromWave: 2,
  low: 21,
  rise: 4,
  high: 10,
  /** Share of their speed that walkers lose while they wade along a flooded quay. */
  wade: 0.2,
  /** How much further a tower afloat sees while the river carries it high. */
  lift: 1.15,
};

/**
 * The two banks, as the Opera Ghost's curtain knows them: a tower whose row is `left` or less stands on the Left
 * Bank (the lower quay at its foot included), one whose row is `right` or more on the Right Bank. Whatever is
 * between them is the river: the island and everything afloat.
 */
export const BANKS = { left: 5, right: 10 };

/** Where the barge goes up and down the bend of the river (the art's `animate` reads this): [x0, z0, x1, z1]. Its tiles are in `reefs`. */
export const BARGE_LANE: [number, number, number, number] = [22, 7, 22, 13];

// Paris seen from the north, as from the hill (.claude/rules/worlds-and-maps.md, "Real cities"). The Seine runs across the middle of
// the board. Behind it is the Left Bank, a tall quay wall with the street on top and the lower quay at its foot,
// and at its western end, to the right, the iron tower. In front is the Right Bank, kept low so that the river
// is never hidden: the old quarter, the palace round its courtyard with the glass pyramid, and the garden with
// its round pond. The island lies in the river on the left, to the east, with two of the bridges across it.
//
// The road goes back and forth over the river in lines (the owner's sketch 1):
//
//   the barge at the lower quay → east along the quay, under three bridges → up the quay stair → the street,
//   and south over the first bridge → round on the Right Bank → north over the bridge that crosses the island's
//   tip → round the corner house → south over the iron footbridge → through the palace gate and its courtyard →
//   round the garden → north over the bridge with the lamps → along the Left Bank and under the tower.
//
// So it crosses the Seine four times and walks under three of its own bridges on the way in. Three levels: the
// water's edge (0: the lower quays, which the river covers), the Right Bank (1) and the Left Bank (4). The
// bridges come down from the one to the other.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'ssssssssssssssssssssssss', //  0  the boulevard's house fronts, and the trees behind the tower
  '..s..s..s.ssss..s.ssss.s', //  1  the old station at (10..13, 1)
  '.....s.......s..s..sss.s', //  2
  'PPPPP.PPP...s..PPPPPMs.s', //  3  the street along the top of the quay wall; Her at (20, 3), the road under her arch
  'PHsHPHPHPHsHsHsPHHssssHs', //  4  the parapet: the heads of the four bridges, perches, and the bookstalls
  'PPPPPPPPPPEs......~~~~~~', //  5  the lower quay: the stair (0..2), the barge's landing at (10, 5)
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  6  the Seine
  'ss..s~~~~~~~~~~~~~~~~~~~', //  7  the island: old roofs, and its tip under the old bridge
  's..ss~~~~~~~~~~~~~~~~~~~', //  8
  '~~~~~~~~~~~~~~~~~~~~~~~~', //  9
  's...P.P.Psssss.P.s~~~~~~', // 10  the Right Bank's lower quay, and the feet of the bridges
  '....PPP.Pssss..P.s~~~~~~', // 11  the palace's river wing (9..12, 11)
  '.s......Ps.s.PPP.s~~~~~~', // 12  the courtyard: the pyramid at (11, 12)
  's.s..s..PPPPPP.s~s~~~~~~', // 13  the palace gate at (9, 13); the garden's pond at (16, 13)
  '.s..s...sssss...ss~~~~~~', // 14  the palace's south wing
];

// Heights in half units, written out in full. 0 is the water's edge, 1 the Right Bank and the island, 4 the Left Bank.
const elevation = [
  '444444444444444444444444',
  '444444444444444444444444',
  '444444444444444444444444',
  '444444444444444444444444',
  '444444444444444444444444',
  '321000000000000000000000', // the quay stair climbs east: (2, 5), (1, 5), (0, 5)
  '000000000000000000000000',
  '111110000000000000000000',
  '111110000000000000000000',
  '000000000000000000000000',
  '000010101111110101000000', // the feet of the bridges stand a step above the lower quay
  '111111111111111111000000',
  '111111111111111111000000',
  '111111111111111111000000',
  '111111111111111111000000',
];

/** The river reaches every tile at the water's edge: the lower quays of both banks. */
const tide = elevation.map((row, z) => [...row].map((ch, x) => (ch === '0' && terrain[z]![x] !== '~' ? 't' : ' ')).join(''));

const col = (x: number, from: number, to: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let z = from; z <= to; z++) out.push([x, z]);
  return out;
};

export const paris: WorldDef = {
  id: 'paris',
  palette: {
    colors: { limestone: '#E9DFC9', zinc: '#8794A0', iron: '#6E5139', plane: '#7FA06A', seine: '#6E9C92', awning: '#B5483F' },
    sky: ['#BFD3DC', '#EADFD0', '#F5E8D6'],
    ground: '#E3DDD0', path: '#CBAA7E', high: '#F4EFE4', cliff: '#CDBFA6', water: '#6E9C92', waterDeep: '#4E7C78',
    accent: '#D9A441', enemy: '#4A4660', enemyTrim: '#D9A441',
  },
  map: {
    terrain,
    elevation,
    tide,
    routes: {
      quays: [[10, 5], [0, 5], [0, 3], [4, 3], [4, 11], [6, 11], [6, 3], [8, 3], [8, 13], [13, 13], [13, 12], [15, 12], [15, 3], [20, 3]],
    },
    airRoutes: { quays: [[10, 5], [6.5, 4.6], [5, 7.5], [7, 11], [10.5, 12.8], [14, 12], [15.2, 8], [16, 4], [20, 3]] },
    bridges: [
      // The old bridge: stone arches, the island under its middle.
      { from: [4, 4], to: [4, 10], style: 'stone' },
      // The bridge at the island's tip, with a round bay over every pier.
      { from: [6, 10], to: [6, 4], style: 'bays' },
      // The footbridge: iron arches and a plank deck, straight to the palace.
      { from: [8, 4], to: [8, 10], style: 'iron' },
      // The bridge with the lamps.
      { from: [15, 10], to: [15, 4], style: 'lamps' },
    ],
    // Water nothing floats on: the barge's berth at the landing, the lane of the barge that goes up and down the
    // bend, and the water behind the island's roofs and under the back wall of the bend, where a hull would be hidden.
    reefs: [[10, 6], [11, 6], [12, 6], ...col(22, 6, 14), [0, 6], [1, 6]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 20, z: 3, rot: 0, scale: 1 },
      { type: 'boulevard', x: 20, z: 3, rot: 0, scale: 1 },
      { type: 'palace', x: 20, z: 3, rot: 0, scale: 1 },
      // The Left Bank: the café on the corner, the old station, the column and the way down to the trains, and
      // trees and lamps along the street. Everything here has the boulevard behind it and is lower than it.
      { type: 'cafe', x: 2, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 5, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 8, z: 1, rot: 0, scale: 1.05 },
      { type: 'station', x: 11.5, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 16, z: 1, rot: 0, scale: 1 },
      { type: 'lamp', x: 5, z: 2, rot: 0, scale: 1 },
      { type: 'column', x: 13, z: 2, rot: 0, scale: 1 },
      { type: 'tree', x: 16, z: 2, rot: 0, scale: 0.95 },
      { type: 'underground', x: 12, z: 3, rot: 0, scale: 1 },
      { type: 'lamp', x: 23, z: 3, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 2, rot: 0, scale: 0.9 },
      // The parapet: the bookstalls' green boxes, between the perches and the bridge heads.
      { type: 'bookstall', x: 2, z: 4, rot: 0, scale: 1 },
      { type: 'bookstall', x: 10, z: 4, rot: 0, scale: 1 },
      { type: 'bookstall', x: 12, z: 4, rot: 0, scale: 1 },
      { type: 'bookstall', x: 14, z: 4, rot: 0, scale: 1 },
      { type: 'bookstall', x: 18, z: 4, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 4, rot: 0, scale: 0.9 },
      // The landing on the lower quay, and the barge tied up at it.
      { type: 'landing', x: 11, z: 5, rot: 0, scale: 1 },
      { type: 'barge', x: 11.5, z: 6, rot: 0, scale: 1 },
      // The island: the old roofs, and the willow at its tip.
      { type: 'roofs', x: 0, z: 7, rot: 0, scale: 1 },
      { type: 'willow', x: 3, z: 8, rot: 0, scale: 1 },
      // The Right Bank, all of it low. The quay behind the palace's river wing is a row of plane trees.
      { type: 'lamp', x: 0, z: 10, rot: 0, scale: 0.9 },
      { type: 'trees', x: 9, z: 10, rot: 0, scale: 0.92, n: 5 },
      { type: 'lamp', x: 17, z: 10, rot: 0, scale: 0.9 },
      // The old quarter in the east: a fountain, a merry-go-round, a café terrace, a kiosk and two small houses.
      { type: 'fountain', x: 1, z: 12, rot: 0, scale: 1 },
      { type: 'house', x: 0, z: 13, rot: 0, scale: 1, n: 1 },
      { type: 'carousel', x: 2, z: 13, rot: 0, scale: 1 },
      { type: 'terrace', x: 5, z: 13, rot: 0, scale: 1 },
      { type: 'house', x: 1, z: 14, rot: 0, scale: 0.9, n: 2 },
      { type: 'kiosk', x: 4, z: 14, rot: 0, scale: 1 },
      // The garden west of the palace: clipped trees round the pond, an urn at the corner, planes along the river's bend.
      // (The pond's stone rim is drawn from the trees beside it, so that no prop claims the water: `n` 1.)
      { type: 'garden', x: 15, z: 13, rot: 0, scale: 1, n: 1 },
      { type: 'garden', x: 16, z: 14, rot: 0, scale: 1 },
      { type: 'urn', x: 17, z: 14, rot: 0, scale: 1 },
      { type: 'tree', x: 17, z: 11, rot: 0, scale: 0.8 },
      { type: 'tree', x: 17, z: 12, rot: 0, scale: 0.85 },
      { type: 'tree', x: 17, z: 13, rot: 0, scale: 0.8 },
      // Afloat in the bend: a houseboat that never goes anywhere.
      { type: 'houseboat', x: 23, z: 6, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 8, z: 7, kind: 'footbridge', note: 'The footbridge could be closed for repairs and send the march round by the bridge with the lamps.' },
  },
  miniBoss: {
    id: 'runawayBalloon', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'liftOff', every: 13, telegraph: 1.6, params: { tiles: 9, flight: 3, keep: 5, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'operaGhost', defence: 'ward', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'curtain', every: 15, telegraph: 2, params: { radius: 6, stun: 3.5, halt: 1 } },
      { type: 'escort', every: 7, telegraph: 0, params: { role: 1, count: 2 } },
      // At half health the mask comes off: the Ward goes with it and he comes on faster.
      { type: 'enrage', atHp: [0.5], telegraph: 1, params: { shedArmour: 1, speedMul: 1.25 } },
    ],
  },
  shrugsOff: 'storm',
  fears: 'frost',
  music: { key: 'A', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 56 },
  eggs: [
    // A baguette left on a bookstall. The parapet is two units above the river, and the road or the river is in
    // front of every one of them, so nothing can be built between it and the camera.
    { id: 'paris.baguette', spots: [{ x: 1.76, y: 2.34, z: 4.3 }, { x: 11.76, y: 2.34, z: 4.3 }, { x: 17.76, y: 2.34, z: 4.3 }] },
    // One padlock: on either lamp at the head of the footbridge, or on a standard of the bridge with the lamps.
    // All three are above the reach of anything afloat beside them.
    { id: 'paris.padlock', spots: [{ x: 8.46, y: 1.93, z: 5.5 }, { x: 7.54, y: 1.93, z: 5.5 }, { x: 14.48, y: 2.25, z: 4.49 }] },
    // An angler's rod with a boot on the line: over the parapet by the tower, or at the garden's corner on the bend.
    { id: 'paris.boot', spots: [{ x: 21.35, y: 2, z: 4.35 }, { x: 17.35, y: 0.5, z: 14.3 }, { x: 23.3, y: 2, z: 4.3 }] },
  ],
  unlocks: [],
  stageEvent: 'theFlood',
  // Atlantis's counts, with a little more in the air: the birds go straight down the river, and of everything
  // afloat only the Ballista barge can reach them.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 16, delay: 10 }, { unit: 'flyer', count: 5, delay: 18 },
        { unit: 'runner', count: 26, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 22, delay: 0 }, { unit: 'flyer', count: 10, delay: 6 }, { unit: 'shieldbearer', count: 5, delay: 12 },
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
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 22, delay: 16 },
        { unit: 'soldier', count: 20, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 16 },
        { unit: 'flyer', count: 22, delay: 30 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 18, delay: 17 }, { unit: 'soldier', count: 22, delay: 30 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 18 }, { unit: 'flyer', count: 12, delay: 27 }, { unit: 'runner', count: 28, delay: 34 },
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
