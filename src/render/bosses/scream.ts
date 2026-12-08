import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Scream: the thin figure out of the old painting, larger than life. A long dark body that narrows and sways
 * like a flame, a pale head the shape of a bulb with two hollow eyes and a round open mouth, hands pressed to its
 * cheeks. Round its feet and behind it a few curved bands of the painting's sky, in blood red and orange. Idle: it
 * sways slowly from side to side, the bands turning. Wind-up: the head goes back, the mouth opens wider and the hands
 * press in.
 */
export const scream: BossBuilder = (pal) => {
  const red = pal.colors.red ?? pal.accent,
    orange = mixHex(red, pal.colors.ochre ?? '#D7A645', 0.6),
    pale = mixHex(pal.colors.snow ?? pal.high, pal.colors.ochre ?? '#D7A645', 0.35),
    coat = '#2C2F3E',
    blue = mixHex(pal.colors.fjord ?? pal.water, coat, 0.3),
    hollow = '#1C1E28';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    sky = new Geo();
  const k = 1.5;

  // The body: a long dark shape that narrows to the neck, built of stacked slices that lean a little each way.
  const slices = 9;
  for (let i = 0; i < slices; i++) {
    const v = i / slices,
      w = (0.34 - v * 0.2 + Math.sin(v * Math.PI) * 0.06) * k,
      off = Math.sin(v * Math.PI * 1.5) * 0.03 * k;
    body.box(off, v * 0.95 * k, 0, w, (0.95 / slices) * k + 0.01, w * 0.62, i % 2 ? coat : shiftHex(coat, 0.04));
  }
  body.box(0, 0.95 * k, 0, 0.08 * k, 0.1 * k, 0.07 * k, pale);

  // The head: a pale bulb, wider at the top, with two hollow eyes, nostrils and a round open mouth.
  head.sphere(0, 0.2 * k, 0, 0.16 * k, pale, 9);
  head.box(0, 0.02 * k, 0, 0.17 * k, 0.16 * k, 0.17 * k, pale);
  for (const s of [-1, 1]) head.box(s * 0.055 * k, 0.17 * k, 0.15 * k, 0.04 * k, 0.05 * k, 0.012, hollow);
  head.push().at(0, 0.03 * k, 0.088 * k).rotX(Math.PI / 2).cyl(0, 0, 0, 0.035 * k, 0.035 * k, 0.012, hollow, 10, hollow).pop();

  // The arms: long thin sleeves bent up, hands pressed to the cheeks.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.push().rotZ(s * 0.25);
    g.box(0, -0.32 * k, 0, 0.07 * k, 0.34 * k, 0.07 * k, coat);
    g.pop();
    g.push().at(0, -0.32 * k, 0).rotZ(-s * 0.6);
    g.box(0, 0, 0, 0.06 * k, 0.32 * k, 0.06 * k, coat);
    g.box(0, 0.32 * k, 0.03 * k, 0.07 * k, 0.1 * k, 0.04 * k, pale);
    g.pop();
  }

  // The painting's sky, curling round its feet and up behind it: bands of red and orange, and one of fjord blue.
  const bands: [number, number, string][] = [[0.55, 0.2, red], [0.7, 0.55, orange], [0.6, 0.9, red], [0.8, 0.05, blue]];
  bands.forEach(([r, y, hex], b) => {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * 0.85 + (i / n) * Math.PI * 1.3 + b * 0.4,
        a1 = Math.PI * 0.85 + ((i + 1) / n) * Math.PI * 1.3 + b * 0.4,
        rr = r * k;
      const ax = Math.cos(a0) * rr,
        az = -Math.sin(a0) * rr,
        bx = Math.cos(a1) * rr,
        bz = -Math.sin(a1) * rr;
      const yy = (y + Math.sin((i / n) * Math.PI) * 0.12) * k;
      sky.push().at((ax + bx) / 2, yy, (az + bz) / 2).rotY(Math.atan2(-(bz - az), bx - ax));
      sky.box(0, 0, 0, Math.hypot(bx - ax, bz - az) + 0.01, 0.05 * k, 0.05 * k, hex);
      sky.pop();
    }
  });

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.04 * k, z: 0.02 },
      armL: { geo: armL, x: -0.14 * k, y: 0.9 * k, z: 0.04 },
      armR: { geo: armR, x: 0.14 * k, y: 0.9 * k, z: 0.04 },
      sky: { geo: sky, x: 0, y: 0, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: a slow sway, the whole figure bending like a flame, the sky turning round it.
      p.body!.rotation.z = s * 0.06;
      p.head!.position.x = s * 0.08;
      p.armL!.position.x = -0.14 * k + s * 0.07;
      p.armR!.position.x = 0.14 * k + s * 0.07;
      p.sky!.rotation.y = idle * Math.PI * 2 * 0.25 + o * 0.6;
      // Wind-up: the head goes back, the hands press in, and it seems to stretch.
      p.head!.rotation.x = -o * 0.35;
      p.armL!.rotation.z = -o * 0.12;
      p.armR!.rotation.z = o * 0.12;
    },
  };
};
