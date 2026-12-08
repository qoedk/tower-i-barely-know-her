import { mixHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * The Ice Bear: a very large white bear on all fours, long-necked and narrow-headed as the polar bear is, with a
 * dark nose and eyes, small round ears, broad paws and a cream tint along its back. Idle: the slow, heavy walk of
 * the bear, the long neck swinging the head low from side to side. Wind-up (the whiteout): it lies down flat in the
 * snow, paws out in front and chin on them, and is all but gone, white on white.
 */
export const iceBear: BossBuilder = (pal) => {
  const snow = pal.colors.snow ?? pal.high,
    white = mixHex(snow, '#FFFFFF', 0.3),
    cream = mixHex(snow, '#E8D7A8', 0.35),
    shade = mixHex(snow, pal.colors.night ?? pal.enemy, 0.12),
    dark = '#1E2230';
  const body = new Geo(),
    head = new Geo(),
    legs = [new Geo(), new Geo(), new Geo(), new Geo()];
  const k = 1.45;

  // The body: a long heavy barrel, higher at the shoulders and the rump than in the middle.
  body.box(0, 0.48 * k, -0.05 * k, 0.6 * k, 0.48 * k, 1.05 * k, white, false, cream);
  body.box(0, 0.5 * k, 0.32 * k, 0.56 * k, 0.5 * k, 0.32 * k, white, false, cream);
  body.box(0, 0.48 * k, -0.48 * k, 0.56 * k, 0.48 * k, 0.3 * k, white, false, cream);
  body.dome(0, 0.94 * k, -0.4 * k, 0.24 * k, cream, 8, 3, 0.4);
  body.box(0, 0.62 * k, -0.64 * k, 0.12 * k, 0.1 * k, 0.06 * k, shade);
  // The neck, reaching forward and down from the shoulders.
  body.push().at(0, 0.78 * k, 0.5 * k).rotX(0.55).box(0, -0.18 * k, 0, 0.34 * k, 0.38 * k, 0.34 * k, white, false, cream).pop();

  // The head: long and narrow, a dark nose at the end of the muzzle, small round ears, dark eyes.
  head.box(0, -0.1 * k, 0, 0.28 * k, 0.24 * k, 0.28 * k, white);
  head.box(0, -0.12 * k, 0.2 * k, 0.18 * k, 0.15 * k, 0.2 * k, white);
  head.box(0, -0.03 * k, 0.29 * k, 0.07 * k, 0.05 * k, 0.04 * k, dark);
  head.box(0, -0.12 * k, 0.29 * k, 0.1 * k, 0.015 * k, 0.025 * k, shade);
  for (const s of [-1, 1]) {
    head.box(s * 0.07 * k, 0.0, 0.14 * k, 0.04 * k, 0.035 * k, 0.012, dark);
    head.dome(s * 0.11 * k, 0.12 * k, -0.06 * k, 0.05 * k, shade, 6, 2, 0.8);
  }

  // The legs: thick pillars, broad paws with dark claws at the front of each.
  legs.forEach((g) => {
    g.box(0, -0.48 * k, 0, 0.2 * k, 0.48 * k, 0.22 * k, white, false, cream);
    g.box(0, -0.5 * k, 0.04 * k, 0.24 * k, 0.08 * k, 0.3 * k, white);
    for (const s of [-1, 0, 1]) g.box(s * 0.07 * k, -0.5 * k, 0.19 * k, 0.025 * k, 0.025 * k, 0.03 * k, dark);
  });

  const LEGS = [
    { x: -0.2, z: 0.32 },
    { x: 0.2, z: 0.32 },
    { x: -0.2, z: -0.44 },
    { x: 0.2, z: -0.44 },
  ];
  const parts: Record<string, { geo: Geo; x: number; y: number; z: number }> = {
    body: { geo: body, x: 0, y: 0, z: 0 },
    head: { geo: head, x: 0, y: 0.68 * k, z: 0.78 * k },
  };
  LEGS.forEach((l, i) => (parts[`leg${i}`] = { geo: legs[i]!, x: l.x * k, y: 0.5 * k, z: l.z * k }));

  return {
    parts,
    pose(p, idle, windup) {
      const o = windup * windup * (3 - 2 * windup),
        walk = 1 - o,
        s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Lying flat: the whole bear comes down to the snow, the front legs reach forward as paws to rest the chin on.
      const drop = o * 0.36 * k;
      p.body!.position.y = Math.abs(c) * 0.02 * walk - drop;
      p.head!.position.y = 0.68 * k - drop - o * 0.1 * k + Math.abs(c) * 0.02 * walk;
      p.head!.position.z = 0.78 * k + o * 0.12 * k;
      // The head swings low from side to side as it walks.
      p.head!.rotation.y = s * 0.3 * walk;
      p.head!.rotation.x = 0.1 * walk + Math.abs(s) * 0.08 * walk;
      for (let i = 0; i < 4; i++) {
        const l = p[`leg${i}`]!,
          front = i < 2,
          ph = (i === 0 || i === 3 ? s : -s) * walk;
        l.position.y = 0.5 * k - drop;
        l.rotation.x = ph * 0.35 + (front ? o * 1.45 : -o * 1.4);
      }
    },
  };
};
