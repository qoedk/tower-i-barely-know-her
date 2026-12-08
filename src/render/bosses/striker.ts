import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Striker: a very tall, long-legged young footballer in a plain red shirt with a white collar, dark shorts and
 * white socks, his fair hair pulled up into a knot on top of his head, and a white ball at his feet. A type, not a
 * portrait: the face is the game's plain blank one. Idle: he jogs on the spot, arms pumping, the ball rolling under
 * one boot. Wind-up: he settles, knees bent, and lifts his hands out to his sides, palms up, eyes shut, perfectly
 * calm, the way he sits down when the ball has gone in.
 */
export const striker: BossBuilder = (pal) => {
  const red = pal.colors.red ?? pal.accent,
    white = pal.colors.snow ?? pal.high,
    dark = '#2B3044',
    skin = mixHex(white, pal.colors.ochre ?? '#D7A645', 0.28),
    hair = shiftHex(mixHex(pal.colors.ochre ?? '#D7A645', white, 0.45), 0.04),
    boot = '#1F2230';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    ball = new Geo();
  const k = 1.18;

  // Long legs: boots, white socks to the knee, bare knees, dark shorts.
  for (const s of [-1, 1]) {
    body.box(s * 0.11 * k, 0, 0.03, 0.12 * k, 0.07 * k, 0.2 * k, boot);
    body.box(s * 0.11 * k, 0.07 * k, 0, 0.1 * k, 0.3 * k, 0.11 * k, white);
    body.box(s * 0.11 * k, 0.37 * k, 0, 0.09 * k, 0.12 * k, 0.1 * k, skin);
  }
  body.box(0, 0.49 * k, 0, 0.36 * k, 0.18 * k, 0.2 * k, dark);
  // The shirt: plain red, a white collar and a white band at the hem of each sleeve (the sleeves are on the arms).
  body.box(0, 0.67 * k, 0, 0.4 * k, 0.4 * k, 0.22 * k, red);
  body.box(0, 1.05 * k, 0, 0.2 * k, 0.03 * k, 0.16 * k, white);
  body.box(0, 1.07 * k, 0, 0.1 * k, 0.06 * k, 0.1 * k, skin);

  // His head: the game's plain face, a long jaw, and the hair pulled back into a knot on top.
  head.box(0, 0, 0, 0.21 * k, 0.24 * k, 0.21 * k, skin);
  head.box(0, 0.2 * k, -0.01, 0.23 * k, 0.07 * k, 0.23 * k, hair);
  head.box(0, 0.1 * k, -0.105 * k, 0.22 * k, 0.16 * k, 0.03 * k, hair);
  for (const s of [-1, 1]) head.box(s * 0.11 * k, 0.12 * k, -0.02, 0.025 * k, 0.12 * k, 0.16 * k, hair);
  head.sphere(0, 0.31 * k, -0.04 * k, 0.065 * k, hair, 6);
  head.box(0, 0.25 * k, -0.04 * k, 0.07 * k, 0.03 * k, 0.07 * k, dark);
  for (const s of [-1, 1]) head.box(s * 0.05 * k, 0.12 * k, 0.106 * k, 0.03 * k, 0.025 * k, 0.01, dark);

  // Arms: a red sleeve with a white band, then a bare forearm. They hang from the shoulder.
  for (const g of [armL, armR]) {
    g.box(0, -0.18 * k, 0, 0.1 * k, 0.18 * k, 0.11 * k, red).box(0, -0.2 * k, 0, 0.105 * k, 0.025 * k, 0.115 * k, white);
    g.box(0, -0.4 * k, 0, 0.08 * k, 0.22 * k, 0.08 * k, skin);
  }

  // The ball, white with dark patches.
  ball.sphere(0, 0, 0, 0.09 * k, white, 8);
  for (const [x, y, z] of [[0.06, 0.04, 0.05], [-0.07, 0.02, 0.04], [0, 0.08, -0.03], [0.02, -0.03, 0.08]] as const)
    ball.box(x * k, y * k, z * k, 0.035 * k, 0.035 * k, 0.035 * k, dark);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.1 * k, z: 0 },
      armL: { geo: armL, x: -0.25 * k, y: 1.0 * k, z: 0 },
      armR: { geo: armR, x: 0.25 * k, y: 1.0 * k, z: 0 },
      ball: { geo: ball, x: 0.12 * k, y: 0.09 * k, z: 0.28 * k },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.abs(Math.cos(idle * Math.PI * 2)),
        o = windup * windup * (3 - 2 * windup),
        run = 1 - o;
      // Idle: a light jog on the spot.
      p.body!.position.y = c * 0.03 * run - o * 0.12;
      p.head!.position.y = 1.1 * k + c * 0.03 * run - o * 0.12;
      p.head!.rotation.x = o * 0.15;
      p.armL!.position.y = p.armR!.position.y = 1.0 * k + c * 0.03 * run - o * 0.12;
      p.armL!.rotation.x = s * 0.7 * run;
      p.armR!.rotation.x = -s * 0.7 * run;
      // Wind-up: the hands go out to the sides, palms up, and he is calm.
      p.armL!.rotation.z = -o * 1.25;
      p.armR!.rotation.z = o * 1.25;
      // The ball rolls to and fro under his boot, and is still while he is.
      p.ball!.position.z = 0.28 * k + s * 0.05 * run;
      p.ball!.rotation.x = idle * Math.PI * 4 * run;
    },
  };
};
