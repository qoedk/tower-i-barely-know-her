import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const LAMP = '#FFF1C4';

/**
 * The Runaway Tram: an old orange tramcar with nobody at the handle. Orange below the windows and cream above
 * them, a clerestory roof, one round lamp in the middle of its face, a bow collector folded over the top and a
 * brass bell. It has no rails here and does not seem to miss them. Idle: it rocks from side to side as it rolls,
 * the bow nodding. Wind-up: it stops, the bell swings, and its two doors slide open.
 */
export const runawayTram: BossBuilder = (pal) => {
  const orange = pal.colors.tram ?? pal.accent,
    cream = mixHex(pal.colors.marble ?? pal.high, orange, 0.14),
    iron = pal.colors.iron ?? '#2E3138',
    glass = mixHex(iron, pal.colors.canal ?? pal.water, 0.3),
    brass = shiftHex(mixHex(orange, '#E8C24A', 0.6), 0.06);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  const len = 1.3,
    w = 0.62;

  // The truck and its four wheels, a cow-catcher at the front.
  body.box(0, 0.06, 0, w - 0.16, 0.1, len * 0.8, iron);
  for (const sx of [-1, 1]) for (const sz of [-0.34, 0.34]) body.push().at(sx * (w / 2 - 0.1), 0.1, sz).rotZ(Math.PI / 2).cyl(0, -0.04, 0, 0.1, 0.1, 0.08, iron, 8, iron).pop();
  body.box(0, 0.08, len / 2 + 0.03, w * 0.7, 0.07, 0.06, iron);
  // The car: orange to the sill, cream to the roof, the roof with its raised middle.
  body.box(0, 0.16, 0, w, 0.36, len, orange).box(0, 0.52, 0, w - 0.02, 0.3, len - 0.03, cream);
  body.box(0, 0.5, 0, w + 0.02, 0.03, len + 0.02, shiftHex(orange, -0.06));
  body.box(0, 0.82, 0, w + 0.03, 0.05, len + 0.04, shiftHex(orange, -0.05)).box(0, 0.87, 0, w * 0.55, 0.07, len * 0.8, cream);
  // Windows down both sides (the doors are their own parts), and at both ends.
  for (const s of [-1, 1]) {
    for (const u of [-0.42, -0.14, 0.42]) body.box(s * (w / 2 - 0.004), 0.57, u, 0.012, 0.19, 0.2, glass);
    body.box(0, 0.57, s * (len / 2 - 0.008), w * 0.72, 0.19, 0.012, glass);
  }
  // Its face: one lamp, a number board with nothing on it, two buffers.
  body.push().at(0, 0.36, len / 2 + 0.002).rotX(Math.PI / 2).cyl(0, 0, 0, 0.08, 0.08, 0.02, LAMP, 10, LAMP).pop();
  body.box(0, 0.76, len / 2 + 0.006, 0.26, 0.05, 0.012, iron);
  for (const s of [-1, 1]) body.box(s * 0.2, 0.2, len / 2 + 0.02, 0.07, 0.07, 0.04, iron);

  // The roof gear: the bow collector, and the bell on its bracket at the front.
  head.box(0, 0, -0.1, 0.05, 0.05, 0.3, iron);
  head.push().at(0, 0.04, -0.1).rotX(0.5).box(0, 0, 0, 0.03, 0.34, 0.03, iron).pop();
  head.box(0, 0.32, -0.27, 0.42, 0.03, 0.03, iron);
  head.box(0, 0, 0.44, 0.03, 0.14, 0.03, iron).cyl(0, 0.04, 0.5, 0.075, 0.03, 0.09, brass, 8).sphere(0, 0.03, 0.5, 0.025, iron, 5);

  // The doors, one each side towards the front: they slide back along the car.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(s * 0.006, -0.3, 0, 0.02, 0.6, 0.24, shiftHex(orange, -0.04));
    g.box(s * 0.014, -0.08, 0, 0.012, 0.2, 0.16, glass);
    g.box(s * 0.02, -0.34, 0, 0.012, 0.03, 0.26, iron);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.94, z: 0 },
      armL: { geo: armL, x: -w / 2 - 0.004, y: 0.8, z: 0.16 },
      armR: { geo: armR, x: w / 2 + 0.004, y: 0.8, z: 0.16 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 4),
        o = windup * windup * (3 - 2 * windup);
      // Idle: the car rocks on its springs. Wind-up: it stands quite still, the bell swings and the doors open.
      p.body!.rotation.z = s * 0.035 * (1 - o);
      p.body!.position.y = Math.abs(c) * 0.012 * (1 - o);
      p.head!.rotation.z = s * 0.035 * (1 - o) + Math.sin(idle * Math.PI * 8) * 0.18 * o;
      p.head!.rotation.x = c * 0.03 * (1 - o);
      p.armL!.position.z = 0.16 - o * 0.26;
      p.armR!.position.z = 0.16 - o * 0.26;
      p.armL!.position.x = -w / 2 - 0.004 - o * 0.02;
      p.armR!.position.x = w / 2 + 0.004 + o * 0.02;
    },
  };
};
