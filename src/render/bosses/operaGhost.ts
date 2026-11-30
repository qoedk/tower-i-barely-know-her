import { shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Overall size: a tall thin man, half as tall again as a Brute. */
const K = 1.9;
const BLACK = '#26242E';
const NIGHT = '#34313F';
const LINING = '#B5483F';
const MASK = '#F4EEDF';
const GILT = '#D9A441';
const SHIRT = '#EDE6D6';

/**
 * The Opera Ghost: evening dress and a long black cloak lined in red, a white mask with nothing behind the eyes,
 * and a wide black hat. One arm carries the cloak; the other holds the gilt cord of the house curtain.
 * Idle: he glides, the cloak swaying behind him, and the masked head turns slowly from one bank to the other.
 * The Curtain: the free hand goes up and holds, the cloak opens to show its lining, and he pulls the cord down.
 */
export const operaGhost: BossBuilder = () => {
  const body = new Geo(),
    cloak = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, cloak, head, armL, armR]) g.scale(K);

  // Legs and tails: he is narrow, and stands very straight.
  body.box(-0.07, 0, 0, 0.1, 0.42, 0.12, BLACK).box(0.07, 0, 0, 0.1, 0.42, 0.12, BLACK);
  body.box(0, 0.4, 0, 0.3, 0.46, 0.2, NIGHT);
  // The shirt front, the white tie and one gilt stud.
  body.box(0, 0.5, 0.101, 0.1, 0.32, 0.006, SHIRT).box(0, 0.8, 0.106, 0.11, 0.03, 0.01, SHIRT).box(0, 0.66, 0.106, 0.02, 0.02, 0.006, GILT);
  body.box(0, 0.84, 0, 0.36, 0.05, 0.24, BLACK);
  // The collar of the cloak, turned up, red inside.
  body.box(0, 0.86, -0.08, 0.34, 0.14, 0.05, BLACK).box(0, 0.87, -0.052, 0.3, 0.12, 0.006, LINING);

  // The cloak: three panels hinged at the shoulders, black outside, red where it opens.
  for (let i = 0; i < 5; i++) {
    const u = -0.24 + i * 0.12,
      drop = 0.74 - Math.abs(i - 2) * 0.05;
    cloak.box(u, -drop, -0.02 - (2 - Math.abs(i - 2)) * 0.02, 0.125, drop, 0.05, i % 2 ? BLACK : NIGHT, true);
    cloak.box(u, -drop + 0.02, 0.008 - (2 - Math.abs(i - 2)) * 0.02, 0.11, drop - 0.04, 0.006, i % 2 ? LINING : shiftHex(LINING, -0.06));
  }

  // The head: the mask is the face. Two dark eyes, no mouth; and the hat, flat-crowned and very wide.
  head.box(0, 0, 0, 0.17, 0.2, 0.17, MASK);
  head.box(-0.04, 0.11, 0.086, 0.045, 0.035, 0.004, BLACK).box(0.04, 0.11, 0.086, 0.045, 0.035, 0.004, BLACK);
  head.box(0, 0.03, 0.09, 0.03, 0.07, 0.012, shiftHex(MASK, -0.06));
  head.box(0, 0.04, -0.06, 0.19, 0.17, 0.08, BLACK);
  head.cyl(0, 0.2, 0, 0.24, 0.24, 0.025, BLACK, 12).cyl(0, 0.225, 0, 0.115, 0.105, 0.14, BLACK, 10).cyl(0, 0.225, 0, 0.12, 0.12, 0.03, LINING, 10);

  // The left arm lifts for the cue: a black sleeve, a white glove.
  armL.box(0, -0.36, 0, 0.09, 0.38, 0.1, NIGHT).box(0, -0.45, 0, 0.08, 0.1, 0.09, MASK);
  // The right hand holds the curtain cord: a gilt rope with a tassel.
  armR.box(0, -0.36, 0, 0.09, 0.38, 0.1, NIGHT).box(0, -0.45, 0, 0.08, 0.1, 0.09, MASK);
  armR.box(0, -0.74, 0.06, 0.022, 0.86, 0.022, GILT).cone(0, -0.86, 0.06, 0.05, 0.12, GILT, 6).sphere(0, -0.74, 0.06, 0.035, GILT, 5);

  const HEAD = 0.92 * K,
    SHOULDER = 0.86 * K;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      cloak: { geo: cloak, x: 0, y: SHOULDER, z: -0.13 * K },
      head: { geo: head, x: 0, y: HEAD, z: 0 },
      armL: { geo: armL, x: -0.21 * K, y: SHOULDER, z: 0 },
      armR: { geo: armR, x: 0.21 * K, y: SHOULDER, z: 0 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        w = windup * windup * (3 - 2 * windup);
      // Idle: the cloak sways, the head turns slowly from bank to bank.
      p.cloak!.rotation.x = 0.14 + s * 0.07 + w * 0.5;
      p.cloak!.rotation.z = c * 0.03;
      p.head!.rotation.y = s * 0.45 * (1 - w);
      p.head!.position.y = HEAD + c * 0.01 + w * 0.03;
      p.head!.rotation.x = -w * 0.2;
      // The Curtain: the left hand goes straight up and stays there; the right pulls the cord down.
      p.armL!.rotation.x = 0.06 + s * 0.06 - w * 0.5;
      p.armL!.rotation.z = -0.08 - w * 2.7;
      p.armR!.rotation.x = -0.25 - s * 0.05 + w * 0.3;
      p.armR!.position.y = SHOULDER - w * 0.16 * K;
    },
  };
};
