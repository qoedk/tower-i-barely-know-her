import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

/**
 * Numbers for the stage event: the great chain across the harbour mouth. It keeps time with the wave being fought.
 * Counted from the wave's first spawn the chain stands taut for `up` seconds; then the signal ball starts down its
 * mast and the windlass pays out for `warn`; then the chain lies on the sea bed for `down`, and a raiders' galley
 * that has been waiting off the mole rows in beneath Her. `row` seconds after the chain went down its keel touches
 * the sea stair on the back quay and its crew steps ashore, most of the way along the road already.
 */
export const CHAIN = {
  /** The first wave is fought with the harbour shut, so the town is learnt before the sea joins in. */
  fromWave: 2,
  up: 27,
  warn: 5,
  down: 8,
  row: 4,
  /** The sea stair, a road tile with the basin at its foot. */
  stair: [14, 7],
  /** Who is in the boat: everybody whose `fromWave` has come. `role` is an index into the five roles. */
  crew: [
    { fromWave: 2, role: 0, count: 4 },
    { fromWave: 5, role: 1, count: 2 },
    { fromWave: 6, role: 4, count: 1 },
    { fromWave: 8, role: 2, count: 1 },
  ],
  /** Seconds between one of the crew stepping ashore and the next. */
  step: 0.5,
} as const;

