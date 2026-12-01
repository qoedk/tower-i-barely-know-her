import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Serpent of the Old Arms: the great blue serpent off a coat of arms, and still drawn like one. Three coils
 * stacked on the ground, each smaller than the one below, a pale belly, a neck that rises out of them in a curve,
 * a flat head with gilt eyes, and on it a little gilt crown with five points. Its mouth is empty. Idle: the neck
 * sways from side to side and the tail's tip beats time. Wind-up: the head draws back and the forked tongue comes
 * right out.
 */
export const oldSerpent: BossBuilder = (pal) => {
  const scale = pal.colors.canal ?? pal.accent,
    dark = shiftHex(scale, -0.1),
    light = shiftHex(scale, 0.07),
    belly = mixHex(pal.colors.marble ?? pal.high, scale, 0.18),
    gilt = shiftHex(mixHex(pal.colors.tram ?? pal.enemyTrim, '#E8C24A', 0.6), 0.06),
    red = pal.colors.brick ?? '#B5553C',
    iron = pal.colors.iron ?? '#2E3138';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // The coils: three rings, each a little off the middle of the one below, with a pale band where the belly shows.
  const coils: [number, number, number, number][] = [
    [0, 0, 0.62, 0.34],
    [0.05, 0.34, 0.5, 0.32],
    [-0.03, 0.66, 0.38, 0.3],
  ];
  coils.forEach(([cx, y, r, h], i) => {
    body.cyl(cx, y, 0, r, r * 0.94, h, i % 2 ? light : scale, 12, dark);
    body.cyl(cx, y + 0.02, 0, r + 0.012, r + 0.012, h * 0.3, belly, 12);
    // Scales: a ring of darker lozenges round each coil.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + i * 0.3;
      body.push().at(cx, y + h * 0.62, 0).rotY(a).box(0, 0, r * 0.97, 0.1, 0.07, 0.02, dark).pop();
    }
  });

  // The neck and head, in one piece so that they sway together: the pivot is where the neck leaves the top coil.
  const neck: [number, number, number][] = [
    [0, 0, 0.26],
    [0.2, 0.05, 0.24],
    [0.42, 0.14, 0.22],
    [0.64, 0.2, 0.2],
    [0.84, 0.2, 0.19],
  ];
  neck.forEach(([y, z, w], i) => {
    head.box(0, y, z, w, 0.24, w * 0.9, i % 2 ? light : scale);
    head.box(0, y + 0.02, z + w * 0.45, w * 0.6, 0.2, 0.02, belly);
  });
  // The head: flat and wedge-shaped, the jaw a little open.
  head.box(0, 1.04, 0.3, 0.3, 0.14, 0.42, scale, true, light).box(0, 0.96, 0.32, 0.26, 0.06, 0.36, belly, true);
  head.box(0, 1.04, 0.52, 0.22, 0.1, 0.1, scale, true, light);
  for (const s of [-1, 1]) {
    head.sphere(s * 0.13, 1.14, 0.36, 0.045, gilt, 6).box(s * 0.15, 1.13, 0.37, 0.02, 0.05, 0.02, iron);
    head.box(s * 0.07, 1.0, 0.56, 0.02, 0.05, 0.02, belly);
  }
  // The crown: a band and five points.
  head.cyl(0, 1.18, 0.2, 0.12, 0.13, 0.05, gilt, 8);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
    head.cone(Math.cos(a) * 0.11, 1.23, 0.2 + Math.sin(a) * 0.11, 0.03, 0.09, gilt, 4);
  }

  // The tail's tip, out from under the bottom coil.
  armL.box(0, 0, -0.12, 0.16, 0.14, 0.3, scale).box(0, 0.01, -0.34, 0.11, 0.1, 0.2, light).cone(0, 0.02, -0.44, 0.05, 0.1, dark, 5);
  // The tongue: long, red and forked.
  armR.box(0, 0, 0.1, 0.03, 0.015, 0.22, red);
  for (const s of [-1, 1]) armR.push().at(s * 0.012, 0, 0.2).rotY(s * 0.45).box(0, 0, 0.05, 0.02, 0.015, 0.11, red).pop();

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: -0.03, y: 0.92, z: 0.08 },
      armL: { geo: armL, x: -0.3, y: 0.02, z: -0.5 },
      armR: { geo: armR, x: -0.03, y: 1.9, z: 0.6 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: the neck sways and the tail beats. Wind-up: the head goes back, and the tongue comes out to taste.
      p.body!.rotation.y = s * 0.05;
      p.head!.rotation.z = s * 0.12 * (1 - w);
      p.head!.rotation.x = c * 0.04 - w * 0.32;
      p.armL!.rotation.y = s * 0.5;
      const sway = s * 0.12 * (1 - w);
      // The tongue keeps to the mouth as the head moves: out a little in the idle flicker, all the way in the wind-up.
      const flick = Math.max(0, Math.sin(idle * Math.PI * 6)) * 0.08 * (1 - w) + w * 0.2;
      p.armR!.position.x = -0.03 - sway * 1.0;
      p.armR!.position.y = 1.9 - w * 0.12;
      p.armR!.position.z = 0.42 + flick - w * 0.28;
      p.armR!.rotation.x = -w * 0.32;
    },
  };
};
