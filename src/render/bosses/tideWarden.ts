import { K as KIND, registerFx } from '../fx/effects';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Sea-dulled plate and the dark of its joints. Not pure black (§5.2). */
const PLATE = '#5C7480';
const PLATE_LIGHT = '#7E97A1';
const JOINT = '#24313B';
const WRACK = '#55733F';
const LAMP = '#CFF3EA';
/** Overall size: he stands well clear of everything else on the road. */
const K = 1.42;

/** A cluster of barnacles on a face that looks along +z: small pale cones, each with a dark mouth. */
function barnacles(g: Geo, x: number, y: number, z: number, n: number, pale: string, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = seed * 1.7 + i * 2.4,
      r = 0.035 + ((i * 7 + seed) % 3) * 0.012;
    g.push().at(x + Math.cos(a) * 0.07 * (i ? 1 : 0), y + Math.sin(a) * 0.06 * (i ? 1 : 0), z).rotX(Math.PI / 2);
    g.cyl(0, 0, 0, r, r * 0.55, r * 1.1, pale, 6, JOINT);
    g.pop();
  }
}

/** A strand of wrack hanging from a point: three short links, each a little thinner. */
function wrack(g: Geo, x: number, y: number, z: number, len: number): void {
  for (let i = 0; i < 3; i++) g.box(x + (i % 2 ? 0.015 : -0.015), y - (len * (i + 1)) / 3, z, 0.05 - i * 0.01, len / 3, 0.02, WRACK);
}

/**
 * The Tide Warden: a knight who set out across the sands one evening and has been walking under the bay ever
 * since. Tall, in plate that the sea has dulled and the barnacles have claimed, a great helm with one lit slit,
 * a crest of wrack, a ship's lantern held high in one hand and an anchor on its chain in the other.
 */
