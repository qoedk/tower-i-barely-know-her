import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * Hans Trapp: the bogeyman of the Alsace villages, tall, thin and stuffed with straw. Long legs in patched sacking,
 * a coat of sacking tied at the waist with twine, straw sticking out at every cuff and at the neck, a face of
 * stitched burlap with two button eyes, and a wide black hat with a battered crown. A stick in his right hand and a
 * bulging sack over his left shoulder. Idle: he sways from foot to foot, his head lolling and the stick tapping.
 * Wind-up: he straightens and swings both arms out level, stiff as a scarecrow in a field, his head lifting.
 */
export const hansTrapp: BossBuilder = (pal) => {
  const straw = '#D9B85C',
    strawDark = shiftHex(straw, -0.12),
    sacking = mixHex('#8C7656', pal.colors.timber ?? '#6B4532', 0.2),
    coat = mixHex(pal.colors.timber ?? '#6B4532', '#3E3A34', 0.4),
    patch = pal.colors.sandstone ?? pal.accent,
    burlap = mixHex('#C9AE80', pal.colors.cream ?? pal.high, 0.25),
    hat = '#26242A',
    button = '#1C1B20',
    stick = shiftHex(pal.colors.timber ?? '#6B4532', -0.1);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    sack = new Geo();
  const k = 1.55;

  // Long thin legs in sacking, patched at one knee, straw at the ankles.
  for (const s of [-1, 1]) {
    body.box(s * 0.09 * k, 0, 0.02, 0.1 * k, 0.05 * k, 0.16 * k, strawDark);
    body.box(s * 0.09 * k, 0.05 * k, 0, 0.09 * k, 0.48 * k, 0.09 * k, sacking);
  }
  body.box(-0.09 * k, 0.24 * k, 0.045 * k, 0.07 * k, 0.07 * k, 0.012, patch);
  // The coat: long, narrow, tied at the waist with twine, the skirts flaring a little.
  body.box(0, 0.42 * k, 0, 0.32 * k, 0.2 * k, 0.17 * k, coat);
  body.box(0, 0.61 * k, 0, 0.34 * k, 0.03 * k, 0.19 * k, straw);
  body.box(0, 0.64 * k, 0, 0.3 * k, 0.36 * k, 0.16 * k, coat);
  body.box(0.08 * k, 0.8 * k, 0.082 * k, 0.07 * k, 0.09 * k, 0.012, patch);
  // The shoulders, and straw bursting out at the neck.
  body.box(0, 1.0 * k, 0, 0.38 * k, 0.05 * k, 0.17 * k, coat);
  for (const x of [-0.06, 0, 0.06]) body.cone(x * k, 1.0 * k, 0.02, 0.035 * k, 0.1 * k, straw, 5);

  // The head: a stitched burlap sack, button eyes, a crooked seam for a mouth, and the wide black hat.
  head.box(0, 0, 0, 0.2 * k, 0.24 * k, 0.19 * k, burlap);
  for (const s of [-1, 1]) head.box(s * 0.05 * k, 0.14 * k, 0.1 * k, 0.04 * k, 0.04 * k, 0.012, button);
  head.box(-0.01 * k, 0.06 * k, 0.1 * k, 0.1 * k, 0.015 * k, 0.012, shiftHex(burlap, -0.3));
  for (const x of [-0.04, 0, 0.04]) head.box(x * k - 0.01 * k, 0.06 * k, 0.101 * k, 0.008 * k, 0.04 * k, 0.012, shiftHex(burlap, -0.3));
  for (const s of [-1, 1]) head.cone(s * 0.1 * k, 0.04 * k, 0, 0.03 * k, 0.08 * k, straw, 5);
  head.cyl(0, 0.22 * k, 0, 0.24 * k, 0.24 * k, 0.025 * k, hat, 12);
  head.push().at(0, 0.245 * k, 0).rotZ(0.12);
  head.cyl(0, 0, 0, 0.11 * k, 0.085 * k, 0.17 * k, hat, 8);
  head.pop();

  // The arms: sleeves of the coat with straw at the cuffs. The right holds the stick.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(0, -0.4 * k, 0, 0.08 * k, 0.4 * k, 0.08 * k, coat);
    g.cone(0, -0.48 * k, 0, 0.045 * k, 0.08 * k, straw, 5);
    g.push().at(0, -0.4 * k, 0).rotX(Math.PI);
    for (const x of [-0.02, 0.02]) g.cone(x * k, 0, 0, 0.025 * k, 0.1 * k, strawDark, 4);
    g.pop();
    if (s > 0) g.box(0, -0.75 * k, 0.04 * k, 0.035 * k, 0.75 * k, 0.035 * k, stick);
  }

  // The sack over his left shoulder: lumpy, tied at the neck, hanging down his back.
  sack.sphere(0, 0, 0, 0.2 * k, sacking, 8);
  sack.sphere(0.06 * k, -0.1 * k, 0.04 * k, 0.15 * k, shiftHex(sacking, 0.05), 7);
  sack.box(0, 0.17 * k, 0, 0.07 * k, 0.06 * k, 0.07 * k, strawDark);
  sack.cone(0, 0.22 * k, 0, 0.04 * k, 0.08 * k, straw, 5);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.07 * k, z: 0 },
      armL: { geo: armL, x: -0.21 * k, y: 1.0 * k, z: 0 },
      armR: { geo: armR, x: 0.21 * k, y: 1.0 * k, z: 0 },
      sack: { geo: sack, x: -0.16 * k, y: 0.82 * k, z: -0.16 * k },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: a slow sway from foot to foot, the head lolling, the stick tapping.
      p.body!.rotation.z = s * 0.04;
      p.head!.rotation.z = s * 0.12 * (1 - o);
      p.head!.position.x = s * 0.05;
      p.armL!.rotation.x = s * 0.1 * (1 - o);
      p.armR!.rotation.x = -Math.abs(s) * 0.18 * (1 - o);
      p.sack!.rotation.z = s * 0.08;
      // Wind-up: both arms swing out level, stiff as a scarecrow, and the head lifts.
      p.armL!.rotation.z = -o * (Math.PI / 2 - 0.05);
      p.armR!.rotation.z = o * (Math.PI / 2 - 0.05);
      p.head!.rotation.x = -o * 0.15;
      p.head!.position.y = 1.07 * k + o * 0.04;
    },
  };
};
