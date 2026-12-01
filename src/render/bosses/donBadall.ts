import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Paste, paint and cloth. Not pure black for the shadows (§5.2). */
const SHADE = '#3B3446';
const FACE = '#F1D2B0';
const CHEEK = '#E59A7C';
const NIGHTSHIRT = '#F6EFE2';
/** Overall size: a parade giant is twice the man who carries him. */
const K = 1.25;

/**
 * Don Badall, the Yawning Giant: a parade giant of paste and cloth. A stiff cone of nightshirt down to the
 * ground with a pair of rope-soled feet showing under the hem (the porter's), narrow shoulders, long arms that
 * hang and swing, and a very large painted head in a striped nightcap with its eyes half shut.
 * Idle: he rocks from foot to foot as his porter walks and turns a little each way, as giants do in a parade.
 * Wind-up: the head tips back, the jaw drops right open and both arms go up in a stretch.
 */
export const donBadall: BossBuilder = (pal) => {
  const stripe = pal.colors.sea ?? '#2E8FBF',
    trim = pal.colors.terracotta ?? pal.accent,
    gold = pal.accent;
  const body = new Geo(),
    head = new Geo(),
    jaw = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, jaw, armL, armR]) g.scale(K);

  // The porter's feet, and the hem that nearly hides them.
  for (const s of [-1, 1]) body.box(s * 0.1, 0, 0.06, 0.1, 0.07, 0.2, mixHex(trim, SHADE, 0.3)).box(s * 0.1, 0.07, 0.04, 0.09, 0.05, 0.12, FACE);
  // The nightshirt: a cone in eight panels, a striped hem, three buttons and a little window in front for the porter to see through.
  body.cyl(0, 0.1, 0, 0.44, 0.24, 0.98, NIGHTSHIRT, 10, shiftHex(NIGHTSHIRT, -0.05));
  body.cyl(0, 0.1, 0, 0.455, 0.44, 0.1, stripe, 10).cyl(0, 0.24, 0, 0.425, 0.415, 0.035, stripe, 10);
  for (let i = 0; i < 3; i++) body.sphere(0, 0.62 + i * 0.15, 0.3 - i * 0.03, 0.03, gold, 5);
  body.box(0, 0.42, 0.37, 0.16, 0.07, 0.02, SHADE);
  // Shoulders, a frilled collar, and the neck.
  body.box(0, 1.06, 0, 0.6, 0.16, 0.34, NIGHTSHIRT);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    body.box(Math.cos(a) * 0.17, 1.2, Math.sin(a) * 0.15, 0.1, 0.04, 0.1, i % 2 ? stripe : NIGHTSHIRT);
  }
  body.cyl(0, 1.2, 0, 0.09, 0.09, 0.1, FACE, 8);

  // The head: a big egg of paste, painted. Eyes half shut under heavy lids, round cheeks, a moustache, a nose like a knob.
  head.push().scale(1, 1.08, 0.96).sphere(0, 0.25, 0, 0.27, FACE, 9).pop();
  for (const s of [-1, 1]) {
    head.sphere(s * 0.1, 0.33, 0.215, 0.045, NIGHTSHIRT, 6).box(s * 0.1, 0.335, 0.245, 0.1, 0.045, 0.03, FACE).box(s * 0.1, 0.325, 0.262, 0.07, 0.012, 0.01, SHADE);
    head.box(s * 0.1, 0.4, 0.23, 0.11, 0.022, 0.03, mixHex(SHADE, trim, 0.4));
    head.sphere(s * 0.17, 0.22, 0.17, 0.06, CHEEK, 6).sphere(s * 0.27, 0.27, 0, 0.05, FACE, 5);
    head.push().at(s * 0.08, 0.17, 0.25).rotZ(s * -0.35).box(0, 0, 0, 0.13, 0.035, 0.04, mixHex(SHADE, trim, 0.4)).pop();
  }
  head.sphere(0, 0.25, 0.275, 0.05, CHEEK, 6);
  // The upper lip, and the dark of the mouth behind it (the jaw is a part of its own).
  head.box(0, 0.115, 0.2, 0.2, 0.035, 0.1, FACE).box(0, 0.03, 0.15, 0.17, 0.09, 0.1, mixHex(SHADE, trim, 0.25));
  // The nightcap: striped, flopped over to one side, with a tassel.
  for (let i = 0; i < 4; i++) head.cyl(0, 0.44 + i * 0.07, 0, 0.25 - i * 0.045, 0.21 - i * 0.045, 0.072, i % 2 ? NIGHTSHIRT : stripe, 9);
  head.cyl(0, 0.42, 0, 0.275, 0.265, 0.05, NIGHTSHIRT, 9);
  head.push().at(0.04, 0.7, 0).rotZ(-1.1).cyl(0, 0, 0, 0.075, 0.03, 0.3, stripe, 7).pop();
  head.sphere(0.33, 0.8, 0, 0.055, gold, 6);

  // The jaw: the chin and the lower lip, hinged at the back of the head.
  jaw.box(0, -0.08, 0.14, 0.2, 0.08, 0.2, FACE).box(0, -0.005, 0.2, 0.18, 0.02, 0.07, CHEEK);

  // The arms: long sleeves that hang from the shoulder, a cuff, a paste hand. One holds a candlestick gone out.
  for (const [g, s] of [[armL, 1], [armR, -1]] as const) {
    g.box(0, -0.5, 0, 0.13, 0.52, 0.15, NIGHTSHIRT).box(0, -0.54, 0, 0.15, 0.05, 0.17, stripe);
    g.sphere(0, -0.6, 0.01, 0.065, FACE, 6);
    if (s > 0) g.cyl(0, -0.62, 0.1, 0.07, 0.07, 0.02, gold, 8).cyl(0, -0.6, 0.1, 0.022, 0.022, 0.13, NIGHTSHIRT, 5).box(0, -0.47, 0.1, 0.008, 0.03, 0.008, SHADE);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.27 * K, z: 0 },
      jaw: { geo: jaw, x: 0, y: 1.39 * K, z: 0.02 * K },
      armL: { geo: armL, x: 0.36 * K, y: 1.2 * K, z: 0 },
      armR: { geo: armR, x: -0.36 * K, y: 1.2 * K, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // He rocks as the porter steps, and turns a little each way.
      p.body!.rotation.z = s * 0.06 * (1 - w);
      p.body!.rotation.y = c * 0.22 * (1 - w);
      p.body!.position.y = Math.abs(s) * 0.03;
      const hx = -s * 0.07 * (1 - w) * K,
        hy = (1.27 + Math.abs(s) * 0.02) * K;
      p.head!.position.x = hx;
      p.head!.position.y = hy;
      p.head!.rotation.z = s * 0.1 * (1 - w);
      p.head!.rotation.y = c * 0.22 * (1 - w);
      // The yawn: head back, jaw down.
      p.head!.rotation.x = 0.1 - w * 0.5;
      p.jaw!.position.x = hx;
      p.jaw!.position.y = hy + (0.12 - w * 0.03) * K;
      p.jaw!.position.z = (0.02 - w * 0.07) * K;
      p.jaw!.rotation.x = 0.1 - w * 0.5 + w * 0.95;
      p.jaw!.rotation.y = c * 0.22 * (1 - w);
      // The arms swing against the turn, and go up to stretch.
      p.armL!.rotation.x = s * 0.3 * (1 - w);
      p.armR!.rotation.x = -s * 0.3 * (1 - w);
      p.armL!.rotation.z = 0.1 + w * 2.5;
      p.armR!.rotation.z = -0.1 - w * 2.5;
    },
  };
};
