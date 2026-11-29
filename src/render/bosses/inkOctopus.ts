import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** Dull lacquer red, darker than the reserved vermilion, so the clerk reads as print pigment and not as danger. */
const RED = '#A3312B';
const RED_DARK = '#7A2622';

/**
 * One tapering tentacle. Starts at the origin heading along +x, `segs` joints long, each joint bending by
 * `bend` radians about z (positive curls the tip upwards). The last joints are paper-pale, like suckers showing.
 */
function tentacle(g: Geo, len: number, w: number, segs: number, bend: number, pale: string): void {
  g.push();
  let l = len / segs,
    k = w;
  for (let i = 0; i < segs; i++) {
    g.box(l / 2, -k / 2, 0, l * 1.08, k, k, i >= segs - 2 ? pale : i % 2 ? RED_DARK : RED);
    g.at(l, 0, 0).rotZ(bend);
    l *= 0.86;
    k *= 0.8;
  }
  g.pop();
}

/**
 * The Ink Octopus: a great domed head with bulging side-set eyes and a frown, five curling legs, and three
 * raised arms holding a brush, a seal block and a sheet of paper (he signs everything in triplicate).
 */
/** Overall size: about four Soldiers tall. */
const K = 1.55;

export const inkOctopus: BossBuilder = (pal) => {
  const paper = pal.high,
    ink = pal.colors.keyLine ?? '#2B2B33',
    seal = pal.colors.sealRed ?? RED;
  const head = new Geo(),
    legsA = new Geo(),
    legsB = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    armB = new Geo();
  for (const g of [head, legsA, legsB, armL, armR, armB]) g.scale(K);

  // Mantle: a tall dome leaning back, with a pale skirt where the arms meet it.
  head.cyl(0, 0, 0, 0.3, 0.36, 0.16, paper, 10);
  head.push().at(0, 0.14, 0).rotX(-0.22);
  head.cyl(0, 0, 0, 0.36, 0.44, 0.2, RED, 10);
  head.dome(0, 0.2, 0, 0.44, RED, 10, 4, 1.5);
  // Eyes set wide so one always faces the camera: pale bulbs with a flat dark bar for a pupil, under heavy brows.
  for (const s of [-1, 1]) {
    head
      .push()
      .rotY(s * 0.8)
      .at(0, 0.3, 0.38);
    head.sphere(0, 0, 0, 0.21, RED_DARK, 8);
    head.sphere(0, 0, 0.05, 0.19, paper, 8);
    head.box(0, -0.05, 0.2, 0.26, 0.1, 0.05, ink);
    head
      .push()
      .rotZ(-s * 0.4)
      .box(0, 0.19, 0.1, 0.42, 0.08, 0.22, RED_DARK)
      .pop();
    head.pop();
  }
  // The siphon, worn like a pursed mouth.
  head.push().at(0, 0.08, 0.42).rotX(1.2).cyl(0, 0, 0, 0.09, 0.06, 0.2, RED_DARK, 6, ink).pop();
  head.pop();

  // Five legs on the ground in two sets that sway against each other.
  const leg = (g: Geo, a: number, len: number) => {
    g.push().rotY(a).at(0.22, 0.2, 0).rotZ(-0.5);
    tentacle(g, len, 0.2, 6, 0.3, paper);
    g.pop();
  };
  leg(legsA, 0.5, 0.95);
  leg(legsA, 2.6, 0.9);
  leg(legsA, -1.6, 1.0);
  leg(legsB, -0.5, 0.95);
  leg(legsB, 1.6, 1.0);
  leg(legsB, -2.7, 0.9);

  // Raised arms. Each is built along +x from its shoulder and curls upward to hold its tool.
  armL.push().rotZ(0.9);
  tentacle(armL, 0.8, 0.17, 5, 0.22, paper);
  armL.pop();
  // The brush: a pale shaft with an inky tip.
  armL.push().at(0.28, 0.66, 0).rotZ(-0.5);
  armL.box(0, 0, 0, 0.05, 0.5, 0.05, paper).cone(0, 0.5, 0, 0.07, 0.2, ink, 6);
  armL.pop();

  armR.push().rotZ(0.9);
  tentacle(armR, 0.8, 0.17, 5, 0.22, paper);
  armR.pop();
  // The seal block, with its square face towards the viewer.
  armR
    .box(0.3, 0.62, 0, 0.26, 0.2, 0.26, paper)
    .box(0.3, 0.57, 0, 0.27, 0.05, 0.27, seal)
    .box(0.3, 0.82, 0, 0.1, 0.12, 0.1, ink);

  armB.push().rotZ(1.1);
  tentacle(armB, 0.7, 0.15, 5, 0.2, paper);
  armB.pop();
  // A sheet of paper, already signed.
  armB.box(0.16, 0.6, 0, 0.36, 0.44, 0.02, paper);
  for (let i = 0; i < 3; i++) armB.box(0.16, 0.7 + i * 0.1, 0.012, 0.22, 0.025, 0.004, ink);

  let look = 0;
  return {
    parts: {
      legsA: { geo: legsA, x: 0, y: 0, z: 0 },
      legsB: { geo: legsB, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.16 * K, z: 0 },
      armL: { geo: armL, x: 0.3 * K, y: 0.42 * K, z: 0.12 * K },
      armR: { geo: armR, x: -0.3 * K, y: 0.42 * K, z: 0.12 * K },
      armB: { geo: armB, x: 0, y: 0.4 * K, z: -0.3 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        c = Math.cos(idle * Math.PI * 2);
      // Idle: the mantle breathes and the legs ripple. Wind-up: he rears back and lifts every tool at once.
      look += 1 / 60;
      p.head!.position.y = (0.16 + s * 0.03 + windup * 0.12) * K;
      p.head!.rotation.x = s * 0.04 - windup * 0.4;
      // He looks about him as he goes, so the face is never turned from the viewer for long.
      p.head!.rotation.y = Math.sin(look * 0.8) * 0.9;
      p.legsA!.rotation.y = s * 0.2;
      p.legsB!.rotation.y = -s * 0.2;
      p.armL!.rotation.y = -0.5;
      p.armL!.rotation.z = c * 0.12 + windup * 0.55;
      p.armR!.rotation.y = Math.PI + 0.5;
      p.armR!.rotation.z = -c * 0.12 + windup * 0.55;
      p.armB!.rotation.y = Math.PI / 2;
      p.armB!.rotation.z = s * 0.1 + windup * 0.4;
    },
  };
};
