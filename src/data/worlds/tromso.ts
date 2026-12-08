import type { Element, WorldDef } from '../types';

/**
 * Numbers for the stage event. The northern lights come up with the wave being fought: counted from the wave's first
 * spawn the sky is quiet for `calm` seconds, the lights gather for `warn`, and they glow for `glow`, and so on until
 * the wave is cleared. While they glow everything here fears the element of their colour instead of the Sun: the
 * colours take turns, the first of a wave picked by the wave's number, so each wave starts on the other colour.
 */
export const AURORA = {
  /** The first wave is fought under a quiet sky, so the city is learnt before the lights come. */
  fromWave: 2,
  calm: 16,
  warn: 4,
  glow: 14,
  /**
   * The colours in turn, the name each is announced under, and what each makes them fear: green curtains for Storm,
   * violet for Frost.
   */
  colours: [
    { name: 'green', event: 'greenLights', fears: 'storm' },
    { name: 'violet', event: 'violetLights', fears: 'frost' },
  ] as const satisfies readonly { name: string; event: string; fears: Element }[],
};

/**
 * Where the cable car runs (the art's `animate` reads this): from its station in the valley to the viewpoint on top
 * of the mountain, as the two ends of the cable in world space.
 */
export const CABLE = { from: { x: 20.1, y: 1.15, z: 6.0 }, to: { x: 22.0, y: 3.05, z: 1.7 } };

// Tromsø (.claude/rules/worlds-and-maps.md, "Real cities") in the polar night, blue at noon, with the lights overhead.
// The board is the city with north at the top of the page: the island in the west, its wooden town on the slope
// facing the strait and its high ground in the north where the bridge leaves it; the strait down the middle with the
// coastal ship at the quay and fishing boats further out; the mainland in the east, where the bridge comes down
// beside Her, the Arctic Cathedral, and the cable car climbs the mountain behind her to the viewpoint. Polaria stands
// on the island's shore to the south of the quay.
//
//   in at the north end of the harbour street → south along the quay, under the bridge, past the coastal ship → up a
//   lane and north along the first street of wooden houses → up again and south along the second → up to the top
//   street and north along the ridge → east along the high ground to the bridgehead → over the strait on the bridge,
//   high over the harbour street it came in by → down the mainland slope and round below Her → up to her door.
//
// So the road walks under the bridge and, much later, over it, and runs back and forth beside itself in the streets.
// Three levels and the steps between them: the quay, the strait and the valley (0); the streets on the slope (0.5,
// 1); the island's ridge, the bridgehead and the mainland under the mountain (1.5); and Her (2), on her own rise.
// The ground only ever falls towards the camera, except where the road climbs.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'ss..sssssE~~~~sMPPssssss', //  0  the gate at the harbour street's north end, (9, 0); Her at (15, 0)
  '....sssPPP~~~~Ps.P.Hssss', //  1  the bridge from the bridgehead (8, 1) over the harbour street and the strait to (14, 1)
  '..PPPPPPsP~~~~P.HP..ssss', //  2  the top street along the ridge
  '.HPs....sP~~~~P..P..Hsss', //  3  the mountain, (20..23, 0..4), and the viewpoint on it
  '..PP.PPP.P~~~~P..P...sss', //  4
  '...PsPsPsP~~~~PPPP...ss ', //  5  wooden houses between the streets; the coastal ship at the quay, (10, 4..7)
  '.H.P.P.P.P~~~~.....ssss ', //  6  the cable car's valley station at (20, 6)
  '...PsPsPPP~~~~..ssssss  ', //  7  the harbour street turns up the hill; the houses of the valley
  'H..P.P...s~~~~.sssss    ', //  8
  '...PsPs.ss~~~~~ss       ', //  9  Polaria, (8..9, 9..10), its blocks of ice leaning on one another
  '...PPP..ss~~~~~~~       ', // 10
  's.....ss~~~~~~~~~       ', // 11
  ' s..ssss~~~~~~~~        ', // 12  the strait opening to the south, fishing boats
  '  sss~~~~~~~~~~~        ', // 13
  '   ~~~~~~~~~~~~         ', // 14
];

// Heights in half units, written out in full. 4 is Her; 3 the ridge, the bridgehead and the mainland under the
// mountain; 2 and 1 the streets on the slope and the mainland's steps; 0 the quay, the strait and the valley floor.
const elevation = [
  '333333333000003433333333',
  '333333333000003333333333',
  '333333333000003333333333',
  '333322110000002222222333',
  '333322110000002222222333',
  '33332211000000111111122 ',
  '33332211000000111111111 ',
  '3333221100000011111111  ',
  '33332211000000000000    ',
  '33332211000000000       ',
  '33332211000000000       ',
  '33332211000000000       ',
  ' 333221100000000        ',
  '  33200000000000        ',
  '   000000000000         ',
];

