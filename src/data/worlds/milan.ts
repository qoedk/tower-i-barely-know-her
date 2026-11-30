import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. Fashion week keeps time with the wave being fought: counted from the wave's first
 * spawn the road is a road for `calm` seconds, the runway lights warm up for `warn`, and they are on for `lights`,
 * and so on until the wave is cleared. While they are on, everybody on foot struts: `strut` of their own pace, and
 * nothing slows them or hurries them. They can still be stopped dead.
 */
export const FASHION = {
  /** The first wave is fought with the lights off, so the city is learnt before the show starts. */
  fromWave: 2,
  calm: 20,
  warn: 4,
  lights: 9,
  /** Share of their own pace at which they walk while the lights are on. */
  strut: 0.85,
};

/**
 * The arcade's cross, in tiles along the road: the same tile, (15, 6), on the way north under the glass and again,
 * much later, on the way east to the cathedral. The serpent's `theCross` ability reads both.
 */
export const CROSS = { first: 13, second: 57 };

/** Where the orange tram runs (the art's `animate` reads this): up and down column `x` past the cathedral square. */
export const TRAM_LINE = { x: 21, from: 5, to: 10 };

// Milan (docs/WORLDS.md, "The cities"; decisions 25 and 50). The board is the city with north at the top of the
// page: the cathedral east of the middle with its square in front of it, the glass arcade on the square's west
// side, the red-brick castle to the north-west with the park behind it, the stadium out on the western edge, the
// canals of the Navigli along the south, and a tower block with trees on its balconies on the northern skyline.
//
//   the south bank of the canal → over the iron footbridge → up to the arcade and north through it, under the
//   glass → along the back street, down the castle's east wall and past its gate → south, UNDER the stadium's
//   high walk → round the foot of the ramp tower and up it, three sides and three flights → the high walk, over
//   its own way in → down the stair → the tram street → north again → east through the arcade, across its own
//   earlier road where the two vaults meet → the cathedral square → Her.
//
// So the road meets itself twice: on the level, at the cross of the arcade, and over and under at the stadium.
// Two levels and the stairs between them: the city and its water (0), and the stadium's podium with the top of
// the ramp (3). The footbridge's two heads and the cathedral's platform are a step up (1). The ground only ever
// falls towards the camera, except on the ramp and the stairs, which are road themselves.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssssssssssssssssssssss ', //  0  the park behind the castle; the tower block with trees at (13..14, 0)
  ' sssss...ssss...sssssss ', //  1  the stadium, (1..4, 1..6), on its podium; the castle, (9..12, 1..3)
  ' sssss..sssssPPPsssssss ', //  2  the back street; the cathedral's nave, (18..20, 1..3)
  ' sssss...ssssP.P.sssss. ', //  3
  ' ssssH.PPPPPPP.P..sMs.s ', //  4  the road past the castle's gate; Her at (19, 4), her front to the square
  ' ssssH.P..s...sPs..P.ss ', //  5  the arcade's four corners at (14, 5), (16, 5), (14, 7), (16, 7)
  ' ssssH.Ps...sPPPPPPP.ss ', //  6  the arcade's cross at (15, 6); the square; the tram's rails on column 21
  ' ssPPPsPsP...PsPs..s.s  ', //  7  the high walk from (5, 7) to (9, 7), over the road at (7, 7)
  ' ssPs..P.P...P.P.s..ss  ', //  8  the ramp tower at (4, 8), the road round three sides of it
  '  sPPPPP.P.s.P.PPPs.ss  ', //  9  the stair down from the high walk on column 9
  '  ss.....PPPPP.s.P.s.s  ', // 10  the tram street
  '   ssss.........sPs..   ', // 11  the houses of the canal side, (3..6, 11); the footbridge's north head at (17, 11)
  '     ~~~~~~~~~~~~~~~~~  ', // 12  the canal, two tiles wide,
  '     ~~~~~~~~~~~~~~~~~  ', // 13  with the footbridge over it on column 17
  '      ~~~~~~....sPPPEs  ', // 14  the basin at its west end; the south bank, and the landing at (20, 14)
];

// Heights in half units, written out in full. 3 is the stadium's podium; 0 the city and its water.
const elevation = [
  ' 3333300000000000000000 ',
  ' 3333300000000000011100 ',
  ' 3333300000000000011100 ',
  ' 3333300000000000011100 ',
  ' 3333300000000000011100 ', // (18..20, 1..4): the cathedral's platform, a step up from the square
  ' 3333300000000000000000 ',
  ' 3333300000000000000000 ',
  ' 333330003000000000000  ', // (3..5, 7): the top of the ramp; (9, 7): the head of the stair
  ' 333000002000000000000  ', // (4, 8): the tower's own foot
  '  22100001000000000000  ', // (3, 9) and (4, 9): the ramp's first two flights; (9, 9): the stair
  '  00000000000000000000  ',
  '   000000000000001000   ', // (17, 11): the footbridge's north head
  '     00000000000000000  ',
  '     00000000000000000  ',
  '      0000000000010000  ', // (17, 14): its south head
];

