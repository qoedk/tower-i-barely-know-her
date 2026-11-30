import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const NIGHT = '#27324A';
const NIGHT_DARK = '#1B2336';
const LAMP = '#FFE7A6';
/** Overall size: a head taller than a soldier, and the hat makes it two. */
const K = 1.12;

/**
 * The Night Watchman: the man who walked the streets after dark, called the hours and saw to the lamps. A long
 * dark greatcoat to the ankles with a double cape, a tall hat with a brass badge, a lantern held out in front
 * and, over his shoulder, the watchman's staff with its spiked ball. Idle: a slow, level walk, the lantern
 * swinging a beat behind. Wind-up: he stops, the lantern goes up over his head, and he sings out the hour.
 */
export const nightWatchman: BossBuilder = (pal) => {
  const brass = pal.colors.ochre ?? pal.enemyTrim,
    face = pal.high,
    iron = pal.colors.tar ?? '#2B323B',
    collar = pal.colors.brick ?? '#B4553B';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // Boots, and the coat: a long bell from the shoulders to the ankles, with a row of brass buttons.
  for (const s of [-1, 1]) body.box(s * 0.11, 0, 0.02, 0.15, 0.12, 0.24, iron);
  body.cyl(0, 0.1, 0, 0.34, 0.22, 0.82, NIGHT, 8, NIGHT_DARK);
  body.cyl(0, 0.1, 0, 0.35, 0.35, 0.05, NIGHT_DARK, 8);
  for (let i = 0; i < 4; i++) body.box(0.05, 0.3 + i * 0.14, 0.245 - i * 0.022, 0.035, 0.035, 0.03, brass);
  // The double cape over the shoulders, and a red collar.
  body.cyl(0, 0.72, 0, 0.36, 0.2, 0.24, NIGHT_DARK, 8).cyl(0, 0.84, 0, 0.29, 0.16, 0.16, shiftHex(NIGHT, 0.05), 8);
  body.cyl(0, 0.98, 0, 0.13, 0.11, 0.06, collar, 8);

  // The head: pale, with side whiskers, under a tall hat with a brim and a brass plate on the front.
  head.sphere(0, 0.1, 0, 0.13, face, 7);
  for (const s of [-1, 1]) head.box(s * 0.105, 0.02, 0.04, 0.05, 0.12, 0.1, mixHex(face, NIGHT, 0.45));
  head.box(0, 0.06, 0.125, 0.14, 0.03, 0.03, mixHex(face, NIGHT, 0.45));
  for (const s of [-1, 1]) head.box(s * 0.05, 0.12, 0.12, 0.03, 0.03, 0.02, NIGHT_DARK);
  head.cyl(0, 0.19, 0, 0.21, 0.21, 0.03, NIGHT_DARK, 10);
  head.cyl(0, 0.22, 0, 0.13, 0.15, 0.3, NIGHT, 10, NIGHT_DARK);
  head.cyl(0, 0.26, 0, 0.14, 0.145, 0.05, collar, 10);
  head.box(0, 0.33, 0.14, 0.09, 0.11, 0.02, brass);

  // The right arm holds the lantern out in front: an iron frame, four panes of warm glass, a ring to carry it by.
  armR.box(0, -0.36, 0.02, 0.11, 0.4, 0.12, NIGHT).box(0, -0.42, 0.06, 0.09, 0.08, 0.1, face);
  armR.box(0, -0.5, 0.12, 0.02, 0.12, 0.02, iron);
  armR.box(0, -0.74, 0.12, 0.17, 0.03, 0.17, iron).box(0, -0.71, 0.12, 0.13, 0.19, 0.13, LAMP).box(0, -0.52, 0.12, 0.17, 0.03, 0.17, iron);
  for (const [dx, dz] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]] as const) armR.box(dx, -0.72, 0.12 + dz, 0.02, 0.2, 0.02, iron);
  armR.pyramid(0, -0.49, 0.12, 0.15, 0.07, 0.15, iron);

  // The left arm steadies the staff: as tall as he is, with the spiked ball on top.
  armL.box(0, -0.36, 0.02, 0.11, 0.4, 0.12, NIGHT).box(0, -0.42, 0.06, 0.09, 0.08, 0.1, face);
  armL.box(0.02, -0.98, 0.1, 0.035, 1.5, 0.035, mixHex(iron, brass, 0.35));
  armL.sphere(0.02, 0.6, 0.1, 0.085, iron, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    armL.push().at(0.02, 0.6, 0.1).rotY(a).rotZ(-Math.PI / 2).cone(0, 0.07, 0, 0.025, 0.08, brass, 4).pop();
  }
  armL.cone(0.02, 0.67, 0.1, 0.025, 0.09, brass, 4);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.02 * K, z: 0 },
      armL: { geo: armL, x: -0.3 * K, y: 0.98 * K, z: 0.02 },
      armR: { geo: armR, x: 0.3 * K, y: 0.98 * K, z: 0.02 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a level tread, the coat hardly moving, the lantern swinging a beat behind the step.
      // Wind-up: he stops and lifts the lantern right over his head; the head goes back to sing.
      p.body!.position.y = Math.abs(s) * 0.02 * K;
      p.body!.rotation.z = s * 0.02;
      p.head!.position.y = (1.02 + Math.abs(s) * 0.02) * K;
      p.head!.rotation.x = -w * 0.35;
      p.head!.rotation.y = c * 0.12 * (1 - w);
      p.armR!.rotation.x = -0.35 + c * 0.12 * (1 - w) - w * 2.6;
      p.armL!.rotation.x = -0.12 + s * 0.05;
      p.armL!.rotation.z = -0.06 - w * 0.12;
    },
  };
};
