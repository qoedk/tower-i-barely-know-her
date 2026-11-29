import { Geo } from '../geo';
import { registerBoss } from './index';

/**
 * Hrímkaldr, the Frost Jötunn: a walking glacier. Signature features: a long beard of icicles under two
 * green eyes and a pair of great curved ice horns, and fists the size of boulders on arms that reach
 * his knees. A ring of ice shards turns slowly above his shoulders.
 * Idle: he breathes, the arms swing, the shards orbit. Blizzard (wind-up): both fists go up over his head
 * and the shards rise.
 */
registerBoss('hrimkaldr', (pal) => {
  const C = pal.colors;
  const hide = '#2F5C74',
    deep = C.fjord!,
    ice = C.ice!,
    pale = '#D5ECF4',
    ridge = '#4E86A2',
    snow = C.snow!,
    green = C.auroraGreen!,
    violet = C.auroraViolet!;
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    shards = new Geo();
  const icicle = (g: Geo, x: number, y: number, z: number, w: number, h: number, hex: string) =>
    g.push().at(x, y, z).rotX(Math.PI).pyramid(0, 0, 0, w, h, w, hex).pop();

  // Short pillar legs under a torso that widens to enormous shoulders.
  for (const s of [-1, 1]) {
    body.box(s * 0.36, 0, 0, 0.46, 0.66, 0.52, deep);
    body.box(s * 0.36, 0, 0.08, 0.52, 0.2, 0.66, hide);
    body.box(s * 0.36, 0.5, 0, 0.5, 0.1, 0.56, ice);
  }
  body
    .push()
    .rotY(Math.PI / 6)
    .cyl(0, 0.6, 0, 0.6, 0.98, 1.0, hide, 6)
    .pop();
  body.box(0, 0.62, 0.2, 0.7, 0.16, 0.5, violet);
  body.box(0, 1.6, 0, 1.9, 0.14, 0.9, snow);
  // Chest plates of clear ice and a ridge of glacier spikes across the back and shoulders.
  body
    .box(-0.3, 1.1, 0.62, 0.4, 0.36, 0.1, ice)
    .box(0.3, 1.1, 0.62, 0.4, 0.36, 0.1, ice)
    .box(0, 0.76, 0.56, 0.5, 0.26, 0.1, pale);
  const spikes: [number, number, number, number][] = [
    [-0.8, -0.24, 0.28, 0.3],
    [-0.42, -0.32, 0.28, 0.42],
    [0, -0.34, 0.32, 0.5],
    [0.42, -0.32, 0.28, 0.4],
    [0.8, -0.24, 0.28, 0.28],
  ];
  // Kept low and in the body's own blue: tall pale spikes behind the head swallowed the horns and the face.
  for (const [x, z, w, h] of spikes) body.pyramid(x, 1.72, z, w, h, w, x === 0 ? ice : ridge);

  // Head: big, square and thrust forward. Heavy snow brow, wide lit eyes, sweeping horns, and the beard.
  head.box(0, 0, 0, 0.78, 0.66, 0.6, hide);
  head.box(0, 0.58, 0.02, 0.84, 0.1, 0.6, snow);
  head.box(0, 0.14, 0.31, 0.14, 0.26, 0.1, deep);
  for (const s of [-1, 1]) {
    // Eyes big enough to find from the game camera: a dark socket, a green lamp, a slit pupil. The same
    // lamps shine from the sides of the head, so he still has a face when he walks away up the island.
    head.box(s * 0.23, 0.22, 0.301, 0.32, 0.32, 0.02, deep);
    head.box(s * 0.23, 0.25, 0.32, 0.26, 0.25, 0.03, green);
    head.box(s * 0.23, 0.25, 0.345, 0.06, 0.25, 0.02, deep);
    head.box(s * 0.395, 0.25, 0.14, 0.02, 0.22, 0.2, green);
    // Horns: out, up, then hooking forward, each ending in a long pale point.
    head.box(s * 0.5, 0.36, 0, 0.3, 0.22, 0.24, ice);
    head.box(s * 0.72, 0.42, 0, 0.2, 0.46, 0.22, ice);
    head.box(s * 0.76, 0.82, 0.08, 0.18, 0.2, 0.3, ice);
    head
      .push()
      .at(s * 0.76, 0.92, 0.2)
      .rotX(Math.PI / 2)
      .pyramid(0, 0, 0, 0.16, 0.46, 0.16, pale)
      .pop();
  }
  // The beard: seven icicles, the middle ones reaching his belt.
  const beard: [number, number, number][] = [
    [-0.3, 0.12, 0.4],
    [-0.2, 0.15, 0.66],
    [-0.1, 0.16, 0.86],
    [0, 0.18, 1.02],
    [0.1, 0.16, 0.84],
    [0.2, 0.15, 0.62],
    [0.3, 0.12, 0.38],
  ];
  for (const [x, w, h] of beard) icicle(head, x, 0.08, 0.32, w, h, Math.abs(x) < 0.15 ? snow : pale);
  head.box(0, 0.02, 0.3, 0.66, 0.1, 0.12, snow);

  // Arms: a thick upper arm, a thicker forearm sheathed in ice, and a fist with knuckle spikes.
  const arm = (g: Geo, s: number) => {
    g.box(0, -0.5, 0, 0.36, 0.56, 0.4, hide);
    g.box(s * 0.02, -1.0, 0.04, 0.46, 0.56, 0.5, ice);
    g.box(s * 0.02, -1.42, 0.08, 0.6, 0.46, 0.62, hide);
    g.box(s * 0.02, -1.42, 0.4, 0.62, 0.12, 0.04, deep);
    for (const t of [-0.18, 0, 0.18]) g.pyramid(s * 0.02 + t, -0.96, 0.08, 0.14, 0.2, 0.3, pale);
    g.box(0, 0.02, 0, 0.5, 0.12, 0.5, snow);
  };
  arm(armL, -1);
  arm(armR, 1);

  // Six shards in a ring; the ring is six-fold symmetric so a sixth of a turn loops cleanly.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.95,
      z = Math.sin(a) * 0.95;
    shards.pyramid(x, 0, z, 0.14, 0.34, 0.14, i % 2 ? pale : ice);
    icicle(shards, x, 0, z, 0.14, 0.2, i % 2 ? pale : ice);
  }

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.74, z: 0.6 },
      armL: { geo: armL, x: -1.08, y: 1.62, z: 0.1 },
      armR: { geo: armR, x: 1.08, y: 1.62, z: 0.1 },
      shards: { geo: shards, x: 0, y: 2.7, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2);
      p.head!.position.y = 1.74 + s * 0.02;
      p.head!.rotation.x = 0.06 - windup * 0.3;
      p.armL!.rotation.x = s * 0.16 - windup * 2.5;
      p.armR!.rotation.x = -s * 0.16 - windup * 2.5;
      p.armL!.rotation.z = -0.1 - windup * 0.25;
      p.armR!.rotation.z = 0.1 + windup * 0.25;
      p.shards!.rotation.y = idle * (Math.PI / 3);
      p.shards!.position.y = 2.7 + s * 0.05 + windup * 0.7;
    },
  };
});
