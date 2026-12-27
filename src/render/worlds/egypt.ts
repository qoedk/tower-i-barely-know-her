import * as THREE from 'three';
import { EGYPT_PROPS, egypt as def } from '../../data/worlds/egypt';
import { swell } from '../fx/sky';
import type { Palette, SceneryItem } from '../../data/types';
import '../bosses/vizier';
import '../bosses/sphinx';
import { Geo, flatMaterial } from '../geo';
import type { WorldArt } from './types';

type Builder = (g: Geo, item: SceneryItem, y: number, pal: Palette) => void;

const FROND = '#4F9A82',
  FROND_DARK = '#3C7F6C',
  TRUNK = '#A9753F',
  MUD = '#D8AE70',
  PALE = '#F7E9CB',
  GLYPH = '#A8733A',
  BASALT = '#264653';
const VIOLET = '#5B3E8A',
  CORAL = '#E07A5F',
  PAPYRUS = '#D9B56E',
  PAD = '#58B5A0';
/** Her capstone and the scarab's ball: a warm near-white, kept clear of the reserved gold and starlight. */
const CAP = '#FFF6DC';
/** Her whole model is drawn a little over life size so she commands the island. */
const HER = 1.15;
/** Tiles of type '#' are drawn this much above their elevation; water this much below. */
const BLOCK_LIFT = 0.35,
  WATER_DROP = 0.1;

/** Ground height the stage draws under a prop, from the map data (the batch builder places many props itself). */
function groundAt(x: number, z: number): number {
  const tx = Math.round(x),
    tz = Math.round(z);
  const ch = def.map.terrain[tz]?.[tx] ?? ' ';
  const y = Number(def.map.elevation[tz]?.[tx] ?? 0) * 0.5 || 0;
  return ch === '#' ? y + BLOCK_LIFT : ch === '~' ? y - WATER_DROP : y;
}

/** A triangle visible from both sides (fronds, sails, awnings). */
function tri2(g: Geo, a: number[], b: number[], c: number[], hex: string): void {
  g.tri(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!, hex);
  g.tri(a[0]!, a[1]!, a[2]!, c[0]!, c[1]!, c[2]!, b[0]!, b[1]!, b[2]!, hex);
}
function quad2(g: Geo, a: number[], b: number[], c: number[], d: number[], hex: string): void {
  tri2(g, a, b, c, hex);
  tri2(g, a, c, d, hex);
}

/** A box that tapers from (w0, d0) at the foot to (w1, d1) at the top: pylons, obelisks, battered walls. */
function taper(
  g: Geo,
  x: number,
  y: number,
  z: number,
  w0: number,
  d0: number,
  w1: number,
  d1: number,
  h: number,
  hex: string,
  topHex = hex,
): void {
  const a = [
    [-w0 / 2, -d0 / 2],
    [w0 / 2, -d0 / 2],
    [w0 / 2, d0 / 2],
    [-w0 / 2, d0 / 2],
  ] as const;
  const b = [
    [-w1 / 2, -d1 / 2],
    [w1 / 2, -d1 / 2],
    [w1 / 2, d1 / 2],
    [-w1 / 2, d1 / 2],
  ] as const;
  const lo = (i: number): number[] => [x + a[i]![0], y, z + a[i]![1]],
    hi = (i: number): number[] => [x + b[i]![0], y + h, z + b[i]![1]];
  g.quad(lo(3), lo(2), hi(2), hi(3), hex)
    .quad(lo(2), lo(1), hi(1), hi(2), hex)
    .quad(lo(1), lo(0), hi(0), hi(1), hex)
    .quad(lo(0), lo(3), hi(3), hi(0), hex);
  g.quad(hi(3), hi(2), hi(1), hi(0), topHex);
}

function obelisk(g: Geo, x: number, y: number, z: number, k: number, hex: string, tip: string): void {
  g.box(x, y, z, 0.62 * k, 0.16 * k, 0.62 * k, hex);
  taper(g, x, y + 0.16 * k, z, 0.44 * k, 0.44 * k, 0.3 * k, 0.3 * k, 2.5 * k, hex);
  g.pyramid(x, y + 2.66 * k, z, 0.3 * k, 0.4 * k, 0.3 * k, tip);
}

function palm(g: Geo, x: number, y: number, z: number, k: number): void {
  // A gently leaning trunk of four drums, then seven drooping fronds and a cluster of dates.
  let px = x,
    py = y;
  for (let i = 0; i < 4; i++) {
    g.cyl(px, py, z, (0.075 - i * 0.008) * k, (0.068 - i * 0.008) * k, 0.27 * k, TRUNK, 6);
    px += 0.035 * k * (i + 1) * 0.5;
    py += 0.26 * k;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3,
      c = Math.cos(a),
      s = Math.sin(a),
      w = 0.085 * k;
    const mid = [px + c * 0.27 * k, py + 0.13 * k, z + s * 0.27 * k],
      tipP = [px + c * 0.56 * k, py - 0.1 * k, z + s * 0.56 * k];
    const hex = i % 2 ? FROND : FROND_DARK;
    quad2(
      g,
      [px - s * w * 0.5, py, z + c * w * 0.5],
      [px + s * w * 0.5, py, z - c * w * 0.5],
      [mid[0]! + s * w, mid[1]!, mid[2]! - c * w],
      [mid[0]! - s * w, mid[1]!, mid[2]! + c * w],
      hex,
    );
    tri2(
      g,
      [mid[0]! - s * w, mid[1]!, mid[2]! + c * w],
      [mid[0]! + s * w, mid[1]!, mid[2]! - c * w],
      tipP,
      hex,
    );
  }
  g.sphere(px, py + 0.02 * k, z, 0.07 * k, FROND_DARK, 5);
  g.sphere(px + 0.06 * k, py - 0.1 * k, z + 0.05 * k, 0.045 * k, CORAL, 5);
  g.sphere(px - 0.03 * k, py - 0.11 * k, z + 0.07 * k, 0.04 * k, CORAL, 5);
}

function jar(g: Geo, x: number, y: number, z: number, k: number, hex: string): void {
  g.cyl(x, y, z, 0.06 * k, 0.11 * k, 0.12 * k, hex, 7);
  g.cyl(x, y + 0.12 * k, z, 0.11 * k, 0.06 * k, 0.12 * k, hex, 7);
  g.cyl(x, y + 0.24 * k, z, 0.07 * k, 0.07 * k, 0.03 * k, PALE, 7);
}

