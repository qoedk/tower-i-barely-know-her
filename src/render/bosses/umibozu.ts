import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * How far to the side of the boardwalk he wades, in tiles. The Kanagawa map keeps a lane of open water on
 * this side of every leg of the route (the model's +x, which is the left of its direction of travel).
 */
export const WADE_OFFSET = 1;

/** Not pure black (§5.2): the deepest ink blue of the print. */
const DEEP = '#141F38';
const DEEP_LIGHT = '#22335A';
/** Overall size. He overflows his lane on purpose. */
const K = 1.3;

/**
 * Umibōzu, the sea standing up: a smooth bald dome with two enormous lantern eyes, on a column of dark water
 * that reaches far below the pier so that it always meets the sea, with a ruff of foam claws at the shoulders
 * and two long dripping arms. He is built to one side of the origin so that he wades beside the boardwalk.
 */
export const umibozu: BossBuilder = (pal) => {
  const foam = pal.colors.foam ?? '#A8DADC',
    paper = pal.high,
    ink = pal.colors.keyLine ?? '#2B2B33';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // The column. It runs four units below the pier: the water surface hides whatever is under it.
  body.cyl(0, -4, 0, 0.6, 0.52, 4.5, DEEP, 12);
  body.cyl(0, 0.5, 0, 0.52, 0.62, 0.3, DEEP, 12);
  body.cyl(0, 0.8, 0, 0.62, 0.46, 0.22, DEEP_LIGHT, 12);
  // Pale current lines winding up the column, as the print would cut them.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      y = -0.9 + i * 0.22;
    body.push().rotY(a).at(0.545, y, 0).rotZ(0.25).box(0, 0, 0, 0.02, 0.07, 0.34, foam).pop();
  }
  // The ruff: foam claws curling up and out from the shoulders, the great wave's own fingers.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2,
      big = i % 3 === 0 ? 1.3 : 1;
    body.push().rotY(a).at(0.52, 0.66, 0).rotZ(0.5);
    body.box(0.11 * big, 0, 0, 0.22 * big, 0.11, 0.2, foam);
    body
      .at(0.22 * big, 0, 0)
      .rotZ(0.7)
      .box(0.08 * big, 0, 0, 0.17 * big, 0.08, 0.14, foam);
    body
      .at(0.17 * big, 0, 0)
      .rotZ(0.8)
      .box(0.05 * big, 0, 0, 0.1 * big, 0.05, 0.08, paper);
    body.pop();
  }

  // The head: a tall bald dome with a wiped highlight, and eyes too big for it.
  head.cyl(0, 0, 0, 0.46, 0.6, 0.24, DEEP, 12);
  head.dome(0, 0.24, 0, 0.6, DEEP, 12, 5, 1.4);
  for (const s of [-1, 1]) {
    // Set wide (about 60 degrees off the nose) so that at least one eye shows from the fixed camera.
    head
      .push()
      .rotY(s * 0.66)
      .at(0, 0.44, 0.5);
    head.sphere(0, 0, 0, 0.34, foam, 10);
    head.sphere(0, 0, 0.08, 0.31, paper, 10);
    head.sphere(0, -0.02, 0.35, 0.1, ink, 6);
    head.pop();
  }
  // A thin pale mouth line, slightly open, low on the face.
  head.push().at(0, 0.12, 0.55).box(0, 0, 0, 0.3, 0.035, 0.06, foam).pop();

  // Arms: a long upper reach, then a broad three-fingered hand. Built hanging down from the shoulder pivot.
  const arm = (g: Geo) => {
    g.sphere(0, 0, 0, 0.24, DEEP_LIGHT, 8);
    g.cyl(0, -0.75, 0, 0.14, 0.2, 0.75, DEEP, 8);
    g.cyl(0, -1.25, 0, 0.2, 0.14, 0.5, DEEP, 8);
    g.box(0, -1.5, 0, 0.5, 0.26, 0.42, DEEP_LIGHT);
    for (const f of [-0.17, 0, 0.17])
      g.box(f, -1.72, 0.04, 0.13, 0.24, 0.3, DEEP).box(f, -1.76, 0.04, 0.09, 0.05, 0.2, foam);
    // Drips.
    g.box(0.12, -1.0, 0.16, 0.03, 0.2, 0.03, foam).box(-0.1, -0.5, 0.17, 0.03, 0.16, 0.03, foam);
  };
  arm(armL);
  arm(armR);

  const X = WADE_OFFSET;
  let look = 0;
  return {
    parts: {
      body: { geo: body, x: X, y: 0, z: 0 },
      head: { geo: head, x: X, y: 0.95 * K, z: 0 },
      armL: { geo: armL, x: X + 0.72 * K, y: 0.95 * K, z: 0.05 },
      armR: { geo: armR, x: X - 0.72 * K, y: 0.95 * K, z: 0.05 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: a slow swell through the whole figure. Capsize: the pier-side arm rises overhead, then falls.
      look += 1 / 60;
      p.body!.position.y = s * 0.05;
      p.head!.position.y = 0.95 * K + s * 0.07;
      p.head!.rotation.z = c * 0.04;
      // He watches the viewer. The fixed camera looks from the +x, +z corner, so whatever way the body is
      // wading, the head turns against it until the lantern eyes face that corner, with a slow weary sway.
      const heading = (p.head as unknown as { parent?: { rotation: { y: number } } }).parent?.rotation.y ?? 0;
      let turn = Math.PI / 4 - heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      p.head!.rotation.y = turn + Math.sin(look * 0.45) * 0.45 * (1 - windup);
      p.armL!.position.y = 0.95 * K + s * 0.05;
      p.armR!.position.y = 0.95 * K + s * 0.05;
      p.armL!.rotation.z = 0.2 + c * 0.05 + windup * 0.5;
      p.armL!.rotation.x = s * 0.1;
      p.armR!.rotation.z = -0.2 - c * 0.05 - windup * 2.5;
      p.armR!.rotation.x = -s * 0.1 - windup * 0.3;
    },
  };
};
