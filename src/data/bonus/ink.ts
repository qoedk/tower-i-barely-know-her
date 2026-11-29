import type { BonusWorldDef, SceneryItem, WaveDef } from '../types';

// The Ink Mountains (DECISIONS 38): a bonus stage in the manner of an ink-wash landscape scroll. An original
// composition in the mountain-and-water tradition; no one painting is copied.
//
// The composition, as a painter would lay it out. The eye comes in at the lakeside landing, bottom right, and
// travels left along the shore; climbs the pine col at the left; comes back right along the terrace; crosses
// the ravine by the zigzag bridge and its pavilion; and goes left again along the crag to Her, top left. Three
// passes, an S. The ravine and the lake are left as bare paper with mist lying in them, and the east end of the
// crag is rock and pines with nothing built on it: the painting needs somewhere to be quiet.
//
// Three masses, rising towards the back so that every wall faces the camera and hides nothing:
//   the shore (level 1) with the lake in its right-hand corner,
//   the terrace (level 3), which the ravine cuts into from the east (its stream at level 2),
//   the crag (level 5) with Her on its highest rock (6); peaks stand behind it on the rim.
// Two bridges, both in the zigzag: north over the near channel to the islet, two tiles west, north again.
//
//   x: 0         1         2
//      0123456789012345678901
const terrain = [
  ' ssssssssssssssssssss ', //  0  the back rim: peaks and pines
  ' sssss........ss.ssss ', //  1
  ' s..M...PPPPPP...ssss ', //  2  Her (4, 2); the crag's upper road
  ' s..P.HHP.ss.PH...sss ', //  3  the stone steps come up at (13, 3)
  ' sH.PPPPP.HH.PH...sss ', //  4  the crag's lower road; (13, 4) is the head of the bridge
  ' s........~~~~~~~~~~~ ', //  5  the far channel
  ' ...s.....~~~~~~~~~~~ ', //  6
  ' .....H..s~~sPPPs~~~~ ', //  7  the islet (13..15, 7) with the pavilion on its rock (16, 7)
  ' ..s..H...~~~~~~~~~~~ ', //  8  the near channel
  ' s.......s~~~~~~~~~~~ ', //  9
  ' s....HH..PPPPPPH...s ', // 10  the terrace's upper road; (15, 10) is the foot of the bridge
  ' s..PPPPPPP..s....... ', // 11  the terrace's lower road; (4, 11) is the top of the col
  ' sssPs.....PPPPP..... ', // 12  the col (4, 12) between its two humps; the shore's upper road
  ' sssPs.....Ps..PPPPPE ', // 13  the landing (20, 13)
  ' s..PPPPPPPP...s~~~~~ ', // 14  the shore's lower road; the lake
  '  ssssssssssssss~~~~  ', // 15
];
// Heights in half units, written out in full.
const elevation = [
  ' 67665555555555566776 ',
  ' 66666555555555556776 ',
  ' 65565555555555556666 ',
  ' 65555555555555555666 ',
  ' 55555555555545555666 ',
  ' 43333333322222222222 ',
  ' 33343333322222222222 ',
  ' 33333333322433332222 ',
  ' 33333333322222222222 ',
  ' 33333333322222222222 ',
  ' 33333333333333333334 ',
  ' 33333333333333333333 ',
  ' 12333111111111111111 ',
  ' 12322111111111111111 ',
  ' 11111111111111100000 ',
  '  111111111111110000  ',
];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery ground or water, never on build ground or the road. `n` picks a variant.
const scenery: SceneryItem[] = [
  // The back rim: karst spires behind Her and at the east end, lower rock between, so the sky shows through.
  S('peak', 1, 0, 0.8, 0), S('peak', 2.1, 0.1, 0.6, 1), S('rock', 3.2, 0, 1, 2), S('pine', 4.3, 0.2, 1.1, 0), S('rock', 5.4, 0, 0.9, 0),
  S('rock', 7, 0, 1, 0), S('pine', 8.2, 0, 0.9, 1), S('rock', 10, 0, 0.8, 1), S('rock', 12.6, 0, 1, 2), S('pine', 14, 0, 1, 2),
  S('peak', 16, 0, 0.75, 2), S('peak', 17.3, 0.1, 1.05, 0), S('peak', 18.6, 0.2, 1.3, 1), S('peak', 19.8, 0, 0.9, 3),
  // Round Her: two pines leaning out over the drop and a rock.
  S('pine', 1, 1.2, 1, 1), S('rock', 2.2, 1, 0.9, 1), S('pine', 3.1, 1.1, 0.8, 2), S('rock', 5, 1, 0.7, 0), S('pine', 1, 2.6, 0.9, 0), S('rock', 1, 3.6, 0.8, 2),
  S('pine', 14.2, 1, 0.9, 0), S('rock', 15, 1.1, 0.7, 1),
  // The east end of the crag: the mountain proper. Spires, pines clinging to them, the scholar's hut on a ledge.
  S('peak', 17.2, 1.2, 0.9, 2), S('peak', 18.8, 1.4, 1.15, 0), S('peak', 20, 1.6, 0.8, 1), S('pine', 17, 2.4, 1, 1), S('pine', 19.6, 2.8, 0.9, 2),
  S('hut', 18.4, 3.4, 1, 0), S('pine', 18, 4.2, 0.8, 0), S('rock', 20, 3.7, 1, 0), S('pine', 19.2, 4.3, 1, 1), S('crane', 20.1, 4.4, 1, 0),
  // On the crag, inside the loop of the road: a stone lantern and a low garden rock. Nothing tall.
  S('lantern', 10.3, 3, 1, 0), S('rock', 11.1, 3.1, 0.55, 2),
  // The waterfall: a stroke left unpainted on the crag's face, falling to the head of the ravine.
  S('waterfall', 10.6, 4.5, 1, 0), S('waterfall', 20.4, 7, 1, 1),
  // The ravine: boulders in the stream, reeds on its banks, and the pavilion on the islet's rock.
  S('pavilion', 16, 7, 1, 0), S('rock', 12, 7, 0.9, 1), S('pine', 12.1, 6.8, 0.6, 2), S('rock', 18, 6, 1, 0), S('rock', 19, 9, 0.8, 2),
  S('reeds', 9, 7, 1, 0), S('reeds', 9, 9, 1, 1), S('crane', 9.15, 8.75, 1, 1),
  // The terrace, inside: a rock with a pine on it, a lantern, a rock by the lower road.
  S('rock', 4, 6, 0.8, 0), S('pine', 4.1, 5.9, 0.7, 1), S('lantern', 3, 8, 1, 1), S('rock', 13, 11, 0.6, 2), S('reeds', 13.2, 10.75, 0.7, 0),
  S('pine', 1, 5, 1, 2), S('pine', 1, 9, 1.1, 0), S('rock', 1, 10, 0.8, 1), S('pine', 1, 11, 0.9, 1),
  S('pine', 20, 10, 1, 2),
  // The col: pines on the west hump, bare rock on the east one so that the top of the climb stays in sight.
  S('pine', 2, 12, 1.1, 0), S('pine', 2.2, 13, 0.9, 2), S('rock', 3, 12.2, 0.8, 0), S('rock', 3, 13, 0.9, 1), S('pine', 1, 12.6, 0.8, 1),
  S('rock', 5, 12, 0.6, 2), S('rock', 5, 13, 0.5, 0), S('rock', 1, 13.8, 0.7, 2),
  // The shore: a rock and reeds beside the bend, the lake with its jetty and the fisherman's boat.
  S('rock', 12.1, 13, 0.6, 0), S('reeds', 12.2, 13.25, 0.7, 1), S('reeds', 15, 14, 1, 0), S('crane', 15.2, 14.3, 1, 0),
  S('jetty', 19.6, 14, 1, 0), S('boat', 17.3, 14.6, 1, 0), S('reeds', 16.2, 15.2, 0.8, 1),
  // The front rim: low rocks, reeds, one pine. Mostly nothing.
  S('rock', 3, 15, 0.7, 0), S('pine', 5.5, 15.1, 0.8, 1), S('rock', 8, 15, 0.6, 2), S('reeds', 10.5, 15, 0.8, 0), S('rock', 13, 15, 0.7, 1), S('reeds', 15, 15, 0.7, 1),
];

