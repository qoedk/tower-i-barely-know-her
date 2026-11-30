import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const SCALE = '#5F6B4E';
const SCALE_DARK = '#44503C';
const EYE = '#FFE08A';
/** Overall size: his comb is above a tower's roof. */
const K = 1.12;

/**
 * The Basilisk of the old well: hatched, the story says, from an egg a cockerel laid and a toad sat on. A
 * cockerel's head and comb on a long scaled neck, a toad's wide belly, two bird's legs with spurs, a pair of
 * leathery wings too small to fly with, and a serpent's tail ending in a barb. The eyes are what you see first:
 * round, pale and far too bright. Idle: a cockerel's strut, the head jerking forward a beat behind the body, the
 * tail swinging. Wind-up: he rears, the wings open, and the head comes round and down to look straight at you.
 */
export const basilisk: BossBuilder = (pal) => {
  const comb = pal.colors.tram ?? '#C2473A',
    horn = pal.colors.kaiser ?? pal.enemyTrim,
    pale = pal.high,
    dark = pal.colors.soot ?? '#2E3138',
    belly = mixHex(SCALE, horn, 0.45);
  const body = new Geo(),
    head = new Geo(),
    wingL = new Geo(),
    wingR = new Geo(),
    tail = new Geo();
  for (const g of [body, head, wingL, wingR, tail]) g.scale(K);

  // Two bird's legs: a thick thigh, a thin yellow shank, three toes forward, one back, and a spur.
  for (const s of [-1, 1]) {
    body.box(s * 0.26, 0.42, -0.02, 0.2, 0.36, 0.26, SCALE_DARK);
    body.box(s * 0.26, 0.06, 0, 0.08, 0.38, 0.08, horn);
    for (const t of [-0.09, 0, 0.09]) body.box(s * 0.26 + t, 0, 0.14, 0.05, 0.06, 0.24, horn);
    body.box(s * 0.26, 0, -0.1, 0.05, 0.06, 0.14, horn);
    body.push().at(s * 0.26, 0.2, -0.06).rotX(-0.7).cone(0, 0, 0, 0.03, 0.14, pale, 4).pop();
  }
  // The belly: a toad's, wide and low; the back humped, with a ridge of plates along it.
  body.sphere(0, 0.82, 0.02, 0.5, SCALE, 8);
  body.sphere(0, 0.74, 0.16, 0.4, belly, 8);
  for (let i = 0; i < 5; i++) body.push().at(0, 1.22 - Math.abs(i - 1.5) * 0.05, 0.22 - i * 0.16).rotX(-0.3).pyramid(0, 0, 0, 0.09, 0.2, 0.14, SCALE_DARK).pop();
  for (const [x, y, z] of [[0.34, 0.9, 0.2], [-0.36, 0.84, 0.14], [0.3, 0.62, 0.3], [-0.26, 1.0, 0.24]] as const) body.sphere(x, y, z, 0.07, shiftHex(SCALE, 0.06), 5);
  // The neck: three lengths, rising and leaning forward, banded pale underneath.
  for (let i = 0; i < 3; i++) body.push().at(0, 1.14 + i * 0.2, 0.34 + i * 0.1).rotX(0.45).box(0, 0, 0, 0.24 - i * 0.03, 0.26, 0.24 - i * 0.03, i % 2 ? SCALE_DARK : SCALE).box(0, 0.02, 0.1 - i * 0.012, 0.16, 0.2, 0.06, belly).pop();

  // The head: a cockerel's. A red comb of five points, wattles, a hooked yellow beak, and the eyes.
  head.box(0, -0.12, 0.02, 0.3, 0.3, 0.34, SCALE);
  for (let i = 0; i < 5; i++) head.pyramid(0, 0.16, 0.16 - i * 0.085, 0.07, 0.16 + (i === 1 || i === 2 ? 0.07 : 0), 0.11, comb);
  head.box(0, 0.12, 0, 0.06, 0.06, 0.36, comb);
  for (const s of [-1, 1]) head.box(s * 0.07, -0.34, 0.16, 0.07, 0.2, 0.05, comb);
  head.push().at(0, -0.06, 0.2).rotX(0.35).box(0, 0, 0, 0.14, 0.1, 0.24, horn).pop();
  head.push().at(0, -0.12, 0.38).rotX(0.9).pyramid(0, 0, 0, 0.12, 0.14, 0.1, horn).pop();
  head.box(0, -0.15, 0.2, 0.1, 0.05, 0.16, shiftHex(horn, -0.1));
  for (const s of [-1, 1]) {
    // An eye: a pale lamp of a ball standing out of the skull, a ring round it, and a slit of a pupil.
    head.sphere(s * 0.155, 0.02, 0.08, 0.1, EYE, 8);
    head.push().at(s * 0.155, 0.02, 0.08).rotY(s * 0.9).rotX(Math.PI / 2).cyl(0, 0.07, 0, 0.085, 0.075, 0.03, horn, 8, EYE).box(0, 0.102, 0, 0.018, 0.006, 0.11, dark).pop();
  }

  // The wings: three fingers of bone with dark skin between them. Small, and held half open.
  for (const [g, s] of [[wingL, -1], [wingR, 1]] as const) {
    for (let i = 0; i < 3; i++) {
      const a = -0.2 - i * 0.55;
      g.push().rotZ(s * 0.3).rotX(a).box(0, 0, 0, 0.035, 0.52 - i * 0.07, 0.035, SCALE_DARK).pop();
      if (i < 2) {
        const b = -0.2 - (i + 1) * 0.55,
          l0 = 0.5 - i * 0.07,
          l1 = 0.5 - (i + 1) * 0.07;
        const p0 = [s * Math.sin(0.3) * -l0 * 0.3, Math.cos(a) * l0, Math.sin(a) * l0],
          p1 = [s * Math.sin(0.3) * -l1 * 0.3, Math.cos(b) * l1, Math.sin(b) * l1];
        g.tri(0, 0, 0, p0[0]!, p0[1]!, p0[2]!, p1[0]!, p1[1]!, p1[2]!, mixHex(SCALE_DARK, comb, 0.25), true);
        g.tri(0, 0, 0, p1[0]!, p1[1]!, p1[2]!, p0[0]!, p0[1]!, p0[2]!, mixHex(SCALE_DARK, comb, 0.25), true);
      }
    }
  }

  // The tail: six lengths, thinning, curling up at the end to a barb.
  let ty = 0,
    tz = 0;
  for (let i = 0; i < 6; i++) {
    const a = 0.25 - i * 0.28,
      w = 0.26 - i * 0.035;
    tail.push().at(0, ty, tz).rotX(a).box(0, -w / 2, -0.15, w, w, 0.32, i % 2 ? SCALE : SCALE_DARK).pop();
    ty += Math.sin(-a) * -0.26;
    tz -= Math.cos(a) * 0.26;
  }
  tail.push().at(0, ty + 0.04, tz).rotX(-1.9).pyramid(0, 0, 0, 0.16, 0.26, 0.08, comb).pop();

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.92 * K, z: 0.66 * K },
      wingL: { geo: wingL, x: -0.38 * K, y: 1.12 * K, z: -0.06 * K },
      wingR: { geo: wingR, x: 0.38 * K, y: 1.12 * K, z: -0.06 * K },
      tail: { geo: tail, x: 0, y: 0.74 * K, z: -0.4 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: the strut. The body rolls from leg to leg; the head is thrust forward and drawn back a beat behind.
      // Wind-up: he rears back, the wings come open, and the head swings down and round to stare.
      p.body!.position.y = Math.abs(s) * 0.03 * K;
      p.body!.rotation.z = s * 0.05 * (1 - w);
      p.body!.rotation.x = -w * 0.16;
      p.head!.position.z = (0.66 + c * 0.07 * (1 - w) + w * 0.12) * K;
      p.head!.position.y = (1.92 + Math.abs(s) * 0.03 - w * 0.18) * K;
      p.head!.rotation.x = 0.1 + s * 0.06 * (1 - w) + w * 0.5;
      p.head!.rotation.y = c * 0.2 * (1 - w);
      p.wingL!.rotation.z = -0.35 - w * 0.9 + s * 0.04;
      p.wingR!.rotation.z = 0.35 + w * 0.9 - s * 0.04;
      p.tail!.rotation.y = s * 0.3 * (1 - w * 0.5);
      p.tail!.rotation.x = -w * 0.3;
    },
  };
};
