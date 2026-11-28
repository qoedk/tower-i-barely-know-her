import { makeElevation } from '../mapUtil';
import { DEFAULT_SPACING } from '../enemies';
import type { SceneryItem, WaveDef, WorldDef } from '../types';

// Two gates on the front edge, west and east. Both roads meet at the foot of the zigzag bridge, cross the
// pond, pass through the moon gate and climb three switchback terraces to the pagoda at the back.
const terrain = [
  '    ss#ssssssssss#ss    ',
  '   s#.........s~~sss#   ',
  '   s.PPPPPPPPMs~~s..s   ',
  '  s..P..HHHH...~~~...s  ',
  '  s..P..HHHH.........s  ',
  '  ...PPPPPPPPPPPPPP..s  ',
  ' s~~~....HHH......P..s  ',
  ' s~~~.......PPPPPPP..ss ',
  ' s.....#....P.....#..~s ',
  ' ......~~~PPP~~~...~~s  ',
  ' ......~~~PPPP~~.....s  ',
  's......~~~~PPP~~......s ',
  ' EPPPPPPPPPPPPPPPPPPPPE ',
  '  ss......ssss......ss  ',
];

// Paddies sit at their terrace's height (stacked mirrors); only the pond under the bridge is sunk.
const pond: Record<string, number> = {};
for (let z = 9; z <= 11; z++) for (let x = 7; x <= 15; x++) if (terrain[z]![x] === '~') pond[`${x},${z}`] = 1;

const climb: [number, number][] = [[11, 12], [11, 11], [13, 11], [13, 10], [10, 10], [10, 9], [12, 9], [12, 7], [18, 7], [18, 5], [5, 5], [5, 2], [13, 2]];

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

