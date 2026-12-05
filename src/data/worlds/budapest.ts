import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The bath-house stands in the park at the north-east corner of Pest with its pool in
 * front of it, and the road in from the park gate goes round two sides of the pool. The steam keeps time with the
 * wave being fought: counted from the wave's first spawn the air is clear for `calm` seconds, the vents are heard
 * for `warn`, and the steam then lies on the road for `hang`, and so on until the wave is cleared. Whoever is on
 * foot inside it is hard to see and in no hurry: towers do `taken` of their harm to them and they walk `slow`
 * slower. They come out damp: Soaked for `damp` seconds, which is when Storm does half as much again.
 */
export const STEAM = {
  /** The first wave is fought in clear air, so the city is learnt before the weather joins in. */
  fromWave: 2,
  calm: 18,
  warn: 4,
  hang: 10,
  /** Share of a tower's harm that reaches somebody in the steam. */
  taken: 0.5,
  /** Share of their speed that those in the steam give up. */
  slow: 0.3,
  /** Seconds they stay Soaked after walking out of it, or after it lifts. */
  damp: 5,
  /** The stretch of road it lies on, in tiles along it from the park gate: (21, 5) round the pool to (17, 3). */
  from: 2,
  to: 8,
};

// Budapest (.claude/rules/worlds-and-maps.md, "Real cities"; decisions 25 and 50). The board is the city with north at the top of the
// page, as on any map of it: the Danube down the middle, three tiles wide; hilly Buda on the west bank, rising in
// terraces to the castle hill along the western edge; flat Pest on the east. Margaret Bridge crosses in the north
// with the tip of its island above it, the Chain Bridge in the south, and the Parliament stands on the Pest bank
// between the two. The bath-house and its pool are in the park in Pest's north-east corner.
//
//   the park gate → round two sides of the pool → west along the boulevard → up the bridgehead's steps and over
//   Margaret Bridge → up the castle hill in steps, under the Fisherman's Bastion → round the hilltop → down the
//   hill in steps, past the castle → over the Chain Bridge, above the quay and the tram → down the bridgehead's
//   steps and round a block of Pest → north along the quay, under the Chain Bridge → in to the square and up the
//   great stair along her front to the door under the dome.
//
// So the road is the owner's second sketch laid on its side: a staircase up and a staircase down that meet in a
// point at the hilltop, and then a long loop to the tower. It crosses the river twice by its bridges and passes
// under its own second bridge on the quay. Three levels: Pest, the quays and the river (0); the Buda bank and both
// bridge decks (3); the hilltop and Her (5), with the hillside as one terrace between. The ground only ever falls
// towards the camera, so nothing stands in front of the road but the two Pest bridgeheads, their steps, and Her.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'sssss..s..~s~sssssssssss', //  0  the Bastion, (2..3, 0..2); the island's tip; the boulevard's tall houses; the bath-house behind its pool
  'ssss....H.~.~s.....sssss', //  1
  'ssss...PPP~~~P.....sssss', //  2  Margaret Bridge, from (9, 2) to (13, 2)
  'sssH.PPP..~~~PPPPPPP~~~s', //  3  the boulevard; the pool, (20..22, 3..4)
  's..PPP...s~~~sss...P~~~s', //  4
  'sPPP....s.~~~.sss..PPPPE', //  5  the park gate at (23, 5)
  'sPH..Hs...~~~.ssss...s.s', //  6  Her north wing, (16, 5..6)
  'sPPP...H.s~~~.ssMP.....s', //  7  Her at (16, 7); the head of her stair at (17, 7)
  'ss.PPP....~~~.sssP...s.s', //  8  her south wing, (16, 8), and the stair along its front
  'sss..PPP..~~~PPPPP.....s', //  9  the castle, (0..2, 9..13); the quay turns in to the foot of her stair
  'sss...HPPP~~~Ps.s....s.s', // 10  the tram's rails down column 14
  'ssss.....P~~~PsP......ss', // 11  the Chain Bridge, from (9, 11) to (15, 11), over the quay at (13, 11)
  'ssssssssss~~~PsPPPPPP..s', // 12  the funicular, (3..8, 12)
  'ssss.s....~~~Ps..s..P.ss', // 13
  '    ..s.s.~~~Ps.....P.s ', // 14
  '      ssss~~~PPPPPPPPs  ', // 15  the south quay
];

