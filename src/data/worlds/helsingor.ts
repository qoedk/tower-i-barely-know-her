import type { WorldDef } from '../types';

/**
 * Numbers for the stage event, the Sound Dues. Every ship that came through the Sound stopped under Kronborg's guns
 * and paid the king a toll; here everybody who comes off the ferry does. Counted from the wave's first spawn the
 * customs house is shut for `calm` seconds, the trumpeters sound for `warn`, and the bar is down across the quay for
 * `toll`, and so on until the wave is cleared. Whoever on foot reaches the bar while it is down stops for `stop`
 * seconds and pays `levy` of the health it has left; then, its papers in order, nothing slows it for `papers` seconds.
 */
export const DUES = {
  /** The first wave lands with the customs house shut, so the town is learnt before the king wants his money. */
  fromWave: 2,
  calm: 18,
  warn: 4,
  toll: 9,
  /** Where the bar lies across the road, in tiles along it from the ferry: (14, 12), by the customs house. */
  bar: 8,
  /** How far past the bar a walker may be and still be stopped (it is checked every tick, so a step is enough). */
  reach: 0.5,
  /** Seconds a walker stands at the bar while it pays. */
  stop: 1.5,
  /** Share of the health it has left that each walker pays. */
  levy: 0.1,
  /** Seconds after it walks on in which no slow touches it. */
  papers: 4,
};

/** Where the toll bar stands (the art's `animate` reads this): its post on the customs house's tile, its arm across the road. */
export const TOLL_BAR = { post: [13, 12] as const, road: [14, 12] as const };

/** The ferry's berth at the end of the south quay, and how far out into the Sound it sails before it turns for Sweden. */
export const FERRY = { x: 22.4, z: 13, out: 27 };

// Helsingør (.claude/rules/worlds-and-maps.md, "Real cities"; decision 55). The board is the town with north at the
// top of the page: Kronborg on its spit in the north-east at the narrowest point of the Sound, inside its ramparts and
// its moat; the old shipyard's halls and cranes on the quay between the castle and the harbour; the harbour with the
// ferry berth at the end of its south quay; the old town of low coloured merchant houses west of the harbour, with the
// square in the middle of it and the old cliff behind it, where Marienlyst stands among the beeches. The Sound runs
// down the east edge, and Sweden is on the skyline.
//
//   off the ferry at the end of the south quay → west along the quay → north at the customs house → west along
//   Strandgade → up a lane → west along Stengade, the street above → north up the west side of the town → east under
//   the cliff → south down the far side of the square → east along the road to the castle, beside Stengade → down to
//   the shipyard quay → over the moat on the bridge → up through the ramparts to the castle gate.
//
// So the road runs back beside itself along the square, a street apart. Three heights: the town, the harbour and the
// moat (0); the old cliff behind the town (1 unit, with a half-unit step at its foot) and Kronborg's ramparts (1 unit);
// and the castle's court, half a unit higher again. The ground only falls towards the camera, except where the road
// climbs the moat bridge.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  ' ss..sss..ss~~~~~~~~~~~ ', //  0  the beech wood on the cliff, Marienlyst at (5..7, 0); the Sound's mouth
  's...ss...s..ss~HsssssH~~', //  1  Kronborg's north bastions at (15, 1) and (21, 1), the castle (18..20, 1..2)
  's..sH.s..Hs..s~..ssMs.~~', //  2  Her at (19, 2), the castle's court; two lookouts on the cliff's edge at (4, 2) and (9, 2)
  's....s..s....s~....P.s~~', //  3  the castle gate at (19, 3); the gun battery facing the Sound at (21, 3..4)
  's..PPPPP.s...s~....P.s~~', //  4  the road under the cliff
  's..P...P..s...~..PPP..~~', //  5  the square, (4..6, 5..8), inside the loop; the way up through the ramparts
  's..P.s.P....s.~H.P...H~~', //  6  the town pump at (5, 6); the south bastions at (15, 6) and (21, 6)
  's..P...PPPPPPP~~~~~~~~~~', //  7  the road to the castle, beside Stengade; the moat, and the bridge over it at (17, 7)
  's..P..s..s...PPPPPssss~~', //  8  the shipyard quay; its halls and cranes at (18..21, 8)
  's..PPPPPP..s...~~~~~~~~~', //  9  Stengade; the harbour, (15..23, 9..12)
  's...s...P....s.~~~~~~~~~', // 10
  's..s....PPPPPPP~~~~~~~~~', // 11  Strandgade
  ' s...s...s...sP~~~~~~~~~', // 12  the customs house at (13, 12) and its bar across the road at (14, 12)
  '  s...s...s..sPPPPPPPE~~', // 13  the south quay; the ferry berth at (21, 13)
  '   s..ss..s.s..s.s..s~~ ', // 14  the station at (17, 14)
];

