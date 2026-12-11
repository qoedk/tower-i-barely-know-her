import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

/**
 * Numbers for the stage event. The games keep time with the wave being fought: counted from the wave's first spawn
 * the track is only a road for `calm` seconds, the trumpet is sounded for `warn`, and the race is run for `run`, and
 * so on until the wave is cleared. While it is run, whoever is on foot on the running track (`from` to `to` tiles
 * along the road: the lap, from the crossing at its south-west corner round to the same crossing) sprints at `sprint`
 * times its own pace, and nothing slows it. A freeze or a stun still stops a sprinter dead.
 */
export const RACE = {
  /** The first wave is fought with the track quiet, so the stadium is learnt before a race is called. */
  fromWave: 2,
  calm: 22,
  warn: 4,
  run: 8,
  /** Pace of a walker on the track while the race is run. */
  sprint: 1.5,
  /** The lap, in tiles along the road: both visits to the crossing at (13, 10) and everything between. */
  from: 17,
  to: 39,
};

// The Statue of Zeus at Olympia (DECISIONS 56 and 24, IDEAS 97): one of the six wonders, a bonus stage at tier 8.
// An original composition from the plan of the sanctuary: nothing is copied from a reconstruction drawing.
//
// The board is the sanctuary with north at the top of the page. The temple stands in the back corner on its own
// platform, front to the south, with the god seated inside it. East of it, along the back, the row of treasuries on
// their terrace and the round colonnaded building at the end of the row, under the wooded hill. In front of the
// temple the walled grove: olives, the great altar, the sculptor's workshop on the west side. East of the grove,
// below the hill, the stadium: the running track with a grass bank either side of it and the arched way in at its
// west end. The river runs along the south, with a backwater that the road crosses on a footbridge.
//
//   in at the west gate → down to the river and east along its bank, over the backwater → north into the stadium
//   and a full lap of the track: up the west end, east along the north straight, round the turning post, back
//   west along the south straight and across its own way in → out through the arch → up into the grove → round
//   three sides of it: north past the altar, west past the treasuries, south again past the temple's flank →
//   west to the foot of the steps → up the steps to Her.
//
// So the road meets itself at the track's south-west corner, (13, 10), runs beside itself along both straights
// and again either side of the grove. Three levels: the river meadow and the stadium (1), the grove (2), and the
// temple's platform (4) with its steps (3). The terrace of the treasuries (3) and the hill (up to 6) are scenery.
// The ground only ever rises towards the back: the stadium's north bank is the raised one, and its south side is
// left low so that the track is never behind anything.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'ssssssssssssssssssssssss', //  0  cypresses; the temple, (2..4, 0..3); the treasuries, (6..10, 0); the hill
  'ssssssH.H.Hsssssssssssss', //  1  the terrace in front of the treasuries; the round building at (11..12, 0..1)
  'sssss.PPPP..ssssssssssss', //  2  the road past the treasuries
  'sssss.P.sP..ssssssssssss', //  3  the grove between the two legs: the sacred olive at (8, 3)
  'sssMs.Ps.P.s.sssssssssss', //  4  Her at (3, 4), a tripod either side; the great altar at (7, 4)
  's..P..P.sP...sssssssssss', //  5  the temple steps on column 3
  'ss.P..P..P...s..s..s..ss', //  6  the workshop, (0..1, 6..7); the top of the stadium's north bank
  'ss.PPPP..PPPssHH.HH.HHss', //  7  the north bank; the statues of the fined at (12, 7..9)
  's...s..s...PsPPPPPPPPPPs', //  8  the north straight
  's..s..s..s.PsPs..s...sPs', //  9  the infield: a turning post at each end, (14, 9) and (21, 9), the judges' seat at (17, 9)
  'EPP..s..s..PPPPPPPPPPPPs', // 10  the gate at (0, 10); the arch at (12, 10); the south straight; the crossing at (13, 10)
  's.P...s...s.sP..s..s..ss', // 11  the south side: low, so that nothing stands in front of the track
  'ssPPPP~~PPPPPP.s..s..s.s', // 12  the river bank; the footbridge over the backwater, (6..7, 12)
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 13  the river
  '  ~~~~~~~~~~~~~~~~~~~~  ', // 14
];

