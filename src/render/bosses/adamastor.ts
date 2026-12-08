import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/**
 * Adamastor, the giant of the Cape storms out of the old poem: a huge figure of the mountain's own grey sandstone,
 * blocky and cracked, with scrub growing on his shoulders, a heavy brow over two deep pale eyes, and a beard and hair
 * of storm cloud. Idle: he breathes, slow and heavy, the cloud of his hair and beard drifting. Wind-up: he lifts both
 * arms over his head, fists closed, and the cloud piles up, as the squall gathers.
 */
export const adamastor: BossBuilder = (pal) => {
  const stone = pal.colors.sandstone ?? pal.cliff,
    stoneDark = shiftHex(stone, -0.1),
    stoneLight = mixHex(stone, '#FFFFFF', 0.18),
    scrub = pal.colors.fynbos ?? '#6E8B4E',
    cloud = pal.colors.cloud ?? pal.high,
    storm = mixHex(cloud, '#56606E', 0.45),
    eye = mixHex(cloud, '#E9F4F8', 0.6),
    hollow = '#2A2D33';
  const body = new Geo(),
    head = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    hair = new Geo();
  const k = 1.75;

  // Legs like two crags, a body like a block of the mountain, banded as the cliffs are.
  for (const s of [-1, 1]) {
    body.box(s * 0.17 * k, 0, 0.02, 0.24 * k, 0.34 * k, 0.28 * k, stoneDark, false, stone);
    body.box(s * 0.17 * k, 0, 0.06 * k, 0.26 * k, 0.07 * k, 0.32 * k, stoneDark);
  }
  body.box(0, 0.34 * k, 0, 0.66 * k, 0.24 * k, 0.4 * k, stone, false, stoneLight);
  body.box(0, 0.58 * k, 0, 0.78 * k, 0.4 * k, 0.46 * k, stone, false, stoneLight);
  for (const y of [0.46, 0.7, 0.86]) body.box(0, y * k, 0.231 * k, 0.7 * k, 0.018 * k, 0.004, stoneDark);
  // A crack or two down his chest.
  body.box(-0.08 * k, 0.6 * k, 0.232 * k, 0.018 * k, 0.26 * k, 0.004, hollow).box(0.12 * k, 0.4 * k, 0.232 * k, 0.016 * k, 0.16 * k, 0.004, hollow);
  // Scrub growing on his shoulders.
  for (const [x, z, r] of [[-0.32, -0.05, 0.11], [-0.22, 0.1, 0.08], [0.3, 0.02, 0.1], [0.36, -0.12, 0.07]] as const)
    body.dome(x * k, 0.98 * k, z * k, r * k, scrub, 6, 2, 0.8);

  // His head: square and heavy, a jutting brow, two deep pale eyes, a dark mouth half hidden in the beard.
  head.box(0, 0, 0, 0.34 * k, 0.32 * k, 0.32 * k, stone, false, stoneLight);
  head.box(0, 0.2 * k, 0.03 * k, 0.38 * k, 0.07 * k, 0.32 * k, stoneDark);
  for (const s of [-1, 1]) {
    head.box(s * 0.08 * k, 0.14 * k, 0.161 * k, 0.07 * k, 0.05 * k, 0.012, hollow);
    head.box(s * 0.08 * k, 0.15 * k, 0.166 * k, 0.035 * k, 0.03 * k, 0.012, eye);
  }
  head.box(0, 0.08 * k, 0.17 * k, 0.06 * k, 0.07 * k, 0.04 * k, stoneDark);
  head.box(0, 0.02 * k, 0.163 * k, 0.12 * k, 0.03 * k, 0.012, hollow);

  // Arms of stone, hanging, with fists like boulders.
  for (const g of [armL, armR]) {
    g.box(0, -0.36 * k, 0, 0.17 * k, 0.38 * k, 0.18 * k, stone, false, stoneLight);
    g.box(0, -0.62 * k, 0, 0.15 * k, 0.26 * k, 0.16 * k, stoneDark);
    g.sphere(0, -0.68 * k, 0, 0.12 * k, stone, 6);
    g.box(0, -0.2 * k, 0.092 * k, 0.15 * k, 0.014 * k, 0.004, stoneDark);
  }

  // His hair and beard: storm cloud, white on top, grey underneath, piled round the head and spilling to his chest.
  const puffs: [number, number, number, number, string][] = [
    [0, 0.42, -0.04, 0.16, cloud], [-0.16, 0.36, -0.06, 0.13, cloud], [0.16, 0.36, -0.06, 0.13, cloud], [-0.22, 0.2, -0.04, 0.11, storm],
    [0.22, 0.2, -0.04, 0.11, storm], [0, 0.32, -0.16, 0.14, storm],
    // the beard
    [0, -0.08, 0.17, 0.13, cloud], [-0.12, -0.04, 0.15, 0.1, storm], [0.12, -0.04, 0.15, 0.1, storm], [0, -0.22, 0.17, 0.1, cloud], [0, -0.34, 0.16, 0.07, storm],
  ];
  for (const [x, y, z, r, hex] of puffs) hair.sphere(x * k, y * k, z * k, r * k, hex, 7);

  return {
    parts: {
      body: { geo: body, x: 0, y: 0, z: 0 },
      head: { geo: head, x: 0, y: 0.99 * k, z: 0.02 },
      hair: { geo: hair, x: 0, y: 0.99 * k, z: 0.02 },
      armL: { geo: armL, x: -0.48 * k, y: 0.94 * k, z: 0 },
      armR: { geo: armR, x: 0.48 * k, y: 0.94 * k, z: 0 },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        o = windup * windup * (3 - 2 * windup);
      // Idle: slow, heavy breaths; the head sinks a little, the cloud drifts.
      const breath = s * 0.025 * k;
      p.head!.position.y = 0.99 * k + breath;
      p.hair!.position.y = 0.99 * k + breath + o * 0.06;
      p.hair!.rotation.y = s * 0.08;
      p.hair!.position.x = Math.cos(idle * Math.PI * 2) * 0.03;
      p.armL!.position.y = p.armR!.position.y = 0.94 * k + breath * 0.6;
      p.armL!.rotation.x = s * 0.06 - o * 2.7;
      p.armR!.rotation.x = -s * 0.06 - o * 2.7;
      p.armL!.rotation.z = -o * 0.25;
      p.armR!.rotation.z = o * 0.25;
      // Wind-up: the head goes back as the arms go up.
      p.head!.rotation.x = -o * 0.25;
      p.body!.rotation.x = -o * 0.05;
    },
  };
};
