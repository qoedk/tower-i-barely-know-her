import { mixHex, shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** The powders it shakes out: three of the court's hues, so the cloud is never one flat colour. */
const POWDER = ['#F2A22E', '#E0689A', '#3FC4CC'];
const DARK = '#22234A';
/** Overall size: a bird about as tall as two Soldiers, and wider than the road when its tail is up. */
const K = 1.25;

/** One tail feather standing along +y from the origin: a thin quill and an enamelled eye, three shapes deep. */
function feather(g: Geo, len: number, quill: string, ring: string, eye: string): void {
  g.box(0, 0, 0, 0.045, len, 0.02, quill);
  g.box(0, len - 0.12, 0.012, 0.2, 0.2, 0.02, ring);
  g.box(0, len - 0.08, 0.026, 0.12, 0.12, 0.02, eye);
  g.box(0, len - 0.045, 0.04, 0.05, 0.05, 0.02, DARK);
}

/**
 * The Jewelled Peacock: a court automaton from the palace workshop, enamel over brass, with a winding key in its
 * back. It struts with its train half raised and its head nodding; when it means to shake out its colours it
 * stops, the tail comes up into a full fan and shivers.
 */
export const jewelledPeacock: BossBuilder = (pal) => {
  const blue = pal.colors.peacock ?? '#1E8C96',
    green = pal.colors.leaf ?? '#4F8F5E',
    gold = pal.accent,
    brass = mixHex(gold, '#7A5A22', 0.4),
    pale = pal.colors.marble ?? '#F6EEDD';
  const body = new Geo(),
    head = new Geo(),
    tail = new Geo();
  for (const g of [body, head, tail]) g.scale(K);

  // Two brass legs with the knee showing, and three-toed feet.
  for (const s of [-1, 1]) {
    body.box(s * 0.13, 0.03, 0, 0.045, 0.24, 0.045, brass).sphere(s * 0.13, 0.28, 0, 0.04, gold, 6).box(s * 0.13, 0.28, -0.02, 0.05, 0.22, 0.05, brass);
    for (const a of [-0.5, 0, 0.5]) body.push().at(s * 0.13, 0, 0).rotY(a).box(0, 0, 0.09, 0.035, 0.03, 0.18, brass).pop();
  }
  // The body: a long enamelled egg, breast forward.
  body.push().at(0, 0.66, 0).scale(1, 0.86, 1.4).sphere(0, 0, 0, 0.3, blue, 10).pop();
  body.push().at(0, 0.7, 0.3).scale(1, 1, 0.8).sphere(0, 0, 0, 0.2, shiftHex(blue, 0.05), 8).pop();
  // Folded wings: a plate each side with a gilt edge and three set stones.
  for (const s of [-1, 1]) {
    body.box(s * 0.29, 0.56, -0.04, 0.035, 0.24, 0.46, green).box(s * 0.3, 0.78, -0.04, 0.04, 0.03, 0.48, gold);
    for (let i = 0; i < 3; i++) body.box(s * 0.312, 0.64, -0.2 + i * 0.16, 0.02, 0.07, 0.07, i % 2 ? pale : gold);
  }
  // The winding key in its back: a shaft and a bow of two loops.
  body.box(0, 0.88, -0.14, 0.04, 0.2, 0.04, brass);
  for (const s of [-1, 1]) body.box(s * 0.1, 1.06, -0.14, 0.14, 0.14, 0.035, gold).box(s * 0.1, 1.1, -0.14, 0.06, 0.06, 0.04, DARK);

  // Neck and head, hinged at the breast so that it can nod.
  head.push().rotX(0.3).box(0, 0, 0, 0.11, 0.52, 0.11, blue).box(0, 0.14, 0, 0.125, 0.04, 0.125, gold).box(0, 0.3, 0, 0.125, 0.04, 0.125, gold).pop();
  head.sphere(0, 0.56, 0.19, 0.12, blue, 8);
  head.push().at(0, 0.55, 0.29).rotX(Math.PI / 2).cone(0, 0, 0, 0.045, 0.16, gold, 4).pop();
  for (const s of [-1, 1]) head.box(s * 0.105, 0.57, 0.22, 0.02, 0.06, 0.07, pale).box(s * 0.112, 0.585, 0.23, 0.02, 0.03, 0.03, DARK);
  // The crest: five wires, each with a bead.
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.3;
    head.push().at(0, 0.66, 0.16).rotZ(a).box(0, 0, 0, 0.014, 0.17, 0.014, brass).sphere(0, 0.19, 0, 0.032, i % 2 ? gold : blue, 5).pop();
  }

  // The tail: an outer fan of nine long feathers and an inner one of eight short, all in one upright plane.
  for (let i = 0; i < 9; i++) {
    tail.push().rotZ((i - 4) * 0.27);
    feather(tail, 1.06, green, gold, blue);
    tail.pop();
  }
  for (let i = 0; i < 8; i++) {
    tail.push().at(0, 0, 0.03).rotZ((i - 3.5) * 0.27);
    feather(tail, 0.68, shiftHex(green, 0.06), gold, blue);
    tail.pop();
  }
  tail.cyl(0, -0.04, 0, 0.13, 0.13, 0.1, brass, 8);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.78 * K, z: 0.3 * K },
      tail: { geo: tail, x: 0, y: 0.72 * K, z: -0.34 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: a strut. The head nods ahead of each step and the half-raised train sways behind.
      // Shake Out: the head draws back, the train comes up into a full fan and shivers.
      p.body!.position.y = Math.abs(s) * 0.025;
      p.head!.position.y = 0.78 * K + Math.abs(s) * 0.025;
      p.head!.rotation.x = s * 0.14 - windup * 0.3;
      p.tail!.rotation.x = -1.12 + c * 0.05 + windup * 1.06;
      p.tail!.rotation.z = c * 0.04 * (1 - windup) + windup * Math.sin(idle * Math.PI * 12) * 0.05;
    },
  };
};

// The tail is shaken out: three slow rings, one of each powder, and a puff of each thrown up.
registerFx('shakeOut', (fx, ctx, e, y) => {
  const r = e.x2 || 2.4;
  POWDER.forEach((hex, i) => {
    fx.ring(e.x, y, e.z, 0.3, r, 0.9 + i * 0.2, hex, 0.6, i * 0.12);
    fx.burst(e.x, y + 0.9, e.z, 10, hex, 2.4, 1.1, 1, KIND.mote, 0.7);
  });
  ctx.kick(0.02);
});
