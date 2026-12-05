import type { SceneryItem, WaveDef, WorldDef } from '../types';

// The Mist Terraces, reworked with real relief (DECISIONS 16, .claude/rules/worlds-and-maps.md) and kept simple: three big
// terraces and two bridges. Two gates, west and east, on the low ground. Each road doglegs round its side of
// the lotus pond and they meet on the south bank, at the foot of the zigzag causeway. On the far bank the
// road passes through the moon gate, runs west along the lane at the foot of the terrace wall, doubles back
// round a little court and climbs the flying stair, which crosses the lane it has just walked. On the upper
// terrace it goes over the paddy by a moon bridge, turns back west and ends at the pagoda.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '   ss#sssssssssss#sss   ', //  0  the back rim: karst peaks, the pavilion, garden moon gates
  '  ss..MPPPP......s~~ss  ', //  1  Her at (6, 1), on her own base
  ' ss.....HHPPPPPPP.~~ss  ', //  2  the upper road, heading west
  ' s..........s~~.P...ss  ', //  3  the upper terrace and its paddy
  ' s...s....PPP~~PP....s  ', //  4  the stair lands at (10, 4); the moon bridge crosses (13, 4) and (14, 4)
  ' s.....HHHsHH~~...~~~s  ', //  5  the rice step half way up the wall: high shelves over the lane
  ' s......PPPPPP....~~~ss ', //  6  the lane at the foot of the wall, heading west
  ' s~~....PHs..Ps......ss ', //  7  the moon gate at (13, 7); the court inside the loop at (9, 7)
  ' s~~....PPP..P...#...ss ', //  8  the foot of the flying stair at (10, 8)
  ' EPPP...~~~~~P~~~..PPPE ', //  9  the two gates
  ' s..P...~~~PPP~~~PPP..s ', // 10  the zigzag causeway through the pond
  ' s..PPP.~~~P~~~~.P....s ', // 11
  ' s....PPPPPPPPPPPP....s ', // 12  both roads meet at (11, 12)
  '  ss......ssss......ss  ', // 13
];
// Heights in half units, written out in full so the relief can be read off the page. Three levels of ground
// and Her's base: the low ground 1 (the pond in it 0), the rice step 3, the upper terrace 5 and Her 7, three
// units from gate to pagoda. Everything rises towards the back, so every wall faces the camera. The flying
// stair has its foot on a plinth at (10, 8) and its head on the upper terrace at (10, 4); the deck between
// them passes one and a half units over the lane. Paddies lie at their terrace's height like stacked
// mirrors, except the one under the moon bridge, which is sunk half a unit.
const elevation = [
  '   555555555555555555   ',
  '  55557655555555555555  ',
  ' 555555555555555555555  ',
  ' 555555555555445555555  ',
  ' 555555555555445555555  ',
  ' 333333333333333333333  ',
  ' 1111111111111111111111 ',
  ' 1111111121111111111111 ',
  ' 1111111123111111111111 ',
  ' 1111111000001000111111 ',
  ' 1111111000111000111111 ',
  ' 1111111000100001111111 ',
  ' 1111111111111111111111 ',
  '  11111111111111111111  ',
];

// From the south bank to Her: 40 tiles, shared by both gates.
const climb: [number, number][] = [[11, 12], [11, 10], [13, 10], [13, 6], [8, 6], [8, 8], [10, 8], [10, 4], [16, 4], [16, 2], [10, 2], [10, 1], [6, 1]];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

