import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Hummel: the old water-carrier of the town's story. A lean man in a long dark coat buttoned to the neck and a
 * tall black hat, a wooden yoke across his shoulders and a banded wooden bucket hanging on a rope from each end, full
 * to the brim. A type, not a portrait: the face is the game's plain one. Idle: he plods, the yoke rocking and the
 * buckets swinging under it. Wind-up: he braces, hands on the yoke, and swings it round, one bucket rising to throw.
 */
export const hummel: BossBuilder = (pal) => {
  const coat = pal.colors.slate ?? '#3A4150',
    wood = mixHex(pal.colors.brick ?? '#A84A3B', '#6B4A2E', 0.6),
    band = shiftHex(coat, -0.04),
    water = pal.colors.alster ?? pal.water,
    skin = mixHex(pal.colors.sail ?? '#F3F1EA', '#D9A87A', 0.45),
    shirt = pal.colors.sail ?? '#F3F1EA',
    boot = '#22252E';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    yoke = new Geo();
  const k = 1.2;

  // Legs in dark trousers and boots, a long coat to the knee, buttoned up.
  for (const s of [-1, 1]) {
    body.box(s * 0.08 * k, 0, 0.02, 0.1 * k, 0.06 * k, 0.16 * k, boot);
    body.box(s * 0.08 * k, 0.06 * k, 0, 0.09 * k, 0.28 * k, 0.1 * k, band);
  }
  body.box(0, 0.26 * k, 0, 0.36 * k, 0.5 * k, 0.24 * k, coat);
  body.box(0, 0.76 * k, 0, 0.34 * k, 0.2 * k, 0.22 * k, coat);
  for (let i = 0; i < 4; i++) body.box(0, 0.42 * k + i * 0.12 * k, 0.122 * k, 0.03 * k, 0.03 * k, 0.01, shiftHex(wood, 0.15));
  body.box(0, 0.96 * k, 0, 0.14 * k, 0.04 * k, 0.12 * k, shirt);
  body.box(0, 0.98 * k, 0, 0.09 * k, 0.06 * k, 0.09 * k, skin);

  // His head: the plain face, side whiskers, and the tall hat.
  head.box(0, 0, 0, 0.19 * k, 0.2 * k, 0.19 * k, skin);
  for (const s of [-1, 1]) {
    head.box(s * 0.045 * k, 0.11 * k, 0.096 * k, 0.03 * k, 0.025 * k, 0.01, '#1F2230');
    head.box(s * 0.1 * k, 0.04 * k, 0.01, 0.025 * k, 0.1 * k, 0.12 * k, mixHex(shirt, coat, 0.35));
  }
  head.cyl(0, 0.18 * k, 0, 0.17 * k, 0.17 * k, 0.02 * k, coat, 12);
  head.cyl(0, 0.2 * k, 0, 0.1 * k, 0.11 * k, 0.26 * k, coat, 10, band);
  head.cyl(0, 0.22 * k, 0, 0.102 * k, 0.102 * k, 0.035 * k, shiftHex(coat, 0.1), 10);

  // Arms in the coat's sleeves, reaching up to hold the yoke.
  for (const g of [armL, armR]) {
    g.box(0, -0.32 * k, 0, 0.09 * k, 0.34 * k, 0.1 * k, coat);
    g.box(0, -0.06 * k, 0.02, 0.08 * k, 0.07 * k, 0.08 * k, skin);
  }

  // The yoke: a curved wooden bar over the shoulders, a rope from each end and a full bucket on each rope.
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 3;
    yoke.box(u * 0.38 * k, -Math.abs(u) * 0.04 * k, 0, 0.12 * k, 0.05 * k, 0.07 * k, wood);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.6 * k;
    yoke.box(x, -0.42 * k, 0, 0.012, 0.42 * k, 0.012, band);
    // The bucket: a tapered wooden pail with two dark bands, brimming with water.
    yoke.cyl(x, -0.72 * k, 0, 0.11 * k, 0.13 * k, 0.24 * k, wood, 9, water);
    for (const h of [0.05, 0.17]) yoke.cyl(x, -0.72 * k + h * k, 0, 0.115 * k + h * 0.08 * k, 0.118 * k + h * 0.08 * k, 0.025 * k, band, 9);
    yoke.box(x, -0.5 * k, 0, 0.26 * k, 0.012, 0.012, band);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.03 * k, z: 0 },
      armL: { geo: armL, x: -0.22 * k, y: 0.98 * k, z: 0 },
      armR: { geo: armR, x: 0.22 * k, y: 0.98 * k, z: 0 },
      yoke: { geo: yoke, x: 0, y: 1.0 * k, z: -0.04 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.abs(Math.cos(idle * Math.PI * 2)),
        o = windup * windup * (3 - 2 * windup),
        walk = 1 - o;
      // Idle: a plod, the yoke rocking with each step and the buckets swaying under it.
      p.body!.position.y = c * 0.02 * walk;
      p.head!.position.y = 1.03 * k + c * 0.02 * walk;
      p.yoke!.position.y = 1.0 * k + c * 0.02 * walk;
      p.yoke!.rotation.z = s * 0.07 * walk;
      p.yoke!.rotation.x = s * 0.05 * walk;
      // Arms up to the yoke.
      p.armL!.rotation.z = 2.5 - s * 0.08 * walk;
      p.armR!.rotation.z = -2.5 - s * 0.08 * walk;
      // Wind-up: he braces and swings the yoke round, one bucket rising to throw.
      p.yoke!.rotation.y = o * 1.1;
      p.yoke!.rotation.z += o * 0.5;
      p.body!.rotation.y = o * 0.35;
      p.head!.rotation.y = o * 0.3;
    },
  };
};
