import type { SceneryItem, WorldDef } from '../types';

// The teaching map, now with real relief (DECISIONS 16, docs/MAPS.md). The lower half is the old S: pier
// (front left) → east along the quay → up the amphitheatre steps → west along the middle terrace → up to
// the upper terrace. There the path runs east under its own bridge, winds up a square stair, and comes back
// over the bridge onto the ridge and along it to Her, on the highest ground of the island.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '     sssssssssssssss    ', //  0  the ridge: colonnades behind Her
  '   sHHHPPPM......sssss  ', //  1  the bridge lands at (7, 1); Her at (10, 1), one step higher
  '  ss.sssHHHHH.....#ss   ', //  2  (7, 2) lies under the bridge; a high shelf at the foot of the ridge
  '  s.PPPPPP.........sss  ', //  3  first pass, heading east
  '  s.P..s.P.........sss  ', //  4  (7, 4) under the bridge; (8, 4) the court inside the stair
  ' s..PHHPPP.....~~s.sss  ', //  5  the stair turns west and climbs; a reflecting pool
  ' s..PHH.ss..........ss  ', //  6
  ' ss.P...............ss  ', //  7
  ' s..PPPPPPPPPPPPPPP.sss ', //  8  middle terrace
  'ss................P..ss ', //  9
  's....####.........P..sss', // 10
  's.............ss..P..sss', // 11
  '~EPPPPPPPPPPPPPPPPP..ss ', // 12  the quay
  '~~~~.............sssss  ', // 13
  '~~~~~~~~~~~~~~~~~~~     ', // 14
];
// Heights in half units, written out in full so the relief can be read off the page. The quay is 0, the
// lower terrace 2, the middle terrace 3, the upper terrace 4 (its east court 5), the ridge 7 and Her 8: four
// units from quay to beacon. The stair inside the loop climbs 4 → 5 → 6 → 7 and the bridge deck (7, 2..4)
// rides at 7, one and a half units over the first pass. Ground never rises towards the camera (+x, +z)
// by more than a half step next to the path, so nothing walks out of sight for long.
const elevation = [
  '     677777777777776    ',
  '   6777777877777776655  ',
  '  4444446666645555544   ',
  '  44444444444455555444  ',
  '  44444455444455555444  ',
  ' 344455766444443344444  ',
  ' 344455444444444444444  ',
  ' 233333333333333333333  ',
  ' 2333333333333333333333 ',
  '22222222222222222222222 ',
  '222222222222222222222222',
  '100000000000000000111222',
  '00000000000000000000011 ',
  '0000000000000000011111  ',
  '0000000000000000000     ',
];