// Every prop stands on scenery, blocked or water tiles, never on build ground. The one exception is the moon
// gate, which is the round doorway the road walks through.
const scenery: SceneryItem[] = [
  // Karst peaks: on the back rim and adrift in the mist behind the island.
  S('karst', 5, 0, 1.25, 0), S('karst', 17, 0, 1.1, 1), S('karst', 20, 0.1, 0.8, 3),
  S('farKarst', -1.5, 2.5, 1.3, 0), S('farKarst', 1, -2.5, 1.6, 1), S('farKarst', 9.5, -3.2, 1.2, 2), S('farKarst', 21.5, -2.6, 1.5, 3),
  S('farKarst', 25, 3, 1.1, 4), S('farKarst', -3.5, 7, 0.9, 5), S('farKarst', 14, -4.5, 0.9, 6), S('farKarst', 26.5, 8.5, 0.8, 7),
  S('farKarst', 4.5, -4.2, 0.8, 8),
  // Architecture on the rim.
  S('pavilion', 14.4, 0, 1), S('moonGateSmall', 9, 0, 1, 0, 0), S('moonGateSmall', 2, 1.5, 1, 0, Math.PI / 2),
  S('gate', 1, 9, 1), S('gate', 22, 9, 1), S('endlessStream', 21, 4.5, 1), S('teaTable', 11.4, 0.1, 1),
  S('wall', 6.6, 0, 1, 2), S('wall', 18, 0, 1, 2),
  // The moon gate the road walks through, on the far bank of the pond.
  S('moonGate', 13, 7, 1),
  // Lantern strings (slot 2 of each is left empty for the egg or a live lantern).
  S('lanterns', 17, 1, 1, 5), S('lanterns', 10.2, 13, 1, 6), S('lanterns', 10, -0.25, 1, 5),
  S('stoneLantern', 3, 1, 1), S('stoneLantern', 20, 2, 1), S('stoneLantern', 1, 10, 1), S('stoneLantern', 22, 10, 1),
  S('stoneLantern', 22, 7, 1), S('stoneLantern', 1, 5, 1),
  // Pines and bamboo round the rim.
  S('pine', 3, 0, 1.1), S('pine', 4, 0.1, 0.8), S('pine', 1, 2, 1.1), S('pine', 1, 3, 0.9), S('pine', 19, 0, 1), S('pine', 21, 1, 0.8),
  S('pine', 22, 6, 0.9), S('pine', 21.9, 8, 1.1), S('pine', 22, 11, 1), S('pine', 1, 6, 1), S('pine', 1, 4, 0.8), S('pine', 1, 11, 0.9),
  S('pine', 2, 13, 1), S('pine', 21, 13, 0.9), S('pine', 20, 13, 0.7), S('pine', 3, 13, 0.7),
  S('bamboo', 12.6, 0, 1, 5), S('bamboo', 20.6, 2.9, 1, 4), S('bamboo', 12.8, 13, 1, 4), S('bamboo', 1, 12, 1, 3), S('bamboo', 22, 12, 1, 3),
  S('bamboo', 1, 8.2, 1, 3),
  S('rocks', 11, 13, 1, 3), S('rocks', 16, 0.2, 0.8, 2), S('rocks', 21, 7.2, 0.7, 2),
  // Inside the island, on scenery tiles of their own and low enough to hide nothing: a stele and a lantern
  // by the upper paddy, a pine and rocks on the upper terrace, a lantern and rocks beside the moon gate, a
  // crag on the east lawn.
  S('stele', 12, 3.05, 0.9), S('stoneLantern', 12.3, 2.75, 0.9),
  S('pine', 5, 3.9, 0.8), S('rocks', 5.1, 4.2, 0.8, 2),
  S('stoneLantern', 14, 7.1, 1), S('rocks', 14.1, 6.8, 0.7, 2),
  S('crag', 17, 8, 0.9, 1),
  // Paddies: seedling rows and low dykes on the water, never on build ground.
  S('sprouts', 18.5, 1.5, 2, 2), S('sprouts', 13.5, 3, 1, 2), S('sprouts', 13.5, 5, 1, 2), S('sprouts', 19, 5, 1, 3), S('sprouts', 19, 6, 1, 3),
  S('sprouts', 2.5, 7.5, 2, 2),
  S('farmer', 19.6, 6, 1), S('farmer', 3, 8, 1), S('farmer', 18.3, 2, 1),
  // The pond: lotus, reeds and a moored sampan.
  S('lotus', 8.3, 10.3, 1, 3), S('lotus', 9.7, 11.2, 1, 2), S('lotus', 14.7, 10.8, 1, 3), S('lotus', 15.3, 9.2, 1, 2), S('lotus', 11.9, 9.1, 1, 2), S('lotus', 14.4, 11.3, 0.8, 2),
  S('lotus', 12.4, 11.2, 1, 2), S('reeds', 8, 9.2, 1, 4), S('reeds', 16, 10.2, 1, 3), S('reeds', 8, 11.3, 1, 3), S('reeds', 15.3, 11.4, 1, 3), S('sampan', 9.6, 9.7, 1),
];

/**
 * Greece's counts grown by 12% a world (China is the fifth, about x1.57 over the whole stage). The growth is
 * weighted towards the later waves and towards Lantern Imps, which pay well for their health, so the opening
 * is survivable on 300 coins and the income stays generous. West and east gates alternate; both open from wave 8.
 */
