import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Dragon of the Gate: the other animal in the gate's rows, a creature of the ancient pantheon put together
 * from four. Signature features, readable at game zoom: a pale scaled body, long and low; a snake's neck held
 * upright with a small horned head and a forked tongue; a lion's heavy forepaws and an eagle's thin, taloned
 * hind legs; and a tail that stands up behind and curls over. Idle: the neck sways like a snake's and the tail
 * tip flicks. Wind-up (the long neck, and the row stepping down): the neck draws right back over its shoulders.
 */
registerBoss('gateDragon', (pal, big) => {
  // Kept under the gate's arch: horn tip at about 1.85 units.
  const k = big ? 1.45 : 1.05;
  const c = pal.colors;
  const glaze = c.glaze ?? pal.enemy, gold = c.gold ?? pal.accent, lime = c.lime ?? pal.path;
  const hide = shiftHex(lime, -0.04), under = shiftHex(lime, -0.14), claw = mixHex(gold, '#5A3A1A', 0.45), amber = shiftHex(gold, -0.08);
  const body = new Geo(), head = new Geo(), tail = new Geo();

  // The lion's forelegs: thick, with broad paws and three pale claws each.
  for (const s of [-1, 1]) {
    body.box(s * 0.17 * k, 0.07 * k, 0.3 * k, 0.14 * k, 0.36 * k, 0.16 * k, amber);
    body.box(s * 0.17 * k, 0, 0.34 * k, 0.17 * k, 0.08 * k, 0.24 * k, gold);
    for (const d of [-0.05, 0, 0.05]) body.box((s * 0.17 + d) * k, 0, 0.47 * k, 0.03 * k, 0.04 * k, 0.04 * k, lime);
  }
  // The eagle's hind legs: a feathered thigh, a thin shank bent the bird's way, three talons forward and one back.
  for (const s of [-1, 1]) {
    body.box(s * 0.17 * k, 0.26 * k, -0.34 * k, 0.13 * k, 0.22 * k, 0.2 * k, amber);
    body.push().at(s * 0.17 * k, 0.28 * k, -0.36 * k).rotX(-0.45).box(0, -0.26 * k, 0, 0.05 * k, 0.26 * k, 0.05 * k, claw).pop();
    for (const d of [-0.06, 0, 0.06]) body.box((s * 0.17 + d) * k, 0, -0.2 * k, 0.03 * k, 0.035 * k, 0.16 * k, claw);
    body.box(s * 0.17 * k, 0, -0.32 * k, 0.03 * k, 0.035 * k, 0.1 * k, claw);
  }
  // The body: long and low, paler beneath, with rows of gold scales set like bricks along each flank.
  body.box(0, 0.38 * k, 0, 0.36 * k, 0.3 * k, 0.94 * k, hide);
  body.box(0, 0.36 * k, 0, 0.3 * k, 0.04 * k, 0.9 * k, under);
  for (const s of [-1, 1])
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 6; i++)
        body.push().at(s * 0.184 * k, (0.44 + r * 0.08) * k, (-0.4 + i * 0.16 + (r % 2) * 0.08) * k).rotX(Math.PI / 4).box(0, -0.028 * k, 0, 0.012 * k, 0.056 * k, 0.056 * k, r === 1 ? amber : gold).pop();
  // A ridge of blue along the spine.
  for (let i = 0; i < 6; i++) body.box(0, 0.68 * k, (-0.38 + i * 0.15) * k, 0.06 * k, 0.05 * k, 0.09 * k, glaze);

  // The neck and head: geometry starts at the shoulders so that the whole neck swings from there.
  const neck: [number, number, number][] = [[0, 0.02, 0.15], [0.12, 0.07, 0.14], [0.24, 0.1, 0.13], [0.36, 0.11, 0.12]];
  for (const [y, z, w] of neck) {
    head.box(0, y * k, z * k, w * k, 0.13 * k, w * k, hide);
    head.box(0, (y + 0.03) * k, (z - w / 2) * k, 0.05 * k, 0.07 * k, 0.03 * k, glaze);
    head.box(0, (y + 0.05) * k, (z + w / 2) * k, w * 0.7 * k, 0.02 * k, 0.012 * k, gold);
  }
  // The head: a long flat snout, a blue eye, one straight horn and a curl behind it.
  head.box(0, 0.47 * k, 0.2 * k, 0.16 * k, 0.12 * k, 0.32 * k, hide);
  head.box(0, 0.47 * k, 0.3 * k, 0.13 * k, 0.035 * k, 0.16 * k, under);
  for (const s of [-1, 1]) head.box(s * 0.082 * k, 0.53 * k, 0.16 * k, 0.012 * k, 0.04 * k, 0.05 * k, glaze);
  head.cyl(0, 0.59 * k, 0.1 * k, 0.03 * k, 0.008 * k, 0.24 * k, gold, 5);
  head.box(0, 0.59 * k, 0.03 * k, 0.05 * k, 0.07 * k, 0.07 * k, gold);
  // The forked tongue.
  for (const s of [-1, 1]) head.push().at(0, 0.49 * k, 0.36 * k).rotY(s * 0.28).box(0, 0, 0.07 * k, 0.014 * k, 0.014 * k, 0.14 * k, glaze).pop();

  // The tail: up from the rump, back, up again, and curled over at the tip.
  tail.push().rotX(-0.5).box(0, 0, 0, 0.11 * k, 0.3 * k, 0.11 * k, hide).pop();
  tail.box(0, 0.24 * k, -0.17 * k, 0.09 * k, 0.26 * k, 0.09 * k, hide);
  tail.box(0, 0.48 * k, -0.14 * k, 0.07 * k, 0.07 * k, 0.16 * k, hide);
  tail.box(0, 0.42 * k, -0.04 * k, 0.06 * k, 0.1 * k, 0.06 * k, gold);

  const HY = 0.62 * k, HZ = 0.36 * k, TY = 0.6 * k, TZ = -0.44 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: HZ },
      tail: { geo: tail, x: 0, y: TY, z: TZ },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      p.body!.position.y = Math.abs(s) * 0.015 * k;
      p.body!.rotation.z = s * 0.02;
      p.head!.position.y = HY + Math.abs(s) * 0.015 * k + w * 0.05 * k;
      p.head!.position.z = HZ - w * 0.12 * k;
      p.head!.rotation.y = s * 0.24 * (1 - w);
      p.head!.rotation.z = Math.cos(a) * 0.06 * (1 - w);
      p.head!.rotation.x = 0.08 + Math.cos(a) * 0.04 - w * 0.75;
      p.tail!.position.y = TY + Math.abs(s) * 0.015 * k;
      p.tail!.rotation.x = Math.sin(a + 0.8) * 0.1 + w * 0.25;
      p.tail!.rotation.z = Math.cos(a) * 0.12;
    },
  };
});
