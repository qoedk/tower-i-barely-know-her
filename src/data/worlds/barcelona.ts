import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. The Fire-Run comes down the Diagonal, the avenue that cuts across the grid in steps,
 * and keeps time with the wave being fought: counted from the wave's first spawn the street is quiet for `quiet`
 * seconds, the drums are heard for `warn`, and the sparks then fly for `burn`. Between waves there is no fire.
 */
export const FIRERUN = {
  /** The first wave is fought on a quiet street, so the city is learnt before the festa starts. */
  fromWave: 2,
  quiet: 17,
  warn: 4,
  burn: 9,
  /** Share of its full health that a walker under the sparks loses every second. */
  singe: 0.025,
  /**
   * The Diagonal: the stretch of the road the sparks fly over, as its first and last tile counted along the road
   * from the landing stage. Twelve tiles: from the foot of the west side, up the steps and the ramp, to the head of
   * the viaduct.
   */
  from: 39,
  to: 50,
};

// Barcelona (.claude/rules/worlds-and-maps.md, "Real cities"). The board is the city as it lies with the sea on the right: the grid
// of the Eixample in the middle, every block with its corners cut off and a courtyard inside; the hill with the
// mosaic terrace in the back corner on the left; the unfinished spires at the back on the right; the beach and the
// sea down the right-hand edge; and La Rambla along the front, running down to the column at the water. The island
// has one corner cut off too.
//
//   the landing stage → west up La Rambla → the little square at its head, and back east along the Gran Via,
//   beside the Rambla → north up the seafront, the beach on one hand → west along the top of the grid, under the
//   wall of the upper town → south down its west side, under the hill → north-east up the Diagonal, seven steps
//   across the blocks → up the ramp and over the viaduct, above the road walked along the top → the spires.
//
// So the road goes round the frame of the grid and then cuts across it, over itself once, and four of its
// stretches lie side by side with another. Three levels: the city (0), the upper town (3), and above that the
// hill and the podium She stands on (4). The only other heights are the two steps of the ramp (1 and 2).
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssssssssssssssssssss~~~', //  0  the back of the hill and of the upper town
  ' ssssHsssssssssPPMsss~~~', //  1  Her at (17, 1); the mosaic terrace at (1..3, 1..3)
  ' ssssHsHHHHHHHsPsssss~~~', //  2  the upper town's parapet: seven perches over the top road; the viaduct lands at (15, 2)
  ' ssssH.PPPPPPPPPPPPPs~~~', //  3  the top road, (7..19, 3); the hillside perches at (5, 1..3)
  ' ssss..P.....sss...P.~~~', //  4  the lizard's stair at (2, 4); the viaduct crosses (15, 4) and (15, 3)
  ' sssss.P.s..sPPP.s.P.~~~', //  5  the ramp, (13, 5) and (14, 5), and its head at (15, 5)
  '  sss..P..sPPP.....P.~~~', //  6  the Diagonal's steps
  '   sss.P.PPP..ss...Ps~~~', //  7
  '    ss.PPP....s....P.~~~', //  8  the foot of the Diagonal at (7, 8); the beach is column 20, the seafront road column 19
  '     s...s.s..s....P.~~~', //  9
  '         ss..PPPPPPPs~~~', // 10  the Gran Via, (13..19, 10)
  '          s.sP......s~~~', // 11  the square and its fountain at (12, 11); six tiles between two roads
  '          ss.PPPPPPPE~~~', // 12  La Rambla; the landing stage at (20, 12)
  '            s..s..s.s~~~', // 13  the old town; the column at (20, 13)
  '              ~~~~~~~~~~', // 14  the harbour
];

// Heights in half units, written out in full.
const elevation = [
  ' 44444333333333344440000',
  ' 44444333333333344440000', // (16, 1): the last step, up on to Her podium
  ' 44444333333333344440000',
  ' 44444000000000000000000',
  ' 00000000000000000000000',
  ' 00000000000012300000000', // the ramp's two steps, and its head at (15, 5), level with the upper town
  '  0000000000000000000000',
  '   000000000000000000000',
  '    00000000000000000000',
  '     0000000000000000000',
  '         000000000000000',
  '          00000000000000',
  '          00000000000000',
  '            000000000000',
  '              0000000000',
];