// Every prop stands on scenery, blocked or water tiles, never on buildable ground.
const ALL: SceneryItem[] = [
  // Back ridge: two runs of colonnade with cypresses between, the village behind Her.
  { type: 'colonnade', x: 6, z: 0, rot: 0, scale: 1, n: 6 },
  { type: 'cypress', x: 12, z: -0.1, rot: 0, scale: 1.1 },
  { type: 'cypress', x: 5.1, z: 0.1, rot: 0, scale: 0.9 },
  { type: 'colonnade', x: 13, z: 0, rot: 0, scale: 1, n: 5 },
  { type: 'steps', x: 17.4, z: 0.9, rot: 0, scale: 1 },
  { type: 'dome', x: 19.2, z: 1.1, rot: 0, scale: 1 },
  { type: 'house', x: 18, z: 1.1, rot: 0, scale: 0.7 },
  { type: 'cypress', x: 20.3, z: 0.8, rot: 0, scale: 1 },
  { type: 'house', x: 19.6, z: 2.1, rot: 0, scale: 0.85, n: 1 },
  { type: 'crag', x: 18, z: 2, rot: 0, scale: 1 },
  { type: 'house', x: 20.4, z: 3.1, rot: 0, scale: 1 },
  { type: 'olive', x: 21.2, z: 2.9, rot: 0, scale: 0.8 },
  { type: 'olive', x: 20, z: 4, rot: 0, scale: 1 },
  { type: 'house', x: 21, z: 4.2, rot: 0, scale: 0.8, n: 1 },
  { type: 'amphorae', x: 18.9, z: 4.2, rot: 0, scale: 1, n: 2 },
  { type: 'column', x: 19, z: 5, rot: 0, scale: 0.8, n: 0 },
  { type: 'endlessStair', x: 20.5, z: 5.5, rot: 0, scale: 1 },
  { type: 'olive', x: 20.2, z: 7, rot: 0, scale: 0.95 },
  { type: 'amphorae', x: 20.8, z: 7.3, rot: 0, scale: 1, n: 3 },
  { type: 'house', x: 21.3, z: 8.1, rot: 0, scale: 0.9 },
  { type: 'cypress', x: 20, z: 8.2, rot: 0, scale: 0.8 },
  { type: 'rocks', x: 22, z: 8.3, rot: 0, scale: 0.7, n: 2 },
  { type: 'amphitheatre', x: 23.1, z: 10, rot: 0, scale: 1 },
  { type: 'olive', x: 21.3, z: 12, rot: 0, scale: 0.9 },
  { type: 'rocks', x: 22, z: 12.2, rot: 0, scale: 0.8, n: 2 },
  // Harbour front.
  { type: 'house', x: 17.4, z: 12.9, rot: 0, scale: 0.9 },
  { type: 'amphorae', x: 18.3, z: 13.3, rot: 0, scale: 1, n: 5 },
  { type: 'olive', x: 20, z: 13, rot: 0, scale: 1 },
  { type: 'steps', x: 21, z: 13.2, rot: 0, scale: 0.8 },
  { type: 'pier', x: 0, z: 12, rot: 0, scale: 1 },
  { type: 'boat', x: 1.6, z: 13.4, rot: 0.3, scale: 1 },
  { type: 'boat', x: 5.5, z: 14.1, rot: -0.2, scale: 1.2, n: 1 },
  { type: 'boat', x: 14.3, z: 14, rot: 0.15, scale: 1 },
  { type: 'boat', x: 17.2, z: 14.2, rot: 1.2, scale: 0.8 },
  { type: 'islet', x: 10.5, z: 14, rot: 0, scale: 1 },
  { type: 'seaRocks', x: 8, z: 14.2, rot: 0, scale: 1, n: 3 },
  { type: 'seaRocks', x: 0.2, z: 14.1, rot: 0, scale: 0.8, n: 2 },
  // West slope: an olive grove stepping down to the pier.
  { type: 'house', x: 3.1, z: 1.05, rot: 0, scale: 0.9 },
  { type: 'cypress', x: 3.3, z: 1.6, rot: 0, scale: 0.7 },
  { type: 'olive', x: 2.2, z: 2, rot: 0, scale: 1.1 },
  { type: 'column', x: 3.1, z: 2.2, rot: 0, scale: 0.9, n: 0 },
  { type: 'rocks', x: 2, z: 3.1, rot: 0, scale: 0.7, n: 2 },
  { type: 'cypress', x: 2, z: 4, rot: 0, scale: 1 },
  { type: 'olive', x: 1, z: 5, rot: 0, scale: 1 },
  { type: 'olive', x: 1.1, z: 6.1, rot: 0, scale: 0.8 },
  { type: 'house', x: 1.4, z: 7.1, rot: 0, scale: 0.75, n: 1 },
  { type: 'olive', x: 2.1, z: 6.8, rot: 0, scale: 0.7 },
  { type: 'rocks', x: 1, z: 8, rot: 0, scale: 0.8, n: 2 },
  { type: 'column', x: 1.1, z: 9, rot: 0, scale: 1, n: 1 },
  { type: 'olive', x: 0.1, z: 9.1, rot: 0, scale: 0.9 },
  { type: 'house', x: 0, z: 10.1, rot: 0, scale: 0.7 },
  { type: 'olive', x: 0, z: 11, rot: 0, scale: 1 },
  // Inside the island, on scenery tiles of their own (never on the path, never where they would hide it):
  // a statue and an olive at the foot of the ridge, a garden against the stair, a well
  // and a cypress by the pool, and jars and an olive under the lower terrace wall by the first bend.
  { type: 'statue', x: 5, z: 2, rot: 0, scale: 1 },
  { type: 'olive', x: 6, z: 1.95, rot: 0, scale: 0.85 },
  { type: 'olive', x: 8, z: 6, rot: 0, scale: 0.9 },
  { type: 'amphorae', x: 8.65, z: 6.05, rot: 0, scale: 1, n: 2 },
  { type: 'well', x: 17.1, z: 5.15, rot: 0, scale: 1 },
  { type: 'cypress', x: 16.8, z: 4.75, rot: 0, scale: 0.7 },
  { type: 'olive', x: 15, z: 10.95, rot: 0, scale: 0.9 },
  { type: 'amphorae', x: 13.9, z: 11, rot: 0, scale: 1, n: 3 },
  // The blocked outcrop inside the lower bend.
  { type: 'crag', x: 5.2, z: 10, rot: 0, scale: 1, n: 1 },
  { type: 'crag', x: 6.6, z: 10, rot: 0, scale: 0.8 },
  { type: 'crag', x: 8, z: 10, rot: 0, scale: 0.9, n: 2 },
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
    // 56 tiles long (the flat map was 54). The first 45 are the old route unchanged in plan, which is what
    // the tower scenario tests are written against.
    routes: { pier: [[1, 12], [18, 12], [18, 8], [4, 8], [4, 3], [9, 3], [9, 5], [7, 5], [7, 1], [10, 1]] },
    // The second pass crosses the first at (7, 3) on a deck from the top of the stair to the ridge.
    bridges: [{ from: [7, 5], to: [7, 1] }],
    // The flyers follow the walkers in spirit: over the bend, across the stair, a turn round the east court.
    airRoutes: { pier: [[1, 12], [7, 12.5], [13, 10], [10.5, 7], [8, 4.5], [9.5, 3], [13, 3], [12, 1.3], [10, 1]] },
    scenery: [...ALL.filter((i) => TALL.includes(i.type)), { type: 'props', x: 12, z: 0, rot: 0, scale: 1 }],
    shiftSite: { x: 4, z: 8, kind: 'rotatingStair', note: 'The corner where the amphitheatre steps meet the upper terrace could swing to skip the western leg.' },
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
    { id: 'greece.owl', spots: [{ x: 20.2, y: 2.52, z: 4.2 }, { x: 0.2, y: 1.02, z: 11.2 }, { x: 20.2, y: 1.02, z: 13.2 }] },
    // The toy horse stands just behind a column of the eastern colonnade.
    { id: 'greece.horse', spots: [{ x: 15.8, y: 3.62, z: -0.24 }, { x: 16.8, y: 3.62, z: -0.24 }] },
    // Two of the five amphorae by the harbour house may be the one with the fish.
    { id: 'greece.amphora', spots: [{ x: 18.7, y: 0.5, z: 13.3 }, { x: 19.5, y: 0.5, z: 13.3 }] },
  ],
  unlocks: ['storm', 'tide'],
  // The brief's template (§10.1) with the owner's extra easy enemies from wave 4 (decision 13) and, since the
  // balance pass (decision 17), a trailing group on waves 6 to 9: the purse is generous, so the late waves are
  // fuller and the stage runs to about nine minutes.
  waves: [
    { groups: [{ unit: 'runner', count: 10, delay: 0 }] },
    { groups: [{ unit: 'soldier', count: 8, delay: 0 }, { unit: 'runner', count: 6, delay: 11 }] },
    { groups: [{ unit: 'flyer', count: 6, delay: 0 }, { unit: 'runner', count: 10, delay: 2 }] },
    { groups: [{ unit: 'shieldbearer', count: 5, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 6, delay: 14 }] },
    { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 8, delay: 3 }, { unit: 'runner', count: 8, delay: 14 }] },
    { groups: [{ unit: 'flyer', count: 12, delay: 0 }, { unit: 'shieldbearer', count: 6, delay: 2 }, { unit: 'runner', count: 10, delay: 14 }, { unit: 'soldier', count: 8, delay: 24 }] },
    { groups: [{ unit: 'brute', count: 3, delay: 0 }, { unit: 'soldier', count: 12, delay: 2 }, { unit: 'runner', count: 10, delay: 18 }, { unit: 'flyer', count: 8, delay: 32 }] },
    { groups: [{ unit: 'runner', count: 20, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 8, delay: 4 }, { unit: 'shieldbearer', count: 4, delay: 8 }, { unit: 'soldier', count: 8, delay: 16 }, { unit: 'runner', count: 14, spacing: 0.45, delay: 34 }] },
    { groups: [{ unit: 'brute', count: 4, delay: 0 }, { unit: 'shieldbearer', count: 8, delay: 3 }, { unit: 'soldier', count: 10, delay: 6 }, { unit: 'runner', count: 12, delay: 20 }, { unit: 'flyer', count: 10, delay: 38 }] },
    { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 6, delay: 4 }] },
  ],
};
