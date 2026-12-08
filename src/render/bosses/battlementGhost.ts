import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Ghost on the Battlements: an old king in full armour, pale as mist. A tall helmet with its visor raised, a grey
 * beard, a breastplate and broad shoulder plates, a cloak that thins into wisps where its legs should be, and a
 * staff of office. No feet: it hangs a hand's breadth above the ground. Idle: it drifts up and down and the wisps
 * stream. Wind-up: it lifts one gauntlet and points, and leans in.
 */
export const battlementGhost: BossBuilder = (pal) => {
  const mist = mixHex(pal.colors.sail ?? '#F5F2EA', pal.colors.sound ?? pal.water, 0.22),
    plate = mixHex(pal.colors.sail ?? '#F5F2EA', pal.colors.sound ?? pal.water, 0.42),
    shade = shiftHex(plate, -0.1),
    beard = mixHex(mist, '#9AA0A8', 0.45),
    hollow = '#29303A';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    wisps = new Geo();
  const k = 1.15;

  // The cloak and the wisps: slices that narrow towards the ground and break into three tails.
  for (let i = 0; i < 5; i++) {
    const v = i / 5,
      w = (0.2 + v * 0.2) * k;
    body.box(0, (0.12 + v * 0.42) * k, -0.02, w * 1.4, 0.09 * k, w, i % 2 ? mist : shiftHex(mist, -0.03));
  }
  for (const [dx, dz, h] of [[-0.12, 0.02, 0.3], [0.1, -0.04, 0.36], [0, 0.08, 0.24]] as const) {
    wisps.push().at(dx * k, 0.12 * k, dz * k).rotZ(dx * 1.2);
    wisps.rotX(Math.PI).cone(0, 0, 0, 0.06 * k, h * k, mist, 6);
    wisps.pop();
  }

  // The armour: breastplate, a skirt of plates, broad pauldrons, and a dark cloak hanging behind.
  body.box(0, 0.54 * k, 0, 0.46 * k, 0.42 * k, 0.3 * k, plate, false, shiftHex(plate, 0.05));
  body.box(0, 0.5 * k, 0, 0.5 * k, 0.08 * k, 0.33 * k, shade);
  body.box(0, 0.62 * k, 0.155 * k, 0.04 * k, 0.3 * k, 0.01, shade);
  for (const s of [-1, 1]) body.push().at(s * 0.27 * k, 0.88 * k, 0).rotZ(s * -0.3).box(0, 0, 0, 0.2 * k, 0.08 * k, 0.32 * k, plate).pop();
  body.box(0, 0.25 * k, -0.17 * k, 0.48 * k, 0.7 * k, 0.04 * k, mixHex(mist, hollow, 0.25));
  body.box(0, 0.96 * k, 0, 0.14 * k, 0.06 * k, 0.12 * k, shade);

  // The head: a tall helmet with a crest and the visor up, a pale face in the shadow under it, a long grey beard.
  head.box(0, 0, 0, 0.26 * k, 0.28 * k, 0.26 * k, plate, false, shiftHex(plate, 0.06));
  head.dome(0, 0.28 * k, 0, 0.14 * k, plate, 8, 3, 1.1);
  head.box(0, 0.32 * k, 0, 0.03 * k, 0.16 * k, 0.24 * k, shade);
  head.box(0, 0.1 * k, 0.13 * k, 0.18 * k, 0.12 * k, 0.012, hollow);
  for (const s of [-1, 1]) head.box(s * 0.045 * k, 0.14 * k, 0.137 * k, 0.03 * k, 0.025 * k, 0.008, mist);
  head.push().at(0, 0.26 * k, 0.14 * k).rotX(-0.7).box(0, 0, 0, 0.22 * k, 0.03 * k, 0.1 * k, shade).pop();
  head.push().at(0, 0.04 * k, 0.14 * k).rotX(Math.PI + 0.15).cone(0, 0, 0, 0.09 * k, 0.24 * k, beard, 6).pop();

  // The arms: armoured sleeves and gauntlets. The right holds a short staff; the left is the one that points.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(0, -0.42 * k, 0, 0.1 * k, 0.42 * k, 0.11 * k, plate);
    g.box(0, -0.48 * k, 0, 0.13 * k, 0.1 * k, 0.13 * k, shade);
    if (s > 0) g.cyl(0, -0.78 * k, 0.06 * k, 0.018 * k, 0.018 * k, 0.86 * k, shade, 5).sphere(0, 0.1 * k, 0.06 * k, 0.04 * k, mist, 6);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0.08, z: 0 },
      wisps: { geo: wisps, x: 0, y: 0.08, z: 0 },
      head: { geo: head, x: 0, y: 1.0 * k + 0.08, z: 0.01 },
      armL: { geo: armL, x: -0.32 * k, y: 0.92 * k + 0.08, z: 0 },
      armR: { geo: armR, x: 0.32 * k, y: 0.92 * k + 0.08, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: a slow drift up and down, the wisps streaming behind.
      const lift = 0.08 + s * 0.05;
      p.body!.position.y = lift;
      p.head!.position.y = 1.0 * k + lift;
      p.armL!.position.y = 0.92 * k + lift;
      p.armR!.position.y = 0.92 * k + lift;
      p.wisps!.position.y = lift;
      p.wisps!.rotation.x = -0.15 + c * 0.12;
      p.wisps!.rotation.z = s * 0.1;
      p.armL!.rotation.x = s * 0.06;
      // Wind-up: the left arm comes up and points, the head turns to follow it, and the figure leans in.
      p.armL!.rotation.x = s * 0.06 * (1 - o) - o * 1.5;
      p.armL!.rotation.z = -o * 0.15;
      p.head!.rotation.x = o * 0.12;
      p.body!.rotation.x = o * 0.1;
    },
  };
};
