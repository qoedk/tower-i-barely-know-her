import { Geo } from '../geo';
import { registerBoss, type BossModel } from './index';

type Pose = Parameters<NonNullable<BossModel['pose']>>[0];

/**
 * The Mist Elder: the spirit of the mountain's weather, come down to see who has been painting on it. Not a
 * person: a column of mist that thins to nothing where feet would be, with a head like a weathered boulder.
 * Signature features, readable at game zoom: two pine boughs growing from the brow like antlers, a beard of
 * pale wash down to its middle, and a brush as tall as itself, loaded with ink. Idle: it drifts, sleeves and
 * beard swaying. Wind-up (the mist, and the brush strokes): the brush comes up over its head.
 */
registerBoss('mistElder', (pal, big) => {
  const k = big ? 1.75 : 1.2;
  const c = pal.colors;
  const ink = c.ink ?? pal.enemy, dark = c.dark ?? pal.enemy, mid = c.mid ?? pal.cliff, pale = c.pale ?? pal.high, paper = c.paper ?? pal.path;
  const blue = c.blue ?? pal.waterDeep, green = c.green ?? pal.cliff;
  const body = new Geo(), head = new Geo(), armL = new Geo(), armR = new Geo();

  // The robe: rings of wash that widen and pale towards the ground, the lowest ones only wisps.
  const rings: [number, number, number, string][] = [
    [0.04, 0.5, 0.05, paper], [0.12, 0.44, 0.12, paper], [0.26, 0.4, 0.2, pale], [0.48, 0.36, 0.26, blue], [0.76, 0.3, 0.3, mid],
  ];
  for (const [y, r, h, hex] of rings) body.cyl(0, y * k, 0, r * k, (r - 0.05) * k, h * k, hex, 8);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3;
    body.box(Math.cos(a) * 0.5 * k, 0.02 * k, Math.sin(a) * 0.5 * k, 0.2 * k, 0.05 * k, 0.12 * k, paper);
  }
  // Shoulders, a dark collar and a sash.
  body.cyl(0, 1.06 * k, 0, 0.3 * k, 0.24 * k, 0.12 * k, dark, 8);
  body.box(0, 0.78 * k, 0.27 * k, 0.12 * k, 0.3 * k, 0.03 * k, dark);

  // The head: a boulder with a heavy brow, two pale eyes under it and a long beard.
  head.cyl(0, 0, 0, 0.2 * k, 0.24 * k, 0.16 * k, mid, 7);
  head.dome(0, 0.16 * k, 0, 0.24 * k, mid, 7, 3, 0.9);
  head.box(0, 0.15 * k, 0.17 * k, 0.4 * k, 0.07 * k, 0.12 * k, dark);
  for (const s of [-1, 1]) {
    head.box(s * 0.09 * k, 0.07 * k, 0.215 * k, 0.08 * k, 0.05 * k, 0.012, paper);
    // Eyebrows that hang down past the eyes.
    head.box(s * 0.2 * k, -0.06 * k, 0.2 * k, 0.04 * k, 0.22 * k, 0.03 * k, paper);
    // The pine boughs: a bent stem and two flat pads of needles.
    head.push().at(s * 0.14 * k, 0.3 * k, 0).rotZ(-s * 0.5);
    head.box(0, 0, 0, 0.04 * k, 0.3 * k, 0.04 * k, ink);
    head.box(s * 0.08 * k, 0.26 * k, 0, 0.3 * k, 0.04 * k, 0.2 * k, green);
    head.box(-s * 0.02 * k, 0.14 * k, 0.02 * k, 0.2 * k, 0.035 * k, 0.16 * k, green);
    head.pop();
  }
  head.box(0, -0.3 * k, 0.2 * k, 0.2 * k, 0.34 * k, 0.05 * k, paper);
  head.box(0, -0.48 * k, 0.2 * k, 0.12 * k, 0.2 * k, 0.04 * k, paper);
  head.box(0, -0.02 * k, 0.24 * k, 0.07 * k, 0.09 * k, 0.05 * k, dark);

  // Sleeves: wide, hanging, hinged at the shoulder.
  for (const [g, s] of [[armL, -1], [armR, 1]] as const) {
    g.box(s * 0.06 * k, -0.3 * k, 0, 0.16 * k, 0.32 * k, 0.2 * k, mid);
    g.box(s * 0.06 * k, -0.52 * k, 0.02 * k, 0.2 * k, 0.24 * k, 0.3 * k, pale);
  }
  // The brush in its right sleeve: a long shaft, a pale ferrule and a fat tip of wet ink.
  armR.push().at(0.08 * k, -0.42 * k, 0.2 * k);
  armR.box(0, -0.5 * k, 0, 0.05 * k, 1.5 * k, 0.05 * k, dark);
  armR.cyl(0, 1.0 * k, 0, 0.06 * k, 0.06 * k, 0.08 * k, paper, 6);
  armR.cyl(0, 1.08 * k, 0, 0.09 * k, 0.07 * k, 0.12 * k, ink, 6).cone(0, 1.2 * k, 0, 0.07 * k, 0.2 * k, ink, 6);
  armR.pop();

  const HY = 1.22 * k, AY = 1.12 * k, AX = 0.34 * k;
  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: HY, z: 0.02 * k },
      armL: { geo: armL, x: -AX, y: AY, z: 0 },
      armR: { geo: armR, x: AX, y: AY, z: 0 },
    },
    pose(p: Pose, idle, windup) {
      const a = idle * Math.PI * 2, s = Math.sin(a), w = windup * windup * (3 - 2 * windup);
      p.body!.position.y = (0.04 + s * 0.03) * k;
      p.body!.rotation.y = s * 0.05;
      p.head!.position.y = HY + (0.04 + Math.sin(a - 0.6) * 0.035) * k;
      p.head!.rotation.x = 0.06 + Math.sin(a - 0.6) * 0.04 - w * 0.2;
      p.armL!.position.y = AY + (0.04 + s * 0.03) * k;
      p.armR!.position.y = AY + (0.04 + s * 0.03) * k;
      p.armL!.rotation.x = s * 0.12 - w * 0.5;
      p.armL!.rotation.z = -0.1 - w * 0.4;
      p.armR!.rotation.x = -0.12 - s * 0.1 - w * 1.5;
      p.armR!.rotation.z = 0.1 + w * 0.2;
    },
  };
});
