import { Geo } from '../geo';
import { registerBoss } from './index';

/**
 * The Jaguar Colossus: a carved stone jaguar on four pillar legs. Signature features: a huge cat head with
 * round ears, jade eyes and long fangs, and square obsidian rosettes all over its flanks.
 * Idle: the tail sways and the jaw works. Leap (wind-up): it crouches low, haunches up, jaw wide.
 */
registerBoss('jaguarColossus', (pal) => {
  const C = pal.colors;
  const stone = '#D8C79A',
    shade = '#B5A47A',
    dark = C.obsidian!,
    jade = C.jade!,
    red = C.cochineal!,
    fang = '#F6F0DC';
  const legs = new Geo(),
    torso = new Geo(),
    head = new Geo(),
    jaw = new Geo(),
    tail = new Geo();

  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      legs.box(sx * 0.4, 0, sz * 0.72, 0.36, 0.78, 0.42, shade);
      legs.box(sx * 0.4, 0, sz * 0.72 + 0.06, 0.42, 0.2, 0.52, stone);
      for (const t of [-0.12, 0, 0.12]) legs.box(sx * 0.4 + t, 0, sz * 0.72 + 0.34, 0.08, 0.1, 0.06, fang);
      legs.box(sx * 0.4, 0.5, sz * 0.72, 0.4, 0.08, 0.46, red);
    }

  // The body is a long block with a carved band and rosettes on every visible face.
  torso.box(0, 0, 0, 1.06, 0.74, 2.1, stone);
  torso.box(0, 0.74, 0.5, 0.9, 0.16, 0.9, stone);
  torso.box(0, 0.3, 0, 1.1, 0.1, 2.14, jade);
  for (let i = 0; i < 4; i++) {
    const z = -0.78 + i * 0.5;
    for (const sx of [-1, 1]) {
      torso.box(sx * 0.535, 0.46, z, 0.02, 0.2, 0.22, dark);
      torso.box(sx * 0.54, 0.52, z, 0.02, 0.08, 0.1, stone);
      torso.box(sx * 0.535, 0.08, z + 0.2, 0.02, 0.14, 0.16, dark);
    }
    torso.box(i % 2 ? 0.24 : -0.24, 0.74, z - 0.1, 0.24, 0.02, 0.24, dark);
    torso.box(i % 2 ? 0.24 : -0.24, 0.745, z - 0.1, 0.1, 0.02, 0.1, stone);
  }
  torso.box(0, 0.5, 1.0, 1.14, 0.3, 0.2, C.marigold!);

  // Head: wide and square, a muzzle, a dark nose, big round ears and two long upper fangs.
  head.box(0, 0, 0, 0.92, 0.66, 0.66, stone);
  head.box(0, 0.02, 0.38, 0.56, 0.36, 0.24, shade);
  head.box(0, 0.26, 0.5, 0.2, 0.12, 0.04, dark);
  head.box(0, 0.5, 0.2, 0.96, 0.1, 0.3, shade);
  for (const s of [-1, 1]) {
    head
      .push()
      .at(s * 0.36, 0.72, -0.06)
      .rotX(Math.PI / 2)
      .cyl(0, 0, 0, 0.24, 0.24, 0.12, stone, 10)
      .pop();
    head
      .push()
      .at(s * 0.36, 0.72, 0.065)
      .rotX(Math.PI / 2)
      .cyl(0, 0, 0, 0.13, 0.13, 0.02, red, 8)
      .pop();
    head.box(s * 0.26, 0.32, 0.331, 0.24, 0.18, 0.02, jade);
    head.box(s * 0.26, 0.32, 0.345, 0.06, 0.18, 0.02, dark);
    head
      .push()
      .at(s * 0.2, 0.04, 0.44)
      .rotX(Math.PI)
      .pyramid(0, 0, 0, 0.11, 0.36, 0.11, fang)
      .pop();
    head.box(s * 0.47, 0.14, 0.1, 0.02, 0.16, 0.18, dark);
    for (const w of [0.12, 0.22]) head.box(s * w, 0.14, 0.505, 0.02, 0.02, 0.02, dark);
  }
  head.box(0, 0.6, 0.331, 0.12, 0.06, 0.02, red);

  jaw.box(0, -0.16, 0.14, 0.5, 0.16, 0.5, shade);
  jaw.box(0, -0.02, 0.14, 0.4, 0.03, 0.4, red);
  for (const s of [-1, 1]) jaw.pyramid(s * 0.19, 0, 0.34, 0.08, 0.16, 0.08, fang);

  // Tail: stepped blocks rising and curling forward, with a dark tip.
  const seg: [number, number, number][] = [
    [0, -0.14, 0.2],
    [0.16, -0.3, 0.18],
    [0.36, -0.38, 0.16],
    [0.56, -0.36, 0.14],
    [0.72, -0.26, 0.13],
  ];
  seg.forEach(([y, z, w], i) =>
    tail.box(0, y, z, w, 0.24, w, i === seg.length - 1 ? dark : i % 2 ? shade : stone),
  );

  return {
    parts: {
      legs: { geo: legs, x: 0, y: 0, z: 0 },
      torso: { geo: torso, x: 0, y: 0.72, z: 0 },
      head: { geo: head, x: 0, y: 1.2, z: 1.12 },
      jaw: { geo: jaw, x: 0, y: 1.2, z: 1.3 },
      tail: { geo: tail, x: 0, y: 1.4, z: -1.0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2);
      const crouch = windup * 0.3;
      p.torso!.position.y = 0.72 - crouch + s * 0.012;
      p.torso!.rotation.x = windup * 0.14;
      p.head!.position.y = 1.2 - crouch * 1.5 + s * 0.02;
      p.head!.rotation.x = windup * 0.2 - 0.04;
      p.jaw!.position.y = 1.2 - crouch * 1.5 + s * 0.02;
      p.jaw!.rotation.x = 0.1 + Math.max(0, s) * 0.12 + windup * 0.55;
      p.tail!.position.y = 1.4 - crouch * 0.4;
      p.tail!.rotation.z = s * 0.28;
      p.tail!.rotation.x = -windup * 0.4;
    },
  };
});
