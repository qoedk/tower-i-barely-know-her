import type { WorldDef } from '../types';

// One long route that climbs three levels (DECISIONS 25) and passes over itself. From the longship landing
// (front left) it runs east along the shore, up the first stair, and switches back twice across the middle terrace. At the
// foot of the cliff it passes between the cliff and a free-standing rock stack, winds up the stack, and
// comes back over its own road on a rope bridge to the cliff top. From there it crosses the frozen tarn on
// a plank walk, runs along the back of the cliff top and turns west to Her.
//
//   x: 0         1         2
//      0123456789012345678901
const terrain = [
  '      ssssssssssssss  ', //  0  the ridge: pines and the mead hall
  '    ss.......PPPPP.#s ', //  1  the last leg, heading west along the ridge
  '   s......MPPP...P..s ', //  2  Her at (10, 2)
  '  s....#......~~~P..ss', //  3  the cliff top; the tarn lies in a hollow
  '  s...ss....PP~~~P.ss ', //  4  the plank walk crosses the tarn from (13, 4) to (17, 4)
  ' s..........P.~~~...s ', //  5
  ' s........HHPHH.....s ', //  6  the cliff edge: the rope bridge lands at (12, 6)
  ' s.......PPPPPPP....s ', //  7  the road at the foot of the cliff; (12, 7) lies under the bridge
  ' s.PPPPPPP.ssssP....s ', //  8  the gap behind the stack is left to the snow
  ' s.P.HH.s..sPHHP..s.s ', //  9  the stack: (12, 9) is the south end of the rope bridge
  's..PPPP.....PPPP...s  ', // 10  first switchback; the stack's front edge
  '~~s...P..s.........s  ', // 11  the shore
  'EPPPPPP...........s   ', // 12  the landing
  '~~~~s.........sss     ', // 13
  '~~~~~~~~~             ', // 14
];
// Heights in half units. Three levels of ground: the shore is 1, the middle terrace 3, and the cliff top,
// with the ridge and Her on it, 6: two and a half units from the landing to the stave tower. The stack
// stands level with the cliff top, a unit and a half over the road that passes behind it, and the stair up
// its front climbs 4, 5, 6. The tarn lies half a unit down in its hollow. The ground only ever rises towards
// the back, except for the stack, which keeps two tiles clear of the road it hides.
const elevation = [
  '      66666666666666  ',
  '    66666666666666666 ',
  '   666666666666666666 ',
  '  66666666666655566666',
  '  6666666666665556666 ',
  ' 66666666666665556666 ',
  ' 66666666666666666666 ',
  ' 33333333333333333333 ',
  ' 33333333333333333333 ',
  ' 33333333333666333333 ',
  '33333333333365433333  ',
  '00111121111111111111  ',
  '1111111111111111111   ',
  '00001111111111111     ',
  '000000000             ',
];

