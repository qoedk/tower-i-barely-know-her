import { Geo } from '../geo';
import { registerBoss } from './index';

const ASH = '#A99FBD',
  ASH_DARK = '#7B7096',
  VIOLET = '#5B3E8A',
  DEEP = '#3B2A5E',
  CORAL = '#E07A5F',
  MASK = '#F7E9CB',
  EMBER = '#F3A583';

/** One wing: three ranks of long feather slabs fanning up and back from the shoulder, in the y-z plane. */
function wing(g: Geo, side: number): void {
  const ranks: [number, number, number, string][] = [
    [5, 0.62, 0.11, ASH_DARK],
    [5, 0.9, 0.12, VIOLET],
    [4, 1.18, 0.13, DEEP],
  ];
  ranks.forEach(([n, len, w, hex], r) => {
    for (let i = 0; i < n; i++) {
      const a = 0.25 + (i / (n - 1)) * 1.05;
      g.push()
        .at(side * (0.03 + r * 0.035), 0, 0)
        .rotX(-a)
        .box(0, 0.08, 0, 0.035, len - i * 0.04, w, hex, false, i === n - 1 ? CORAL : hex)
        .pop();
    }
  });
  g.box(side * 0.03, -0.06, -0.04, 0.12, 0.22, 0.3, ASH_DARK);
}

/**
 * The Sphinx of Ash: a great cat with a mask where a face should be. Lion haunches and paws, a tail
 * ending in an ember, tiered wings taller than she is, and a striped headcloth framing a pale blank
 * mask with two burning slits. She walks; she never speaks.
 * Idle: the tail sways and the wings breathe. Wind-up: she rears her head and the wings flare wide.
 */
registerBoss('sphinx', () => {
  const body = new Geo(),
    foreL = new Geo(),
    foreR = new Geo(),
    hindL = new Geo(),
    hindR = new Geo(),
    head = new Geo(),
    wingL = new Geo(),
    wingR = new Geo(),
    tail = new Geo();
  // Long barrel, deep chest, heavy haunches.
  body.box(0, 0.55, -0.2, 0.62, 0.46, 1.5, ASH);
  body.box(0, 0.5, 0.42, 0.74, 0.8, 0.56, ASH);
  body.box(0, 0.5, -0.78, 0.8, 0.6, 0.6, ASH_DARK);
  body.box(0, 1.01, -0.2, 0.3, 0.06, 1.3, ASH_DARK);
  // A broad collar across the chest.
  body.box(0, 0.98, 0.5, 0.78, 0.1, 0.46, CORAL);
  body.box(0, 0.86, 0.71, 0.5, 0.12, 0.03, VIOLET);
  for (const leg of [foreL, foreR]) {
    leg.box(0, -0.62, 0, 0.24, 0.66, 0.28, ASH);
    leg.box(0, -0.76, 0.14, 0.3, 0.16, 0.5, ASH_DARK);
    for (const dx of [-0.09, 0, 0.09]) leg.box(dx, -0.76, 0.4, 0.06, 0.09, 0.06, CORAL);
  }
  for (const leg of [hindL, hindR]) {
    leg.box(0, -0.4, 0.02, 0.26, 0.5, 0.5, ASH_DARK);
    leg.box(0, -0.72, 0.16, 0.26, 0.14, 0.46, ASH);
  }
  // Head: neck, the mask, the headcloth with its two striped lappets, a low crown.
  head.box(0, -0.2, -0.06, 0.3, 0.3, 0.3, ASH);
  head.box(0, 0, 0.04, 0.4, 0.5, 0.34, MASK);
  head.box(0, 0.16, 0.215, 0.06, 0.2, 0.03, MASK);
  for (const s of [-1, 1]) {
    head
      .push()
      .at(s * 0.11, 0.3, 0.212)
      .rotZ(s * 0.22)
      .box(0, 0, 0, 0.13, 0.045, 0.02, CORAL)
      .pop();
    head
      .push()
      .at(s * 0.11, 0.3, 0.222)
      .rotZ(s * 0.22)
      .box(0, 0.012, 0, 0.06, 0.02, 0.01, EMBER)
      .pop();
    // Lappets hang forward of the shoulders.
    head.box(s * 0.3, -0.34, 0.1, 0.2, 0.8, 0.2, VIOLET);
    for (let i = 0; i < 5; i++) head.box(s * 0.3, -0.3 + i * 0.16, 0.1, 0.215, 0.05, 0.215, CORAL);
  }
  // The cloth itself: a wide wedge behind the mask.
  for (let i = 0; i < 4; i++)
    head.box(0, 0.06 + i * 0.13, -0.1, 0.86 - i * 0.1, 0.13, 0.3, i % 2 ? CORAL : VIOLET);
  head.box(0, 0.5, 0.02, 0.5, 0.1, 0.4, VIOLET);
  head.box(0, 0.6, 0.02, 0.3, 0.12, 0.26, DEEP, false, CORAL);
  head.box(0, 0.44, 0.215, 0.44, 0.07, 0.03, CORAL);
  wing(wingL, -1);
  wing(wingR, 1);
  // Tail: three rising segments and an ember tuft.
  tail
    .push()
    .rotX(-0.7)
    .box(0, 0, 0, 0.09, 0.4, 0.09, ASH_DARK)
    .at(0, 0.38, 0)
    .rotX(0.5)
    .box(0, 0, 0, 0.08, 0.36, 0.08, ASH_DARK)
    .at(0, 0.34, 0)
    .rotX(0.6);
  tail
    .box(0, 0, 0, 0.07, 0.26, 0.07, ASH_DARK)
    .pyramid(0, 0.24, 0, 0.2, 0.3, 0.2, CORAL)
    .pyramid(0, 0.3, 0, 0.1, 0.3, 0.1, EMBER)
    .pop();
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      foreL: { geo: foreL, x: -0.28, y: 0.78, z: 0.5 },
      foreR: { geo: foreR, x: 0.28, y: 0.78, z: 0.5 },
      hindL: { geo: hindL, x: -0.34, y: 0.76, z: -0.8 },
      hindR: { geo: hindR, x: 0.34, y: 0.76, z: -0.8 },
      head: { geo: head, x: 0, y: 1.5, z: 0.52 },
      wingL: { geo: wingL, x: -0.36, y: 1.12, z: 0.12 },
      wingR: { geo: wingR, x: 0.36, y: 1.12, z: 0.12 },
      tail: { geo: tail, x: 0, y: 0.92, z: -1.02 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a);
      p.body!.position.y = Math.abs(s) * 0.015;
      p.foreL!.rotation.x = s * 0.35 * (1 - windup);
      p.foreR!.rotation.x = -s * 0.35 * (1 - windup) - windup * 0.9;
      p.hindL!.rotation.x = -s * 0.3 * (1 - windup);
      p.hindR!.rotation.x = s * 0.3 * (1 - windup);
      p.head!.position.y = 1.5 + s * 0.015 + windup * 0.1;
      p.head!.rotation.x = -windup * 0.35;
      p.head!.rotation.y = c * 0.1 * (1 - windup);
      const flare = 0.12 + (s * 0.5 + 0.5) * 0.08 + windup * 0.75;
      p.wingL!.rotation.z = flare;
      p.wingR!.rotation.z = -flare;
      p.wingL!.rotation.x = -windup * 0.3;
      p.wingR!.rotation.x = -windup * 0.3;
      p.tail!.rotation.y = s * 0.5;
      p.tail!.rotation.x = windup * 0.4;
    },
  };
});
