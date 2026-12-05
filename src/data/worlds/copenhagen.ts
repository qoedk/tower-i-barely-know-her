import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The cycle lane runs down the east bank of the Lakes and crosses the road twice, on
 * the causeway north of the middle lake and on the one south of it. Rush hour keeps time with the wave being
 * fought: counted from the wave's first spawn the lane is quiet for `calm` seconds, the bells are heard for `warn`,
 * and the bicycles then come through for `ride`, and so on until the wave is cleared. Nobody on foot crosses a
 * cycle lane in rush hour: whoever reaches a crossing waits at the give-way line, and when the lane clears they
 * all set off at once, `hurry` faster for `dash` seconds to make up the time.
 */
export const RUSH = {
  /** The first wave is fought with the lane quiet, so the city is learnt before the traffic joins in. */
  fromWave: 2,
  calm: 17,
  warn: 4,
  ride: 8,
  /** Share of their speed that those who waited gain when the lane clears. */
  hurry: 0.4,
  /** Seconds the hurry lasts. */
  dash: 4,
  /** Where the lane crosses the road, in tiles along it from the quay: (5, 3) and (5, 8). */
  crossings: [24, 35],
  /** How far short of the lane's middle a walker stops: the give-way line at the edge of the tile. */
  line: 0.5,
  /** The lane itself: column 5, from the back of the board to the south end of the Lakes. */
  lane: { x: 5, from: 0, to: 11 },
};

/** The witch's apron (the boss's `apron` ability): where it lies, in tiles along the road. (10, 7), at the Round Tower's door. */
export const APRON_AT = 41;

// Copenhagen (.claude/rules/worlds-and-maps.md, "Real cities"; decisions 25 and 50). The board is the city with north at the top of
// the page, as on any map of it: the three Lakes in a row down the west edge, the harbour down the east, Nyhavn
// running in from the harbour, the Round Tower in the middle of the old town and Amalienborg in the north-east,
// with the Marble Church behind it and Rosenborg in the King's Garden along the northern edge.
//
//   the quay at the mouth of Nyhavn → along the canal in front of the gabled houses → round Kongens Nytorv →
//   up the ramp on the old town's east wall (under the high bridge) → west along the north side of the Round
//   Tower's quarter → out over the causeway between two of the Lakes → down the far bank → back over the next
//   causeway → east past the Round Tower's door → south to the bridge head → the high bridge, over the foot of
//   the ramp → down its far stair, up the palace stair, through the Colonnade → round the rider to Her.
//
// So the road winds a squared spiral round the Round Tower and leaves it by a bridge over its own way in, and it
// goes round three sides of the middle lake. Two levels and the stairs between them: the quays, Nyhavn and the
// harbour (0), and the old town with its Lakes and the palace terrace (3). The ground only ever falls towards the
// camera, so nothing stands in front of the road but the bridge and its stair head.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '  s~~sssssssssssssssss~~', //  0  the north lake; the King's Garden, Rosenborg at (9..10, 0); the Marble Church at (13..14, 0..1)
  '  .~~s..ssssssssMs..ss~~', //  1  Her at (16, 1), on the north-west side of the octagon
  '  .~~s.....sssssP....s~~', //  2
  ' sPPPPPPP...s...P.s..s~~', //  3  the causeway between the north and middle lakes; the rider at (18, 3)
  ' sP~~ss.PPPPPPH.PPP..s~~', //  4  the middle lake, (3..4, 4..7); the north side of the Round Tower's quarter
  ' sP~~s...sss.P.HssPsH.~~', //  5  the Colonnade over the road at (18, 5)
  ' sP~~s....sssP...sP...~~', //  6  the Round Tower at (10, 6), its church beside it; the ramp on column 13
  ' sP~~sPPPPPPHP...sP...~~', //  7  the road past the Round Tower's door
  ' sPPPPP....PHPsss.P...~~', //  8  the causeway between the middle and south lakes
  '  s~~ss...HPsPsPPPP...~~', //  9  the high bridge from (11, 9) to (15, 9), and its stair down to (18, 9)
  '  s~~s~~~~s..P.sssss..~~', // 10  the south lake; the inner harbour under the old town's wall
  '  s~~s~~~~ss.PPPsssss.~~', // 11  Nyhavn's houses, (16..20, 11); Kongens Nytorv
  '  ssss~~~~ss..sPPPPPEs~~', // 12  the quay: the landing at (20, 12)
  '      ~~~~ss..s~~~~~~~~~', // 13  the canal, two tiles wide,
  '            s.s~~~~~~~~~', // 14  with the wooden ships moored along its south side
  '            s....s...s~~', // 15  the south quay
];

