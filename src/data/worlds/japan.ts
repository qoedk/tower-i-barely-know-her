import { DEFAULT_SPACING } from '../enemies';
import type { SceneryItem, WaveDef, WorldDef } from '../types';

// One long clockwise spiral, the way castle approaches wound to slow attackers: in at the south-west gate,
// over the red bridge, along the back rampart, down the east side, along the front, then inward around the
// garden court to the keep. The keep's stone base is the blocked ring around Her.
const terrain = [
  ' s#ssssssssssssssss#s ',
  ' s..................s ',
  ' sPPPPPPPPPPPPPPPPPPs ',
  ' sP................Ps ',
  ' sP................Ps ',
  ' sP...PPPPPPPPPP...Ps ',
  ' sP...P........P...Ps ',
  ' sP...PHH###...P...Ps ',
  ' sP...PHH#MPPPPP...Ps ',
  ' ~P~~.PHH###HHH....Ps ',
  ' ~P~~.P............Ps ',
  ' sP...PPPPPPPPPPPPPPs ',
  ' sE.................s ',
  '  ssssssssssssssssss  ',
];

/**
 * Heights fall towards the camera so nothing hides the road: an L-shaped rampart along the two back edges
 * (level 3), the garden court (level 2) and the front and east aprons (level 1). The road climbs the rampart
 * by the bridge and comes down again at the north-east corner.
 */
function level(x: number, z: number, ch: string): number {
  if (ch === 'M') return 4;
  let lv: number;
  if (x <= 2) lv = z <= 8 ? 3 : z <= 10 ? 2 : 1;
  else if (z <= 2) lv = x <= 16 ? 3 : x <= 18 ? 2 : 1;
  else lv = z >= 11 || x >= 19 ? 1 : 2;
  if (ch === '~') return lv - 1;
  if (ch === 'H') return lv + 1;
  return lv;
}
const elevation = terrain.map((row, z) => [...row].map((ch, x) => (ch === ' ' ? ' ' : String(level(x, z, ch)))).join(''));

const S = (type: string, x: number, z: number, scale = 1, n?: number, rot = 0): SceneryItem => ({ type, x, z, rot, scale, ...(n === undefined ? {} : { n }) });