export const tromso: WorldDef = {
  id: 'tromso',
  palette: {
    colors: { snow: '#EEF3F9', night: '#24365E', aurora: '#58D89C', violet: '#9C7FD6', lamp: '#FFD98A', red: '#A63A2F' },
    sky: ['#121D40', '#2B4677', '#6E8FB8'],
    ground: '#E1E8F1', path: '#A7AEBB', high: '#F3F6FB', cliff: '#8C99AF', water: '#2F5A7C', waterDeep: '#1C3B58',
    accent: '#58D89C', enemy: '#2C3552', enemyTrim: '#A63A2F',
  },
  map: {
    terrain,
    elevation,
    routes: {
      strait: [
        [9, 0], [9, 7], [7, 7], [7, 4], [5, 4], [5, 10], [3, 10], [3, 4], [2, 4], [2, 2], [7, 2], [7, 1], [14, 1], [14, 5],
        [17, 5], [17, 0], [15, 0],
      ],
    },
    // The sea eagles come round over the island's streets, out over the strait and in to Her from the valley.
    airRoutes: { strait: [[9, 0], [5, 3], [3, 8], [8, 11], [13, 8], [18, 6], [17, 2], [15, 0]] },
    bridges: [
      // The Tromsø Bridge: from the bridgehead on the island, high over the harbour street and the strait to the mainland.
      { from: [8, 1], to: [14, 1], style: 'cantilever' },
    ],
    // Water nothing floats on: the coastal ship at the quay and the fishing boats.
    reefs: [[10, 4], [10, 5], [10, 6], [10, 7], [11, 10], [13, 12], [9, 13]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'snowfield', x: 15, z: 0, rot: 0, scale: 1 },
      { type: 'quays', x: 15, z: 0, rot: 0, scale: 1 },
      { type: 'cable', x: 15, z: 0, rot: 0, scale: 1 },
      { type: 'boats', x: 15, z: 0, rot: 0, scale: 1 },
      // The island's ridge: spruce and birch, and the first houses at the top of the town.
      { type: 'pine', x: 0, z: 0, rot: 0, scale: 0.9 },
      { type: 'birch', x: 1, z: 0, rot: 0, scale: 0.85 },
      { type: 'house', x: 4, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 5, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 6, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'pine', x: 7, z: 0, rot: 0, scale: 0.7 },
      { type: 'house', x: 8, z: 0, rot: 0, scale: 0.8, n: 3 },
      { type: 'house', x: 4, z: 1, rot: 0, scale: 0.9, n: 1 },
      { type: 'birch', x: 5, z: 1, rot: 0, scale: 0.8 },
      { type: 'house', x: 6, z: 1, rot: 0, scale: 0.8, n: 0 },
      { type: 'lamp', x: 8, z: 2, rot: 0, scale: 1 },
      { type: 'pine', x: 3, z: 3, rot: 0, scale: 0.65 },
      { type: 'lamp', x: 8, z: 3, rot: 0, scale: 1 },
      // The wooden town: narrow houses in rows between the streets, their gable ends to the strait.
      { type: 'row', x: 4, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'row', x: 6, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'row', x: 8, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'row', x: 4, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'row', x: 6, z: 7, rot: 0, scale: 1, n: 0 },
      { type: 'row', x: 4, z: 9, rot: 0, scale: 1, n: 2 },
      { type: 'row', x: 6, z: 9, rot: 0, scale: 1, n: 1 },
      // Down on the shore: a drying rack for the cod, Polaria, and the south of the island.
      { type: 'rack', x: 9, z: 8, rot: 0, scale: 1 },
      { type: 'polaria', x: 8.5, z: 9.5, rot: 0, scale: 1 },
      { type: 'house', x: 6, z: 11, rot: 0, scale: 0.9, n: 1 },
      { type: 'house', x: 7, z: 11, rot: 0, scale: 0.8, n: 0 },
      { type: 'pine', x: 1, z: 12, rot: 0, scale: 0.7 },
      { type: 'house', x: 4, z: 12, rot: 0, scale: 0.8, n: 2 },
      { type: 'birch', x: 5, z: 12, rot: 0, scale: 0.75 },
      { type: 'pine', x: 6, z: 12, rot: 0, scale: 0.6 },
      { type: 'house', x: 7, z: 12, rot: 0, scale: 0.8, n: 3 },
      { type: 'pine', x: 2, z: 13, rot: 0, scale: 0.6 },
      { type: 'birch', x: 3, z: 13, rot: 0, scale: 0.7 },
      { type: 'pine', x: 4, z: 13, rot: 0, scale: 0.55 },
      // The coastal ship at the quay, in from the south and bound north.
      { type: 'ship', x: 10, z: 5.5, rot: 0, scale: 1 },
      // The mainland: the cathedral's grounds, the mountain with the viewpoint, the cable car and the valley's houses.
      { type: 'pine', x: 14, z: 0, rot: 0, scale: 0.55 },
      { type: 'birch', x: 15, z: 1, rot: 0, scale: 0.6 },
      { type: 'mountain', x: 21.9, z: 1.6, rot: 0, scale: 1 },
      { type: 'pine', x: 18, z: 0, rot: 0, scale: 0.75 },
      { type: 'birch', x: 19, z: 0, rot: 0, scale: 0.8 },
      { type: 'pine', x: 23, z: 4, rot: 0, scale: 0.7 },
      { type: 'pine', x: 21, z: 5, rot: 0, scale: 0.7 },
      { type: 'station', x: 20, z: 6, rot: 0, scale: 1 },
      { type: 'birch', x: 21, z: 6, rot: 0, scale: 0.8 },
      { type: 'house', x: 22, z: 6, rot: 0, scale: 0.85, n: 0 },
      { type: 'house', x: 16, z: 7, rot: 0, scale: 0.9, n: 2 },
      { type: 'house', x: 17, z: 7, rot: 0, scale: 0.9, n: 0 },
      { type: 'rack', x: 18, z: 7, rot: 0, scale: 1 },
      { type: 'house', x: 19, z: 7, rot: 0, scale: 0.9, n: 3 },
      { type: 'pine', x: 20, z: 7, rot: 0, scale: 0.7 },
      { type: 'house', x: 21, z: 7, rot: 0, scale: 0.85, n: 1 },
      { type: 'house', x: 15, z: 8, rot: 0, scale: 0.85, n: 1 },
      { type: 'birch', x: 16, z: 8, rot: 0, scale: 0.75 },
      { type: 'house', x: 17, z: 8, rot: 0, scale: 0.8, n: 3 },
      { type: 'house', x: 19, z: 8, rot: 0, scale: 0.8, n: 0 },
      { type: 'birch', x: 15, z: 9, rot: 0, scale: 0.7 },
    ],
    shiftSite: { x: 9, z: 4, kind: 'coastalShip', note: 'The coastal ship could stay at the quay an hour longer and close the harbour street for a wave.' },
  },
  miniBoss: {
    id: 'expedition', defence: 'none', healthMul: 1, speedMul: 1.1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // The dogs lean into their harness and the sledge runs: a burst up the road, past every slow.
      { type: 'mush', every: 10, telegraph: 1, params: { speedMul: 2.2, tiles: 3, cancelable: 1 } },
      // Half its load gone, the dogs are let off the traces and run on ahead, and the sledge goes on more slowly.
      { type: 'unhitch', atHp: [0.5], telegraph: 1, params: { role: 0, count: 4, ahead: 0.7, slow: 0.6 } },
    ],
  },
  boss: {
    id: 'iceBear', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It lies down flat in the snow, white on white, and very little that is thrown at it finds it.
      { type: 'whiteout', every: 12, telegraph: 1.5, params: { duration: 3.5, wardMul: 0.25, creep: 0.5, cancelable: 1 } },
      // The Arctic foxes that follow it about for its leftovers come trotting after it.
      { type: 'followers', atHp: [0.66, 0.33], telegraph: 1, params: { role: 0, count: 3 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'sun',
  music: { key: 'A', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 52 },
  eggs: [
    // A sun bun, a round bun with yellow custard in the middle, baked for the day the sun comes back over the mountains: by the bridgehead's lamp, at the cable car's station, on the valley's shore.
    { id: 'tromso.sunbun', spots: [{ x: 8.3, y: 1.55, z: 2.35 }, { x: 19.4, y: 0.55, z: 6.35 }, { x: 16.35, y: 0.05, z: 9.3 }] },
    // A dog's bootie, the little fleece sock a sledge dog wears on the ice: under the harbour lamp, under the birch below the mountain, at the island's south-west end.
    { id: 'tromso.bootie', spots: [{ x: 8.35, y: 0.05, z: 3.4 }, { x: 19.35, y: 1.55, z: 0.4 }, { x: 0.4, y: 1.55, z: 11.35 }] },
    // A dented flask of coffee, left by somebody who stayed out to watch the lights: by the spruce at the bridgehead, under the spruce in the valley, among the valley's houses.
    { id: 'tromso.flask', spots: [{ x: 7.35, y: 1.55, z: 0.35 }, { x: 21.3, y: 1.05, z: 5.4 }, { x: 18.4, y: 0.05, z: 8.35 }] },
  ],
  unlocks: [],
  stageEvent: 'northernLights',
  // Oslo's march, with more sea eagles (they own the strait) and the walruses spread through the later waves. At wave
  // 5 the trappers go first, so the sledge has somebody to overtake.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 10, delay: 18 },
        { unit: 'runner', count: 22, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 6, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'brute', count: 2, delay: 14 },
        { unit: 'flyer', count: 12, delay: 18 }, { unit: 'runner', count: 24, delay: 28 },
      ],
    },
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
    {
      groups: [
        { unit: 'flyer', count: 24, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 22, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'brute', count: 2, delay: 30 }, { unit: 'soldier', count: 20, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 5, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'flyer', count: 16, delay: 28 }, { unit: 'runner', count: 26, delay: 38 },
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
