import { shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Gate Bull: one of the bulls from the gate's rows, stepped down from the glazed brick and still made of it.
 * Signature features, readable at game zoom: a long, level back in blue glaze laid in courses (pale joints every
 * few fingers, as on the wall), a heavy shoulder hump, two gold horns that sweep forward and up, gold hooves and
 * a gold tuft to the tail. Idle: an even plod, the head nodding and the tail swinging. Wind-up (the toss): he
 * leans back and his head goes right down, horns level with the road.
 */
registerBoss('gateBull', (pal, big) => {
  const k = big ? 1.5 : 1.15;
  const c = pal.colors;
  const glaze = c.glaze ?? pal.enemy, gold = c.gold ?? pal.accent, lime = c.lime ?? pal.path;
  const deep = shiftHex(glaze, -0.08), pale = shiftHex(glaze, 0.1);
  const body = new Geo(), head = new Geo(), tail = new Geo();

  // Four straight legs, the near pair a little forward as in the relief, each on a gold hoof.
  for (const [x, z] of [[-0.17, 0.36], [0.17, 0.3], [-0.17, -0.3], [0.17, -0.36]] as const) {
    body.box(x * k, 0.07 * k, z * k, 0.13 * k, 0.4 * k, 0.15 * k, deep);
    body.box(x * k, 0, z * k, 0.15 * k, 0.07 * k, 0.18 * k, gold);
  }
  // The barrel, level along the back, and the hump over the shoulders.
  body.box(0, 0.44 * k, 0, 0.46 * k, 0.4 * k, 0.96 * k, glaze);
  body.box(0, 0.84 * k, 0.24 * k, 0.4 * k, 0.12 * k, 0.4 * k, glaze);
  body.box(0, 0.84 * k, -0.2 * k, 0.36 * k, 0.05 * k, 0.5 * k, pale);
  // Brick courses: pale joints along both flanks and across the chest, so it reads as something built.
  for (const s of [-1, 1]) {
    for (let i = 1; i < 4; i++) body.box(s * 0.232 * k, (0.44 + i * 0.1) * k, 0, 0.012 * k, 0.014 * k, 0.96 * k, lime);
    for (let j = 0; j < 5; j++) body.box(s * 0.232 * k, (0.44 + (j % 2 ? 0.1 : 0.2)) * k, (-0.38 + j * 0.19) * k, 0.012 * k, 0.1 * k, 0.014 * k, lime);
  }
  // A gold line along the spine and a gold band round the belly, as the glaziers picked the animals out.
  body.box(0, 0.89 * k, -0.2 * k, 0.07 * k, 0.014 * k, 0.5 * k, gold);
  body.box(0, 0.44 * k, 0.02 * k, 0.48 * k, 0.05 * k, 0.1 * k, gold);

  // The head on a thick short neck: geometry starts at the shoulder so that it swings from there.
  head.push().rotX(0.5).box(0, -0.06 * k, 0.12 * k, 0.3 * k, 0.3 * k, 0.34 * k, glaze).pop();
  head.box(0, -0.2 * k, 0.34 * k, 0.26 * k, 0.26 * k, 0.3 * k, glaze);
  head.box(0, -0.22 * k, 0.52 * k, 0.2 * k, 0.16 * k, 0.12 * k, lime);
  head.box(0, -0.16 * k, 0.585 * k, 0.12 * k, 0.03 * k, 0.012 * k, deep);
  for (const s of [-1, 1]) {
    // An eye, an ear and a horn each side: the horn out, then forward and up to a point.
    head.box(s * 0.135 * k, -0.08 * k, 0.4 * k, 0.012 * k, 0.05 * k, 0.07 * k, lime);
    head.box(s * 0.18 * k, 0.0, 0.26 * k, 0.1 * k, 0.05 * k, 0.07 * k, deep);
    head.box(s * 0.17 * k, 0.05 * k, 0.34 * k, 0.12 * k, 0.07 * k, 0.07 * k, gold);
    head.push().at(s * 0.22 * k, 0.07 * k, 0.36 * k).rotX(0.9).cyl(0, 0, 0, 0.04 * k, 0.012 * k, 0.34 * k, gold, 5).pop();
  }
  // A curled forelock between the horns.
  head.box(0, 0.06 * k, 0.36 * k, 0.12 * k, 0.07 * k, 0.1 * k, gold);

  // The tail: a thin rod hanging from the rump with a gold tuft.
  tail.box(0, -0.42 * k, 0, 0.04 * k, 0.42 * k, 0.04 * k, deep);
  tail.box(0, -0.56 * k, 0, 0.09 * k, 0.15 * k, 0.09 * k, gold);

  const HY = 0.86 * k, HZ = 0.42 * k, TY = 0.82 * k, TZ = -0.5 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      tail: { geo: tail, x: 0, y: TY, z: TZ },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      p.body!.position.y = Math.abs(s) * 0.02 * k;
      p.body!.rotation.x = -w * 0.1;
      p.body!.position.z = -w * 0.08 * k;
      p.head!.position.y = HY + Math.abs(Math.cos(a)) * 0.02 * k - w * 0.16 * k;
      p.head!.position.z = HZ - w * 0.06 * k;
      p.head!.rotation.x = 0.06 + s * 0.05 + w * 0.85;
      p.head!.rotation.y = Math.sin(a + 1.2) * 0.07 * (1 - w);
      p.tail!.position.y = TY + Math.abs(s) * 0.02 * k;
      p.tail!.rotation.z = s * 0.35;
      p.tail!.rotation.x = -0.15 - w * 0.9;
    },
  };
});
