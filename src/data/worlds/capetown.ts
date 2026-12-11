import type { WorldDef } from '../types';

/**
 * Numbers for the stage event, the Cape Doctor: the south-easter that blows the city clean and lays the tablecloth
 * on the mountain. It keeps time with the wave being fought: counted from the wave's first spawn the air is still for
 * `calm` seconds, the cloth gathers on the mountain for `warn`, and the wind blows for `blow`, and so on until the
 * wave is cleared. It blows from the mountain to the bay (on this board from the top of the page towards the
 * bottom right): anybody on foot walking with it at their back goes `tail` times their own pace, anybody walking into
 * it `head` times, and the gulls hang in it at `hang`.
 */
export const DOCTOR = {
  /** The first wave is fought in still air, so the city is learnt before the wind gets up. */
  fromWave: 2,
  calm: 20,
  warn: 4,
  blow: 10,
  /** Share of their own pace for those walking away from the mountain, the wind behind them. */
  tail: 1.5,
  /** Share of their own pace for those walking up towards the mountain, into the wind. */
  head: 0.9,
  /** Share of their own pace at which the gulls make headway, hanging in the wind. */
  hang: 0.6,
};

/** Where the cable car runs (the art's `animate` reads this): from the lower station up to the top of the table. */
export const CABLE = { from: { x: 16.3, z: 2.2 }, to: { x: 14.2, z: 0.62 } };

/**
 * Water nothing floats on (the art's `ships` reads these): two ships at anchor in the bay, the three tiles the
 * container ship takes alongside the quay below the Castle, and the two the boats in the cove by the jetty take.
 * They stay water, so that no build tile beside them loses its place by the sea.
 */
export const MOORED: { anchored: [number, number][]; alongside: [number, number][]; cove: [number, number][] } = {
  anchored: [[6, 13], [11, 14]],
  alongside: [[0, 12], [1, 12], [2, 12]],
  cove: [[20, 14], [21, 14]],
};

// Cape Town (.claude/rules/worlds-and-maps.md, "Real cities"), the last world, and the one city off the European map.
// The board is the city as it is seen from a ship in Table Bay: south at the top of the page, so the mountain stands
// at the back and the bay lies in front. Table Mountain runs across the back with Devil's Peak at its east (left)
// end and Lion's Head across the gap at its west (right) end; the City Bowl falls from the foot of the mountain to the
// foreshore; the Bo-Kaap climbs the lower slope of Signal Hill on the right, and the hill itself trails away from Lion's
// Head along the back; the Castle of Good Hope stands on the old shore to the left, with the container quay, its cranes
// and a ship alongside in front of it and the city's taller blocks up the edge behind it; the harbour and its
// waterfront, with the clock tower, the little swing bridge, the old warehouse sheds and the big wheel, are front right,
// with the white beach and the penguins in the corner beyond them.
//
//   ashore on the jetty → along the waterfront and over the swing bridge → up into the city → east along the
//   foreshore street to the Castle → back west a street higher, beside its own way → up past the Company's Garden →
//   west again to the foot of the Bo-Kaap → up Wale Street → east along the road at the foot of the mountain, above
//   its own way west → up the zig-zag path to the top of the table, where Her is.
//
// So the road climbs the bowl in long switchbacks, each street running back beside the one below it, the way the
// streets of the city and the paths up the mountain really do. Ground rises from the water's edge to the mountain in
// half-unit terraces: the quays and the foreshore (0.5), the City Bowl (1), the foot of the mountain (1.5), the scree
// below the cliffs (2) and the table (2.5), Her highest of all. The ground only ever falls towards the camera.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  'ssssssssssssssssssssssss', //  0  Devil's Peak (0..4); the saddle; the table (6..16); the Nek; Lion's Head (18..21); Signal Hill
  'sssssHsssssssMsssHssssss', //  1  Her, the top of the table, at (13, 1); a perch on each shoulder
  'ssss....H..PPP..s.ssssss', //  2  the top of the zig-zag; the cable car's lower station at (16, 2)
  'sss........P...H....ssss', //  3  the zig-zag path; the Bo-Kaap's top streets, (20..23, 3..7)
  'ss.........PPPPPPPP.ssss', //  4  the road along the foot of the mountain
  's.....H...s.......P.ssss', //  5  Wale Street, up through the Bo-Kaap at (18, 4..6)
  's........ss.PPPPPPP.ssss', //  6  the Company's Garden, (9..10, 6..7); the street west to the Bo-Kaap
  'ss.......ss.P..H....ssss', //  7
  'ss....PPPPPPP......sssss', //  8  the street back west, beside the foreshore street; the sheds and the wheel, (20..23, 8..10)
  'ssss..P.............ssss', //  9  the Castle, (0..3, 9..10); Green Point and the beach at the right
  'ssss..PPPPPPPP......ssss', // 10  the foreshore street, east to the Castle
  'sss..........P.~~~.s.sss', // 11  the container quay, (0..2, 11); the harbour basin, (15..17, 11..12); the clock tower at (19, 11)
  '~~~~.s.......PP~~~PP.sss', // 12  the ship alongside, (0..2, 12); the waterfront and the swing bridge, from (18, 12) to (14, 12)
  '~~~~~~~~~~~~~~~~~~~P~sss', // 13  the bay; the jetty; the beach and its penguins, (21..23, 11..14)
  '~~~~~~~~~~~~~~~~~~~E~~ss', // 14  ashore at the jetty's end, (19, 14); the boats in the cove, (20..21, 14)
];