// Heights in half units, written out in full. 3 is the castle's court; 2 the ramparts and the cliff; 1 the foot of
// the cliff; 0 the town, the harbour and the moat.
const elevation = [
  ' 2222222222200000000000 ',
  '222222222222220222333200',
  '222222222222220222333200',
  '111111111111110222232200', // (19, 3): the castle gate, a step up from the ramparts
  '000000000000000222222200',
  '000000000000000222222200',
  '000000000000000222222200',
  '000000000000000000000000', // (17, 7): the moat, under the bridge
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  '000000000000000000000000',
  ' 00000000000000000000000',
  '  0000000000000000000000',
  '   00000000000000000000 ',
];

export const helsingor: WorldDef = {
  id: 'helsingor',
  palette: {
    colors: { sandstone: '#E3CFA2', copper: '#6FA38B', red: '#B54A31', ochre: '#D8A444', sound: '#55788F', sail: '#F5F2EA' },
    sky: ['#7EA6C2', '#C3D5DC', '#F0E6CF'],
    ground: '#CCD4A8', path: '#BDB2A2', high: '#DDE5B9', cliff: '#AAA190', water: '#5A8299', waterDeep: '#3B6078',
    accent: '#6FA38B', enemy: '#4A4E68', enemyTrim: '#B54A31',
  },
  map: {
    terrain,
    elevation,
    routes: {
      kronborg: [
        [21, 13], [14, 13], [14, 11], [8, 11], [8, 9], [3, 9], [3, 4], [7, 4], [7, 7], [13, 7], [13, 8], [17, 8], [17, 5], [19, 5],
        [19, 2],
      ],
    },
    // The cormorants come in low over the harbour, over the town's roofs and the square, and across the moat.
    airRoutes: { kronborg: [[21, 13], [16, 11.5], [10, 10], [5, 6.5], [10, 4.5], [15, 4], [19, 2]] },
    bridges: [
      // The bridge over the moat to the castle's south gate, from the shipyard quay up to the ramparts.
      { from: [17, 8], to: [17, 6], style: 'moat' },
    ],
    // Water nothing floats on: the ferry at its berth, two boats in the harbour, and two ships waiting in the Sound.
    reefs: [[22, 13], [17, 10], [20, 11], [12, 0], [22, 4]],
    scenery: [
      // One merged item each for the map-wide dressing, anchored on Her tile so that none of it claims water.
      { type: 'quays', x: 19, z: 2, rot: 0, scale: 1 },
      { type: 'ramparts', x: 19, z: 2, rot: 0, scale: 1 },
      { type: 'cobbles', x: 19, z: 2, rot: 0, scale: 1 },
      // The beech wood on the old cliff, and Marienlyst among it.
      { type: 'beech', x: 1, z: 0, rot: 0, scale: 0.9 },
      { type: 'beech', x: 2, z: 0, rot: 0, scale: 0.75 },
      { type: 'marienlyst', x: 6, z: 0, rot: 0, scale: 1 },
      { type: 'beech', x: 10, z: 0, rot: 0, scale: 0.85 },
      { type: 'beech', x: 11, z: 0, rot: 0, scale: 0.7 },
      { type: 'beech', x: 0, z: 1, rot: 0, scale: 0.8 },
      { type: 'beech', x: 4, z: 1, rot: 0, scale: 0.75 },
      { type: 'beech', x: 5, z: 1, rot: 0, scale: 0.9 },
      { type: 'beech', x: 9, z: 1, rot: 0, scale: 0.8 },
      { type: 'beech', x: 0, z: 2, rot: 0, scale: 0.7 },
      { type: 'house', x: 3, z: 2, rot: 0, scale: 1, n: 2 },
      { type: 'beech', x: 6, z: 2, rot: 0, scale: 0.7 },
      { type: 'house', x: 10, z: 2, rot: 0, scale: 1, n: 0 },
      { type: 'beech', x: 0, z: 3, rot: 0, scale: 0.75 },
      { type: 'house', x: 5, z: 3, rot: 0, scale: 1, n: 4 },
      { type: 'beech', x: 8, z: 3, rot: 0, scale: 0.65 },
      // The glacis by the moat: limes and an old gun on the grass.
      { type: 'lime', x: 12, z: 1, rot: 0, scale: 0.8 },
      { type: 'lime', x: 13, z: 1, rot: 0, scale: 0.7 },
      { type: 'lime', x: 13, z: 2, rot: 0, scale: 0.75 },
      { type: 'gun', x: 13, z: 3, rot: 0, scale: 1 },
      { type: 'lime', x: 13, z: 4, rot: 0, scale: 0.7 },
      // Kronborg: a gun on the north rampart, and the battery on the east rampart facing the Sound.
      { type: 'gun', x: 16, z: 1, rot: 0, scale: 1 },
      { type: 'battery', x: 21, z: 3.5, rot: 0, scale: 1 },
      // The town: low merchant houses in their colours along the lanes.
      { type: 'house', x: 0, z: 4, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 9, z: 4, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 0, z: 5, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 10, z: 5, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 0, z: 6, rot: 0, scale: 1, n: 4 },
      { type: 'pump', x: 5, z: 6, rot: 0, scale: 1 },
      { type: 'lime', x: 12, z: 6, rot: 0, scale: 0.65 },
      { type: 'house', x: 0, z: 7, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 0, z: 8, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 6, z: 8, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 9, z: 8, rot: 0, scale: 1, n: 4 },
      { type: 'house', x: 0, z: 9, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 11, z: 9, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 0, z: 10, rot: 0, scale: 1, n: 1 },
      { type: 'house', x: 4, z: 10, rot: 0, scale: 1, n: 3 },
      { type: 'house', x: 13, z: 10, rot: 0, scale: 1, n: 0 },
      { type: 'house', x: 0, z: 11, rot: 0, scale: 1, n: 4 },
      { type: 'house', x: 3, z: 11, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 1, z: 12, rot: 0, scale: 1, n: 0 },
      { type: 'bench', x: 5, z: 12, rot: 0, scale: 1 },
      { type: 'house', x: 9, z: 12, rot: 0, scale: 1, n: 3 },
      { type: 'customs', x: 13, z: 12, rot: 0, scale: 1 },
      { type: 'house', x: 2, z: 13, rot: 0, scale: 1, n: 4 },
      { type: 'house', x: 6, z: 13, rot: 0, scale: 1, n: 2 },
      { type: 'house', x: 10, z: 13, rot: 0, scale: 1, n: 0 },
      { type: 'lamp', x: 13, z: 13, rot: 0, scale: 1 },
      { type: 'beech', x: 3, z: 14, rot: 0, scale: 0.6 },
      { type: 'house', x: 6, z: 14, rot: 0, scale: 0.8, n: 1 },
      { type: 'house', x: 7, z: 14, rot: 0, scale: 0.8, n: 3 },
      { type: 'beech', x: 10, z: 14, rot: 0, scale: 0.6 },
      { type: 'lamp', x: 12, z: 14, rot: 0, scale: 1 },
      { type: 'bollards', x: 15, z: 14, rot: 0, scale: 1 },
      { type: 'station', x: 17, z: 14, rot: 0, scale: 1 },
      { type: 'lamp', x: 20, z: 14, rot: 0, scale: 1 },
      // The old shipyard on the quay: two brick halls and two cranes over the harbour.
      { type: 'hall', x: 18.5, z: 8, rot: 0, scale: 1 },
      { type: 'crane', x: 20, z: 8, rot: 0, scale: 1 },
      { type: 'crane', x: 21, z: 8, rot: 0, scale: 0.85 },
      // On the water: the ferry, the boats in the harbour, and the ships waiting to pay their dues.
      { type: 'ferry', x: 22, z: 13, rot: 0, scale: 1 },
      { type: 'boat', x: 17, z: 10, rot: 0, scale: 1, n: 0 },
      { type: 'boat', x: 20, z: 11, rot: 0, scale: 1, n: 1 },
      { type: 'ship', x: 12, z: 0, rot: 0, scale: 0.9 },
      { type: 'ship', x: 22, z: 4, rot: 0, scale: 1 },
    ],
    shiftSite: { x: 17, z: 7, kind: 'drawbridge', note: 'The moat bridge could be drawn up for a wave, and the road sent round by the beach.' },
  },
  miniBoss: {
    id: 'battlementGhost', defence: 'ward', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // It points at the towers nearest it and asks them to remember it, and they can think of nothing else.
      { type: 'remember', every: 9, telegraph: 1.5, params: { count: 2, range: 3, rate: 0.5, haunt: 5, halt: 1, cancelable: 1 } },
      // Here and everywhere: it sinks through the boards and comes up further on.
      { type: 'hicEtUbique', atHp: [0.6, 0.3], telegraph: 1, params: { duration: 1.5, tiles: 4, keep: 6 } },
    ],
  },
  boss: {
    id: 'holgerDanske', defence: 'armour', healthMul: 1, speedMul: 0.75, immuneFrost: false, immuneKnockback: true,
    abilities: [
      // Six hundred years asleep under the castle: every so often he nods off again, and he sleeps like stone.
      { type: 'doze', every: 13, telegraph: 1.5, params: { sleep: 3, guard: 0.4, halt: 1 } },
      // Half his health gone, he is sure Denmark is in danger: he wakes for good, and his knights wake with him.
      { type: 'awaken', atHp: [0.5], telegraph: 1.5, params: { pace: 1.3, role: 2, count: 3, halt: 1 } },
    ],
  },
  shrugsOff: 'tide',
  fears: 'storm',
  music: { key: 'E', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 54 },
  eggs: [
    // A skull on the grass, somebody's old friend: in the beech wood on the cliff, under a beech above the road, under the lime by the moat road.
    { id: 'helsingor.skull', spots: [{ x: 11.3, y: 1.05, z: 0.35 }, { x: 8.35, y: 0.55, z: 3.35 }, { x: 12.4, y: 0.05, z: 6.4 }] },
    // An ice cream in a waffle cone, three scoops and a chocolate-covered marshmallow on top, set down and forgotten: by the bench, under the lamp, on a doorstep.
    { id: 'helsingor.icecream', spots: [{ x: 5.3, y: 0.05, z: 12.35 }, { x: 12.35, y: 0.05, z: 14.3 }, { x: 7.4, y: 0.05, z: 14.4 }] },
    // A gilt paper crown from the players' play within the play: by the station, by the bollards on the quay, on the customs house's step.
    { id: 'helsingor.crown', spots: [{ x: 17.35, y: 0.05, z: 14.35 }, { x: 15.35, y: 0.05, z: 14.35 }, { x: 13.35, y: 0.05, z: 12.4 }] },
  ],
  unlocks: [],
  stageEvent: 'soundDues',
  // Oslo's march, with cormorants for gulls and the lindworms a wave later. At wave 5 the soldiers go first, so the
  // ghost walks among the players.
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
        { unit: 'flyer', count: 10, delay: 0 }, { unit: 'runner', count: 22, delay: 3 }, { unit: 'shieldbearer', count: 6, delay: 12 },
        { unit: 'soldier', count: 22, delay: 18 },
      ],
    },
    {
      groups: [
        { unit: 'shieldbearer', count: 8, delay: 0 }, { unit: 'soldier', count: 20, delay: 5 }, { unit: 'runner', count: 16, delay: 16 },
        { unit: 'brute', count: 2, delay: 22 }, { unit: 'runner', count: 24, delay: 28 },
      ],
    },
    { groups: [{ unit: 'soldier', count: 18, delay: 0 }, { unit: 'miniBoss', count: 1, delay: 4 }, { unit: 'runner', count: 24, delay: 12 }] },
    {
      groups: [
        { unit: 'flyer', count: 20, delay: 0 }, { unit: 'shieldbearer', count: 12, delay: 2 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'soldier', count: 20, delay: 32 },
      ],
    },
    {
      groups: [
        { unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 26, delay: 3 }, { unit: 'runner', count: 24, delay: 18 },
        { unit: 'flyer', count: 20, delay: 34 },
      ],
    },
    {
      groups: [
        { unit: 'runner', count: 44, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 18, delay: 6 }, { unit: 'shieldbearer', count: 12, delay: 10 },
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
