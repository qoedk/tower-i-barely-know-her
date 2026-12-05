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
  /** The line it keeps: in over the east wall by the gate, west down the middle of the well and the garden, out over the west wall. */
  z: 9,
  from: 25.4,
  to: -1.4,
  radius: 2.4,
  rangeMul: 0.6,
  dusted: 1.3,
  cling: 2,
};

// A palace court on a festival evening (decision 44, .claude/rules/worlds-and-maps.md), the one land-first world of the further
// shores, redrawn for decision 50 so that the stepwell is the heart of it. Three levels: the floor of the
// stepwell (0), the court (2) and the palace terrace (4), with a landing (1) on the well's east, south and west
// sides, which is how a stepwell goes down. The road:
//
//   in at the gate → down the well's flights, a step south at every turn → out by the west steps into the
//   garden → along the garden's cross walk, north round the tank and back south through the middle of the cross
//   → east along the front of the well → north over the long humped bridge, across the well and over its own
//   first pass → west along the well's rim → up the terrace stair → west along the terrace to Her.
//
// So the road meets itself twice. In the garden it walks through the middle of its own cross a second time, as a
// charbagh's walks do. In the well it goes by three times at three heights: along the floor, over the bridge and
// along the rim, and the ground between them is the best on the island. That is also where the colours drift
// (DRIFT): one line down the middle of the well and the garden. The terrace, the well's rim and the front of the
// court are never under the cloud.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '                        ', //  0
  '  ssssssssssssssssss    ', //  1  the palace's back range, the longest wall on the island
  '  ssssssssss..ssssss    ', //  2  the forecourt; two places behind the terrace road; the east wing
  '  ssssss..MPPP.sssss    ', //  3  Her at (10, 3); the terrace road
  '  ssHHHHHsssHPHHHHHs    ', //  4  the balconies: over the garden to the west, over the well to the east
  ' ssss....sss.P....s.sss ', //  5  the grand stair below Her (scenery); the terrace stair at (13, 5)
  ' sss~~.PPPP..PPPP....PPE', //  6  the gate at (23, 6); the rim road; the north walk of the garden
  ' sss~~.P~~P.....s.PPPPs ', //  7  the first flight; the tank inside the garden's loop
  ' sss~~.P~~P..PPPPPPs... ', //  8  the second flight, under the bridge at (16, 8), and the turn to the third
  ' sss~~.PPPPPPP.~~~~s..s ', //  9  the cross walk, out of the well by the west steps; the pool
  ' sss~~....P....~~~~s..s ', // 10
  ' sss~~....P.s..sssss.s  ', // 11  the well's south landing
  '  ss~~....PPPPPPP...s   ', // 12  the front road; the bridge springs from (16, 12)
  '   s~~s.....s...s..s    ', // 13
];