/** Japan's counts with one more wing of flyers: the ravine gives them a short cut that the walkers do not have. */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 12, delay: 0 }] },
  {
    groups: [
      { unit: 'runner', count: 8, delay: 0 }, { unit: 'soldier', count: 6, spacing: 1.8, delay: 5 }, { unit: 'runner', count: 8, delay: 15 },
      { unit: 'flyer', count: 2, delay: 20 },
    ],
  },
  { groups: [{ unit: 'runner', count: 20, delay: 0 }, { unit: 'flyer', count: 6, spacing: 1.6, delay: 4 }, { unit: 'shieldbearer', count: 2, delay: 14 }] },
  { groups: [{ unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 12, delay: 3 }, { unit: 'runner', count: 18, delay: 16 }] },
  {
    groups: [
      { unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, spacing: 1.6, delay: 4 }, { unit: 'runner', count: 16, delay: 16 },
      { unit: 'flyer', count: 5, delay: 22 },
    ],
  },
  { groups: [{ unit: 'flyer', count: 16, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 32, delay: 14 }] },
  { groups: [{ unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 2 }, { unit: 'runner', count: 32, delay: 20 }] },
  {
    groups: [
      { unit: 'runner', count: 48, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 11, delay: 5 }, { unit: 'shieldbearer', count: 7, delay: 10 },
      { unit: 'soldier', count: 14, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 11, delay: 3 }, { unit: 'soldier', count: 24, delay: 8 },
      { unit: 'runner', count: 42, delay: 24 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 4 }, { unit: 'runner', count: 12, delay: 14 }] },
];