// Heights in half units, written out in full. 1 the meadow and the stadium, 2 the grove and the north bank, 4 Her platform.
const elevation = [
  '334443333333345566776654', // the hill: a round wooded knoll, highest at (18..19, 0)
  '334443333333345566766554',
  '334442222222344556665544',
  '334442222222333445555443',
  '334442222222233344444433',
  '222322222222233333444333', // (3, 5): the steps
  '222222222222233333333333',
  '222222222222222222222222',
  '222222222222211111111111',
  '222222222222211111111111',
  '111111111111111111111111',
  '111111111111111111111111',
  '111111001111111111111111',
  '000000000000000000000000',
  '  00000000000000000000  ',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

/** Cheap repeatable variation from two integers, 0..1: the hill is planted the same way every time. */
const rnd = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * The wooded hill, (13..23, 0..5): on each tile a stone pine, an olive, a cypress, a boulder or nothing, a little off
 * the tile's middle. Pines keep to the top of the hill and olives to its foot.
 */
function hill(): SceneryItem[] {
  const out: SceneryItem[] = [];
  for (let z = 0; z <= 5; z++)
    for (let x = 13; x <= 23; x++) {
      const r = rnd(x, z), at = [x + (rnd(x + 40, z) - 0.5) * 0.5, z + (rnd(x, z + 40) - 0.5) * 0.5] as const;
      const scale = 0.8 + rnd(x + 9, z + 3) * 0.4, high = z <= 2;
      if (r < 0.1) continue;
      if (r < 0.2) out.push(S('rocks', at[0], at[1], scale, 2 + ((x + z) % 2)));
      else if (r < 0.28) out.push(S('cypress', at[0], at[1], scale * 0.9));
      else if (r < (high ? 0.9 : 0.5)) out.push(S('pine', at[0], at[1], scale, (x + z) % 3));
      else out.push(S('olive', at[0], at[1], scale));
    }
  return out;
}

// Every prop stands on scenery ground or water, never on build ground or the road. `n` picks a variant.
const scenery: SceneryItem[] = [
  // One merged item for the map-wide dressing (the track's sills and lanes, the grove's wall), anchored on Her tile.
  S('dressing', 3, 4),
  // The back rim behind the temple: cypresses, and the tripods either side of Her.
  S('cypress', 0, 0, 1.1), S('cypress', 1, 0.1, 0.9), S('cypress', 0.1, 1.2, 1), S('cypress', 1, 2, 0.85), S('cypress', 0, 3, 1), S('cypress', 1, 3.9, 0.8),
  S('cypress', 5, 0, 1), S('olive', 5, 1, 0.9),
  S('tripod', 2, 4), S('tripod', 4, 4),
  // The treasuries on their terrace, and the round building at the end of the row.
  S('treasury', 6, 0, 1, 0), S('treasury', 7, 0, 1, 1), S('treasury', 8, 0, 1, 2), S('treasury', 9, 0, 1, 3), S('treasury', 10, 0, 1, 4),
  S('tholos', 11.5, 0.6),
  // The hill behind the stadium is planted by `hill()` below: a scatter, thick at the top and thinning to the bank.
  ...hill(),
  // The top of the north bank: a few seats' worth of stone, a herm, olives.
  S('olive', 13, 6, 0.8), S('seats', 16, 6), S('seats', 19, 6, 1, 1), S('herm', 22, 6), S('olive', 23, 6.2, 0.8),
  S('seats', 13, 7), S('olive', 22, 7, 0.75), S('olive', 23, 7.2, 0.8),
  // The stadium: the statues paid for by fines along its west wall, the arch (anchored on its north pier, spanning the
  // road to the pier at (12, 11)), the posts and the judges' seat.
  S('fined', 12, 7, 1, 0), S('fined', 12, 8, 1, 1), S('arch', 12, 9),
  S('post', 14, 9, 1, 0), S('judges', 17, 9), S('post', 21, 9, 1, 1),
  S('rocks', 23, 8, 0.8, 2), S('olive', 23, 9, 0.8), S('sill', 23, 10), S('olive', 23, 11, 0.85),
  S('mound', 16, 11, 1, 0), S('mound', 19, 11, 1, 1), S('mound', 22, 11, 1, 2),
  // The grove: the olive the wreaths are cut from, the great altar, olives and a statue or two. Nothing tall.
  S('wreathTree', 8, 3), S('altar', 7, 4), S('olive', 8, 5, 0.9), S('statue', 11, 4, 1, 2),
  S('olive', 7, 8, 0.85), S('statue', 4, 8), S('olive', 9, 9, 0.9), S('olive', 6, 9, 0.8), S('statue', 3, 9, 1, 1),
  // The west side: the workshop, with its yard.
  S('workshop', 0.5, 6.5), S('olive', 0, 5, 0.8), S('amphorae', 0, 8, 1, 3), S('blocks', 0, 9),
  // The meadow by the river: the gate (anchored on its north post, spanning the way in), a wash-trough, olives, reeds in the backwater.
  S('gate', 0, 9), S('olive', 0, 11, 0.9), S('trough', 5, 10), S('olive', 8, 10, 0.8), S('olive', 6, 11, 0.9), S('strigils', 10, 11),
  S('olive', 0, 12, 0.8), S('rocks', 1, 12, 0.7, 2), S('reeds', 6, 12, 1, 0), S('reeds', 7, 12, 1, 1),
  S('olive', 15, 12, 0.85), S('rocks', 18, 12, 0.7, 3), S('olive', 21, 12, 0.9), S('rocks', 23, 12, 0.8, 2),
  // The river: reeds along the near bank, a flat-bottomed boat, stepping stones.
  S('reeds', 1, 13, 1, 1), S('reeds', 10.4, 13.1, 0.9, 0), S('boat', 15, 13.2, 1, 0, 0.1), S('reeds', 20.3, 13.1, 1, 1), S('reeds', 4, 14, 0.9, 0), S('stones', 12, 14),
];

/**
 * Venice's march (the same tier), with fewer in the air: the gadflies cut the lap off altogether, and the track is
 * where this stage is fought. At wave 5 the foot soldiers go first, so the runner in armour has a field to run with.
 * The last groups of the longer waves follow closer on than Venice's do, because the road here is 66 tiles.
 */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 22, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 13, delay: 0 }, { unit: 'runner', count: 16, delay: 9 }, { unit: 'flyer', count: 4, delay: 16 },
      { unit: 'runner', count: 26, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 10, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 4, delay: 11 },
      { unit: 'soldier', count: 20, delay: 16 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 14, delay: 16 },
      { unit: 'runner', count: 26, delay: 20 },
    ],
  },
  { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 5 }, { unit: 'runner', count: 18, delay: 15 }] },
  {
    groups: [
      { unit: 'flyer', count: 18, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 20, delay: 14 },
      { unit: 'soldier', count: 20, delay: 22 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 24, delay: 3 }, { unit: 'runner', count: 22, delay: 14 },
      { unit: 'flyer', count: 18, delay: 22 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 16, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
      { unit: 'soldier', count: 18, delay: 15 }, { unit: 'soldier', count: 18, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 14, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
      { unit: 'runner', count: 24, delay: 16 }, { unit: 'flyer', count: 14, delay: 22 }, { unit: 'runner', count: 24, delay: 27 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 13, delay: 9 }, { unit: 'runner', count: 13, delay: 28 }] },
];

export const olympia: BonusWorldDef = {
  id: 'olympia',
  palette: {
    // Six hues: ivory (the god's flesh, marble, the columns), gold (his robe, the tripods, the wreath), olive green
    // (the grove, the banks), track sand (the road), river blue, and the fired clay of the roof tiles.
    colors: { ivory: '#F3ECDD', gold: '#D8A93A', olive: '#8C9B6A', sand: '#E3C996', river: '#74A9B8', clay: '#B9694C' },
    sky: ['#B9D3DC', '#E2E6D8', '#F5ECD8'],
    ground: '#B5BF88', path: '#EDD6A2', high: '#CBD3A0', cliff: '#B3A68D', water: '#7FB4C2', waterDeep: '#5A95A8',
    accent: '#D8A93A', enemy: '#5A4A60', enemyTrim: '#C9784F',
  },
  map: {
    terrain,
    elevation,
    // 66 tiles of walking.
    routes: {
      games: [
        [0, 10], [2, 10], [2, 12], [13, 12], [13, 8], [22, 8], [22, 10], [11, 10], [11, 7], [9, 7], [9, 2], [6, 2], [6, 7], [3, 7], [3, 4],
      ],
    },
    // The footbridge over the backwater: two planks' worth of stone, half a unit over the water.
    bridges: [{ from: [5, 12], to: [8, 12], style: 'slab' }],
    // The gadflies take no part in the games: along the bank, over the stadium's west end and straight across the grove.
    airRoutes: { games: [[0, 10], [5, 11.4], [11, 11], [14.5, 9], [12, 6.6], [9.4, 4.6], [6, 4.8], [3, 4]] },
    scenery,
    shiftSite: { x: 12, z: 10, kind: 'archGate', note: 'The arch could be shut between waves, so that the march must run the lap the other way round.' },
  },
  miniBoss: {
    id: 'armouredRunner', defence: 'armour', healthMul: 1, speedMul: 1.1, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // Off the mark: he crouches at the sill, then sprints behind his shield. Harm that lands while he sprints is cut to `taken`.
      { type: 'raceStart', every: 10, telegraph: 1.5, params: { tiles: 4, speedMul: 2.4, taken: 0.5, halt: 1, cancelable: 1 } },
      // The race in armour is two lengths: at half health he turns, runs `back` tiles the way he came, drops the shield and comes again.
      { type: 'secondLength', atHp: [0.5], telegraph: 1.5, params: { back: 4, pace: 3, speedMul: 1.3, halt: 1 } },
    ],
  },
  boss: {
    id: 'horseFrightener', defence: 'ward', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It haunts a stretch of the road ahead of itself: whoever walks through takes fright and bolts for `bolt` seconds, past every slow.
      { type: 'hauntedTurn', every: 13, telegraph: 2, params: { ahead: 3, radius: 1.6, duration: 7, speedMul: 1.7, bolt: 3, halt: 1, cancelable: 1 } },
      // At two thirds of its health, and again at one third, loose colts come down the road behind it at a gallop.
      { type: 'bolted', atHp: [0.66, 0.33], telegraph: 1.5, params: { role: 0, count: 5, speedMul: 1.8, duration: 5, halt: 1 } },
    ],
  },
  // The games are held at midsummer, and nobody here minds the sun. The thunder is His.
  shrugsOff: 'sun',
  fears: 'storm',
  music: { key: 'E', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 56 },
  eggs: [
    // An olive wreath, hung where somebody meant to come back for it: on the east turning post, on the herm at the
    // end of the bank, on the arm of one of the statues of the fined.
    { id: 'olympia.wreath', spots: [{ x: 21, y: 1.42, z: 9 }, { x: 22, y: 2.42, z: 6 }, { x: 12.08, y: 1.72, z: 7.08 }] },
    // A sculptor's mould for a fold of the gold robe, fired clay: left in the workshop's yard, on the step of the
    // great altar, on the terrace beside the round building.
    { id: 'olympia.mould', spots: [{ x: 0.3, y: 1.05, z: 9.3 }, { x: 7.34, y: 1.17, z: 4.34 }, { x: 12.3, y: 1.55, z: 2.3 }] },
    // A pair of jumping weights, stone, with a grip worn into each: by the wash-trough, at the track's east end, on
    // the stepping stones in the river.
    { id: 'olympia.weights', spots: [{ x: 5.34, y: 0.55, z: 10.36 }, { x: 23, y: 0.55, z: 10.3 }, { x: 12.1, y: 0.1, z: 14.1 }] },
  ],
  unlocks: [],
  stageEvent: 'theRace',
  waves,
};
