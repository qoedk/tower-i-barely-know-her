import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * Mezzanotte, the Midnight Striker: the bronze figure that strikes the hours, come down off its clock. A machine
 * and nothing else. Signature features, readable at game zoom: a helmet that is a bell (clapper and all), a round
 * white clock dial for a chest with its hands at midnight, verdigris in every joint, and a long two-handed hammer
 * carried on the shoulder. Idle: a heavy, even tread, the dial's small hand ticking. Wind-up: the hammer goes up
 * over the bell and hangs there; it comes down when the ability lands.
 */
registerBoss('midnightStriker', (pal, big) => {
  const k = big ? 1.85 : 1.2;
  const brass = pal.colors.brass ?? pal.accent,
    bronze = shiftHex(brass, -0.2, 0.8),
    deep = shiftHex(brass, -0.34, 0.7),
    green = mixHex(pal.colors.lagoon ?? pal.water, pal.high, 0.3),
    white = pal.high,
    dark = pal.colors.lacquer ?? '#27303A',
    haft = shiftHex(pal.path, -0.3);
  const legs = new Geo(),
    body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    hand = new Geo();

  // Legs: thick bronze columns on broad feet, a green band at each knee.
  for (const s of [-1, 1]) {
    legs.box(s * 0.2 * k, 0, 0.03 * k, 0.26 * k, 0.1 * k, 0.36 * k, deep);
    legs.box(s * 0.2 * k, 0.1 * k, 0, 0.2 * k, 0.44 * k, 0.22 * k, bronze);
    legs.box(s * 0.2 * k, 0.3 * k, 0, 0.22 * k, 0.06 * k, 0.24 * k, green);
  }
  legs.box(0, 0.5 * k, 0, 0.62 * k, 0.12 * k, 0.34 * k, deep);

  // The trunk is a drum, and its face is a clock.
  body.cyl(0, 0, 0, 0.36 * k, 0.42 * k, 0.62 * k, bronze, 10);
  body.cyl(0, 0.56 * k, 0, 0.44 * k, 0.44 * k, 0.07 * k, deep, 10).cyl(0, -0.02 * k, 0, 0.39 * k, 0.39 * k, 0.07 * k, green, 10);
  body.push().at(0, 0.3 * k, 0.4 * k).rotX(Math.PI / 2);
  body.disc(0, 0, 0, 0.27 * k, brass, 14).disc(0, 0.006, 0, 0.22 * k, white, 14);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    body.disc(Math.cos(a) * 0.18 * k, 0.012, Math.sin(a) * 0.18 * k, (i % 3 ? 0.012 : 0.022) * k, dark, 5);
  }
  body.pop();
  // The long hand, fixed at twelve.
  body.box(0, 0.3 * k, 0.415 * k, 0.03 * k, 0.19 * k, 0.012 * k, dark);
  // Shoulders: two green-stained bosses.
  for (const s of [-1, 1]) body.sphere(s * 0.46 * k, 0.52 * k, 0, 0.14 * k, green, 7);

  // The short hand turns (it is a part of its own): built pointing up from the dial's centre.
  hand.box(0, 0, 0, 0.04 * k, 0.12 * k, 0.012 * k, dark).sphere(0, 0, 0, 0.03 * k, brass, 6);

  // The head: a blank bronze mask with two slots, under a bell worn as a helmet. The clapper hangs behind.
  head.box(0, 0, 0.02 * k, 0.3 * k, 0.26 * k, 0.28 * k, bronze);
  head.box(0, 0.13 * k, 0.165 * k, 0.24 * k, 0.045 * k, 0.012 * k, dark);
  head.box(0, 0.02 * k, 0.165 * k, 0.05 * k, 0.11 * k, 0.03 * k, deep);
  head.cyl(0, 0.2 * k, 0, 0.36 * k, 0.33 * k, 0.06 * k, brass, 10);
  head.cyl(0, 0.26 * k, 0, 0.31 * k, 0.2 * k, 0.26 * k, brass, 10).dome(0, 0.52 * k, 0, 0.2 * k, brass, 10, 3, 0.7);
  head.cyl(0, 0.64 * k, 0, 0.05 * k, 0.05 * k, 0.08 * k, deep, 6).box(0, 0.7 * k, 0, 0.16 * k, 0.04 * k, 0.05 * k, deep);
  head.cyl(0, 0.3 * k, 0, 0.365 * k, 0.365 * k, 0.03 * k, green, 10);
  head.sphere(0, 0.14 * k, -0.2 * k, 0.06 * k, deep, 6);

  // Left arm: hangs, a fist like a mallet.
  armL.box(0, -0.4 * k, 0, 0.17 * k, 0.4 * k, 0.19 * k, bronze).box(0, -0.44 * k, 0, 0.19 * k, 0.05 * k, 0.21 * k, green);
  armL.box(0, -0.62 * k, 0.01 * k, 0.21 * k, 0.2 * k, 0.23 * k, deep);
  // Right arm: the forearm is bent up and the hammer lies back over the shoulder. The head of the hammer is a
  // bronze block with a pale striking face either end.
  armR.box(0, -0.34 * k, 0, 0.17 * k, 0.34 * k, 0.19 * k, bronze).box(0, -0.38 * k, 0, 0.19 * k, 0.05 * k, 0.21 * k, green);
  armR.box(0, -0.42 * k, 0.12 * k, 0.19 * k, 0.17 * k, 0.3 * k, deep);
  armR.push().at(0, -0.34 * k, 0.24 * k).rotX(-0.5);
  armR.cyl(0, -0.2 * k, 0, 0.035 * k, 0.035 * k, 1.5 * k, haft, 6);
  armR.box(0, 1.2 * k, 0, 0.26 * k, 0.26 * k, 0.5 * k, deep);
  armR.box(0, 1.22 * k, 0.26 * k, 0.22 * k, 0.22 * k, 0.03 * k, white).box(0, 1.22 * k, -0.26 * k, 0.22 * k, 0.22 * k, 0.03 * k, white);
  armR.box(0, 1.17 * k, 0, 0.28 * k, 0.05 * k, 0.2 * k, green);
  armR.pop();

  const B = 0.62 * k,
    H = 1.3 * k,
    A = 1.16 * k,
    AX = 0.5 * k;
  let tick = 0;
  return {
    parts: {
      legs: { geo: legs, x: 0, y: 0, z: 0 },
      body: { geo: body, x: 0, y: B, z: 0 },
      hand: { geo: hand, x: 0, y: B + 0.3 * k, z: 0.43 * k },
      head: { geo: head, x: 0, y: H, z: 0 },
      armL: { geo: armL, x: -AX, y: A, z: 0 },
      armR: { geo: armR, x: AX, y: A, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a),
        w = windup * windup * (3 - 2 * windup);
      // The small hand steps round the dial, a twelfth at a time; it races while the hammer rises.
      tick += 1 / 60 + w * 0.5;
      p.hand!.rotation.z = -Math.floor(tick) * (Math.PI / 6);
      const tread = s * 0.03 * k;
      p.body!.position.y = B + Math.abs(tread) - w * 0.04 * k;
      p.body!.rotation.z = s * 0.03;
      p.hand!.position.y = B + 0.3 * k + Math.abs(tread) - w * 0.04 * k;
      p.head!.position.y = H + Math.abs(tread) - w * 0.04 * k;
      p.head!.rotation.y = Math.sin(a + 0.8) * 0.25 * (1 - w);
      p.head!.rotation.x = -w * 0.2;
      p.legs!.rotation.z = -s * 0.02;
      p.armL!.rotation.x = -s * 0.25 - w * 0.5;
      p.armL!.rotation.z = -0.08;
      // Rest: the hammer lies back on the shoulder. Wind-up: the shoulder heaves it upright, high over the bell.
      p.armR!.position.y = A + Math.abs(tread) + w * 0.46 * k;
      p.armR!.rotation.x = s * 0.04 + w * 0.5;
      p.armR!.rotation.z = 0.06 - w * 0.1;
    },
  };
});
