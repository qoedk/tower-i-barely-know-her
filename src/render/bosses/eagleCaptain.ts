import { Geo } from '../geo';
import { registerBoss } from './index';

/**
 * The Eagle Captain: a great eagle spirit, not a person in a costume. Signature features: an enormous
 * hooked beak under glaring eyes, and a tall fan crest. Idle: wings half open, slowly beating.
 * Rally (wind-up): wings thrown high, head back, crest flared.
 */
registerBoss('eagleCaptain', (pal) => {
  const k = 1.2;
  const C = pal.colors;
  const plume = C.cochineal!,
    dark = C.obsidian!,
    beak = C.marigold!,
    pale = '#F3EAD2',
    jade = C.jade!,
    leaf = C.leaf!;
  const body = new Geo(),
    head = new Geo(),
    wingL = new Geo(),
    wingR = new Geo(),
    tail = new Geo();

  // Talons: thin legs, three splayed toes each.
  for (const s of [-1, 1]) {
    body.box(s * 0.14 * k, 0, 0, 0.06 * k, 0.34 * k, 0.06 * k, beak);
    for (const a of [-0.5, 0, 0.5])
      body
        .push()
        .at(s * 0.14 * k, 0, 0)
        .rotY(a)
        .box(0, 0, 0.1 * k, 0.05 * k, 0.05 * k, 0.2 * k, beak)
        .pop();
    body.box(s * 0.14 * k, 0.3 * k, 0, 0.16 * k, 0.16 * k, 0.16 * k, plume);
  }
  // A deep keeled chest, leaning forward like a bird, with a pale bib.
  body
    .push()
    .at(0, 0.38 * k, 0)
    .rotX(0.25);
  body.cyl(0, 0, 0, 0.2 * k, 0.34 * k, 0.5 * k, plume, 7);
  body.dome(0, 0.5 * k, 0, 0.34 * k, plume, 7, 3, 0.6);
  body.box(0, 0.14 * k, 0.26 * k, 0.3 * k, 0.34 * k, 0.08 * k, pale);
  body.box(0, 0.44 * k, 0.24 * k, 0.4 * k, 0.07 * k, 0.1 * k, jade);
  body.pop();

  // Tail fan.
  for (let i = -2; i <= 2; i++)
    tail
      .push()
      .rotY(i * 0.24)
      .rotX(-0.5)
      .box(0, 0, -0.24 * k, 0.1 * k, 0.03 * k, 0.48 * k, i % 2 ? dark : plume)
      .box(0, 0, -0.5 * k, 0.1 * k, 0.035 * k, 0.1 * k, pale)
      .pop();

  // Head: pale, round, with a brow that scowls. The beak is as long as the head is wide.
  head.sphere(0, 0.16 * k, 0, 0.21 * k, pale, 8);
  head.box(0, 0.24 * k, 0.1 * k, 0.4 * k, 0.07 * k, 0.2 * k, dark);
  for (const s of [-1, 1]) {
    head.box(s * 0.12 * k, 0.15 * k, 0.17 * k, 0.1 * k, 0.09 * k, 0.05 * k, beak);
    head.box(s * 0.12 * k, 0.16 * k, 0.2 * k, 0.045 * k, 0.06 * k, 0.02 * k, dark);
  }
  head
    .push()
    .at(0, 0.11 * k, 0.16 * k)
    .rotX(Math.PI / 2)
    .cyl(0, 0, 0, 0.12 * k, 0.07 * k, 0.26 * k, beak, 6)
    .pop();
  head
    .push()
    .at(0, 0.13 * k, 0.42 * k)
    .rotX(Math.PI)
    .pyramid(0, 0, 0, 0.14 * k, 0.24 * k, 0.14 * k, beak)
    .pop();
  head.box(0, 0.0, 0.2 * k, 0.12 * k, 0.04 * k, 0.16 * k, '#D97B2E');
  // Crest: seven tall feathers in a fan, jade and leaf tipped with marigold.
  for (let i = -3; i <= 3; i++) {
    const h = (0.5 - Math.abs(i) * 0.05) * k;
    head
      .push()
      .at(0, 0.3 * k, -0.04 * k)
      .rotZ(-i * 0.3);
    head
      .box(0, 0, 0, 0.075 * k, h, 0.04 * k, i % 2 ? leaf : jade)
      .box(0, h, 0, 0.09 * k, 0.09 * k, 0.045 * k, beak);
    head.pop();
  }

  // Wings: four long primaries each, fanned from the shoulder.
  const wing = (g: Geo, s: number) => {
    g.box(s * 0.12 * k, -0.06 * k, 0, 0.28 * k, 0.14 * k, 0.16 * k, plume);
    for (let i = 0; i < 5; i++) {
      const len = (0.74 - i * 0.07) * k;
      g.push()
        .rotZ(s * (0.05 - i * 0.3))
        .rotY(s * 0.12);
      g.box(
        (s * len) / 2 + s * 0.08 * k,
        -0.02 * k,
        -0.02 * k * i,
        len,
        0.035 * k,
        0.15 * k,
        i % 2 ? dark : plume,
      );
      g.box(s * (len + 0.1 * k), -0.02 * k, -0.02 * k * i, 0.12 * k, 0.04 * k, 0.15 * k, i % 2 ? pale : jade);
      g.pop();
    }
  };
  wing(wingL, -1);
  wing(wingR, 1);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      tail: { geo: tail, x: 0, y: 0.62 * k, z: -0.24 * k },
      head: { geo: head, x: 0, y: 1.0 * k, z: 0.2 * k },
      wingL: { geo: wingL, x: -0.3 * k, y: 0.88 * k, z: 0 },
      wingR: { geo: wingR, x: 0.3 * k, y: 0.88 * k, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2);
      const lift = -0.35 + s * 0.14 + windup * 1.25;
      p.wingR!.rotation.z = lift;
      p.wingL!.rotation.z = -lift;
      p.wingR!.rotation.y = -0.2 + windup * 0.2;
      p.wingL!.rotation.y = 0.2 - windup * 0.2;
      p.head!.position.y = (1.0 + s * 0.015 + windup * 0.06) * k;
      p.head!.rotation.x = -windup * 0.5 + s * 0.04;
      p.tail!.rotation.x = s * 0.06 + windup * 0.3;
    },
  };
});