// Heights in half units, written out in full. 5 is the table and Her on it, 4 the scree under the cliffs and the
// shoulders of the peaks, 3 the foot of the mountain, 2 the upper City Bowl, 1 the foreshore and the quays, 0 the bay.
const elevation = [
  '444445555555555554444433',
  '444444555555555554444433',
  '444444444444444444444433',
  '333333333333333333333333',
  '333333333333333333333333',
  '222222222222222222222222',
  '222222222222222222222222',
  '111111111111111111111111',
  '111111111111111111111111',
  '111111111111111111111111',
  '111111111111111111111111',
  '111111111111111000111111',
  '000011111111111000111111',
  '000000000000000000010111',
  '000000000000000000010011',
];

export const capetown: WorldDef = {
  id: 'capetown',
  palette: {
    colors: { sandstone: '#9C9A91', fynbos: '#6E8B4E', pink: '#E487A6', lime: '#B9D35C', atlantic: '#2E77A8', cloud: '#F5F7F8' },
    sky: ['#3E86C6', '#9ACBEA', '#F6E7C9'],
    ground: '#DCD4B8', path: '#B8AC94', high: '#E9E3CB', cliff: '#8D8A82', water: '#3A8DBE', waterDeep: '#22608E',
    accent: '#E487A6', enemy: '#3B4250', enemyTrim: '#E487A6',
  },
  map: {
    terrain,
    elevation,
    routes: {
      tafelberg: [
        [19, 14], [19, 12], [13, 12], [13, 10], [6, 10], [6, 8], [12, 8], [12, 6], [18, 6], [18, 4], [11, 4], [11, 2], [13, 2], [13, 1],
      ],
    },
    // The gulls come in off the bay over the harbour, cut across the city and ride up the mountain's face.
    airRoutes: { tafelberg: [[19, 14], [16, 10.5], [10, 9], [8, 5.5], [12, 3.5], [13, 1]] },
    bridges: [
      // The little swing bridge across the cut between the two basins, by the clock tower.
      { from: [18, 12], to: [14, 12], style: 'swing' },
    ],
    reefs: [...MOORED.anchored, ...MOORED.alongside, ...MOORED.cove],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'fynbos', x: 13, z: 1, rot: 0, scale: 1 },
      { type: 'quays', x: 13, z: 1, rot: 0, scale: 1 },
      { type: 'sand', x: 13, z: 1, rot: 0, scale: 1 },
      // The peaks either side of her: Devil's Peak and its saddle to the east, Lion's Head across the Nek to the west
      // with Signal Hill trailing from it.
      { type: 'devilsPeak', x: 2, z: 0.6, rot: 0, scale: 1 },
      { type: 'lionsHead', x: 19.7, z: 0.5, rot: 0, scale: 1 },
      { type: 'stonePine', x: 2.2, z: 3, rot: 0, scale: 0.9 },
      { type: 'stonePine', x: 0.1, z: 3.1, rot: 0, scale: 0.8 },
      { type: 'protea', x: 3, z: 2.2, rot: 0, scale: 1 },
      { type: 'protea', x: 22, z: 2, rot: 0, scale: 1 },
      // The cable car's lower station on the road at the foot of the cliffs.
      { type: 'cableStation', x: 16, z: 2, rot: 0, scale: 1 },
      // The Bo-Kaap: flat-roofed houses in pink, lime, blue and yellow on the slope of Signal Hill.
      { type: 'house', x: 20, z: 3, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 21, z: 3, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 22, z: 3, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 23, z: 3, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 20, z: 4, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 21, z: 4, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 22, z: 4, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 23, z: 4, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 20, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 21, z: 5, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 22, z: 5, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 23, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 20, z: 6, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 21, z: 6, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 22, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 23, z: 6, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 20, z: 7, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 21, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'stonePine', x: 22, z: 7, rot: 0, scale: 0.8 },
      { type: 'house', x: 23, z: 7, rot: 0, scale: 1, n: 1 },
      // The Company's Garden, between the streets, and an old gabled house at its head.
      { type: 'garden', x: 9.5, z: 6.5, rot: 0, scale: 1 },
      { type: 'oldHouse', x: 10, z: 5, rot: 0, scale: 1 },
      // The city's taller blocks, up the eastern edge where they stand in front of nothing, and two old houses above them.
      { type: 'oldHouse', x: 1, z: 4, rot: 0, scale: 1, n: 1 },
      { type: 'oldHouse', x: 0, z: 4, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 0, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'block', x: 0, z: 6, rot: 0, scale: 1, n: 1 },
      { type: 'block', x: 0, z: 7, rot: 0, scale: 1, n: 0 },
      { type: 'oldHouse', x: 1, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'block', x: 1, z: 8, rot: 0, scale: 1, n: 3 },
      { type: 'palm', x: 0, z: 7.8, rot: 0, scale: 0.8 },
      // The Castle of Good Hope: a low five-pointed star on the old shore.
      { type: 'castle', x: 1.6, z: 9.8, rot: 0, scale: 1 },
      // The container quay in front of it: the boxes in their rows, and two cranes reaching out over the ship.
      { type: 'containers', x: 1, z: 11, rot: 0, scale: 1 },
      { type: 'crane', x: 0.45, z: 11.25, rot: 0, scale: 1 },
      { type: 'crane', x: 1.8, z: 11.25, rot: 0, scale: 1, n: 1 },
      { type: 'palm', x: 5, z: 12, rot: 0, scale: 0.9 },
      // The waterfront: the clock tower by the swing bridge, and everything afloat (the ships at anchor in the bay,
      // the container ship alongside, the boats in the cove).
      { type: 'clockTower', x: 19, z: 11, rot: 0, scale: 1 },
      { type: 'ships', x: 13, z: 1, rot: 0, scale: 1 },
      // Behind the quay, the old warehouse sheds in a row, and the big wheel where Green Point meets the beach.
      { type: 'shed', x: 20.45, z: 8.55, rot: 0, scale: 1 },
      { type: 'shed', x: 21.15, z: 8.55, rot: 0, scale: 1, n: 1 },
      { type: 'shed', x: 21.85, z: 8.55, rot: 0, scale: 1, n: 2 },
      { type: 'wheel', x: 22.2, z: 10.4, rot: 0, scale: 1 },
      // Green Point and the long white beach in the corner, with its penguins.
      { type: 'palm', x: 19.75, z: 9, rot: 0, scale: 0.85 },
      { type: 'lighthouse', x: 22.95, z: 9.4, rot: 0, scale: 1 },
      { type: 'palm', x: 22.9, z: 8.2, rot: 0, scale: 0.9 },
      { type: 'umbrella', x: 20.6, z: 10.15, rot: 0, scale: 1 },
      { type: 'umbrella', x: 23, z: 11, rot: 0, scale: 1, n: 1 },
      { type: 'penguins', x: 22, z: 13, rot: 0, scale: 1 },
      { type: 'penguins', x: 21.4, z: 12, rot: 0, scale: 0.8, n: 1 },
      { type: 'penguins', x: 23, z: 14, rot: 0, scale: 0.9, n: 2 },
    ],
    shiftSite: { x: 16, z: 3, kind: 'cableCar', note: 'The cable car could be stopped for a wave, and the road at the lower station closed.' },
  },
  miniBoss: {
    id: 'dutchman', defence: 'ward', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // It goes as thin as the fog it sails in, and most of what is thrown at it goes through.
      { type: 'fade', every: 10, telegraph: 1, params: { duration: 3, taken: 0.3, cancelable: 1 } },
      // Doomed never to make port: the first time it is sunk, it comes back out of the fog further down the road.
      { type: 'neverPort', telegraph: 0, params: { hp: 0.35, delay: 2.5, back: 3 } },
    ],
  },
  boss: {
    id: 'adamastor', defence: 'armour', healthMul: 1, speedMul: 0.8, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // He lifts his arms and a squall breaks over the towers round him: they work at half their pace until it passes.
      { type: 'squall', every: 12, telegraph: 2, params: { range: 3.5, rate: 0.5, duration: 5, halt: 1, cancelable: 1 } },
      // He tears a rock off the mountain and throws it at the costliest tower he can reach.
      { type: 'boulder', every: 16, telegraph: 1.5, params: { range: 5, stun: 4, halt: 1 } },
      // Half his health gone, the storm stays with him: towers near him work at seven tenths of their pace.
      { type: 'capeOfStorms', atHp: [0.5], telegraph: 1.5, params: { radius: 2.5, rate: 0.7 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'frost',
  music: { key: 'C', scale: [0, 2, 4, 7, 9], bpm: 62 },
  eggs: [
    // A protea, the big pink flower of the mountain's scrub: on the Nek below Lion's Head, in the Company's Garden, on the shoulder of Signal Hill.
    { id: 'capetown.protea', spots: [{ x: 19.4, y: 2.05, z: 2.3 }, { x: 9.25, y: 1.05, z: 6.35 }, { x: 22.3, y: 1.55, z: 1.3 }] },
    // A koesister, spiced and rolled in coconut: on a doorstep in the Bo-Kaap, high or low, or on the quay by the clock tower.
    { id: 'capetown.koesister', spots: [{ x: 22.6, y: 1.05, z: 6.45 }, { x: 21.3, y: 1.55, z: 3.45 }, { x: 21.3, y: 0.55, z: 11.4 }] },
    // A picnic basket the baboons have been through: on the beach, on the grass at Green Point, by the Castle's moat.
    { id: 'capetown.picnic', spots: [{ x: 22.5, y: 0.55, z: 12.6 }, { x: 20.4, y: 0.55, z: 9.4 }, { x: 0.4, y: 0.55, z: 8.3 }] },
  ],
  unlocks: [],
  stageEvent: 'capeDoctor',
  // Oslo's march, a little heavier at the end: the last world. Penguins go first in wave 5, so that the Dutchman
  // has somebody to sail behind, and the baboons come down off the mountain in waves 4, 7 and 9.
  waves: [
    { groups: [{ unit: 'runner', count: 24, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 14, delay: 0 }, { unit: 'runner', count: 18, delay: 10 }, { unit: 'flyer', count: 8, delay: 18 },
        { unit: 'runner', count: 24, delay: 24 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 12, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 5, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'brute', count: 2, delay: 14 },
        { unit: 'runner', count: 16, delay: 18 }, { unit: 'runner', count: 24, delay: 28 },
      ],
    },
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
    {
      groups: [
        { unit: 'flyer', count: 22, delay: 0 }, { unit: 'shieldbearer', count: 10, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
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
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 20, delay: 6 }, { unit: 'shieldbearer', count: 10, delay: 10 },
        { unit: 'soldier', count: 20, delay: 18 }, { unit: 'soldier', count: 22, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'shieldbearer', count: 18, delay: 3 }, { unit: 'soldier', count: 22, delay: 8 },
        { unit: 'runner', count: 26, delay: 20 }, { unit: 'runner', count: 28, delay: 38 },
      ],
    },
    {
      groups: [
        { unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 16, delay: 7 }, { unit: 'runner', count: 18, delay: 28 },
        { unit: 'shieldbearer', count: 6, delay: 44 }, { unit: 'flyer', count: 12, delay: 50 },
      ],
    },
  ],
};
