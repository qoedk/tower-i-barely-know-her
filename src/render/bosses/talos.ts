import { Geo } from '../geo';
import { registerBoss } from './index';

const BRONZE = '#B5803F',
  BRONZE_DARK = '#8A5A2C',
  BRONZE_PALE = '#D2A562',
  SOOT = '#1B4965',
  EMBER = '#E89068',
  GLOW = '#FBEBD0';

function rivets(g: Geo, y: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    g.box(Math.cos(a) * r, y, Math.sin(a) * r, 0.05, 0.05, 0.05, BRONZE_PALE);
  }
}

/**
 * Talos, the Bronze Tide: a furnace on legs. He is a machine at a glance: a riveted boiler for a chest
 * with a round firebox door, a helmet-dome with one lamp behind a visor slit, piston forearms, exhaust
 * stacks on the shoulders and a great winding key turning in his back.
 * Idle: the key turns and the lamp sweeps side to side. Wind-up: he sinks towards one knee and the stacks tip open.
 */
registerBoss('talos', () => {
  const legs = new Geo(),
    body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    key = new Geo(),
    stackL = new Geo(),
    stackR = new Geo();
  for (const s of [-1, 1]) {
    legs.box(s * 0.3, 0, 0.06, 0.36, 0.14, 0.5, BRONZE_DARK);
    legs.cyl(s * 0.3, 0.14, 0, 0.15, 0.13, 0.3, BRONZE, 8);
    legs.sphere(s * 0.3, 0.5, 0, 0.14, BRONZE_DARK, 7);
    legs.cyl(s * 0.3, 0.52, 0, 0.14, 0.17, 0.3, BRONZE, 8);
  }
  legs.cyl(0, 0.78, 0, 0.36, 0.3, 0.14, BRONZE_DARK, 10);
  // Boiler chest: a fat riveted drum, banded, with the firebox door facing forward.
  body.cyl(0, 0, 0, 0.36, 0.62, 0.22, BRONZE, 12);
  body.cyl(0, 0.22, 0, 0.62, 0.62, 0.5, BRONZE, 12);
  body.cyl(0, 0.2, 0, 0.64, 0.64, 0.06, BRONZE_DARK, 12);
  body.cyl(0, 0.68, 0, 0.64, 0.64, 0.06, BRONZE_DARK, 12);
  body.cyl(0, 0.74, 0, 0.62, 0.4, 0.16, BRONZE, 12, BRONZE_DARK);
  rivets(body, 0.3, 0.63, 12);
  body
    .push()
    .at(0, 0.46, 0.6)
    .rotX(Math.PI / 2);
  body
    .cyl(0, 0, 0, 0.26, 0.26, 0.06, BRONZE_DARK, 10)
    .cyl(0, 0.06, 0, 0.2, 0.2, 0.02, SOOT, 10, EMBER)
    .cyl(0, 0.08, 0, 0.1, 0.1, 0.02, EMBER, 8, GLOW);
  body.pop();
  for (const s of [-1, 1]) {
    body.box(s * 0.12, 0.34, 0.66, 0.04, 0.24, 0.03, BRONZE_DARK);
    body.sphere(s * 0.66, 0.66, 0, 0.2, BRONZE_DARK, 8);
  }
  // Head: a smooth helmet-dome, a dark visor slit and a single pale lamp. No mouth, no nose.
  head.cyl(0, 0, 0, 0.16, 0.16, 0.08, BRONZE_DARK, 8);
  head.cyl(0, 0.08, 0, 0.27, 0.27, 0.22, BRONZE, 10);
  head.dome(0, 0.3, 0, 0.27, BRONZE, 10, 3, 0.85);
  head.box(0, 0.16, 0.24, 0.4, 0.09, 0.08, SOOT);
  head.box(0, 0.165, 0.275, 0.1, 0.08, 0.03, GLOW);
  head.box(0, 0.5, -0.02, 0.06, 0.12, 0.34, BRONZE_DARK);
  for (const s of [-1, 1])
    head
      .push()
      .at(s * 0.27, 0.2, 0)
      .rotZ(Math.PI / 2)
      .cyl(0, -0.04, 0, 0.09, 0.09, 0.08, BRONZE_PALE, 8)
      .pop();
  // Arms: a thin upper rod, an elbow ball, then a forearm like a piston cylinder and a block fist.
  for (const arm of [armL, armR]) {
    arm.cyl(0, -0.36, 0, 0.07, 0.07, 0.36, BRONZE_DARK, 6);
    arm.sphere(0, -0.4, 0, 0.12, BRONZE_DARK, 7);
    arm.cyl(0, -0.86, 0, 0.19, 0.16, 0.42, BRONZE, 8);
    arm.cyl(0, -0.62, 0, 0.2, 0.2, 0.05, BRONZE_PALE, 8);
    arm.box(0, -1.08, 0.02, 0.3, 0.24, 0.32, BRONZE_DARK);
  }
  // The winding key: a shaft and two round bows, like the key of a clockwork toy.
  key.box(0, 0, -0.16, 0.07, 0.07, 0.32, BRONZE_DARK);
  for (const s of [-1, 1]) {
    key
      .push()
      .at(s * 0.2, 0.035, -0.32)
      .rotX(Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      key.box(Math.cos(a) * 0.14, -0.03, Math.sin(a) * 0.14, 0.09, 0.06, 0.09, BRONZE_PALE);
    }
    key.pop();
  }
  for (const st of [stackL, stackR]) {
    st.cyl(0, 0, 0, 0.09, 0.11, 0.34, BRONZE_DARK, 7).cyl(0, 0.34, 0, 0.13, 0.13, 0.05, BRONZE_PALE, 7, SOOT);
  }
  return {
    parts: {
      legs: { geo: legs, x: 0, y: 0, z: 0 },
      body: { geo: body, x: 0, y: 0.9, z: 0 },
      head: { geo: head, x: 0, y: 1.8, z: 0.04 },
      armL: { geo: armL, x: -0.72, y: 1.56, z: 0 },
      armR: { geo: armR, x: 0.72, y: 1.56, z: 0 },
      key: { geo: key, x: 0, y: 1.36, z: -0.56 },
      stackL: { geo: stackL, x: -0.4, y: 1.74, z: -0.22 },
      stackR: { geo: stackR, x: 0.4, y: 1.74, z: -0.22 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2);
      const drop = windup * 0.3;
      p.body!.position.y = 0.9 - drop + Math.abs(s) * 0.01;
      p.body!.rotation.x = windup * 0.25;
      p.head!.position.y = 1.8 - drop * 1.4;
      p.head!.position.z = 0.04 + windup * 0.16;
      p.head!.rotation.y = s * 0.5 * (1 - windup);
      p.head!.rotation.x = windup * 0.5;
      for (const [arm, sign] of [
        [p.armL!, 1],
        [p.armR!, -1],
      ] as const) {
        arm.position.y = 1.56 - drop;
        arm.rotation.x = sign * s * 0.22 * (1 - windup) - windup * 0.2;
        arm.rotation.z = -sign * windup * 0.35;
      }
      p.key!.position.y = 1.36 - drop;
      p.key!.rotation.z = idle * Math.PI * 2;
      for (const [st, sign] of [
        [p.stackL!, -1],
        [p.stackR!, 1],
      ] as const) {
        st.position.y = 1.74 - drop * 1.2;
        st.rotation.z = -sign * windup * 0.5;
        st.rotation.x = -0.15;
      }
    },
  };
});
