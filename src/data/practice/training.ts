import { makeElevation } from '../mapUtil';
import type { SceneryItem, StageWorld } from '../types';

// The Training Ground (v1.1): a small drill yard on an island of its own. One road, one tile wide, in a slow S:
// in at the gate (front left), along the front, up the east side, back west through the middle and along the
// back to Her. Every stretch has open ground on both sides, the middle pass has the one HIGH perch above it,
// and the front has a pond for the Tide Engine. No bridges, no bosses, no curiosities.
//
//   x: 0         1
//      01234567890123456789
const terrain = [
  '   sssssssssssssss  ', //  0  the back wall: flags and a rack of spare targets
  '  s.............sss ', //  1
  '  .PPPPPPPPPPPPMsss ', //  2  the last stretch; Her at (15, 2)
  '  .P...HHH.......s  ', //  3  the perch: six HIGH tiles between the back and the middle pass
  '  .P...HHH.......s  ', //  4
  '  .PPPPPPPPPPPPPP.s ', //  5  the middle pass
  ' s..............P.s ', //  6
  ' s......ss......P.s ', //  7  two tiles of drill ground in the middle of the yard: straw targets and a flag
  ' s..............P.s ', //  8
  ' EPPPPPPPPPPPPPPPP.s', //  9  the gate at (1, 9) and the front stretch
  ' s................s ', // 10
  ' s.....~~~~~......s ', // 11  the pond
  '  sssss~~~~~ssssss  ', // 12
];
// Flat on purpose: the yard at level 2, the perch a full unit above it, the back wall half a unit up, the pond low.
const elevation = makeElevation(terrain, [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], { H: { set: 4 }, '~': { set: 1 } });

// Every prop stands on scenery tiles, never on buildable ground. All are under 1.5 units tall, so nothing fades.
export const TRAINING_PROPS: SceneryItem[] = [
  // The back wall: a row of pennants with spare targets and a rack between them.
  { type: 'flag', x: 4, z: 0, rot: 0, scale: 1, n: 0 },
  { type: 'target', x: 6, z: 0.1, rot: 0, scale: 0.9 },
  { type: 'flag', x: 8, z: 0, rot: 0, scale: 1.1, n: 1 },
  { type: 'rack', x: 10, z: 0.05, rot: 0, scale: 1 },
  { type: 'flag', x: 12, z: 0, rot: 0, scale: 1, n: 0 },
  { type: 'target', x: 14, z: 0.1, rot: 0, scale: 0.9 },
  { type: 'flag', x: 16.5, z: 0, rot: 0, scale: 1.1, n: 1 },
  // Round Her: a pennant, a bale and a target.
  { type: 'flag', x: 17, z: 1.2, rot: 0, scale: 0.9, n: 0 },
  { type: 'bale', x: 17.6, z: 2.1, rot: 0, scale: 1 },
  { type: 'target', x: 17, z: 3.4, rot: 0, scale: 1 },
  // The middle of the yard: two straw targets with a flag and a bale between them.
  { type: 'target', x: 8, z: 7, rot: 0, scale: 1 },
  { type: 'flag', x: 8.5, z: 6.8, rot: 0, scale: 0.8, n: 1 },
  { type: 'target', x: 9.1, z: 7.1, rot: 0, scale: 0.85 },
  { type: 'bale', x: 8.5, z: 7.3, rot: 0, scale: 0.8 },
  // The east side.
  { type: 'bale', x: 18, z: 5.2, rot: 0, scale: 1 },
  { type: 'flag', x: 18, z: 6.3, rot: 0, scale: 1, n: 0 },
  { type: 'target', x: 18, z: 7.6, rot: 0, scale: 0.9 },
  { type: 'bale', x: 18.1, z: 9, rot: 0, scale: 0.9 },
  { type: 'flag', x: 18, z: 10.4, rot: 0, scale: 0.9, n: 1 },
  // The gate and the west side.
  { type: 'gate', x: 1, z: 9, rot: 0, scale: 1 },
  { type: 'bale', x: 1, z: 6.2, rot: 0, scale: 1 },
  { type: 'flag', x: 1, z: 7.4, rot: 0, scale: 1, n: 1 },
  { type: 'target', x: 1, z: 10.6, rot: 0, scale: 0.9 },
  { type: 'flag', x: 2.2, z: 1, rot: 0, scale: 0.9, n: 0 },
  // The front: low things only, so nothing stands between the camera and the yard.
  { type: 'bale', x: 3, z: 12, rot: 0, scale: 0.8 },
  { type: 'reeds', x: 6.2, z: 12, rot: 0, scale: 1 },
  { type: 'reeds', x: 12, z: 12, rot: 0, scale: 0.9 },
  { type: 'bale', x: 15.5, z: 12, rot: 0, scale: 0.8 },
];

export const training: StageWorld = {
  id: 'training',
  palette: {
    colors: { stone: '#E3DCC9', earth: '#CBB187', straw: '#DDB65E', pennant: '#C0563B', slate: '#4A6FA5', lawn: '#A9BF8F' },
    sky: ['#86B4C6', '#CFE2DD', '#F4ECDD'],
    ground: '#E3DCC9', path: '#CBB187', high: '#F3EEE1', cliff: '#C2B6A0', water: '#7FB5B2', waterDeep: '#4F8A8B',
    accent: '#C0563B', enemy: '#5B6C8F', enemyTrim: '#C0563B',
  },
  map: {
    terrain,
    elevation,
    // 47 tiles: long enough that a Soldier is on the road for half a minute.
    routes: { gate: [[1, 9], [16, 9], [16, 5], [3, 5], [3, 2], [15, 2]] },
    // The Flyers take the same S, cutting its corners.
    airRoutes: { gate: [[1, 9], [8, 8.4], [14.6, 7.8], [14.2, 5.4], [7, 4.8], [4.6, 3.4], [9, 2.2], [15, 2]] },
    scenery: [{ type: 'props', x: 9, z: 0, rot: 0, scale: 1 }],
    shiftSite: { x: 16, z: 7, kind: 'none', note: 'A practice yard has nothing to shift.' },
  },
  // No element is favoured or resisted here: a tower does on this island exactly what its card says.
  music: { key: 'G', scale: [0, 2, 4, 5, 7, 9], bpm: 64 },
  eggs: [],
  unlocks: [],
  waves: [],
};