export const milan: WorldDef = {
  id: 'milan',
  palette: {
    colors: { marble: '#F2EDE6', brick: '#B5553C', tram: '#E98A2C', canal: '#4F9189', leaf: '#6F9272', iron: '#2E3138' },
    sky: ['#B4C4D1', '#DEDFDC', '#F3EADF'],
    ground: '#DDD8CE', path: '#CFA680', high: '#F4F0E8', cliff: '#B3ABA1', water: '#5A9A93', waterDeep: '#3B7770',
    accent: '#E98A2C', enemy: '#4B4458', enemyTrim: '#E98A2C',
  },
  map: {
    terrain,
    elevation,
    routes: {
      navigli: [
        [20, 14], [17, 14], [17, 9], [15, 9], [15, 2], [13, 2], [13, 4], [7, 4], [7, 9], [3, 9], [3, 7], [9, 7], [9, 10], [13, 10], [13, 6], [19, 6],
        [19, 4],
      ],
    },
    // The pigeons cut every corner: over the canal, the tram street, the castle's gate and the arcade's dome.
    airRoutes: { navigli: [[20, 14], [14, 11.5], [9.5, 8.5], [10.5, 5], [15, 5.5], [19, 4]] },
    bridges: [
      // The stadium's high walk: from the top of the ramp, over the road it came in by, to the head of a stair.
      { from: [5, 7], to: [9, 7], style: 'walk' },
      // The iron footbridge over the canal.
      { from: [17, 14], to: [17, 11], style: 'iron' },
    ],
    // Water nothing floats on: two barges moored along the canal.
    reefs: [[18, 13], [10, 12]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'paving', x: 19, z: 4, rot: 0, scale: 1 },
      { type: 'quays', x: 19, z: 4, rot: 0, scale: 1 },
      { type: 'rails', x: 19, z: 4, rot: 0, scale: 1 },
      { type: 'barges', x: 19, z: 4, rot: 0, scale: 1 },
      // The stadium on its podium, the ramp tower the road winds round, and the girder between them.
      { type: 'stadium', x: 2.5, z: 3.5, rot: 0, scale: 1 },
      { type: 'rampTower', x: 4, z: 8, rot: 0, scale: 1 },
      { type: 'turnstile', x: 1, z: 7, rot: 0, scale: 1 },
      { type: 'floodlight', x: 2, z: 8, rot: 0, scale: 1 },
      { type: 'kiosk', x: 2, z: 9, rot: 0, scale: 1 },
      { type: 'plane', x: 2, z: 10, rot: 0, scale: 0.9 },
      { type: 'scooters', x: 3, z: 10, rot: 0, scale: 1 },
      { type: 'pier', x: 6, z: 7, rot: 0, scale: 1 },
      { type: 'pier', x: 8, z: 7, rot: 0, scale: 1 },
      { type: 'plane', x: 8, z: 6, rot: 0, scale: 0.7 },
      // The park behind the castle and the castle itself: red brick, round corner towers and the tall gate tower.
      { type: 'plane', x: 7, z: 0, rot: 0, scale: 1 },
      { type: 'plane', x: 8, z: 0, rot: 0, scale: 0.85 },
      { type: 'plane', x: 9, z: 0, rot: 0, scale: 1 },
      { type: 'plane', x: 10, z: 0, rot: 0, scale: 0.9 },
      { type: 'plane', x: 11, z: 0, rot: 0, scale: 1 },
      { type: 'plane', x: 12, z: 0, rot: 0, scale: 0.85 },
      { type: 'plane', x: 6, z: 0, rot: 0, scale: 0.9 },
      { type: 'castle', x: 10.5, z: 2, rot: 0, scale: 1 },
      { type: 'plane', x: 8, z: 2, rot: 0, scale: 0.8 },
      { type: 'fountain', x: 10, z: 5, rot: 0, scale: 1 },
      // The northern skyline: the tower block with trees on its balconies, and its shorter twin.
      { type: 'bosco', x: 14, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'bosco', x: 13, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'plane', x: 15, z: 0, rot: 0, scale: 0.9 },
      { type: 'plane', x: 16, z: 0, rot: 0, scale: 1 },
      { type: 'palazzo', x: 16, z: 1, rot: 0, scale: 1, n: 0 },
      { type: 'palazzo', x: 16, z: 2, rot: 0, scale: 1, n: 1 },
      { type: 'plane', x: 17, z: 0, rot: 0, scale: 0.8 },
      { type: 'lamp', x: 17, z: 3, rot: 0, scale: 1 },
      // The glass arcade: four corner blocks, the two vaults in iron and the dome where they meet.
      { type: 'arcade', x: 14, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'arcade', x: 16, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'arcade', x: 14, z: 7, rot: 0, scale: 1, n: 2 },
      { type: 'arcade', x: 16, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'tables', x: 12, z: 6, rot: 0, scale: 1 },
      // The cathedral square and the east side: lamps, pigeons, the tram's stop and the palace with the long front.
      { type: 'pigeons', x: 19, z: 7, rot: 0, scale: 1 },
      { type: 'lamp', x: 17, z: 8, rot: 0, scale: 1 },
      { type: 'stop', x: 20, z: 8, rot: 0, scale: 1 },
      { type: 'plane', x: 18, z: 9, rot: 0, scale: 0.8 },
      { type: 'palazzo', x: 22, z: 4, rot: 0, scale: 1, n: 2 },
      { type: 'palazzo', x: 22, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'palazzo', x: 22, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'plane', x: 21, z: 0, rot: 0, scale: 0.9 },
      { type: 'plane', x: 22, z: 0, rot: 0, scale: 1 },
      { type: 'plane', x: 21, z: 1, rot: 0, scale: 0.8 },
      { type: 'hedge', x: 21, z: 2, rot: 0, scale: 1 },
      { type: 'plane', x: 22, z: 1, rot: 0, scale: 0.9 },
      { type: 'hedge', x: 22, z: 2, rot: 0, scale: 1 },
      { type: 'plane', x: 20, z: 9, rot: 0, scale: 0.9 },
      { type: 'scooters', x: 19, z: 10, rot: 0, scale: 1 },
      // The tram street and the canal side: plane trees, café tables, the painted houses with their long balconies.
      { type: 'plane', x: 11, z: 9, rot: 0, scale: 0.8 },
      { type: 'tables', x: 15, z: 10, rot: 0, scale: 1 },
      { type: 'lamp', x: 16, z: 11, rot: 0, scale: 1 },
      { type: 'tables', x: 18, z: 11, rot: 0, scale: 1 },
      { type: 'ringhiera', x: 3, z: 11, rot: 0, scale: 1, n: 0 },
      { type: 'ringhiera', x: 4, z: 11, rot: 0, scale: 1, n: 1 },
      { type: 'ringhiera', x: 5, z: 11, rot: 0, scale: 1, n: 2 },
      { type: 'ringhiera', x: 6, z: 11, rot: 0, scale: 1, n: 3 },
      // The south bank: low things only, it is in front of everything.
      { type: 'scooters', x: 16, z: 14, rot: 0, scale: 1 },
      { type: 'crates', x: 21, z: 14, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 17, z: 12, kind: 'swingBridge', note: 'The footbridge could swing aside for a barge and send the march round by the basin.' },
  },
  miniBoss: {
    id: 'runawayTram', defence: 'armour', healthMul: 1, speedMul: 1.05, immuneFrost: false, immuneKnockback: true,
    // It rings its bell, stops, and whoever is near gets on. They ride in the dry until it is wrecked or it gets there.
    abilities: [{ type: 'allAboard', every: 9, telegraph: 2, params: { count: 4, seats: 12, range: 2.2, terminus: 2, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'oldSerpent', defence: 'ward', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // It is not fussy about whose side they are on: the nearest walker goes down whole and its wounds close.
      { type: 'swallow', every: 9, telegraph: 1.5, params: { range: 2.5, heal: 0.04 } },
      // At the arcade's cross it stops to taste the air, and what it does next depends on whether it is left in peace.
      { type: 'theCross', telegraph: 0, params: { first: CROSS.first, second: CROSS.second, pause: 3, harm: 0.05 } },
    ],
  },
  shrugsOff: 'storm',
  fears: 'frost',
  music: { key: 'F', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 62 },
  eggs: [
    // A bracelet of beads on elastic, of the kind traded at the stadium gate: on the pitch, by the turnstile, by the kiosk.
    { id: 'milan.bracelet', spots: [{ x: 2.9, y: 1.56, z: 4.75 }, { x: 1.3, y: 1.55, z: 7.32 }, { x: 2.34, y: 1.05, z: 9.36 }] },
    // The hollow in the mosaic where heels are turned for luck: a piece of the floor with the bull on it.
    { id: 'milan.heel', spots: [{ x: 16.34, y: 0.2, z: 7.34 }, { x: 19.3, y: 0.05, z: 7.34 }, { x: 15.34, y: 0.05, z: 10.36 }] },
    // A panettone in its box, left where somebody meant to come back for it: on the castle's corner tower, at the tram stop, by the footbridge.
    { id: 'milan.panettone', spots: [{ x: 12.26, y: 1.34, z: 3.26 }, { x: 20.36, y: 0.05, z: 8.38 }, { x: 16.36, y: 0.05, z: 11.38 }] },
  ],
  unlocks: [],
  stageEvent: 'fashionWeek',
  // Copenhagen's march, a little heavier on foot. At wave 5 the soldiers go first and the runners last, so that
  // the tram has somebody ahead of it to pick up and somebody behind to catch it up.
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
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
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
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 7 }, { unit: 'runner', count: 18, delay: 28 },
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
