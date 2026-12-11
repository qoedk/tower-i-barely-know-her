import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** The heat of a bar straight from the forge. */
const HOT = '#FFD98A';
const SOOT = '#3A3A40';

/**
 * The Telchine: one of the sea-smiths of the island's oldest stories. Not a person and not a giant: a stout,
 * sea-grey creature with a dog's long head and pricked ears, a seal's flippers for feet and a fin down its back,
 * in a smith's leather apron. Signature features, readable at game zoom: the snout and ears, the flippers splayed
 * out to either side, a heavy bronze hammer in one hand and a pair of tongs with a glowing bar in the other.
 * Idle: it waddles from flipper to flipper with the hammer bobbing. Wind-up (the tempering): the hammer goes up
 * over its head and the bar is held out to be struck.
 */
export const telchine: BossBuilder = (pal, big) => {
  const k = big ? 1.5 : 1.05;
  const c = pal.colors;
  const bronze = c.bronze ?? pal.enemyTrim,
    sea = mixHex(c.harbour ?? pal.water, '#7C8A93', 0.55),
    belly = mixHex(sea, c.sail ?? pal.high, 0.45),
    dark = shiftHex(sea, -0.1),
    leather = mixHex(bronze, '#5A3E2B', 0.65);
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // The flippers: broad, flat, turned out, with three toes scalloped at the end.
  for (const s of [-1, 1]) {
    body.push().at(s * 0.26 * k, 0, 0.06 * k).rotY(s * 0.5);
    body.box(0, 0, 0.14 * k, 0.3 * k, 0.07 * k, 0.5 * k, dark, true, sea);
    for (const t of [-1, 0, 1]) body.box(t * 0.1 * k, 0, 0.42 * k, 0.09 * k, 0.05 * k, 0.12 * k, dark);
    body.pop();
  }
  // A seal's body, heavy at the hips, pale down the front; the tail fluke behind.
  body.cyl(0, 0.06 * k, 0, 0.4 * k, 0.36 * k, 0.5 * k, sea, 8);
  body.cyl(0, 0.56 * k, 0, 0.36 * k, 0.26 * k, 0.4 * k, sea, 8);
  body.box(0, 0.14 * k, 0.3 * k, 0.4 * k, 0.66 * k, 0.12 * k, belly);
  body.push().at(0, 0.1 * k, -0.34 * k).rotX(-0.5).box(0, 0, -0.14 * k, 0.4 * k, 0.06 * k, 0.34 * k, dark).pop();
  // The fin down its back.
  for (let i = 0; i < 4; i++) body.box(0, (0.34 + i * 0.16) * k, (-0.34 + i * 0.015) * k, 0.05 * k, 0.14 * k, (0.16 - i * 0.02) * k, dark);
  // The apron: leather, with a bronze buckle and a scorch or two.
  body.box(0, 0.1 * k, 0.37 * k, 0.46 * k, 0.56 * k, 0.03 * k, leather);
  body.box(0, 0.62 * k, 0.37 * k, 0.5 * k, 0.05 * k, 0.04 * k, shiftHex(leather, -0.06));
  body.box(0, 0.62 * k, 0.395 * k, 0.09 * k, 0.07 * k, 0.012, bronze);
  body.box(-0.1 * k, 0.26 * k, 0.388 * k, 0.07 * k, 0.05 * k, 0.006, SOOT).box(0.12 * k, 0.4 * k, 0.388 * k, 0.05 * k, 0.04 * k, 0.006, SOOT);

  // The head: a dog's, long in the snout, with pricked ears, a dark nose and two pale eyes.
  head.cyl(0, -0.06 * k, 0, 0.2 * k, 0.22 * k, 0.12 * k, sea, 7);
  head.dome(0, 0.06 * k, 0, 0.22 * k, sea, 7, 3, 0.95);
  head.box(0, -0.02 * k, 0.24 * k, 0.18 * k, 0.14 * k, 0.32 * k, sea, true, shiftHex(sea, 0.04));
  head.box(0, -0.04 * k, 0.26 * k, 0.14 * k, 0.05 * k, 0.26 * k, belly, true);
  head.box(0, 0.08 * k, 0.41 * k, 0.09 * k, 0.07 * k, 0.06 * k, SOOT);
  for (const s of [-1, 1]) {
    head.box(s * 0.1 * k, 0.12 * k, 0.19 * k, 0.06 * k, 0.05 * k, 0.012, c.sail ?? pal.high);
    head.push().at(s * 0.14 * k, 0.22 * k, -0.04 * k).rotZ(-s * 0.25).pyramid(0, 0, 0, 0.12 * k, 0.24 * k, 0.07 * k, dark).pop();
    // Whiskers.
    head.box(s * 0.14 * k, 0.02 * k, 0.34 * k, 0.12 * k, 0.012, 0.012, belly);
  }

  // The left arm holds the tongs out in front, and in them a bar straight from the fire.
  armL.box(0, -0.34 * k, 0.04 * k, 0.15 * k, 0.36 * k, 0.16 * k, sea);
  armL.box(0, -0.42 * k, 0.2 * k, 0.13 * k, 0.13 * k, 0.34 * k, sea);
  armL.box(-0.03 * k, -0.37 * k, 0.5 * k, 0.025 * k, 0.025 * k, 0.4 * k, SOOT).box(0.03 * k, -0.37 * k, 0.5 * k, 0.025 * k, 0.025 * k, 0.4 * k, SOOT);
  armL.box(0, -0.4 * k, 0.74 * k, 0.09 * k, 0.07 * k, 0.24 * k, HOT, true);

  // The right arm and the hammer: a long ash shaft and a great block of a bronze head.
  armR.box(0, -0.4 * k, 0, 0.16 * k, 0.42 * k, 0.17 * k, sea);
  armR.push().at(0, -0.4 * k, 0.04 * k).rotX(0.5);
  armR.box(0, -0.1 * k, 0, 0.05 * k, 0.74 * k, 0.05 * k, leather);
  armR.box(0, 0.56 * k, 0, 0.2 * k, 0.24 * k, 0.4 * k, bronze, true, shiftHex(bronze, 0.08));
  armR.box(0, 0.6 * k, 0.205 * k, 0.16 * k, 0.16 * k, 0.012, shiftHex(bronze, -0.08));
  armR.pop();

  const HY = 1.05 * k,
    AY = 0.92 * k,
    AX = 0.42 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: 0.06 * k },
      armL: { geo: armL, x: -AX, y: AY, z: 0.02 * k },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup);
      // The waddle: the whole creature rolls from one flipper to the other.
      p.body!.rotation.z = s * 0.09;
      p.body!.position.y = Math.abs(Math.cos(a)) * 0.03 * k;
      p.head!.position.x = -s * 0.07 * k;
      p.head!.position.y = HY + Math.abs(Math.cos(a)) * 0.03 * k;
      p.head!.rotation.z = s * 0.06;
      p.head!.rotation.x = -w * 0.25;
      p.armL!.position.x = -AX - s * 0.05 * k;
      p.armR!.position.x = AX - s * 0.05 * k;
      p.armL!.rotation.x = -0.1 + s * 0.06 - w * 0.25;
      // The hammer bobs at its side, then goes right up over its head.
      p.armR!.rotation.x = 0.15 + Math.sin(a * 2) * 0.1 - w * 2.5;
      p.armR!.rotation.z = w * 0.25;
    },
  };
};