const scenery: SceneryItem[] = [
  // Corner turrets on the blocked tiles and plaster walls along the back rampart.
  S('turret', 2, 0, 1), S('turret', 19, 0, 0.9), S('wall', 3.2, -0.3, 1, 4), S('wall', 16.4, -0.3, 1, 2),
  S('teaHouse', 9.8, 0, 1), S('veranda', 14.2, 0, 1), S('gate', 2, 12, 1), S('bridge', 2, 9.5, 1), S('basin', 12.3, 0.2, 1),
  // Cherry trees shedding all round the rim.
  S('cherry', 4, 0, 1.1), S('cherry', 6, 0.1, 0.9), S('cherry', 7.4, 0, 1.2), S('cherry', 12.6, -0.1, 0.8), S('cherry', 17, 0, 1), S('cherry', 18, 0.2, 0.8),
  S('cherry', 1, 1, 1), S('cherry', 1, 3, 1.2), S('cherry', 1, 6, 0.9), S('cherry', 1, 8, 1.1), S('cherry', 1, 11.2, 0.8),
  S('cherry', 20, 1, 1.1), S('cherry', 20, 4, 0.9), S('cherry', 20, 8, 1), S('cherry', 20, 11, 0.8),
  S('cherry', 3, 13, 0.7), S('cherry', 16.5, 13, 0.75), S('cherry', 19, 13, 0.7),
  S('islet', -3, 4, 1, 0), S('islet', 23.5, 1.5, 0.9, 1), S('islet', 9, -4, 1.1, 2), S('islet', 24.5, 9, 0.8, 3), S('islet', -4, 11, 0.7, 4), S('islet', 17, -4.5, 0.7, 5),
  // Stone lanterns, cloud-pruned pines, banners.
  S('stoneLantern', 1, 2, 1), S('stoneLantern', 1, 5, 1), S('stoneLantern', 20, 3, 1), S('stoneLantern', 20, 6, 1), S('stoneLantern', 20, 10, 1),
  S('stoneLantern', 5, 13, 0.9), S('stoneLantern', 14, 13, 0.9), S('stoneLantern', 13.4, 0.4, 0.9), S('stoneLantern', 5, 0.3, 0.9),
  S('pine', 1, 4, 1), S('pine', 1, 7, 0.9), S('pine', 20, 2, 0.9), S('pine', 20, 5, 1), S('pine', 20, 7, 0.8), S('pine', 20, 9, 1), S('pine', 20, 12, 0.9),
  S('pine', 1, 12, 0.9), S('pine', 4, 13, 0.6), S('pine', 15.4, 13, 0.6), S('pine', 3, 0.2, 0.8),
  S('banner', 1, 12.6, 1), S('banner', 3, 13, 0.9, 1), S('banner', 20, 0.2, 1), S('banner', 1, 0.2, 1, 1), S('banner', 18, 13, 0.8),
  // The raked gravel garden runs along the front edge; low, so it never hides build ground.
  S('raked', 9.5, 13, 1, 7), S('gardenRock', 7.4, 13, 1, 0), S('gardenRock', 9.8, 13.1, 0.8, 1), S('gardenRock', 12, 12.9, 1.1, 2),
  S('fence', 6, 13.4, 1, 8), S('fence', 17, 13.4, 1, 3),
  // The keep's base: mossy boulders against the blocked ring.
  S('gardenRock', 11.3, 9.3, 0.7, 1), S('gardenRock', 9, 9.35, 0.6, 2),
  // The koi pond.
  S('pondRock', 1, 9, 1), S('pondRock', 4.2, 10.2, 0.8), S('lily', 3.3, 9.2, 1, 3), S('lily', 3.8, 10.1, 1, 2), S('lily', 0.9, 10.1, 1, 2), S('reeds', 4.3, 9, 1, 3),
];

/**
 * Greece's counts grown by 12% a world (Japan is the sixth, about x1.76 over the whole stage). As in China
 * the growth leans on the later waves and on Shinobi Shades, which pay well for their health.
 */
const waves: WaveDef[] = [
  { groups: [{ unit: 'runner', count: 12, delay: 0 }] },
  { groups: [{ unit: 'runner', count: 8, delay: 0 }, { unit: 'soldier', count: 6, delay: 5, spacing: 1.8 }, { unit: 'runner', count: 8, delay: 15 }, { unit: 'flyer', count: 2, delay: 20 }] },
  { groups: [{ unit: 'runner', count: 20, delay: 0 }, { unit: 'flyer', count: 7, delay: 4, spacing: 1.6 }, { unit: 'shieldbearer', count: 2, delay: 14 }] },
  { groups: [{ unit: 'shieldbearer', count: 6, delay: 0 }, { unit: 'soldier', count: 12, delay: 3 }, { unit: 'runner', count: 18, delay: 16 }] },
  { groups: [{ unit: 'miniBoss', count: 1, delay: 0 }, { unit: 'soldier', count: 12, delay: 4, spacing: 1.6 }, { unit: 'runner', count: 16, delay: 16 }, { unit: 'flyer', count: 6, delay: 22 }] },
  { groups: [{ unit: 'flyer', count: 18, delay: 0 }, { unit: 'shieldbearer', count: 9, delay: 2 }, { unit: 'runner', count: 24, delay: 14 }] },
  { groups: [{ unit: 'brute', count: 4, delay: 0 }, { unit: 'soldier', count: 20, delay: 2 }, { unit: 'runner', count: 24, delay: 20 }] },
  {
    groups: [
      { unit: 'runner', count: 40, spacing: 0.45, delay: 0 }, { unit: 'flyer', count: 14, delay: 5 },
      { unit: 'shieldbearer', count: 7, delay: 10 }, { unit: 'soldier', count: 14, delay: 18 },
    ],
  },
  {
    groups: [
      { unit: 'brute', count: 7, delay: 0 }, { unit: 'shieldbearer', count: 13, delay: 3 },
      { unit: 'soldier', count: 18, delay: 8 }, { unit: 'runner', count: 28, delay: 24 },
    ],
  },
  { groups: [{ unit: 'boss', count: 1, delay: 0 }, { unit: 'soldier', count: 11, delay: 4 }, { unit: 'runner', count: 12, delay: 14 }] },
];