// Heights in half units, written out in full. Buda falls to the river in terraces: 5 on the hilltop (x up to 3),
// 4 on the hillside and 3 on the bank. Pest is 0 but for the two bridgeheads (3) with the steps down from each,
// and Her: she stands as high as the hilltop across the water (the monument is always on the highest ground),
// on her own middle block, with a wing at 3 either side and the great stair climbing her front from the square.
const elevation = [
  '555544443300000000000000',
  '555544443300000000000000',
  '555544443300030000000000', // (13, 2): the head of Margaret Bridge
  '555544443300021000000000', // (13, 3) and (14, 3): its steps
  '555544443300000000000000',
  '555544443300000000000000',
  '555544443300000030000000', // (16, 6): her north wing
  '555544443300000054000000', // (16, 7): Her, as high as the hilltop; (17, 7): the head of her stair
  '555544443300000033000000', // (16, 8): her south wing; (17, 8): the stair
  '555544443300000012000000', // (16, 9) and (17, 9): the foot of the stair
  '555544443300000000000000',
  '555544443300000300000000', // (15, 11): the head of the Chain Bridge
  '555544443300000210000000', // (15, 12) and (16, 12): its steps
  '555544443300000000000000',
  '    44443300000000000000',
  '      443300000000000000',
];

export const budapest: WorldDef = {
  id: 'budapest',
  palette: {
    colors: { limestone: '#EFE8D6', garnet: '#8F3D30', ochre: '#EBBE48', danube: '#5C8C9E', iron: '#39424A', linden: '#7A9A68' },
    sky: ['#AFC3D2', '#E3DCCD', '#F5E6C9'],
    ground: '#E0DAC6', path: '#CFA273', high: '#F6F1E2', cliff: '#A3A68C', water: '#6C9BAA', waterDeep: '#4A7A8C',
    accent: '#8F3D30', enemy: '#5B4B6E', enemyTrim: '#EBBE48',
  },
  map: {
    terrain,
    elevation,
    routes: {
      park: [
        [23, 5], [19, 5], [19, 3], [13, 3], [13, 2], [7, 2], [7, 3], [5, 3], [5, 4], [3, 4], [3, 5], [1, 5], [1, 7], [3, 7], [3, 8], [5, 8], [5, 9],
        [7, 9], [7, 10], [9, 10], [9, 11], [15, 11], [15, 12], [20, 12], [20, 15], [13, 15], [13, 9], [17, 9], [17, 7], [16, 7],
      ],
    },
    // The ravens cut every corner: over the Parliament's roof, the Bastion, the castle hill and the Chain Bridge.
    airRoutes: { park: [[23, 5], [18, 3.5], [11, 3], [5, 6], [9.5, 10], [15, 9.5], [16, 7]] },
    bridges: [
      { from: [13, 2], to: [9, 2], style: 'margaret' },
      // The Chain Bridge: over the river, the quay road and the tram.
      { from: [9, 11], to: [15, 11], style: 'chain' },
    ],
    // Water nothing floats on: the landing stage in the lee of Margaret Bridge's head, and where the gulls sit.
    reefs: [[12, 1], [10, 7], [12, 15]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'embankments', x: 16, z: 7, rot: 0, scale: 1 },
      { type: 'rails', x: 16, z: 7, rot: 0, scale: 1 },
      { type: 'poolside', x: 16, z: 7, rot: 0, scale: 1 },
      { type: 'gulls', x: 16, z: 7, rot: 0, scale: 1 },
      // The hilltop: the Bastion's seven turrets over the northern stair, the castle over the southern one.
      { type: 'bastion', x: 2.5, z: 1, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 1, z: 0, rot: 0, scale: 0.9 },
      { type: 'tree', x: 0, z: 1, rot: 0, scale: 0.85 },
      { type: 'tree', x: 0, z: 2, rot: 0, scale: 1 },
      { type: 'well', x: 1, z: 2, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 3, rot: 0, scale: 0.9 },
      { type: 'tree', x: 1, z: 3, rot: 0, scale: 0.8 },
      { type: 'lamp', x: 2, z: 3, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 4, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 5, rot: 0, scale: 0.9 },
      { type: 'tree', x: 0, z: 6, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 7, rot: 0, scale: 0.85 },
      { type: 'tree', x: 0, z: 8, rot: 0, scale: 1 },
      { type: 'gate', x: 1, z: 8, rot: 0, scale: 1 },
      { type: 'castle', x: 1, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 13, rot: 0, scale: 0.9 },
      { type: 'tree', x: 3, z: 13, rot: 0, scale: 0.8 },
      // The hillside: vines and villas on the terraces, and the funicular's two cars on their slope.
      { type: 'tree', x: 4, z: 0, rot: 0, scale: 0.9 },
      { type: 'villa', x: 7, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'vines', x: 6, z: 6, rot: 0, scale: 1 },
      { type: 'villa', x: 8, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'tree', x: 9, z: 4, rot: 0, scale: 0.8 },
      { type: 'tree', x: 9, z: 7, rot: 0, scale: 0.85 },
      { type: 'funicular', x: 5.5, z: 12, rot: 0, scale: 1 },
      { type: 'lowerStation', x: 9, z: 12, rot: 0, scale: 1 },
      { type: 'vines', x: 5, z: 13, rot: 0, scale: 1 },
      { type: 'villa', x: 6, z: 14, rot: 0, scale: 1, n: 2 },
      { type: 'tree', x: 8, z: 14, rot: 0, scale: 0.8 },
      { type: 'tree', x: 6, z: 15, rot: 0, scale: 0.9 },
      { type: 'spring', x: 7, z: 15, rot: 0, scale: 1 },
      { type: 'tree', x: 8, z: 15, rot: 0, scale: 0.75 },
      { type: 'bench', x: 9, z: 15, rot: 0, scale: 1 },
      // The river: the tip of the island under its trees, a white boat at the Pest quay.
      { type: 'island', x: 11, z: 0, rot: 0, scale: 1 },
      { type: 'landing', x: 12, z: 1, rot: 0, scale: 1 },
      { type: 'riverboat', x: 12, z: 15, rot: 0, scale: 1 },
      // The boulevard along the northern edge: tall houses, and planes in front of them.
      { type: 'quayTree', x: 13, z: 0, rot: 0, scale: 0.9 },
      { type: 'house', x: 14, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 15, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 16, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 17, z: 0, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 18, z: 0, rot: 0, scale: 1, n: 4 },
      { type: 'tree', x: 13, z: 1, rot: 0, scale: 0.8 },
      // The park: the bath-house behind its pool, planes round it, the gate.
      { type: 'tree', x: 19, z: 0, rot: 0, scale: 1 },
      { type: 'baths', x: 21, z: 1.2, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 0, rot: 0, scale: 0.9 },
      { type: 'tree', x: 19, z: 1, rot: 0, scale: 0.85 },
      { type: 'chessTable', x: 19, z: 2, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 1, rot: 0, scale: 0.8 },
      { type: 'towels', x: 23, z: 2, rot: 0, scale: 1 },
      { type: 'loungers', x: 23, z: 3, rot: 0, scale: 1 },
      { type: 'loungers', x: 23, z: 4, rot: 0, scale: 1 },
      { type: 'parkGate', x: 23, z: 6, rot: 0, scale: 1 },
      // Her square and the lawn behind her.
      { type: 'tramStop', x: 14, z: 4, rot: 0, scale: 1 },
      { type: 'quayTree', x: 13, z: 4, rot: 0, scale: 0.7 },
      { type: 'lawn', x: 15, z: 4, rot: 0, scale: 1 },
      { type: 'lawn', x: 15, z: 5, rot: 0, scale: 1 },
      { type: 'lawn', x: 15, z: 6, rot: 0, scale: 1 },
      { type: 'flagstaff', x: 17, z: 6, rot: 0, scale: 1 },
      { type: 'lawn', x: 15, z: 7, rot: 0, scale: 1 },
      { type: 'lawn', x: 15, z: 8, rot: 0, scale: 1 },
      // Pest: low things only, it is in front of everything. Cafés, a market, a kiosk, planes kept small.
      { type: 'cafe', x: 21, z: 6, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 7, rot: 0, scale: 0.7 },
      { type: 'kiosk', x: 21, z: 8, rot: 0, scale: 1 },
      { type: 'lamp', x: 23, z: 8, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 9, rot: 0, scale: 0.75 },
      { type: 'stoneLion', x: 16, z: 10, rot: 0, scale: 1 },
      { type: 'cafe', x: 21, z: 10, rot: 0, scale: 1 },
      { type: 'lamp', x: 23, z: 10, rot: 0, scale: 1 },
      { type: 'tree', x: 22, z: 11, rot: 0, scale: 0.7 },
      { type: 'bench', x: 23, z: 11, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 12, rot: 0, scale: 0.7 },
      { type: 'market', x: 17, z: 13, rot: 0, scale: 1 },
      { type: 'tree', x: 22, z: 13, rot: 0, scale: 0.7 },
      { type: 'lamp', x: 23, z: 13, rot: 0, scale: 1 },
      { type: 'crates', x: 22, z: 14, rot: 0.4, scale: 1 },
      { type: 'bollards', x: 21, z: 15, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 11, z: 11, kind: 'chainBridge', note: 'The Chain Bridge could be closed for repainting and send the march round by a ferry.' },
  },
  miniBoss: {
    id: 'paprikaCart', defence: 'none', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: false,
    // Nobody is holding it. It gathers speed on every straight and loses it all at every corner; `ahead` tiles of
    // straight road in front of it is worth a warning.
    abilities: [{ type: 'runaway', telegraph: 0, params: { gain: 0.2, most: 2.2, ahead: 5 } }],
  },
  boss: {
    id: 'bridgeLion', defence: 'armour', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // Stopped, he is a statue again, and a statue is not much hurt.
      { type: 'statue', telegraph: 0, params: { taken: 0.25 } },
      // He sits as he sat on his plinth, and whoever is near him is behind a lion. Then he springs.
      { type: 'plinth', every: 14, telegraph: 1.5, params: { halt: 1, sit: 4, range: 3, guard: 0.5, tiles: 3, speedMul: 2.6 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'storm',
  music: { key: 'B', scale: [0, 2, 3, 6, 7, 8, 11], bpm: 54 },
  eggs: [
    // The tongue the sculptor is said to have forgotten. It turns up near one lion or another.
    { id: 'budapest.tongue', spots: [{ x: 13.72, y: 0.02, z: 10.28 }, { x: 2.3, y: 2.52, z: 13.3 }, { x: 11.3, y: 0.02, z: 0.3 }] },
    // A game of chess left standing on a float, for when its players come back out of the water.
    { id: 'budapest.chess', spots: [{ x: 12.3, y: -0.1, z: 1.3 }, { x: 12.2, y: -0.1, z: 15.3 }] },
    // A chimney cake, still warm, where somebody put it down for a moment.
    { id: 'budapest.cake', spots: [{ x: 23.3, y: 0.02, z: 2.34 }, { x: 1.34, y: 2.52, z: 2.36 }, { x: 22.3, y: 0.02, z: 14.36 }] },
  ],
  unlocks: [],
  stageEvent: 'bathSteam',
  // Copenhagen's march with a thinner opening and a heavier end: the first four waves meet whatever four or five
  // towers stand by then, and from wave 7 the Brutes come in numbers (see the row in src/data/balance.ts).
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 10, delay: 0 }, { unit: 'runner', count: 14, delay: 10 }, { unit: 'flyer', count: 3, delay: 20 },
        { unit: 'runner', count: 18, delay: 28 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 6, delay: 0 }, { unit: 'runner', count: 20, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 20, delay: 20 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 16, delay: 18 },
        { unit: 'runner', count: 22, delay: 30 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 24, delay: 16 }] },
    {
      groups: [
        { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 22, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'brute', count: 3, delay: 26 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 8, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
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
