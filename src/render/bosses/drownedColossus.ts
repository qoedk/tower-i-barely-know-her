import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Shadow in the folds and breaks of the stone. Not pure black (§5.2). */
const CRACK = '#27405A';
/** Overall size: he is the largest thing that has ever walked this road. */
const K = 1.5;

/** A head of coral growing from a point: a few fingers, each tipped paler. */
function coralHead(g: Geo, x: number, y: number, z: number, k: number, hex: string, tip: string, turn: number): void {
  g.push().at(x, y, z).rotY(turn);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.push().rotY(a).rotZ(i ? -0.45 - (i % 2) * 0.2 : 0);
    g.box(0, 0, 0, 0.06 * k, (0.2 + (i % 3) * 0.07) * k, 0.06 * k, hex).box(0, (0.2 + (i % 3) * 0.07) * k, 0, 0.075 * k, 0.05 * k, 0.075 * k, tip);
    g.pop();
  }
  g.pop();
}

/** A strand of weed hanging from a point. */
function weed(g: Geo, x: number, y: number, z: number, len: number, hex: string): void {
  for (let i = 0; i < 3; i++) g.box(x + (i % 2 ? 0.02 : -0.02), y - (len * (i + 1)) / 3, z, 0.06 - i * 0.012, len / 3, 0.02, hex);
}

/**
 * The Drowned Colossus: the statue that stood over the harbour, and went down with it. He has no head (it lies
 * beside Her, and he is coming for it); coral has grown from the broken neck like a crown, and coral is what holds
 * the rest of him together. One arm ends at the elbow. The other carries a length of column for a club.
 * Idle: a slow, heavy tread, the trunk swinging over each foot. Wind-up: he plants the column, spreads the broken
 * arm and the coral crown lifts.
 */
