import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. A band plays in the pavilion between the two rings, and the Waltz keeps time with
 * the wave being fought: counted from the wave's first spawn the pavilion is quiet for `calm` seconds, the band
 * tunes up for `warn`, and then plays `bars` bars of `bar` seconds each, and so on until the wave is cleared.
 * Whoever is on foot within `earshot` tiles of the pavilion dances (all but the Brutes and whoever has a title): in each bar two beats forward at `lead` times
 * their pace and one beat back at `back` times it, which comes to half their usual way, and on the first beat of
 * every bar a dancer mends `mend` of its full health. The floor is walked twice, once on the Ring and once on the
 * inner street, so a defence built round the pavilion has the dancers at its mercy for a long time, and one built
 * elsewhere sends them on the better for the exercise.
 */
export const WALTZ = {
  /** The first wave is fought in silence, so the city is learnt before the band joins in. */
  fromWave: 2,
  calm: 18,
  warn: 4,
  bars: 6,
  /** Seconds to a bar: three beats of half a second. */
  bar: 1.5,
  /** Share of its own pace a dancer makes on each of the two beats forward. */
  lead: 1.6,
  /** Share of its own pace a dancer goes back on the third beat. */
  back: 1.7,
  /** Share of its full health a dancer mends on the first beat of each bar. */
  mend: 0.03,
  /** The pavilion: the tile it stands on, between the Ring and the inner street. */
  pavilion: { x: 4, z: 5 },
  /** How far the music carries, in tiles from the pavilion. */
  earshot: 3.7,
};

/** Where the tram runs, for the art's `animate`: the stretch of the Ring the road does not use, [x0, z, x1]. */
export const TRAM_LINE = { z: 1, from: 13.4, to: 19.2 };

// Vienna (.claude/rules/worlds-and-maps.md, "Real cities"; decisions 25 and 50). The board is the city with north at the top of the
// page: the old town on its raised ground in the north-west, where the walls stood, with the Ring round it; the
// Danube canal down the east side and the Prater beyond it, with the giant wheel in the north-east corner; the
// river Wien along the south, running into the canal; the yellow palace, its garden and the colonnade on the hill
// in the south-west; and the cathedral in the low town between the old town and the canal. Rings and spokes:
//
//   the Prater → the bridge over the canal → the first spoke, west past the cathedral's north side → the second
//   spoke, south under the footbridge → round the foot of the cathedral's close → the Ring: west along the south side, up the
//   ramp on to the old town's ground, north up the west side past the pavilion, east along the north side → the
//   inner street, a second and tighter turn inside the first: west, south past the pavilion again, east along
//   the Graben → the footbridge, over the second spoke → the cathedral's west door.
//
// So the road goes over itself once, and for eight tiles on end the Ring and the inner street run side by side
// with two tiles of ground between them. The march passes within three tiles of Her before it has gone anywhere.
// Three levels: the meadows by the water (0), the low town (1) and the old town (4); the only other heights are
// the two steps of the ramp (2 and 3). The cathedral's close is a piece of the old town's ground that the second
// spoke has cut off from the rest: the spoke runs in the ditch, and the footbridge goes over it. The old town is
// the back of the board, so nothing stands between the camera and the road but the footbridge and the close.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'ssss.s.ss.s.ssssssss~~ss', //  0  the houses along the north side; the giant wheel at (22..23, 1..2)
  'ss.PPPPPPPP..sssssss~~ss', //  1  the Ring's north side; east of the old town it is the tram's alone
  'ss.P......P....s....~~ss', //  2  the town hall at (0..1, 1..2)
  'sssP..PPPPP.HPPPPPP.~~.s', //  3  the inner street's north side; the first spoke, (13..18, 3)
  'ss.P.HPss.sssP.s..P.~~..', //  4  the parliament at (0..1, 4..5)
  'sssPs.P.ss.ssP....PP~~PE', //  5  the pavilion at (4, 5); the palace wing at (8..9, 5); the coffee house at (11..12, 5); the canal bridge
  'ss.P..P....sHPsssss.~~..', //  6  the marble tables at (11, 6); the museum at (0..1, 6..7)
  'ss.P..P...PPPPsPPMss~~.s', //  7  the Graben; the footbridge over (13, 7) and (14, 7); Her at (17, 7), on her close
  'sssPP.PPPPP..P.HHss.~~.s', //  8  the second spoke on column 13; the cab rank at Her south door
  'ssssPH..H...HPPPPsss~~ss', //  9  the old town's south wall; the colonnade on the hill at (0..2, 9)
  'ssssP.s...s.....Psss~~ss', // 10  the ramp on column 4; the garden at (0..3, 10..11); the opera at (18..19, 10..11)
  'ssssP....PPPPPPPP.ss~~ss', // 11  the Ring's south side
  'ssssPPPPPP.......~~~~~ss', // 12  the park's pond at (17..19, 12)
  'sssss.s...~~~~~~~~~~~~ss', // 13  the yellow palace at (0..3, 13); the river Wien
  'ssssssss.s..s.....ss~~ss', // 14  the far bank
];

