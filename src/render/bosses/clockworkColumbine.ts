import { shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Clockwork Columbine: a carnival dancer that is plainly a machine. Signature features, readable at game
 * zoom: a wide bell of a skirt in lozenges of two colours, a white half-mask under a two-horned cap with a brass
 * bell on each horn, and a great winding key standing out of her back. Idle: she sways on the spot like a figure
 * on a music box and the key creeps round. Wind-up: she stops, both arms go up, and the key spins hard.
 */
registerBoss('clockworkColumbine', (pal, big) => {
  const k = big ? 1.75 : 1.3;
  const plum = pal.enemy,
    brass = pal.enemyTrim,
    white = pal.high,
    rose = pal.colors.plaster ?? pal.ground,
    dark = pal.colors.lacquer ?? '#27303A',
    red = pal.colors.terracotta ?? pal.cliff;
  const skirt = new Geo(),
    body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    key = new Geo();

  // The skirt: a bell on a brass hoop, its panels alternately plum and rose, each with a lozenge of the other.
  const N = 8;
  skirt.cyl(0, 0, 0, 0.5 * k, 0.5 * k, 0.05 * k, brass, N);
  skirt.cyl(0, 0.05 * k, 0, 0.48 * k, 0.17 * k, 0.6 * k, plum, N);
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2;
    skirt.push().rotY(a).at(0.335 * k, 0.33 * k, 0).rotZ(0.48);
    if (i % 2) skirt.box(0, -0.25 * k, 0, 0.02 * k, 0.52 * k, 0.24 * k, rose);
    skirt.push().rotX(Math.PI / 4).box(0.012 * k, -0.07 * k, 0, 0.02 * k, 0.14 * k, 0.14 * k, i % 2 ? plum : brass).pop();
    skirt.pop();
  }
  skirt.cyl(0, 0.63 * k, 0, 0.19 * k, 0.15 * k, 0.05 * k, brass, N);

  // The bodice: narrow, laced with brass, with a ruff at the neck.
  body.cyl(0, 0, 0, 0.15 * k, 0.2 * k, 0.3 * k, dark, 8);
  body.box(0, 0.04 * k, 0.17 * k, 0.05 * k, 0.24 * k, 0.03 * k, brass);
  body.cyl(0, 0.3 * k, 0, 0.26 * k, 0.26 * k, 0.04 * k, white, 10).cyl(0, 0.34 * k, 0, 0.2 * k, 0.2 * k, 0.03 * k, white, 10);

  // The head: a pale ball, a white half-mask with slanted dark eyes and a small beak of a nose, and the cap.
  head.sphere(0, 0.14 * k, 0, 0.16 * k, rose, 8);
  head.box(0, 0.12 * k, 0.12 * k, 0.3 * k, 0.13 * k, 0.07 * k, white);
  for (const s of [-1, 1]) {
    head
      .push()
      .at(s * 0.075 * k, 0.185 * k, 0.158 * k)
      .rotZ(s * 0.35)
      .box(0, -0.02 * k, 0, 0.09 * k, 0.04 * k, 0.01 * k, dark)
      .pop();
    // The horns of the cap sweep out and up; a bell hangs on each.
    head
      .push()
      .at(s * 0.08 * k, 0.26 * k, 0)
      .rotZ(-s * 0.85)
      .cone(0, 0, 0, 0.1 * k, 0.4 * k, s > 0 ? plum : red, 6)
      .sphere(0, 0.42 * k, 0, 0.05 * k, brass, 6)
      .pop();
    head.box(s * 0.165 * k, 0.1 * k, 0.03 * k, 0.02 * k, 0.12 * k, 0.16 * k, white);
  }
  head.pyramid(0, 0.1 * k, 0.17 * k, 0.05 * k, 0.07 * k, 0.09 * k, white);
  head.cyl(0, 0.24 * k, 0, 0.17 * k, 0.13 * k, 0.07 * k, brass, 8);

  // Jointed arms that end in white gloves; each holds a closed fan.
  for (const [g, s] of [
    [armL, -1],
    [armR, 1],
  ] as const) {
    g.sphere(0, 0, 0, 0.07 * k, brass, 6);
    g.box(0, -0.26 * k, 0, 0.07 * k, 0.24 * k, 0.07 * k, plum).sphere(0, -0.28 * k, 0, 0.05 * k, brass, 6);
    g.box(0, -0.5 * k, 0.02 * k, 0.065 * k, 0.22 * k, 0.065 * k, plum).sphere(0, -0.53 * k, 0.03 * k, 0.055 * k, white, 6);
    g.push()
      .at(0, -0.53 * k, 0.06 * k)
      .rotX(1.2)
      .rotZ(s * 0.3)
      .box(0, 0, 0, 0.14 * k, 0.26 * k, 0.02 * k, s > 0 ? red : white)
      .pop();
  }

  // The key: a shaft out of her back and a two-lobed bow, big enough to see from anywhere.
  key.push().rotX(Math.PI / 2);
  key.cyl(0, -0.3 * k, 0, 0.035 * k, 0.035 * k, 0.3 * k, shiftHex(brass, -0.12), 6);
  key.pop();
  for (const s of [-1, 1]) {
    key.box(s * 0.15 * k, -0.11 * k, -0.3 * k, 0.24 * k, 0.05 * k, 0.05 * k, brass).box(s * 0.15 * k, 0.06 * k, -0.3 * k, 0.24 * k, 0.05 * k, 0.05 * k, brass);
    key.box(s * 0.27 * k, -0.11 * k, -0.3 * k, 0.05 * k, 0.22 * k, 0.05 * k, brass).box(s * 0.035 * k, -0.11 * k, -0.3 * k, 0.05 * k, 0.22 * k, 0.05 * k, brass);
  }

  const B = 0.66 * k,
    H = 1.02 * k,
    A = 0.94 * k,
    AX = 0.24 * k;
  let turn = 0;
  return {
    parts: {
      skirt: { geo: skirt, x: 0, y: 0, z: 0 },
      body: { geo: body, x: 0, y: B, z: 0 },
      head: { geo: head, x: 0, y: H, z: 0 },
      armL: { geo: armL, x: -AX, y: A, z: 0 },
      armR: { geo: armR, x: AX, y: A, z: 0 },
      key: { geo: key, x: 0, y: 0.84 * k, z: -0.1 * k },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup);
      // The key creeps while she walks and whirls while she winds; it never jumps when the idle loop wraps.
      turn += 0.012 + w * 0.32;
      p.key!.rotation.z = turn;
      const sway = s * 0.07 * (1 - w);
      p.skirt!.rotation.y = Math.sin(a) * 0.35 * (1 - w);
      p.body!.rotation.z = sway;
      p.body!.position.y = B - w * 0.03 * k;
      p.head!.rotation.z = sway * 1.6 + w * 0.22;
      p.head!.position.x = -sway * 0.3 * k;
      p.head!.position.y = H - w * 0.05 * k;
      // Arms: out like a dancer's, one up and one down, changing with the sway; both straight up to wind.
      p.armL!.rotation.z = -0.9 - s * 0.5 - w * 1.9;
      p.armR!.rotation.z = 0.9 - s * 0.5 + w * 1.9;
      p.armL!.rotation.x = -0.2;
      p.armR!.rotation.x = -0.2;
    },
  };
});
