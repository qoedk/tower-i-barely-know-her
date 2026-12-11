import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

/**
 * Numbers for the stage event. The screw at Her side turns all day, but the sluices are only opened now and then:
 * counted from a wave's first spawn there are `quiet` seconds with the channels dry, `warn` seconds while the
 * sluice boards are lifted, and then for `run` seconds the water runs down the terraces and over the road at the
 * fords, and the count begins again. Between waves the channels are dry.
 *
 * A ford that is running does two things to whoever is on it on foot: they wade (`wade` of their pace is lost
 * while they stand in it) and they come out Soaked for `soak` seconds, which is when lightning hurts most.
 */
export const WATERING = {
  /** The first wave is fought with dry channels, so the road is learnt before the water joins in. */
  fromWave: 2,
  quiet: 18,
  warn: 4,
  run: 12,
  wade: 0.3,
  soak: 4,
  /**
   * Where a channel crosses the road, in the order the road meets them: the palace spout's runnel on the river
   * bank, the foot of the garden's stream beside the canal, and the same stream again on each terrace above.
   */
  fords: [[12, 6], [4, 9], [4, 5], [4, 3]],
} as const;

// The Hanging Gardens of Babylon (decision 56, IDEAS 7): "tiered garden terraces with water running down them."
//
// A mud-brick city on a broad river. The river runs down the board from the back to the front and cuts it in two.
// East of it is the city: the blue glazed gate in the city wall at the front, the processional way straight north
// from it, flat-roofed houses behind. West of it are the canal and its palm groves at the front, and in the back
// corner the garden's mound, terrace on terrace, with the palace beside it and Her on the top.
//
// Three levels to build on, rising towards the back corner so that every wall faces the camera and hides nothing:
//   the river banks (1), which are the city, the canal side and the strip below the palace,
//   the lower terrace (3), an L round the upper one,
//   the upper terrace (5), where She stands. The river and the canal lie half a unit below their banks (0).
//
// The road:
//   in at the gate → north up the processional way → west and north through the houses → west over the river on
//   the bridge of stone piers → south down the bank, over the canal's mouth on a plank bridge → west along the
//   canal's south bank → round the palm grove by the front → north up the west edge, past the canal's head →
//   east along the canal's north bank → north up the ramp on to the lower terrace → west along it → up the second
//   ramp → east along the upper terrace to Her.
//
// So the road meets itself twice without ever crossing: either side of the canal, two tiles apart, and on the two
// terraces, one above the other. A tower on the canal's bank or on the lower terrace sees both passes. The garden's
// stream comes down the mound in one line (x = 4) and crosses the road three times on its way to the canal; a
// second runnel from the palace's spout crosses it once on the river bank. Those four fords are where the stage
// event happens (WATERING).
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssssssssssss~~~sssssss ', //  0  the back rim: the garden's back wall, the palace, the head of the river
  ' ssssssHsss..~~~.sssssss', //  1  Her terraces stand on (3..5, 0..2); the palace on (7..9, 1..2)
  ' ssssMHsss...~~~..s..sss', //  2  Her at (5, 2)
  ' HPPPPHHHHs..~~~s...ssss', //  3  the upper terrace's road; the ford at (4, 3)
  ' sPHsHHHHs...~~~...s.sss', //  4  the second ramp (2, 4); the stream's basin (4, 4)
  ' sPPPPPPPH..P~~~PP....ss', //  5  the lower terrace's road, the ford at (4, 5); the bridge of piers (16, 5) to (12, 5)
  ' ssHsHHHPsssP~~~.P..s..s', //  6  the terrace's front edge; the palace spout's runnel and its ford at (12, 6)
  ' s..s...P...P~~~sP....ss', //  7  the first ramp (8, 7); the stream's lower basin (4, 7)
  ' s..s...P...P~~~.PPPP..s', //  8
  ' s.PPPPPP...P~~~..s.P..s', //  9  the canal's north bank, the ford at (4, 9); the plank bridge springs from (12, 9)
  ' ssP~~~~~~~~~~~~....P.ss', // 10  the canal, from its head at (4, 10) to the river
  ' ssP...PPPPPP~~~s..sPs.s', // 11  the canal's south bank; the lion wall beside the processional way
  ' s.P.s.P..s..~~~s..sPs.s', // 12  the palm grove inside the road's loop
  ' ssPPPPPs..ss~~~s...P..s', // 13
  '  sssssssssss~~~ssssEsss', // 14  the front rim: reeds, and the city wall with the gate in it at (20, 14)
];
// Heights in half units, written out in full.
const elevation = [
  ' 5555553331110001111111 ',
  ' 55555533311100011111111',
  ' 55555533311100011111111',
  ' 55555533311100011111111',
  ' 34333333311100011111111',
  ' 33333333311100011111111',
  ' 33333333311100011111111',
  ' 11111112111100011111111',
  ' 11111111111100011111111',
  ' 11111111111100011111111',
  ' 11100000000000011111111',
  ' 11111111111100011111111',
  ' 11111111111100011111111',
  ' 11111111111100011111111',
  '  1111111111100011111111',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery ground or water, never on build ground or the road. `n` picks a variant or a length.
const scenery: SceneryItem[] = [
  // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
  S('terraces', 5, 2),
  S('waterworks', 5, 2),
  S('banks', 5, 2),
  // The gate in the city wall, and the wall either side of it and up the east edge.
  S('gate', 19, 14),
  S('cityWall', 17, 14, 1, 3),
  S('cityWall', 22.5, 14, 1, 2),
  S('cityWallEast', 23, 7, 1, 13),
  // The processional way: the wall of striding lions on its west side, where the camera sees them, and a low kerb
  // with a brazier and a potted palm on the east.
  S('lionWall', 19, 11.5, 1, 2),
  S('brazier', 21, 11),
  S('potPalm', 21, 12),
  // The city: flat-roofed houses of mud brick, most of them at the back and along the east wall.
  S('house', 17, 1, 1, 0), S('house', 18, 1, 0.9, 1), S('house', 19, 1, 1, 2), S('house', 20, 1, 0.85, 3), S('house', 21, 1, 1, 1), S('house', 22, 1, 0.9, 0),
  S('house', 18, 2, 1, 3), S('house', 21, 2, 0.9, 2), S('house', 22, 2, 1, 1),
  S('house', 20, 3, 0.95, 0), S('house', 21, 3, 1, 3), S('house', 22, 3, 0.85, 2),
  S('house', 19, 4, 0.9, 1), S('house', 21, 4, 0.9, 0), S('palm', 22, 4, 1, 1),
  S('house', 22, 5, 1, 3),
  S('house', 20, 6, 0.9, 1), S('house', 22, 7, 0.9, 0),
  S('house', 18, 9, 0.8, 2), S('palm', 22, 10, 0.9, 0), S('jars', 22.2, 10.3),
  // The east quay: reeds, a shaduf dipping into the river, water jars.
  S('palm', 16, 3, 0.9, 2), S('jars', 16, 7), S('shaduf', 16, 11), S('reedBed', 16, 12, 1, 0), S('reedBed', 16, 13, 1, 1),
  // Afloat: reed boats on the river, each keeping its own tile.
  S('boat', 14, 2, 1, 0, 0.2), S('boat', 14.2, 8, 1, 1, -0.15), S('boat', 13.8, 12.6, 1, 0, 0.1),
  // The palace beside the gardens: one long crenellated block with a band of glazed brick, and palms at its foot.
  S('palace', 8, 1.5),
  S('palm', 10, 1, 1.1, 0), S('palm', 10, 3, 0.9, 1),
  // The upper terrace, behind and beside Her: the garden's biggest trees.
  S('tree', 1, 1, 1.15, 0), S('palm', 2, 1, 1.1, 2), S('tree', 2, 2, 0.9, 1), S('shrubs', 1, 2, 1, 0),
  // The back rim: the garden's back wall with trees over it, the head of the river, more houses.
  S('tree', 1, 0, 1, 2), S('palm', 2, 0, 1.2, 0), S('palm', 7, 0, 1, 1), S('tree', 9, 0, 0.9, 0),
  S('palm', 10, 0, 1, 2), S('shrubs', 11, 0, 1, 1), S('reedBed', 12, 0, 1, 0),
  S('house', 16, 0, 0.9, 1), S('house', 17, 0, 1, 2), S('palm', 18, 0, 1, 0), S('house', 19, 0, 1, 0), S('house', 20, 0, 0.9, 3), S('house', 21, 0, 1, 1), S('palm', 22, 0, 0.9, 1),
  // The lower terrace: trees against the wall of the upper one, shrubs along the west edge.
  S('tree', 9, 4, 0.95, 2), S('shrubs', 1, 4, 1, 1), S('tree', 1, 5, 0.9, 0), S('shrubs', 1, 6, 1, 0), S('shrubs', 2, 6, 1, 1),
  // The west edge and the palm grove: date palms all the way down to the front.
  S('palm', 1, 7, 1, 0), S('palm', 1, 8, 1.1, 1), S('palm', 1, 9, 0.9, 2), S('palm', 1, 10, 1, 0), S('palm', 2, 10, 0.9, 1),
  S('palm', 1, 11, 1.1, 2), S('palm', 2, 11, 1, 0), S('palm', 1, 12, 0.9, 1), S('palm', 1, 13, 1, 2), S('shrubs', 2, 13, 1, 0),
  S('palmGrove', 5, 12),
  S('palm', 10, 12, 0.9, 1), S('jars', 10.25, 12.3),
  // The river's west bank at the front: reeds and a landing.
  S('reedBed', 8, 13, 1, 1), S('reedBed', 11, 13, 1, 0), S('landing', 12, 13),
  // The front rim: reeds and low palms. Mostly reeds.
  S('reedBed', 2, 14, 1, 0), S('palm', 3, 14, 0.7, 1), S('reedBed', 5, 14, 1, 1), S('shrubs', 6, 14, 1, 0), S('reedBed', 8, 14, 1, 0),
  S('palm', 10, 14, 0.7, 2), S('reedBed', 11, 14, 1, 1), S('reedBed', 12, 14, 1, 0),
];

/**
 * India's counts, with the groups a little closer together: the road is the longest of its tier, and a wave is as
 * long as its last walker's walk. Eight Brutes (the striding lions) in all, three in wave 7 and five in wave 9: the
 * Naive bot lets every one of them through at two lives each, so their number is what decides its Medium.
 */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
  {
    groups: [
      { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 16, delay: 9 }, { unit: 'flyer', count: 6, delay: 16 },
      { unit: 'runner', count: 26, delay: 19 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 24, delay: 0 }, { unit: 'flyer', count: 13, delay: 6 }, { unit: 'shieldbearer', count: 5, delay: 11 },
      { unit: 'soldier', count: 22, delay: 14 },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 22, delay: 5 }, { unit: 'runner', count: 14, delay: 16 },
      { unit: 'runner', count: 28, delay: 22 },
    ],
  },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 20, delay: 15 }] },
  {
    groups: [
      { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 22, delay: 16 },
      { unit: 'soldier', count: 22, delay: 24 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 16 },
      { unit: 'flyer', count: 22, delay: 28 },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 9, delay: 10 },
      { unit: 'soldier', count: 20, delay: 16 }, { unit: 'soldier', count: 20, delay: 26 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 14, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
      { unit: 'runner', count: 24, delay: 18 }, { unit: 'flyer', count: 16, delay: 24 }, { unit: 'runner', count: 24, delay: 30 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 14, delay: 9 }, { unit: 'runner', count: 14, delay: 28 }] },
];

