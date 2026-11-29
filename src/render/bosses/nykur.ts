import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** A wet grey hide, darker where the water runs off it, and a mane of lake weed. Not pure black (§5.2). */
const HIDE = '#8D9AA2';
const HIDE_DARK = '#6B7A84';
const HIDE_PALE = '#B4C0C4';
const MANE = '#2E5A4C';
const MANE_PALE = '#4E8A6C';
const HOOF = '#23262B';
const MIST = '#F4F7F2';
/** Overall size: a horse a head taller than anything else on the road before wave 10. */
const K = 1.2;

/** A strand of weed hanging from a point: three links, each a little thinner and a little further back. */
function weed(g: Geo, x: number, y: number, z: number, len: number, hex: string): void {
  for (let i = 0; i < 3; i++) g.box(x + (i % 2 ? 0.02 : -0.02), y - (len * (i + 1)) / 3, z - i * 0.03, 0.07 - i * 0.015, len / 3, 0.03, hex);
}

/** One leg hanging from its pivot, with the hoof the wrong way round: the toe points behind. */
function leg(g: Geo, len: number): void {
  g.box(0, -len * 0.55, 0, 0.14, len * 0.55, 0.16, HIDE);
  g.box(0, -len * 0.62, 0, 0.16, 0.09, 0.18, HIDE_DARK);
  g.box(0, -len + 0.1, 0, 0.1, len * 0.4, 0.12, HIDE_DARK);
  // The hoof: its long side runs back from the leg, where a horse's runs forward.
  g.box(0, -len, -0.06, 0.14, 0.11, 0.26, HOOF);
  g.box(0, -len + 0.11, 0.02, 0.16, 0.05, 0.14, MANE);
}

/**
 * The Nykur: the grey horse that stands by the lake and lets itself be stroked. Long in the back, low in the
 * head, water running off it, weed for a mane and a tail, pale eyes, and four hooves that point the wrong way.
 * It walks with a slow nod; winding up, it rears and throws its head back.
 */
