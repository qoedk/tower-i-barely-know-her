import type { SceneryItem, WorldDef } from '../types';

// The teaching map as three marble terraces (DECISIONS 16 and 23, .claude/rules/worlds-and-maps.md): the quay, the lower terrace
// and the upper terrace, with Her on a mound at the back. Pier (front left) → a low arch over the harbour
// inlet → up the steps and along the lower terrace → north into the sunken court under its own bridge and up
// the court stair → round the court on the upper terrace and back west over the bridge → a hairpin up the
// mound to Her.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '     sssssssssssssss    ', //  0  the ridge: colonnades behind everything
  '   ss........PPPPPsss   ', //  1  the loop's north leg, above the court's back wall
  '  s...PPPPM..P.ssP..ss  ', //  2  the last leg to Her at (10, 2); the court floor is (14..16, 2..6)
  '  s...PHHHs..P..sP..ss  ', //  3  the perch inside the hairpin; the court stair climbs column 13
  '  s...PPPPP..P..sP..ss  ', //  4
  ' s...s....P..PsssP...s  ', //  5
  ' s.....s..PPPPsssP..ss  ', //  6  the bridge: deck over (13..16, 6), the first pass beneath at (13, 6)
  ' s...........P.......s  ', //  7  the lower terrace, under the great wall
  ' s.....PPPPPPP.......ss ', //  8
  'ss.##..PHHH......~~..ss ', //  9  a high shelf inside the first bend; a reflecting pool
  's......PHHH.........ssss', // 10
  's...~~sP....s........sss', // 11  the harbour inlet
  '~EPP~~PP.......s.....ss ', // 12  the quay: a low arch over the inlet, deck over (4..5, 12)
  '~~~~~~...........sssss  ', // 13
  '~~~~~~~~~~~~~~~~~~~     ', // 14
];
// Heights in half units, written out in full so the shape can be read off the page. Three terraces and no
// more: the quay 1, the lower terrace 3 and the upper terrace 6, with Her mound and the ridge at 7 (sea 0).
// The court floor is the lower terrace carried in under the deck, a unit and a half below it. The only other
// heights are single stair tiles on the road: (7, 11) up from the quay and (13, 5), (13, 4) up out of the court.
const elevation = [
  '     777777777777777    ',
  '   667777776666666666   ',
  '  66677777766633366666  ',
  '  66677777766633366666  ',
  '  66666666666533366666  ',
  ' 666666666666433366666  ',
  ' 666666666666333366666  ',
  ' 333333333333333333333  ',
  ' 3333333333333333333333 ',
  '33333333333333333223333 ',
  '333333333333333333333333',
  '111100121111111111111111',
  '01110011111111111111111 ',
  '0000001111111111111111  ',
  '0000000000000000000     ',
];

