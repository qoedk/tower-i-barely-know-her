import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Vanishing Point: a drawing instrument that learned to walk. An automaton of stacked cubes, each set at
 * an angle to the one beneath. Signature features, readable at game zoom: an open cube of beams for a head with
 * one enormous ochre eye floating inside it, and arms that end in a set-square and a pair of compasses.
 * Idle: the cubes turn slowly against one another and the eye looks about. Wind-up: both instruments are raised
 * and the head's frame spins while the eye stays fixed on the player.
 */
registerBoss('vanishingPoint', (pal, big) => {
  const k = big ? 1.75 : 1.2;
  const c = pal.colors;
  const paper = c.paper ?? pal.high, stone = c.stone ?? pal.ground, ink = c.ink ?? pal.enemy, ochre = c.ochre ?? pal.accent, slate = c.slate ?? pal.water, grey = c.pencil ?? pal.cliff;
  const legs = new Geo(), low = new Geo(), high = new Geo(), head = new Geo(), eye = new Geo(), armL = new Geo(), armR = new Geo();

  // Legs: two short flights of steps, which is how it gets about.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) legs.box(s * 0.17 * k, i * 0.1 * k, (0.08 - i * 0.06) * k, 0.17 * k, 0.1 * k, 0.2 * k, i === 1 ? grey : ink);
  legs.box(0, 0.3 * k, 0, 0.5 * k, 0.07 * k, 0.3 * k, stone);

  // The lower cube: paper, with a ruled grid on its faces.
  low.box(0, 0, 0, 0.56 * k, 0.5 * k, 0.56 * k, paper);
  for (const u of [-0.14, 0.14]) {
    low.box(u * k, 0.02 * k, 0, 0.012 * k, 0.46 * k, 0.566 * k, grey).box(0, 0.02 * k, u * k, 0.566 * k, 0.46 * k, 0.012 * k, grey);
  }
  low.box(0, 0.24 * k, 0, 0.57 * k, 0.012 * k, 0.57 * k, grey);
  // The upper cube: slate, smaller, with an ochre band. It is posed a quarter turn off the lower one.
  high.box(0, 0, 0, 0.44 * k, 0.4 * k, 0.44 * k, slate);
  high.box(0, 0.16 * k, 0, 0.46 * k, 0.07 * k, 0.46 * k, ochre);
  high.box(0, 0.4 * k, 0, 0.3 * k, 0.05 * k, 0.3 * k, stone);

  // The head: twelve beams and nothing else.
  const S = 0.46 * k, T = 0.055 * k, h = S / 2;
  for (const dy of [0, S]) {
    for (const dz of [-h, h]) head.box(0, dy, dz, S + T, T, T, ink, true);
    for (const dx of [-h, h]) head.box(dx, dy, 0, T, T, S + T, ink, true);
  }
  for (const dx of [-h, h]) for (const dz of [-h, h]) head.box(dx, 0, dz, T, S + T, T, ink, true);
  // Three small pennants on the top corners: a crown of sorts.
  for (const [dx, dz] of [[h, h], [-h, h], [h, -h]] as const) head.pyramid(dx, S + T, dz, 0.07 * k, 0.16 * k, 0.07 * k, ochre);

  // The eye: a pale ball, an ochre iris and an ink pupil, looking down +z.
  eye.sphere(0, 0, 0, 0.17 * k, paper, 9);
  eye.push().at(0, 0, 0.13 * k).rotX(Math.PI / 2);
  eye.cyl(0, 0, 0, 0.11 * k, 0.1 * k, 0.05 * k, ochre, 10);
  eye.cyl(0, 0.05 * k, 0, 0.055 * k, 0.05 * k, 0.02 * k, ink, 8);
  eye.pop();
  eye.box(0.05 * k, 0.05 * k, 0.19 * k, 0.03 * k, 0.03 * k, 0.01, paper);

  // Arms: ruled bars from the shoulders. The left ends in a set-square, the right in a pair of compasses.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(s * 0.04 * k, -0.34 * k, 0, 0.09 * k, 0.4 * k, 0.09 * k, paper);
    g.box(s * 0.04 * k, -0.2 * k, 0, 0.1 * k, 0.03 * k, 0.1 * k, grey);
    g.sphere(s * 0.04 * k, -0.02 * k, 0, 0.08 * k, ink, 6);
  }
  // The set-square: a right triangle in the plane of the arm, drawn with both windings so it shows from either side.
  const sq = [-0.04 * k, -0.36 * k, 0.04 * k, -0.04 * k, -0.72 * k, 0.04 * k, -0.04 * k, -0.36 * k, 0.4 * k] as const;
  armL.tri(sq[0], sq[1], sq[2], sq[3], sq[4], sq[5], sq[6], sq[7], sq[8], ochre);
  armL.tri(sq[0], sq[1], sq[2], sq[6], sq[7], sq[8], sq[3], sq[4], sq[5], ochre);
  armL.box(-0.04 * k, -0.72 * k, 0.04 * k, 0.03 * k, 0.38 * k, 0.03 * k, ochre).box(-0.04 * k, -0.37 * k, 0.22 * k, 0.03 * k, 0.03 * k, 0.38 * k, ochre);
  for (const s of [-1, 1]) armR.push().at(0.04 * k, -0.36 * k, 0.06 * k).rotX(s * 0.28).box(0, -0.44 * k, 0, 0.03 * k, 0.44 * k, 0.03 * k, ink).cone(0, -0.44 * k, 0, 0.03 * k, -0.1 * k, s > 0 ? ochre : ink, 5).pop();
  armR.sphere(0.04 * k, -0.36 * k, 0.06 * k, 0.05 * k, ochre, 6);

  const LOW = 0.37 * k, HIGH = LOW + 0.5 * k, HEAD = HIGH + 0.5 * k, EYE = HEAD + S / 2 + T / 2, AY = HIGH + 0.34 * k, AX = 0.3 * k;
  return {
    parts: {
      legs: { geo: legs, x: 0, y: 0, z: 0 },
      low: { geo: low, x: 0, y: LOW, z: 0 },
      high: { geo: high, x: 0, y: HIGH, z: 0 },
      head: { geo: head, x: 0, y: HEAD, z: 0 },
      eye: { geo: eye, x: 0, y: EYE, z: 0 },
      armL: { geo: armL, x: -AX, y: AY, z: 0 },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      p.low!.rotation.y = s * 0.12;
      p.high!.rotation.y = Math.PI / 4 - s * 0.2 + w * 0.6;
      p.high!.position.y = HIGH + Math.abs(s) * 0.015 * k;
      // The frame turns one way on its corner; the eye inside does not turn with it.
      p.head!.rotation.y = a * 0.25 + w * 2.4;
      p.head!.rotation.z = 0.2 + w * 0.3;
      p.head!.position.y = HEAD + s * 0.03 * k;
      p.eye!.position.y = EYE + s * 0.03 * k;
      p.eye!.rotation.y = Math.sin(a * 2 + 1) * 0.5 * (1 - w);
      p.eye!.rotation.x = Math.cos(a) * 0.14 - w * 0.2;
      p.armL!.rotation.x = 0.15 + s * 0.2 - w * 2.5;
      p.armL!.rotation.z = -0.25 - w * 0.25;
      p.armR!.rotation.x = 0.15 - s * 0.2 - w * 2.5;
      p.armR!.rotation.z = 0.25 + w * 0.25;
    },
  };
});
