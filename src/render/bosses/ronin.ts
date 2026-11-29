import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Masked Ronin: a wandering spirit in an empty cloak, not a man. Signature features, readable at game
 * zoom: an enormous straw hat with two red horns through the brim, a white mask with a fanged red grin,
 * and a wisp of smoke where legs should be. Idle: he drifts and bobs. Wind-up: both blades cross in a guard.
 */
registerBoss('ronin', (pal, big) => {
  const k = big ? 1.7 : 1.3;
  const cloth = pal.enemy,
    red = pal.enemyTrim,
    bone = pal.colors.plaster ?? pal.high,
    dark = pal.colors.charcoal ?? pal.cliff,
    straw = pal.colors.peach ?? pal.ground;
  const wisp = new Geo(),
    cloak = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // No legs: the cloak thins into a curling tail of smoke.
  wisp.cyl(0, 0.3 * k, 0, 0.16 * k, 0.3 * k, 0.3 * k, cloth, 7);
  wisp.cyl(0.03 * k, 0.12 * k, -0.04 * k, 0.07 * k, 0.16 * k, 0.18 * k, cloth, 6);
  wisp.cone(0.1 * k, 0.12 * k, -0.1 * k, 0.07 * k, -0.12 * k, cloth, 5);
  wisp
    .sphere(-0.2 * k, 0.12 * k, 0.1 * k, 0.05 * k, cloth, 5)
    .sphere(0.22 * k, 0.2 * k, -0.16 * k, 0.04 * k, cloth, 5);

  cloak.cyl(0, 0, 0, 0.36 * k, 0.24 * k, 0.52 * k, cloth, 7);
  // Ragged hem.
  for (let i = 0; i < 7; i++)
    cloak
      .push()
      .rotY((i / 7) * Math.PI * 2)
      .at(0.3 * k, 0, 0)
      .rotX(Math.PI)
      .pyramid(0, 0, 0, 0.16 * k, 0.16 * k, 0.1 * k, cloth)
      .pop();
  cloak.cyl(0, 0.16 * k, 0, 0.345 * k, 0.33 * k, 0.07 * k, red, 7);
  // A straw rain cape over the shoulders.
  cloak.cyl(0, 0.4 * k, 0, 0.4 * k, 0.16 * k, 0.2 * k, dark, 8);
  cloak.cyl(0, 0.36 * k, 0, 0.42 * k, 0.4 * k, 0.05 * k, red, 8);

  // The mask (face on +z): white, slit-eyed, grinning. It juts well forward of the hat so it shows from above.
  const F = 0.2 * k;
  head.box(0, -0.06 * k, 0.04 * k, 0.44 * k, 0.46 * k, 0.32 * k, bone);
  for (const s of [-1, 1]) {
    head
      .push()
      .at(s * 0.11 * k, 0.2 * k, F + 0.005)
      .rotZ(s * 0.4)
      .box(0, 0, 0, 0.2 * k, 0.11 * k, 0.03 * k, cloth)
      .pop();
    head
      .push()
      .at(s * 0.12 * k, 0.33 * k, F + 0.005)
      .rotZ(s * 0.4)
      .box(0, 0, 0, 0.22 * k, 0.05 * k, 0.03 * k, red)
      .pop();
    // Horns, sweeping up and out from the brow, clear of the brim.
    head
      .push()
      .at(s * 0.17 * k, 0.34 * k, 0.12 * k)
      .rotZ(-s * 0.5)
      .rotX(0.5)
      .cone(0, 0, 0, 0.12 * k, 0.95 * k, red, 6)
      .pop();
    head.box(s * 0.15 * k, -0.02 * k, F + 0.01, 0.05 * k, 0.11 * k, 0.02 * k, bone);
  }
  head.box(0, -0.03 * k, F + 0.005, 0.36 * k, 0.13 * k, 0.03 * k, red);
  for (const x of [-0.1, 0, 0.1]) head.box(x * k, 0.02 * k, F + 0.02, 0.05 * k, 0.08 * k, 0.03 * k, bone);
  head.pyramid(0, 0.1 * k, F + 0.03 * k, 0.07 * k, 0.1 * k, 0.06 * k, bone);
  // The hat: a shallow straw cone worn on the back of the head. It is kept narrower than the shoulders'
  // cape and only slightly tipped, so that from the fixed camera the mask and both horns stay in view
  // whichever way he is drifting (a wide, steeply tipped brim hid the whole figure from above).
  head
    .push()
    .at(0, 0.4 * k, -0.16 * k)
    .rotX(-0.45);
  head.cyl(0, 0, 0, 0.33 * k, 0.05 * k, 0.2 * k, straw, 10);
  head.cyl(0, -0.03 * k, 0, 0.35 * k, 0.33 * k, 0.04 * k, dark, 10);
  head.cyl(0, 0.21 * k, 0, 0.06 * k, 0.04 * k, 0.06 * k, dark, 6);
  head.pop();
  head.box(0, 0.12 * k, -0.13 * k, 0.2 * k, 0.07 * k, 0.03 * k, red);
  // The mask's cheeks wrap round the sides of the head, so a three-quarter view still shows a face.
  for (const s of [-1, 1]) {
    head.box(s * 0.225 * k, 0.16 * k, 0.1 * k, 0.02 * k, 0.1 * k, 0.12 * k, cloth);
    head.box(s * 0.225 * k, 0.0 * k, 0.12 * k, 0.02 * k, 0.1 * k, 0.14 * k, red);
  }

  for (const [g, s] of [
    [armL, -1],
    [armR, 1],
  ] as const) {
    g.box(0, -0.34 * k, 0.04 * k, 0.16 * k, 0.36 * k, 0.2 * k, cloth);
    g.box(0, -0.36 * k, 0.2 * k, 0.07 * k, 0.07 * k, 0.16 * k, dark);
    g.box(0, -0.37 * k, 0.29 * k, 0.14 * k, 0.1 * k, 0.03 * k, red);
    // The blade points forward; the left one is shorter.
    const len = (s > 0 ? 1.0 : 0.62) * k;
    g.box(0, -0.345 * k, 0.3 * k + len / 2, 0.035 * k, 0.05 * k, len, bone);
  }

  const C = 0.6 * k,
    H = 1.16 * k,
    A = 1.08 * k,
    AX = 0.37 * k;
  return {
    parts: {
      wisp: { geo: wisp, x: 0, y: 0, z: 0 },
      cloak: { geo: cloak, x: 0, y: C, z: 0 },
      head: { geo: head, x: 0, y: H, z: 0.03 * k },
      armL: { geo: armL, x: -AX, y: A, z: 0 },
      armR: { geo: armR, x: AX, y: A, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup);
      const bob = s * 0.05 * k;
      p.wisp!.rotation.y = a;
      p.wisp!.position.y = bob * 0.5;
      p.cloak!.position.y = C + bob;
      p.cloak!.rotation.z = Math.sin(a + 0.6) * 0.04;
      p.head!.position.y = H + bob - w * 0.06 * k;
      p.head!.rotation.y = Math.sin(a + 1.2) * 0.5 * (1 - w);
      p.head!.rotation.x = w * 0.18;
      // Guard: the long blade rises across the mask, the short one crosses beneath it.
      p.armR!.position.y = A + bob;
      p.armL!.position.y = A + bob;
      p.armR!.rotation.x = 0.5 + s * 0.05 - w * 1.5;
      p.armR!.rotation.y = -w * 1.15;
      p.armR!.rotation.z = w * 0.5;
      p.armL!.rotation.x = 0.6 - s * 0.05 - w * 1.0;
      p.armL!.rotation.y = w * 1.2;
    },
  };
});