// Every prop stands on scenery, blocked or water tiles, never on buildable ground.
const ALL: SceneryItem[] = [
  // Back ridge: two runs of colonnade with cypresses between, the village at its east end.
  { type: 'colonnade', x: 6, z: 0, rot: 0, scale: 1, n: 6 },
  { type: 'cypress', x: 12, z: -0.1, rot: 0, scale: 1.1 },
  { type: 'cypress', x: 5.1, z: 0.1, rot: 0, scale: 0.9 },
  { type: 'colonnade', x: 13, z: 0, rot: 0, scale: 1, n: 5 },
  { type: 'cypress', x: 18.2, z: 0, rot: 0, scale: 1 },
  { type: 'dome', x: 19.3, z: 0.9, rot: 0, scale: 1 },
  { type: 'cypress', x: 20.3, z: 0.8, rot: 0, scale: 1 },
  { type: 'house', x: 20.4, z: 2.1, rot: 0, scale: 0.85, n: 1 },
  { type: 'house', x: 20.4, z: 3.2, rot: 0, scale: 0.9 },
  // A small cluster out on the front terrace, so the props are not all on the rim (decision 21).
  { type: 'olive', x: 15, z: 12, rot: 0, scale: 0.85 },
  { type: 'amphorae', x: 15.3, z: 12.3, rot: 0, scale: 1, n: 2 },
  { type: 'column', x: 14.7, z: 11.8, rot: 0, scale: 0.7, n: 0 },
  { type: 'olive', x: 21.2, z: 2.9, rot: 0, scale: 0.8 },
  { type: 'olive', x: 20, z: 4, rot: 0, scale: 1 },
  { type: 'house', x: 21, z: 4.2, rot: 0, scale: 0.8, n: 1 },
  { type: 'column', x: 21, z: 5, rot: 0, scale: 0.8, n: 0 },
  { type: 'endlessStair', x: 20.6, z: 6.1, rot: 0, scale: 1 },
  { type: 'olive', x: 21.4, z: 7, rot: 0, scale: 0.95 },
  { type: 'amphorae', x: 20.6, z: 7.45, rot: 0, scale: 1, n: 2 },
  { type: 'house', x: 21.3, z: 8.2, rot: 0, scale: 0.9 },
  { type: 'cypress', x: 21.9, z: 7.9, rot: 0, scale: 0.8 },
  { type: 'rocks', x: 22, z: 8.6, rot: 0, scale: 0.7, n: 2 },
  { type: 'olive', x: 21, z: 9.3, rot: 0, scale: 0.8 },
  { type: 'amphitheatre', x: 22.6, z: 10.3, rot: 0, scale: 1 },
  { type: 'olive', x: 21.3, z: 12, rot: 0, scale: 0.9 },
  { type: 'rocks', x: 22, z: 12.2, rot: 0, scale: 0.8, n: 2 },
  // Harbour front.
  { type: 'house', x: 17.4, z: 12.9, rot: 0, scale: 0.9 },
  { type: 'amphorae', x: 18.3, z: 13.3, rot: 0, scale: 1, n: 5 },
  { type: 'olive', x: 20, z: 13, rot: 0, scale: 1 },
  { type: 'steps', x: 21, z: 13.2, rot: 0, scale: 0.8 },
  { type: 'pier', x: 0, z: 12, rot: 0, scale: 1 },
  { type: 'boat', x: 1.8, z: 13.3, rot: 0.3, scale: 1 },
  { type: 'boat', x: 4.5, z: 11.1, rot: 1.5, scale: 0.8 },
  { type: 'boat', x: 4.6, z: 13.6, rot: -0.2, scale: 1.1, n: 1 },
  { type: 'boat', x: 14.3, z: 14, rot: 0.15, scale: 1 },
  { type: 'boat', x: 17.2, z: 14.2, rot: 1.2, scale: 0.8 },
  { type: 'islet', x: 10.5, z: 14, rot: 0, scale: 1 },
  { type: 'seaRocks', x: 8, z: 14.2, rot: 0, scale: 1, n: 3 },
  { type: 'seaRocks', x: 0.2, z: 14.1, rot: 0, scale: 0.8, n: 2 },
  // West slope: houses and olives stepping down from the summit to the pier.
  { type: 'house', x: 3.1, z: 1.05, rot: 0, scale: 0.9 },
  { type: 'cypress', x: 4.2, z: 0.9, rot: 0, scale: 0.8 },
  { type: 'olive', x: 2.2, z: 2, rot: 0, scale: 1.1 },
  { type: 'column', x: 2.4, z: 2.7, rot: 0, scale: 0.9, n: 0 },
  { type: 'rocks', x: 2, z: 3.1, rot: 0, scale: 0.7, n: 2 },
  { type: 'cypress', x: 2, z: 4, rot: 0, scale: 1 },
  { type: 'olive', x: 1, z: 5, rot: 0, scale: 1 },
  { type: 'olive', x: 1.1, z: 6.1, rot: 0, scale: 0.8 },
  { type: 'house', x: 1.4, z: 7.2, rot: 0, scale: 0.75, n: 1 },
  { type: 'rocks', x: 1, z: 8, rot: 0, scale: 0.8, n: 2 },
  { type: 'column', x: 1.1, z: 9, rot: 0, scale: 1, n: 1 },
  { type: 'olive', x: 0.1, z: 9.1, rot: 0, scale: 0.9 },
  { type: 'house', x: 0, z: 10.1, rot: 0, scale: 0.7 },
  { type: 'olive', x: 0, z: 11, rot: 0, scale: 1 },
  // Inside the island, on scenery tiles of their own (never on the path, never where they would hide it):
  // an altar of jars at Her feet, a statue, jars and a cypress against the back wall of the sunken court,
  // a well and an olive on the upper terrace, a garden on the edge of the great wall, an olive and jars at
  // the quay bend and another pair under the lower terrace wall.
  { type: 'amphorae', x: 9.8, z: 3.25, rot: 0, scale: 1, n: 2 },
  { type: 'statue', x: 15, z: 1.85, rot: 0, scale: 1 },
  { type: 'amphorae', x: 15.45, z: 1.9, rot: 0, scale: 1, n: 2 },
  { type: 'cypress', x: 16, z: 1.9, rot: 0, scale: 1.1 },
  { type: 'well', x: 5, z: 5, rot: 0, scale: 1 },
  { type: 'olive', x: 4.7, z: 4.75, rot: 0, scale: 0.7 },
  { type: 'cypress', x: 7, z: 6, rot: 0, scale: 0.8 },
  { type: 'column', x: 7.3, z: 6.2, rot: 0, scale: 0.7, n: 0 },
  { type: 'olive', x: 6, z: 10.9, rot: 0, scale: 0.85 },
  { type: 'amphorae', x: 5.75, z: 11.3, rot: 0, scale: 1, n: 2 },
  { type: 'olive', x: 12, z: 10.95, rot: 0, scale: 0.9 },
  { type: 'amphorae', x: 11.7, z: 11.3, rot: 0, scale: 1, n: 2 },
  // The blocked outcrop on the west of the lower terrace.
  { type: 'crag', x: 3, z: 9, rot: 0, scale: 1, n: 1 },
  { type: 'crag', x: 4, z: 9, rot: 0, scale: 0.8, n: 2 },
];
/** Pieces over 1.5 units tall stay separate scenery items so each can fade when it hides the hovered tile. */
const TALL = ['colonnade', 'endlessStair'];
/**
 * Low props (all under 1.5 units tall). The renderer bakes the whole list into one mesh, so density
 * costs one draw call.
 */
