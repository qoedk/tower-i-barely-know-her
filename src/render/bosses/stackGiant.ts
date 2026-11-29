import { shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Basalt in two tones, the dark of its joints, and what grows on a sea stack. Not pure black (§5.2). */
const ROCK = '#59606A';
const ROCK_LIGHT = '#77808A';
const ROCK_DARK = '#3C4149';
const WEED = '#5E6A34';
const ROPE = '#C9B88A';
/** Overall size: he stands well clear of everything else on the road. */
const K = 1.4;

/** A tuft of grass on a ledge, leaning with the wind. */
function tuft(g: Geo, x: number, y: number, z: number, k: number, hex: string, pale: string): void {
  for (let i = 0; i < 3; i++) g.push().at(x + (i - 1) * 0.05 * k, y, z).rotZ(-0.35 - i * 0.12).cone(0, 0, 0, 0.04 * k, (0.14 + i * 0.03) * k, i === 1 ? pale : hex, 4).pop();
}

/** One six-sided drum of column basalt, turned a little from the one below it. */
function drum(g: Geo, y: number, r0: number, r1: number, h: number, turn: number, hex: string, x = 0, z = 0): void {
  g.push().at(x, y, z).rotY(turn).cyl(0, 0, 0, r0, r1, h, hex, 6).pop();
}

/**
 * The Giant and the Witch: two sea stacks who came by night to tow the islands north, were caught by the dawn and
 * turned to stone, and have now woken. He is a leaning column of basalt drums with turf on his shoulders, a brow
 * like a ledge and two deep pale eyes; his arms are slabs. She rides his left shoulder: a thin pointed stack on
 * two legs with the sky showing between them, weed for a shawl, one pale eye, and the rope they brought with them
 * coiled over her arm and trailing down his back.
 */
export const stackGiant: BossBuilder = (pal) => {
  const turf = pal.colors.turf ?? '#5FA24B',
    turfPale = pal.high,
    eye = pal.colors.wool ?? '#EEF0E6',
    bird = eye;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // Legs: two short thick columns, wet and weedy at the foot, with a band of pale shells.
  for (const s of [-1, 1]) {
    drum(body, 0, 0.2, 0.18, 0.3, s * 0.3, ROCK_DARK, s * 0.2);
    drum(body, 0.3, 0.18, 0.17, 0.26, s * 0.7, ROCK, s * 0.2);
    body.box(s * 0.2, 0.0, 0.14, 0.26, 0.07, 0.14, ROCK_DARK);
    body.box(s * 0.2, 0.08, 0.172, 0.2, 0.05, 0.012, WEED);
    body.box(s * 0.2, 0.2, 0.17, 0.16, 0.025, 0.012, eye);
  }
  // The trunk: three drums, each turned and a little narrower, the joints dark.
  drum(body, 0.54, 0.42, 0.4, 0.3, 0.2, ROCK);
  drum(body, 0.84, 0.4, 0.37, 0.3, 0.7, ROCK_LIGHT);
  drum(body, 1.14, 0.38, 0.42, 0.3, 0.1, ROCK);
  for (const y of [0.83, 1.13]) drum(body, y, 0.405, 0.405, 0.025, 0.4, ROCK_DARK);
  // Column lines down the chest, and a ledge with a sea bird on it that has not noticed anything.
  for (const dx of [-0.2, -0.07, 0.08, 0.2]) body.box(dx, 0.58, 0.345, 0.02, 0.8, 0.02, ROCK_DARK);
  body.box(0.12, 0.98, 0.37, 0.3, 0.035, 0.08, ROCK_LIGHT);
  body.box(0.18, 1.015, 0.38, 0.07, 0.1, 0.06, bird).box(0.18, 1.09, 0.4, 0.045, 0.045, 0.05, bird).box(0.18, 1.1, 0.43, 0.02, 0.02, 0.03, pal.accent);
  body.box(0.1, 0.8, 0.374, 0.04, 0.18, 0.01, shiftHex(eye, -0.08));
  // The shoulders: a broad cap of turf, shaggy, lower on the side she sits on.
  body.box(0, 1.44, 0, 0.98, 0.1, 0.5, ROCK_DARK, false, turf);
  body.box(0, 1.5, -0.02, 0.8, 0.06, 0.4, turf);
  for (const [dx, dz] of [[-0.4, 0.16], [-0.14, 0.2], [0.34, 0.18], [0.44, -0.1], [-0.3, -0.16]] as const) tuft(body, dx, 1.54, dz, 1.1, turf, turfPale);
  // The witch, on his left shoulder (the camera's right when he walks towards it): two legs with a gap, a thin
  // body, a pointed head bent to his ear.
  body.push().at(0.4, 1.54, -0.02);
  body.box(-0.07, 0, 0, 0.07, 0.22, 0.14, ROCK_DARK).box(0.07, 0, 0, 0.07, 0.22, 0.14, ROCK);
  drum(body, 0.2, 0.15, 0.12, 0.26, 0.4, ROCK_LIGHT);
  drum(body, 0.46, 0.12, 0.09, 0.2, 0.9, ROCK);
  body.push().at(0, 0.64, 0).rotZ(0.28);
  body.cyl(0, 0, 0, 0.1, 0, 0.3, ROCK_DARK, 6);
  body.box(-0.03, 0.05, 0.085, 0.05, 0.04, 0.012, eye).box(-0.03, 0.058, 0.09, 0.02, 0.022, 0.012, ROCK_DARK);
  body.pop();
  // Her shawl of weed, and the coil of rope over her arm.
  body.box(0, 0.38, 0.11, 0.26, 0.1, 0.03, WEED).box(0, 0.3, 0.115, 0.2, 0.09, 0.03, shiftHex(WEED, -0.05));
  body.box(-0.15, 0.3, 0.04, 0.05, 0.2, 0.06, ROCK);
  for (let i = 0; i < 3; i++) body.cyl(-0.17, 0.22 + i * 0.035, 0.06, 0.07, 0.07, 0.03, i % 2 ? shiftHex(ROPE, -0.08) : ROPE, 7);
  body.pop();
  // The rope goes over his shoulder and down his back to a frayed end.
  body.box(0.22, 1.56, 0, 0.05, 0.04, 0.52, ROPE);
  body.box(0.22, 0.86, -0.42, 0.05, 0.72, 0.05, ROPE).box(0.22, 0.74, -0.42, 0.09, 0.12, 0.09, shiftHex(ROPE, -0.08));

  // His head: one squat drum under a slab of brow, two eyes deep under it, a crack for a mouth, turf on top.
  drum(head, 0, 0.27, 0.25, 0.3, 0.5, ROCK_LIGHT);
  head.box(0, 0.2, 0.06, 0.56, 0.09, 0.44, ROCK_DARK);
  for (const s of [-1, 1]) head.box(s * 0.1, 0.12, 0.236, 0.08, 0.06, 0.02, ROCK_DARK).box(s * 0.1, 0.13, 0.244, 0.045, 0.035, 0.02, eye);
  head.box(0, 0.04, 0.24, 0.18, 0.02, 0.02, ROCK_DARK).box(0.06, 0.02, 0.24, 0.06, 0.02, 0.02, ROCK_DARK);
  head.box(0, 0.29, 0, 0.44, 0.07, 0.4, ROCK, false, turf);
  for (const [dx, dz] of [[-0.12, 0.08], [0.1, -0.04], [0, 0.14]] as const) tuft(head, dx, 0.36, dz, 1.2, turf, turfPale);

  // Arms: three blocks of column each, hanging from the shoulder, ending in a fist like a boulder.
  const arm = (g: Geo): void => {
    drum(g, -0.38, 0.14, 0.16, 0.38, 0.3, ROCK_LIGHT);
    drum(g, -0.74, 0.13, 0.14, 0.36, 0.8, ROCK);
    g.box(0, -0.4, 0, 0.3, 0.03, 0.3, ROCK_DARK);
    g.box(0, -1.0, 0.02, 0.32, 0.28, 0.34, ROCK_DARK, true, ROCK);
    g.box(0, -0.98, 0.19, 0.26, 0.05, 0.02, ROCK_LIGHT);
    g.box(0.12, -0.7, 0.1, 0.03, 0.2, 0.012, WEED);
  };
  arm(armL);
  arm(armR);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: -0.06 * K, y: 1.56 * K, z: 0.04 * K },
      armL: { geo: armL, x: 0.6 * K, y: 1.42 * K, z: 0.02 },
      armR: { geo: armR, x: -0.6 * K, y: 1.42 * K, z: 0.02 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: he rocks from foot to foot like something that was a rock yesterday, and his head turns slowly to
      // hear what she is saying. Wind-up: both fists go up over his head and he sinks on his knees to stamp.
      p.body!.rotation.z = s * 0.045;
      p.body!.position.y = Math.abs(s) * 0.03 - windup * 0.1;
      p.head!.position.y = (1.56 + Math.abs(s) * 0.02) * K - windup * 0.1;
      p.head!.rotation.y = 0.3 + c * 0.25 * (1 - windup);
      p.head!.rotation.x = windup * 0.2;
      p.armL!.rotation.x = -s * 0.14 - windup * 2.6;
      p.armR!.rotation.x = s * 0.14 - windup * 2.6;
      p.armL!.rotation.z = 0.1 + windup * 0.25;
      p.armR!.rotation.z = -0.1 - windup * 0.25;
    },
  };
};

// The stamp: a dark ring runs out to the edge of his reach and the ground throws up stones and turf.
registerFx('landslip', (fx, ctx, e, y) => {
  const r = e.x2 || 3.4;
  fx.ring(e.x, y, e.z, 0.4, r, 0.8, ROCK_DARK, 0.7);
  fx.ring(e.x, y, e.z, 0.2, r * 0.6, 1.0, ROCK, 0.5, 0.12);
  fx.burst(e.x, y + 0.2, e.z, 16, ROCK, 2.6, 0.8, 1.1, KIND.chunk, 1.3);
  fx.burst(e.x, y + 0.2, e.z, 8, ctx.pal.ground, 2, 0.8, 0.9, KIND.chunk, 1.1);
  ctx.kick(0.05);
});
// A tower thrown down from the high ground: the edge it stood on breaks away.
registerFx('slipped', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 0.8, 0.7, ROCK_DARK, 0.7);
  fx.burst(e.x, y + 0.1, e.z, 8, ctx.pal.high, 1.6, 0.7, 0.9, KIND.chunk, 1);
});