// The Colossus of Rhodes (decision 56, IDEAS 94): a wonder, built as a bonus stage. The angle is the harbour and its
// chain, not the giant: Greece already has a bronze giant for a boss. The board is seen from the sea.
//
//   the town at the back on its terrace (3), laid out on a grid as the old town was, with the acropolis on the
//   high rock in its back corner (5); the sea wall along its front; below the wall the quays, the moles and the
//   yards (1); and in front of everything the harbour basin, shut in by two moles that all but meet. Their heads
//   stand corner to corner across the camera's view, so the mouth between them is seen straight on: She stands
//   astride it with a foot on either mole head, as high as the acropolis, facing out to sea, the chain hangs
//   between Her feet, and a ship coming in passes up the screen between Her legs.
//
//   the land gate → west along the upper street → south down the cross street, through the agora → east along the
//   lower street, north and back west along the middle street, through the agora again (the one place the road
//   crosses itself) → south and west along the lower street under the acropolis → down the sea-gate stair to the
//   fishermen's quay → east along the back quay, over the galley dock on its bridge, past the sea stair → round
//   the market quay → south down the east shore → west out along the east mole and up the ramp to Her feet.
//
// The ground only ever falls towards the camera, but for Her two plinths at the mouth: everything behind them is
// the open water of the basin.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'sssssss..s...s..s..sEsss', //  0  the acropolis, (0..5, 0..3); the land gate at (20, 0)
  'sssssss.s..s..PPPPPPP.ss', //  1  the upper street
  'sssssH..s.....P..s...s.s', //  2
  'sssHHH..s..PPPPPPPP.s..s', //  3  the middle street; the agora's crossing at (14, 3)
  'ss.s....s..PsHP.s.P..s.s', //  4  the stoa, (12, 4); the fountain, (16, 4)
  's.s..PPPPPPP..PPPPP.s.ss', //  5  the lower street
  'ss...P.H.sH~~H.s.H..s.Hs', //  6  the sea wall and its towers; the sea-gate stair, (5, 6); the galley dock
  '~s.s.P.s.PP~~PPP.ss.s.s~', //  7  the back quay; the dock bridge, (10, 7) to (13, 7); the sea stair, (14, 7)
  '~.s..PPPPP~~~~~P.....s.~', //  8  the fishermen's quay
  '~~~~~..s.s~~~~~PPPPPP.s~', //  9  the market quay
  '~~~~~.ss~~~~~~~~~~~~P..~', // 10  the ship sheds, (6..7, 10..12); the basin
  '~~~~~.ss~~~~~~~~~~~~PH.~', // 11
  '~~~~~.ss~~~~~~~~MPPPP.s~', // 12  Her at (16, 12), at the head of the east mole; the ramp up to Her
  '~~~~~..s~~~~~~~~~~.HH.s~', // 13  the mouth, running in from the south-east between Her feet; the mole fort
  '~~~~~~~s..s..ss~~~~~~~~~', // 14  the west mole; Her far plinth, (14, 14)
  '~~~~~~~~~~~~~~~~~~~~~~~~', // 15  the open sea, where the galley waits
];
// Heights in half units, written out in full: 5 the acropolis and Her two plinths, 3 the town, 1 the quays.
const elevation = [
  '555555333333333333333333',
  '555555333333333333333333',
  '555555333333333333333333',
  '555555333333333333333333',
  '333333333333333333333333',
  '333333333333333333333333',
  '333332333330033333333333', // (5, 6): the stair down through the sea gate
  '011111111110011111111110',
  '011111111100000111111110',
  '000001111100000111111110',
  '000001110000000000001110',
  '000001110000000000001110',
  '000001110000000054321110', // (17..19, 12): the ramp up the mole to Her
  '000001110000000000111110',
  '000000011111115000000000',
  '000000000000000000000000',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

/** Her tile: the merged, map-wide dressing is anchored on it. */
const HER: [number, number] = [16, 12];

// Every prop stands on scenery ground or in the water, never on build ground or the road. `n` picks a variant.
const scenery: SceneryItem[] = [
  // One merged item each for the low, map-wide dressing.
  S('quays', ...HER), S('walls', ...HER), S('buoys', ...HER),
  // The acropolis: the temple on its platform, a stoa looking out to sea, cypresses and olives round the rock.
  S('temple', 2.1, 1), S('stoa', 0, 3, 1, 1), S('cypress', 4.3, 0, 1.1), S('cypress', 5, 0.1, 0.9), S('cypress', 0, 0, 1), S('cypress', 4.2, 2, 0.8),
  S('statue', 5, 1, 1, 0), S('olive', 1, 3, 0.9), S('olive', 2, 3.1, 0.8),
  // The land gate, and the upper town: honey-coloured houses under flat roofs and red ones, a cypress in every other court.
  S('gate', 21, 0), S('house', 6, 0, 1, 0), S('house', 6, 1, 1, 3), S('house', 9, 0, 1, 1), S('house', 13, 0, 1, 2), S('house', 16, 0, 1, 4),
  S('house', 22, 0, 1, 1), S('house', 23, 0, 1, 3), S('house', 22, 1, 1, 2), S('cypress', 23, 1, 1),
  S('house', 8, 1, 1, 2), S('house', 11, 1, 1, 4), S('house', 8, 2, 1, 0), S('cypress', 8, 3, 0.9), S('statue', 17, 2, 1, 1), S('house', 21, 2, 1, 3),
  S('house', 23, 2, 1, 0), S('bed', 20, 3), S('cypress', 23, 3, 1.1), S('house', 21, 4, 1, 4), S('house', 23, 4, 1, 1),
  // The agora, inside the loop of the road: the stoa along its west side and the fountain.
  S('stoa', 12, 4, 1, 0), S('fountain', 16, 4),
  // The lower town.
  S('house', 0, 4, 1, 1), S('house', 1, 4, 1, 3), S('olive', 3, 4, 1), S('house', 8, 4, 1, 4), S('house', 0, 5, 1, 0), S('statue', 2, 5, 1, 3),
  S('house', 20, 5, 1, 3), S('house', 22, 5, 1, 0), S('house', 23, 5, 1, 4), S('house', 0, 6, 1, 2), S('house', 1, 6, 1, 4), S('house', 23, 6, 1, 3),
  // The sea wall's towers.
  S('tower', 9, 6), S('tower', 15, 6), S('tower', 20, 6),
  // The galley dock under the wall: a slip with a hull drawn up on it.
  S('dock', 11.5, 6),
  // The fishermen's shore outside the sea gate.
  S('nets', 1, 7), S('boatUp', 3, 7, 1, 0), S('amphorae', 7, 7, 1, 0), S('nets', 2, 8),
  // The market quay: warehouses, jars by the hundred, a crane.
  S('warehouse', 17.5, 7, 1, 0), S('warehouse', 20, 7, 1, 1), S('amphorae', 22, 7, 1, 1), S('crane', 21, 8), S('mooring', 22, 9),
  S('mooring', 22, 12), S('beacon', 22, 13),
  // The yards: three ship sheds side by side on the west shore with their slips running down into the basin.
  S('mooring', 7, 9), S('crane', 9, 9), S('sheds', 6.5, 11), S('boatUp', 7, 13, 1, 1), S('nets', 7, 14),
  // The west mole: mooring stones, the windlass house and its signal mast, and Her far plinth. The chain is live.
  S('mooring', 10, 14), S('windlass', 13, 14), S('plinth', 14, 14),
  // Ships. Every one lies on a reef tile, so nothing floats where it is moored.
  S('galley', 9.1, 11, 1, 0, 0), S('galley', 9.2, 12.1, 0.9, 1, 0), S('merchant', 18, 10.6, 1, 0, Math.PI / 2), S('merchant', 10.6, 8.9, 0.85, 1, 0),
  S('skiff', 11.1, 12, 1, 0, 0.5), S('skiff', 3, 9.6, 1, 1, -0.4),
  // The open sea: a merchantman standing in, a galley going about, a fishing boat, and rocks off both shores.
  S('merchant', 2, 12, 1.1, 2, 0.6), S('galley', 6, 15, 1, 2, Math.PI), S('skiff', 11, 15.1, 1, 2, 2.6), S('rocks', 0, 10), S('rocks', 3.2, 13.6, 0.8),
  S('rocks', 23, 10.2, 0.9), S('skiff', 23, 13, 1, 0, 1.4), S('merchant', 20.6, 14.5, 1, 2, 2.5),
];

/**
 * Kanagawa's counts, a little thinner in the late waves: from wave 2 the galley lands a crew on the back quay once
 * or twice a wave (`CHAIN`), and they count. Only one Brute walks in at the land gate: the rest come by sea, because
 * a Brute on the upper street can be rewound under every tower in the town until it falls (`BONUS_BALANCE.rhodes`).
 */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 20, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 12, delay: 0 }, { unit: 'runner', count: 14, delay: 10 }, { unit: 'flyer', count: 4, delay: 18 },
      { unit: 'runner', count: 20, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 10, delay: 0 }, { unit: 'runner', count: 20, delay: 3 }, { unit: 'shieldbearer', count: 3, delay: 12 },
      { unit: 'soldier', count: 18, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 12, delay: 18 },
      { unit: 'runner', count: 22, delay: 28 },
    ],
  },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 5 }, { unit: 'runner', count: 16, delay: 16 }] },
  {
    groups: [
      { unit: 'flyer', count: 16, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 18, delay: 18 },
      { unit: 'soldier', count: 16, delay: 32 },
    ],
  },
  {
    groups: [
      { unit: 'soldier', count: 22, delay: 0 }, { unit: 'runner', count: 20, delay: 18 },
      { unit: 'flyer', count: 16, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 36, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 14, delay: 6 }, { unit: 'shieldbearer', count: 8, delay: 10 },
      { unit: 'soldier', count: 16, delay: 18 }, { unit: 'soldier', count: 16, delay: 34 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 1, delay: 0 }, { unit: 'shieldbearer', count: 14, delay: 3 }, { unit: 'soldier', count: 20, delay: 8 },
      { unit: 'runner', count: 24, delay: 20 }, { unit: 'runner', count: 20, delay: 38 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, delay: 9 }, { unit: 'runner', count: 12, delay: 30 }] },
];

