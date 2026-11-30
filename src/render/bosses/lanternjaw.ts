import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** The dark of deep water, and the one warm thing about it. Not pure black (§5.2). */
const HIDE = '#2A3A63';
const HIDE_DARK = '#1C2847';
const MAW = '#5A2E48';
const LAMP = '#FFF1C7';
/** Overall size: a fish as tall as a soldier and twice as wide. */
const K = 1.2;

/**
 * The Lanternjaw: an anglerfish that has come up the road on two stubby fins. Nearly all of it is mouth. A
 * long rod grows from its brow and curves out ahead, and on the end of it hangs the only light it has ever
 * needed. Idle: it wallows from fin to fin and the jaw works. Wind-up: the rod swings up and out over the road
 * and the jaw drops right open.
 */
export const lanternjaw: BossBuilder = (pal) => {
  const pale = pal.high,
    fin = pal.colors.coral ?? pal.accent,
    belly = mixHex(HIDE, pale, 0.3);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    lure = new Geo();
  for (const g of [body, head, armL, armR, lure]) g.scale(K);

  // The body: a round barrel, deeper than it is long, paler underneath, with a ragged back fin and a small tail.
  body.push().at(0, 0.62, -0.05).scale(0.92, 0.84, 1.08).sphere(0, 0, 0, 0.5, HIDE, 8).pop();
  body.push().at(0, 0.44, 0).scale(0.8, 0.5, 0.95).sphere(0, 0, 0, 0.5, belly, 8).pop();
  for (let i = 0; i < 4; i++) body.push().at(0, 1.0 - i * 0.045, -0.02 - i * 0.16).rotX(-0.35).pyramid(0, 0, 0, 0.05, 0.22 - i * 0.03, 0.14, fin).pop();
  body.push().at(0, 0.6, -0.56).rotX(-Math.PI / 2).pyramid(0, 0, 0, 0.06, 0.3, 0.44, HIDE_DARK).pop();
  body.box(0, 0.42, -0.84, 0.05, 0.42, 0.14, fin);
  // Two stub fins to stand on.
  for (const s of [-1, 1]) body.box(s * 0.22, 0, 0.02, 0.16, 0.24, 0.2, HIDE_DARK).box(s * 0.24, 0, 0.14, 0.22, 0.06, 0.26, fin);
  // The top lip, a row of long teeth hanging from it, and the eyes: small, pale and set high.
  body.box(0, 0.7, 0.42, 0.72, 0.1, 0.22, HIDE_DARK);
  for (let i = 0; i < 6; i++) body.push().at(-0.3 + i * 0.12, 0.7, 0.5).rotX(Math.PI).cone(0, 0, 0, 0.04, 0.2 + (i % 2) * 0.08, pale, 4).pop();
  for (const s of [-1, 1]) body.sphere(s * 0.3, 0.9, 0.3, 0.075, pale, 6).box(s * 0.33, 0.88, 0.36, 0.035, 0.05, 0.035, HIDE_DARK);
  // Warts along the flank the camera sees, so the hide is not one flat tone.
  for (const [x, y, z] of [[0.4, 0.66, 0.0], [0.36, 0.5, -0.24], [0.3, 0.84, -0.2], [-0.4, 0.6, -0.1]] as const) body.sphere(x, y, z, 0.05, shiftHex(HIDE, 0.07), 5);
  // The inside of the mouth.
  body.box(0, 0.42, 0.34, 0.6, 0.26, 0.14, MAW);

  // The lower jaw, hinged at the back: a broad scoop with its own teeth pointing up.
  head.box(0, -0.06, 0.26, 0.74, 0.14, 0.52, HIDE_DARK, true, MAW);
  head.box(0, 0.06, 0.5, 0.74, 0.06, 0.06, HIDE_DARK);
  for (let i = 0; i < 7; i++) head.cone(-0.31 + i * 0.105, 0.08, 0.5, 0.036, 0.18 + ((i + 1) % 2) * 0.09, pale, 4);
  for (const s of [-1, 1]) head.cone(s * 0.34, 0.06, 0.3, 0.03, 0.14, pale, 4);

  // Side fins hang from the shoulder pivot.
  for (const [g, s] of [[armL, 1], [armR, -1]] as const) {
    g.box(s * 0.12, -0.22, -0.04, 0.05, 0.26, 0.3, HIDE_DARK);
    g.box(s * 0.14, -0.3, -0.06, 0.03, 0.12, 0.36, fin);
  }

  // The rod: five joints curving up, forward and down again, and the lamp on the end of it.
  const joints: [number, number, number][] = [[0, 0.0, 0], [0, 0.28, 0.06], [0, 0.5, 0.24], [0, 0.56, 0.5], [0, 0.44, 0.72]];
  for (let i = 0; i < joints.length - 1; i++) {
    const [, y0, z0] = joints[i]!,
      [, y1, z1] = joints[i + 1]!;
    lure.push().at(0, y0, z0).rotX(Math.atan2(z1 - z0, y1 - y0)).box(0, 0, 0, 0.045, Math.hypot(y1 - y0, z1 - z0) + 0.02, 0.045, HIDE_DARK).pop();
  }
  lure.box(0, 0.3, 0.72, 0.02, 0.14, 0.02, HIDE_DARK);
  lure.sphere(0, 0.22, 0.72, 0.13, LAMP, 8).sphere(0, 0.22, 0.72, 0.075, '#FFFBEA', 6);
  lure.cyl(0, 0.32, 0.72, 0.05, 0.03, 0.04, fin, 6);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.44 * K, z: 0.1 * K },
      armL: { geo: armL, x: 0.42 * K, y: 0.66 * K, z: 0.02 },
      armR: { geo: armR, x: -0.42 * K, y: 0.66 * K, z: 0.02 },
      lure: { geo: lure, x: 0, y: 0.98 * K, z: 0.2 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a wallow from fin to fin, the jaw chewing, the lamp nodding a beat behind the body.
      p.body!.rotation.z = s * 0.07;
      p.body!.position.y = Math.abs(s) * 0.03 * K;
      p.head!.position.y = (0.44 + Math.abs(s) * 0.03) * K;
      p.head!.rotation.x = 0.1 + (0.08 + 0.08 * c) + w * 0.55;
      p.head!.rotation.z = s * 0.07;
      p.armL!.rotation.z = 0.3 + s * 0.35 + w * 0.5;
      p.armR!.rotation.z = -0.3 + s * 0.35 - w * 0.5;
      p.lure!.position.y = (0.98 + Math.abs(s) * 0.03) * K;
      p.lure!.rotation.x = c * 0.12 - w * 0.75;
      p.lure!.rotation.z = Math.sin(idle * Math.PI * 2 - 0.9) * 0.1 * (1 - w);
    },
  };
};