export const GREECE_PROPS: SceneryItem[] = ALL.filter((i) => !TALL.includes(i.type));

export const greece: WorldDef = {
  id: 'greece',
  palette: {
    colors: { marble: '#F4EFE6', sand: '#E8C9A0', aegean: '#2E7F9F', deepSea: '#1B4965', terracotta: '#C8623F', cobalt: '#3A5BA0' },
    sky: ['#2E7F9F', '#9CC9D6', '#F4EFE6'],
    ground: '#F4EFE6', path: '#E8C9A0', high: '#FBF8F2', cliff: '#D9CDB8', water: '#2E7F9F', waterDeep: '#1B4965',
    accent: '#C8623F', enemy: '#3A5BA0', enemyTrim: '#C8623F',
  },
  map: {
    terrain,
    elevation,
    // 51 tiles long (the flat map was 54, the first rework 56). No straight is longer than seven tiles.
    routes: { pier: [[1, 12], [7, 12], [7, 8], [13, 8], [13, 1], [17, 1], [17, 6], [10, 6], [10, 4], [6, 4], [6, 2], [10, 2]] },
    // A low arch over the harbour inlet, and the marble bridge that carries the second pass back over the
    // first at (13, 6), across the mouth of the sunken court.
    bridges: [{ from: [3, 12], to: [6, 12] }, { from: [17, 6], to: [12, 6] }],
    // The flyers follow the walkers in spirit: over the inlet, across the plateau, up the court and round to Her.
    airRoutes: { pier: [[1, 12], [6.5, 11.8], [9.5, 8.6], [13, 7.5], [14.5, 5], [15.5, 2.6], [12, 4.4], [8.5, 3.3], [10, 2]] },
    scenery: [...ALL.filter((i) => TALL.includes(i.type)), { type: 'props', x: 12, z: 0, rot: 0, scale: 1 }],
    shiftSite: { x: 13, z: 8, kind: 'rotatingStair', note: 'The stair into the sunken court could swing round to climb the great wall further west and skip the loop.' },
  },
  miniBoss: {
    id: 'minotaur', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [{ type: 'charge', every: 10, telegraph: 1.2, params: { tiles: 3, speedMul: 4, halt: 1, cancelable: 1 } }],
  },
  boss: {
    id: 'talos', defence: 'armour', healthMul: 1, speedMul: 0.85, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'vent', every: 12, telegraph: 1, params: { duration: 3, vuln: 2 } },
      { type: 'enrage', atHp: [0.5], telegraph: 1, params: { shedArmour: 1, speedMul: 1.25 } },
      { type: 'escort', every: 6, telegraph: 0, params: { role: 0, count: 3 } },
      { type: 'summon', atHp: [0.5], telegraph: 1, params: { role: 4, count: 2 } },
    ],
  },
  music: { key: 'D', scale: [0, 2, 3, 5, 7, 9, 10], bpm: 66 },
  // Every spot stands where no tower the player could build is able to hide it: the tiles in front
  // (towards the camera, +x and +z) are scenery, path, water or open air.
  eggs: [
    // The owl perches on the camera side of an olive crown.
    { id: 'greece.owl', spots: [{ x: 20.2, y: 3.52, z: 4.2 }, { x: 0.2, y: 1.02, z: 11.2 }, { x: 20.2, y: 1.02, z: 13.2 }] },
    // The toy horse stands just behind a column of the eastern colonnade.
    { id: 'greece.horse', spots: [{ x: 15.8, y: 3.62, z: -0.24 }, { x: 16.8, y: 3.62, z: -0.24 }] },
    // Two of the five amphorae by the harbour house may be the one with the fish.
    { id: 'greece.amphora', spots: [{ x: 18.7, y: 0.5, z: 13.3 }, { x: 19.5, y: 0.5, z: 13.3 }] },
  ],
  unlocks: ['storm', 'tide'],
  // Decision 27: one Shieldbearer fewer on waves 4, 6 and 9 (Greece has no arcane tower to crack armour), a
  // Brute more on waves 7 and 9, and fuller Runner, Soldier and Flyer groups late on.
  // The brief's template (§10.1) with the owner's extra easy enemies from wave 4 (decision 13) and, since the
  // balance pass (decision 17), a trailing group on waves 6 to 9: the purse is generous, so the late waves are
  // fuller and the stage runs to about nine minutes.
  waves: [
    { groups: [{ unit: 'runner', count: 10, delay: 0 }] },
    { groups: [{ unit: 'soldier', count: 8, delay: 0 }, { unit: 'runner', count: 6, delay: 11 }] },
    { groups: [{ unit: 'flyer', count: 6, delay: 0 }, { unit: 'runner', count: 10, delay: 2 }] },
    { groups: [{ unit: 'shieldbearer', count: 4, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 8, delay: 14 }] },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 8, delay: 14 }] },
    { groups: [{ unit: 'flyer', count: 12, delay: 0 }, { unit: 'shieldbearer', count: 4, delay: 2 }, { unit: 'runner', count: 12, delay: 12 }, { unit: 'soldier', count: 10, delay: 24 }] },
    { groups: [{ unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 14, delay: 2 }, { unit: 'runner', count: 12, delay: 20 }, { unit: 'flyer', count: 10, delay: 32 }] },
    { groups: [{ unit: 'runner', count: 20, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 10, delay: 4 }, { unit: 'shieldbearer', count: 4, delay: 8 }, { unit: 'soldier', count: 10, delay: 16 }, { unit: 'runner', count: 16, spacing: 0.45, delay: 34 }] },
    { groups: [{ unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 6, delay: 3 }, { unit: 'soldier', count: 12, delay: 6 }, { unit: 'runner', count: 14, delay: 22 }, { unit: 'flyer', count: 12, delay: 38 }] },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 6, delay: 4 }] },
  ],
};
