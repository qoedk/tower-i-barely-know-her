import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

// The Mausoleum at Halicarnassus (DECISIONS 56, IDEAS 95): "a stepped marble tomb crowned with a chariot, on a
// hillside above a bay". An ancient wonder, so a bonus stage at a fixed tier, built to a campaign world's standard.
//
// A vertical map. The town climbs from a round bay in four steps, each a unit above the last, and every wall faces
// the camera so nothing is hidden:
//   the quay (level 1) between the palace on its point and the landing mole,
//   the lower town (3), with the theatre's pit cut back into the slope behind it,
//   the upper terrace (5), which runs behind the theatre and under the city wall on the ridge,
//   the great terrace (7) at the back, where the tomb stands above them all.
//
// The road: in at the mole → over the harbour bridge and west along the quay → up the harbour stair → east through
// the lower town and across the front of the theatre, where the stage would be → up the stair on the theatre's east
// side → west along the top of the seats → down the terrace's front street → up the propylon stair → along the great
// terrace to the tomb. Three passes, each a level above the one before and running back beside it: a hillside road.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssssssssssssssssssssss ', //  0  the back rim: cypresses behind the tomb, the city wall along the ridge
  'ss..ssssH.sssssssssssss ', //  1  the great terrace; east of it the stoa and the houses under the wall
  'ss..sMPPPP......s....ss ', //  2  Her at (5, 2); the last stretch along the terrace
  'ss..ssHHHP........s..ss ', //  3  the terrace's front edge looks down on the street below
  'ssss....sPs...PPPPPPP.s ', //  4  the propylon stair (9, 4) between its two lions; the street above the theatre
  'sssss....PH...PsssssP.s ', //  5  the theatre's pit is (15..19, 5..7), open to the south
  'sssss....PPPPPPsssssPss ', //  6  the terrace's front street; the theatre stair climbs column 20
  'ssssss.....s.H.sssssP.s ', //  7  the lower town; the sculptors' yard at (11, 7)
  'ssssss.....s.PPPPPPPP.s ', //  8  the street across the front of the theatre
  'sssss...PPPPPP...s....s ', //  9
  'sssss...P...H.s...H...s ', // 10  the head of the harbour stair (8, 10); the edge of the lower town
  'sssss...P..PPPPPPP.~~.s ', // 11  the quay; the inner harbour's mouth at (19..20, 11..12)
  'sssss...PPPP~~~~~PP~~PEs', // 12  the palace on its point (0..4, 11..14); the landing mole and the entrance (22, 12)
  ' ssss~~~~~~~~~~~~~~~~sss', // 13  the bay
  '  ss~~~~~~~~~~~~~~~~~~s ', // 14
];
// Heights in half units, written out in full. Four levels a unit apart (1, 3, 5, 7) and the sea at 0; the only other
// heights are the three stair tiles on the road, (8, 10), (20, 6) and (9, 4), the ridge behind the upper terrace (6)
// and the palace's point (2). The theatre's pit is the lower town carried back under the seats.
const elevation = [
  ' 7777777776666666666666 ',
  '77777777775555555555555 ',
  '77777777775555555555555 ',
  '77777777775555555555555 ',
  '55555555565555555555555 ',
  '55555555555555533333555 ',
  '55555555555555533333433 ',
  '33333333333333333333333 ',
  '33333333333333333333333 ',
  '33333333333333333333333 ',
  '33333333233333333333333 ',
  '22222111111111111110011 ',
  '222221111111000001100111',
  ' 22220000000000000000111',
  '  220000000000000000001 ',
];

/**
 * The stage event (src/sim/events/halicarnassus.ts). The tomb is not finished: three hoists lift its marble up the
 * hill, from the quay to the lower town, from the sculptors' yard, and onto the great terrace. Each hangs its block
 * over one tile of the road. Counted from a wave's first spawn the hoists rest for `calm` seconds, then one of them
 * (each in turn) lowers its block over `warn` seconds, sets it down on the road for `down` and hauls it up again.
 */