/** A papyrus column: a slim shaft with a flared bell capital. */
function papyrus(g: Geo, x: number, y: number, z: number, h: number, hex: string): void {
  g.cyl(x, y, z, 0.1, 0.1, 0.05, hex, 8);
  g.cyl(x, y + 0.05, z, 0.075, 0.065, h - 0.25, hex, 8);
  g.cyl(x, y + h - 0.2, z, 0.065, 0.15, 0.16, CORAL, 8);
  g.box(x, y + h - 0.04, z, 0.24, 0.04, 0.24, hex);
}

/** Invented glyphs: eight small geometric marks in relief on a +z wall face. Cell is 0.24 square, `y` its foot. */
function glyph(g: Geo, i: number, x: number, y: number, z: number, hex: string): void {
  const b = (dx: number, dy: number, w: number, h: number): Geo =>
    g.box(x + dx, y + dy, z + 0.008, w, h, 0.016, hex);
  switch (((i % 8) + 8) % 8) {
    case 0:
      b(0, 0.1, 0.2, 0.04);
      break;
    case 1:
      b(-0.06, 0.02, 0.04, 0.2);
      b(0.06, 0.02, 0.04, 0.2);
      break;
    case 2:
      b(0, 0.02, 0.2, 0.04);
      b(-0.08, 0.02, 0.04, 0.2);
      break;
    case 3:
      b(0, 0.18, 0.2, 0.04);
      b(0, 0.02, 0.04, 0.18);
      break;
    case 4:
      g.push()
        .at(x, y + 0.12, z)
        .rotX(Math.PI / 2)
        .cyl(0, 0, 0, 0.09, 0.09, 0.016, hex, 8)
        .pop();
      break;
    case 5:
      b(0, 0.02, 0.2, 0.04);
      b(0, 0.1, 0.12, 0.04);
      b(0, 0.18, 0.05, 0.04);
      break;
    case 6:
      b(-0.07, 0.02, 0.05, 0.1);
      b(0, 0.08, 0.05, 0.1);
      b(0.07, 0.14, 0.05, 0.08);
      break;
    default:
      b(0, 0.02, 0.2, 0.04);
      b(0, 0.18, 0.2, 0.04);
      b(-0.08, 0.02, 0.04, 0.2);
      b(0.08, 0.02, 0.04, 0.2);
      break;
  }
}

/** The curiosity: a glyph that is plainly a tiny defence tower (battered shaft, three merlons, an arrow slit). */
function towerGlyph(g: Geo, x: number, y: number, z: number, hex: string, slit: string): void {
  g.box(x, y + 0.01, z + 0.008, 0.18, 0.03, 0.016, hex);
  g.box(x, y + 0.04, z + 0.008, 0.12, 0.12, 0.016, hex);
  g.box(x, y + 0.16, z + 0.008, 0.17, 0.03, 0.016, hex);
  for (const dx of [-0.065, 0, 0.065]) g.box(x + dx, y + 0.19, z + 0.008, 0.04, 0.04, 0.016, hex);
  g.box(x, y + 0.07, z + 0.017, 0.025, 0.07, 0.004, slit);
}

/** Glyph-wall layout shared by the scenery builder, the egg and the animator. */
const WALL = {
  cells: 8,
  x0: -2,
  step: 0.6,
  rows: [0.34, 0.64] as const,
  egg: [
    [1, 1],
    [4, 0],
    [6, 1],
  ] as const,
};
/** Where the animator's fixed pieces stand, read from the map so the two cannot drift apart. */
const find = (list: SceneryItem[], type: string): SceneryItem => list.find((i) => i.type === type) ?? { type, x: 0, z: 0, rot: 0, scale: 1 };
const PYLON = find(def.map.scenery, 'pylon'),
  CATS = find(EGYPT_PROPS, 'catRow'),
  GLYPHS = find(EGYPT_PROPS, 'glyphWall');
const isEggCell = (col: number, row: number): boolean => WALL.egg.some(([c, r]) => c === col && r === row);

function cat(g: Geo, x: number, y: number, z: number): void {
  // A seated cat in dark stone, facing +z. Its tail is added by the animator so that one of them can flick.
  g.box(x, y, z, 0.2, 0.05, 0.26, PALE);
  taper(g, x, y + 0.05, z - 0.02, 0.16, 0.2, 0.11, 0.12, 0.24, BASALT);
  g.box(x - 0.04, y + 0.05, z + 0.08, 0.04, 0.14, 0.05, BASALT).box(
    x + 0.04,
    y + 0.05,
    z + 0.08,
    0.04,
    0.14,
    0.05,
    BASALT,
  );
  g.box(x, y + 0.29, z + 0.02, 0.13, 0.11, 0.12, BASALT);
  g.pyramid(x - 0.04, y + 0.4, z + 0.02, 0.05, 0.07, 0.05, BASALT).pyramid(
    x + 0.04,
    y + 0.4,
    z + 0.02,
    0.05,
    0.07,
    0.05,
    BASALT,
  );
  g.box(x, y + 0.27, z + 0.02, 0.14, 0.025, 0.13, CORAL);
}

function reedBoat(g: Geo, k: number, sail: boolean): void {
  g.box(0, 0, 0, 0.9 * k, 0.14 * k, 0.3 * k, PAPYRUS);
  for (const s of [-1, 1]) {
    g.push()
      .at(s * 0.42 * k, 0.02 * k, 0)
      .rotZ(s * 0.75)
      .box(s * 0.16 * k, 0, 0, 0.36 * k, 0.11 * k, 0.24 * k, PAPYRUS)
      .pop();
    g.box(s * 0.3 * k, 0.14 * k, 0, 0.04 * k, 0.02 * k, 0.31 * k, BASALT);
    g.box(s * 0.68 * k, 0.4 * k, 0, 0.09 * k, 0.09 * k, 0.12 * k, CORAL);
  }
  if (sail) {
    g.box(0, 0.14 * k, 0, 0.035 * k, 0.8 * k, 0.035 * k, TRUNK);
    g.box(0, 0.9 * k, 0, 0.03 * k, 0.03 * k, 0.62 * k, TRUNK);
    quad2(
      g,
      [0.02 * k, 0.9 * k, -0.28 * k],
      [0.02 * k, 0.9 * k, 0.28 * k],
      [0.08 * k, 0.4 * k, 0.24 * k],
      [0.08 * k, 0.4 * k, -0.24 * k],
      PALE,
    );
  } else {
    for (const s of [-1, 1]) g.box(s * 0.14 * k, 0.14 * k, 0, 0.025 * k, 0.24 * k, 0.025 * k, TRUNK);
    g.box(0, 0.38 * k, 0, 0.4 * k, 0.03 * k, 0.3 * k, CORAL);
  }
}