export const nykur: BossBuilder = (pal) => {
  const eye = pal.high,
    wet = pal.water;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // The barrel, long along z, the croup a little higher than the withers, a pale belly.
  body.box(0, 0.62, -0.05, 0.42, 0.4, 0.98, HIDE, true, HIDE_PALE);
  body.box(0, 0.58, -0.05, 0.34, 0.06, 0.8, HIDE_PALE, true);
  body.box(0, 0.98, -0.34, 0.36, 0.08, 0.36, HIDE_DARK);
  body.box(0, 0.66, 0.42, 0.38, 0.36, 0.16, HIDE_DARK);
  // Dapples down the flank the camera sees, and water running off the belly.
  for (const [dy, dz, r] of [[0.84, -0.3, 0.07], [0.76, -0.08, 0.06], [0.88, 0.12, 0.05], [0.72, 0.22, 0.05]] as const) {
    body.box(0.212, dy, dz, 0.012, r, r * 1.3, HIDE_PALE).box(-0.212, dy, dz, 0.012, r, r * 1.3, HIDE_PALE);
  }
  for (const [dx, dz, l] of [[0.14, -0.2, 0.2], [-0.12, 0.1, 0.26], [0.06, 0.3, 0.16], [-0.16, -0.38, 0.22]] as const) body.box(dx, 0.58 - l, dz, 0.03, l, 0.03, wet);
  // The hind legs, a little bent, hooves reversed.
  for (const s of [-1, 1]) {
    body.push().at(s * 0.15, 0.7, -0.42).rotX(-0.12);
    leg(body, 0.7);
    body.pop();
  }
  // The tail: a rope of weed that drags.
  body.box(0, 0.86, -0.56, 0.1, 0.12, 0.08, MANE);
  weed(body, 0, 0.9, -0.6, 0.78, MANE);
  weed(body, 0.06, 0.86, -0.58, 0.6, MANE_PALE);

  // The neck and head, built from the withers: the neck rises forward, the head hangs from the end of it.
  head.push().rotX(0.75);
  head.box(0, 0, 0, 0.22, 0.6, 0.28, HIDE);
  head.pop();
  head.push().at(0, 0.42, 0.42).rotX(0.5);
  head.box(0, -0.12, 0.04, 0.2, 0.24, 0.42, HIDE);
  head.box(0, -0.14, 0.3, 0.16, 0.18, 0.16, HIDE_DARK);
  // Nostrils, pale eyes set wide, and the ears laid back.
  head.box(-0.045, -0.06, 0.384, 0.03, 0.03, 0.01, HOOF).box(0.045, -0.06, 0.384, 0.03, 0.03, 0.01, HOOF);
  for (const s of [-1, 1]) {
    head.box(s * 0.102, 0.03, 0.12, 0.012, 0.07, 0.09, eye).box(s * 0.108, 0.045, 0.13, 0.012, 0.035, 0.04, HOOF);
    head.push().at(s * 0.07, 0.12, -0.08).rotX(-0.6).pyramid(0, 0, 0, 0.06, 0.15, 0.05, HIDE_DARK).pop();
  }
  head.pop();
  // The mane: weed lying down the neck in overlapping locks, the forelock over one eye.
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    head.box(0, 0.08 + t * 0.34, -0.02 + t * 0.36, 0.1, 0.16, 0.12, i % 2 ? MANE : MANE_PALE);
    weed(head, i % 2 ? 0.1 : -0.1, 0.16 + t * 0.34, -0.02 + t * 0.34, 0.26 + (i % 3) * 0.06, i % 2 ? MANE_PALE : MANE);
  }
  weed(head, 0.06, 0.52, 0.5, 0.2, MANE);

  // The forelegs hang from the shoulder.
  leg(armL, 0.72);
  leg(armR, 0.72);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.94 * K, z: 0.34 * K },
      armL: { geo: armL, x: 0.15 * K, y: 0.72 * K, z: 0.34 * K },
      armR: { geo: armR, x: -0.15 * K, y: 0.72 * K, z: 0.34 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: a slow walk. The forelegs swing in turn and the head nods a beat behind them. Wind-up: it rears,
      // the forelegs paw the air and the head goes right back, mane flying.
      p.body!.rotation.x = -windup * 0.5;
      p.body!.position.y = Math.abs(s) * 0.03 + windup * 0.12;
      p.head!.position.y = (0.94 + Math.abs(s) * 0.03 + windup * 0.4) * K;
      p.head!.position.z = (0.34 - windup * 0.22) * K;
      p.head!.rotation.x = 0.12 + c * 0.08 - windup * 1.0;
      p.armL!.position.y = (0.72 + windup * 0.34) * K;
      p.armR!.position.y = (0.72 + windup * 0.34) * K;
      p.armL!.position.z = (0.34 - windup * 0.1) * K;
      p.armR!.position.z = (0.34 - windup * 0.1) * K;
      p.armL!.rotation.x = s * 0.4 - windup * (1.3 + s * 0.3);
      p.armR!.rotation.x = -s * 0.4 - windup * (1.0 - s * 0.3);
    },
  };
};

// The mane is shaken out: a ring of pale mist rolls to the edge of its reach and hangs, and drops fly.
registerFx('mistMane', (fx, ctx, e, y) => {
  const r = e.x2 || 2.6;
  fx.ring(e.x, y + 0.1, e.z, 0.4, r, 1.1, MIST, 0.7);
  fx.ring(e.x, y + 0.1, e.z, 0.2, r * 0.7, 1.4, MIST, 0.5, 0.2);
  fx.burst(e.x, y + 1.1, e.z, 18, ctx.pal.water, 2.4, 0.8, 0.9, KIND.drop, 1.2);
  fx.burst(e.x, y + 0.6, e.z, 10, MIST, 1.2, 1.4, 1.6, KIND.mote, 0.4);
});
// A tower the mist has reached: a pale ring settles round its foot.
registerFx('misted', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.05, e.z, 0.7, 0.3, 0.9, MIST, 0.7);
  fx.burst(e.x, y + 0.3, e.z, 5, MIST, 0.6, 1.2, 1.2, KIND.mote, 0.3);
});
// It bolts: water is thrown up behind it.
registerFx('lakeBolt', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, 1.4, 0.5, ctx.pal.water, 0.6);
  fx.burst(e.x, y + 0.3, e.z, 16, ctx.pal.water, 2.8, 0.7, 1, KIND.drop, 1.3);
  ctx.kick(0.02);
});