// Heights in half units, written out in full. 4 is the old town and Her close, 1 the low town, 0 the water and
// the meadows beside it. The ramp climbs column 4 from (4, 11) to (4, 9); (22, 5) is the bridge's head on the
// Prater side.
const elevation = [
  '444444444444411111110000',
  '444444444444411111110000',
  '444444444444411111110000',
  '444444444444411111110000',
  '444444444444411111110000',
  '444444444444411111110010',
  '444444444444411111110000',
  '444444444444411444440000',
  '444444444444411444440000',
  '444444444444411111110000',
  '111131111111111111110000',
  '111121111111111111110000',
  '111111111111111110000000',
  '111111111100000000000000',
  '111111111100000000000000',
];

export const vienna: WorldDef = {
  id: 'vienna',
  palette: {
    colors: { limestone: '#ECE5D3', kaiser: '#E9C25A', copper: '#6FA491', tram: '#C2473A', soot: '#2E3138', mocha: '#7A5642' },
    sky: ['#AEC3D6', '#E3DCCB', '#F4E6CC'],
    ground: '#E4DDCB', path: '#D9B98C', high: '#F5F0E2', cliff: '#B9AC97', water: '#5E94A0', waterDeep: '#40727F',
    accent: '#E9C25A', enemy: '#5A4A63', enemyTrim: '#E9C25A',
  },
  map: {
    terrain,
    elevation,
    routes: {
      ring: [
        [23, 5], [18, 5], [18, 3], [13, 3], [13, 9], [16, 9], [16, 11], [9, 11], [9, 12], [4, 12], [4, 8], [3, 8], [3, 1], [10, 1], [10, 3], [6, 3],
        [6, 8], [10, 8], [10, 7], [17, 7],
      ],
    },
    // The crows do not cut across to Her from the bridge, near as she is: they go round the old town first, as the road does.
    airRoutes: { ring: [[23, 5], [18.5, 2.6], [12.5, 1.6], [6.5, 2.4], [4.4, 6], [6.5, 10.2], [11.5, 10.4], [15, 9], [17, 7]] },
    bridges: [
      // The bridge over the canal from the Prater: stone, low, two arches' worth of water under it.
      { from: [22, 5], to: [19, 5], style: 'canal' },
      // The footbridge from the old town's wall over the second spoke, to a stair head in the low town.
      { from: [12, 7], to: [15, 7], style: 'foot' },
    ],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'paving', x: 17, z: 7, rot: 0, scale: 1 },
      { type: 'rails', x: 17, z: 7, rot: 0, scale: 1 },
      { type: 'quays', x: 17, z: 7, rot: 0, scale: 1 },
      // The west side, outside the Ring: the town hall, the parliament and the museum, with their gardens.
      { type: 'tree', x: 0, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 1, z: 0, rot: 0, scale: 0.9 },
      { type: 'tree', x: 2, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 3, z: 0, rot: 0, scale: 0.85 },
      { type: 'townHall', x: 0.5, z: 1.5, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 3, rot: 0, scale: 0.9 },
      { type: 'tree', x: 1, z: 3, rot: 0, scale: 1 },
      { type: 'bench', x: 2, z: 3, rot: 0, scale: 1 },
      { type: 'parliament', x: 0.5, z: 4.5, rot: 0, scale: 1 },
      { type: 'fountain', x: 2, z: 5, rot: 0, scale: 1 },
      { type: 'museum', x: 0.5, z: 6.5, rot: 0, scale: 1 },
      { type: 'tree', x: 0, z: 8, rot: 0, scale: 1 },
      { type: 'hedge', x: 1, z: 8, rot: 0, scale: 1 },
      { type: 'tree', x: 2, z: 8, rot: 0, scale: 0.9 },
      { type: 'tree', x: 3, z: 9, rot: 0, scale: 0.8 },
      // The houses along the north side: five storeys, a cornice, a dome on the corner ones.
      { type: 'block', x: 5, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'block', x: 7, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'block', x: 8, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 10, z: 0, rot: 0, scale: 1, n: 3 },
      { type: 'block', x: 12, z: 0, rot: 0, scale: 1, n: 4 },
      { type: 'tree', x: 13, z: 0, rot: 0, scale: 1 },
      { type: 'block', x: 14, z: 0, rot: 0, scale: 1, n: 5 },
      { type: 'block', x: 15, z: 0, rot: 0, scale: 1, n: 6 },
      { type: 'tree', x: 16, z: 0, rot: 0, scale: 0.9 },
      { type: 'block', x: 17, z: 0, rot: 0, scale: 1, n: 7 },
      { type: 'tree', x: 18, z: 0, rot: 0, scale: 1 },
      { type: 'tree', x: 19, z: 0, rot: 0, scale: 0.85 },
      // Between the rings: the pavilion where the band plays.
      { type: 'pavilion', x: 4, z: 5, rot: 0, scale: 1 },
      // Inside the inner street: the palace's curved wing on its lawn, and the coffee house on the old town's east wall.
      { type: 'hedge', x: 7, z: 4, rot: 0, scale: 1 },
      { type: 'fountain', x: 8, z: 4, rot: 0, scale: 1 },
      { type: 'wing', x: 8.5, z: 5, rot: 0, scale: 1 },
      { type: 'tree', x: 10, z: 4, rot: 0, scale: 0.8 },
      { type: 'column', x: 11, z: 4, rot: 0, scale: 1 },
      { type: 'bench', x: 12, z: 4, rot: 0, scale: 1 },
      { type: 'coffeeHouse', x: 11.5, z: 5, rot: 0, scale: 1 },
      { type: 'tables', x: 11, z: 6, rot: 0, scale: 1 },
      // The low town north of the first spoke: the tram's end of the Ring and its stop.
      { type: 'stop', x: 15, z: 2, rot: 0, scale: 1 },
      { type: 'column', x: 15, z: 4, rot: 0, scale: 1 },
      // Behind the cathedral's close: low things, they are half out of sight.
      { type: 'hedge', x: 14, z: 6, rot: 0, scale: 1 },
      { type: 'lamp', x: 16, z: 6, rot: 0, scale: 1 },
      { type: 'hedge', x: 18, z: 6, rot: 0, scale: 1 },
      // Her square: the cab rank at the south door.
      { type: 'fiaker', x: 17, z: 8, rot: 0, scale: 1 },
      // The opera on the Ring, and the park along the river with its pond.
      { type: 'tree', x: 17, z: 9, rot: 0, scale: 0.8 },
      { type: 'tree', x: 18, z: 9, rot: 0, scale: 0.9 },
      { type: 'tree', x: 19, z: 9, rot: 0, scale: 0.8 },
      { type: 'hedge', x: 17, z: 10, rot: 0, scale: 1 },
      { type: 'opera', x: 18.5, z: 10.5, rot: 0, scale: 1 },
      // Under the old town's south wall.
      { type: 'tree', x: 6, z: 10, rot: 0, scale: 0.8 },
      { type: 'lamp', x: 10, z: 10, rot: 0, scale: 1 },
      // The yellow palace: the colonnade on the hill, the garden, the palace, and its forecourt.
      { type: 'colonnade', x: 1, z: 9, rot: 0, scale: 1 },
      { type: 'parterre', x: 1.5, z: 10.5, rot: 0, scale: 1 },
      { type: 'hedge', x: 0, z: 12, rot: 0, scale: 1 },
      { type: 'fountain', x: 1, z: 12, rot: 0, scale: 1 },
      { type: 'hedge', x: 2, z: 12, rot: 0, scale: 1 },
      { type: 'fiaker', x: 3, z: 12, rot: 0, scale: 1 },
      { type: 'palace', x: 1.5, z: 13, rot: 0, scale: 1 },
      { type: 'lamp', x: 0, z: 14, rot: 0, scale: 1 },
      { type: 'obelisk', x: 1, z: 14, rot: 0, scale: 1 },
      { type: 'obelisk', x: 2, z: 14, rot: 0, scale: 1 },
      { type: 'lamp', x: 3, z: 14, rot: 0, scale: 1 },
      // The south edge: the market, low, because it is in front of everything.
      { type: 'tree', x: 4, z: 13, rot: 0, scale: 0.7 },
      { type: 'bench', x: 6, z: 13, rot: 0, scale: 1 },
      { type: 'stalls', x: 4.5, z: 14, rot: 0, scale: 1 },
      { type: 'stalls', x: 6.5, z: 14, rot: 0, scale: 1 },
      { type: 'column', x: 9, z: 14, rot: 0, scale: 1 },
      { type: 'lamp', x: 12, z: 14, rot: 0, scale: 1 },
      { type: 'hedge', x: 18, z: 14, rot: 0, scale: 1 },
      { type: 'tables', x: 19, z: 14, rot: 0, scale: 1 },
      // The Prater: the giant wheel, chestnuts, a cab, a roundabout and tables under the trees.
      { type: 'wheel', x: 22.5, z: 1.4, rot: 0, scale: 1 },
      { type: 'tree', x: 22, z: 0, rot: 0, scale: 0.9 },
      { type: 'fiaker', x: 23, z: 3, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 7, rot: 0, scale: 0.9 },
      { type: 'tables', x: 23, z: 8, rot: 0, scale: 1 },
      { type: 'tree', x: 22, z: 9, rot: 0, scale: 1 },
      { type: 'tree', x: 23, z: 10, rot: 0, scale: 0.9 },
      { type: 'roundabout', x: 22.5, z: 11.5, rot: 0, scale: 1 },
      { type: 'tree', x: 22, z: 13, rot: 0, scale: 0.9 },
      { type: 'tree', x: 23, z: 13, rot: 0, scale: 1 },
      { type: 'hedge', x: 22, z: 14, rot: 0, scale: 1 },
      // Afloat: one excursion boat at its landing. It keeps its own tile (.claude/rules/worlds-and-maps.md, AFLOAT).
      { type: 'boat', x: 21, z: 10, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 13.5, z: 7, kind: 'footbridge', note: 'The footbridge could be closed for a ball and send the march round by the opera a second time.' },
  },
  miniBoss: {
    id: 'dancingMaster', defence: 'none', healthMul: 1, speedMul: 0.9, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // He calls a waltz of his own: whoever is on foot near him dances, and mends as the band's dancers do.
      { type: 'allesWalzer', every: 13, telegraph: 2, params: { bars: 4, earshot: 3.5, cancelable: 1 } },
      // He changes places with whoever is furthest up the road within reach.
      { type: 'changePartners', every: 8, telegraph: 1.5, params: { reach: 5, cancelable: 1 } },
    ],
  },
  boss: {
    id: 'basilisk', defence: 'armour', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // Whatever looks at him turns to stone: every tower that has him in reach. A Sun Prism shows him himself.
      { type: 'gaze', every: 12, telegraph: 2, params: { stone: 4, mirror: 3, vuln: 1.5 } },
      // He was hatched by a toad, and they still come when he calls.
      { type: 'escort', every: 9, telegraph: 0, params: { role: 0, count: 3 } },
      // At two fifths of his health the scales split and he comes on faster.
      { type: 'enrage', atHp: [0.4], telegraph: 1, params: { shedArmour: 1, speedMul: 1.3 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'storm',
  music: { key: 'D', scale: [0, 2, 4, 5, 7, 9, 11], bpm: 60 },
  eggs: [
    // A slice of chocolate cake on a marble table. Each table stands where nothing can be built in front of it.
    { id: 'vienna.torte', spots: [{ x: 11.18, y: 2.36, z: 6.2 }, { x: 23.18, y: 0.36, z: 8.2 }, { x: 19.18, y: 0.36, z: 14.2 }] },
    // The glass of water that comes with every coffee, on a bench where nobody ordered one.
    { id: 'vienna.water', spots: [{ x: 2.12, y: 2.15, z: 3.04 }, { x: 6.12, y: 0.65, z: 13.04 }, { x: 12.12, y: 2.15, z: 4.04 }] },
    // A white horse from the riding school, standing in a cab rank as if it belonged there.
    { id: 'vienna.horse', spots: [{ x: 17.28, y: 2, z: 8.32 }, { x: 3.28, y: 0.5, z: 12.32 }, { x: 23.28, y: 0, z: 3.32 }] },
  ],
  unlocks: [],
  stageEvent: 'theWaltz',
  // Copenhagen's march, a little thinner on foot (the road is a quarter longer) and with more in the air: the crows
  // go round the old town as the road does, over ground no water form can reach.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 7, delay: 18 },
        { unit: 'runner', count: 24, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 15, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 16, delay: 18 },
        { unit: 'runner', count: 26, delay: 28 },
      ],
    },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 18, delay: 3 }, { unit: 'runner', count: 22, delay: 14 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 24, delay: 34 },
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