export const drownedColossus: BossBuilder = (pal) => {
  const marble = pal.colors.marble ?? pal.high,
    stone = mixHex(marble, pal.colors.abyss ?? pal.waterDeep, 0.16),
    shade = mixHex(marble, pal.colors.abyss ?? pal.waterDeep, 0.34),
    coral = pal.colors.coral ?? '#E9836B',
    tip = mixHex(coral, marble, 0.5),
    kelp = pal.colors.kelp ?? '#3E8C6C',
    bronze = pal.accent;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo();
  for (const g of [body, head, armL, armR]) g.scale(K);

  // Legs like pillars, with a band at the knee and the straps of a sandal cut into the foot.
  for (const s of [-1, 1]) {
    body.box(s * 0.2, 0, 0.05, 0.26, 0.1, 0.4, shade);
    body.box(s * 0.2, 0.1, 0, 0.22, 0.5, 0.24, stone);
    body.box(s * 0.2, 0.34, 0, 0.25, 0.05, 0.27, bronze);
    body.box(s * 0.2, 0.6, 0, 0.26, 0.12, 0.28, marble);
    for (const dz of [0.1, 0.2]) body.box(s * 0.2, 0.1, dz, 0.27, 0.02, 0.03, CRACK);
  }
  // The kilt: a row of stone pleats under a broad belt.
  body.box(0, 0.7, 0, 0.7, 0.24, 0.36, stone);
  for (let i = 0; i < 5; i++) body.box(-0.28 + i * 0.14, 0.56, 0.16, 0.11, 0.2, 0.05, i % 2 ? shade : marble);
  body.box(0, 0.92, 0, 0.74, 0.09, 0.4, bronze).box(0, 0.92, 0.2, 0.14, 0.11, 0.03, shiftHex(bronze, -0.1));
  // The trunk: a moulded cuirass, split by one long crack that the coral has filled.
  body.box(0, 1.0, 0, 0.68, 0.3, 0.38, marble);
  body.box(0, 1.3, 0, 0.84, 0.36, 0.44, marble);
  for (const s of [-1, 1]) body.box(s * 0.2, 1.36, 0.225, 0.3, 0.22, 0.02, stone).box(s * 0.13, 1.04, 0.195, 0.2, 0.2, 0.02, stone);
  body.push().at(0.04, 1.02, 0.232).rotZ(0.35).box(0, 0, 0, 0.05, 0.62, 0.02, CRACK).box(0.012, 0.05, 0.006, 0.03, 0.5, 0.02, coral).pop();
  // The shoulders. The left is whole; the right has lost a corner.
  body.box(-0.5, 1.4, 0, 0.3, 0.26, 0.44, stone).box(0.5, 1.42, 0, 0.26, 0.22, 0.4, stone);
  body.push().at(0.6, 1.62, 0.1).rotZ(0.5).box(0, 0, 0, 0.12, 0.1, 0.2, shade).pop();
  // What the sea has added: coral on a shoulder and a hip, weed from the belt and the broken arm.
  coralHead(body, -0.52, 1.66, -0.04, 0.9, coral, tip, 0.4);
  coralHead(body, 0.34, 0.98, 0.2, 0.6, tip, marble, 1.2);
  weed(body, -0.3, 0.92, 0.21, 0.4, kelp);
  weed(body, 0.26, 0.6, 0.2, 0.3, kelp);
  for (const [x, y] of [[-0.26, 1.2], [0.28, 1.5], [0.1, 0.74]] as const) body.push().at(x, y, 0.224).rotX(Math.PI / 2).cyl(0, 0, 0, 0.04, 0.022, 0.04, tip, 6, CRACK).pop();

  // Where the head was: a broken neck, and a crown of coral growing from it.
  head.cyl(0, 0, 0, 0.17, 0.15, 0.12, stone, 8, CRACK);
  head.push().at(-0.08, 0.1, 0.04).rotZ(0.3).box(0, 0, 0, 0.14, 0.12, 0.16, marble).pop();
  head.box(0.1, 0.1, -0.06, 0.1, 0.07, 0.12, shade);
  coralHead(head, 0, 0.1, 0, 1.45, coral, tip, 0.2);
  coralHead(head, 0.02, 0.12, 0.02, 0.9, tip, marble, 0.9);

  // The left arm hangs from the shoulder and carries a length of fluted column, held half-way down like a club.
  armL.box(0, -0.42, 0, 0.24, 0.44, 0.26, marble);
  armL.box(0, -0.48, 0, 0.27, 0.07, 0.29, bronze);
  armL.box(0, -0.86, 0.04, 0.22, 0.4, 0.24, stone);
  armL.box(0, -1.0, 0.1, 0.26, 0.18, 0.3, marble);
  armL.push().at(0, -0.94, 0.14).rotX(0.5);
  armL.cyl(0, -0.7, 0, 0.13, 0.12, 1.5, marble, 8, shade);
  armL.cyl(0, 0.8, 0, 0.12, 0.17, 0.07, marble, 8).box(0, 0.87, 0, 0.36, 0.08, 0.36, stone);
  for (const a of [0.4, 1.2, 2.0]) armL.box(Math.cos(a) * 0.125, -0.6, Math.sin(a) * 0.125, 0.02, 1.2, 0.02, shade);
  armL.box(0, -0.2, 0, 0.3, 0.07, 0.3, kelp);
  armL.pop();

  // The right arm ends at the elbow: a jagged break, coral, and a long trail of weed.
  armR.box(0, -0.4, 0, 0.24, 0.42, 0.26, marble);
  armR.box(0, -0.46, 0, 0.27, 0.07, 0.29, bronze);
  armR.push().at(0.03, -0.5, 0).rotZ(0.25).box(0, 0, 0, 0.2, 0.12, 0.22, shade).pop();
  coralHead(armR, 0, -0.44, 0.02, 0.8, coral, tip, 2.2);
  armR.push().at(0, -0.44, 0).rotX(Math.PI).box(0, 0, 0, 0.001, 0.001, 0.001, shade).pop();
  weed(armR, -0.04, -0.46, 0.1, 0.56, kelp);
  weed(armR, 0.06, -0.46, -0.06, 0.4, kelp);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.66 * K, z: 0 },
      armL: { geo: armL, x: 0.6 * K, y: 1.58 * K, z: 0.02 },
      armR: { geo: armR, x: -0.6 * K, y: 1.6 * K, z: 0.02 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      p.body!.position.y = Math.abs(s) * 0.035;
      p.body!.rotation.z = s * 0.045 * (1 - w);
      p.body!.rotation.y = c * 0.05 * (1 - w);
      p.head!.position.y = 1.66 * K + Math.abs(s) * 0.035 + w * 0.16;
      p.head!.rotation.y = idle * Math.PI * 2 * 0 + w * 0.6;
      p.armL!.rotation.x = s * 0.1 - w * 0.5;
      p.armL!.rotation.z = 0.1 + w * 0.12;
      p.armR!.rotation.x = -s * 0.16;
      p.armR!.rotation.z = -0.16 - w * 0.9;
    },
  };
};
