import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const COAT = '#6A5348';
const COAT_DARK = '#4A3A34';
const MUZZLE = '#3A3233';
const PUPIL = '#20242C';
/** Overall size: his back is a tower's height, and his eyes are what you see first. */
const K = 1.08;

/**
 * The dog from the tinderbox story, the third and largest: the one that sat on the chest of gold, with eyes as
 * big as the Round Tower. A great hound, deep in the chest and tucked up behind, on four long legs, with a gold
 * collar and two round eyes far too large for his head: pale balls standing up out of his skull, each with a
 * brass iris and a dark pupil. They are the silhouette, from whichever side he is seen. Idle: a heavy trot, head low, tail wagging slowly. Wind-up: he drops on his forelegs and the head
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

  // Four long legs with pale paws.
  for (const [x, z] of [[-0.24, 0.5], [0.24, 0.5], [-0.22, -0.56], [0.22, -0.56]] as const) {
    body.box(x, 0.06, z, 0.17, 0.72, 0.2, z > 0 ? COAT : COAT_DARK);
    body.box(x, 0, z + 0.04, 0.21, 0.09, 0.28, belly);
  }
  // A deep chest, a belly tucked up behind it as a hound's is, and a darker saddle along the back.
  body.box(0, 0.66, 0.26, 0.68, 0.66, 0.72, COAT);
  body.box(0, 0.84, -0.42, 0.54, 0.46, 0.66, COAT);
  body.box(0, 1.3, -0.1, 0.5, 0.05, 1.3, COAT_DARK);
  body.box(0, 0.62, 0.3, 0.5, 0.08, 0.56, belly);
  // The neck, reaching forward, and the collar of gold with one round tag: he sat on the gold.
  body.push().at(0, 1.0, 0.56).rotX(0.5).box(0, 0, 0, 0.44, 0.56, 0.36, COAT).pop();
  body.push().at(0, 1.2, 0.68).rotX(0.5).box(0, 0, 0, 0.5, 0.13, 0.42, gold).pop();
  body.push().at(0, 1.06, 0.92).rotX(Math.PI / 2 + 0.5).cyl(0, 0, 0, 0.09, 0.09, 0.03, gold, 8, shiftHex(gold, 0.08)).pop();

  // The head: a narrow skull, a long square muzzle with a dark nose, ears that hang, and the eyes.
  head.box(0, -0.1, 0.04, 0.5, 0.42, 0.46, COAT);
  head.box(0, -0.12, 0.38, 0.3, 0.24, 0.46, MUZZLE);
  head.box(0, 0.1, 0.62, 0.15, 0.09, 0.06, PUPIL);
  for (const s of [-1, 1]) {
    head.push().at(s * 0.27, 0.26, -0.1).rotZ(s * 0.22).box(0, -0.44, 0, 0.09, 0.46, 0.26, COAT_DARK).pop();
    // An eye as big as the Round Tower: a pale ball half sunk in the skull and standing well out of it, above and
    // to the side, so that it is seen from behind as well as from in front; then a brass iris, a dark pupil and
    // one small light.
    const ex = s * 0.27,
      ey = 0.44,
      ez = 0.14,
      er = 0.3;
    head.sphere(ex, ey, ez, er, pale, 10);
    head.push().at(ex, ey, ez).rotY(s * 0.2).rotX(Math.PI / 2 - 0.12);
    head.cyl(0, er - 0.05, 0, 0.21, 0.17, 0.06, gold, 12, gold);
    head.cyl(0, er + 0.01, 0, 0.11, 0.1, 0.012, PUPIL, 10, PUPIL);
    head.cyl(s * 0.04, er + 0.022, -0.04, 0.03, 0.03, 0.006, pale, 6, pale);
    head.pop();
  }

  // The lower jaw, hinged at the back: teeth and a tongue.
  jaw.box(0, -0.08, 0.2, 0.26, 0.07, 0.42, MUZZLE, true, tongue);
  for (const s of [-1, 1]) jaw.cone(s * 0.1, -0.01, 0.38, 0.03, 0.11, pale, 4);
  for (let i = 0; i < 3; i++) jaw.cone(-0.06 + i * 0.06, -0.01, 0.4, 0.02, 0.05, pale, 4);

  // The tail: a thick curl carried high.
  tail.box(0, 0, 0, 0.1, 0.34, 0.1, COAT_DARK).box(0, 0.3, -0.08, 0.1, 0.11, 0.24, COAT_DARK).box(0, 0.4, -0.2, 0.09, 0.22, 0.09, belly);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.5 * K, z: 0.84 * K },
      jaw: { geo: jaw, x: 0, y: 1.3 * K, z: 0.98 * K },
      tail: { geo: tail, x: 0, y: 1.26 * K, z: -0.74 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a heavy trot, the head nodding low, the tail going slowly from side to side.
      // Wind-up: down on the forelegs, head up and back, jaws open.
      p.body!.position.y = Math.abs(s) * 0.035 * K;
      p.body!.rotation.x = w * 0.14;
      p.head!.position.y = (1.5 + Math.abs(c) * 0.03 + w * 0.12) * K;
      p.head!.rotation.x = 0.1 + c * 0.03 - w * 0.5;
      p.jaw!.position.y = (1.3 + Math.abs(c) * 0.03 + w * 0.2) * K;
      p.jaw!.position.z = (0.98 - w * 0.06) * K;
      p.jaw!.rotation.x = 0.12 + (0.05 + 0.05 * s) + w * 0.1;
      p.tail!.rotation.z = s * 0.4 * (1 - w);
      p.tail!.rotation.x = -0.3 - w * 0.4;
    },
  };
};
