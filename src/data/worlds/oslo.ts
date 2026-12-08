import type { WorldDef } from '../types';

/**
 * Numbers for the stage event. Snow comes in with the wave being fought: counted from the wave's first spawn the sky
 * is clear for `calm` seconds, the flakes thicken for `warn`, and it snows for `snow`, and so on until the wave is
 * cleared. While it snows everybody on foot trudges at `trudge` of their own pace, and every tower sees `sight` of its
 * range, except the Frost tower, whose weather it is.
 */
export const SNOW = {
  /** The first wave is fought under a clear sky, so the city is learnt before the weather turns. */
  fromWave: 2,
  calm: 22,
  warn: 4,
  snow: 10,
  /** Share of their own pace at which they walk while it snows. */
  trudge: 0.8,
  /** Share of its range a tower sees through the snow. */
  sight: 0.85,
};

/** Where the blue tram runs (the art's `animate` reads this): to and fro along row `z`, past the skating rink. */
export const TRAM_LINE = { z: 8, from: 11, to: 17 };

// Oslo (.claude/rules/worlds-and-maps.md, "Real cities"), in winter, at Christmas. The board is the city with north at
// the top of the page: Frogner Park in the north-west with the Monolith at the end of its axis and the bridge over the
// pond, the Palace on its hill to the east of it, Karl Johan running east from the Palace to the Parliament and its
// two stone lions, the skating rink and the Christmas tree in the narrow park between Karl Johan and Stortingsgata,
// the National Theatre at the west end of that, the City Hall on the harbour, the fortress on its point, and in the
// south-east, on the water, the Opera with the Munch Museum beside it.
//
//   in at the park's gate → north up the axis, over the bridge across the pond → along the foot of the Monolith's
//   terrace → down the park's east side → up the Palace hill and along the Palace front → down Karl Johan to the
//   lions → back west along Stortingsgata, beside its own way down → past the National Theatre to the harbour → east
//   along the harbour, behind the fortress → up the Opera's sloping roof to Her.
//
// So the road runs beside itself on Karl Johan and Stortingsgata, two tiles apart along the skating rink.
// Two levels and the slopes between them: the city and the fjord (0), and at 1 unit the park's upper terrace, the
// Palace hill and the Opera's roof. The pond's bridge stands on two heads half a unit up, and the fortress is half a
// unit above the harbour street. The ground only ever falls towards the camera, except where the road climbs.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ssss..ssss...sss..ssss ', //  0  the Monolith's terrace (1..4, 0..1); the Palace park; snowy roofs
  ' ssss.Hssss...sss...sss ', //  1  the Palace, (8..10, 1..3), on its hill
  '...PPPPssss.......ssss. ', //  2  along the foot of the terrace
  '..HP.HPssss.H..ss...s.. ', //  3  high ground between the park's two legs at (2, 3) and (5, 3)
  's..P..P.PPPP......s.... ', //  4  the pond's north head at (3, 4); the Palace front
  ' ~~~~~P.P..PPPPPPPss... ', //  5  the pond; Karl Johan, (11..17, 5); the Parliament at (18..19, 5..7)
  ' ~~~~sPPP..sss.H.Pss..s ', //  6  the market hut, the skating rink and the tree, (11..13, 6); the lions at (18, 5) and (18, 7)
  'ss.P......PPPPPPPPssssss', //  7  the pond's south head at (3, 7); Stortingsgata
  's..P..ssssPsssssss..ssss', //  8  the National Theatre, (7..9, 8..9); the tram's rails, (11..17, 8)
  'EPPP...sssP........sssss', //  9  the park's gate at (0, 9); the Munch Museum at (21..22, 8..10)
  ' s.....sssPPPPPPPPsssss ', // 10  the City Hall, (8..9, 10..11); the harbour street
  '  s...~~ss...HsssPPPPMss', // 11  the fortress on its point, (13..16, 11..12); the Opera's roof up to Her at (21, 11)
  '   s.~~~~~~~~ssss~~~ss~ ', // 12
  '    ~~~~~~~~~~~~~~~~~~~ ', // 13  the fjord
  '     ~~~~~~~~~~~~~~~~~  ', // 14
];

// Heights in half units, written out in full. 2 is the park's terrace, the Palace hill and the Opera; 1 the fortress,
// the pond's bridge heads and the slopes; 0 the city and the fjord.
const elevation = [
  ' 2222222222220000000000 ',
  ' 2222222222220000000000 ',
  '22222222222220000000000 ',
  '22222222222220000000000 ',
  '11111111222100000000000 ', // (3, 4): the pond's north head; (8..10, 4): the Palace front, at the top of the hill
  ' 0000000100000000000000 ', // (8, 5): halfway up the hill
  ' 0000000000000000000000 ',
  '000100000000000000000000', // (3, 7): the pond's south head
  '000000000000000000000000',
  '000000000000000000000000',
  ' 0000000000000000000000 ',
  '  0000000000011110122222', // (13..16, 11): the fortress; (18, 11) and on: the Opera's roof, rising to Her
  '   00000000001111000000 ',
  '    0000000000000000000 ',
  '     00000000000000000  ',
];

