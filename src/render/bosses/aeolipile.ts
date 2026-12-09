import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Aeolipile: the steam engine the city's engineers built and never found a use for, out for a walk. A bronze
 * cauldron on three splayed legs with a firebox under it, two pipes standing up from the lid, and between them a
 * hollow ball with two bent nozzles that turns in its own steam. Signature features, readable at game zoom: the
 * ball held high between its two uprights, and the tripod waddle. Idle: it rocks from leg to leg and the ball
 * turns over slowly. Wind-up (the vent): it squats, the lid lifts, and the ball spins up until it blurs.
 */
registerBoss('aeolipile', (pal, big) => {
  const k = big ? 1.5 : 1.15;
  const c = pal.colors;
  const bronze = c.bronze ?? pal.enemyTrim, gold = c.lampGold ?? pal.accent, terra = c.terracotta ?? pal.accent, stone = c.limestone ?? pal.high;
  const dark = mixHex(bronze, '#2B2B33', 0.55), bright = shiftHex(bronze, 0.1), soot = mixHex(bronze, '#2B2B33', 0.8);
  const body = new Geo(), ball = new Geo(), lid = new Geo();

  // Three legs, splayed, each ending in a flat foot: one in front, two behind.
  for (const a of [Math.PI / 2, Math.PI / 2 + 2.1, Math.PI / 2 - 2.1]) {
    const x = Math.cos(a) * 0.42 * k, z = Math.sin(a) * 0.42 * k;
    body.push().at(x * 0.72, 0.02 * k, z * 0.72).rotY(-a + Math.PI / 2).rotX(-0.32).box(0, 0, 0, 0.11 * k, 0.5 * k, 0.11 * k, dark).pop();
    body.box(x, 0, z, 0.2 * k, 0.05 * k, 0.2 * k, bronze);
  }
  // The firebox: a dark drum with a grate that glows, which is as near as it comes to a face.
  body.cyl(0, 0.28 * k, 0, 0.3 * k, 0.34 * k, 0.2 * k, soot, 8);
  body.box(0, 0.31 * k, 0.33 * k, 0.26 * k, 0.12 * k, 0.03 * k, gold);
  for (const s of [-0.08, 0, 0.08]) body.box(s * k, 0.31 * k, 0.345 * k, 0.025 * k, 0.12 * k, 0.012, soot);
  // The stoking door at the back glows too, and a bent flue stands over it: most of the road is walked away from the camera.
  body.box(0, 0.32 * k, -0.33 * k, 0.2 * k, 0.1 * k, 0.03 * k, gold).box(0, 0.36 * k, -0.345 * k, 0.2 * k, 0.02 * k, 0.012, soot);
  body.box(0, 0.6 * k, -0.52 * k, 0.1 * k, 0.5 * k, 0.1 * k, dark).box(0, 1.1 * k, -0.52 * k, 0.15 * k, 0.07 * k, 0.15 * k, terra);
  // The cauldron: wide at the shoulder, a rolled rim, two ring handles, a row of rivets.
  body.cyl(0, 0.48 * k, 0, 0.36 * k, 0.5 * k, 0.16 * k, bronze, 10);
  body.cyl(0, 0.64 * k, 0, 0.5 * k, 0.46 * k, 0.24 * k, bronze, 10);
  body.cyl(0, 0.88 * k, 0, 0.5 * k, 0.5 * k, 0.05 * k, bright, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    body.box(Math.cos(a) * 0.49 * k, 0.7 * k, Math.sin(a) * 0.49 * k, 0.05 * k, 0.05 * k, 0.05 * k, bright);
  }
  for (const s of [-1, 1]) body.box(s * 0.54 * k, 0.72 * k, 0, 0.06 * k, 0.14 * k, 0.2 * k, dark);
  // Two eyes over the grate: rivets with a pale ring, so that it has somewhere to look from.
  for (const s of [-1, 1]) body.box(s * 0.14 * k, 0.72 * k, 0.5 * k, 0.1 * k, 0.1 * k, 0.012, stone).box(s * 0.14 * k, 0.745 * k, 0.508 * k, 0.045 * k, 0.05 * k, 0.012, soot);
  // The two uprights that carry the ball and feed it steam.
  for (const s of [-1, 1]) {
    body.box(s * 0.34 * k, 0.93 * k, 0, 0.08 * k, 0.56 * k, 0.08 * k, dark);
    body.box(s * 0.3 * k, 1.42 * k, 0, 0.14 * k, 0.1 * k, 0.12 * k, bright);
  }

  // The lid, which the pressure lifts.
  lid.cyl(0, 0, 0, 0.42 * k, 0.3 * k, 0.07 * k, bright, 10);
  lid.cyl(0, 0.07 * k, 0, 0.07 * k, 0.05 * k, 0.07 * k, terra, 6);

  // The ball: geometry about its own axle, so it turns in place. Two nozzles bent opposite ways.
  ball.sphere(0, 0, 0, 0.26 * k, bright, 8);
  ball.push().rotZ(Math.PI / 2).cyl(0, -0.25 * k, 0, 0.24 * k, 0.24 * k, 0.03 * k, bright, 8).cyl(0, 0.22 * k, 0, 0.24 * k, 0.24 * k, 0.03 * k, bright, 8).pop();
  for (const s of [-1, 1]) {
    ball.box(0, s * 0.32 * k - 0.04 * k, 0, 0.08 * k, 0.16 * k, 0.08 * k, dark);
    ball.box(0, s * 0.38 * k - 0.04 * k, s * 0.09 * k, 0.08 * k, 0.08 * k, 0.22 * k, dark);
    ball.box(0, s * 0.38 * k - 0.05 * k, s * 0.21 * k, 0.1 * k, 0.1 * k, 0.05 * k, gold);
  }

  const BY = 1.47 * k, LY = 0.93 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      lid: { geo: lid, x: 0, y: LY, z: 0 },
      ball: { geo: ball, x: 0, y: BY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      const squat = w * 0.1 * k, shake = w * Math.sin(a * 9) * 0.012 * k;
      p.body!.rotation.z = s * 0.06 * (1 - w);
      p.body!.position.y = -squat;
      p.body!.position.x = shake;
      p.lid!.position.y = LY - squat + (0.02 + Math.abs(Math.sin(a * 2)) * 0.015) * k + w * (0.1 + Math.sin(a * 7) * 0.03) * k;
      p.lid!.rotation.z = s * 0.06 * (1 - w) + w * Math.sin(a * 5) * 0.12;
      p.ball!.position.y = BY - squat;
      p.ball!.position.x = shake - s * 0.03 * k * (1 - w);
      // One slow turn to a loop of the idle, so it never jumps; the wind-up winds a good many more onto it.
      p.ball!.rotation.x = a + w * 22;
    },
  };
});
