import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Overall size: his back is a tower's height. */
const K = 1.16;

/**
 * A stone lion as he lies on a plinth of the Chain Bridge, in local space: facing +z, about a unit long, lying
 * on y = 0. Forepaws out in front, head up, a heavy mane, the tail curled along one flank. The world's art draws
 * the three that stay where they were put with this, and the fourth until he gets down.
 */
export function stoneLion(g: Geo, stone: string, dark: string): void {
  const mane = shiftHex(stone, -0.05);
  g.box(0, 0, -0.08, 0.36, 0.3, 0.74, stone);
  g.box(0, 0.3, -0.14, 0.3, 0.05, 0.56, shiftHex(stone, 0.03));
  for (const s of [-1, 1]) {
    g.box(s * 0.13, 0, 0.42, 0.1, 0.1, 0.34, stone);
    g.box(s * 0.2, 0, -0.3, 0.1, 0.2, 0.3, mane);
  }
  // The chest and the mane, a ruff of blocks round the neck.
  g.box(0, 0.12, 0.26, 0.34, 0.4, 0.22, mane);
  g.box(0, 0.26, 0.18, 0.44, 0.36, 0.24, mane);
  g.box(0, 0.56, 0.14, 0.34, 0.12, 0.22, mane);
  // The head, the muzzle, two ears.
  g.box(0, 0.36, 0.32, 0.26, 0.26, 0.2, stone);
  g.box(0, 0.36, 0.44, 0.16, 0.13, 0.1, shiftHex(stone, 0.04));
  g.box(0, 0.44, 0.495, 0.07, 0.04, 0.012, dark);
  for (const s of [-1, 1]) {
    g.box(s * 0.11, 0.62, 0.26, 0.06, 0.06, 0.05, stone);
    g.box(s * 0.07, 0.52, 0.425, 0.035, 0.03, 0.012, dark);
  }
  // The tail, laid along the flank with a tuft at its end.
  g.box(0.2, 0.02, -0.44, 0.06, 0.06, 0.2, stone).box(0.24, 0.02, -0.2, 0.06, 0.06, 0.34, stone).box(0.25, 0.02, 0, 0.09, 0.09, 0.12, mane);
}

/**
 * The Lion of the Chain Bridge, down from his plinth and walking: pale limestone, weathered darker in the mane
 * and along the back, with the square cut of something carved. A great head in a ruff of stone, a deep chest, a
 * tail carried low with a block of a tuft. Idle: a slow heavy pad, the head swinging a little, the tail behind
 * it. Wind-up: he lowers his haunches and lifts his head, as he sat for a hundred and seventy years.
 */
export const bridgeLion: BossBuilder = (pal) => {
  // Weathered: a hundred and seventy years of river air have greyed him, which is also what lets him be seen
  // against the pale pavement he walks on.
  const dark = pal.colors.iron ?? '#39424A',
    stone = mixHex(pal.colors.limestone ?? pal.high, dark, 0.3),
    mane = mixHex(stone, dark, 0.3),
    weathered = mixHex(stone, dark, 0.16),
    pale = shiftHex(stone, 0.07);
  const body = new Geo(),
    head = new Geo(),
    tail = new Geo();
  for (const g of [body, head, tail]) g.scale(K);

  // Four square legs on broad paws.
  for (const [x, z] of [[-0.26, 0.5], [0.26, 0.5], [-0.25, -0.54], [0.25, -0.54]] as const) {
    body.box(x, 0.08, z, 0.22, 0.62, 0.26, z > 0 ? stone : weathered);
    body.box(x, 0, z + 0.05, 0.26, 0.1, 0.34, pale);
  }
  // A deep chest, a long back, the haunches; a darker line where the rain has run.
  body.box(0, 0.6, 0.24, 0.74, 0.7, 0.8, stone);
  body.box(0, 0.7, -0.44, 0.62, 0.56, 0.7, stone);
  body.box(0, 1.28, -0.12, 0.4, 0.04, 1.36, weathered);
  // The mane: a ruff of blocks from the shoulders to the jaw.
  body.box(0, 0.74, 0.62, 0.86, 0.72, 0.3, mane);
  body.box(0, 1.2, 0.5, 0.7, 0.3, 0.46, mane);
  body.box(0, 0.5, 0.68, 0.5, 0.3, 0.2, weathered);
  // A chip out of one shoulder, and the plinth's dust still on his paws.
  body.box(0.38, 1.0, 0.3, 0.02, 0.12, 0.16, weathered);

  // The head: broad, square in the muzzle, small round ears, deep-set eyes. The mouth is shut; that is the joke.
  head.box(0, -0.2, 0, 0.58, 0.54, 0.44, stone);
  head.box(0, 0.3, -0.06, 0.66, 0.16, 0.4, mane);
  head.box(0, -0.2, 0.3, 0.34, 0.28, 0.24, pale);
  head.box(0, 0.0, 0.425, 0.14, 0.08, 0.02, dark);
  head.box(0, -0.12, 0.425, 0.26, 0.016, 0.012, dark);
  for (const s of [-1, 1]) {
    head.box(s * 0.25, 0.34, 0.06, 0.13, 0.13, 0.1, stone);
    head.box(s * 0.16, 0.14, 0.225, 0.09, 0.05, 0.012, dark);
    head.box(s * 0.34, -0.2, -0.04, 0.12, 0.5, 0.36, mane);
  }

  // The tail: down, then out, with a square tuft.
  tail.box(0, -0.5, 0, 0.1, 0.52, 0.1, stone).box(0, -0.56, -0.14, 0.1, 0.1, 0.3, stone).box(0, -0.6, -0.34, 0.16, 0.18, 0.18, mane);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.36 * K, z: 0.86 * K },
      tail: { geo: tail, x: 0, y: 1.2 * K, z: -0.8 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // Idle: a heavy pad. Wind-up: haunches down, head up and level, quite still.
      p.body!.position.y = Math.abs(s) * 0.03 * K * (1 - w);
      p.body!.rotation.x = -w * 0.2;
      p.body!.rotation.z = s * 0.015 * (1 - w);
      p.head!.position.y = (1.36 + Math.abs(c) * 0.025 * (1 - w) + w * 0.2) * K;
      p.head!.position.z = (0.86 - w * 0.08) * K;
      p.head!.rotation.y = s * 0.12 * (1 - w);
      p.head!.rotation.x = 0.08 * (1 - w) - w * 0.1;
      p.tail!.position.y = (1.2 - w * 0.22) * K;
      p.tail!.rotation.z = s * 0.22 * (1 - w);
      p.tail!.rotation.x = -0.1 + w * 0.5;
    },
  };
};
