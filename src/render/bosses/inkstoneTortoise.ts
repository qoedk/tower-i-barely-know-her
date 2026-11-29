import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Inkstone Tortoise: a mountain tortoise of grey stone with a scholar's inkstone strapped to its shell, brim
 * full. Signature features, readable at game zoom: the long neck and blunt head with two pale eyes, held well
 * out in front, and the slab on its back with a black pool in it. Idle: it plods, the head swinging slowly
 * from side to side and the ink slopping. Wind-up (the spill): it rears its head back and the slab tips forward.
 */
registerBoss('inkstoneTortoise', (pal, big) => {
  const k = big ? 1.5 : 1.15;
  const c = pal.colors;
  const ink = c.ink ?? pal.enemy, stone = c.mid ?? pal.cliff, dark = c.dark ?? pal.enemy, pale = c.pale ?? pal.high, moss = c.green ?? pal.cliff, paper = c.paper ?? pal.path;
  const body = new Geo(), head = new Geo(), slab = new Geo();

  // Four stub legs and a low domed shell ringed with a darker rim.
  for (const [x, z] of [[-0.34, 0.3], [0.34, 0.3], [-0.34, -0.3], [0.34, -0.3]] as const)
    body.box(x * k, 0, z * k, 0.2 * k, 0.24 * k, 0.24 * k, dark).box(x * k, 0, (z + (z > 0 ? 0.1 : -0.06)) * k, 0.22 * k, 0.06 * k, 0.14 * k, pale);
  body.cyl(0, 0.2 * k, 0, 0.56 * k, 0.6 * k, 0.12 * k, dark, 8);
  body.dome(0, 0.32 * k, 0, 0.56 * k, stone, 8, 3, 0.62);
  // Moss in the seams, and a stub of a tail.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    body.box(Math.cos(a) * 0.36 * k, 0.5 * k, Math.sin(a) * 0.36 * k, 0.14 * k, 0.05 * k, 0.14 * k, moss);
  }
  body.pyramid(0, 0.22 * k, -0.62 * k, 0.12 * k, 0.1 * k, 0.2 * k, dark);

  // The head on its long neck: geometry starts at the shoulder so it swings from there.
  head.box(0, -0.04 * k, 0.18 * k, 0.18 * k, 0.16 * k, 0.4 * k, pale);
  head.box(0, -0.02 * k, 0.5 * k, 0.3 * k, 0.24 * k, 0.32 * k, stone);
  head.box(0, 0.22 * k, 0.46 * k, 0.32 * k, 0.05 * k, 0.26 * k, dark);
  for (const s of [-1, 1]) head.box(s * 0.11 * k, 0.1 * k, 0.665 * k, 0.07 * k, 0.07 * k, 0.012, paper).box(s * 0.11 * k, 0.11 * k, 0.672 * k, 0.03 * k, 0.04 * k, 0.012, ink);
  head.box(0, 0 * k, 0.665 * k, 0.2 * k, 0.025 * k, 0.012, ink);

  // The inkstone: a slab with a raised rim, a black pool, and the ink stick lying across one corner.
  slab.box(0, 0, 0, 0.62 * k, 0.1 * k, 0.78 * k, dark);
  slab.box(0, 0.1 * k, 0, 0.5 * k, 0.012 * k, 0.66 * k, ink);
  for (const s of [-1, 1]) slab.box(s * 0.28 * k, 0.1 * k, 0, 0.06 * k, 0.05 * k, 0.78 * k, dark);
  slab.box(0, 0.1 * k, -0.36 * k, 0.62 * k, 0.05 * k, 0.06 * k, dark).box(0, 0.1 * k, 0.36 * k, 0.62 * k, 0.03 * k, 0.06 * k, dark);
  slab.push().at(0.12 * k, 0.15 * k, -0.2 * k).rotY(0.6).box(0, 0, 0, 0.07 * k, 0.05 * k, 0.3 * k, ink).pop();

  const HY = 0.3 * k, HZ = 0.5 * k, SY = 0.64 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      slab: { geo: slab, x: 0, y: SY, z: -0.04 * k },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      p.body!.rotation.z = s * 0.03;
      p.head!.rotation.y = s * 0.28 * (1 - w);
      p.head!.rotation.x = -0.1 - Math.abs(s) * 0.05 - w * 0.7;
      p.head!.position.y = HY + w * 0.1 * k;
      p.slab!.rotation.z = s * 0.04;
      p.slab!.rotation.x = w * 0.75;
      p.slab!.position.y = SY + w * 0.12 * k;
    },
  };
});
