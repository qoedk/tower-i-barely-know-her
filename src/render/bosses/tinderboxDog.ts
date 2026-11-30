import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const COAT = '#6B5B58';
const COAT_DARK = '#4E423F';
const MUZZLE = '#3A3233';
const PUPIL = '#20242C';
/** Overall size: his back is a tower's height, and his eyes are what you see first. */
const K = 1.08;

/**
 * The dog from the tinderbox story, the third and largest: the one that sat on the chest of gold, with eyes as
 * big as the Round Tower. A great square hound, deep in the chest, on four thick legs, with a gold collar and
 * two round eyes far too large for his head, each with a pale ring, a brass iris and a dark pupil: they are the
 * silhouette. Idle: a heavy trot, head low, tail wagging slowly. Wind-up: he drops on his forelegs and the head
 * comes up and back, jaws open, as a dog does before it throws what it has caught.
 */
export const tinderboxDog: BossBuilder = (pal) => {
  const gold = pal.colors.ochre ?? pal.enemyTrim,
    pale = pal.high,
    tongue = pal.colors.brick ?? '#B4553B',
    belly = mixHex(COAT, pale, 0.28);
  const body = new Geo(),
    head = new Geo(),
    tail = new Geo(),
    jaw = new Geo();
  for (const g of [body, head, tail, jaw]) g.scale(K);

  // Four thick legs with pale paws.
  for (const [x, z] of [[-0.3, 0.46], [0.3, 0.46], [-0.3, -0.5], [0.3, -0.5]] as const) {
    body.box(x, 0.08, z, 0.22, 0.62, 0.24, z > 0 ? COAT : COAT_DARK);
    body.box(x, 0, z + 0.04, 0.26, 0.1, 0.32, belly);
  }
  // The barrel: deep in the chest, tucked up behind, darker along the back.
  body.box(0, 0.62, 0.2, 0.84, 0.72, 0.84, COAT);
  body.box(0, 0.72, -0.44, 0.74, 0.56, 0.6, COAT);
  body.box(0, 1.3, -0.06, 0.6, 0.07, 1.2, COAT_DARK);
  body.box(0, 0.58, 0.3, 0.6, 0.1, 0.6, belly);
  // The neck, and the collar of gold with one round tag: he sat on the gold.
  body.box(0, 1.0, 0.62, 0.56, 0.5, 0.3, COAT);
  body.box(0, 1.04, 0.7, 0.62, 0.14, 0.34, gold);
  body.push().at(0, 0.92, 0.89).rotX(Math.PI / 2).cyl(0, 0, 0, 0.09, 0.09, 0.03, gold, 8, shiftHex(gold, 0.08)).pop();

  // The head: a broad skull, a square muzzle, ears that hang, and the eyes.
  head.box(0, -0.08, 0.1, 0.66, 0.5, 0.5, COAT);
  head.box(0, -0.1, 0.44, 0.4, 0.26, 0.3, MUZZLE);
  head.box(0, 0.08, 0.6, 0.16, 0.1, 0.06, PUPIL);
  for (const s of [-1, 1]) {
    head.push().at(s * 0.36, 0.34, 0.0).rotZ(s * 0.25).box(0, -0.4, 0, 0.1, 0.44, 0.3, COAT_DARK).pop();
    // An eye as big as the Round Tower: a pale ring, a brass iris, a dark pupil and one small light in it.
    head.push().at(s * 0.2, 0.36, 0.36).rotX(Math.PI / 2 - 0.12).rotZ(-s * 0.18);
    head.cyl(0, 0, 0, 0.27, 0.27, 0.05, pale, 14, pale);
    head.cyl(0, 0.05, 0, 0.2, 0.2, 0.015, gold, 14, gold);
    head.cyl(0, 0.065, 0, 0.11, 0.11, 0.012, PUPIL, 12, PUPIL);
    head.cyl(s * 0.04, 0.078, -0.04, 0.03, 0.03, 0.008, pale, 6, pale);
    head.pop();
    // A heavy brow over each, so the stare is level.
    head.box(s * 0.2, 0.56, 0.3, 0.3, 0.06, 0.16, COAT_DARK);
  }

  // The lower jaw, hinged at the back: teeth and a tongue.
  jaw.box(0, -0.08, 0.16, 0.36, 0.08, 0.36, MUZZLE, true, tongue);
  for (const s of [-1, 1]) jaw.cone(s * 0.14, 0, 0.3, 0.035, 0.12, pale, 4);
  for (let i = 0; i < 3; i++) jaw.cone(-0.07 + i * 0.07, 0, 0.32, 0.022, 0.06, pale, 4);

  // The tail: a thick curl carried high.
  tail.box(0, 0, 0, 0.12, 0.34, 0.12, COAT_DARK).box(0, 0.3, -0.08, 0.11, 0.12, 0.24, COAT_DARK).box(0, 0.4, -0.2, 0.1, 0.22, 0.1, belly);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.42 * K, z: 0.8 * K },
      jaw: { geo: jaw, x: 0, y: 1.2 * K, z: 1.02 * K },
      tail: { geo: tail, x: 0, y: 1.22 * K, z: -0.72 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a heavy trot, the head nodding low, the tail going slowly from side to side.
      // Wind-up: down on the forelegs, head up and back, jaws open.
      p.body!.position.y = Math.abs(s) * 0.035 * K;
      p.body!.rotation.x = w * 0.14;
      p.head!.position.y = (1.42 + Math.abs(c) * 0.03 + w * 0.12) * K;
      p.head!.rotation.x = 0.1 + c * 0.03 - w * 0.5;
      p.jaw!.position.y = (1.2 + Math.abs(c) * 0.03 + w * 0.2) * K;
      p.jaw!.position.z = (1.02 - w * 0.06) * K;
      p.jaw!.rotation.x = 0.12 + (0.05 + 0.05 * s) + w * 0.1;
      p.tail!.rotation.z = s * 0.4 * (1 - w);
      p.tail!.rotation.x = -0.3 - w * 0.4;
    },
  };
};
