import { mixHex, shiftHex } from '../color';
import { Geo } from '../geo';
import type { BossBuilder } from './index';

/** The grout between the tiles. Not pure black (§5.2). */
const GROUT = '#3B3446';
const EMBER = '#FFB347';
/** Overall size: he fills the road from kerb to kerb. */
const K = 1.3;

/**
 * Trencadís, the Mosaic Drac: the lizard from the terrace stair, grown very large and leading the fire-run. Every
 * inch of him is broken tile: saffron, blue, green, white and red in no order at all. A long low body on four
 * splayed legs, a row of tall tiles down his back, a heavy head with a jaw that drops, and a tail that swings
 * behind. A wheel of sparks is fixed between his horns, as it is on every beast of the fire-run.
 * Idle: he waddles, the body bending one way and the tail the other, the head going from side to side.
 * Wind-up: he rears his head back, the jaw falls open and the ember in his throat shows.
 */
export const trencadis: BossBuilder = (pal) => {
  const c = pal.colors;
  const tiles = [c.saffron ?? pal.accent, c.sea ?? pal.water, shiftHex(c.sand ?? pal.high, 0.11, 0.35), c.terracotta ?? pal.enemy, c.leaf ?? '#6E9F58'];
  const tile = (i: number): string => tiles[((i % tiles.length) + tiles.length) % tiles.length]!;
  const body = new Geo(),
    head = new Geo(),
    jaw = new Geo(),
    tail = new Geo(),
    armL = new Geo(),
    armR = new Geo(),
    legs = new Geo();
  for (const g of [body, head, jaw, tail, armL, armR, legs]) g.scale(K);

  /** A slab of body covered in tile: the block in grout colour, and a patchwork of pieces on its top and the two sides seen. */
  const tiled = (g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, seed: number): void => {
    g.box(x, y, z, w, h, d, GROUT, true);
    const nx = Math.max(2, Math.round(w / 0.13)),
      nz = Math.max(2, Math.round(d / 0.13)),
      ny = Math.max(1, Math.round(h / 0.13));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) g.box(x - w / 2 + ((i + 0.5) * w) / nx, y + h, z - d / 2 + ((j + 0.5) * d) / nz, w / nx - 0.014, 0.012, d / nz - 0.014, tile(seed + i * 3 + j * 7 + ((i * j) % 2)), false);
    for (let k = 0; k < ny; k++) {
      for (let i = 0; i < nx; i++) g.box(x - w / 2 + ((i + 0.5) * w) / nx, y + (k * h) / ny + 0.008, z + d / 2, w / nx - 0.014, h / ny - 0.016, 0.012, tile(seed + i * 5 + k * 2 + 1));
      for (let j = 0; j < nz; j++) {
        g.box(x + w / 2, y + (k * h) / ny + 0.008, z - d / 2 + ((j + 0.5) * d) / nz, 0.012, h / ny - 0.016, d / nz - 0.014, tile(seed + j * 3 + k * 4 + 2));
        g.box(x - w / 2, y + (k * h) / ny + 0.008, z - d / 2 + ((j + 0.5) * d) / nz, 0.012, h / ny - 0.016, d / nz - 0.014, tile(seed + j * 2 + k * 3 + 4));
      }
    }
  };

  // The trunk: three slabs, the middle one the broadest, and a paler belly slung under them.
  tiled(body, 0, 0.3, -0.36, 0.5, 0.3, 0.42, 1);
  tiled(body, 0, 0.3, 0.04, 0.62, 0.36, 0.44, 4);
  tiled(body, 0, 0.32, 0.42, 0.5, 0.32, 0.36, 2);
  body.box(0, 0.22, 0.02, 0.44, 0.1, 1.0, mixHex(tile(2), GROUT, 0.15), true);
  // The crest: tall single tiles down the spine, big in the middle and small at each end.
  for (let i = 0; i < 7; i++) {
    const z = -0.5 + i * 0.17,
      h = 0.1 + (3 - Math.abs(i - 3)) * 0.045;
    body.push().at(0, (i === 2 || i === 3 || i === 4 ? 0.67 : 0.62) + (i > 4 ? 0.02 : 0), z).rotX(-0.25);
    body.box(0, 0, 0, 0.035, h, 0.12, tile(i * 2), true).pyramid(0, h, 0, 0.035, 0.05, 0.12, tile(i * 2));
    body.pop();
  }

  // The legs, splayed like a lizard's: the back pair in one part, the front pair one each so they can lift.
  const leg = (g: Geo, s: number, z: number, seed: number): void => {
    g.push().at(s * 0.02, 0, z).rotZ(s * -0.5).box(s * 0.1, -0.02, 0, 0.26, 0.15, 0.17, tile(seed), true).pop();
    g.box(s * 0.26, -0.3, z + 0.02, 0.15, 0.24, 0.16, tile(seed + 1), true);
    g.box(s * 0.28, -0.36, z + 0.1, 0.2, 0.07, 0.26, tile(seed + 2), true);
    for (const u of [-0.07, 0, 0.07]) g.pyramid(s * 0.28 + u, -0.36, z + 0.27, 0.04, 0.05, 0.08, tile(2));
  };
  leg(legs, 1, 0, 3);
  leg(legs, -1, 0, 1);
  leg(armL, 1, 0, 0);
  leg(armR, -1, 0, 2);

  // The tail: four pieces, each smaller, the last with a tile for a tip.
  for (let i = 0; i < 4; i++) tiled(tail, 0, -0.1 - i * 0.03, -0.14 - i * 0.24, 0.34 - i * 0.07, 0.22 - i * 0.04, 0.26, i + 5);
  tail.push().at(0, -0.16, -1.08).rotX(-Math.PI / 2).pyramid(0, 0, 0, 0.1, 0.22, 0.08, tile(0)).pop();

  // The head: a blunt wedge of tile, two round white eyes with dark slits, nostrils, and two short horns.
  tiled(head, 0, 0, 0.16, 0.46, 0.24, 0.42, 3);
  tiled(head, 0, 0.02, 0.5, 0.36, 0.18, 0.3, 6);
  for (const s of [-1, 1]) {
    head.sphere(s * 0.18, 0.26, 0.22, 0.085, tile(2), 7).box(s * 0.2, 0.22, 0.29, 0.03, 0.09, 0.03, GROUT);
    head.box(s * 0.09, 0.2, 0.62, 0.04, 0.025, 0.04, GROUT);
    head.push().at(s * 0.16, 0.24, -0.02).rotX(-0.5).rotZ(s * -0.3).cyl(0, 0, 0, 0.05, 0.015, 0.24, tile(0), 6).pop();
  }
  // The roof of the mouth, the ember behind it, and a row of white tile teeth.
  head.box(0, -0.03, 0.4, 0.38, 0.03, 0.5, mixHex(tile(3), GROUT, 0.4), true);
  head.sphere(0, -0.06, 0.2, 0.09, EMBER, 6);
  for (let i = 0; i < 5; i++) head.push().at(-0.14 + i * 0.07, -0.03, 0.63).rotX(Math.PI).pyramid(0, 0, 0, 0.045, 0.07, 0.04, tile(2)).pop();
  // The wheel of sparks between the horns: a hub and eight short spokes, on a post.
  head.box(0, 0.24, 0.02, 0.025, 0.2, 0.025, GROUT);
  for (let k = 0; k < 8; k++) head.push().at(0, 0.48, 0.02).rotZ((k / 8) * Math.PI * 2).box(0.07, -0.012, 0, 0.09, 0.024, 0.024, k % 2 ? tile(0) : tile(3), true).pop();
  head.sphere(0, 0.48, 0.02, 0.035, EMBER, 6);

  // The lower jaw, hinged at the back.
  tiled(jaw, 0, -0.1, 0.3, 0.38, 0.1, 0.56, 8);
  for (let i = 0; i < 5; i++) jaw.pyramid(-0.14 + i * 0.07, 0, 0.55, 0.04, 0.06, 0.04, tile(2));
  jaw.box(0, -0.005, 0.26, 0.2, 0.012, 0.36, mixHex(tile(3), tile(2), 0.4));

  return {
    parts: {
      body: { geo: body, x: 0, y: 0.1 * K, z: 0 },
      legs: { geo: legs, x: 0, y: 0.46 * K, z: -0.36 * K },
      armL: { geo: armL, x: 0, y: 0.46 * K, z: 0.4 * K },
      armR: { geo: armR, x: 0, y: 0.46 * K, z: 0.4 * K },
      tail: { geo: tail, x: 0, y: 0.56 * K, z: -0.5 * K },
      head: { geo: head, x: 0, y: 0.62 * K, z: 0.56 * K },
      jaw: { geo: jaw, x: 0, y: 0.58 * K, z: 0.6 * K },
    },
    pose(p, idle, windup) {
      const s = Math.sin(idle * Math.PI * 2),
        co = Math.cos(idle * Math.PI * 2),
        w = windup * windup * (3 - 2 * windup);
      // The waddle: body one way, tail the other, head a beat behind.
      p.body!.rotation.y = s * 0.08 * (1 - w);
      p.body!.rotation.z = co * 0.035;
      p.tail!.rotation.y = -s * 0.42 * (1 - w * 0.5);
      p.tail!.rotation.x = 0.06 - w * 0.35;
      p.armL!.position.y = (0.46 + Math.max(0, s) * 0.07) * K;
      p.armR!.position.y = (0.46 + Math.max(0, -s) * 0.07) * K;
      p.armL!.position.z = (0.4 + s * 0.06) * K;
      p.armR!.position.z = (0.4 - s * 0.06) * K;
      p.legs!.rotation.y = -s * 0.07;
      const yaw = Math.sin(idle * Math.PI * 2 - 0.8) * 0.2 * (1 - w),
        lift = -w * 0.55;
      p.head!.rotation.y = yaw;
      p.head!.rotation.x = lift + co * 0.03;
      p.head!.position.y = (0.62 + w * 0.2) * K;
      p.jaw!.rotation.y = yaw;
      p.jaw!.rotation.x = lift + 0.08 + co * 0.05 + w * 0.75;
      p.jaw!.position.y = (0.58 + w * 0.2) * K;
    },
  };
};
