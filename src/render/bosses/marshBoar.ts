import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Marsh Boar: the size of a cart and the colour of the mud it came out of. A high, heavy shoulder that slopes
 * away to small hindquarters, a ridge of dark bristles standing along the whole of its back, short legs black to
 * the knee, a long wedge of a head carried low, and two pale tusks that curve up past the snout like ploughshares.
 * A broken reed or two is still stuck in the bristles. Idle: a rolling trot, the head swinging low from side to
 * side and the tail flicking. Wind-up: the rump comes up, the head goes down and the tusks go into the ground.
 */
export const marshBoar: BossBuilder = (pal, big) => {
  const k = big ? 1.12 : 0.8;
  const dusk = pal.colors.dusk ?? pal.enemy,
    marble = pal.colors.marble ?? pal.high,
    reed = pal.colors.reed ?? pal.ground,
    gold = pal.colors.honey ?? pal.accent;
  const hide = mixHex('#6E5A46', dusk, 0.3),
    hideDark = shiftHex(hide, -0.1),
    mud = mixHex('#4A3D33', dusk, 0.2),
    cake = mixHex('#9A8A72', hide, 0.3),
    bristle = mixHex('#2A2430', dusk, 0.25),
    snout = mixHex(hide, '#C99A8C', 0.45),
    tusk = shiftHex(marble, 0.03);
  const body = new Geo(),
    head = new Geo(),
    tail = new Geo();
  for (const g of [body, head, tail]) g.scale(k);

  // Four short legs, black with mud to the knee, on cloven hooves.
  for (const [x, z, h] of [[-0.34, 0.5, 0.56], [0.34, 0.5, 0.56], [-0.3, -0.56, 0.5], [0.3, -0.56, 0.5]] as const) {
    body.box(x, 0, z, 0.24, h, 0.28, hideDark);
    body.box(x, 0, z, 0.26, 0.26, 0.3, mud);
    for (const s of [-1, 1]) body.box(x + s * 0.06, 0, z + 0.13, 0.09, 0.08, 0.1, bristle);
  }
  // The barrel in three blocks: the shoulder highest, the back sloping away to the rump.
  body.box(0, 0.42, 0.42, 1.0, 1.0, 0.8, hide);
  body.box(0, 0.42, -0.14, 0.94, 0.84, 0.6, hide);
  body.box(0, 0.44, -0.6, 0.82, 0.68, 0.5, hide);
  body.box(0, 0.4, 0, 0.8, 0.06, 1.5, mud);
  // Mud dried on the flanks in pale plates, and wet mud along the belly.
  for (const s of [-1, 1]) {
    body.box(s * 0.505, 0.62, 0.42, 0.02, 0.3, 0.44, cake).box(s * 0.475, 0.56, -0.2, 0.02, 0.24, 0.3, cake);
    body.box(s * 0.505, 0.42, 0.3, 0.02, 0.14, 0.9, mud);
  }
  // The bristles: a ridge of dark spines along the spine, tallest over the shoulder.
  for (let i = 0; i < 9; i++) {
    const z = 0.74 - i * 0.19,
      top = z > 0.02 ? 1.42 : z > -0.44 ? 1.26 : 1.12,
      h = 0.3 - i * 0.02;
    body.pyramid(0, top - 0.02, z, 0.16, h, 0.2, bristle);
  }
  // Two reeds it has not noticed, stuck in the bristles.
  body.push().at(0.1, 1.3, 0.1).rotZ(-0.5).rotX(-0.3).box(0, 0, 0, 0.025, 0.6, 0.025, reed).box(0, 0.6, 0, 0.05, 0.14, 0.05, mixHex(reed, '#5A4632', 0.7)).pop();
  body.push().at(-0.08, 1.24, -0.2).rotZ(0.7).rotX(-0.5).box(0, 0, 0, 0.022, 0.46, 0.022, reed).pop();

  // The head: a deep wedge narrowing to a long snout, hung from the shoulder so that it swings and digs.
  head.box(0, -0.42, 0.14, 0.7, 0.66, 0.46, hide);
  head.box(0, -0.44, 0.5, 0.5, 0.48, 0.4, hide);
  head.box(0, -0.46, 0.82, 0.36, 0.34, 0.34, hideDark);
  head.box(0, -0.44, 1.0, 0.38, 0.3, 0.06, snout);
  for (const s of [-1, 1]) {
    head.box(s * 0.09, -0.32, 1.035, 0.06, 0.09, 0.012, bristle);
    // Small eyes, far back, with a spark of gold in them.
    head.box(s * 0.355, -0.04, 0.3, 0.012, 0.07, 0.09, bristle).box(s * 0.362, -0.02, 0.32, 0.012, 0.035, 0.04, gold);
    // Ears: ragged triangles, laid back.
    head.push().at(s * 0.3, 0.2, 0.02).rotZ(-s * 0.5).rotX(-0.4).pyramid(0, 0, 0, 0.2, 0.3, 0.1, hideDark).pop();
    // The tusks: out of the lower jaw, forward and up in a curve past the snout.
    const curve: [number, number, number][] = [[0.24, -0.42, 0.74], [0.33, -0.34, 0.86], [0.38, -0.18, 0.94], [0.36, 0.02, 0.96]];
    for (let i = 0; i + 1 < curve.length; i++) {
      const [x0, y0, z0] = curve[i]!,
        [x1, y1, z1] = curve[i + 1]!;
      const w = 0.11 - i * 0.025;
      head.box(s * ((x0 + x1) / 2), Math.min(y0, y1), (z0 + z1) / 2, w, Math.abs(y1 - y0) + w * 0.5, w, tusk);
    }
    head.cone(s * 0.36, 0.04, 0.96, 0.04, 0.16, tusk, 5);
  }
  // Bristles over the brow, running back into the ridge.
  head.pyramid(0, 0.22, 0.12, 0.18, 0.28, 0.24, bristle).pyramid(0, 0.02, 0.44, 0.14, 0.18, 0.2, bristle);

  // The tail: thin, with a tuft.
  tail.box(0, -0.34, 0, 0.05, 0.34, 0.05, hideDark).box(0, -0.46, 0, 0.1, 0.14, 0.1, bristle);

  const HY = 1.06 * k,
    HZ = 0.8 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      tail: { geo: tail, x: 0, y: 1.02 * k, z: -0.86 * k },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        w = windup * windup * (3 - 2 * windup),
        go = 1 - w;
      // Idle: a rolling trot; the head swings low, snuffling, and the tail flicks.
      // Wind-up: the rump lifts, the shoulders drop, and the tusks go into the ground.
      p.body!.position.y = Math.abs(s) * 0.04 * k * go - w * 0.1 * k;
      p.body!.rotation.z = s * 0.03 * go;
      p.body!.rotation.x = w * 0.16;
      p.head!.position.y = HY + Math.abs(c) * 0.03 * k * go - w * 0.34 * k;
      p.head!.position.z = HZ + w * 0.06 * k;
      p.head!.rotation.y = s * 0.22 * go;
      p.head!.rotation.x = 0.12 + c * 0.05 * go + w * 0.6;
      p.tail!.rotation.x = -0.5 + Math.sin(a * 2) * 0.35 * go + w * 0.9;
      p.tail!.rotation.z = c * 0.3 * go;
    },
  };
};