/**
 * The dragon's circuit in seconds, and how long of it is spent over the island. The first curiosity (its pearl,
 * mirrored in the lake) keeps the same clock: the stage shows curiosity 0 for the first `over` seconds of every
 * `circuit`, which is exactly while the dragon is overhead (src/render/worlds/ink.ts).
 */
export const DRAGON = { circuit: 120, over: 15 } as const;

export const ink: BonusWorldDef = {
  id: 'ink',
  palette: {
    // Ink on rice paper (the art dilutes it to four strengths), a blue-grey and a green wash for distance and
    // foliage, and two accents kept for a handful of places: vermilion (the seal, the pavilion's roof, the
    // pearl) and gold (the dragon's spine, Her lantern). Six hues: ink grey, paper, blue-grey, green, vermilion,
    // gold. `accent` is the blue-grey, not the red: the stage's own petals, rings and motes are drawn in it, and
    // red is not for scattering.
    colors: { paper: '#EFE7D6', ink: '#26262B', mid: '#84858A', blue: '#93A3AD', green: '#7E9383', seal: '#B8402E', gold: '#C9A24B' },
    sky: ['#DCD6C6', '#E9E2D1', '#F2ECDD'],
    ground: '#C4C2B8', path: '#F6F1E4', high: '#D6D3C8', cliff: '#85868A', water: '#C6D0D2', waterDeep: '#9EAFB5',
    accent: '#8FA0A9', enemy: '#3A3B41', enemyTrim: '#9FA9AD',
  },
  map: {
    terrain,
    elevation,
    // 58 tiles of walking: an S in three passes, the zigzag bridge between the second and the third.
    routes: {
      scroll: [
        [20, 13], [15, 13], [15, 12], [11, 12], [11, 14], [4, 14], [4, 11],
        [10, 11], [10, 10], [15, 10], [15, 7], [13, 7], [13, 2], [8, 2], [8, 4], [4, 4], [4, 2],
      ],
    },
    bridges: [
      { from: [15, 10], to: [15, 7], style: 'zigzag' },
      { from: [13, 7], to: [13, 4], style: 'zigzag' },
    ],
    // Flyers do not climb the col: in over the landing, across both roads to the islet, and along the crag.
    airRoutes: { scroll: [[20, 13], [16, 12.2], [13.4, 10.4], [13.6, 7], [12.4, 4], [8.4, 3], [4, 2]] },
    scenery,
    shiftSite: { x: 15, z: 7, kind: 'mistBridge', note: 'The islet could drift along the ravine between waves, so the zigzag crosses in a different place.' },
  },
  miniBoss: {
    id: 'inkstoneTortoise', defence: 'armour', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    // It carries the ink on its back and spills it ahead of itself: towers under the blot see less far until it dries.
    abilities: [{ type: 'inkSpill', every: 11, telegraph: 1.5, params: { ahead: 2.5, radius: 2.2, duration: 5, rangeMul: 0.6, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'mistElder', defence: 'ward', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // It walks into the mist: nothing can touch it for `duration` seconds, then it steps out `tiles` further on
      // (never closer to Her than `keep`).
      { type: 'mistWalk', every: 16, telegraph: 2, params: { duration: 2.5, tiles: 3, keep: 6, halt: 1 } },
      // A third of its health gone, and again at two thirds: a few quick strokes of the brush become foot soldiers.
      { type: 'brushStrokes', atHp: [0.66, 0.33], telegraph: 1.2, params: { role: 1, count: 4, halt: 1 } },
    ],
  },
  // Mist does not mind getting wet. A good wind is another matter.
  shrugsOff: 'tide',
  fears: 'storm',
  music: { key: 'A', scale: [0, 3, 5, 7, 10], bpm: 46 },
  eggs: [
    // The dragon's pearl, mirrored in the lake while the dragon is overhead.
    { id: 'ink.pearl', spots: [{ x: 18.4, y: -0.1, z: 14.1 }, { x: 17.2, y: -0.1, z: 15.1 }], cycle: [DRAGON.over, DRAGON.circuit - DRAGON.over] },
    // The painter's brush, left on a rock with the ink still wet.
    { id: 'ink.brush', spots: [{ x: 12, y: 2.36, z: 7.1 }, { x: 3, y: 1.86, z: 13.1 }, { x: 10, y: 2.82, z: 0.1 }] },
    // One crane was never painted in: it is only the paper showing through, and it comes and goes with the light.
    { id: 'ink.crane', spots: [{ x: 8.85, y: 1.5, z: 9.2 }, { x: 15.25, y: 0.5, z: 13.75 }, { x: 20.2, y: 3, z: 4.05 }], cycle: [6, 9] },
  ],
  unlocks: [],
  waves,
};
