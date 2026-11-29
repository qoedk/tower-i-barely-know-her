import { mixHex, shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

const POWDER = ['#F2A22E', '#E0689A', '#3FC4CC'];
const DARK = '#22234A';
/** Overall size: his back is a tower's height and the howdah's dome clears two units. */
const K = 1.05;

/**
 * The Brass Tusker: the Maharaja's parade elephant, built in the palace workshop out of riveted brass. A barrel
 * on four pillars under a marigold caparison, a little domed howdah that nobody rides in, plate ears, pale
 * tusks capped in gilt and a trunk of jointed rings. He treads evenly and his trunk swings; when he means to spray
 * he stops, throws his head back and the trunk goes straight up.
 */
export const brassTusker: BossBuilder = (pal) => {
  const gold = pal.accent,
    brass = mixHex(gold, '#7A5A22', 0.45),
    brassDark = shiftHex(brass, -0.08),
    blue = pal.colors.peacock ?? '#1E8C96',
    pale = pal.colors.marble ?? '#F6EEDD',
    rose = pal.colors.sandstone ?? '#D99A82';
  const body = new Geo(),
    head = new Geo(),
    trunk = new Geo();
  for (const g of [body, head, trunk]) g.scale(K);

  // Four pillars for legs, each with a banded ankle and a row of toenails.
  for (const [x, z] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]] as const) {
    body.cyl(x, 0, z, 0.19, 0.17, 0.72, brass, 8);
    body.cyl(x, 0.1, z, 0.2, 0.2, 0.06, gold, 8);
    for (const a of [-0.5, 0, 0.5]) body.push().at(x, 0, z).rotY(a).box(0, 0, 0.17, 0.07, 0.07, 0.05, pale).pop();
  }
  // The barrel: a long box with a rounded back, riveted along the seam.
  body.box(0, 0.66, 0, 0.92, 0.62, 1.34, brass);
  body.push().at(0, 1.28, 0).scale(1, 0.42, 1.46).dome(0, 0, 0, 0.46, brass, 10, 3).pop();
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) body.box(s * 0.465, 0.74, -0.55 + i * 0.22, 0.02, 0.05, 0.05, brassDark);
  // The caparison: a marigold cloth to the knees with a peacock border and a row of lozenges, never a device.
  for (const s of [-1, 1]) {
    body.box(s * 0.475, 0.6, 0, 0.03, 0.72, 0.86, gold);
    body.box(s * 0.482, 0.6, 0, 0.03, 0.1, 0.9, blue);
    for (let i = 0; i < 3; i++) body.push().at(s * 0.492, 1.0, -0.26 + i * 0.26).rotX(Math.PI / 4).box(0, -0.07, 0, 0.02, 0.14, 0.14, i === 1 ? pale : rose).pop();
    for (let i = 0; i < 5; i++) body.box(s * 0.48, 0.52, -0.36 + i * 0.18, 0.03, 0.08, 0.05, pale);
  }
  body.box(0, 1.32, 0, 0.98, 0.05, 0.86, gold);
  // The howdah: a railed seat under a little dome on four posts.
  body.box(0, 1.37, 0, 0.66, 0.08, 0.66, blue);
  for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]] as const) body.box(x, 1.45, z, 0.05, 0.36, 0.05, gold);
  body.box(0, 1.45, -0.3, 0.6, 0.14, 0.04, rose).box(-0.3, 1.45, 0, 0.04, 0.14, 0.6, rose).box(0.3, 1.45, 0, 0.04, 0.14, 0.6, rose);
  body.box(0, 1.81, 0, 0.8, 0.04, 0.8, pale);
  body.cyl(0, 1.85, 0, 0.26, 0.28, 0.08, gold, 10).dome(0, 1.93, 0, 0.28, gold, 10, 3, 1.1);
  body.box(0, 2.22, 0, 0.03, 0.16, 0.03, pale).sphere(0, 2.4, 0, 0.04, pale, 6);
  // The tail: a short jointed rod with a tassel.
  body.push().at(0, 1.12, -0.68).rotX(-0.3).box(0, -0.46, 0, 0.05, 0.46, 0.05, brassDark).box(0, -0.58, 0, 0.09, 0.12, 0.09, gold).pop();

  // The head: a heavy block with a domed brow, a frontlet, plate ears and the tusks.
  head.box(0, -0.3, 0, 0.62, 0.62, 0.52, brass);
  head.push().at(0, 0.32, 0).scale(1, 0.6, 0.84).dome(0, 0, 0, 0.31, brass, 9, 3).pop();
  head.box(0, 0.02, 0.265, 0.26, 0.3, 0.02, gold).push().at(0, 0.17, 0.285).rotZ(Math.PI / 4).box(0, -0.06, 0, 0.12, 0.12, 0.02, blue).pop();
  for (const s of [-1, 1]) {
    head.push().at(s * 0.33, 0.1, -0.1).rotY(s * 0.5);
    head.box(s * 0.2, -0.42, 0, 0.44, 0.6, 0.05, brass).box(s * 0.2, -0.5, 0, 0.36, 0.12, 0.06, brassDark);
    for (let i = 0; i < 3; i++) head.box(s * (0.08 + i * 0.13), 0.1, 0.03, 0.04, 0.04, 0.02, gold);
    head.pop();
    // Eyes: a pale lens with a dark slot, under a brass lid.
    head.box(s * 0.315, 0.0, 0.14, 0.02, 0.09, 0.11, pale).box(s * 0.322, 0.02, 0.15, 0.02, 0.05, 0.05, DARK).box(s * 0.32, 0.09, 0.14, 0.04, 0.03, 0.14, brassDark);
    // Tusks: forward and a little down, capped in gilt.
    head.push().at(s * 0.2, -0.24, 0.24).rotX(1.9);
    head.cyl(0, 0, 0, 0.075, 0.03, 0.56, pale, 7).cyl(0, 0.04, 0, 0.085, 0.08, 0.08, gold, 7).sphere(0, 0.57, 0, 0.04, gold, 6);
    head.pop();
  }

  // The trunk: six jointed rings hanging from the face, curling forward at the tip.
  for (let i = 0; i < 6; i++) {
    const w = 0.25 - i * 0.026;
    trunk.box(0, -(i + 1) * 0.17, i > 3 ? (i - 3) * 0.07 : 0, w, 0.17, w, i % 2 ? brassDark : brass);
    if (i % 2 === 0) trunk.box(0, -(i + 1) * 0.17, i > 3 ? (i - 3) * 0.07 : 0, w + 0.02, 0.035, w + 0.02, gold);
  }
  trunk.box(0, -1.1, 0.26, 0.1, 0.08, 0.14, brassDark);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.22 * K, z: 0.84 * K },
      trunk: { geo: trunk, x: 0, y: 1.0 * K, z: 1.16 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: an even, heavy tread, the head nodding a little behind the step and the trunk swinging under it.
      // Wind-up: he stops, the head goes back and the trunk rises straight up over the howdah.
      p.body!.position.y = Math.abs(s) * 0.03;
      p.body!.rotation.z = s * 0.015;
      p.head!.position.y = 1.22 * K + Math.abs(c) * 0.03;
      p.head!.rotation.x = c * 0.04 - windup * 0.3;
      p.trunk!.position.y = (1.0 + windup * 0.36) * K + Math.abs(c) * 0.03;
      p.trunk!.rotation.x = s * 0.14 - windup * 2.5;
      p.trunk!.rotation.z = c * 0.05 * (1 - windup);
    },
  };
};

// The spray: three arcs of powder from the raised trunk to the tower, and the cloud bursting where it lands.
registerFx('colourSpray', (fx, ctx, e, y) => {
  const top = ctx.towerTop(e.id),
    gy = ctx.groundY(e.x2, e.z2),
    ty = Number.isNaN(top) ? gy + 0.6 : top;
  POWDER.forEach((hex, i) => {
    fx.bolt(e.x, y + 2.5, e.z, e.x2, ty + i * 0.12, e.z2, 0.09 - i * 0.02, 0.7, hex);
    fx.ring(e.x2, gy, e.z2, 0.2, 1.9, 0.9 + i * 0.2, hex, 0.6, i * 0.12);
    fx.burst(e.x2, ty, e.z2, 9, hex, 2.2, 1.1, 1, KIND.mote, 0.7);
  });
  ctx.kick(0.03);
});
