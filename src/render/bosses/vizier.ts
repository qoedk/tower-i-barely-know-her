import { Geo } from '../geo';
import { registerBoss } from './index';

const WRAP = '#EAD9B4',
  WRAP_DARK = '#BCA67A',
  HOLLOW = '#2B1F47',
  VIOLET = '#5B3E8A',
  CORAL = '#E07A5F',
  EYE = '#8FE6D6',
  PAPER = '#F7E9CB',
  INK = '#264653';

/** One loose coil of bandage: a faceted ring with a gap, so the dark hollow inside shows through. */
function coil(g: Geo, r: number, h: number, gapAt: number): void {
  const n = 10;
  for (let i = 0; i < n; i++) {
    if (i === gapAt) continue;
    const a = (i / n) * Math.PI * 2;
    g.push()
      .rotY(a)
      .box(0, 0, r, 2 * r * Math.tan(Math.PI / n) + 0.02, h, 0.05, i % 2 ? WRAP : WRAP_DARK)
      .pop();
  }
}

/**
 * The Unravelled Vizier: an empty suit of bandages that has not noticed it is empty. No legs: the coils
 * hang in the air round a dark hollow and taper to a trailing end. A very tall official's hat, two cold
 * lamps for eyes in a black gap, and an endless scroll he is still filling in.
 * Idle: the coils turn against one another and the scroll flutters. Wind-up: the coils spread and loosen.
 */
registerBoss('vizier', () => {
  const core = new Geo(),
    coilA = new Geo(),
    coilB = new Geo(),
    coilC = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    tail = new Geo();
  // The hollow: a thin dark spindle the coils orbit.
  core.cyl(0, 0.22, 0, 0.05, 0.2, 0.5, HOLLOW, 8).cyl(0, 0.72, 0, 0.2, 0.26, 0.5, HOLLOW, 8);
  coil(coilA, 0.3, 0.2, 2);
  coilA.push().at(0, 0.24, 0).rotY(0.9);
  coil(coilA, 0.34, 0.16, 6);
  coilA.pop();
  coil(coilB, 0.4, 0.2, 7);
  coilB.push().at(0, 0.24, 0).rotY(0.5);
  coil(coilB, 0.42, 0.14, 3);
  coilB.pop();
  coil(coilC, 0.46, 0.22, 4);
  // Broad collar in violet and coral over the top coil.
  coilC.cyl(0, 0.22, 0, 0.5, 0.3, 0.1, VIOLET, 10).cyl(0, 0.3, 0, 0.36, 0.22, 0.05, CORAL, 10);
  // Trailing end: the bandage runs out below him.
  tail.cyl(0, -0.18, 0, 0.03, 0.14, 0.2, WRAP_DARK, 6);
  for (let i = 0; i < 3; i++)
    tail
      .push()
      .at(0, -0.2 - i * 0.02, -0.08 - i * 0.14)
      .rotY(i * 0.5)
      .box(0, 0, 0, 0.1, 0.02, 0.16, WRAP)
      .pop();
  // Head: a narrow wrapped block with a black gap for a face, two lamp eyes, and the hat.
  head.box(0, 0, 0, 0.3, 0.1, 0.28, WRAP_DARK);
  head.box(0, 0.1, -0.02, 0.3, 0.13, 0.24, HOLLOW);
  head.box(0, 0.23, 0, 0.32, 0.1, 0.3, WRAP);
  for (const s of [-1, 1]) {
    head.box(s * 0.075, 0.13, 0.105, 0.07, 0.07, 0.02, EYE);
    head.box(s * 0.16, 0.1, -0.02, 0.03, 0.13, 0.26, WRAP);
  }
  head.box(0.06, -0.18, 0.14, 0.07, 0.2, 0.03, WRAP_DARK);
  head.cyl(0, 0.33, 0, 0.17, 0.24, 0.5, VIOLET, 8);
  head.cyl(0, 0.4, 0, 0.19, 0.2, 0.06, CORAL, 8);
  head.cyl(0, 0.83, 0, 0.26, 0.26, 0.05, PAPER, 8);
  head.sphere(0, 0.93, 0, 0.06, CORAL, 6);
  // Left arm holds the scroll: a roll at the hand and a long sheet falling away, ruled with ink.
  armL.box(0, -0.3, 0.05, 0.1, 0.32, 0.1, WRAP).box(0, -0.34, 0.2, 0.09, 0.09, 0.3, WRAP_DARK);
  armL
    .push()
    .at(0, -0.3, 0.36)
    .rotZ(Math.PI / 2)
    .cyl(0, -0.2, 0, 0.06, 0.06, 0.4, PAPER, 7, CORAL)
    .pop();
  armL.box(0, -0.86, 0.37, 0.34, 0.56, 0.012, PAPER);
  for (let i = 0; i < 5; i++) armL.box(0, -0.4 - i * 0.09, 0.378, 0.24 - (i % 2) * 0.08, 0.02, 0.008, INK);
  armL.push().at(0, -0.86, 0.37).rotX(-0.7).box(0, -0.2, 0, 0.34, 0.2, 0.012, PAPER).pop();
  // Right arm raises a reed pen as long as his forearm.
  armR.box(0, -0.3, 0.05, 0.1, 0.32, 0.1, WRAP).box(0, -0.34, 0.2, 0.09, 0.09, 0.3, WRAP_DARK);
  armR
    .push()
    .at(0, -0.3, 0.34)
    .rotX(0.5)
    .box(0, -0.08, 0, 0.03, 0.5, 0.03, INK)
    .pyramid(0, 0.42, 0, 0.07, 0.12, 0.02, CORAL)
    .pop();
  return {
    parts: {
      core: { geo: core, x: 0, y: 0, z: 0 },
      tail: { geo: tail, x: 0, y: 0.4, z: 0 },
      coilA: { geo: coilA, x: 0, y: 0.3, z: 0 },
      coilB: { geo: coilB, x: 0, y: 0.74, z: 0 },
      coilC: { geo: coilC, x: 0, y: 1.12, z: 0 },
      head: { geo: head, x: 0, y: 1.5, z: 0.04 },
      armL: { geo: armL, x: -0.5, y: 1.4, z: 0.05 },
      armR: { geo: armR, x: 0.5, y: 1.4, z: 0.05 },
    },
    pose(p, idle, windup) {
      const a = idle * Math.PI * 2,
        s = Math.sin(a);
      const lift = 0.12 + s * 0.03,
        spread = windup * 0.16;
      p.core!.position.y = lift;
      p.tail!.position.y = 0.4 + lift;
      p.tail!.rotation.y = s * 0.4;
      p.coilA!.position.y = 0.3 + lift - spread;
      p.coilB!.position.y = 0.74 + lift + Math.sin(a + 1) * 0.015;
      p.coilC!.position.y = 1.12 + lift + spread * 0.8;
      // Whole turns per loop, so the idle cycle closes without a jump.
      p.coilA!.rotation.y = a;
      p.coilB!.rotation.y = -a;
      p.coilC!.rotation.y = s * 0.2;
      p.head!.position.y = 1.5 + lift + spread * 1.6;
      p.head!.rotation.z = s * 0.06;
      p.head!.rotation.x = -windup * 0.3;
      p.armL!.position.y = 1.4 + lift + spread;
      p.armR!.position.y = 1.4 + lift + spread;
      p.armL!.rotation.x = -0.15 + s * 0.06 - windup * 0.5;
      p.armR!.rotation.x = -0.2 + Math.sin(a * 2) * 0.12 - windup * 1.2;
      p.armL!.rotation.z = -windup * 0.5;
      p.armR!.rotation.z = windup * 0.5;
    },
  };
});