const W = 'west', E = 'east';
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 10, delay: 0, route: W }] },
  {
    groups: [
      { unit: 'runner', count: 6, delay: 0, route: E }, { unit: 'soldier', count: 5, spacing: 1.8, delay: 5, route: E }, { unit: 'runner', count: 8, delay: 15, route: E },
      { unit: 'runner', count: 19, delay: 24, route: E },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 6, spacing: 1.8, delay: 4, route: W }, { unit: 'runner', count: 14, delay: 0, route: W }, { unit: 'soldier', count: 4, delay: 14, route: W },
      { unit: 'soldier', count: 14, delay: 21, route: W },
    ],
  },
  {
    groups: [
      { unit: 'shieldbearer', count: 3, delay: 0, route: E }, { unit: 'soldier', count: 12, delay: 3, route: E }, { unit: 'runner', count: 16, delay: 14, route: E },
      { unit: 'runner', count: 19, delay: 31, route: E },
    ],
  },
  {
    groups: [
      { unit: 'miniBoss', count: 1, delay: 0, route: W }, { unit: 'soldier', count: 12, spacing: 1.6, delay: 4, route: W }, { unit: 'shieldbearer', count: 2, delay: 8, route: W },
      { unit: 'runner', count: 14, delay: 18, route: W },
    ],
  },
  {
    groups: [
      { unit: 'flyer', count: 19, delay: 0, route: E }, { unit: 'shieldbearer', count: 8, delay: 2, route: E }, { unit: 'runner', count: 20, delay: 12, route: E },
      { unit: 'soldier', count: 14, delay: 26, route: E },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0, route: W }, { unit: 'soldier', count: 21, delay: 2, route: W }, { unit: 'runner', count: 20, delay: 18, route: W },
      { unit: 'flyer', count: 14, delay: 30, route: W },
    ],
  },
  {
    groups: [
      { unit: 'runner', count: 21, spacing: 0.45, delay: 0, route: W }, { unit: 'runner', count: 21, spacing: 0.45, delay: 1, route: E }, { unit: 'flyer', count: 7, delay: 5, route: W },
      { unit: 'flyer', count: 6, delay: 6, route: E }, { unit: 'shieldbearer', count: 6, delay: 10, route: E }, { unit: 'soldier', count: 13, delay: 16, route: W },
      { unit: 'soldier', count: 14, delay: 26, route: E },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 2, delay: 0, route: W }, { unit: 'brute', count: 2, delay: 2, route: E }, { unit: 'shieldbearer', count: 6, delay: 4, route: W },
      { unit: 'shieldbearer', count: 6, delay: 5, route: E }, { unit: 'soldier', count: 20, delay: 8, route: E }, { unit: 'runner', count: 24, delay: 20, route: W },
      { unit: 'runner', count: 19, delay: 36, route: E },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0, route: W }, { unit: 'soldier', count: 9, delay: 4, route: E }, { unit: 'runner', count: 10, delay: 10, route: W }] },
];

export const china: WorldDef = {
  id: 'china',
  palette: {
    colors: { mist: '#E9F1EC', celadon: '#9DBFAF', pine: '#2F5D50', lacquer: '#A4161A', ink: '#2A2A2E', paper: '#F6E7C1' },
    sky: ['#7FA69A', '#C5DBD0', '#E9F1EC'],
    ground: '#9DBFAF', path: '#F6E7C1', high: '#B9D3C6', cliff: '#6F9185', water: '#86B5AE', waterDeep: '#4F8179',
    accent: '#A4161A', enemy: '#B26A4C', enemyTrim: '#2A2A2E',
  },
  map: {
    terrain,
    elevation,
    // West 53 tiles, east 54 (the flat map: 54 and 55). Each gate road doglegs for 13 or 14 tiles first.
    routes: {
      west: [[1, 9], [4, 9], [4, 11], [6, 11], [6, 12], ...climb],
      east: [[22, 9], [19, 9], [19, 10], [17, 10], [17, 12], ...climb],
    },
    bridges: [
      // The flying stair: up from the court, over the lane, onto the upper terrace.
      { from: [10, 8], to: [10, 4], style: 'stair' },
      // The moon bridge over the upper paddy.
      { from: [12, 4], to: [15, 4], style: 'moon' },
    ],
    airRoutes: {
      west: [[1, 9], [5, 10.5], [10, 9.5], [11.5, 6.5], [13, 4.5], [11, 2.5], [6, 1]],
      east: [[22, 9], [18, 10.5], [14, 9], [12, 6.5], [13.5, 4], [10.5, 2.3], [6, 1]],
    },
    scenery,
    shiftSite: { x: 13, z: 9, kind: 'swingBridge', note: 'The last span of the zigzag causeway could swing to meet the eastern bank and skip the moon gate.' },
  },
  miniBoss: {
    id: 'terracottaGeneral', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'formation', telegraph: 0, params: { radius: 3, taken: 0.6 } },
      { type: 'reform', telegraph: 0, params: { hp: 0.3, delay: 2 } },
    ],
  },
  boss: {
    id: 'nian', defence: 'none', healthMul: 1, speedMul: 0.75, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'dread', telegraph: 0, params: { radius: 3, rate: 0.7 } },
      { type: 'flinch', telegraph: 0, params: { stun: 1, cooldown: 6 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  shrugsOff: 'storm',
  fears: 'tide',
  music: { key: 'F', scale: [0, 2, 4, 7, 9], bpm: 56 },
  eggs: [
    // The rabbit shows only while the moon stands behind one of the two garden moon gates on the back rim.
    { id: 'china.rabbit', spots: [{ x: 9, y: 3.1, z: 0 }, { x: 2, y: 3.1, z: 1.5 }], cycle: [8, 16] },
    // The pale koi surfaces now and then among the red ones.
    { id: 'china.koi', spots: [{ x: 9, y: -0.08, z: 10.6 }, { x: 15, y: -0.08, z: 9.9 }, { x: 9.2, y: -0.08, z: 10.9 }], cycle: [4, 7] },
    // Slot 2 of one lantern string.
    { id: 'china.dumpling', spots: [{ x: 17.9, y: 3.24, z: 1 }, { x: 11.1, y: 1.24, z: 13 }, { x: 10.9, y: 3.24, z: -0.25 }] },
  ],
  unlocks: [],
  waves,
};
