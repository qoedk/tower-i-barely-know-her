import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Nian: a four-legged beast that is mostly head. Signature features, readable at game zoom: one great
 * pale horn, bulging round eyes under angry brows, a hinged jaw full of tusks, and a spiked lacquer mane
 * like a sunburst behind the face. Idle: the head sways and the jaw works. Wind-up: it rears its head and roars.
 */
registerBoss('nian', (pal, big) => {
  const k = big ? 1.12 : 0.7;
  const hide = pal.enemyTrim,
    clay = pal.enemy,
    pale = pal.colors.paper ?? pal.path,
    red = pal.colors.lacquer ?? pal.accent;
  const body = new Geo(),
    legsF = new Geo(),
    legsB = new Geo(),
    head = new Geo(),
    jaw = new Geo(),
    tail = new Geo();

  body.box(0, 0.5 * k, -0.1 * k, 0.86 * k, 0.62 * k, 1.3 * k, hide);
  body.box(0, 0.5 * k, -0.1 * k, 0.9 * k, 0.16 * k, 1.34 * k, clay);
  // A ridge of lacquer plates down the spine.
  for (let i = 0; i < 5; i++)
    body.pyramid(0, 1.12 * k, (0.4 - i * 0.26) * k, 0.2 * k, (0.3 - i * 0.03) * k, 0.24 * k, red);
  // Scales: pale chevrons on the flanks.
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1])
      body.box(s * 0.435 * k, 0.78 * k, (0.35 - i * 0.3) * k, 0.02 * k, 0.12 * k, 0.16 * k, clay);

  for (const g of [legsF, legsB])
    for (const s of [-1, 1]) {
      g.box(s * 0.36 * k, -0.56 * k, 0, 0.28 * k, 0.56 * k, 0.32 * k, hide);
      g.box(s * 0.36 * k, -0.62 * k, 0.06 * k, 0.36 * k, 0.14 * k, 0.46 * k, clay);
      for (let c = -1; c <= 1; c++)
        g.pyramid(s * 0.36 * k + c * 0.11 * k, -0.62 * k, 0.33 * k, 0.08 * k, 0.1 * k, 0.12 * k, pale);
    }

  // The mane: a sunburst of spikes behind the face.
  for (let i = 0; i < 11; i++) {
    const a = -2.2 + (i / 10) * 4.4;
    head
      .push()
      .at(0, 0.1 * k, -0.22 * k)
      .rotZ(a)
      .cone(0, 0.42 * k, 0, 0.17 * k, (i % 2 ? 0.44 : 0.56) * k, red, 5)
      .pop();
  }
  head.box(0, -0.32 * k, 0.12 * k, 1.04 * k, 0.78 * k, 0.76 * k, hide);
  head.dome(0, 0.46 * k, 0.12 * k, 0.5 * k, hide, 8, 2, 0.5);
  // Eyes: big pale globes with dark pupils, under slanted brows.
  for (const s of [-1, 1]) {
    head.sphere(s * 0.27 * k, 0.16 * k, 0.5 * k, 0.17 * k, pale, 8);
    head.sphere(s * 0.27 * k, 0.15 * k, 0.63 * k, 0.075 * k, hide, 6);
    head
      .push()
      .at(s * 0.27 * k, 0.36 * k, 0.52 * k)
      .rotZ(-s * 0.45)
      .box(0, 0, 0, 0.34 * k, 0.09 * k, 0.14 * k, red)
      .pop();
  }
  // The horn, the first thing you see.
  head.cone(0, 0.5 * k, 0.3 * k, 0.17 * k, 0.78 * k, pale, 6);
  head.cyl(0, 0.46 * k, 0.3 * k, 0.21 * k, 0.19 * k, 0.1 * k, red, 6);
  // Snout, nostrils and the upper fangs.
  head.box(0, -0.26 * k, 0.56 * k, 0.5 * k, 0.3 * k, 0.16 * k, clay);
  head
    .box(-0.11 * k, -0.08 * k, 0.645 * k, 0.07 * k, 0.07 * k, 0.02 * k, hide)
    .box(0.11 * k, -0.08 * k, 0.645 * k, 0.07 * k, 0.07 * k, 0.02 * k, hide);
  for (const x of [-0.36, -0.14, 0.14, 0.36])
    head
      .push()
      .at(x * k, -0.3 * k, 0.5 * k)
      .rotX(Math.PI)
      .cone(0, 0, 0, 0.07 * k, (Math.abs(x) > 0.2 ? 0.3 : 0.18) * k, pale, 5)
      .pop();
  // Ears.
  for (const s of [-1, 1]) head.pyramid(s * 0.5 * k, 0.36 * k, 0.1 * k, 0.16 * k, 0.26 * k, 0.2 * k, clay);

  jaw.box(0, -0.2 * k, 0.26 * k, 0.9 * k, 0.2 * k, 0.72 * k, hide);
  jaw.box(0, -0.02 * k, 0.26 * k, 0.6 * k, 0.03 * k, 0.5 * k, red);
  for (const s of [-1, 1]) jaw.cone(s * 0.36 * k, 0, 0.52 * k, 0.09 * k, 0.4 * k, pale, 5);
  for (const x of [-0.16, 0, 0.16]) jaw.cone(x * k, 0, 0.56 * k, 0.05 * k, 0.14 * k, pale, 5);
  // A little beard tuft.
  jaw
    .push()
    .at(0, -0.2 * k, 0.5 * k)
    .rotX(Math.PI)
    .cone(0, 0, 0, 0.14 * k, 0.3 * k, red, 5)
    .pop();

  tail.cyl(0, 0, 0, 0.1 * k, 0.07 * k, 0.5 * k, hide, 6);
  tail.sphere(0, 0.62 * k, 0, 0.2 * k, red, 6);
  for (let i = 0; i < 5; i++)
    tail
      .push()
      .at(0, 0.62 * k, 0)
      .rotZ(-1 + i * 0.5)
      .cone(0, 0.12 * k, 0, 0.08 * k, 0.26 * k, red, 4)
      .pop();

  const HY = 1.12 * k,
    HZ = 0.72 * k,
    JY = 0.74 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      legsF: { geo: legsF, x: 0, y: 0.62 * k, z: 0.32 * k },
      legsB: { geo: legsB, x: 0, y: 0.62 * k, z: -0.5 * k },
      tail: { geo: tail, x: 0, y: 1.0 * k, z: -0.74 * k },
      jaw: { geo: jaw, x: 0, y: JY, z: HZ },
      head: { geo: head, x: 0, y: HY, z: HZ },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup;
      p.head!.position.y = HY + s * 0.03 * k + w * 0.22 * k;
      p.head!.rotation.z = s * 0.1 * (1 - w);
      p.head!.rotation.x = -w * 0.55;
      p.jaw!.position.y = JY + s * 0.03 * k + w * 0.1 * k;
      p.jaw!.rotation.x = 0.1 + (Math.sin(a * 2) * 0.5 + 0.5) * 0.14 + w * 0.6;
      p.jaw!.rotation.z = p.head!.rotation.z;
      p.legsF!.rotation.x = s * 0.22 - w * 0.3;
      p.legsB!.rotation.x = -s * 0.22;
      p.body!.rotation.x = -w * 0.12;
      p.tail!.rotation.x = -0.7 + Math.sin(a + 1) * 0.2;
      p.tail!.rotation.z = Math.sin(a * 2) * 0.3;
    },
  };
});