// Heights in half units, written out in full. The channel and the tank lie half a unit below the court and the
// pool is level with the well's floor. (16, 12) and (16, 6) are the heads of the humped bridge, half a step up,
// and (13, 5) is the terrace stair.
const elevation = [
  '                        ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  '  444444444444444444    ',
  ' 222222222222322222222  ',
  ' 22211222222222232222222',
  ' 2221122112210000001222 ',
  ' 2221122112210000001222 ',
  ' 2221122222210000001222 ',
  ' 2221122222210000001222 ',
  ' 222112222221111111122  ',
  '  2211222222222232222   ',
  '   21122222222222222    ',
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
      court: [
        [23, 6], [21, 6], [21, 7], [18, 7], [18, 8], [13, 8], [13, 9], [7, 9], [7, 6], [10, 6], [10, 12], [16, 12], [16, 6], [13, 6], [13, 3],
        [10, 3],
      ],
    },
    airRoutes: { court: [[23, 6], [19, 8.4], [15, 9.4], [11, 9.6], [7, 8.4], [5.2, 6], [7, 4.2], [10, 3]] },
    bridges: [
      // The humped bridge: one long marble arch from the front of the well to its rim, over the south landing, the
      // pool and the road's own second flight.
      { from: [16, 12], to: [16, 6], style: 'hump' },
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'walls', x: 10, z: 3, rot: 0, scale: 1 },
      { type: 'stepwell', x: 10, z: 3, rot: 0, scale: 1 },
      { type: 'gardens', x: 10, z: 3, rot: 0, scale: 1 },
      // The palace: the long back range, the east wing behind its pierced screens, a pavilion on each corner.
      { type: 'range', x: 10.5, z: 1, rot: 0, scale: 1, n: 18 },
      { type: 'wing', x: 17, z: 2.5, rot: 0, scale: 1, n: 5 },
      { type: 'chhatri', x: 2, z: 2.5, rot: 0, scale: 1 },
      { type: 'chhatri', x: 19, z: 4, rot: 0, scale: 0.9 },
      { type: 'chhatri', x: 2, z: 4, rot: 0, scale: 0.8 },
      // The forecourt on the west terrace: a pavilion and urns of marigolds.
      { type: 'kiosk', x: 7, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 7, z: 3, rot: 0, scale: 1 },
      { type: 'plinth', x: 10, z: 2, rot: 0, scale: 1 },
      { type: 'urns', x: 9, z: 4, rot: 0, scale: 1 },
      { type: 'urns', x: 11, z: 4, rot: 0, scale: 1 },
      // Below Her: the grand stair down to the head of the garden's cross (for show: the road comes round by the
      // bridge and the terrace).
      { type: 'grandStair', x: 10, z: 5, rot: 0, scale: 1 },
      // The gate, a festival awning beside it, and the elephants that wait either side of the way in.
      { type: 'gate', x: 22, z: 5, rot: 0, scale: 1 },
      { type: 'awning', x: 20.5, z: 5, rot: 0, scale: 1 },
      { type: 'elephant', x: 18, z: 5, rot: 0.5, scale: 1 },
      { type: 'elephant', x: 22, z: 9, rot: -0.3, scale: 0.9 },
      { type: 'banners', x: 20.85, z: 10.85, rot: 0, scale: 1 },
      { type: 'jars', x: 20, z: 12, rot: 0, scale: 1 },
      // The well: lantern posts on its landing.
      { type: 'lantern', x: 12, z: 11, rot: 0, scale: 1 },
      { type: 'lantern', x: 19, z: 11, rot: 0, scale: 1 },
      { type: 'lantern', x: 19, z: 9, rot: 0, scale: 1 },
      { type: 'fountain', x: 4, z: 5, rot: 0, scale: 1 },
      // The front of the court: planters and a low music stand, nothing taller than a soldier.
      { type: 'bandstand', x: 6, z: 13, rot: 0, scale: 1 },
      { type: 'planter', x: 11.85, z: 12.85, rot: 0, scale: 1 },
      { type: 'planter', x: 15.8, z: 12.85, rot: 0, scale: 1 },
      // The orchard along the west wall: mango trees, a fountain, a lantern post and jars, and peacocks where they please.
      { type: 'tree', x: 1.4, z: 5, rot: 0, scale: 0.9 },
      { type: 'tree', x: 2.8, z: 5.1, rot: 0, scale: 0.75 },
      { type: 'lantern', x: 1, z: 6.5, rot: 0, scale: 1 },
      { type: 'tree', x: 3, z: 7.3, rot: 0, scale: 0.9 },
      { type: 'tree', x: 1.5, z: 8, rot: 0, scale: 1 },
      { type: 'peacock', x: 3, z: 8.2, rot: 0.9, scale: 1 },
      { type: 'tree', x: 2.1, z: 8.9, rot: 0, scale: 0.8 },
      { type: 'peacock', x: 1, z: 9.5, rot: 0.8, scale: 1 },
      { type: 'tree', x: 1, z: 10.6, rot: 0, scale: 0.85 },
      { type: 'jars', x: 2, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 3, z: 11.4, rot: 0, scale: 0.9 },
      { type: 'tree', x: 2.5, z: 12, rot: 0, scale: 0.8 },
      { type: 'peacock', x: 17.3, z: 11, rot: 0.3, scale: 0.9 },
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
    { id: 'india.kite', spots: [{ x: 22, y: 2.72, z: 5.1 }, { x: 13.4, y: 3.58, z: 0.9 }, { x: 17.4, y: 3.58, z: 0.9 }] },
    // A peacock that has found a parasol and is not giving it back.
    { id: 'india.parasol', spots: [{ x: 22, y: 1.02, z: 10.3 }, { x: 19.2, y: 1.02, z: 13.2 }, { x: 3.2, y: 1.02, z: 13.3 }] },
    // A pair of curly-toed slippers left neatly at the edge, as if their owner had only just stepped out of them.
    { id: 'india.slippers', spots: [{ x: 16.3, y: 1.02, z: 13.3 }, { x: 12.3, y: 1.02, z: 13.3 }, { x: 21.3, y: 1.02, z: 11.3 }] },
  ],
  unlocks: [],
  stageEvent: 'theColours',
  // Venice's counts grown a little (§10.2): the well gathers three passes of the road at three heights and the
  // garden's cross two more, where one good tower meets every walker again and again. Fewer in the air early on (a
  // cloud blinds the towers under it and does nothing to a flyer above it), and Brutes in numbers from wave 7.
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