export const norse: WorldDef = {
  id: 'norse',
  palette: {
    colors: { night: '#0D1B2A', fjord: '#1B3A4B', ice: '#A9D6E5', snow: '#F1F4F6', auroraViolet: '#7B2CBF', auroraGreen: '#2EC4B6' },
    sky: ['#0D1B2A', '#14293A', '#1B3A4B'],
    ground: '#CBDCE8', path: '#4A6E82', high: '#EAF1F5', cliff: '#1B3A4B', water: '#1F4A5E', waterDeep: '#0D1B2A',
    accent: '#2EC4B6', enemy: '#7B2CBF', enemyTrim: '#A9D6E5',
  },
  map: {
    terrain,
    elevation,
    // 54 tiles (the flat map was 56). No straight is longer than seven tiles.
    routes: {
      landing: [
        [0, 12], [6, 12], [6, 10], [3, 10], [3, 8], [9, 8], [9, 7], [15, 7], [15, 10], [12, 10], [12, 4], [13, 4], [17, 4], [17, 1],
        [13, 1], [13, 2], [10, 2],
      ],
    },
    // The rope bridge carries the road from the stack over its own earlier pass at (12, 7); the plank walk
    // crosses the tarn half a unit above the ice.
    bridges: [
      { from: [12, 9], to: [12, 6], style: 'rope' },
      { from: [13, 4], to: [17, 4], style: 'plank' },
    ],
    airRoutes: { landing: [[0, 12], [6, 11], [9, 8.5], [13, 7.5], [13, 4.5], [12, 2.5], [10, 2]] },
    scenery: [
      // The back ridge: pines, a mead hall, shields.
      { type: 'pines', x: 7, z: 0, rot: 0, scale: 1.2, n: 3 },
      { type: 'hall', x: 12, z: 0, rot: 0, scale: 1 },
      { type: 'pines', x: 15, z: 0, rot: 0, scale: 1.1, n: 4 },
      { type: 'shields', x: 18.3, z: 0.2, rot: 0, scale: 1, n: 3 },
      // The west flank, stepping down to the fjord.
      { type: 'pine', x: 5, z: 1, rot: 0, scale: 1.1 },
      { type: 'pine', x: 4, z: 1, rot: 0, scale: 0.8 },
      { type: 'pine', x: 3, z: 2, rot: 0, scale: 1 },
      { type: 'pine', x: 2, z: 3, rot: 0, scale: 0.9 },
      { type: 'drift', x: 2, z: 4, rot: 0, scale: 0.9 },
      { type: 'shields', x: 1.8, z: 4.3, rot: 0, scale: 1, n: 2 },
      { type: 'pine', x: 1, z: 5, rot: 0, scale: 1 },
      { type: 'drift', x: 1, z: 6.2, rot: 0, scale: 0.8 },
      { type: 'pine', x: 1, z: 7, rot: 0, scale: 1.2 },
      { type: 'drift', x: 1.2, z: 8.1, rot: 0, scale: 0.9 },
      { type: 'pine', x: 1, z: 9, rot: 0, scale: 0.9 },
      { type: 'runeStone', x: 0, z: 10, rot: 0, scale: 1, n: 1 },
      { type: 'torch', x: 0.3, z: 9.7, rot: 0, scale: 1 },
      { type: 'perch', x: 2, z: 11, rot: 0, scale: 1 },
      // The east flank.
      { type: 'crag', x: 19, z: 1, rot: 0, scale: 1.2 },
      { type: 'skyBridge', x: 19, z: 1, rot: 0, scale: 1 },
      { type: 'runeStone', x: 20, z: 1, rot: 0, scale: 1, n: 2 },
      { type: 'pine', x: 20, z: 2, rot: 0, scale: 1.2 },
      { type: 'runeStone', x: 20, z: 3, rot: 0, scale: 0.8, n: 3 },
      { type: 'pine', x: 21, z: 3, rot: 0, scale: 0.9 },
      { type: 'trollStone', x: 20, z: 4, rot: 0, scale: 1 },
      { type: 'pine', x: 20, z: 5, rot: 0, scale: 1 },
      { type: 'perch', x: 20, z: 6, rot: 0, scale: 1 },
      { type: 'pine', x: 20, z: 7, rot: 0, scale: 1.1 },
      { type: 'trollStone', x: 20, z: 8, rot: 0, scale: 1 },
      { type: 'pine', x: 20, z: 9, rot: 0, scale: 0.9 },
      { type: 'pine', x: 19, z: 10, rot: 0, scale: 1.1 },
      { type: 'pine', x: 19, z: 11, rot: 0, scale: 0.8 },
      { type: 'perch', x: 18, z: 12, rot: 0, scale: 1 },
      // The front shore, the landing, the longship and the fjord.
      { type: 'runeStone', x: 14, z: 13.1, rot: 0, scale: 1, n: 0 },
      { type: 'pine', x: 14.6, z: 13, rot: 0, scale: 0.8 },
      { type: 'drift', x: 15.3, z: 13.3, rot: 0, scale: 0.9 },
      { type: 'trollStone', x: 16, z: 13, rot: 0, scale: 1 },
      { type: 'trollStone', x: 4, z: 13, rot: 0, scale: 0.8 },
      { type: 'pier', x: 0.2, z: 13, rot: 0, scale: 1 },
      { type: 'longship', x: 3.6, z: 14.1, rot: 0, scale: 1 },
      { type: 'floes', x: 1.5, z: 13.2, rot: 0, scale: 1, n: 3 },
      { type: 'floes', x: 7, z: 14.2, rot: 0, scale: 1, n: 4 },
      { type: 'floes', x: 0.6, z: 11, rot: 0, scale: 0.8, n: 2 },
      { type: 'landingArch', x: 0, z: 12, rot: 0, scale: 1 },
      // Inside the island. Standing stones under the crag on the cliff top; a cold beacon by the tarn; a
      // troll-shaped boulder and a pine on the east terrace; a rune stone on the shore. Each stands where
      // the tile behind it is not road, so nothing walks out of sight.
      { type: 'crag', x: 7, z: 3, rot: 0, scale: 0.9 },
      { type: 'runeStone', x: 6, z: 4, rot: 0, scale: 0.9, n: 4 },
      { type: 'runeStone', x: 6.9, z: 4.1, rot: 0, scale: 0.7, n: 5 },
      { type: 'drift', x: 7.3, z: 3.8, rot: 0, scale: 0.8 },
      { type: 'torch', x: 19, z: 4, rot: 0, scale: 1 },
      { type: 'drift', x: 19.1, z: 4.2, rot: 0, scale: 0.8 },
      { type: 'trollStone', x: 18, z: 9, rot: 0, scale: 0.9 },
      { type: 'pine', x: 18.2, z: 8.7, rot: 0, scale: 0.7 },
      { type: 'runeStone', x: 9, z: 11, rot: 0, scale: 0.9, n: 6 },
      { type: 'drift', x: 9.2, z: 11.2, rot: 0, scale: 0.8 },
      // In front of the road only low things: a shield rack on the middle terrace, drifts in the gap behind
      // the stack.
      { type: 'shields', x: 7.8, z: 9, rot: 0, scale: 1, n: 2 },
      { type: 'drift', x: 8.1, z: 9.2, rot: 0, scale: 0.7 },
      { type: 'drift', x: 11, z: 8.1, rot: 0, scale: 0.9 },
      { type: 'drift', x: 13.2, z: 8, rot: 0, scale: 1 },
      { type: 'drift', x: 14.1, z: 8.2, rot: 0, scale: 0.7 },
      { type: 'drift', x: 11, z: 9, rot: 0, scale: 0.8 },
      // The frozen tarn.
      { type: 'tarnIce', x: 15, z: 4, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 12, z: 9, kind: 'ropeBridge', note: 'The rope bridge could be cut and re-hung so the route skips the stack.' },
  },
  miniBoss: {
    id: 'draugrJarl', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'shieldWall', every: 10, telegraph: 1, params: { radius: 3, duration: 4 } }],
  },
  boss: {
    id: 'hrimkaldr', defence: 'none', healthMul: 1, speedMul: 0.8, immuneFrost: true, immuneKnockback: false,
    abilities: [
      { type: 'blizzard', every: 18, telegraph: 1.5, params: { radius: 3, duration: 3, thawRadius: 2 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'frost',
  fears: 'sun',
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 8, 10], bpm: 58 },
  // Each spot is seated on its prop: a troll boulder's brow, a perch rail, the bare band of a rune stone.
  eggs: [
    { id: 'norse.troll', spots: [{ x: 16, y: 0.92, z: 13.3 }, { x: 20, y: 1.92, z: 8.3 }, { x: 20, y: 3.42, z: 4.3 }], cycle: [5, 9] },
    { id: 'norse.puffin', spots: [{ x: 18.2, y: 1.12, z: 12 }, { x: 20.2, y: 3.62, z: 6 }, { x: 2.2, y: 1.12, z: 11 }] },
    { id: 'norse.rune', spots: [{ x: 14, y: 0.98, z: 13.2 }, { x: 0, y: 1.98, z: 10.1 }, { x: 20, y: 3.48, z: 1.1 }] },
  ],
  unlocks: ['hourglass'],
  // Greece's counts grown by about 40% (12% per world, three times). Mixed roles arrive from wave 2.
  waves: [
    { groups: [{ unit: 'runner', count: 14, delay: 0 }] },
    {
      groups: [
        { unit: 'soldier', count: 11, delay: 0 }, { unit: 'runner', count: 8, delay: 18 }, { unit: 'flyer', count: 4, delay: 26 },
        { unit: 'runner', count: 22, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 8, delay: 0 }, { unit: 'runner', count: 14, delay: 2 }, { unit: 'shieldbearer', count: 2, delay: 22 },
        { unit: 'soldier', count: 4, delay: 26 }, { unit: 'soldier', count: 17, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 7, delay: 0 }, { unit: 'soldier', count: 11, delay: 3 }, { unit: 'runner', count: 10, delay: 22 },
        { unit: 'runner', count: 22, delay: 33 },
      ],
    },
    {
      groups: [
        { unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 5 }, { unit: 'runner', count: 11, delay: 16 },
        { unit: 'shieldbearer', count: 3, delay: 26 },
      ],
    },
    {
      groups: [
        { unit: 'flyer', count: 17, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 2 }, { unit: 'runner', count: 14, delay: 16 },
        { unit: 'soldier', count: 6, delay: 26 }, { unit: 'soldier', count: 17, delay: 35 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 17, delay: 2 }, { unit: 'runner', count: 14, delay: 20 },
        { unit: 'flyer', count: 6, delay: 28 }, { unit: 'flyer', count: 17, delay: 37 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 28, spacing: 0.55, delay: 0 }, { unit: 'flyer', count: 11, delay: 5 }, { unit: 'shieldbearer', count: 6, delay: 9 },
        { unit: 'soldier', count: 11, delay: 18 }, { unit: 'runner', count: 10, delay: 34 }, { unit: 'soldier', count: 17, delay: 45 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 6, delay: 0 }, { unit: 'shieldbearer', count: 11, delay: 3 }, { unit: 'soldier', count: 14, delay: 6 },
        { unit: 'runner', count: 17, delay: 24 }, { unit: 'flyer', count: 6, delay: 32 }, { unit: 'runner', count: 22, delay: 41 },
      ],
    },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 4 }] },
  ],
};