export const oslo: WorldDef = {
  id: 'oslo',
  palette: {
    colors: { snow: '#F3F5F9', ochre: '#D7A645', tram: '#2F5E9C', fjord: '#3F6F88', pine: '#3D6650', red: '#C4412F' },
    sky: ['#34456A', '#8E8FB2', '#EDB89C'],
    ground: '#E4E9F0', path: '#B4ADA6', high: '#F4F6FA', cliff: '#A3ABB8', water: '#4A7891', waterDeep: '#2D556B',
    accent: '#C4412F', enemy: '#3A3F57', enemyTrim: '#C4412F',
  },
  map: {
    terrain,
    elevation,
    routes: {
      karlJohan: [
        [0, 9], [3, 9], [3, 2], [6, 2], [6, 6], [8, 6], [8, 4], [11, 4], [11, 5], [17, 5], [17, 7], [10, 7], [10, 10], [17, 10],
        [17, 11], [21, 11],
      ],
    },
    // The gulls cut across the park, the Palace hill, the rink and the harbour.
    airRoutes: { karlJohan: [[0, 9], [4, 6], [8, 4.5], [13, 6.5], [15, 9], [21, 11]] },
    bridges: [
      // The bridge across the pond in the park, on the axis from the gate to the Monolith.
      { from: [3, 7], to: [3, 4], style: 'granite' },
    ],
    // Water nothing floats on: a ferry at the City Hall quay.
    reefs: [[9, 12]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'snowfield', x: 21, z: 11, rot: 0, scale: 1 },
      { type: 'quays', x: 21, z: 11, rot: 0, scale: 1 },
      { type: 'rails', x: 21, z: 11, rot: 0, scale: 1 },
      { type: 'ice', x: 21, z: 11, rot: 0, scale: 1 },
      // Frogner Park: the Monolith on its terrace, granite figures round it, snowy trees and the pond's edge.
      { type: 'monolith', x: 2.5, z: 0.5, rot: 0, scale: 1 },
      { type: 'pine', x: 1, z: 1, rot: 0, scale: 0.8 },
      { type: 'birch', x: 0, z: 4, rot: 0, scale: 0.9 },
      { type: 'figures', x: 5, z: 6, rot: 0, scale: 1 },
      { type: 'pine', x: 0, z: 7, rot: 0, scale: 0.9 },
      { type: 'birch', x: 1, z: 7, rot: 0, scale: 0.8 },
      { type: 'pine', x: 0, z: 8, rot: 0, scale: 0.7 },
      { type: 'birch', x: 1, z: 10, rot: 0, scale: 0.8 },
      // The Palace on its hill, with its park behind it.
      { type: 'palace', x: 9, z: 2, rot: 0, scale: 1 },
      { type: 'birch', x: 7, z: 0, rot: 0, scale: 0.9 },
      { type: 'pine', x: 7, z: 1, rot: 0, scale: 0.8 },
      { type: 'birch', x: 7, z: 2, rot: 0, scale: 0.85 },
      { type: 'pine', x: 7, z: 3, rot: 0, scale: 0.7 },
      // The snowy roofs of the town behind Karl Johan.
      { type: 'house', x: 14, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 15, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 16, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 14, z: 1, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 15, z: 1, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 16, z: 1, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 19, z: 0, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 20, z: 0, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 21, z: 0, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 22, z: 0, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 20, z: 1, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 21, z: 1, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 22, z: 1, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 18, z: 2, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 19, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'pine', x: 20, z: 2, rot: 0, scale: 0.8 },
      { type: 'house', x: 21, z: 2, rot: 0, scale: 1, n: 3 },
      { type: 'pine', x: 15, z: 3, rot: 0, scale: 0.75 },
      { type: 'house', x: 16, z: 3, rot: 0, scale: 1, n: 1 },
      { type: 'lamp', x: 20, z: 3, rot: 0, scale: 1 },
      { type: 'pine', x: 18, z: 4, rot: 0, scale: 0.7 },
      // The Parliament and the two lions on the slope in front of it.
      { type: 'storting', x: 18.6, z: 6, rot: 0, scale: 1 },
      { type: 'lion', x: 18, z: 5, rot: 0, scale: 1 },
      { type: 'lion', x: 18, z: 7, rot: 0, scale: 1 },
      // The narrow park between the two streets: the rink, the Christmas tree, and the market's huts.
      { type: 'rink', x: 12, z: 6, rot: 0, scale: 1 },
      { type: 'tree', x: 13, z: 6, rot: 0, scale: 1 },
      { type: 'hut', x: 11, z: 6, rot: 0, scale: 1, n: 0 },
      { type: 'hut', x: 22, z: 6, rot: 0, scale: 1, n: 1 },
      // The National Theatre, the tram's stop and its rails.
      { type: 'theatre', x: 8, z: 8.5, rot: 0, scale: 1 },
      { type: 'stop', x: 11, z: 8, rot: 0, scale: 1 },
      { type: 'pine', x: 6, z: 8, rot: 0, scale: 0.7 },
      // The City Hall on the harbour: two brick towers and the low block between them.
      { type: 'cityHall', x: 8.5, z: 10.5, rot: 0, scale: 1 },
      { type: 'ferry', x: 9, z: 12, rot: 0, scale: 1 },
      // The fortress on its point.
      { type: 'fortress', x: 14.5, z: 11.5, rot: 0, scale: 1 },
      // The east side: the Munch Museum, tall and leaning, and the quay in front of it.
      { type: 'munch', x: 22.9, z: 8.75, rot: 0, scale: 1 },
      { type: 'house', x: 20, z: 7, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 21, z: 7, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 22, z: 7, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 23, z: 7, rot: 0, scale: 1, n: 3 },
      { type: 'pine', x: 20, z: 8, rot: 0, scale: 0.7 },
      { type: 'lamp', x: 19, z: 9, rot: 0, scale: 1 },
      { type: 'lamp', x: 20, z: 10, rot: 0, scale: 1 },
      { type: 'pine', x: 21, z: 9, rot: 0, scale: 0.7 },
      { type: 'lamp', x: 7, z: 10, rot: 0, scale: 1 },
      { type: 'pine', x: 3, z: 12, rot: 0, scale: 0.7 },
      { type: 'pine', x: 2, z: 11, rot: 0, scale: 0.8 },
    ],
    shiftSite: { x: 17, z: 8, kind: 'tramLine', note: 'The tram could be put on a diversion and close Stortingsgata for a wave.' },
  },
  miniBoss: {
    id: 'striker', defence: 'none', healthMul: 1, speedMul: 1.15, immuneFrost: false, immuneKnockback: false,
    abilities: [
      // He does not walk if he can run: a burst up the road, past every slow.
      { type: 'breakaway', every: 11, telegraph: 1, params: { speedMul: 2.6, tiles: 4, cancelable: 1 } },
      // He puts his laces through the ball at the nearest towers, and they are out of the game until they get up.
      { type: 'volley', every: 8, telegraph: 1.5, params: { count: 2, range: 3, stun: 2.5, halt: 1 } },
      // Half his health gone, he sits down on the road with his legs crossed and his eyes shut, and is calm.
      { type: 'zen', atHp: [0.5], telegraph: 1, params: { sit: 4, heal: 0.16, vuln: 1.3 } },
    ],
  },
  boss: {
    id: 'scream', defence: 'ward', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It puts its hands to its face and screams, and every tower in earshot puts its hands over its ears.
      { type: 'scream', every: 11, telegraph: 2, params: { range: 3.2, silence: 3, halt: 1, cancelable: 1 } },
      // The two in hats who were on the bridge behind it walk on after it.
      { type: 'onlookers', atHp: [0.7, 0.35], telegraph: 1, params: { role: 1, count: 2 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'sun',
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 56 },
  eggs: [
    // A bowl of rice porridge with a knob of butter in it, put out for the nisse on Christmas Eve: beside the Palace, by the theatre, on a doorstep behind the Storting.
    { id: 'oslo.porridge', spots: [{ x: 10.2, y: 1.05, z: 3.1 }, { x: 6.6, y: 0.05, z: 9.4 }, { x: 19.2, y: 0.05, z: 7.3 }] },
    // A knitted mitten with the eight-petalled star on the back, dropped in the snow: by the rink, in the Palace Park, under the spruce on the Monolith's hill.
    { id: 'oslo.mitten', spots: [{ x: 11.4, y: 0.05, z: 6.4 }, { x: 8.0, y: 1.05, z: 0.7 }, { x: 0.85, y: 1.05, z: 0.2 }] },
    // A gingerbread heart on a red ribbon: on the Monolith's terrace, in front of a lion, at the foot of the Munch.
    { id: 'oslo.gingerbread', spots: [{ x: 4.35, y: 1.05, z: 1.35 }, { x: 17.75, y: 0.05, z: 5.45 }, { x: 21.3, y: 0.05, z: 8.35 }] },
  ],
  unlocks: [],
  stageEvent: 'snowfall',
  // Milan's march, with more gulls (the harbour is theirs) and the trolls a wave earlier. At wave 5 the soldiers go
  // first, so that the Striker has somebody to run past.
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
        { unit: 'shieldbearer', count: 6, delay: 44 },
      ],
    },
  ],
};
