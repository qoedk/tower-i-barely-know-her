import { Geo } from '../geo';
import { registerBoss } from './index';

const HIDE = '#9A4B32',
  HIDE_DARK = '#6E3524',
  HORN = '#F4EFE6',
  MUZZLE = '#E8C9A0',
  HOOF = '#1B4965';

/** One great horn: a chain of tapering segments sweeping out, up and forward from the brow. */
function horn(g: Geo, side: number): void {
  let x = side * 0.24,
    y = 0.28,
    z = 0.02,
    r = 0.15,
    i = 0;
  const steps: [number, number, number][] = [
    [0.24, 0.03, 0],
    [0.2, 0.14, 0.02],
    [0.1, 0.24, 0.07],
    [-0.03, 0.24, 0.12],
    [-0.1, 0.18, 0.12],
  ];
  for (const [dx, dy, dz] of steps) {
    const nx = x + side * dx,
      ny = y + dy,
      nz = z + dz;
    const len = Math.hypot(nx - x, ny - y, nz - z);
    g.push()
      .at(x, y, z)
      .rotY(Math.atan2(nx - x, nz - z))
      .rotX(Math.acos((ny - y) / len));
    // Dark horn, pale tip: it has to read against white marble.
    g.cyl(0, 0, 0, r, r * 0.76, len * 1.08, i++ < 3 ? HOOF : HORN, 6).pop();
    x = nx;
    y = ny;
    z = nz;
    r *= 0.76;
  }
}

/**
 * The Minotaur of the Ninth Stair. Nothing about him is a man in a mask: a bull's head as wide as his
 * chest with horns that out-span his shoulders, a mountain of mane, hooves and a tufted tail.
 * Idle: he sways and snorts. Wind-up: the head drops, horns forward, and one hoof paws the ground.
 */
registerBoss('minotaur', () => {
  const legL = new Geo(),
    legR = new Geo(),
    body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    tail = new Geo();
  for (const leg of [legL, legR]) {
    // Digitigrade: thick thigh, thin shank raked back, a dark hoof.
    leg.box(0, -0.3, 0.02, 0.24, 0.32, 0.28, HIDE);
    leg.push().at(0, -0.3, 0).rotX(-0.35).box(0, -0.22, 0, 0.13, 0.24, 0.14, HIDE_DARK).pop();
    leg.box(0, -0.52, 0.08, 0.18, 0.1, 0.24, HOOF);
  }
  // Hunched barrel chest rising into a shaggy hump behind the head.
  body.box(0, 0.5, 0, 0.5, 0.2, 0.34, HIDE_DARK);
  body.box(0, 0.68, 0.04, 0.86, 0.42, 0.52, HIDE);
  body.box(0, 1.06, -0.08, 0.7, 0.24, 0.46, HIDE_DARK);
  body.box(0, 1.26, -0.14, 0.44, 0.14, 0.34, HIDE_DARK);
  body.box(0, 0.5, 0.18, 0.3, 0.2, 0.06, MUZZLE);
  // Head: a broad skull, a long pale muzzle with dark nostrils, a ring, small eyes under a heavy brow.
  head.box(0, 0, 0, 0.56, 0.36, 0.4, HIDE);
  head.box(0, 0.28, 0.06, 0.6, 0.1, 0.34, HIDE_DARK);
  head.box(0, -0.06, 0.24, 0.36, 0.24, 0.3, MUZZLE);
  for (const s of [-1, 1]) {
    head.box(s * 0.09, 0.06, 0.39, 0.06, 0.05, 0.02, HIDE_DARK);
    head.box(s * 0.17, 0.17, 0.2, 0.1, 0.08, 0.02, HORN);
    head.box(s * 0.17, 0.18, 0.21, 0.04, 0.05, 0.02, HOOF);
    head
      .push()
      .at(s * 0.3, 0.16, -0.06)
      .rotZ(s * -0.5)
      .box(s * 0.08, 0, 0, 0.18, 0.08, 0.1, HIDE)
      .pop();
    horn(head, s);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    head.box(Math.cos(a) * 0.07, -0.13 + Math.sin(a) * 0.07, 0.4, 0.035, 0.035, 0.03, '#3A5BA0');
  }
  // Arms: huge forearms that hang almost to the knee, three-knuckled fists.
  for (const [arm, s] of [
    [armL, -1],
    [armR, 1],
  ] as const) {
    arm.box(0, -0.3, 0, 0.2, 0.34, 0.24, HIDE);
    arm.box(s * 0.02, -0.66, 0.04, 0.26, 0.38, 0.3, HIDE_DARK);
    arm.box(s * 0.02, -0.82, 0.06, 0.3, 0.18, 0.32, HIDE);
  }
  tail.box(0, -0.4, 0, 0.05, 0.4, 0.05, HIDE_DARK).box(0, -0.52, 0, 0.11, 0.14, 0.11, MUZZLE);
  return {
    parts: {
      legL: { geo: legL, x: -0.2, y: 0.52, z: 0 },
      legR: { geo: legR, x: 0.2, y: 0.52, z: 0 },
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 1.12, z: 0.3 },
      armL: { geo: armL, x: -0.54, y: 1.08, z: 0.04 },
      armR: { geo: armR, x: 0.54, y: 1.08, z: 0.04 },
      tail: { geo: tail, x: 0, y: 0.72, z: -0.24 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      p.body!.rotation.x = 0.06 + windup * 0.2;
      p.body!.position.y = s * 0.012;
      p.head!.position.y = 1.12 + s * 0.02 - windup * 0.14;
      p.head!.position.z = 0.3 + windup * 0.22;
      p.head!.rotation.x = 0.05 + windup * 0.5;
      p.head!.rotation.z = s * 0.07 * (1 - windup);
      p.armL!.rotation.x = s * 0.3 - windup * 0.5;
      p.armR!.rotation.x = -s * 0.3 - windup * 0.5;
      p.armL!.rotation.z = -0.12 - windup * 0.25;
      p.armR!.rotation.z = 0.12 + windup * 0.25;
      p.legL!.rotation.x = -s * 0.3 * (1 - windup);
      // Pawing: the right hoof scrapes back three times through the idle loop.
      p.legR!.rotation.x = s * 0.3 * (1 - windup) + windup * (0.5 + Math.sin(idle * Math.PI * 6) * 0.5);
      p.tail!.rotation.z = c * 0.5;
      p.tail!.rotation.x = -0.4 - windup * 0.6;
    },
  };
});