export const babylon: BonusWorldDef = {
  id: 'babylon',
  palette: {
    // Six hues: mud brick, the gate's glazed blue, garden green, the river's silty green, gold, and the lime wash
    // of the road and the gate's pale bands. The big surfaces are brick and lime; blue is for the gate, the
    // palace's one band and whatever has stepped down from them, so that the gate is known across the board.
    colors: { brick: '#CFA273', glaze: '#1F4F9E', leaf: '#4F8F4A', river: '#5E9C96', gold: '#E2B23C', lime: '#F4E8CB' },
    sky: ['#7DB6D6', '#BFD8D2', '#F3DFB2'],
    // The road is the palest thing on the ground; the terraces' beds (the high ground) are the garden's green.
    ground: '#DDBC8E', path: '#F4E8CB', high: '#86B565', cliff: '#B8875A', water: '#5E9C96', waterDeep: '#3F7C7C',
    accent: '#E2B23C', enemy: '#2B57A0', enemyTrim: '#E2B23C',
  },
  map: {
    terrain,
    elevation,
    // 60 tiles of walking and fourteen corners; no straight longer than six.
    routes: {
      procession: [
        [20, 14], [20, 8], [17, 8], [17, 5], [12, 5], [12, 11], [7, 11], [7, 13], [3, 13], [3, 9], [8, 9], [8, 5], [2, 5], [2, 3], [5, 3], [5, 2],
      ],
    },
    bridges: [
      // The river bridge: a flat deck on stone piers, as wide as the river.
      { from: [16, 5], to: [12, 5], style: 'piers' },
      // A plank over the canal's mouth.
      { from: [12, 9], to: [12, 11], style: 'plank' },
    ],
    // Flyers cut the corners but keep to ground the road also crosses: up the way, over the bridge, across the
    // canal's bend and up the mound, passing over the lower terrace's ford on the way (and staying dry).
    airRoutes: { procession: [[20, 14], [19.6, 10.5], [17.4, 6.6], [13.5, 5.6], [10.6, 8], [7.8, 7.4], [4.6, 4.9], [5, 2]] },
    scenery,
    shiftSite: { x: 4, z: 7, kind: 'sluice', note: 'A second sluice could send the stream down the east face between waves, and move the fords with it.' },
  },
  miniBoss: {
    id: 'gateBull', defence: 'armour', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: true,
    // He deals with whatever stands closest: the nearest tower within `range` is tossed and lies askew for `stun` seconds.
    // Past shoving, as the dragon is: on the bridge of piers the Competent bot held either of them until the run timed out.
    abilities: [{ type: 'hornToss', every: 11, telegraph: 1.5, params: { range: 3, stun: 4, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'gateDragon', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // The long neck reaches what thought it was out of reach: the furthest tower within `range` is picked as the
      // neck draws back, and bitten when it strikes; it works at `rate` of its pace for `duration` seconds.
      { type: 'longNeck', every: 13, telegraph: 1.8, params: { range: 5, rate: 0.5, duration: 6, halt: 1 } },
      // Two thirds of its health gone, and again at one third: the next animals in the row step down from the wall.
      { type: 'stepDown', atHp: [0.66, 0.33], telegraph: 1.2, params: { role: 2, count: 3, halt: 1 } },
    ],
  },
  // Fired in a kiln and stood in this sun ever since. Mud brick and water have never got on.
  shrugsOff: 'sun',
  fears: 'tide',
  music: { key: 'D', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 52 },
  eggs: [
    // One bucket has come off the chain and is lying where it fell.
    { id: 'babylon.bucket', spots: [{ x: 2.2, y: 2.52, z: 2.3 }, { x: 10.3, y: 0.52, z: 11.75 }, { x: 16.25, y: 0.52, z: 13.3 }] },
    // The head gardener's tally of the palms, on a clay tablet, left where the counting stopped.
    { id: 'babylon.tally', spots: [{ x: 5.3, y: 0.52, z: 12.3 }, { x: 22.2, y: 0.52, z: 9.7 }, { x: 8.25, y: 0.52, z: 13.3 }] },
    // A glazed brick with one gold paw on it. Somewhere a lion is standing on three.
    { id: 'babylon.paw', spots: [{ x: 19.3, y: 0.52, z: 12.42 }, { x: 9, y: 0.52, z: 14.2 }, { x: 4, y: 0.52, z: 14.2 }] },
  ],
  unlocks: [],
  stageEvent: 'theWatering',
  waves,
};
