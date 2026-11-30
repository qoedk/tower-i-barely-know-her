import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. On a festival evening colour is thrown at the gate and the cloud drifts west
 * across the court, along one line, at a walking pace. It keeps time with the wave being fought: counted from the
 * wave's first spawn there are `quiet` seconds of clear air, `warn` seconds while the cloud gathers at the gate,
 * and then it crosses from `from` to `to` and the count begins again. Between waves the air is clear.
 *
 * A cloud is two things at once. A tower inside it sees only `rangeMul` of its range; whoever walks through it is
 * dusted, and takes `dusted` times the damage while inside and for `cling` seconds after.
 */
export const DRIFT = {
  /** The first wave is fought in clear air, so the court is learnt before the colours join in. */
  fromWave: 2,
  quiet: 14,
  warn: 4,
  /** Tiles a second. */
  speed: 0.5,
  /** The line it keeps: in over the gate, west down the middle of the well and the garden, out over the west wall. */
  z: 9,
  from: 25.4,
  to: -1.4,
  radius: 2.4,
  rangeMul: 0.6,
  dusted: 1.3,
  cling: 2,
};

// A palace court on a festival evening (decision 44, docs/WORLDS.md), the one land-first world of the further
// shores. Three levels: the floor of the stepwell (0), the court (2) and the palace terrace (4), with a landing
// half-way (1) on every side of the well, which is how a stepwell goes down. The road:
//
//   in at the gate → down the east steps into the well → west along its floor, back east over the causeway
//   through the pool, west again and up the west steps → over the humped bridge across the garden channel →
//   north up the garden's west walk → up the terrace stair → east along the terrace to Her.
//
// So the well holds three passes of the road one above the other, and the ground between them is the best on the
// island. It is also where the colours drift (DRIFT): the same line down the middle of the well and the garden.
// The terrace, the north strip of the court and its front edge are never under the cloud.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '                        ', //  0
  '  ssssssssssssssssss    ', //  1  the palace's back range, the longest wall on the island
  '  s...s.ssssssssssss    ', //  2  the west terrace; the east wing behind its screens
  '  s.PPPPPPMsssssssss    ', //  3  the terrace road; Her at (10, 3)
  '  sHPHH..sssHHHHHHHs    ', //  4  the balcony over the well
  ' ss.P....sss...ss...ss  ', //  5  the terrace stair at (4, 5); the grand stair below Her (scenery)
  ' s..P..~~ss.ss.ss.ss..s ', //  6  the well's north landing
  ' s..P..~~ss.sPPPPPPPPPPE', //  7  the gate at (23, 7); the east steps at (19, 7)
  ' ss.P~~~~~~ssP.~~..s..s ', //  8  the cross channel; the pool
  ' s..P..~~...sPPPPPPs..s ', //  9  the causeway through the pool
  ' s..P..~~...s..~~.Ps..s ', // 10
  ' ss.PPP~~PPPPPPPPPPs.s  ', // 11  the humped bridge over (7..8, 11); the west steps at (12, 11)
  '  ss...~~...s.ss.ssss   ', // 12  the well's south landing
  '   s...~~...s..sssss    ', // 13
];

// Heights in half units, written out in full. The channels lie half a unit below the court and the pool is level
// with the well's floor. (6, 11) and (9, 11) are the heads of the humped bridge.
const elevation = [
  '                        ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  ' 222322222222222222222  ', //  (4, 5): the terrace stair
  ' 2222221122211111111222 ',
  ' 22222211222100000012222',
  ' 2222111111210000001222 ',
  ' 2222221122210000001222 ',
  ' 2222221122210000001222 ',
  ' 222223113221000000122  ',
  '  2222211222111111112   ',
  '   22221122222222222    ',
];

