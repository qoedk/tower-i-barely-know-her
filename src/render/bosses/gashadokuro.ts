import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Gashadokuro: a giant skeleton hauling itself along from the ribs up. Signature features, readable at game
 * zoom: a skull as wide as its ribcage with two huge dark sockets and a chattering toothed jaw, an open
 * ribcage you can see through, and arms twice too long ending in claws. Wind-up and bone pile: it falls
 * apart into a heap.
 */
registerBoss('gashadokuro', (pal, big) => {
  const k = big ? 1.1 : 0.7;
  const bone = pal.colors.plaster ?? pal.high,
    dark = pal.enemy,
    red = pal.enemyTrim,
    shade = pal.cliff;
  const spine = new Geo(),
    ribs = new Geo(),
    skull = new Geo(),
    jaw = new Geo(),
    armL = new Geo(),
    armR = new Geo();

  // Half-buried pelvis, a litter of loose bones, and the spine.
  spine
    .box(0, 0, 0, 0.9 * k, 0.16 * k, 0.5 * k, bone)
    .box(-0.42 * k, 0.1 * k, 0, 0.2 * k, 0.3 * k, 0.4 * k, bone)
    .box(0.42 * k, 0.1 * k, 0, 0.2 * k, 0.3 * k, 0.4 * k, bone);
  for (let i = 0; i < 6; i++)
    spine.box(0, (0.16 + i * 0.17) * k, -0.05 * k, 0.2 * k, 0.12 * k, 0.2 * k, i % 2 ? bone : shade);
  spine
    .sphere(0.62 * k, 0.1 * k, 0.3 * k, 0.11 * k, bone, 6)
    .box(-0.66 * k, 0, 0.32 * k, 0.4 * k, 0.07 * k, 0.07 * k, bone)
    .box(0.3 * k, 0, -0.4 * k, 0.07 * k, 0.07 * k, 0.4 * k, bone);

  // Ribcage: four open hoops round a dark hollow, a sternum, and wide collar bones.
  ribs.box(0, 0.02 * k, -0.02 * k, 0.56 * k, 0.6 * k, 0.3 * k, dark);
  for (let i = 0; i < 4; i++) {
    const y = (0.04 + i * 0.16) * k,
      wd = (0.5 - Math.abs(i - 2) * 0.03) * k;
    for (const s of [-1, 1]) {
      ribs.box(s * wd, y, 0, 0.09 * k, 0.08 * k, 0.6 * k, bone);
      ribs.box(s * (wd / 2 + 0.06 * k), y, 0.3 * k, wd - 0.1 * k, 0.08 * k, 0.09 * k, bone);
    }
  }
  ribs.box(0, 0.04 * k, 0.32 * k, 0.1 * k, 0.6 * k, 0.08 * k, bone);
  ribs.box(0, 0.68 * k, 0, 1.5 * k, 0.12 * k, 0.16 * k, bone);
  for (const s of [-1, 1]) ribs.sphere(s * 0.78 * k, 0.74 * k, 0, 0.15 * k, bone, 6);
  ribs.box(0, 0.78 * k, -0.04 * k, 0.2 * k, 0.2 * k, 0.2 * k, shade);

  // The skull (face on +z).
  skull.box(0, 0, 0, 0.96 * k, 0.56 * k, 0.86 * k, bone);
  skull.dome(0, 0.56 * k, 0, 0.5 * k, bone, 8, 3, 0.62);
  for (const s of [-1, 1]) {
    skull.box(s * 0.23 * k, 0.2 * k, 0.432 * k, 0.3 * k, 0.3 * k, 0.03 * k, dark);
    skull.box(s * 0.23 * k, 0.3 * k, 0.45 * k, 0.09 * k, 0.09 * k, 0.03 * k, red);
    skull
      .push()
      .at(s * 0.23 * k, 0.52 * k, 0.44 * k)
      .rotZ(-s * 0.3)
      .box(0, 0, 0, 0.36 * k, 0.08 * k, 0.06 * k, bone)
      .pop();
    skull.box(s * 0.44 * k, 0.04 * k, 0.3 * k, 0.12 * k, 0.16 * k, 0.3 * k, bone);
  }
  skull.pyramid(0, 0.04 * k, 0.44 * k, 0.14 * k, 0.18 * k, 0.03 * k, dark);
  for (let i = 0; i < 6; i++)
    skull.box((-0.3 + i * 0.12) * k, -0.13 * k, 0.38 * k, 0.09 * k, 0.14 * k, 0.08 * k, bone);

  jaw.box(0, -0.2 * k, 0.4 * k, 0.8 * k, 0.16 * k, 0.12 * k, bone);
  for (const s of [-1, 1]) jaw.box(s * 0.37 * k, -0.2 * k, 0.12 * k, 0.1 * k, 0.16 * k, 0.6 * k, bone);
  for (let i = 0; i < 5; i++)
    jaw.box((-0.24 + i * 0.12) * k, -0.04 * k, 0.4 * k, 0.09 * k, 0.13 * k, 0.08 * k, bone);
  jaw.box(0, -0.18 * k, 0.1 * k, 0.64 * k, 0.04 * k, 0.5 * k, dark);

  for (const g of [armL, armR]) {
    g.box(0, -0.8 * k, 0, 0.15 * k, 0.8 * k, 0.15 * k, bone);
    g.sphere(0, -0.84 * k, 0, 0.12 * k, shade, 6);
    g.box(0, -0.92 * k, 0.42 * k, 0.13 * k, 0.13 * k, 0.84 * k, bone);
    g.box(0, -0.96 * k, 0.9 * k, 0.3 * k, 0.1 * k, 0.2 * k, bone);
    for (let f = -1; f <= 1; f++)
      g.box(f * 0.11 * k, -1.06 * k, 1.1 * k, 0.06 * k, 0.07 * k, 0.3 * k, bone).pyramid(
        f * 0.11 * k,
        -1.22 * k,
        1.22 * k,
        0.06 * k,
        0.16 * k,
        0.07 * k,
        red,
      );
  }

  const R = 1.0 * k,
    S = 1.98 * k,
    J = 1.94 * k,
    AY = 1.74 * k,
    AX = 0.8 * k;
  return {
    parts: {
      spine: { geo: spine, x: 0, y: 0, z: 0 },
      ribs: { geo: ribs, x: 0, y: R, z: 0 },
      armL: { geo: armL, x: -AX, y: AY, z: 0 },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
      jaw: { geo: jaw, x: 0, y: J, z: 0.06 * k },
      skull: { geo: skull, x: 0, y: S, z: 0.06 * k },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup),
        u = 1 - w;
      p.spine!.rotation.x = -w * 1.35;
      p.ribs!.position.y = lerp(R + s * 0.02 * k, 0.2 * k, w);
      p.ribs!.position.z = -w * 0.3 * k;
      p.ribs!.rotation.x = lerp(0.12, -1.3, w);
      p.ribs!.rotation.y = s * 0.05 * u;
      p.skull!.position.y = lerp(S + s * 0.03 * k, 0.12 * k, w);
      p.skull!.position.z = lerp(0.06 * k, 0.75 * k, w);
      p.skull!.position.x = w * 0.3 * k;
      p.skull!.rotation.z = lerp(s * 0.09, 0.5, w);
      p.skull!.rotation.x = lerp(0.1, 0.25, w);
      p.jaw!.position.y = lerp(J + s * 0.03 * k, 0.24 * k, w);
      p.jaw!.position.z = lerp(0.06 * k, 0.5 * k, w);
      p.jaw!.position.x = -w * 0.7 * k;
      // The jaw chatters four times a breath.
      p.jaw!.rotation.x = 0.1 + Math.abs(Math.sin(a * 4)) * 0.16 * u;
      p.jaw!.rotation.z = lerp(s * 0.09, -0.6, w);
      p.jaw!.rotation.y = w * 0.8;
      // Arms haul alternately, claws raking the road.
      p.armL!.position.y = lerp(AY, 1.02 * k, w);
      p.armR!.position.y = lerp(AY, 1.06 * k, w);
      p.armL!.rotation.x = lerp(-0.12 + s * 0.2, 0, w);
      p.armR!.rotation.x = lerp(-0.12 - s * 0.2, 0, w);
      p.armL!.rotation.z = lerp(-0.1, -0.2, w);
      p.armR!.rotation.z = lerp(0.1, 0.2, w);
      p.armL!.rotation.y = -w * 0.9;
      p.armR!.rotation.y = w * 1.1;
    },
  };
});