const scenery: SceneryItem[] = [
  // Karst peaks: on the blocked tiles and adrift in the mist behind the island.
  S('karst', 6, 0, 1.25, 0), S('karst', 17, 0, 1.1, 1), S('karst', 4, 1, 0.9, 2), S('karst', 20, 1, 1, 3),
  S('crag', 7, 8, 1, 0), S('crag', 18, 8, 0.9, 1),
  S('farKarst', -1.5, 2.5, 1.3, 0), S('farKarst', 1, -2.5, 1.6, 1), S('farKarst', 9.5, -3.2, 1.2, 2), S('farKarst', 21.5, -2.6, 1.5, 3),
  S('farKarst', 25, 3, 1.1, 4), S('farKarst', -3.5, 7, 0.9, 5), S('farKarst', 14, -4.5, 0.9, 6), S('farKarst', 26.5, 8.5, 0.8, 7),
  S('farKarst', 4.5, -4.2, 0.8, 8),
  // Architecture.
  S('pavilion', 10, 0, 1), S('moonGate', 12, 8, 1), S('moonGateSmall', 21.4, 7, 1, 0, Math.PI / 2), S('moonGateSmall', 3, 1.5, 1, 0, Math.PI / 2),
  S('gate', 1, 12, 1), S('gate', 22, 12, 1), S('endlessStream', 21, 4.5, 1), S('teaTable', 14, 0, 1), S('stele', 14, 2, 1), S('stele', 8, 0, 0.9),
  S('wall', 12, 0, 1, 4), S('wall', 18, 0, 1, 2),
  // The zigzag bridge's lacquered rails, one run per straight.
  S('rail', 11, 11.5, 1, 3, 0), S('rail', 11, 10.5, 1, 2, 0), S('rail', 10, 10.5, 1, 4, 0), S('rail', 11, 9.5, 1, 3, 0), S('rail', 10, 8.5, 1, 2, 0), S('rail', 13, 8.5, 1, 1, 0),
  S('rail', 9.5, 9, 1, 2, Math.PI / 2), S('rail', 13.5, 10, 1, 2, Math.PI / 2), S('rail', 10.5, 11, 1, 1, Math.PI / 2), S('rail', 12.5, 9, 1, 1, Math.PI / 2),
  // Lantern strings (slot 2 of each is left empty for the egg or a live lantern).
  S('lanterns', 17, 1, 1, 5), S('lanterns', 10.2, 13, 1, 6), S('lanterns', 14.6, 0.35, 1, 5),
  S('stoneLantern', 14, 1, 1), S('stoneLantern', 17, 2, 1), S('stoneLantern', 20, 2, 1), S('stoneLantern', 0, 11, 1), S('stoneLantern', 22, 11, 1),
  S('stoneLantern', 21, 9, 1), S('stoneLantern', 1, 8, 1),
  // Pines and bamboo around the rim.
  S('pine', 4, 0, 1.1), S('pine', 5, 0, 0.8), S('pine', 3, 2.4, 0.9), S('pine', 2, 3, 1.2), S('pine', 2, 4, 0.9), S('pine', 19, 0, 1), S('pine', 18.4, 1, 0.8),
  S('pine', 21, 3, 0.8), S('pine', 21, 6, 1), S('pine', 22, 7.6, 0.9), S('pine', 22, 8.5, 1.1), S('pine', 21, 10, 1), S('pine', 1, 6, 1), S('pine', 1, 7, 0.8),
  S('pine', 2, 13, 1), S('pine', 21, 13, 0.9), S('pine', 20, 13, 0.7), S('pine', 3, 13, 0.7), S('pine', 15.6, 0, 0.9), S('pine', 7, 0, 0.9),
  S('bamboo', 16.4, 0, 1, 5), S('bamboo', 19, 1.2, 1, 4), S('bamboo', 21, 5, 1, 4), S('bamboo', 12.8, 13, 1, 4), S('bamboo', 0, 11.4, 1, 3), S('bamboo', 22, 11.5, 1, 3),
  S('bamboo', 9, 0.2, 1, 4), S('bamboo', 1, 8.4, 1, 3),
  S('rocks', 11, 13, 1, 3), S('rocks', 13, 0.3, 0.8, 2), S('rocks', 21, 7.2, 0.7, 2),
  // Paddies: seedling rows and low dykes on the water, never on build ground.
  S('sprouts', 15.5, 1.5, 1, 2), S('sprouts', 16, 3, 1, 3), S('sprouts', 3, 6.5, 1, 3), S('sprouts', 19.5, 9, 1, 2), S('sprouts', 21, 8, 1, 1),
  S('farmer', 16, 2, 1), S('farmer', 3, 7, 1),
  // The pond: lotus, reeds and a moored sampan.
  S('lotus', 7.2, 9.1, 1, 3), S('lotus', 8.6, 10.2, 1, 2), S('lotus', 14.4, 9.2, 1, 3), S('lotus', 14.8, 10.7, 1, 2), S('lotus', 8.2, 11.2, 1, 3), S('lotus', 9.8, 11, 0.8, 2),
  S('lotus', 15.2, 11.2, 1, 2), S('reeds', 7, 10, 1, 4), S('reeds', 15.3, 9.6, 1, 3), S('reeds', 7, 11.3, 1, 3), S('sampan', 8.3, 9.7, 1),
];

/**
 * Greece's counts grown by 12% a world (China is the fifth, about x1.57 over the whole stage). The growth is
 * weighted towards the later waves and towards Lantern Imps, which pay well for their health, so the opening
 * is survivable on 300 coins and the income stays generous. West and east gates alternate; both open from wave 8.
 */