export const india: WorldDef = {
  id: 'india',
  palette: {
    // Six hues: marigold, peacock, rose sandstone, white marble, evening indigo and garden green.
    colors: { marigold: '#F2A22E', peacock: '#1E8C96', sandstone: '#D99A82', marble: '#F6EEDD', indigo: '#34356E', leaf: '#4F8F5E' },
    sky: ['#34356E', '#8E5F92', '#F0B27A'],
    // A rose court with a white marble road through it: the road is the palest thing on the ground.
    ground: '#E2AA92', path: '#F6EEDD', high: '#F3D6A2', cliff: '#C27F6A', water: '#2A97A0', waterDeep: '#1B6E7C',
    accent: '#F2A22E', enemy: '#3E3F7C', enemyTrim: '#F2A22E',
  },
  map: {
    terrain,
    elevation,
    routes: {
      court: [[23, 7], [13, 7], [13, 9], [18, 9], [18, 11], [4, 11], [4, 3], [10, 3]],
    },
    airRoutes: { court: [[23, 7], [19, 8.6], [15, 9.4], [11, 9.6], [7, 8.4], [5.2, 6], [7, 4.2], [10, 3]] },
    bridges: [
      // The humped bridge: one marble arch over the garden's long channel.
      { from: [9, 11], to: [6, 11], style: 'hump' },
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'walls', x: 10, z: 3, rot: 0, scale: 1 },
      { type: 'stepwell', x: 10, z: 3, rot: 0, scale: 1 },
      { type: 'gardens', x: 10, z: 3, rot: 0, scale: 1 },
      // The palace: the long back range, the east wing behind its pierced screens, a pavilion on each corner.
      { type: 'range', x: 10.5, z: 1, rot: 0, scale: 1, n: 18 },
      { type: 'wing', x: 15.5, z: 2.5, rot: 0, scale: 1 },
      { type: 'chhatri', x: 2, z: 2.5, rot: 0, scale: 1 },
      { type: 'chhatri', x: 19, z: 4, rot: 0, scale: 0.9 },
      { type: 'chhatri', x: 2, z: 4, rot: 0, scale: 0.8 },
      { type: 'kiosk', x: 6, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 8, z: 2, rot: 0, scale: 1 },
      { type: 'plinth', x: 10, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 9, z: 4, rot: 0, scale: 1 },
      { type: 'urns', x: 11, z: 4, rot: 0, scale: 1 },
      // Below Her: the grand stair down to the court (for show: the road goes round by the garden).
      { type: 'grandStair', x: 10, z: 5, rot: 0, scale: 1 },
      { type: 'awning', x: 15.5, z: 5, rot: 0, scale: 1 },
      // The gate, and the elephants that stand either side of the way in.
      { type: 'gate', x: 22, z: 6, rot: 0, scale: 1 },
      { type: 'elephant', x: 20.6, z: 5, rot: 0.5, scale: 1 },
      { type: 'elephant', x: 22, z: 9, rot: -0.3, scale: 0.9 },
      { type: 'banners', x: 20.85, z: 10.85, rot: 0, scale: 1 },
      { type: 'jars', x: 20, z: 12, rot: 0, scale: 1 },
      // The well: a lantern post on each corner of the landing, a fountain at the head of the cross channel.
      { type: 'lantern', x: 12, z: 6, rot: 0, scale: 1 },
      { type: 'lantern', x: 19, z: 6, rot: 0, scale: 1 },
      { type: 'lantern', x: 12, z: 12, rot: 0, scale: 1 },
      { type: 'lantern', x: 19, z: 12, rot: 0, scale: 1 },
      { type: 'fountain', x: 11, z: 8, rot: 0, scale: 1 },
      // The front of the court: planters and a low music stand, nothing taller than a soldier.
      { type: 'planter', x: 11.85, z: 12.85, rot: 0, scale: 1 },
      { type: 'bandstand', x: 15, z: 13, rot: 0, scale: 1 },
      { type: 'planter', x: 17.5, z: 13, rot: 0, scale: 1 },
      // The west wall: mango trees, lantern posts and jars along the rim, and peacocks where they please.
      { type: 'tree', x: 1.4, z: 5, rot: 0, scale: 0.9 },
      { type: 'lantern', x: 1, z: 6.5, rot: 0, scale: 1 },
      { type: 'tree', x: 1.5, z: 8, rot: 0, scale: 1 },
      { type: 'peacock', x: 1, z: 9.5, rot: 0.8, scale: 1 },
      { type: 'tree', x: 1, z: 10.6, rot: 0, scale: 0.85 },
      { type: 'jars', x: 2, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 2.5, z: 12, rot: 0, scale: 0.8 },
      { type: 'peacock', x: 9.6, z: 6.4, rot: -0.5, scale: 1 },
      { type: 'peacock', x: 22, z: 8, rot: 0.3, scale: 0.9 },
    ],
    shiftSite: { x: 15.5, z: 9, kind: 'monsoonWell', note: 'After the rains the well could fill to its landing and send the road round by the rim.' },
  },
  miniBoss: {
    id: 'jewelledPeacock', defence: 'ward', healthMul: 1, speedMul: 0.95, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'shakeOut', every: 11, telegraph: 1.5, params: { radius: 2.4, duration: 6, halt: 1 } }],
  },
  boss: {
    id: 'brassTusker', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'colourSpray', every: 14, telegraph: 1.5, params: { range: 5, radius: 1.9, duration: 5, halt: 1 } },
      // At 60% and 30% he lowers his head and goes: five tiles past every slow. A freeze or a stun while he rears stops it.
      { type: 'stampede', atHp: [0.6, 0.3], telegraph: 1.5, params: { tiles: 5, speedMul: 3, halt: 1, cancelable: 1 } },
      { type: 'escort', every: 9, telegraph: 0, params: { role: 2, count: 2 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'tide',
  music: { key: 'C', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 58 },
  eggs: [
    // A paper kite caught on something tall: the gate, or one of two domes on the palace roof.
    { id: 'india.kite', spots: [{ x: 22, y: 2.72, z: 6.1 }, { x: 13.4, y: 3.58, z: 0.9 }, { x: 17.4, y: 3.58, z: 0.9 }] },
    // A peacock that has found a parasol and is not giving it back.
    { id: 'india.parasol', spots: [{ x: 22, y: 1.02, z: 10.3 }, { x: 19.2, y: 1.02, z: 13.2 }, { x: 3.2, y: 1.02, z: 13.3 }] },
    // A pair of curly-toed slippers left neatly at the edge, as if their owner had only just stepped out of them.
    { id: 'india.slippers', spots: [{ x: 16.3, y: 1.02, z: 13.3 }, { x: 12.3, y: 1.02, z: 13.3 }, { x: 21.3, y: 1.02, z: 11.3 }] },
  ],
  unlocks: [],
  stageEvent: 'theColours',
  // Venice's counts grown a little (§10.2): the road is shorter here, but three of its legs lie side by side in
  // the well, where one good tower meets every walker three times. Fewer in the air early on (a cloud blinds the
  // towers under it and does nothing to a flyer above it), and Brutes in numbers from wave 7.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 16, delay: 9 }, { unit: 'flyer', count: 7, delay: 16 },
        { unit: 'runner', count: 28, delay: 22 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 24, delay: 0 }, { unit: 'flyer', count: 14, delay: 6 }, { unit: 'shieldbearer', count: 5, delay: 11 },
        { unit: 'soldier', count: 22, delay: 16 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 22, delay: 5 }, { unit: 'runner', count: 14, delay: 16 },
        { unit: 'runner', count: 28, delay: 25 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 20, delay: 15 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 22, delay: 16 },
        { unit: 'soldier', count: 22, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 16 },
        { unit: 'flyer', count: 22, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
        { unit: 'soldier', count: 20, delay: 17 }, { unit: 'soldier', count: 20, delay: 30 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 8, delay: 0 }, { unit: 'shieldbearer', count: 14, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 24, delay: 19 }, { unit: 'flyer', count: 16, delay: 27 }, { unit: 'runner', count: 24, delay: 34 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 14, delay: 9 }, { unit: 'runner', count: 14, delay: 28 }] },
  ],
};