/**
 * Enemies here are far tougher than in Greece while a tower costs the same, so the waves arrive at a more
 * stately pace: every spawn gap and group delay of wave n is stretched by PACE[n]. Counts stay on the 12% rule.
 */
const PACE = [1.8, 2.1, 2, 1.8, 1.8, 0.9, 0.9, 0.8, 0.8, 0.8];
const paced = (list: WaveDef[]): WaveDef[] =>
  list.map((w, i) => ({ groups: w.groups.map((g) => ({ ...g, delay: g.delay * PACE[i]!, spacing: (g.spacing ?? DEFAULT_SPACING[g.unit]) * PACE[i]! })) }));

export const japan: WorldDef = {
  id: 'japan',
  palette: {
    colors: { blossom: '#F7CAD0', peach: '#FFE5D9', charcoal: '#353535', plaster: '#E5E5E5', bridgeRed: '#9D0208', indigo: '#2B2D42', moss: '#84A98C' },
    sky: ['#2B2D42', '#8D6E8F', '#F7B9A8'],
    ground: '#FFE5D9', path: '#C9C2BC', high: '#FFF2EA', cliff: '#8E8A91', water: '#5E7D8C', waterDeep: '#3E5568',
    accent: '#F7CAD0', enemy: '#2B2D42', enemyTrim: '#9D0208',
  },
  map: {
    terrain,
    elevation,
    routes: { spiral: [[2, 12], [2, 2], [19, 2], [19, 11], [6, 11], [6, 5], [15, 5], [15, 8], [10, 8]] },
    airRoutes: { spiral: [[2, 12], [3, 6], [8, 2.5], [16, 3.5], [17.5, 8], [13, 10.5], [10, 8]] },
    scenery,
    shiftSite: { x: 6, z: 8, kind: 'slidingScreen', note: 'A screen wall in the inner court could slide aside and open a short cut from the west leg straight to the keep gate.' },
  },
  miniBoss: {
    id: 'ronin', defence: 'none', healthMul: 0.4, speedMul: 1, immuneFrost: false, immuneKnockback: false,
    // One second of visible stance-taking, two of parrying, three of walking: 2 s in every 6.
    abilities: [{ type: 'parry', every: 5, telegraph: 1, params: { duration: 2 } }],
  },
  boss: {
    id: 'gashadokuro', defence: 'none', healthMul: 0.9, speedMul: 1.15, immuneFrost: false, immuneKnockback: false,
    abilities: [
      { type: 'bonePile', atHp: [0.66, 0.33], telegraph: 1, params: { duration: 5, vuln: 2, count: 10, halt: 1 } },
      { type: 'escort', every: 7, telegraph: 0, params: { role: 0, count: 3 } },
    ],
  },
  shrugsOff: 'sun',
  fears: 'frost',
  music: { key: 'D', scale: [0, 1, 5, 7, 8], bpm: 54 },
  eggs: [
    // Either side of the tea house door.
    { id: 'japan.tanuki', spots: [{ x: 8.5, y: 1.5, z: 0.45 }, { x: 11.3, y: 1.5, z: 0.45 }] },
    // It settles on a lantern cap now and then, and is otherwise somewhere among the petals.
    { id: 'japan.butterfly', spots: [{ x: 20, y: 1.42, z: 6 }, { x: 1, y: 2.42, z: 5 }, { x: 14, y: 1.33, z: 13 }], cycle: [6, 9] },
    { id: 'japan.daruma', spots: [{ x: 20.3, y: 0.5, z: 3.5 }, { x: 0.8, y: 1.5, z: 2.5 }, { x: 13.3, y: 0.5, z: 13.2 }] },
  ],
  unlocks: [],
  waves: paced(waves),
};
