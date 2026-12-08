import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * Störtebeker: the pirate of the old songs, larger than life. Broad and tall in sea boots, a brick-red coat to the knee
 * over a grey iron breastplate, a wide belt with a cutlass at his hip, a great red beard, a broad-brimmed dark hat, and
 * in his right hand the famous tankard, a pewter one with a lid that holds four litres. Idle: he rolls from foot to foot
 * like a man used to a deck, the tankard swinging. Wind-up: up comes the tankard, his head goes back, and it is empty.
 */
export const stoertebeker: BossBuilder = (pal) => {
  const red = pal.colors.brick ?? pal.accent,
    coat = shiftHex(red, -0.06),
    iron = mixHex(pal.colors.slate ?? '#3A4150', '#9AA3AE', 0.45),
    dark = pal.colors.slate ?? '#3A4150',
    beard = mixHex('#C0552E', red, 0.3),
    skin = mixHex(pal.colors.sail ?? '#F3F1EA', '#D9A07A', 0.5),
    leather = '#5A3D2B',
    pewter = mixHex('#B8BDC4', pal.colors.harbour ?? '#5F7C72', 0.2),
    gilt = '#D9B24A';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    tankard = new Geo();
  const k = 1.65;

  // Sea boots to the knee, dark breeches.
  for (const s of [-1, 1]) {
    body.box(s * 0.12 * k, 0, 0.03, 0.15 * k, 0.28 * k, 0.2 * k, leather, false, shiftHex(leather, 0.05));
    body.box(s * 0.12 * k, 0.26 * k, 0, 0.17 * k, 0.04 * k, 0.21 * k, shiftHex(leather, 0.08));
    body.box(s * 0.11 * k, 0.3 * k, 0, 0.13 * k, 0.14 * k, 0.15 * k, dark);
  }
  // The coat, open over the breastplate, flaring below the belt.
  body.box(0, 0.36 * k, 0, 0.5 * k, 0.24 * k, 0.32 * k, coat);
  body.box(0, 0.58 * k, 0, 0.48 * k, 0.4 * k, 0.3 * k, coat);
  body.box(0, 0.58 * k, 0.03, 0.3 * k, 0.4 * k, 0.28 * k, iron, false, shiftHex(iron, 0.1));
  body.box(0, 0.56 * k, 0, 0.52 * k, 0.07 * k, 0.33 * k, leather);
  body.box(0, 0.56 * k, 0.168 * k, 0.08 * k, 0.07 * k, 0.01, gilt);
  // The cutlass at his left hip: a gilt guard and a curved blade in its scabbard.
  body.push().at(-0.28 * k, 0.5 * k, 0.04).rotZ(0.35);
  body.box(0, -0.28 * k, 0, 0.035 * k, 0.36 * k, 0.06 * k, leather).box(0, 0.08 * k, 0, 0.1 * k, 0.025 * k, 0.07 * k, gilt).box(0, 0.1 * k, 0, 0.03 * k, 0.08 * k, 0.03 * k, dark);
  body.pop();
  body.box(0, 0.98 * k, 0, 0.5 * k, 0.06 * k, 0.32 * k, coat);
  body.box(0, 1.04 * k, 0, 0.12 * k, 0.05 * k, 0.12 * k, skin);

  // His head: the plain face, a great red beard down onto his chest, and a broad dark hat with a turned-up brim.
  head.box(0, 0, 0, 0.24 * k, 0.24 * k, 0.24 * k, skin);
  head.box(0, -0.12 * k, 0.04 * k, 0.26 * k, 0.22 * k, 0.18 * k, beard);
  head.box(0, -0.2 * k, 0.07 * k, 0.16 * k, 0.12 * k, 0.12 * k, beard);
  head.box(0, 0.04 * k, 0.12 * k, 0.16 * k, 0.03 * k, 0.02, beard);
  for (const s of [-1, 1]) head.box(s * 0.055 * k, 0.1 * k, 0.122 * k, 0.035 * k, 0.03 * k, 0.01, '#1F2230');
  head.cyl(0, 0.2 * k, 0, 0.24 * k, 0.24 * k, 0.025 * k, dark, 12);
  head.box(0, 0.22 * k, -0.2 * k, 0.4 * k, 0.08 * k, 0.04 * k, dark);
  head.cyl(0, 0.22 * k, 0, 0.13 * k, 0.12 * k, 0.16 * k, dark, 10);
  head.box(0, 0.24 * k, 0, 0.27 * k, 0.035 * k, 0.27 * k, red);

  // Arms in the coat's sleeves, with wide turned-back cuffs.
  for (const g of [armL, armR]) {
    g.box(0, -0.4 * k, 0, 0.13 * k, 0.42 * k, 0.14 * k, coat);
    g.box(0, -0.42 * k, 0, 0.15 * k, 0.08 * k, 0.16 * k, shiftHex(coat, 0.08));
    g.box(0, -0.52 * k, 0, 0.1 * k, 0.1 * k, 0.1 * k, skin);
  }

  // The tankard: a tall pewter mug with a lid and a handle, gilt bands round it, held at the bottom of his right arm.
  tankard.cyl(0, 0, 0, 0.11 * k, 0.1 * k, 0.32 * k, pewter, 10);
  for (const h of [0.04, 0.26]) tankard.cyl(0, h * k, 0, 0.113 * k, 0.11 * k, 0.025 * k, gilt, 10);
  tankard.cyl(0, 0.32 * k, 0, 0.115 * k, 0.09 * k, 0.04 * k, pewter, 10).sphere(0, 0.37 * k, 0, 0.025 * k, gilt, 5);
  tankard.box(-0.13 * k, 0.16 * k, 0, 0.03 * k, 0.2 * k, 0.03 * k, pewter).box(-0.1 * k, 0.26 * k, 0, 0.06 * k, 0.03 * k, 0.03 * k, pewter);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.18 * k, z: 0.02 },
      armL: { geo: armL, x: -0.31 * k, y: 1.0 * k, z: 0 },
      armR: { geo: armR, x: 0.31 * k, y: 1.0 * k, z: 0 },
      tankard: { geo: tankard, x: 0.33 * k, y: 0.3 * k, z: 0.08 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup),
        roll = 1 - o;
      // Idle: a sailor's roll from foot to foot, the tankard swinging at his side.
      p.body!.rotation.z = s * 0.04 * roll;
      p.head!.position.x = s * 0.05 * roll;
      p.armL!.rotation.x = -s * 0.15 * roll;
      p.armR!.rotation.x = s * 0.15 * roll;
      // Wind-up: the right arm comes up, the tankard to his mouth, and his head goes back.
      p.armR!.rotation.x = s * 0.15 * roll - o * 2.2;
      p.tankard!.position.y = 0.3 * k + o * 1.05 * k;
      p.tankard!.position.z = 0.08 + o * 0.38 * k;
      p.tankard!.position.x = 0.33 * k - o * 0.18 * k;
      p.tankard!.rotation.x = -o * 1.9;
      p.tankard!.rotation.z = s * 0.15 * roll;
      p.head!.rotation.x = -o * 0.45;
    },
  };
};