export const HOISTS = {
  /** The first wave is fought on an open road, so the island is learnt before the masons join in. */
  fromWave: 2,
  calm: 18,
  warn: 4,
  down: 4,
  /** Walkers stop when they are this close behind the block, and whoever is nearer than `clear` is already past it. */
  wait: 1.6,
  clear: 0.45,
  /** A boss puts its shoulder to the block instead of waiting: it loses this share of its speed beside it. */
  shoulder: 0.5,
  /** Where each block comes down (a road tile) and where its hoist stands (scenery behind it), in the order they work. */
  landings: [[14, 11], [11, 9], [7, 2]],
  stands: [[14, 10], [11, 8], [7, 1]],
} as const;

const S = (type: string, x: number, z: number, n?: number, scale = 1, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery ground or water, never on build ground or the road. `n` picks a variant.
const scenery: SceneryItem[] = [
  // One merged item each for the map-wide dressing, so the whole town is a few draw calls.
  S('terraces', 0, 0), S('shore', 0, 13), S('theatre', 17, 6),
  // The back rim: the city wall along the ridge with its towers, and cypresses behind the tomb.
  S('wall', 16, 0, 13), S('wallTower', 10.4, 0, 0), S('wallTower', 15, 0, 1), S('wallTower', 19.6, 0, 0), S('wallTower', 22, 0.6, 0),
  S('cypress', 1, 0, 0, 1.1), S('cypress', 2.1, 0.1, 0, 0.9), S('cypress', 3.2, 0, 0, 1.2), S('cypress', 7, 0, 0, 1), S('cypress', 8.1, 0.1, 0, 1.15), S('cypress', 9, 0, 0, 0.9),
  S('cypress', 0, 1, 0, 1), S('cypress', 0, 2.2, 0, 0.85), S('cypress', 0.1, 3.2, 0, 1),
  // The tomb's precinct: sculpture waiting on its plinths, the last hoist, and the propylon's lions below.
  S('plinth', 1, 1, 2), S('plinth', 1, 2, 1), S('plinth', 1, 3, 0), S('hoist', 7, 1, 2),
  S('guardLion', 8, 4, 0), S('guardLion', 10, 4, 1),
  // Under the wall: the long stoa of the upper market, houses either side of it, a fountain in front.
  S('house', 11, 1, 1, 0.95), S('stoa', 14.5, 1, 6), S('house', 18, 1, 0, 0.9), S('house', 19, 1.1, 2, 0.85), S('cypress', 20, 1, 0, 0.9), S('house', 21, 1.1, 1, 0.85),
  S('olive', 10, 1, 0, 0.9), S('fountain', 16, 2), S('olive', 18, 3, 0, 0.9), S('jars', 18.3, 3.25, 2),
  S('house', 21.6, 2.1, 0, 0.8), S('olive', 22, 3, 0, 1), S('olive', 21.2, 3.1, 0, 0.8), S('cypress', 22, 4, 0, 1), S('olive', 22, 5, 0, 0.9),
  // The west slope: the sculptors' upper yard and an olive grove under the great terrace's wall.
  S('blocks', 1, 4, 3), S('olive', 2, 4, 0, 1), S('halfLion', 3, 4.1), S('olive', 0, 4.1, 0, 0.9), S('olive', 0.2, 5, 0, 1.1),
  S('olive', 1.2, 5.1, 0, 0.9), S('drums', 2.2, 5, 3), S('olive', 3, 5.2, 0, 1), S('olive', 4.1, 5.1, 0, 0.85), S('olive', 0, 6, 0, 1), S('olive', 1.1, 6.2, 0, 0.85), S('cypress', 2.1, 6, 0, 0.9), S('olive', 3.1, 6.1, 0, 0.9),
  S('olive', 4, 6.2, 0, 0.9),
  // The houses of the lower town, stepping down the west slope to the palace.
  S('house', 0.2, 7, 2, 0.85), S('house', 1.2, 7, 0, 0.95), S('house', 2.3, 7.1, 1, 0.9), S('house', 3.3, 7, 0, 0.85), S('olive', 4.1, 7.1, 0, 0.8), S('house', 5, 7.1, 1, 0.85),
  S('house', 0.2, 8.1, 1, 0.9), S('house', 1.3, 8.1, 2, 0.9), S('vines', 2.5, 8.1), S('house', 3.4, 8.2, 0, 0.8), S('house', 4.4, 8.1, 2, 0.85), S('olive', 5.2, 8.2, 0, 0.75),
  S('house', 0.2, 9.1, 0, 0.85), S('cypress', 1.1, 9, 0, 0.8), S('house', 2, 9.1, 1, 0.9), S('house', 3.1, 9.2, 2, 0.85), S('house', 4.1, 9.1, 0, 0.8),
  S('house', 0.2, 10.1, 2, 0.8), S('house', 1.2, 10.1, 0, 0.9), S('olive', 2.2, 10.1, 0, 0.85), S('house', 3.1, 10.1, 1, 0.85), S('olive', 4.1, 10.2, 0, 0.8),
  // The sculptors' yard and its hoist, beside the lower street; the quay's hoist on the edge above it.
  S('blocks', 11, 7, 2), S('hoist', 11, 8, 1), S('hoist', 14, 10, 0),
  // A small cluster in the lower town, low, so the street behind it stays in sight.
  S('olive', 17, 9, 0, 0.75), S('jars', 17.25, 9.3, 2),
  // The east rim: olives and a last house or two above the harbour.
  S('olive', 22, 6.1, 0, 0.8), S('olive', 21.1, 6, 0, 0.8), S('olive', 22, 7, 0, 0.8), S('cypress', 22, 8, 0, 0.8), S('olive', 22, 9, 0, 0.8), S('olive', 22, 10, 0, 0.8),
  S('nets', 22, 11),
  // The palace on its point: a small one, with a garden wall, a tower and a landing stair.
  S('palace', 2.2, 12.2), S('cypress', 0.2, 11, 0, 0.9), S('cypress', 1.2, 11, 0, 0.8), S('garden', 3.4, 11.1), S('olive', 4.1, 12.9, 0, 0.8), S('cypress', 2.2, 14, 0, 0.8), S('jars', 3.1, 14, 2),
  // The harbour: the galley that brought the marble, fishing boats, the inner harbour's own boat, the mole's beacon.
  S('galley', 14.1, 13), S('boat', 7, 13.4, 1, 1, 0.2), S('boat', 9.6, 14, 0, 0.9, -0.3), S('boat', 17.6, 14, 0, 1, 0.4), S('boat', 19.5, 11.2, 0, 0.8, 1.57),
  S('beacon', 22, 14), S('crates', 23, 12.2), S('crates', 21.2, 13.1),
];

/** Mont-Saint-Michel's counts (the stage this one shares a tier with), which a road of the same length carries. */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 22, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 13, delay: 0 }, { unit: 'runner', count: 15, delay: 10 }, { unit: 'flyer', count: 5, delay: 18 },
      { unit: 'runner', count: 26, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 13, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 4, delay: 12 },
      { unit: 'soldier', count: 20, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 13, delay: 18 },
      { unit: 'runner', count: 26, delay: 28 },
    ],
  },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 18, delay: 16 }] },
  {
    groups: [
      { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 20, delay: 18 },
      { unit: 'soldier', count: 20, delay: 32 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 2, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 22, delay: 18 },
      { unit: 'flyer', count: 20, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
      { unit: 'soldier', count: 18, delay: 18 }, { unit: 'soldier', count: 20, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
      { unit: 'runner', count: 26, delay: 20 }, { unit: 'runner', count: 26, delay: 38 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 9 }, { unit: 'runner', count: 13, delay: 30 }] },
];

export const halicarnassus: BonusWorldDef = {
  id: 'halicarnassus',
  palette: {
    // Six hues: marble white (the tomb, the houses, every column), bay blue, hillside olive, terracotta (the roofs),
    // gilt (kept for the chariot and a few small things) and wine, the colour the sculpture was painted and the
    // one the enemies wear, so that they read against pale stone and pale road alike.
    colors: { marble: '#F4EFE4', bay: '#3C86A6', olive: '#8E9C68', terracotta: '#C2623C', gilt: '#D9A441', wine: '#74384C' },
    sky: ['#4E9CBC', '#A9D3DC', '#F3ECDC'],
    ground: '#BDC591', path: '#F2E8D0', high: '#D5DAA9', cliff: '#C6B38C', water: '#3C86A6', waterDeep: '#25607F',
    accent: '#C2623C', enemy: '#74384C', enemyTrim: '#D9A441',
  },
  map: {
    terrain,
    elevation,
    // 57 tiles of walking and fourteen corners; no straight is longer than seven tiles.
    routes: {
      quay: [
        [22, 12], [17, 12], [17, 11], [11, 11], [11, 12], [8, 12], [8, 9], [13, 9], [13, 8], [20, 8], [20, 4], [14, 4], [14, 6], [9, 6], [9, 2], [5, 2],
      ],
    },
    // The harbour bridge: a low stone span over the mouth of the inner harbour. The water goes under it.
    bridges: [{ from: [21, 12], to: [18, 12], style: 'harbour' }],
    // Flyers cut the corners: over the quay, up past the harbour stair, across the theatre and along the terraces.
    airRoutes: { quay: [[22, 12], [16.5, 11.6], [10.5, 11.2], [9.4, 9.4], [14, 8.6], [18.8, 7.2], [18.6, 4.6], [13.4, 5.2], [9.8, 4.6], [7.6, 2.4], [5, 2]] },
    // The galley is three tiles long: nothing floats under her bow or her stern.
    reefs: [[13, 13], [15, 13]],
    scenery,
    shiftSite: { x: 9, z: 4, kind: 'propylon', note: 'The propylon stair could be closed for a wave while the masons work on it, and the march sent round by the west slope.' },
  },
  miniBoss: {
    id: 'eavesLion', defence: 'none', healthMul: 1, speedMul: 0.95, immuneFrost: false, immuneKnockback: true,
    // A lion does not go round by the stair: where the road doubles back above it, it bounds up the wall to the
    // street there. `reach` is how far off the higher street may be, `most` the most road one bound may skip,
    // `hop` what it clears on a straight stretch with no street above, `air` the time it is off the ground. It cannot
    // be shoved: a defence that pushed it back down the hill held it there for ten minutes, bound after bound.
    abilities: [{ type: 'terraceBound', every: 10, telegraph: 1.5, params: { reach: 2.4, most: 20, hop: 2, keep: 6, air: 0.5, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'looseTeam', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // Four horses with nobody holding the reins: they rear, and then they bolt.
      { type: 'teamBolt', every: 14, telegraph: 1.5, params: { duration: 2.5, speedMul: 2.4, halt: 1, cancelable: 1 } },
      // Marble does not like being hit. At each mark a cloud of its dust goes up, and towers in it see less far.
      { type: 'marbleDust', atHp: [0.7, 0.4], telegraph: 1.2, params: { radius: 3, duration: 5, rangeMul: 0.6, halt: 1 } },
    ],
  },
  // Marble has stood in the sun for a long time and means to go on doing so. Lightning finds the cracks.
  shrugsOff: 'sun',
  fears: 'storm',
  music: { key: 'B', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 56 },
  // Every spot stands where no tower can come between it and the camera: what lies in front of it (towards +x
  // and +z) is scenery, road, the edge of the board, or ground so far below that a tower there does not reach up to it.
  eggs: [
    // The sculptor's mallet, left where he was working: on the stacked blocks or the column drum of the upper
    // yard, or on the one plinth of the great terrace that has nothing on it yet.
    { id: 'halicarnassus.mallet', spots: [{ x: 0.9, y: 3.02, z: 3.94 }, { x: 2, y: 2.96, z: 5 }, { x: 1, y: 3.92, z: 3 }] },
    // A comic mask on a seat of the theatre, in the second row, the fourth or the seventh. Only lower seats and
    // the orchestra are in front of any of them.
    { id: 'halicarnassus.mask', spots: [{ x: 17, y: 1.76, z: 5.9 }, { x: 16.23, y: 2.01, z: 5.69 }, { x: 18.08, y: 2.385, z: 5.145 }] },
    // Somebody's scroll, held open by a pebble: on the mole (two places) or on the palace's landing.
    { id: 'halicarnassus.scroll', spots: [{ x: 23, y: 0.51, z: 13.1 }, { x: 22.36, y: 0.51, z: 13.6 }, { x: 3.4, y: 1.01, z: 13.6 }] },
  ],
  unlocks: [],
  stageEvent: 'theHoists',
  waves,
};
