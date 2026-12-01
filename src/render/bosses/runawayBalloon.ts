import { shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Overall size: the envelope stands about as tall as two Soldiers on each other's shoulders. */
const K = 1.0;
const RED = '#B5483F';
const CREAM = '#EFE6D2';
const GILT = '#D9A441';
const WICKER = '#A9824E';
const ROPE = '#6E5139';
const SACK = '#C9B58C';

/**
 * The Runaway Balloon: a fat striped envelope, red and cream gore by gore, with a gilt band round its middle
 * and a scalloped skirt; four ropes down to a wicker basket that nobody is in; and a sandbag hung over each side.
 * Idle: it bobs and leans on the wind, and the basket swings a beat behind. Lift-off: the sandbags swing out and
 * up as they are heaved over, the envelope swells and the whole thing strains upward.
 */
export const runawayBalloon: BossBuilder = () => {
  const envelope = new Geo(),
    basket = new Geo(),
    bagL = new Geo(),
    bagR = new Geo();
  for (const g of [envelope, basket, bagL, bagR]) g.scale(K);

  // The envelope: twelve gores, alternately red and cream, drawn as a stack of rings that swell and close.
  const rings: [number, number][] = [[0, 0.16], [0.14, 0.34], [0.34, 0.5], [0.58, 0.58], [0.82, 0.56], [1.02, 0.44], [1.16, 0.26], [1.24, 0.06]];
  const gores = 12;
  for (let j = 0; j + 1 < rings.length; j++) {
    const [y0, r0] = rings[j]!,
      [y1, r1] = rings[j + 1]!;
    for (let i = 0; i < gores; i++) {
      const a0 = (i / gores) * Math.PI * 2,
        a1 = ((i + 1) / gores) * Math.PI * 2;
      const hex = i % 2 ? CREAM : RED;
      envelope.quad(
        [Math.cos(a0) * r0, y0, -Math.sin(a0) * r0], [Math.cos(a1) * r0, y0, -Math.sin(a1) * r0],
        [Math.cos(a1) * r1, y1, -Math.sin(a1) * r1], [Math.cos(a0) * r1, y1, -Math.sin(a0) * r1], hex,
      );
    }
  }
  envelope.cyl(0, 1.22, 0, 0.07, 0.03, 0.05, GILT, 8);
  // The band round the middle, and the scalloped skirt at the mouth.
  envelope.cyl(0, 0.55, 0, 0.6, 0.6, 0.07, GILT, 12, GILT);
  for (let i = 0; i < gores; i++) {
    const a = ((i + 0.5) / gores) * Math.PI * 2;
    envelope.push().at(Math.cos(a) * 0.17, -0.07, -Math.sin(a) * 0.17).box(0, 0, 0, 0.07, 0.08, 0.07, i % 2 ? RED : CREAM, true).pop();
  }
  // The underside of the mouth, so that it is not hollow from below.
  envelope.push().at(0, 0, 0).rotX(Math.PI).cyl(0, 0, 0, 0.16, 0.1, 0.02, shiftHex(RED, -0.1), 8).pop();

  // The basket: wicker, with a rim and a hoop, and the four ropes that go up to the envelope's mouth.
  basket.box(0, 0, 0, 0.36, 0.26, 0.36, WICKER, true, shiftHex(WICKER, -0.12));
  basket.box(0, 0.26, 0, 0.42, 0.05, 0.42, shiftHex(WICKER, 0.08));
  for (const u of [0.07, 0.15]) basket.box(0, u, 0.181, 0.36, 0.012, 0.004, shiftHex(WICKER, -0.1)).box(0.181, u, 0, 0.004, 0.012, 0.36, shiftHex(WICKER, -0.1));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      basket.push().at(sx * 0.18, 0.3, sz * 0.18).rotZ(sx * 0.1).rotX(-sz * 0.1).box(0, 0, 0, 0.018, 0.62, 0.018, ROPE).pop();
    }
  // The burner: a small brass cup with a tongue of flame.
  basket.cyl(0, 0.62, 0, 0.05, 0.07, 0.07, GILT, 6).cone(0, 0.69, 0, 0.05, 0.16, '#F08A3C', 5);

  // A sandbag on its rope: built hanging from its top, so that it swings out from the rim.
  const bag = (g: Geo): void => {
    g.box(0, -0.2, 0, 0.012, 0.2, 0.012, ROPE);
    g.box(0, -0.38, 0, 0.13, 0.18, 0.11, SACK, true).box(0, -0.2, 0, 0.07, 0.03, 0.06, ROPE);
  };
  bag(bagL);
  bag(bagR);

  const BASKET = 0.16 * K,
    ENVELOPE = 1.06 * K;
  return {
    parts: {
      basket: { geo: basket, x: 0, y: BASKET, z: 0 },
      envelope: { geo: envelope, x: 0, y: ENVELOPE, z: 0 },
      bagL: { geo: bagL, x: -0.22 * K, y: BASKET + 0.28 * K, z: 0 },
      bagR: { geo: bagR, x: 0.22 * K, y: BASKET + 0.28 * K, z: 0 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        w = windup * windup * (3 - 2 * windup);
      // Idle: the whole thing rides up and down, leaning; the basket swings a beat behind the envelope.
      p.envelope!.position.y = ENVELOPE + s * 0.05 + w * 0.16;
      p.envelope!.rotation.z = s * 0.06;
      p.envelope!.rotation.x = c * 0.04;
      p.basket!.position.y = BASKET + s * 0.035 + w * 0.1;
      p.basket!.rotation.z = -c * 0.07;
      // Lift-off: both sandbags are heaved out and up over the rim.
      for (const [name, sgn] of [['bagL', -1], ['bagR', 1]] as const) {
        p[name]!.position.y = BASKET + 0.28 * K + s * 0.035 + w * 0.1;
        p[name]!.rotation.z = sgn * (0.12 + c * 0.05 + w * 1.9);
      }
    },
  };
};
