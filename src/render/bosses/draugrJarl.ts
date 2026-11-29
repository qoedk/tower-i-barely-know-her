import { Geo } from '../geo';
import { registerBoss } from './index';

/**
 * The Draugr Jarl: a barrow-wight, legless, drifting on a ragged cloak that tapers to nothing.
 * Signature features: a skull under a crown of huge antlers with two burning green eyes, and a round
 * shield almost as big as he is. Idle: he hovers and the shield sways. Shield Wall (wind-up): the shield
 * swings up in front of him and the antlers dip.
 */
registerBoss('draugrJarl', (pal) => {
  const k = 1.2;
  const C = pal.colors;
  const bone = '#DCEBF0',
    ice = C.ice!,
    dark = C.night!,
    cloth = '#4A2380',
    violet = C.auroraViolet!,
    green = C.auroraGreen!,
    iron = '#33526A';
  const body = new Geo(),
    head = new Geo(),
    shield = new Geo(),
    arm = new Geo();

  // No legs: a cloak that narrows to a wisp above the ground, with torn strips.
  body.cyl(0, 0.1 * k, 0, 0.04 * k, 0.34 * k, 0.6 * k, cloth, 7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    body
      .push()
      .at(Math.cos(a) * 0.2 * k, 0.5 * k, Math.sin(a) * 0.2 * k)
      .rotX(Math.PI)
      .pyramid(0, 0, 0, 0.12 * k, (0.34 + (i % 2) * 0.12) * k, 0.12 * k, i % 2 ? violet : cloth)
      .pop();
  }
  // Rib cage: a dark hollow chest barred with pale ribs, under wide iron shoulders.
  body.box(0, 0.68 * k, 0, 0.4 * k, 0.36 * k, 0.26 * k, dark);
  for (let r = 0; r < 3; r++)
    body.box(0, (0.72 + r * 0.1) * k, 0.131 * k, (0.34 - r * 0.03) * k, 0.045 * k, 0.02 * k, bone);
  body.box(0, 0.7 * k, 0.14 * k, 0.05 * k, 0.32 * k, 0.02 * k, bone);
  body.box(0, 1.02 * k, 0, 0.78 * k, 0.12 * k, 0.32 * k, iron);
  for (const s of [-1, 1]) body.pyramid(s * 0.36 * k, 1.14 * k, 0, 0.16 * k, 0.2 * k, 0.2 * k, ice);
  body.box(0, 0.98 * k, -0.17 * k, 0.6 * k, 0.16 * k, 0.06 * k, violet);

  // Skull: broad brow, narrow jaw, two big lit sockets.
  head.box(0, 0.08 * k, 0, 0.3 * k, 0.24 * k, 0.28 * k, bone);
  head.box(0, 0, 0.03 * k, 0.2 * k, 0.1 * k, 0.2 * k, bone);
  for (let t = -1; t <= 1; t++) head.box(t * 0.055 * k, 0.0, 0.131 * k, 0.03 * k, 0.07 * k, 0.012, dark);
  head.box(0, 0.3 * k, 0, 0.34 * k, 0.06 * k, 0.32 * k, iron);
  for (const s of [-1, 1]) {
    head.box(s * 0.075 * k, 0.15 * k, 0.136 * k, 0.1 * k, 0.1 * k, 0.02 * k, dark);
    head.box(s * 0.075 * k, 0.165 * k, 0.15 * k, 0.065 * k, 0.065 * k, 0.02 * k, green);
    // Antlers: a main beam sweeping out and up, with three tines.
    head
      .push()
      .at(s * 0.14 * k, 0.34 * k, 0)
      .rotZ(-s * 0.9);
    head.box(0, 0, 0, 0.07 * k, 0.4 * k, 0.07 * k, bone);
    head
      .push()
      .at(0, 0.4 * k, 0)
      .rotZ(s * 0.7);
    head.box(0, 0, 0, 0.06 * k, 0.42 * k, 0.06 * k, bone);
    head
      .push()
      .at(0, 0.16 * k, 0)
      .rotZ(-s * 1.1)
      .box(0, 0, 0, 0.045 * k, 0.24 * k, 0.045 * k, bone)
      .pop();
    head
      .push()
      .at(0, 0.42 * k, 0)
      .rotZ(s * 0.5)
      .box(0, 0, 0, 0.045 * k, 0.22 * k, 0.045 * k, ice)
      .pop();
    head.pop();
    head
      .push()
      .at(0, 0.2 * k, 0)
      .rotZ(s * 1.3)
      .box(0, 0, 0, 0.045 * k, 0.2 * k, 0.045 * k, bone)
      .pop();
    head.pop();
  }

  // The shield: iron rim, violet face, a green boss and four pale rivets.
  shield.push().rotX(Math.PI / 2);
  shield.cyl(0, 0, 0, 0.46 * k, 0.46 * k, 0.07 * k, iron, 12, violet);
  shield.pop();
  shield
    .push()
    .at(0, 0, 0.071 * k)
    .rotX(Math.PI / 2);
  shield.disc(0, 0, 0, 0.46 * k, ice, 12, 0.39 * k).disc(0, 0.001, 0, 0.24 * k, cloth, 12, 0.2 * k);
  shield.pop();
  shield
    .push()
    .at(0, 0, 0.07 * k)
    .rotX(Math.PI / 2)
    .dome(0, 0, 0, 0.12 * k, green, 8, 2, 0.7)
    .pop();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    shield.box(
      Math.cos(a) * 0.31 * k,
      Math.sin(a) * 0.31 * k - 0.025 * k,
      0.07 * k,
      0.05 * k,
      0.05 * k,
      0.03 * k,
      bone,
    );
  }
  shield.box(0.1 * k, -0.04 * k, -0.12 * k, 0.07 * k, 0.07 * k, 0.26 * k, bone);

  // The other arm: long bones, a claw, and a notched barrow-blade.
  arm.box(0, -0.3 * k, 0, 0.07 * k, 0.32 * k, 0.07 * k, bone);
  arm.box(0, -0.56 * k, 0.04 * k, 0.06 * k, 0.28 * k, 0.06 * k, bone);
  arm.box(0, -0.66 * k, 0.06 * k, 0.12 * k, 0.1 * k, 0.12 * k, bone);
  arm.box(0, -0.62 * k, 0.12 * k, 0.04 * k, 0.04 * k, 0.6 * k, ice);
  arm.box(0, -0.64 * k, 0.5 * k, 0.04 * k, 0.1 * k, 0.12 * k, ice);
  arm.box(0, -0.66 * k, 0.16 * k, 0.16 * k, 0.04 * k, 0.04 * k, iron);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.14 * k, z: 0.02 },
      shield: { geo: shield, x: -0.42 * k, y: 0.66 * k, z: 0.3 * k },
      arm: { geo: arm, x: 0.44 * k, y: 1.08 * k, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      const hover = (0.06 + s * 0.04) * k;
      p.body!.position.y = hover;
      p.head!.position.y = 1.14 * k + hover + c * 0.012;
      p.head!.rotation.x = windup * 0.35;
      p.shield!.position.x = (-0.42 + windup * 0.36) * k;
      p.shield!.position.y = 0.66 * k + hover + windup * 0.28 * k;
      p.shield!.position.z = (0.3 + windup * 0.22) * k;
      p.shield!.rotation.z = s * 0.06 * (1 - windup);
      p.arm!.position.y = 1.08 * k + hover;
      p.arm!.rotation.x = -0.25 + c * 0.1 - windup * 0.7;
    },
  };
});