/** Low props, each under 1.5 units, baked together by the `props` scenery builder. */
const PROPS: Record<string, Builder> = {
  palm: (g, it, y) => palm(g, it.x, y, it.z, it.scale),
  obelisk: (g, it, y, pal) => obelisk(g, it.x, y, it.z, it.scale, pal.path, CORAL),
  jars(g, it, y) {
    for (let i = 0; i < (it.n ?? 3); i++)
      jar(
        g,
        it.x + i * 0.27 - (i % 2) * 0.03,
        y,
        it.z + (i % 2) * 0.16,
        0.8 + (i % 3) * 0.15,
        i % 2 ? CORAL : TRUNK,
      );
  },
  dune(g, it, y, pal) {
    g.dome(it.x, y, it.z, 0.5 * it.scale, pal.high, 8, 2, 0.32);
    g.dome(it.x + 0.3 * it.scale, y, it.z + 0.2 * it.scale, 0.3 * it.scale, pal.high, 7, 2, 0.3);
  },
  // A long wall of invented glyphs. Three cells are left blank: one becomes the curiosity, the animator fills the others.
  glyphWall(g, it, y, pal) {
    const n = it.n ?? 5;
    taper(g, it.x, y, it.z, n, 0.34, n, 0.3, 0.98, pal.ground);
    g.box(it.x, y + 0.98, it.z, n + 0.12, 0.1, 0.42, pal.cliff);
    g.box(it.x, y, it.z + 0.01, n + 0.1, 0.2, 0.36, pal.cliff);
    for (const s of [-1, 1]) g.box(it.x + s * (n / 2 - 0.08), y, it.z, 0.22, 1.2, 0.42, pal.path);
    for (let c = 0; c < WALL.cells; c++)
      for (let r = 0; r < 2; r++)
        if (!isEggCell(c, r))
          glyph(g, c * 3 + r * 5 + 1, it.x + WALL.x0 + c * WALL.step, y + WALL.rows[r]!, it.z + 0.15, GLYPH);
  },
  // A plain mudbrick wall; rot turns it to run along z. n is its length.
  wall(g, it, y, pal) {
    const n = it.n ?? 2;
    g.push().at(it.x, y, it.z).rotY(it.rot);
    g.box(0, 0, 0, n, 0.54, 0.24, MUD).box(0, 0.54, 0, n + 0.06, 0.06, 0.3, pal.cliff);
    for (const s of [-1, 1]) g.box(s * (n / 2), 0, 0, 0.3, 0.7, 0.34, MUD, false, pal.cliff);
    g.pop();
  },
  kiosk(g, it, y, pal) {
    const k = it.scale;
    g.box(it.x, y, it.z, 1.1 * k, 0.12, 1.0 * k, pal.path);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        papyrus(g, it.x + sx * 0.4 * k, y + 0.12, it.z + sz * 0.36 * k, 0.95 * k, pal.path);
    g.box(it.x, y + 0.12 + 0.95 * k, it.z, 1.12 * k, 0.1, 1.0 * k, pal.path);
    taper(g, it.x, y + 0.22 + 0.95 * k, it.z, 1.12 * k, 1.0 * k, 1.26 * k, 1.14 * k, 0.1, VIOLET, pal.path);
    obelisk(g, it.x, y + 0.12, it.z, 0.2 * k, pal.cliff, CORAL);
  },
  hut(g, it, y, pal) {
    const k = it.scale;
    taper(g, it.x, y, it.z, 0.95 * k, 0.8 * k, 0.88 * k, 0.74 * k, 0.6 * k, MUD);
    g.box(it.x, y + 0.6 * k, it.z, 0.94 * k, 0.07 * k, 0.8 * k, pal.cliff, false, MUD);
    g.box(it.x + 0.18 * k, y, it.z + 0.39 * k, 0.16 * k, 0.32 * k, 0.03, BASALT);
    g.box(it.x - 0.2 * k, y + 0.34 * k, it.z + 0.385 * k, 0.1 * k, 0.1 * k, 0.03, BASALT);
    g.box(it.x + 0.46 * k, y + 0.32 * k, it.z, 0.03, 0.12 * k, 0.12 * k, BASALT);
    if (it.n) {
      // An awning over the door and a jar on the roof.
      quad2(
        g,
        [it.x - 0.1 * k, y + 0.5 * k, it.z + 0.4 * k],
        [it.x + 0.45 * k, y + 0.5 * k, it.z + 0.4 * k],
        [it.x + 0.45 * k, y + 0.38 * k, it.z + 0.75 * k],
        [it.x - 0.1 * k, y + 0.38 * k, it.z + 0.75 * k],
        CORAL,
      );
      for (const dx of [-0.1, 0.45]) g.box(it.x + dx * k, y, it.z + 0.74 * k, 0.03, 0.38 * k, 0.03, TRUNK);
      jar(g, it.x - 0.2 * k, y + 0.67 * k, it.z - 0.1 * k, 0.8, CORAL);
    } else {
      g.box(it.x - 0.2 * k, y + 0.67 * k, it.z - 0.12 * k, 0.4 * k, 0.3 * k, 0.4 * k, MUD);
      g.dome(it.x - 0.2 * k, y + 0.97 * k, it.z - 0.12 * k, 0.2 * k, PALE, 8, 2, 0.8);
    }
  },
  outcrop(g, it, y, pal) {
    g.push().at(it.x, y, it.z).rotY(0.4);
    g.box(-0.1, 0, 0, 0.6, 0.3, 0.5, pal.cliff, false, pal.ground)
      .box(0.22, 0, 0.2, 0.3, 0.16, 0.3, pal.cliff, false, pal.ground)
      .pop();
    palm(g, it.x - 0.1, y + 0.3, it.z - 0.05, 0.7);
  },
  // A shaduf: the counterweighted pole that lifts water from the river.
  shaduf(g, it, y) {
    for (const s of [-1, 1]) g.box(it.x + s * 0.1, y, it.z, 0.05, 0.7, 0.05, TRUNK);
    g.push()
      .at(it.x, y + 0.7, it.z)
      .rotX(-0.45);
    g.box(0, -0.02, 0.1, 0.04, 0.04, 1.3, TRUNK).box(0, -0.12, -0.5, 0.2, 0.2, 0.2, MUD).pop();
    g.box(it.x, y + 0.56, it.z + 0.66, 0.012, 0.42, 0.012, PALE);
    jar(g, it.x, y + 0.36, it.z + 0.66, 0.7, CORAL);
  },
  column(g, it, y, pal) {
    if (it.n) papyrus(g, it.x, y, it.z, 1.15 * it.scale, pal.path);
    else {
      g.cyl(it.x, y, it.z, 0.1, 0.1, 0.05, pal.path, 8).cyl(
        it.x,
        y + 0.05,
        it.z,
        0.075,
        0.07,
        0.3 * it.scale,
        pal.path,
        8,
      );
      g.push()
        .at(it.x + 0.28, y + 0.07, it.z + 0.2)
        .rotY(0.6)
        .rotZ(Math.PI / 2)
        .cyl(0, -0.2, 0, 0.07, 0.07, 0.4, pal.path, 8)
        .pop();
    }
  },
  reeds(g, it, y) {
    const k = it.scale;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = 0.06 + (i % 3) * 0.07,
        h = (0.34 + (i % 4) * 0.09) * k;
      g.push()
        .at(it.x + Math.cos(a) * r * k, y, it.z + Math.sin(a) * r * k)
        .rotZ(((i % 3) - 1) * 0.12);
      g.box(0, 0, 0, 0.022, h, 0.022, FROND_DARK);
      if (i % 2 === 0) g.cyl(0, h, 0, 0.02, 0.05, 0.07 * k, TRUNK, 5);
      g.pop();
    }
  },
  boat(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot);
    reedBoat(g, it.scale, !!it.n);
    g.pop();
  },
  lotus(g, it, y) {
    for (let i = 0; i < (it.n ?? 3); i++) {
      const a = i * 2.1 + it.x,
        r = 0.12 + (i % 3) * 0.16;
      const px = it.x + Math.cos(a) * r,
        pz = it.z + Math.sin(a) * r * 0.8;
      g.disc(px, y + 0.012, pz, (0.1 + (i % 2) * 0.04) * it.scale, PAD, 8);
      if (i % 3 === 0) g.cone(px, y + 0.012, pz, 0.035, 0.08, CORAL, 5);
    }
  },
  // Steps from the bank down into the harbour basin.
  quayStair(g, it, y, pal) {
    for (let i = 0; i < 5; i++)
      g.box(
        it.x,
        y - 0.06,
        it.z - 0.41 + i * 0.17,
        0.9 - i * 0.04,
        1.04 - i * 0.21,
        0.17,
        pal.cliff,
        false,
        pal.path,
      );
    for (const s of [-1, 1])
      g.box(it.x + s * 0.5, y - 0.06, it.z - 0.4, 0.12, 1.3, 0.2, pal.cliff, false, pal.path);
  },
  mooring(g, it, y) {
    for (let i = 0; i < (it.n ?? 2); i++) {
      g.cyl(it.x + i * 0.5, y - 0.05, it.z, 0.045, 0.04, 0.5, TRUNK, 6);
      g.cyl(it.x + i * 0.5, y + 0.33, it.z, 0.05, 0.05, 0.05, CORAL, 6);
    }
  },
  // A market stall: a coral awning on four poles, crates and jars beneath.
  stall(g, it, y) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        g.box(it.x + sx * 0.36, y, it.z + sz * 0.3, 0.035, sz > 0 ? 0.6 : 0.78, 0.035, TRUNK);
    quad2(
      g,
      [it.x - 0.44, y + 0.8, it.z - 0.36],
      [it.x + 0.44, y + 0.8, it.z - 0.36],
      [it.x + 0.44, y + 0.58, it.z + 0.4],
      [it.x - 0.44, y + 0.58, it.z + 0.4],
      CORAL,
    );
    g.box(it.x - 0.14, y, it.z, 0.3, 0.2, 0.3, TRUNK).box(it.x - 0.14, y + 0.2, it.z, 0.2, 0.14, 0.2, MUD);
    jar(g, it.x + 0.2, y, it.z + 0.05, 0.8, VIOLET);
    jar(g, it.x + 0.22, y, it.z - 0.18, 0.7, PALE);
  },
  // A row of identical cats on one plinth. One of them is the curiosity.
  catRow(g, it, y, pal) {
    const n = it.n ?? 6;
    g.box(it.x + (n - 1) * 0.25, y, it.z, n * 0.5 + 0.1, 0.07, 0.4, pal.cliff, false, pal.path);
    for (let i = 0; i < n; i++) cat(g, it.x + i * 0.5, y + 0.07, it.z);
  },
};