export const tideWarden: BossBuilder = (pal) => {
  const pale = pal.high,
    gilt = pal.accent,
    cloth = pal.colors.slate ?? '#44586C';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // Legs: greaves and sabatons, with a knee cop on each, standing a little apart.
  for (const s of [-1, 1]) {
    body.box(s * 0.17, 0, 0.04, 0.2, 0.09, 0.32, JOINT);
    body.box(s * 0.17, 0.09, 0, 0.17, 0.42, 0.2, PLATE);
    body.box(s * 0.17, 0.46, 0.03, 0.2, 0.1, 0.22, PLATE_LIGHT);
    body.box(s * 0.17, 0.56, 0, 0.16, 0.2, 0.19, JOINT);
  }
  // The skirt of the surcoat: sea-grey cloth cut in three tongues, with a plain band of two wave lines.
  body.box(0, 0.6, 0, 0.56, 0.2, 0.3, cloth);
  for (const dx of [-0.19, 0, 0.19]) body.box(dx, 0.44, 0.13, 0.15, 0.17, 0.03, cloth);
  // The cuirass, a belt and a gilt buckle gone green at the edges.
  body.box(0, 0.8, 0, 0.6, 0.5, 0.36, PLATE);
  body.box(0, 0.8, 0, 0.62, 0.07, 0.38, JOINT).box(0, 0.8, 0.19, 0.1, 0.08, 0.02, gilt);
  body.box(0, 1.02, 0.185, 0.36, 0.2, 0.012, cloth);
  for (const [dy, w] of [[1.08, 0.26], [1.14, 0.18]] as const) body.box(0, dy, 0.193, w, 0.022, 0.006, pale);
  // The gorget and the broad pauldrons.
  body.box(0, 1.3, 0, 0.4, 0.09, 0.3, JOINT);
  for (const s of [-1, 1]) {
    body.box(s * 0.4, 1.16, 0, 0.3, 0.2, 0.4, PLATE_LIGHT);
    body.box(s * 0.44, 1.1, 0, 0.26, 0.07, 0.42, PLATE);
  }
  // What the sea has added.
  barnacles(body, -0.2, 0.98, 0.186, 4, pale, 1);
  barnacles(body, 0.22, 0.9, 0.186, 3, pale, 2);
  barnacles(body, 0.17, 0.3, 0.106, 3, pale, 3);
  barnacles(body, -0.42, 1.27, 0.206, 3, pale, 4);
  wrack(body, -0.5, 1.12, 0.12, 0.42);
  wrack(body, 0.52, 1.1, -0.06, 0.34);
  wrack(body, 0.26, 0.62, 0.16, 0.3);

  // The great helm: a flat-topped barrel with a brow band, one lit slit and breaths punched below it.
  head.cyl(0, 0, 0, 0.21, 0.23, 0.36, PLATE, 10, PLATE_LIGHT);
  head.cyl(0, 0.36, 0, 0.24, 0.2, 0.06, PLATE_LIGHT, 10);
  head.box(0, 0.2, 0.2, 0.34, 0.045, 0.06, JOINT).box(0, 0.208, 0.215, 0.26, 0.026, 0.04, LAMP);
  head.box(0, 0.04, 0.215, 0.035, 0.2, 0.03, PLATE_LIGHT);
  for (const dx of [-0.09, -0.05, 0.05, 0.09]) head.box(dx, 0.09, 0.212, 0.018, 0.05, 0.02, JOINT);
  barnacles(head, 0.13, 0.31, 0.2, 3, pale, 5);
  // The crest: a ridge of wrack where a plume once was, trailing down the back.
  for (let i = 0; i < 5; i++) head.box(0, 0.4 - i * 0.02, 0.1 - i * 0.09, 0.05, 0.16 + (i % 2) * 0.05, 0.08, WRACK);
  wrack(head, 0, 0.32, -0.26, 0.4);

  // Arms hang from the shoulder pivot. The left holds the lantern out on a short chain.
  const arm = (g: Geo): void => {
    g.box(0, -0.4, 0, 0.17, 0.4, 0.19, PLATE);
    g.box(0, -0.46, 0, 0.19, 0.09, 0.21, PLATE_LIGHT);
    g.box(0, -0.78, 0.02, 0.16, 0.34, 0.18, PLATE);
    g.box(0, -0.9, 0.03, 0.2, 0.14, 0.22, JOINT);
  };
  arm(armL);
  armL.box(0, -1.08, 0.06, 0.02, 0.2, 0.02, JOINT);
  armL.box(0, -1.14, 0.06, 0.2, 0.04, 0.2, JOINT);
  armL.box(0, -1.4, 0.06, 0.16, 0.26, 0.16, LAMP);
  for (const [dx, dz] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]] as const)
    armL.box(dx, -1.42, 0.06 + dz, 0.025, 0.3, 0.025, JOINT);
  armL.box(0, -1.45, 0.06, 0.22, 0.04, 0.22, JOINT);
  barnacles(armL, 0.04, -0.62, 0.112, 3, pale, 6);

  // The right carries the anchor by its ring, shank down: a stock across the top and two broad flukes.
  arm(armR);
  armR.push().at(0, -1.0, 0.08).scale(1.3);
  armR.cyl(0, -0.02, 0, 0.07, 0.07, 0.04, gilt, 8);
  armR.box(0, -0.84, 0, 0.07, 0.84, 0.07, JOINT);
  armR.box(0, -0.2, 0, 0.5, 0.06, 0.06, PLATE);
  for (const s of [-1, 1]) {
    armR.push().at(0, -0.84, 0).rotZ(s * 0.95);
    armR.box(0.19, -0.035, 0, 0.4, 0.08, 0.08, JOINT);
    armR.at(0.38, 0, 0).rotZ(s * 0.5).pyramid(0, 0, 0, 0.2, 0.24, 0.1, PLATE_LIGHT);
    armR.pop();
  }
  armR.pop();
  wrack(armR, 0.02, -0.42, 0.1, 0.3);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.38 * K, z: 0.02 },
      armL: { geo: armL, x: 0.5 * K, y: 1.3 * K, z: 0.02 },
      armR: { geo: armR, x: -0.5 * K, y: 1.3 * K, z: 0.02 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: a heavy, even tread. The lantern is held out ahead and swings a little behind the step; the helm
      // turns slowly from side to side, looking for the shore. Wind-up: the anchor is drawn back over the
      // shoulder and the lantern goes up at arm's length.
      p.body!.position.y = Math.abs(s) * 0.03;
      p.body!.rotation.z = s * 0.025;
      p.head!.position.y = 1.38 * K + Math.abs(s) * 0.03;
      p.head!.rotation.y = c * 0.35 * (1 - windup);
      p.armL!.rotation.x = -1.15 + c * 0.06 - windup * 1.2;
      p.armL!.rotation.z = 0.1;
      p.armR!.rotation.x = s * 0.12 + windup * 2.3;
      p.armR!.rotation.z = -0.34 - windup * 0.2;
    },
  };
};

// The anchor is cast: a dark chain from his hand to the tower, and the blow where it lands.
registerFx('anchorCast', (fx, ctx, e, y) => {
  const top = ctx.towerTop(e.id),
    ty = Number.isNaN(top) ? ctx.groundY(e.x2, e.z2) + 0.6 : top - 0.2;
  fx.bolt(e.x, y + 1.9, e.z, e.x2, ty, e.z2, 0.07, 0.6, JOINT);
  fx.bolt(e.x, y + 1.9, e.z, e.x2, ty, e.z2, 0.03, 0.6, PLATE_LIGHT);
  fx.ring(e.x2, ctx.groundY(e.x2, e.z2), e.z2, 0.2, 0.9, 0.6, JOINT, 0.6);
  fx.burst(e.x2, ty, e.z2, 8, PLATE_LIGHT, 1.6, 0.5, 0.8, KIND.shard, 0.8);
  ctx.kick(0.02);
});
