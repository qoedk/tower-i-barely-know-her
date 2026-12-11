import { halicarnassus as def } from '../../data/bonus/halicarnassus';
import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

const C = def.palette.colors;
/**
 * Marble in the open air, a shade cooler than the road it walks on so that four white horses still read against
 * pale paving; their manes and tails keep the sculptors' wine-dark paint, and the harness is gilt bronze.
 */
const HIDE = mixHex(C.marble!, C.bay!, 0.2), MANE = C.wine!, GILT = C.gilt!, HOOF = mixHex(C.wine!, '#1E1A22', 0.6);

/**
 * One horse of the chariot team, in local space: facing +z, standing on y = 0 at (x, z), about 1.2 long and 1.5
 * to the ears at `k` = 1. `lift` raises one foreleg, as a horse standing in harness will. The world's art stands
 * four of these on the top of the tomb; the boss is the same four, a good deal larger, in the street.
 */
export function marbleHorse(g: Geo, x: number, z: number, k: number, lift: -1 | 0 | 1 = 0, hide = HIDE): void {
  const shade = shiftHex(hide, -0.05);
  g.push().at(x, 0, z).scale(k);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const up = sz > 0 && sx === lift;
    g.box(sx * 0.08, up ? 0.2 : 0.05, sz * 0.4 + (up ? 0.1 : 0), 0.085, up ? 0.42 : 0.57, 0.1, sz > 0 ? hide : shade);
    g.box(sx * 0.08, up ? 0.15 : 0, sz * 0.4 + (up ? 0.12 : 0.01), 0.1, 0.06, 0.12, HOOF);
  }
  // Barrel, a rounder rump, a deep chest.
  g.box(0, 0.58, 0, 0.27, 0.34, 0.98, hide).box(0, 0.64, -0.36, 0.3, 0.3, 0.32, shade).box(0, 0.56, 0.4, 0.3, 0.42, 0.26, hide);
  // The neck arches up and forward; the head hangs from the top of it, nose down.
  g.push().at(0, 0.9, 0.44).rotX(0.42);
  g.box(0, 0, 0, 0.19, 0.56, 0.25, hide).box(0, 0.04, -0.15, 0.07, 0.56, 0.08, MANE);
  g.pop();
  g.push().at(0, 1.4, 0.7).rotX(0.95);
  g.box(0, -0.2, 0, 0.16, 0.42, 0.2, hide).box(0, -0.24, 0, 0.175, 0.1, 0.21, shiftHex(hide, 0.05));
  g.box(0, -0.02, 0.105, 0.17, 0.04, 0.012, GILT);
  g.pop();
  for (const s of [-1, 1]) g.pyramid(s * 0.06, 1.5, 0.62, 0.05, 0.11, 0.06, hide).box(s * 0.085, 1.32, 0.78, 0.012, 0.045, 0.05, HOOF);
  g.box(0, 1.46, 0.7, 0.07, 0.1, 0.1, MANE);
  // A breast band of gilt bronze, and the tail.
  g.box(0, 0.7, 0.535, 0.31, 0.07, 0.012, GILT).box(0.151, 0.7, 0.42, 0.012, 0.07, 0.24, GILT);
  g.box(0, 0.46, -0.55, 0.09, 0.42, 0.1, MANE).box(0, 0.3, -0.6, 0.12, 0.22, 0.12, shiftHex(MANE, 0.06));
  g.pop();
}

/**
 * The Loose Team: the four marble horses of the chariot on the tomb's roof, down in the street in their yoke with
 * the broken pole dragging behind them and nobody at the reins. Signature features, readable at game zoom: four
 * horses abreast, which nothing else on any island is; four arched necks in a row with wine-dark manes; the gilt
 * yoke across their withers; the splintered pole trailing in the dust. Idle: a trot out of step, the inner pair and
 * the outer pair rising and falling in turn, the pole wagging. Wind-up (the bolt): all four rear, the outer pair
 * highest.
 */
registerBoss('looseTeam', (_pal, big) => {
  const k = big ? 1.12 : 0.8;
  const inner = new Geo(), outer = new Geo(), yoke = new Geo();
  // Every part turns about the hind hooves, so that rearing lifts the forehand and leaves the quarters down.
  const BACK = 0.4;
  for (const g of [inner, outer, yoke]) g.scale(k);
  marbleHorse(inner, -0.17, BACK, 1, -1);
  marbleHorse(inner, 0.17, BACK, 1, 0);
  marbleHorse(outer, -0.51, BACK + 0.04, 1, 0);
  marbleHorse(outer, 0.51, BACK + 0.04, 1, 1);

  // The yoke across all four, a gilt boss over each neck, and the pole: whole at the yoke, splinters at the far end.
  yoke.box(0, 0.98, BACK + 0.36, 1.32, 0.06, 0.09, GILT);
  for (const x of [-0.51, -0.17, 0.17, 0.51]) yoke.box(x, 1.02, BACK + 0.36, 0.1, 0.07, 0.11, shiftHex(GILT, 0.06));
  const wood = mixHex(C.terracotta!, HOOF, 0.45);
  yoke.push().at(0, 0.96, BACK + 0.34).rotX(-0.66);
  yoke.box(0, -0.035, -0.74, 0.075, 0.07, 1.48, wood);
  yoke.box(0.02, -0.03, -1.52, 0.03, 0.03, 0.14, wood).box(-0.025, -0.02, -1.5, 0.025, 0.03, 0.1, shiftHex(wood, 0.1));
  yoke.pop();
  // Two reins that nobody is holding, trailing back over the quarters.
  for (const s of [-1, 1]) yoke.box(s * 0.34, 0.99, BACK - 0.2, 0.02, 0.012, 1.0, MANE);

  const Z = -BACK * k;
  return {
    parts: {
      inner: { geo: inner, x: 0, y: 0, z: Z },
      outer: { geo: outer, x: 0, y: 0, z: Z },
      yoke: { geo: yoke, x: 0, y: 0, z: Z },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), w = windup * windup * (3 - 2 * windup);
      // Idle: the two pairs out of step with each other. Wind-up: up they go, the outer pair a little later and higher.
      const late = Math.max(0, w * 1.25 - 0.25);
      const hi = Math.abs(s) * 0.05 * k * (1 - w), ho = Math.abs(c) * 0.05 * k * (1 - w);
      p.inner!.position.y = hi;
      p.outer!.position.y = ho;
      p.inner!.rotation.x = s * 0.03 * (1 - w) - w * 0.42;
      p.outer!.rotation.x = c * 0.03 * (1 - w) - late * 0.56;
      p.yoke!.position.y = (hi + ho) / 2;
      p.yoke!.rotation.x = -(w * 0.42 + late * 0.56) / 2;
      p.yoke!.rotation.z = s * 0.025 * (1 - w);
    },
  };
});
