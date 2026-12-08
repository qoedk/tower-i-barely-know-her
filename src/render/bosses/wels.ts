import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Old Wels: the great catfish of the Rhine and the Ill, walking up out of the river on its fins. A long, smooth,
 * dark olive body that tapers to a flat tail, a pale belly, a broad flat head with a wide mouth, two little eyes set
 * far apart, and the whiskers that name it: two long ones from the top lip that curve out and down, four short ones
 * under the chin. Idle: the tail sways slowly from side to side and the long whiskers drift. Wind-up: it rears its
 * head up, the mouth opening wide, as it does before it thrashes or dives.
 */
export const wels: BossBuilder = (pal) => {
  const river = pal.colors.river ?? pal.water,
    back = mixHex('#3E4632', river, 0.25),
    flank = shiftHex(back, 0.08),
    belly = mixHex(pal.colors.cream ?? pal.high, flank, 0.25),
    mouth = '#2A1E1E',
    eye = '#E9D9A8';
  const body = new Geo(),
    head = new Geo(),
    jaw = new Geo(),
    tail = new Geo(),
    finL = new Geo(),
    finR = new Geo();
  const k = 1.25;

  // The body: slices from the shoulders back, dark above and pale beneath, tapering towards the tail.
  const slices = 6;
  for (let i = 0; i < slices; i++) {
    const v = i / slices,
      w = (0.46 - v * 0.24) * k,
      h = (0.34 - v * 0.14) * k,
      z = (0.1 - v * 0.6) * k;
    body.box(0, 0.12 * k, z, w, h * 0.4, 0.11 * k, belly);
    body.box(0, 0.12 * k + h * 0.4, z, w, h * 0.6, 0.11 * k, i % 2 ? back : flank);
  }
  // A low ridge of fin along the back.
  body.box(0, 0.44 * k, -0.18 * k, 0.04 * k, 0.06 * k, 0.32 * k, shiftHex(back, -0.05));

  // The head: broad and flat, wider than the body, with the upper lip in front and two small eyes far apart.
  head.box(0, 0, 0, 0.56 * k, 0.24 * k, 0.3 * k, flank);
  head.box(0, 0.24 * k, -0.02 * k, 0.48 * k, 0.06 * k, 0.24 * k, back);
  head.box(0, 0.02 * k, 0.17 * k, 0.52 * k, 0.1 * k, 0.06 * k, flank);
  for (const s of [-1, 1]) {
    head.box(s * 0.2 * k, 0.2 * k, 0.1 * k, 0.06 * k, 0.05 * k, 0.05 * k, eye);
    head.box(s * 0.2 * k, 0.21 * k, 0.125 * k, 0.03 * k, 0.03 * k, 0.012, mouth);
    // The two long whiskers from the top lip, out to the side and drooping at the ends.
    head.push().at(s * 0.26 * k, 0.06 * k, 0.18 * k).rotY(s * 0.7);
    head.box(s * 0.2 * k, 0, 0.0, 0.4 * k, 0.025 * k, 0.025 * k, shiftHex(back, -0.08));
    head.box(s * 0.42 * k, -0.06 * k, 0.0, 0.08 * k, 0.08 * k, 0.025 * k, shiftHex(back, -0.08));
    head.pop();
  }
  // The open mouth, seen when the jaw drops.
  head.box(0, -0.02 * k, 0.12 * k, 0.44 * k, 0.04 * k, 0.12 * k, mouth);

  // The lower jaw, hinged at the back of the head, with four short whiskers underneath.
  jaw.box(0, -0.08 * k, 0.12 * k, 0.5 * k, 0.08 * k, 0.26 * k, belly);
  for (const x of [-0.15, -0.05, 0.05, 0.15]) jaw.box(x * k, -0.18 * k, 0.22 * k, 0.02 * k, 0.12 * k, 0.02 * k, shiftHex(back, -0.08));

  // The tail: a flat paddle, upright.
  tail.box(0, 0, -0.1 * k, 0.1 * k, 0.22 * k, 0.24 * k, back);
  tail.box(0, -0.04 * k, -0.3 * k, 0.05 * k, 0.32 * k, 0.2 * k, shiftHex(back, -0.04));

  // The front fins it walks on, splayed like a seal's.
  for (const [g, s] of [[finL, -1], [finR, 1]] as const) {
    g.box(s * 0.08 * k, -0.1 * k, 0.02 * k, 0.16 * k, 0.12 * k, 0.1 * k, flank);
    g.box(s * 0.16 * k, -0.16 * k, 0.06 * k, 0.16 * k, 0.04 * k, 0.18 * k, shiftHex(flank, -0.06));
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.18 * k, z: 0.2 * k },
      jaw: { geo: jaw, x: 0, y: 0.18 * k, z: 0.2 * k },
      tail: { geo: tail, x: 0, y: 0.18 * k, z: -0.5 * k },
      finL: { geo: finL, x: -0.24 * k, y: 0.18 * k, z: 0.08 * k },
      finR: { geo: finR, x: 0.24 * k, y: 0.18 * k, z: 0.08 * k },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: the tail sways, the body follows a little, the fins paddle by turns.
      p.tail!.rotation.y = s * 0.35;
      p.body!.rotation.y = -s * 0.05;
      p.head!.rotation.y = s * 0.06;
      p.jaw!.rotation.y = s * 0.06;
      p.finL!.rotation.x = c * 0.2;
      p.finR!.rotation.x = -c * 0.2;
      // Wind-up: the head rears up and the mouth opens wide.
      p.head!.rotation.x = -o * 0.45;
      p.head!.position.y = 0.18 * k + o * 0.12;
      p.jaw!.position.y = 0.18 * k + o * 0.02;
      p.jaw!.rotation.x = o * 0.35;
      p.tail!.rotation.x = -o * 0.25;
    },
  };
};