function pennantGeo(hex: string): Geo {
  const g = new Geo();
  tri2(g, [0, 0, 0], [0, -0.2, 0], [0.42, -0.1, 0], hex);
  return g;
}

/** A mesh the animator may move every frame (static scenery meshes never update their matrix). */
function mover(g: Geo): THREE.Mesh {
  return new THREE.Mesh(g.build(), flatMaterial());
}

/** The Gilded Delta: sandstone causeways beside a turquoise river at dusk. */
export const egypt: WorldArt = {
  scenery: {
    // Temple gateway: two battered towers, a lower gate between them, cavetto cornices, two flag masts.
    pylon(g, it, y, pal) {
      g.push().at(it.x, y, it.z);
      for (const s of [-1, 1]) {
        taper(g, s * 0.95, 0, 0, 1.25, 0.7, 1.05, 0.52, 1.75, pal.ground);
        taper(g, s * 0.95, 1.75, 0, 1.05, 0.52, 1.22, 0.66, 0.14, pal.path);
        g.box(s * 0.95, 1.4, 0, 1.12, 0.07, 0.6, VIOLET);
        g.box(s * 0.95, 1.2, 0, 1.15, 0.05, 0.62, CORAL);
        for (let i = 0; i < 3; i++)
          glyph(g, i * 3 + (s > 0 ? 2 : 0), s * 0.95 - 0.3 + i * 0.3, 0.55 + (i % 2) * 0.3, 0.32, GLYPH);
        g.box(s * 0.52, 0, 0.42, 0.04, 2.3, 0.04, TRUNK);
      }
      g.box(0, 0, 0, 0.7, 1.15, 0.46, pal.ground);
      taper(g, 0, 1.15, 0, 0.7, 0.46, 0.8, 0.58, 0.12, pal.path);
      g.box(0, 0, 0.236, 0.38, 0.8, 0.02, BASALT);
      g.box(0, 0.8, 0.24, 0.5, 0.07, 0.03, CORAL);
      g.pop();
    },
    // Impossible architecture: a canal in a closed square loop that runs uphill all the way round.
    canalLoop(g, it, y, pal) {
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 1.9, 0.22, 1.9, pal.cliff, false, pal.path);
      g.box(0, 0.22, 0, 0.7, 0.3, 0.7, pal.path);
      obelisk(g, 0, 0.52, 0, 0.3, pal.path, CORAL);
      const n = 5,
        r = 0.74,
        seg = (2 * r) / n;
      for (let side = 0; side < 4; side++)
        for (let i = 0; i < n; i++) {
          const h = 0.3 + ((side * n + i) / (4 * n)) * 0.6;
          g.push().rotY((-side * Math.PI) / 2);
          const cx = -r + (i + 0.5) * seg;
          g.box(cx, 0.22, r, seg, h - 0.22, 0.36, pal.ground);
          g.quad(
            [cx - seg / 2, h + 0.004, r + 0.12],
            [cx + seg / 2, h + 0.004, r + 0.12],
            [cx + seg / 2, h + 0.004, r - 0.12],
            [cx - seg / 2, h + 0.004, r - 0.12],
            pal.water,
            true,
          );
          g.box(cx, h, r + 0.15, seg, 0.05, 0.06, pal.path).box(cx, h, r - 0.15, seg, 0.05, 0.06, pal.path);
          g.pop();
        }
      // Where the highest reach meets the lowest, the water simply steps down and starts climbing again.
      for (let i = 0; i < 4; i++)
        g.box(-r - 0.02, 0.3 + i * 0.15, r + 0.06 - i * 0.03, 0.2, 0.15, 0.05, '#8FD3C6');
      g.pop();
    },
    props(g, _it, _y, pal) {
      for (const item of EGYPT_PROPS) PROPS[item.type]?.(g, item, groundAt(item.x, item.z), pal);
    },
  },
  // Two bridges (MapDef `style`). 'rope': planks low over the river, slung between four mooring posts that
  // stand on the banks, with a pair of slim piles under each joint. 'causeway' (and anything else): a stone
  // slab with a coral string course, corbelled out from each bank and carried over the gorge on tall battered
  // piers. Both keep the walking surface a full tile wide, flush and unfenced, with nothing solid beneath.
  bridge(g, span, pal) {
    const x = span.along === 'x',
      n = span.tiles.length,
      rope = span.style === 'rope';
    const a = span.tiles[0]!,
      b = span.tiles[n - 1]!;
    /** A box given along and across the span rather than in x and z. */
    const put = (t: { x: number; z: number }, along: number, y: number, across: number, l: number, h: number, w: number, hex: string, top?: string): void => {
      g.box(t.x + (x ? along : across), y, t.z + (x ? across : along), x ? l : w, h, x ? w : l, hex, true, top);
    };
    const dirA = Math.sign((x ? a.x - b.x : a.z - b.z) || -1);
    if (rope) {
      for (const t of span.tiles) {
        put(t, 0, t.y - 0.07, 0, 1, 0.07, 1, TRUNK, pal.path);
        // Cross-beams under the planks, a touch wider than the deck, so the side reads as timber.
        for (const o of [-0.33, 0, 0.33]) put(t, o, t.y - 0.13, 0, 0.09, 0.06, 1.08, MUD);
      }
      for (const [t, dir] of [[a, dirA], [b, -dirA]] as const)
        for (const sd of [-1, 1]) {
          // Mooring posts on the bank, just outside the road's edge.
          put(t, dir * 0.62, t.y, sd * 0.56, 0.09, 0.34, 0.09, TRUNK);
          put(t, dir * 0.62, t.y + 0.34, sd * 0.56, 0.11, 0.05, 0.11, CORAL);
          // The slack of the rope, as three short sagging lengths along the deck's flank, below the planks.
          for (let k = 0; k < 3; k++) put(t, dir * (0.38 - k * 0.3), t.y - 0.2 - k * 0.035, sd * 0.56, 0.3, 0.035, 0.035, PALE);
        }
      for (let i = 1; i < n; i++) {
        const t = span.tiles[i]!,
          foot = Number.isNaN(t.ground) ? t.y - 1.2 : t.ground - 0.25;
        if (t.under === 'PATH' || t.under === 'ENTRANCE') continue;
        for (const sd of [-1, 1]) put(t, dirA * 0.5, foot, sd * 0.4, 0.07, t.y - 0.13 - foot, 0.07, TRUNK);
      }
      return;
    }
    for (const t of span.tiles) {
      put(t, 0, t.y - 0.2, 0, 1, 0.2, 1, pal.cliff, pal.path);
      put(t, 0, t.y - 0.11, 0, 1, 0.04, 1.03, CORAL);
    }
    for (const [t, dir] of [[a, dirA], [b, -dirA]] as const)
      for (let k = 0; k < 3; k++) {
        const len = 0.42 - k * 0.12;
        put(t, dir * (0.5 - len / 2), t.y - 0.2 - 0.14 * (k + 1), 0, len, 0.14, 0.8, pal.ground);
      }
    for (let i = 1; i < n; i++) {
      const t = span.tiles[i]!;
      if (t.under === 'PATH' || t.under === 'ENTRANCE' || Number.isNaN(t.ground)) continue;
      const foot = t.ground - 0.25,
        cx = t.x + (x ? dirA * 0.5 : 0),
        cz = t.z + (x ? 0 : dirA * 0.5);
      taper(g, cx, foot, cz, 0.42, 0.42, 0.26, 0.26, t.y - 0.32 - foot, pal.ground);
      taper(g, cx, t.y - 0.32, cz, 0.26, 0.26, 0.5, 0.5, 0.12, pal.path);
      g.box(cx, foot + 0.55, cz, 0.4, 0.07, 0.4, VIOLET);
    }
  },
  monument(g, pal) {
    // Her: an obelisk-tower in four stages. The capstone itself floats above the collar and is drawn by the animator.
    g.scale(HER);
    // Stepped plinth with a lesser obelisk at each corner.
    g.box(0, 0, 0, 1.1, 0.12, 1.1, pal.cliff, false, pal.path);
    g.box(0, 0.12, 0, 0.94, 0.12, 0.94, pal.path);
    g.box(0, 0.24, 0, 0.8, 0.14, 0.8, pal.ground, false, pal.path);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) obelisk(g, sx * 0.46, 0.12, sz * 0.46, 0.22, pal.path, CORAL);
    // Gatehouse stage: battered like a pylon, banded, under a flaring cavetto cornice.
    taper(g, 0, 0.38, 0, 0.72, 0.72, 0.6, 0.6, 1.0, pal.path);
    g.box(0, 1.1, 0, 0.65, 0.05, 0.65, VIOLET).box(0, 1.19, 0, 0.635, 0.04, 0.635, CORAL);
    taper(g, 0, 1.38, 0, 0.6, 0.6, 0.82, 0.82, 0.14, pal.ground, pal.path);
    g.box(0, 1.52, 0, 0.86, 0.05, 0.86, pal.path);
    g.box(0.34, 0.38, 0, 0.04, 0.46, 0.2, BASALT).box(0.345, 0.84, 0, 0.05, 0.06, 0.3, CORAL);
    g.box(0, 0.86, 0.305, 0.09, 0.18, 0.04, BASALT);
    for (let i = 0; i < 3; i++) glyph(g, i * 3 + 1, -0.2 + i * 0.2, 0.5, 0.35, GLYPH);
    // Balcony stage: four papyrus columns round the shaft, carrying a river-coloured canopy.
    taper(g, 0, 1.57, 0, 0.44, 0.44, 0.4, 0.4, 0.64, pal.path);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) papyrus(g, sx * 0.33, 1.57, sz * 0.33, 0.62, pal.path);
    g.box(0, 1.8, 0.21, 0.08, 0.2, 0.03, BASALT).box(0.21, 1.8, 0, 0.03, 0.2, 0.08, BASALT);
    g.box(0, 2.19, 0, 0.86, 0.06, 0.86, pal.path);
    taper(g, 0, 2.25, 0, 0.86, 0.86, 0.6, 0.6, 0.12, pal.water, pal.path);
    // The obelisk proper, with painted bands and a column of glyphs on each visible face.
    taper(g, 0, 2.37, 0, 0.44, 0.44, 0.28, 0.28, 1.5, pal.path);
    g.box(0, 2.6, 0, 0.43, 0.05, 0.43, VIOLET).box(0, 2.67, 0, 0.42, 0.03, 0.42, CORAL);
    g.box(0, 3.5, 0, 0.335, 0.04, 0.335, pal.water).box(0, 3.56, 0, 0.33, 0.03, 0.33, VIOLET);
    for (let i = 0; i < 3; i++) {
      glyph(g, i * 3 + 2, 0, 2.78 + i * 0.24, 0.19 - i * 0.012, GLYPH);
      g.push().rotY(Math.PI / 2);
      glyph(g, i * 3 + 4, 0, 2.78 + i * 0.24, 0.19 - i * 0.012, GLYPH);
      g.pop();
    }
    // Collar: the seat the capstone hovers over.
    taper(g, 0, 3.87, 0, 0.28, 0.28, 0.42, 0.42, 0.07, CORAL);
    g.box(0, 3.94, 0, 0.44, 0.03, 0.44, pal.path);
  },
  skins: {
    runner: { body: '#264653', trim: '#E07A5F', prop: '#C98F4B', head: -1, features: ['mandibles', 'shell'] },
    soldier: { body: '#5B3E8A', trim: '#EAD9B4', prop: '#C98F4B', head: -1, features: ['nemes', 'eyes'] },
    shieldbearer: { body: '#4A3272', trim: '#C98F4B', prop: '#D2A257', head: -1, features: ['nemes'] },
    flyer: { body: '#B98A5A', trim: '#5B3E8A', prop: '#C98F4B', head: -1, features: ['beak'] },
    brute: { body: '#4E7A76', trim: '#264653', prop: '#C98F4B', head: -1, features: ['longSnout', 'tail', 'eyes'] },
  },
  eggs: {
    // The cat and the scarab are drawn by the animator (they move); the egg itself is only a footprint.
    'egypt.cat': (g) => {
      g.box(0, -0.004, 0, 0.1, 0.002, 0.1, PALE);
    },
    'egypt.scarab': (g, pal) => {
      g.box(0, -0.018, 0, 0.1, 0.002, 0.1, pal.cliff);
    },
    'egypt.glyph': (g) => towerGlyph(g, 0, 0, 0, GLYPH, BASALT),
  },
  skyShapes: [
    // Far: the low sun, the first stars in the violet, and two small pyramids on the horizon.
    { depth: 0, css: 'left:14%;top:34%;width:26vmin;height:26vmin;border-radius:50%;background:#F7D9A8;opacity:.5' },
    {
      depth: 0,
      css:
        'left:-4%;top:-4%;width:108%;height:46%;opacity:.55;background-image:radial-gradient(#F7E9CB 1px,transparent 1.5px),radial-gradient(#F0CF9C .8px,transparent 1.3px);' +
        'background-size:211px 167px,149px 131px;background-position:30px 40px,100px 90px;mask-image:linear-gradient(#000 20%,transparent);-webkit-mask-image:linear-gradient(#000 20%,transparent)',
      motion: { kind: 'breathe', period: 9, amount: 0.35 },
    },
    {
      depth: 0,
      css: 'left:57%;bottom:11%;width:17vmin;height:9.5vmin;clip-path:polygon(50% 0,100% 100%,0 100%);background:#5B3E8A;opacity:.1',
    },
    {
      depth: 0,
      css: 'left:68%;bottom:11%;width:10vmin;height:5.6vmin;clip-path:polygon(50% 0,100% 100%,0 100%);background:#5B3E8A;opacity:.09',
    },
    // Mid: the great pyramids and a long dune behind them.
    {
      depth: 1,
      css: 'left:-30%;bottom:-17%;width:110%;height:30%;border-radius:50%;background:#C77B7E;opacity:.2',
    },
    {
      depth: 1,
      css: 'left:-6%;bottom:-6%;width:52vmin;height:33vmin;clip-path:polygon(50% 0,100% 100%,0 100%);background:#5B3E8A;opacity:.22',
    },
    {
      depth: 1,
      css: 'left:22%;bottom:-6%;width:30vmin;height:20vmin;clip-path:polygon(50% 0,100% 100%,0 100%);background:#5B3E8A;opacity:.16',
    },
    {
      depth: 1,
      css: 'right:0;bottom:-6%;width:40vmin;height:25vmin;clip-path:polygon(50% 0,100% 100%,0 100%);background:#5B3E8A;opacity:.14',
    },
    // Near: dusk clouds passing, a nearer dune and the heat coming off the sand.
    {
      depth: 2,
      css: 'left:58%;top:16%;width:36vmin;height:3.4vmin;border-radius:2vmin;background:#F0CF9C;opacity:.22',
      motion: { kind: 'cross', period: 340 },
    },
    {
      depth: 2,
      css: 'left:30%;top:9%;width:24vmin;height:2.6vmin;border-radius:2vmin;background:#E07A5F;opacity:.2',
      motion: { kind: 'cross', period: 440 },
    },
    {
      depth: 2,
      css: 'left:34%;bottom:-19%;width:100%;height:30%;border-radius:50%;background:#C98F4B;opacity:.22',
    },
    {
      depth: 2,
      css: 'left:-10%;bottom:9%;width:120%;height:9%;background:linear-gradient(rgba(247,233,203,0),rgba(247,233,203,.55),rgba(247,233,203,0));opacity:.8',
      motion: [
        { kind: 'breathe', period: 7, amount: 0.45 },
        { kind: 'bob', period: 5, y: 0.4 },
      ],
    },
    // Front: shimmer lines over the horizon and a veil of dust on the wind.
    {
      depth: 3,
      css: `left:-34vmin;bottom:13%;width:calc(100% + 68vmin);height:1.6vmin;background:${swell('#F7E9CB', 1.4)} 0 0/34vmin 1.6vmin repeat-x;opacity:.4`,
      motion: [
        { kind: 'slide', period: 30, x: 34 },
        { kind: 'breathe', period: 6, amount: 0.5 },
      ],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:8%;width:calc(100% + 68vmin);height:1.4vmin;background:${swell('#F7E9CB', 1.2)} 0 0/26vmin 1.4vmin repeat-x;opacity:.32`,
      motion: [
        { kind: 'slide', period: 26, x: -26 },
        { kind: 'breathe', period: 8, amount: 0.5 },
      ],
    },
    {
      depth: 3,
      css: 'left:8%;bottom:17%;width:70vmin;height:6vmin;border-radius:50%;background:#F7E9CB;opacity:.2;filter:blur(9px)',
      motion: { kind: 'cross', period: 210 },
    },
  ],
  champion(g, pal) {
    // A river guard: striped headcloth, broad collar, tall shield and a sickle-bladed sword.
    g.box(-0.12, 0, 0, 0.14, 0.5, 0.16, MUD).box(0.12, 0, 0, 0.14, 0.5, 0.16, MUD);
    g.box(0, 0.36, 0, 0.46, 0.22, 0.3, PALE);
    taper(g, 0, 0.58, 0, 0.42, 0.26, 0.56, 0.3, 0.44, pal.water);
    g.box(0, 0.98, 0, 0.6, 0.08, 0.34, CORAL);
    g.sphere(0, 1.2, 0, 0.16, MUD, 7);
    taper(g, 0, 1.06, -0.04, 0.5, 0.3, 0.34, 0.3, 0.34, VIOLET);
    g.box(0, 1.38, 0, 0.36, 0.05, 0.32, PALE);
    taper(g, -0.34, 0.2, 0.12, 0.34, 0.06, 0.26, 0.06, 0.8, pal.cliff, CORAL);
    g.box(0.36, 0.5, 0.06, 0.04, 0.5, 0.04, TRUNK);
    g.push().at(0.36, 1.0, 0.06).rotZ(-0.5).box(0.1, 0, 0, 0.26, 0.07, 0.03, PALE).pop();
    g.box(0.36, 1.0, 0.06, 0.06, 0.3, 0.03, PALE);
  },
  animate({ group, pal, map, eggSpot, curiositiesActive, groundY, reducedMotion }) {
    // Her capstone: a bright pyramidion that hovers over the collar and turns, four motes in orbit, a soft halo.
    const her = map.monument;
    const cap = new Geo();
    cap.pyramid(0, 0, 0, 0.4, 0.52, 0.4, CAP).box(0, 0.07, 0, 0.36, 0.035, 0.36, CORAL);
    cap.push().rotX(Math.PI).pyramid(0, 0, 0, 0.4, 0.12, 0.4, CAP).pop();
    const capMesh = mover(cap);
    const motes = new Geo();
    for (let i = 0; i < 4; i++)
      motes
        .push()
        .rotY((i * Math.PI) / 2)
        .at(0.46, 0.2 + (i % 2) * 0.16, 0)
        .rotY(0.6)
        .box(0, 0, 0, 0.06, 0.06, 0.06, CAP)
        .pop();
    const moteMesh = mover(motes);
    const haloGeo = new Geo();
    haloGeo.disc(0, 0, 0, 0.62, CAP, 20, 0.3);
    const halo = new THREE.Mesh(
      haloGeo.build(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const capY = her.y + 4.12 * HER;
    for (const m of [capMesh, moteMesh, halo]) {
      m.position.set(her.x, capY, her.z);
      m.scale.setScalar(HER);
      group.add(m);
    }
    // Pylon pennants.
    const flags = [-1, 1].map((s) => {
      const m = mover(pennantGeo(CORAL));
      m.position.set(PYLON.x + s * 0.52 + 0.02, groundY(PYLON.x, PYLON.z) + 2.28, PYLON.z + 0.42);
      group.add(m);
      return m;
    });
    // Cat tails: five in stone, and the one that flicks.
    const catSpot = eggSpot(0);
    const tail = (g: Geo, x: number, y: number, z: number): void => {
      g.box(x, y, z, 0.035, 0.03, 0.16, BASALT).box(x, y, z + 0.08, 0.035, 0.12, 0.035, BASALT);
    };
    const still = new Geo();
    for (let i = 0; i < 6; i++) {
      const x = CATS.x + i * 0.5;
      if (Math.abs(x - catSpot.x) > 0.1) tail(still, x + 0.1, catSpot.y + 0.05, catSpot.z - 0.06);
    }
    const stillMesh = mover(still);
    stillMesh.matrixAutoUpdate = false;
    group.add(stillMesh);
    const liveTail = new Geo();
    tail(liveTail, 0, 0, 0);
    const tailMesh = mover(liveTail);
    tailMesh.position.set(catSpot.x + 0.1, catSpot.y + 0.05, catSpot.z - 0.06);
    group.add(tailMesh);
    // The scarab and its bright ball, working to and fro along the wall top.
    const sc = eggSpot(1);
    const alongX = sc.z > 5;
    const beetle = new Geo();
    beetle.dome(0, 0, 0, 0.055, BASALT, 7, 2, 0.7).box(0, 0, 0.055, 0.05, 0.03, 0.04, BASALT);
    beetle
      .box(-0.05, 0, 0, 0.03, 0.012, 0.09, pal.waterDeep)
      .box(0.05, 0, 0, 0.03, 0.012, 0.09, pal.waterDeep);
    const beetleMesh = mover(beetle);
    const ball = new Geo();
    ball.sphere(0, 0, 0, 0.06, CAP, 7);
    const ballMesh = mover(ball);
    group.add(beetleMesh, ballMesh);
    // The two blank glyph cells that are not the curiosity get ordinary glyphs.
    const gl = eggSpot(2);
    const fill = new Geo();
    const ordinaryGlyph = new Geo();
    WALL.egg.forEach(([c, r], i) => {
      const x = GLYPHS.x + WALL.x0 + c * WALL.step;
      glyph(Math.abs(x - gl.x) > 0.1 ? fill : ordinaryGlyph, i * 5 + 3, x, groundY(Math.round(GLYPHS.x), 0) + WALL.rows[r]!, 0, GLYPH);
    });
    const fillMesh = mover(fill);
    fillMesh.matrixAutoUpdate = false;
    const cover = mover(ordinaryGlyph);
    group.add(fillMesh, cover);
    // A sailing boat that drifts slowly down the reach below the rope bridge and back.
    const drifter = new Geo();
    reedBoat(drifter, 1, true);
    const drift = mover(drifter);
    const riverY = groundY(9, 12) - WATER_DROP;
    group.add(drift);
    // Two ibises crossing high above the river.
    const bird = new Geo();
    for (const s of [-1, 1]) tri2(bird, [0, 0, 0.06], [s * 0.34, 0.07, -0.02], [0, 0, -0.08], PALE);
    bird.box(0, -0.01, 0.1, 0.025, 0.02, 0.2, PALE).box(0, -0.01, 0.24, 0.015, 0.012, 0.1, BASALT);
    const birds = [mover(bird), mover(bird)];
    birds.forEach((b) => group.add(b));
    return (time) => {
      const t = reducedMotion ? 0 : time;
      const bob = Math.sin(t * 0.8) * 0.035;
      capMesh.position.y = capY + bob;
      capMesh.rotation.y = t * 0.25;
      moteMesh.position.y = capY - bob;
      moteMesh.rotation.y = -t * 0.4;
      halo.position.y = capY - 0.02 + bob * 0.5;
      halo.scale.setScalar(HER * (1 + Math.sin(t * 0.8) * 0.08));
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.26 + Math.sin(t * 0.8) * 0.08;
      flags.forEach((m, i) => {
        m.rotation.y = Math.sin(t * 0.9 + i * 1.3) * 0.35 - 0.2;
      });
      // Two quick flicks every nine seconds or so; otherwise as still as its neighbours.
      const active = curiositiesActive();
      cover.visible = !active;
      beetleMesh.visible = ballMesh.visible = active;
      const ph = t % 9.5;
      tailMesh.rotation.y = active && ph < 1.2 ? Math.sin((ph / 1.2) * Math.PI * 4) * 0.7 * (1 - ph / 1.2) : 0;
      const roll = Math.sin(t * 0.35) * 0.24,
        dir = Math.cos(t * 0.35) >= 0 ? 1 : -1;
      const bx = sc.x + (alongX ? roll : 0),
        bz = sc.z + (alongX ? 0 : roll);
      const lead = 0.1 * dir;
      ballMesh.position.set(bx + (alongX ? lead : 0), sc.y + 0.04, bz + (alongX ? 0 : lead));
      ballMesh.rotation.set(alongX ? 0 : roll * 14, 0, alongX ? -roll * 14 : 0);
      beetleMesh.position.set(bx, sc.y - 0.02, bz);
      beetleMesh.rotation.y = (alongX ? Math.PI / 2 : 0) + (dir > 0 ? 0 : Math.PI);
      const along = Math.sin(t * 0.045);
      drift.position.set(
        9.5 + Math.sin(t * 0.09) * 0.1,
        riverY + Math.sin(t * 0.7) * 0.012,
        12.3 + along * 1.5,
      );
      drift.rotation.y = Math.cos(t * 0.045) >= 0 ? -Math.PI / 2 : Math.PI / 2;
      drift.rotation.z = Math.sin(t * 0.6) * 0.025;
      birds.forEach((b, i) => {
        const u = ((t * 0.018 + i * 0.43) % 1) * 2 - 1;
        b.position.set(11 + u * 22, 7.6 + i * 0.5 + Math.sin(t * 0.4 + i) * 0.15, 9 - u * 6 + i * 2);
        b.rotation.y = Math.PI / 2 + 0.26;
        b.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.1;
      });
    };
  },
};
