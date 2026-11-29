import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Doorman: a door that has got up and gone for a walk, frame and all. Not a person: a wardrobe-sized
 * automaton of timber. Signature features, readable at game zoom: a huge brass keyhole plate for a face (the
 * keyhole is his one eye), a pediment worn like a hat with a round knob on top, and a ring of keys swinging
 * from one arm. Idle: he rocks from foot to foot and the keys jingle. Wind-up (the pocket door): his own leaf
 * swings wide open on a slate-blue somewhere else.
 */
registerBoss('doorman', (pal, big) => {
  const k = big ? 1.6 : 1.25;
  const c = pal.colors;
  const wood = c.ink ?? pal.enemy, pale = c.paper ?? pal.high, brass = c.ochre ?? pal.accent, beyond = c.slate ?? pal.water, grey = c.pencil ?? pal.cliff;
  const frame = new Geo(), leaf = new Geo(), hat = new Geo(), armL = new Geo(), armR = new Geo();

  const W = 0.62 * k, H = 1.08 * k, D = 0.2 * k, J = 0.1 * k;
  // Two stout feet, the jambs standing on them, and what is behind the door when it opens.
  for (const s of [-1, 1]) {
    frame.box(s * (W / 2 + J / 2), 0, 0.02 * k, J * 1.5, 0.14 * k, D * 1.5, grey);
    frame.box(s * (W / 2 + J / 2), 0.14 * k, 0, J, H, D, wood);
  }
  frame.box(0, 0.14 * k, -D / 2 + 0.02 * k, W, H, 0.03 * k, beyond);
  // A sill, and three small stars in the somewhere else.
  frame.box(0, 0.1 * k, 0, W + J * 2, 0.05 * k, D * 1.1, pale);
  for (const [x, y] of [[-0.14, 0.9], [0.1, 0.62], [0.16, 1.0]] as const) frame.box(x * k, y * k, -D / 2 + 0.04 * k, 0.04 * k, 0.04 * k, 0.012, pale);

  // The leaf, hinged on his right (-x): its geometry starts at the hinge so that it swings from there.
  const L = W - 0.02 * k;
  leaf.box(L / 2, 0, 0, L, H - 0.03 * k, 0.07 * k, pale);
  for (const [y, h] of [[0.06, 0.34], [0.46, 0.12]] as const) {
    leaf.box(L / 2, y * k, 0.036 * k, L * 0.76, h * k, 0.014 * k, grey);
  }
  // The face: a round brass plate with a keyhole in it, as big as the leaf allows.
  leaf.push().at(L / 2, 0.82 * k, 0.04 * k).rotX(Math.PI / 2);
  leaf.cyl(0, 0, 0, 0.2 * k, 0.2 * k, 0.03 * k, brass, 12);
  leaf.cyl(0, 0.03 * k, -0.04 * k, 0.075 * k, 0.075 * k, 0.012 * k, wood, 8);
  leaf.pop();
  leaf.box(L / 2, 0.66 * k, 0.074 * k, 0.07 * k, 0.14 * k, 0.012 * k, wood);
  // The same plate on the back of the frame, so that he has a face whichever way he is walking.
  frame.push().at(0, 0.97 * k, -D / 2 + 0.004 * k).rotX(-Math.PI / 2);
  frame.cyl(0, 0, 0, 0.2 * k, 0.2 * k, 0.03 * k, brass, 12);
  frame.cyl(0, 0.03 * k, 0.04 * k, 0.075 * k, 0.075 * k, 0.012 * k, wood, 8);
  frame.pop();
  frame.box(0, 0.74 * k, -D / 2 - 0.034 * k, 0.07 * k, 0.14 * k, 0.012 * k, wood);
  // A knob where a nose would be, and a letter flap for a mouth.
  leaf.sphere(L * 0.84, 0.52 * k, 0.07 * k, 0.05 * k, brass, 6);
  leaf.box(L / 2, 0.4 * k, 0.04 * k, 0.24 * k, 0.045 * k, 0.014 * k, brass);

  // The hat: a lintel, a pediment and a knob.
  hat.box(0, 0, 0, W + J * 2.6, 0.09 * k, D * 1.3, wood);
  hat.roof(0, 0.09 * k, 0, W + J * 2.2, 0.26 * k, D * 1.2, pale);
  hat.box(0, 0.09 * k, D * 0.61, 0.16 * k, 0.12 * k, 0.012, brass);
  hat.sphere(0, 0.4 * k, 0, 0.07 * k, brass, 7);

  // Arms: square timber, hinged at the jambs. The left carries the keys, the right a bell-pull.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(s * 0.05 * k, -0.36 * k, 0, 0.1 * k, 0.4 * k, 0.11 * k, wood);
    g.box(s * 0.05 * k, -0.42 * k, 0.07 * k, 0.12 * k, 0.1 * k, 0.16 * k, pale);
  }
  armL.push().at(-0.05 * k, -0.52 * k, 0.16 * k);
  armL.disc(0, 0, 0, 0.09 * k, brass, 10, 0.065 * k);
  for (let i = 0; i < 3; i++) armL.box((i - 1) * 0.05 * k, -0.2 * k, 0, 0.02 * k, 0.2 * k, 0.02 * k, brass).box((i - 1) * 0.05 * k + 0.015 * k, -0.2 * k, 0, 0.04 * k, 0.03 * k, 0.02 * k, brass);
  armL.pop();
  armR.box(0.05 * k, -0.62 * k, 0.14 * k, 0.02 * k, 0.24 * k, 0.02 * k, grey).sphere(0.05 * k, -0.66 * k, 0.14 * k, 0.05 * k, brass, 6);

  const HY = 0.14 * k + H, AY = 0.98 * k, AX = W / 2 + J;
  return {
    parts: {
      frame: { geo: frame, x: 0, y: 0, z: 0 },
      leaf: { geo: leaf, x: -W / 2 + 0.01 * k, y: 0.15 * k, z: D / 2 - 0.02 * k },
      hat: { geo: hat, x: 0, y: HY, z: 0 },
      armL: { geo: armL, x: -AX, y: AY, z: 0 },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      // He rocks; the leaf is never quite shut and rattles a little as he walks.
      p.frame!.rotation.z = s * 0.035;
      p.leaf!.rotation.z = s * 0.035;
      p.leaf!.rotation.y = -0.06 - Math.abs(s) * 0.05 - w * 1.9;
      p.hat!.position.y = HY + Math.abs(s) * 0.02 * k;
      p.hat!.rotation.z = s * 0.06 - w * 0.1;
      p.armL!.rotation.x = -0.25 + s * 0.3 - w * 1.3;
      p.armL!.rotation.z = -0.12;
      p.armR!.rotation.x = -0.25 - s * 0.3 - w * 2.0;
      p.armR!.rotation.z = 0.12 + w * 0.3;
    },
  };
});
