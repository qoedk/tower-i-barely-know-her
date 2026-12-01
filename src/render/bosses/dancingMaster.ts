import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const COAT = '#3B3F5C';
const COAT_DARK = '#2A2D44';
const BRASS = '#D9B45A';
/** Overall size: a head taller than a soldier, and thin with it. */
const K = 1.1;

/**
 * The Dancing Master: the figure off the lid of a ballroom's musical box, life size and still wound. A drum of
 * brass pins for feet, white stockings, a long-skirted coat with gold frogging, lace at the throat, a white wig
 * tied with a black bow, and in his back the key. One hand holds the long stick a dancing master beats time with.
 * Idle: he glides and sways in three, the key turning. Wind-up: he stops dead, and the stick goes up over his head.
 */
export const dancingMaster: BossBuilder = (pal) => {
  const gold = pal.colors.kaiser ?? pal.enemyTrim,
    face = pal.high,
    red = pal.colors.tram ?? '#C2473A',
    dark = pal.colors.soot ?? '#2E3138';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    key = new Geo();
  for (const g of [body, head, armL, armR, key]) g.scale(K);

  // The drum he stands on: brass, with its pins, and a dark band top and bottom.
  body.cyl(0, 0, 0, 0.3, 0.3, 0.14, BRASS, 12, shiftHex(BRASS, 0.08));
  body.cyl(0, 0, 0, 0.31, 0.31, 0.03, dark, 12).cyl(0, 0.12, 0, 0.31, 0.31, 0.025, dark, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    body.box(Math.cos(a) * 0.3, 0.05 + (i % 3) * 0.02, Math.sin(a) * 0.3, 0.025, 0.025, 0.025, shiftHex(BRASS, 0.14));
  }
  // Buckled shoes, white stockings, dark breeches.
  for (const s of [-1, 1]) {
    body.box(s * 0.09, 0.14, 0.04, 0.1, 0.06, 0.2, dark).box(s * 0.09, 0.19, 0.12, 0.06, 0.02, 0.04, BRASS);
    body.box(s * 0.09, 0.2, 0, 0.08, 0.26, 0.09, face).box(s * 0.09, 0.44, 0, 0.11, 0.16, 0.12, COAT_DARK);
  }
  // The coat: narrow at the waist, the skirts standing out behind, gold frogging down the front.
  body.cyl(0, 0.56, 0, 0.24, 0.15, 0.2, COAT, 8, COAT_DARK);
  body.box(0, 0.74, 0, 0.32, 0.36, 0.2, COAT);
  body.box(0, 0.56, 0.1, 0.1, 0.5, 0.02, face);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) body.box(s * 0.105, 0.64 + i * 0.1, 0.105, 0.08, 0.025, 0.012, gold);
  body.box(0, 1.08, 0, 0.4, 0.05, 0.24, COAT_DARK);
  // Lace at the throat, and a red ribbon across the chest.
  body.box(0, 0.98, 0.115, 0.13, 0.11, 0.03, face);
  body.push().at(0, 0.84, 0.112).rotZ(0.6).box(0, -0.2, 0, 0.045, 0.42, 0.008, red).pop();

  // The head: pale and smooth, two painted cheeks, the wig rolled at the sides and tied behind.
  head.sphere(0, 0.12, 0, 0.13, face, 8);
  for (const s of [-1, 1]) {
    head.sphere(s * 0.07, 0.09, 0.105, 0.028, mixHex(red, face, 0.55), 5);
    head.box(s * 0.05, 0.15, 0.12, 0.03, 0.03, 0.016, dark);
    head.cyl(s * 0.13, 0.08, -0.01, 0.055, 0.055, 0.1, '#F4F1EA', 6);
  }
  head.dome(0, 0.14, -0.01, 0.145, '#F4F1EA', 8, 3, 1.1);
  head.box(0, 0.02, -0.15, 0.06, 0.16, 0.05, '#F4F1EA').box(0, 0.12, -0.17, 0.12, 0.05, 0.03, dark);

  // The left arm is held out to a partner who is not there; the right holds the stick.
  armL.box(0, -0.3, 0, 0.09, 0.34, 0.1, COAT).box(0, -0.34, 0.01, 0.11, 0.06, 0.12, face).box(0, -0.4, 0.02, 0.07, 0.07, 0.07, face);
  armR.box(0, -0.3, 0, 0.09, 0.34, 0.1, COAT).box(0, -0.34, 0.01, 0.11, 0.06, 0.12, face).box(0, -0.4, 0.02, 0.07, 0.07, 0.07, face);
  armR.box(0, -1.02, 0.07, 0.028, 1.3, 0.028, dark);
  armR.sphere(0, 0.3, 0.07, 0.05, BRASS, 6).box(0, 0.1, 0.07, 0.035, 0.03, 0.035, BRASS);
  armR.box(0.05, 0.14, 0.07, 0.1, 0.03, 0.008, red).box(0.07, 0.06, 0.07, 0.03, 0.1, 0.008, red);

  // The key in his back: a shaft and a butterfly of two brass rings.
  key.push().rotX(Math.PI / 2).cyl(0, -0.16, 0, 0.022, 0.022, 0.16, BRASS, 6).pop();
  for (const s of [-1, 1]) key.push().at(s * 0.08, 0, -0.18).rotX(Math.PI / 2).cyl(0, -0.012, 0, 0.075, 0.075, 0.024, BRASS, 8, BRASS).cyl(0, -0.014, 0, 0.04, 0.04, 0.028, COAT_DARK, 6, COAT_DARK).pop();

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.12 * K, z: 0 },
      armL: { geo: armL, x: -0.24 * K, y: 1.06 * K, z: 0.02 },
      armR: { geo: armR, x: 0.24 * K, y: 1.06 * K, z: 0.02 },
      key: { geo: key, x: 0, y: 0.82 * K, z: -0.1 * K },
    },
    pose(p, idle, windup) {
      // Three to the bar: a lean one way, a lean the other, and a rise.
      const beat = idle * 3,
        s = Math.sin(beat * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      p.body!.rotation.z = s * 0.06 * (1 - w);
      p.body!.rotation.y = Math.sin(idle * Math.PI * 2) * 0.25 * (1 - w);
      p.head!.position.y = (1.12 + Math.abs(s) * 0.015) * K;
      p.head!.rotation.z = -s * 0.08 * (1 - w);
      p.head!.rotation.x = -w * 0.25;
      p.armL!.rotation.z = -0.9 + s * 0.1;
      p.armL!.rotation.x = -0.5;
      p.armR!.rotation.x = -0.25 - w * 2.5;
      p.armR!.rotation.z = 0.12 + w * 0.15;
      p.key!.rotation.z = idle * Math.PI * 4 * (1 - w);
    },
  };
};
