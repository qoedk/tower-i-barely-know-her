import { shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Wet sand, a tone or two under the dry flats, so the creature reads against them. */
const MIRE = '#A8946C';
const MIRE_DARK = '#8A7854';
const MIRE_WET = '#6F6247';
const MAW = '#2C3A44';
/** Overall size: a mound about four Soldiers across. */
const K = 1.35;

/** One lump of an arm: a rounded heap with a drip under it. */
function heap(g: Geo, x: number, y: number, z: number, r: number, hex: string): void {
  g.dome(x, y, z, r, hex, 8, 3, 0.8);
  g.push().at(x, y, z).rotX(Math.PI).dome(0, 0, 0, r, hex, 8, 2, 0.45).pop();
}

/**
 * The Quickmire: a patch of the bay that has stood up. A low mound of wet sand with a wide slow mouth full of
 * cockle shells, two razor-shell eyes on stalks, two heavy arms that pour themselves forward, and everything it
 * has ever kept sticking out of its back: a boot, an oar, a signpost nobody read.
 */
export const quickmire: BossBuilder = (pal) => {
  const shell = pal.high,
    post = pal.colors.granite ?? '#8E9095',
    gilt = pal.accent;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // The mound, sunk a little into the ground so that it seems to rise out of it, with ripple rings round its foot.
  body.dome(0, -0.06, 0, 0.78, MIRE, 12, 4, 0.62);
  body.dome(0.3, -0.04, -0.3, 0.46, MIRE_DARK, 9, 3, 0.6);
  body.dome(-0.36, -0.04, -0.22, 0.4, MIRE_DARK, 9, 3, 0.6);
  body.disc(0, 0.012, 0, 1.02, MIRE_WET, 18, 0.9);
  body.disc(0, 0.014, 0, 1.24, MIRE_WET, 18, 1.16);
  // The lower jaw: a dark slot with a row of cockle shells for teeth.
  body.box(0, 0.16, 0.5, 0.86, 0.14, 0.34, MAW);
  for (let i = 0; i < 5; i++) body.cone(-0.32 + i * 0.16, 0.28, 0.62, 0.065, 0.12, shell, 5);
  // What it has kept. A boot, heel up.
  body.push().at(-0.34, 0.42, -0.16).rotZ(0.5).rotX(-0.3);
  body.box(0, 0, 0, 0.13, 0.3, 0.14, MAW).box(0, 0.28, 0.06, 0.13, 0.09, 0.26, MAW).box(0, 0.27, -0.02, 0.15, 0.03, 0.2, gilt);
  body.pop();
  // An oar.
  body.push().at(0.38, 0.3, -0.34).rotZ(-0.45).rotX(-0.25);
  body.box(0, 0, 0, 0.04, 0.72, 0.04, post).box(0, 0.7, 0, 0.14, 0.3, 0.03, post);
  body.pop();
  // And the signpost: one board pointing where the walker should not have gone.
  body.push().at(0.04, 0.42, -0.44).rotZ(0.22);
  body.box(0, 0, 0, 0.05, 0.62, 0.05, post).box(0.12, 0.44, 0, 0.36, 0.13, 0.03, shell);
  body.pyramid(0.36, 0.44, 0, 0.13, 0.065, 0.03, shell);
  body.pop();

  // The upper lip and brow: one heavy lid that lifts when it opens its mouth. Built hinged at the back.
  head.dome(0, 0, 0.42, 0.5, MIRE, 10, 3, 0.55);
  head.box(0, -0.04, 0.5, 0.84, 0.07, 0.36, MIRE_DARK);
  for (let i = 0; i < 4; i++) head.push().at(-0.24 + i * 0.16, -0.04, 0.64).rotX(Math.PI).cone(0, 0, 0, 0.06, 0.11, shell, 5).pop();
  // Eyes on stalks, set wide so that one always faces the camera: a pale shell with a dark slot.
  for (const s of [-1, 1]) {
    head.push().at(s * 0.26, 0.2, 0.36).rotZ(-s * 0.25);
    head.cyl(0, 0, 0, 0.045, 0.035, 0.3, MIRE_DARK, 6);
    head.sphere(0, 0.36, 0, 0.11, shell, 7);
    head.push().rotY(s * 0.6).box(0, 0.33, 0.1, 0.035, 0.09, 0.03, MAW).pop();
    head.pop();
  }

  // Arms: three heaps running forward and down from the shoulder, the last one a spread hand.
  const arm = (g: Geo): void => {
    heap(g, 0, 0, 0, 0.26, MIRE_DARK);
    heap(g, 0, -0.12, 0.3, 0.22, MIRE);
    heap(g, 0, -0.28, 0.56, 0.24, MIRE);
    for (const f of [-0.16, 0, 0.16]) g.box(f, -0.34, 0.78, 0.1, 0.1, 0.2, MIRE_DARK);
    g.box(0.08, -0.5, 0.3, 0.03, 0.2, 0.03, MIRE_WET).box(-0.06, -0.62, 0.52, 0.03, 0.24, 0.03, MIRE_WET);
  };
  arm(armL);
  arm(armR);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.36 * K, z: -0.1 * K },
      armL: { geo: armL, x: 0.66 * K, y: 0.4 * K, z: 0.05 * K },
      armR: { geo: armR, x: -0.66 * K, y: 0.4 * K, z: 0.05 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: the mound settles and swells, and the arms pour forward in turn, as if it rowed itself along.
      // Quicksand: the lid lifts right back and both arms rise, then it all comes down together.
      p.body!.position.y = s * 0.03 - windup * 0.05;
      p.head!.position.y = (0.36 + s * 0.02 + windup * 0.1) * K;
      p.head!.rotation.x = -0.06 - (0.06 + 0.05 * c) - windup * 0.55;
      p.armL!.rotation.x = 0.1 + s * 0.3 - windup * 1.5;
      p.armR!.rotation.x = 0.1 - s * 0.3 - windup * 1.5;
      p.armL!.rotation.z = 0.12 + windup * 0.3;
      p.armR!.rotation.z = -0.12 - windup * 0.3;
    },
  };
};

// The ground gives way: a slow ring of wet sand rolls out to the mire's edge and beads of it are thrown up.
registerFx('quicksand', (fx, ctx, e, y) => {
  const r = e.x2 || 2.5;
  fx.ring(e.x, y, e.z, 0.4, r, 0.9, MIRE_DARK, 0.75);
  fx.ring(e.x, y, e.z, 0.2, r * 0.7, 1.1, shiftHex(ctx.pal.ground, -0.2), 0.55, 0.15);
  fx.burst(e.x, y + 0.2, e.z, 16, MIRE, 2.2, 0.8, 1, KIND.drop, 1.1);
  ctx.kick(0.03);
});
// A tower caught in it: sand spatters from its foot.
registerFx('mired', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 0.7, 0.8, MIRE_DARK, 0.7);
  fx.burst(e.x, y + 0.1, e.z, 6, MIRE, 1.2, 0.6, 0.8, KIND.drop, 0.8);
});