export const barcelona: WorldDef = {
  id: 'barcelona',
  palette: {
    colors: { sand: '#E6D2A8', terracotta: '#C8693F', sea: '#2E8FBF', leaf: '#6E9F58', saffron: '#F2B63A', ink: '#3B3446' },
    sky: ['#7FC6E8', '#CDE6EE', '#F8E9C8'],
    ground: '#EFE4CC', path: '#C9B08A', high: '#F9F2DF', cliff: '#C99B6E', water: '#2E8FBF', waterDeep: '#1F6E9C',
    accent: '#F2B63A', enemy: '#7A3F56', enemyTrim: '#F2B63A',
  },
  map: {
    terrain,
    elevation,
    routes: {
      rambla: [
        [20, 12], [13, 12], [13, 10], [19, 10], [19, 3], [7, 3], [7, 8], [9, 8], [9, 7], [11, 7], [11, 6], [13, 6], [13, 5], [15, 5], [15, 1], [17, 1],
      ],
    },
    airRoutes: { rambla: [[20, 12], [16.5, 11.2], [13.5, 9.5], [13.5, 7], [15.5, 5.5], [16.5, 3.5], [17, 1]] },
    bridges: [
      // The viaduct: from the head of the ramp over the block below the wall and over the top road, on to the upper town.
      { from: [15, 5], to: [15, 2], style: 'viaduct' },
    ],
    // Water nothing floats on: the boat the marchers came on and the two at the harbour wall keep their berths
    // (they are props, so the map knows), and these are the rocks off the north end of the beach and the harbour buoy.
    reefs: [[21, 1], [22, 2], [22, 13]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'blocks', x: 17, z: 1, rot: 0, scale: 1 },
      { type: 'walls', x: 17, z: 1, rot: 0, scale: 1 },
      { type: 'avenues', x: 17, z: 1, rot: 0, scale: 1 },
      { type: 'shore', x: 17, z: 1, rot: 0, scale: 1 },
      // The mosaic terrace on the hill: the wavy bench round its rim, the two gate lodges behind, the stair and its lizard.
      { type: 'terrace', x: 2, z: 2, rot: 0, scale: 1 },
      { type: 'lodge', x: 1, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'lodge', x: 3, z: 0, rot: 0, scale: 0.9, n: 1 },
      { type: 'pine', x: 2, z: 0, rot: 0, scale: 0.9 },
      { type: 'pine', x: 4, z: 0, rot: 0, scale: 1 },
      { type: 'pine', x: 4, z: 1, rot: 0, scale: 0.9 },
      { type: 'agave', x: 4, z: 2, rot: 0, scale: 1 },
      { type: 'pine', x: 4, z: 3, rot: 0, scale: 0.8 },
      { type: 'palm', x: 4, z: 4, rot: 0, scale: 0.85 },
      { type: 'pine', x: 5, z: 0, rot: 0, scale: 0.85 },
      { type: 'lizardStair', x: 2, z: 4, rot: 0, scale: 1 },
      { type: 'palm', x: 1, z: 4, rot: 0, scale: 0.9 },
      { type: 'palm', x: 3, z: 4, rot: 0, scale: 0.8 },
      { type: 'hillStair', x: 6, z: 1, rot: 0, scale: 1 },
      { type: 'pine', x: 6, z: 0, rot: 0, scale: 0.8 },
      { type: 'pine', x: 6, z: 2, rot: 0, scale: 0.7 },
      // The upper town behind the parapet: low houses and trees, nothing that could stand in front of a perch.
      { type: 'villa', x: 7, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'villa', x: 9, z: 0, rot: 0, scale: 0.95, n: 1 },
      { type: 'villa', x: 11, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'villa', x: 13, z: 0, rot: 0, scale: 0.9, n: 3 },
      { type: 'pine', x: 8, z: 0, rot: 0, scale: 0.9 },
      { type: 'pine', x: 10, z: 0, rot: 0, scale: 1 },
      { type: 'pine', x: 12, z: 0, rot: 0, scale: 0.85 },
      { type: 'plane', x: 7, z: 1, rot: 0, scale: 0.9 },
      { type: 'kiosk', x: 8, z: 1, rot: 0, scale: 1 },
      { type: 'plane', x: 9, z: 1, rot: 0, scale: 1 },
      { type: 'villa', x: 10, z: 1, rot: 0, scale: 0.8, n: 4 },
      { type: 'plane', x: 11, z: 1, rot: 0, scale: 0.9 },
      { type: 'fountain', x: 12, z: 1, rot: 0, scale: 0.8 },
      { type: 'plane', x: 13, z: 1, rot: 0, scale: 1 },
      // Her yard: the builders' hut, the stone they have not used yet, and the two cranes.
      { type: 'stone', x: 14, z: 0, rot: 0.3, scale: 1 },
      { type: 'hut', x: 14, z: 1, rot: 0, scale: 1 },
      { type: 'stone', x: 14, z: 2, rot: 1.2, scale: 0.8 },
      { type: 'crane', x: 15.6, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'scaffold', x: 18, z: 0, rot: 0, scale: 1 },
      { type: 'crane', x: 18.7, z: 1, rot: 0, scale: 0.86, n: 1 },
      { type: 'plane', x: 16, z: 2, rot: 0, scale: 0.7 },
      { type: 'plane', x: 18, z: 2, rot: 0, scale: 0.7 },
      { type: 'stone', x: 19, z: 2, rot: 0.5, scale: 0.9 },
      { type: 'pine', x: 19, z: 0, rot: 0, scale: 0.9 },
      // The beach's north end, under the upper town's wall: rocks and a fishing boat drawn up.
      { type: 'rocks', x: 20, z: 0, rot: 0, scale: 1 },
      { type: 'beached', x: 20, z: 1, rot: 0.3, scale: 1 },
      { type: 'parasols', x: 20, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'beachBar', x: 20, z: 3, rot: 0, scale: 1 },
      { type: 'lifeguard', x: 20, z: 7, rot: 0, scale: 1 },
      // Blocks of the grid that are built up: houses round a courtyard, a market hall, a water tower.
      { type: 'block', x: 1, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'block', x: 2, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'block', x: 3, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 4, z: 5, rot: 0, scale: 1, n: 3 },
      { type: 'block', x: 2, z: 6, rot: 0, scale: 1, n: 4 },
      { type: 'block', x: 3, z: 6, rot: 0, scale: 1, n: 5 },
      { type: 'block', x: 4, z: 6, rot: 0, scale: 1, n: 6 },
      { type: 'block', x: 3, z: 7, rot: 0, scale: 1, n: 7 },
      { type: 'block', x: 4, z: 7, rot: 0, scale: 1, n: 8 },
      { type: 'block', x: 4, z: 8, rot: 0, scale: 1, n: 9 },
      { type: 'block', x: 5, z: 9, rot: 0, scale: 1, n: 10 },
      { type: 'block', x: 5, z: 8, rot: 0, scale: 1, n: 11 },
      { type: 'block', x: 9, z: 10, rot: 0, scale: 1, n: 12 },
      { type: 'block', x: 11, z: 12, rot: 0, scale: 1, n: 15 },
      { type: 'block', x: 15, z: 7, rot: 0, scale: 1, n: 28 },
      { type: 'plaza', x: 10, z: 12, rot: 0, scale: 1 },
      { type: 'block', x: 10, z: 11, rot: 0, scale: 1, n: 22 },
      { type: 'block', x: 5, z: 5, rot: 0, scale: 1, n: 23 },
      { type: 'block', x: 5, z: 7, rot: 0, scale: 1, n: 24 },
      { type: 'block', x: 9, z: 5, rot: 0, scale: 1, n: 14 },
      { type: 'market', x: 12, z: 5, rot: 0, scale: 1 },
      { type: 'block', x: 10, z: 6, rot: 0, scale: 1, n: 16 },
      { type: 'block', x: 14, z: 7, rot: 0, scale: 1, n: 17 },
      { type: 'block', x: 9, z: 9, rot: 0, scale: 1, n: 26 },
      { type: 'block', x: 11, z: 9, rot: 0, scale: 1, n: 27 },
      { type: 'block', x: 14, z: 8, rot: 0, scale: 1, n: 18 },
      { type: 'block', x: 14, z: 9, rot: 0, scale: 1, n: 19 },
      { type: 'block', x: 10, z: 10, rot: 0, scale: 1, n: 20 },
      { type: 'block', x: 17, z: 5, rot: 0, scale: 1, n: 21 },
      // Under the viaduct and behind the ramp, where nothing could be seen: a yard of paving and a tree.
      { type: 'yard', x: 13, z: 4, rot: 0, scale: 1 },
      { type: 'yard', x: 14, z: 4, rot: 0, scale: 1 },
      { type: 'yard', x: 15, z: 4, rot: 0, scale: 1 },
      // The square at the head of the Rambla, the old town below it, and the column at the water.
      { type: 'fountain', x: 12, z: 11, rot: 0, scale: 1 },
      { type: 'oldTown', x: 12, z: 13, rot: 0, scale: 1, n: 0 },
      { type: 'oldTown', x: 15, z: 13, rot: 0, scale: 1, n: 1 },
      { type: 'oldTown', x: 18, z: 13, rot: 0, scale: 1, n: 2 },
      { type: 'column', x: 20, z: 13, rot: 0, scale: 1 },
      { type: 'palm', x: 20, z: 11, rot: 0, scale: 1 },
      { type: 'palm', x: 20, z: 10, rot: 0, scale: 0.85 },
      // Afloat and moored: each keeps its own tile (.claude/rules/worlds-and-maps.md, AFLOAT).
      { type: 'barge', x: 21, z: 12, rot: 0, scale: 1 },
      { type: 'llagut', x: 16, z: 14, rot: 0, scale: 1 },
      { type: 'llagut', x: 19, z: 14, rot: Math.PI, scale: 0.9 },
    ],
    shiftSite: { x: 15, z: 3.5, kind: 'roadworks', note: 'The viaduct could be closed for works for a wave and send the march round by the seafront again.' },
  },
  miniBoss: {
    id: 'donBadall', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'yawn', every: 11, telegraph: 2, params: { halt: 1, radius: 3.5, doze: 4.5, reach: 2.5, jumps: 3, fade: 1 } },
      { type: 'porter', telegraph: 0, params: { hp: 0.07, speedMul: 1.6 } },
      { type: 'steadfast', telegraph: 0, params: {} },
    ],
  },
  boss: {
    id: 'trencadis', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      { type: 'sparkBreath', every: 15, telegraph: 1.5, params: { ahead: 2.5, radius: 1.5, duration: 5 } },
      { type: 'emberHeart', telegraph: 0, params: { mend10: 0.06 } },
      { type: 'fireRun', atHp: [0.65, 0.35], telegraph: 1.2, params: {} },
      { type: 'steadfast', telegraph: 0, params: {} },
    ],
  },
  shrugsOff: 'sun',
  fears: 'tide',
  music: { key: 'E', scale: [0, 1, 3, 5, 7, 8, 10], bpm: 62 },
  eggs: [
    // Somebody has built the spires in sand. Also not finished.
    { id: 'barcelona.sandcastle', spots: [{ x: 20.15, y: 0.02, z: 11.3 }, { x: 20.02, y: 0.02, z: 0.44 }] },
    // A living statue on a box: paid to stand still, and doing very well.
    { id: 'barcelona.statue', spots: [{ x: 12.05, y: 0.02, z: 13.34 }, { x: 10.05, y: 0.02, z: 12.3 }, { x: 18.05, y: 0.02, z: 13.36 }] },
    // A green parakeet that has made its nest in a hard hat.
    { id: 'barcelona.parakeet', spots: [{ x: 14.36, y: 1.52, z: 0.38 }, { x: 14.2, y: 1.9, z: 0.92 }, { x: 1.3, y: 0.02, z: 4.35 }] },
  ],
  unlocks: [],
  stageEvent: 'theFireRun',
  // Atlantis's march, a little longer in the middle waves: the road here doubles back four times, so a tower sees
  // everybody twice, and there is more of everybody to see.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 4, delay: 18 },
        { unit: 'runner', count: 26, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 6, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 6, delay: 12 },
        { unit: 'soldier', count: 20, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 22, delay: 5 }, { unit: 'runner', count: 16, delay: 18 },
        { unit: 'runner', count: 26, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 5 }, { unit: 'runner', count: 22, delay: 16 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 22, delay: 18 },
        { unit: 'soldier', count: 22, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 7, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'flyer', count: 14, delay: 30 }, { unit: 'runner', count: 28, delay: 38 },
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
