import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const WOOD = '#8A6A4C';
const WOOD_DARK = '#5E4636';
/** Overall size: the load stands a head over a soldier. */
const K = 1.0;

/**
 * The Runaway Paprika Cart: a two-wheeled market cart loose on a hill. A plank bed between two tall spoked
 * wheels, a heap of red peppers on it under a striped awning that has come half off, strings of dried paprika
 * swinging from the awning's rail, and two shafts sticking out in front with nobody between them. Idle: the
 * wheels turn, the load rocks from side to side and the strings swing a beat behind. Wind-up (it has none of
 * its own, but the yard asks): it rears back on its axle, shafts in the air.
 */
export const paprikaCart: BossBuilder = (pal) => {
  const red = pal.colors.garnet ?? pal.accent,
    bright = shiftHex(red, 0.1, 1.15),
    yellow = pal.colors.ochre ?? pal.enemyTrim,
    iron = pal.colors.iron ?? '#39424A',
    cloth = pal.high,
    green = pal.colors.linden ?? '#7A9A68';
  const body = new Geo(),
    wheels = new Geo(),
    load = new Geo(),
    strings = new Geo();
  for (const g of [body, wheels, load, strings]) g.scale(K);

  // The bed: planks, low sides, and the two shafts.
  body.box(0, 0, 0, 0.74, 0.07, 1.06, WOOD, true, mixHex(WOOD, cloth, 0.2));
  for (const s of [-1, 1]) {
    body.box(s * 0.36, 0.07, 0, 0.04, 0.2, 1.06, WOOD_DARK);
    body.push().at(s * 0.3, 0.02, 0.5).rotX(-0.16).box(0, 0, 0.44, 0.05, 0.05, 0.9, WOOD_DARK).pop();
  }
  body.box(0, 0.07, -0.51, 0.74, 0.26, 0.04, WOOD_DARK).box(0, 0.07, 0.51, 0.74, 0.14, 0.04, WOOD_DARK);
  // The axle, and a prop leg behind that never touches the ground at this speed.
  body.box(0, -0.1, 0, 1.0, 0.06, 0.06, iron);
  body.push().at(0, 0, -0.44).rotX(0.5).box(0, -0.3, 0, 0.05, 0.3, 0.05, WOOD_DARK).pop();
  // The awning's four posts and its rail.
  for (const [x, z] of [[-0.34, -0.46], [0.34, -0.46], [-0.34, 0.46], [0.34, 0.46]] as const) body.box(x, 0.27, z, 0.03, 0.62, 0.03, WOOD_DARK);
  body.box(0, 0.87, 0.46, 0.72, 0.03, 0.03, WOOD_DARK);

  // The wheels: a rim of eight blocks, four spokes and a hub each, turning on the axle.
  for (const s of [-1, 1]) {
    const x = s * 0.47;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      wheels.push().at(x, Math.sin(a) * 0.33, Math.cos(a) * 0.33).rotX(-a).box(0, -0.03, 0, 0.06, 0.06, 0.28, WOOD_DARK, true).pop();
    }
    for (let i = 0; i < 4; i++) wheels.push().at(x, 0, 0).rotX((i / 4) * Math.PI).box(0, -0.31, 0, 0.035, 0.62, 0.04, WOOD, true).pop();
    wheels.box(x, -0.06, 0, 0.1, 0.12, 0.12, iron, true);
  }

  // The load: a heap of peppers, a sack fallen over, the awning hanging on by two corners.
  let n = 0;
  for (let layer = 0; layer < 3; layer++) {
    const span = 3 - layer;
    for (let i = 0; i < span; i++)
      for (let j = 0; j < span + 1; j++) {
        const x = (i - (span - 1) / 2) * 0.2 + ((n * 7) % 5) * 0.012,
          z = (j - span / 2) * 0.21 + ((n * 3) % 4) * 0.014;
        load.sphere(x, 0.1 + layer * 0.15, z, 0.115, n % 4 === 0 ? bright : n % 7 === 3 ? yellow : red, 6);
        if (n % 3 === 0) load.box(x, 0.2 + layer * 0.15, z, 0.025, 0.05, 0.025, green);
        n++;
      }
  }
  load.push().at(0.02, 0.62, -0.02).rotZ(0.16).rotX(-0.1);
  for (let i = 0; i < 6; i++) load.box(-0.3 + i * 0.12, 0, 0, 0.12, 0.025, 0.98, i % 2 ? cloth : yellow, true);
  load.pop();

  // Strings of dried paprika along the front rail.
  for (let i = 0; i < 5; i++) {
    const x = -0.28 + i * 0.14;
    strings.box(x, -0.04, 0, 0.012, 0.04, 0.012, WOOD_DARK);
    for (let k = 0; k < 4; k++) strings.box(x + (k % 2 ? 0.014 : -0.014), -0.1 - k * 0.062, 0, 0.05, 0.07, 0.045, k % 2 ? red : bright);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0.5 * K, z: 0 },
      wheels: { geo: wheels, x: 0, y: 0.4 * K, z: 0 },
      load: { geo: load, x: 0, y: 0.57 * K, z: -0.02 * K },
      strings: { geo: strings, x: 0, y: 1.37 * K, z: 0.46 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      const tilt = -0.05 + s * 0.02 - w * 0.3;
      p.wheels!.rotation.x = idle * Math.PI * 2;
      for (const k of ['body', 'load'] as const) {
        p[k]!.rotation.x = tilt;
        p[k]!.rotation.z = s * 0.035;
      }
      p.body!.position.y = (0.5 + Math.abs(c) * 0.02) * K;
      p.load!.position.y = (0.57 + Math.abs(c) * 0.035) * K;
      p.load!.position.x = s * 0.015 * K;
      p.strings!.position.y = (1.37 + Math.abs(c) * 0.02 - w * 0.1) * K;
      p.strings!.rotation.z = c * 0.2;
      p.strings!.rotation.x = 0.15 + s * 0.1 + w * 0.4;
    },
  };
};