const W = 'west', E = 'east';
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 12, delay: 0, route: W }] },
  { groups: [{ unit: 'runner', count: 8, delay: 0, route: E }, { unit: 'soldier', count: 6, delay: 5, spacing: 1.8, route: E }, { unit: 'runner', count: 8, delay: 15, route: E }] },
  { groups: [{ unit: 'flyer', count: 7, delay: 4, spacing: 1.6, route: W }, { unit: 'runner', count: 18, delay: 0, route: W }, { unit: 'soldier', count: 4, delay: 14, route: W }] },
  { groups: [{ unit: 'shieldbearer', count: 6, delay: 0, route: E }, { unit: 'soldier', count: 12, delay: 3, route: E }, { unit: 'runner', count: 16, delay: 14, route: E }] },
  {
    groups: [
      { unit: 'miniBoss', count: 1, delay: 0, route: W }, { unit: 'soldier', count: 12, delay: 4, spacing: 1.6, route: W },
      { unit: 'shieldbearer', count: 4, delay: 8, route: W }, { unit: 'runner', count: 14, delay: 18, route: W },
    ],
  },
  { groups: [{ unit: 'flyer', count: 16, delay: 0, route: E }, { unit: 'shieldbearer', count: 8, delay: 2, route: E }, { unit: 'runner', count: 20, delay: 12, route: E }] },
  { groups: [{ unit: 'brute', count: 3, delay: 0, route: W }, { unit: 'soldier', count: 18, delay: 2, route: W }, { unit: 'runner', count: 20, delay: 18, route: W }] },
  {
    groups: [
      { unit: 'runner', count: 18, spacing: 0.45, delay: 0, route: W }, { unit: 'runner', count: 18, spacing: 0.45, delay: 1, route: E },
      { unit: 'flyer', count: 7, delay: 5, route: W }, { unit: 'flyer', count: 6, delay: 6, route: E },
      { unit: 'shieldbearer', count: 6, delay: 10, route: E }, { unit: 'soldier', count: 13, delay: 16, route: W },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 3, delay: 0, route: W }, { unit: 'brute', count: 3, delay: 2, route: E },
      { unit: 'shieldbearer', count: 6, delay: 4, route: W }, { unit: 'shieldbearer', count: 6, delay: 5, route: E },
      { unit: 'soldier', count: 16, delay: 8, route: E }, { unit: 'runner', count: 24, delay: 20, route: W },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0, route: W }, { unit: 'soldier', count: 9, delay: 4, route: E }, { unit: 'runner', count: 10, delay: 10, route: W }] },
];

/**
 * Enemies here are far tougher than in Greece while a tower costs the same, so the waves arrive at a more
 * stately pace: every spawn gap and group delay of wave n is stretched by PACE[n]. Counts stay on the 12% rule.
 */
const PACE = [2.2, 2.4, 2.2, 2.2, 2.2, 1.5, 1.5, 1.4, 1.4, 1.4];
const paced = (list: WaveDef[]): WaveDef[] =>
  list.map((w, i) => ({ groups: w.groups.map((g) => ({ ...g, delay: g.delay * PACE[i]!, spacing: (g.spacing ?? DEFAULT_SPACING[g.unit]) * PACE[i]! })) }));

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
    elevation: makeElevation(terrain, [6, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1], { H: { add: 1 }, M: { add: 1 } }, pond),
    routes: { west: [[1, 12], ...climb], east: [[22, 12], ...climb] },
    airRoutes: {
      west: [[1, 12], [5, 10], [9, 7.5], [13, 6], [11, 3.5], [13, 2]],
      east: [[22, 12], [19, 9.5], [16, 6.5], [12, 5.5], [11.5, 3.5], [13, 2]],
    },
    scenery,
    shiftSite: { x: 12, z: 9, kind: 'swingBridge', note: 'The last span of the zigzag bridge could swing to meet the eastern bank and skip the moon gate.' },
  },
  miniBoss: {
    id: 'terracottaGeneral', defence: 'none', healthMul: 0.4, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'formation', telegraph: 0, params: { radius: 3, taken: 0.6 } },
      { type: 'reform', telegraph: 0, params: { hp: 0.3, delay: 2 } },
    ],
  },
  boss: {
    id: 'nian', defence: 'none', healthMul: 0.9, speedMul: 1, immuneFrost: false, immuneKnockback: false,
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
    // The rabbit shows only while the moon stands behind one of the two garden moon gates.
    { id: 'china.rabbit', spots: [{ x: 21.4, y: 2.42, z: 7 }, { x: 3, y: 3.92, z: 1.5 }], cycle: [8, 16] },
    // The pale koi surfaces now and then among the red ones.
    { id: 'china.koi', spots: [{ x: 8.4, y: 0.42, z: 10.6 }, { x: 14.5, y: 0.42, z: 9.9 }, { x: 9.2, y: 0.42, z: 11.4 }], cycle: [4, 7] },
    // Slot 2 of one lantern string.
    { id: 'china.dumpling', spots: [{ x: 17.9, y: 3.86, z: 1 }, { x: 11.1, y: 1.36, z: 13 }, { x: 15.5, y: 3.86, z: 0.35 }] },
  ],
  unlocks: [],
  waves: paced(waves),
};