export const rhodes: BonusWorldDef = {
  id: 'rhodes',
  palette: {
    // Six hues: the bronze of the sun god, the blue of the harbour, the honey of the island's stone, the rose the
    // island is named for, the white of a sail, and the dark green of a cypress.
    colors: { bronze: '#C4883A', harbour: '#2E7FA6', honey: '#E7CF9C', rose: '#D7707A', sail: '#F6F0E2', cypress: '#4F6F52' },
    sky: ['#86C1DE', '#CDE6EE', '#F7E9C6'],
    ground: '#EAD7AA', path: '#D9AB8E', high: '#F7EDD4', cliff: '#C8AC78', water: '#3F93B8', waterDeep: '#2A6F96',
    accent: '#D7707A', enemy: '#7A5A3C', enemyTrim: '#C4883A',
  },
  map: {
    terrain,
    elevation,
    // 61 tiles of walking and fifteen corners. The road crosses itself once, in the agora.
    routes: {
      harbour: [
        [20, 0], [20, 1], [14, 1], [14, 5], [18, 5], [18, 3], [11, 3], [11, 5], [5, 5], [5, 8], [9, 8], [9, 7], [15, 7], [15, 9], [20, 9],
        [20, 12], [16, 12],
      ],
    },
    // The dock bridge: three low stone arches over the mouth of the galley dock.
    bridges: [{ from: [10, 7], to: [13, 7], style: 'dock' }],
    // Flyers come over the land gate, down across the town to the yards and out over the basin to Her.
    airRoutes: { harbour: [[20, 0], [17, 2], [13, 4], [9, 5.5], [8, 8], [12, 8.5], [16, 10], [19, 11], [16, 12]] },
    // Nothing floats in the fairway (its buoys mark it), in the mouth, or where a ship is moored.
    reefs: [
      [16, 15], [17, 15], [16, 14], [17, 14], [15, 14], [15, 13], [14, 13], [14, 12], [13, 12], [13, 11], [12, 10], [12, 9], [13, 8], [14, 8],
      [9, 11], [10, 11], [9, 12], [10, 12], [18, 10], [18, 11], [10, 9], [11, 9], [11, 12], [8, 10], [8, 11], [8, 12], [11, 6], [12, 6],
      [3, 9], [3, 10], [2, 12], [2, 11], [5, 15], [6, 15], [7, 15], [11, 15], [0, 10], [3, 13], [3, 14], [23, 10], [23, 13], [1, 11], [23, 11],
      [20, 14], [21, 14], [20, 15], [21, 15],
    ],
    scenery,
    shiftSite: { x: 15, z: 13, kind: 'harbourChain', note: 'The chain could be made fast to either mole, so the fairway and the landing change sides between waves.' },
  },
  miniBoss: {
    id: 'telchine', defence: 'ward', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: false,
    // A sea-smith, and never off duty: it hammers bronze onto whoever is in reach, and for a while they take half the harm.
    abilities: [{ type: 'temper', every: 10, telegraph: 1.5, params: { radius: 2.5, mul: 0.5, duration: 4, halt: 1, cancelable: 1 } }],
  },
  boss: {
    // The great siege tower, left at the walls when the siege was given up. Too heavy to shove.
    id: 'helepolis', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // The shutters open and its engines knock the nearest towers out for a few seconds.
      { type: 'shutters', every: 12, telegraph: 2, params: { range: 3.5, count: 3, seconds: 4, halt: 1, cancelable: 1 } },
      // The drawbridge comes down and a company walks out ahead of it (never closer to Her than `keep`).
      { type: 'sallyPort', atHp: [0.7], telegraph: 1.5, params: { role: 1, count: 5, ahead: 0.8, keep: 5, halt: 1 } },
      // Its iron plates come off: no Armour any more, and that much lighter on its wheels.
      { type: 'stripped', atHp: [0.4], telegraph: 1.5, params: { speedMul: 1.35, halt: 1 } },
    ],
  },
  // They have had the sun all their lives. A storm is another matter, to sailors and to anything plated in iron.
  shrugsOff: 'sun',
  fears: 'storm',
  music: { key: 'A', scale: [0, 2, 4, 5, 7, 9], bpm: 62 },
  eggs: [
    // The rose the island is named for, growing out of the stone.
    { id: 'rhodes.rose', spots: [{ x: 20, y: 1.55, z: 3.1 }, { x: 6.9, y: 0.55, z: 8.9 }, { x: 22, y: 0.55, z: 9.2 }] },
    // A spare bronze thumb, cast in case.
    { id: 'rhodes.thumb', spots: [{ x: 10, y: 0.55, z: 14.1 }, { x: 22, y: 0.55, z: 12.1 }] },
    // A dolphin in the harbour, up for a breath and gone again.
    { id: 'rhodes.dolphin', spots: [{ x: 8, y: 0.05, z: 10.2 }, { x: 23, y: 0.05, z: 11.3 }, { x: 1, y: 0.05, z: 11.2 }], cycle: [6, 9] },
  ],
  unlocks: [],
  stageEvent: 'harbourChain',
  waves,
};