// Heights in half units, written out in full. 3 is the old town, the Lakes and the palace terrace; 0 the harbour.
// The ramp climbs column 13 from (13, 9) to (13, 6); the bridge's stair falls east from (15, 9); the palace stair
// climbs north from (18, 9).
const elevation = [
  '  3333333333333333333300',
  '  3333333333333333333300',
  '  3333333333333333333300',
  ' 33333333333333333333300',
  ' 33333333333333333333300',
  ' 33333333333333333333300',
  ' 33333333333330000300000', // (18, 6): the head of the palace stair
  ' 33333333333320000200000', // (13, 7) and (18, 7): the ramp and the stair, a unit up
  ' 33333333333310000100000',
  '  3333333333000321000000', // (12, 9) and (13, 9) lie under the bridge; its stair falls east from (15, 9)
  '  3333000000000000000000',
  '  3333000000000000000000',
  '  3333000000000000000000',
  '      000000000000000000',
  '            000000000000',
  '            000000000000',
];

export const copenhagen: WorldDef = {
  id: 'copenhagen',
  palette: {
    colors: { sandstone: '#ECE4D2', verdigris: '#5E9E8C', brick: '#B4553B', ochre: '#E2AB4E', harbour: '#3F7096', tar: '#2B323B' },
    sky: ['#A5C4D8', '#D9E4E2', '#F2E9DB'],
    ground: '#E3DED0', path: '#D6B284', high: '#F5F1E6', cliff: '#B3A898', water: '#4F89A8', waterDeep: '#356B8B',
    accent: '#5E9E8C', enemy: '#5C4A70', enemyTrim: '#E2AB4E',
  },
  map: {
    terrain,
    elevation,
    routes: {
      nyhavn: [
        [20, 12], [15, 12], [15, 11], [13, 11], [13, 4], [8, 4], [8, 3], [2, 3], [2, 8], [6, 8], [6, 7], [11, 7], [11, 9], [18, 9], [18, 4], [16, 4],
        [16, 1],
      ],
    },
    // The swans cut every corner: over the canal, the old town and the Marble Church.
    airRoutes: { nyhavn: [[20, 12], [16.5, 10.5], [12.5, 8], [10.5, 5], [13, 2.4], [16, 1]] },
    bridges: [
      // The high bridge: from the old town's wall, over the foot of the ramp, to a stair head in the low town.
      { from: [11, 9], to: [15, 9], style: 'high' },
    ],
    // Water nothing floats on: each lake has a corner the swans keep, and a bicycle went into the inner harbour.
    reefs: [[4, 2], [4, 7], [3, 11], [9, 13]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'paving', x: 16, z: 1, rot: 0, scale: 1 },
      { type: 'lane', x: 16, z: 1, rot: 0, scale: 1 },
      { type: 'quays', x: 16, z: 1, rot: 0, scale: 1 },
      { type: 'swans', x: 16, z: 1, rot: 0, scale: 1 },
      // The octagon: two of the other three palaces (low, so the square is seen), the rider, the Colonnade, a sentry box.
      { type: 'wing', x: 20, z: 1, rot: 0, scale: 1, n: 0 },
      { type: 'wing', x: 16, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'rider', x: 18, z: 3, rot: 0, scale: 1 },
      { type: 'colonnade', x: 17, z: 5, rot: 0, scale: 1 },
      { type: 'pier', x: 19, z: 5, rot: 0, scale: 1 },
      { type: 'sentry', x: 17, z: 1, rot: 0, scale: 1 },
      // The terrace's east edge, over the harbour: the garden by the water.
      { type: 'tree', x: 21, z: 0, rot: 0, scale: 0.9 },
      { type: 'hedge', x: 21, z: 1, rot: 0, scale: 1 },
      { type: 'fountain', x: 21, z: 2, rot: 0, scale: 1 },
      { type: 'hedge', x: 21, z: 3, rot: 0, scale: 1 },
      { type: 'tree', x: 21, z: 4, rot: 0, scale: 0.9 },
      { type: 'tree', x: 20, z: 0, rot: 0, scale: 0.8 },
      { type: 'tree', x: 19, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 18, z: 0, rot: 0, scale: 0.85 },
      // The northern edge: the Marble Church behind the palace, Rosenborg in the King's Garden, limes in rows.
      { type: 'dome', x: 13.5, z: 0.6, rot: 0, scale: 1 },
      { type: 'tree', x: 15, z: 0, rot: 0, scale: 0.9 },
      { type: 'bikes', x: 15, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 12, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 11, z: 0, rot: 0, scale: 0.9 },
      { type: 'castle', x: 9.5, z: 0.5, rot: 0, scale: 1 },
      { type: 'tree', x: 8, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 7, z: 0, rot: 0, scale: 0.85 },
      { type: 'glasshouse', x: 6, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 8, z: 1, rot: 0, scale: 0.9 },
      { type: 'hedge', x: 11, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 12, z: 1, rot: 0, scale: 0.8 },
      { type: 'tree', x: 11, z: 2, rot: 0, scale: 1 },
      { type: 'bikes', x: 12, z: 2, rot: 0, scale: 1 },
      { type: 'tree', x: 13, z: 2, rot: 0, scale: 0.9 },
      { type: 'lamp', x: 14, z: 2, rot: 0, scale: 1 },
      { type: 'tree', x: 12, z: 3, rot: 0, scale: 0.9 },
      // The far bank of the Lakes: tall pale blocks with copper turrets, and trees at either end.
      { type: 'tree', x: 2, z: 0, rot: 0, scale: 1 },
      { type: 'block', x: 1, z: 3, rot: 0, scale: 1, n: 0 },
      { type: 'block', x: 1, z: 4, rot: 0, scale: 1, n: 1 },
      { type: 'block', x: 1, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 1, z: 6, rot: 0, scale: 1, n: 3 },
      { type: 'block', x: 1, z: 7, rot: 0, scale: 1, n: 4 },
      { type: 'block', x: 1, z: 8, rot: 0, scale: 1, n: 5 },
      { type: 'tree', x: 2, z: 9, rot: 0, scale: 0.9 },
      { type: 'bench', x: 2, z: 10, rot: 0, scale: 1 },
      { type: 'tree', x: 2, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 2, z: 12, rot: 0, scale: 0.85 },
      { type: 'bikes', x: 3, z: 12, rot: 0, scale: 1 },
      { type: 'kiosk', x: 4, z: 12, rot: 0, scale: 1 },
      { type: 'tree', x: 5, z: 12, rot: 0, scale: 0.9 },
      // The Round Tower's quarter: the tower, the church it belongs to, and the students' bicycles.
      { type: 'roundTower', x: 10, z: 6, rot: 0, scale: 1 },
      { type: 'nave', x: 11.5, z: 6, rot: 0, scale: 1 },
      { type: 'bikes', x: 9, z: 5, rot: 0, scale: 1 },
      { type: 'tree', x: 10, z: 5, rot: 0, scale: 0.8 },
      { type: 'lamp', x: 11, z: 5, rot: 0, scale: 1 },
      { type: 'tree', x: 6, z: 4, rot: 0, scale: 0.9 },
      { type: 'tree', x: 6, z: 9, rot: 0, scale: 0.9 },
      // The low town between the palace terrace and Nyhavn: gardens in the lee of the stairs, the houses' back yards.
      { type: 'hedge', x: 14, z: 8, rot: 0, scale: 1 },
      { type: 'tree', x: 15, z: 8, rot: 0, scale: 0.7 },
      { type: 'mattresses', x: 16, z: 8, rot: 0, scale: 1 },
      { type: 'hedge', x: 17, z: 6, rot: 0, scale: 1 },
      { type: 'lamp', x: 17, z: 7, rot: 0, scale: 1 },
      { type: 'bikes', x: 15, z: 10, rot: 0, scale: 1 },
      { type: 'yard', x: 16, z: 10, rot: 0, scale: 1 },
      { type: 'bikes', x: 17, z: 10, rot: 0, scale: 1 },
      { type: 'yard', x: 18, z: 10, rot: 0, scale: 1 },
      { type: 'bikes', x: 19, z: 10, rot: 0, scale: 1 },
      // Nyhavn: five gabled houses on the sunny side, wooden boats in the canal, the landing at its mouth.
      { type: 'gable', x: 16, z: 10.95, rot: 0, scale: 1, n: 0 },
      { type: 'gable', x: 17, z: 10.95, rot: 0, scale: 1, n: 1 },
      { type: 'gable', x: 18, z: 10.95, rot: 0, scale: 1, n: 2 },
      { type: 'gable', x: 19, z: 10.95, rot: 0, scale: 1, n: 3 },
      { type: 'gable', x: 20, z: 10.95, rot: 0, scale: 1, n: 4 },
      { type: 'boat', x: 16, z: 14, rot: 0, scale: 1, n: 0 },
      { type: 'boat', x: 20, z: 14, rot: 0, scale: 1, n: 1 },
      { type: 'gangway', x: 21, z: 12, rot: 0, scale: 1 },
      { type: 'ship', x: 22.2, z: 12, rot: 0, scale: 1 },
      // Kongens Nytorv at the canal's head: the ring of trees round its own rider, and the great anchor.
      { type: 'krinsen', x: 14, z: 12, rot: 0, scale: 1 },
      { type: 'anchor', x: 14, z: 13, rot: 0, scale: 1 },
      // The south quay: low things only, it is in front of everything.
      { type: 'tree', x: 12, z: 14, rot: 0, scale: 0.8 },
      { type: 'lamp', x: 14, z: 14, rot: 0, scale: 1 },
      { type: 'bikes', x: 12, z: 15, rot: 0, scale: 1 },
      { type: 'wagon', x: 17, z: 15, rot: 0, scale: 1 },
      { type: 'bollards', x: 21, z: 15, rot: 0, scale: 1 },
      // The inner harbour under the old town: the old exchange with its twisted spire, bicycles, a crane's worth of cargo.
      { type: 'exchange', x: 10, z: 11.5, rot: 0, scale: 1 },
      { type: 'bikes', x: 11, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 11, z: 12, rot: 0, scale: 0.8 },
      { type: 'crates', x: 11, z: 13, rot: 0.5, scale: 1 },
    ],
    shiftSite: { x: 13, z: 9, kind: 'drawBridge', note: 'The high bridge could open for a tall ship and send the march round by the harbour.' },
  },
  miniBoss: {
    id: 'nightWatchman', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    // He calls the hour and puts the lamps out; each call the dark lasts `longer` seconds more than the last.
    abilities: [{ type: 'lightsOut', every: 11, telegraph: 2, params: { duration: 3, longer: 1, most: 7, rangeMul: 0.55 } }],
  },
  boss: {
    id: 'tinderboxDog', defence: 'armour', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // He picks up the two towers nearest him and throws them in the air.
      { type: 'toss', every: 13, telegraph: 2, params: { count: 2, range: 4.5, stun: 4 } },
      // Somebody strikes the tinderbox and he is told to fetch: a bound up the road, which a freeze, a stun or a shove stops as he gathers himself.
      { type: 'fetch', atHp: [0.66, 0.33], telegraph: 1.5, params: { tiles: 5, speedMul: 2.4, halt: 1, cancelable: 1 } },
      // He will sit on the witch's apron, as any of the three dogs will.
      { type: 'apron', telegraph: 0, params: { at: APRON_AT, sit: 5, vuln: 1.5 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'sun',
  music: { key: 'G', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 58 },
  eggs: [
    // The ugly duckling: one grey cygnet in the corner of a lake the swans keep. Nothing floats there.
    { id: 'copenhagen.cygnet', spots: [{ x: 4.22, y: 1.4, z: 2.24 }, { x: 4.22, y: 1.4, z: 7.24 }, { x: 3.22, y: 1.4, z: 11.24 }] },
    // A single pea, on the ground under the princess's mattresses and wherever else it has rolled.
    { id: 'copenhagen.pea', spots: [{ x: 16.34, y: 0.05, z: 8.34 }, { x: 9.3, y: 1.55, z: 5.36 }, { x: 4.36, y: 1.55, z: 12.36 }] },
    // A bicycle in the water, as there always is: a wheel and a handlebar above the surface.
    { id: 'copenhagen.bike', spots: [{ x: 16.36, y: -0.1, z: 14.36 }, { x: 20.36, y: -0.1, z: 14.36 }, { x: 9.1, y: -0.1, z: 13.1 }] },
  ],
  unlocks: [],
  stageEvent: 'rushHour',
  // Atlantis's march with a little more of everything on foot: the road is longer and folds back on itself more.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 6, delay: 18 },
        { unit: 'runner', count: 26, delay: 24 },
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
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 16, delay: 18 },
        { unit: 'runner', count: 26, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 22, delay: 16 }] },
    {
      groups: [
        { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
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
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 14, delay: 9 }, { unit: 'runner', count: 16, delay: 30 },
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
