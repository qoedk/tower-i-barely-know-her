import * as THREE from 'three';
import { TRAM_LINE, oslo as def } from '../../data/worlds/oslo';
import type { Palette } from '../../data/types';
import { snowLevel } from '../../sim/events/oslo';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { scream } from '../bosses/scream';
import { striker } from '../bosses/striker';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('striker', striker);
registerBoss('scream', scream);

/**
 * Oslo in winter, a few days before Christmas: snow on everything, a low sun going down at three in the afternoon,
 * lit windows, ochre and red plaster, dark spruce, blue trams and the grey-blue fjord. What stands up is kept to the
 * back of the board (the Monolith, the Palace, the roofs of the town) and to the east beside Her (the Munch Museum),
 * and the fortress in front of the harbour street is kept low, so that the road is never out of sight. Everything is
 * a tint of the world's six hues, the lit windows' warm light aside.
 */
const C = def.palette.colors;
const SNOW = C.snow!,
  OCHRE = C.ochre!,
  TRAM = C.tram!,
  FJORD = C.fjord!,
  PINE = C.pine!,
  RED = C.red!;
const WHITE = shiftHex(SNOW, 0.03, 0.6);
const SNOW_SHADE = mixHex(SNOW, FJORD, 0.16);
const IRON = '#2E3138';
const GRANITE = mixHex(def.palette.cliff, SNOW, 0.25);
const GRANITE_DARK = shiftHex(def.palette.cliff, -0.08);
const SLATE = mixHex(IRON, FJORD, 0.35);
const BRICK = shiftHex(mixHex(RED, OCHRE, 0.2), -0.12);
const BRICK_DARK = shiftHex(BRICK, -0.07);
const CREAM = mixHex(SNOW, OCHRE, 0.3);
const PALE_BLUE = mixHex(FJORD, SNOW, 0.55);
const PALE_GREEN = mixHex(PINE, SNOW, 0.5);
const PLASTER = [OCHRE, mixHex(RED, SNOW, 0.25), PALE_BLUE, PALE_GREEN];
const COPPER = mixHex(PINE, SNOW, 0.38);
const GLASS = mixHex(FJORD, '#1E2A3A', 0.35);
const ALU = mixHex(SNOW, FJORD, 0.22);
/** The Munch Museum's cladding: ribbed metal, greyer and darker than the Opera's. */
const RIBBED = mixHex(FJORD, SNOW, 0.42);
const ICE = mixHex(FJORD, SNOW, 0.72);
const BARK = mixHex(IRON, OCHRE, 0.3);
const BIRCH = mixHex(SNOW, IRON, 0.12);
const PINE_DARK = shiftHex(PINE, -0.06);
const GILT = shiftHex(mixHex(OCHRE, '#E8C24A', 0.6), 0.06);
const WOOD = mixHex(RED, BARK, 0.35);
/** The warm light of a lit window on a winter afternoon. */
const LIGHT = '#FFE3A3';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her is drawn a little larger than life. */
const HER = 1.15;
/** The pond in the park: its tiles, frozen. */
const POND = (t: Tile): boolean => t.type === 'WATER' && t.z <= 6;

/** Repeatable scatter: the city must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle painted on a wall. `px` true: the wall faces +x (at x = `at`); false: it faces +z (at z = `at`). `u` is its centre along the wall. */
function pane(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, lift = 0.006): void {
  const e = at + lift,
    a = u - w / 2,
    b = u + w / 2;
  if (px) g.quad([e, y, b], [e, y, a], [e, y + h, a], [e, y + h, b], hex, true);
  else g.quad([a, y, e], [b, y, e], [b, y + h, e], [a, y + h, e], hex, true);
}

/** A flat convex shape painted on the ground at height `y`, from its corners as [x, z] in either order: it always faces up. */
function laid(g: Geo, y: number, hex: string, ...pts: [number, number][]): void {
  const [a, b, c] = pts as [[number, number], [number, number], [number, number]];
  const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
  const p = up ? pts : [...pts].reverse();
  for (let i = 1; i + 1 < p.length; i++) g.tri(p[0]![0], y, p[0]![1], p[i]![0], y, p[i]![1], p[i + 1]![0], y, p[i + 1]![1], hex, true);
}

/** A spruce in the snow: three dark tiers, each with snow lying on it. */
function spruce(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.16 * k, BARK, 5);
  for (let i = 0; i < 3; i++) {
    const r = (0.36 - i * 0.09) * k,
      ty = y + (0.12 + i * 0.26) * k;
    g.cone(x, ty, z, r, 0.42 * k, i % 2 ? PINE : PINE_DARK, 7);
    g.cone(x, ty + 0.2 * k, z, r * 0.55, 0.22 * k, WHITE, 7);
  }
}

/** A birch in winter: a white trunk with dark marks, bare branches with snow along them. */
function birch(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.045 * k, 0.03 * k, 0.9 * k, BIRCH, 6);
  for (let i = 0; i < 4; i++) g.box(x + 0.02 * k, y + (0.15 + i * 0.18) * k, z + 0.035 * k, 0.04 * k, 0.025 * k, 0.012, IRON);
  for (let i = 0; i < 5; i++) {
    const a = rnd(seed * 7 + i) * Math.PI * 2,
      h = (0.45 + i * 0.1) * k;
    g.push().at(x, y + h, z).rotY(a).rotZ(0.75);
    g.box(0, 0, 0, 0.018 * k, 0.32 * k, 0.018 * k, BARK).box(0.01 * k, 0.04 * k, 0, 0.022 * k, 0.24 * k, 0.026 * k, WHITE);
    g.pop();
  }
}

/** An Oslo street lamp: a dark post, a crook and a lantern lit warm. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.05, 0.035, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.018, 0.015, 0.56, IRON, 5);
  g.box(x + 0.05, y + 0.6, z, 0.12, 0.016, 0.016, IRON);
  g.box(x + 0.1, y + 0.5, z, 0.07, 0.09, 0.07, LIGHT).pyramid(x + 0.1, y + 0.59, z, 0.09, 0.05, 0.09, IRON);
  g.box(x + 0.1, y + 0.63, z, 0.05, 0.015, 0.05, WHITE);
}

/** A lump of snow, low and soft. */
function drift(g: Geo, x: number, y: number, z: number, r: number): void {
  g.dome(x, y, z, r, WHITE, 7, 2, 0.35);
}

/** A tram in local space, along x with its front at +x, wheels on y = 0: blue below, cream above, a pantograph on the roof. */
function tramCar(g: Geo, len = 1.4): void {
  g.box(0, 0.03, 0, len * 0.86, 0.06, 0.26, IRON);
  g.box(0, 0.08, 0, len, 0.18, 0.34, TRAM).box(0, 0.26, 0, len - 0.02, 0.13, 0.33, CREAM).box(0, 0.39, 0, len - 0.06, 0.04, 0.3, shiftHex(TRAM, -0.05));
  // Snow on the roof.
  g.box(0, 0.43, 0, len - 0.14, 0.025, 0.26, WHITE);
  // A join in the middle: the car bends there.
  g.box(0, 0.08, 0, 0.04, 0.34, 0.345, IRON);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) g.box(-len / 2 + 0.14 + i * ((len - 0.28) / 5), 0.28, s * 0.166, 0.13, 0.08, 0.006, LIGHT);
    g.box(s * (len / 2 + 0.001), 0.28, 0, 0.006, 0.08, 0.22, GLASS);
    g.sphere(s * (len / 2), 0.15, 0, 0.03, LIGHT, 5);
  }
  g.push().at(0.2, 0.44, 0).rotZ(0.5).box(0, 0, 0, 0.012, 0.2, 0.012, IRON).pop();
  g.box(0.12, 0.6, 0, 0.012, 0.012, 0.2, IRON);
}

// ───────────────────────────── the landmarks ─────────────────────────────

/** A granite figure, roughly: a body, a head and a bent arm, all rounded off. `k` scales it, `lean` turns it. */
function granite(g: Geo, x: number, y: number, z: number, k: number, lean: number, seed: number): void {
  g.push().at(x, y, z).rotY(lean);
  g.box(0, 0, 0, 0.1 * k, 0.28 * k, 0.08 * k, seed % 2 ? GRANITE : GRANITE_DARK).sphere(0, 0.34 * k, 0, 0.06 * k, GRANITE, 6);
  g.push().at(0.07 * k, 0.24 * k, 0).rotZ(-0.6 - rnd(seed) * 0.5).box(0, -0.12 * k, 0, 0.04 * k, 0.14 * k, 0.04 * k, GRANITE).pop();
  g.pop();
}

/**
 * The Monolith: a stone column of figures climbing over one another, on three round steps, with granite groups
 * all round the steps. Seen from here the column is a tall pale granite pillar, rough with bodies.
 */
function monolith(g: Geo, x: number, y: number, z: number): void {
  for (let i = 0; i < 3; i++) g.cyl(x, y + i * 0.08, z, 0.95 - i * 0.2, 0.95 - i * 0.2, 0.08, i % 2 ? GRANITE : GRANITE_DARK, 16, i % 2 ? WHITE : GRANITE);
  const base = y + 0.24;
  g.box(x, base, z, 0.3, 0.12, 0.3, GRANITE_DARK);
  g.cyl(x, base + 0.12, z, 0.14, 0.1, 1.45, GRANITE, 8);
  // The bodies on it: knots and knees all the way up.
  for (let i = 0; i < 16; i++) {
    const a = rnd(i * 3) * Math.PI * 2,
      h = base + 0.2 + (i / 16) * 1.3,
      r = 0.14 - (i / 16) * 0.04;
    g.sphere(x + Math.cos(a) * r, h, z - Math.sin(a) * r, 0.045, i % 3 ? GRANITE : WHITE, 5);
  }
  g.sphere(x, base + 1.58, z, 0.1, GRANITE, 6).dome(x, base + 1.62, z, 0.07, WHITE, 6, 2);
  // The groups round the steps.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    granite(g, x + Math.cos(a) * 0.62, base - 0.08, z - Math.sin(a) * 0.62, 0.85, a + Math.PI / 2, i);
  }
}

/**
 * The Palace on its hill: a long, plain classical block in pale ochre with its front to the east, down Karl Johan; a
 * portico of columns in the middle of the front, two short wings, a flat roof under snow. No flag flies.
 */
function palace(g: Geo, x: number, y: number, z: number): void {
  const pale = mixHex(OCHRE, SNOW, 0.55),
    shade = shiftHex(pale, -0.05);
  g.box(x, y, z, 1.4, 0.06, 2.8, GRANITE);
  g.box(x - 0.1, y + 0.06, z, 1.0, 0.74, 2.6, pale, false, shade);
  for (const s of [-1, 1]) g.box(x + 0.1, y + 0.06, z + s * 1.05, 1.1, 0.74, 0.5, pale, false, shade);
  g.box(x - 0.1, y + 0.8, z, 1.04, 0.05, 2.64, WHITE).box(x + 0.1, y + 0.8, z + 1.05, 1.14, 0.05, 0.54, WHITE).box(x + 0.1, y + 0.8, z - 1.05, 1.14, 0.05, 0.54, WHITE);
  // The portico: six columns and a low pediment, facing east.
  const fx = x + 0.48;
  g.box(fx + 0.1, y + 0.06, z, 0.26, 0.05, 1.0, GRANITE);
  for (let i = 0; i < 6; i++) g.cyl(fx + 0.18, y + 0.11, z - 0.42 + i * 0.168, 0.035, 0.03, 0.56, WHITE, 6);
  g.box(fx + 0.1, y + 0.67, z, 0.3, 0.1, 1.04, pale).box(fx + 0.1, y + 0.77, z, 0.32, 0.03, 1.08, WHITE);
  g.push().at(fx + 0.1, y + 0.8, z).rotY(Math.PI / 2).roof(0, 0, 0, 1.08, 0.16, 0.32, WHITE).pop();
  // Two rows of tall windows down the front and along the side that faces the camera.
  for (let i = 0; i < 9; i++) {
    const u = z - 1.2 + i * 0.3;
    if (Math.abs(u - z) < 0.55) continue;
    for (const fy of [0.2, 0.5]) pane(g, true, x + (Math.abs(u - z) > 0.8 ? 0.65 : 0.4), u, y + fy, 0.09, 0.17, fy < 0.3 ? GLASS : LIGHT);
  }
  for (let i = 0; i < 3; i++) for (const fy of [0.2, 0.5]) pane(g, false, z + 1.3, x - 0.3 + i * 0.3, y + fy, 0.09, 0.17, (i + (fy > 0.3 ? 1 : 0)) % 2 ? LIGHT : GLASS);
}

/**
 * The Parliament: yellow brick, a round chamber standing out in front towards Karl Johan with tall windows all round
 * it, the long block behind, dark roofs with snow on them.
 */
function storting(g: Geo, x: number, y: number, z: number): void {
  const brick = mixHex(OCHRE, BRICK, 0.2),
    trim = mixHex(SNOW, OCHRE, 0.2);
  g.box(x + 0.25, y, z, 0.9, 0.78, 2.6, brick, false, shiftHex(brick, -0.04));
  g.box(x + 0.25, y + 0.78, z, 0.96, 0.05, 2.66, trim);
  g.push().at(x + 0.25, y + 0.83, z).rotY(Math.PI / 2).roof(0, 0, 0, 2.6, 0.22, 0.9, SLATE).pop();
  g.push().at(x + 0.25, y + 0.83, z).rotY(Math.PI / 2).roof(0, 0.17, 0, 2.5, 0.06, 0.3, WHITE).pop();
  // The chamber: a round drum in front, its own roof.
  const cx = x - 0.28;
  g.cyl(cx, y, z, 0.52, 0.52, 0.86, brick, 14, trim);
  g.cyl(cx, y + 0.86, z, 0.55, 0.55, 0.05, trim, 14);
  g.cone(cx, y + 0.91, z, 0.55, 0.22, SLATE, 14).cone(cx, y + 0.98, z, 0.38, 0.13, WHITE, 14);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI - Math.PI / 2;
    g.push().at(cx, y, z).rotY(a).box(0.525, 0.22, 0, 0.012, 0.42, 0.1, i % 2 ? LIGHT : GLASS).pop();
  }
  for (let i = 0; i < 8; i++) pane(g, true, x + 0.7, z - 1.15 + i * 0.33, y + 0.36, 0.1, 0.2, i % 3 ? GLASS : LIGHT);
}

/** One of the two stone lions on the slope before the Parliament, lying down with his paws out, facing the street. */
function lion(g: Geo, x: number, y: number, z: number): void {
  g.push().at(x, y, z).scale(1.45);
  g.box(0.05, 0, 0, 0.66, 0.16, 0.36, GRANITE_DARK, false, GRANITE).box(0.05, 0.16, 0, 0.64, 0.015, 0.34, WHITE);
  g.push().at(0, 0.175, 0);
  g.box(0.08, 0, 0, 0.42, 0.16, 0.2, GRANITE);
  g.box(-0.22, 0, 0.06, 0.2, 0.05, 0.06, GRANITE).box(-0.22, 0, -0.06, 0.2, 0.05, 0.06, GRANITE);
  g.sphere(-0.12, 0.2, 0, 0.13, GRANITE_DARK, 7).box(-0.22, 0.14, 0, 0.1, 0.1, 0.12, GRANITE);
  g.box(0.3, 0.02, 0.11, 0.2, 0.04, 0.04, GRANITE).sphere(0.4, 0.04, 0.12, 0.035, GRANITE_DARK, 5);
  // Snow on his back and his head.
  g.dome(0.1, 0.16, 0, 0.16, WHITE, 7, 2, 0.3).dome(-0.12, 0.3, 0, 0.08, WHITE, 6, 2, 0.4);
  g.pop().pop();
}

/** The skating rink in the narrow park: an oval of ice inside white boards, two skaters, and lights on a string. */
function rink(g: Geo, x: number, y: number, z: number): void {
  g.push().at(x, y, z).scale(1, 1, 0.62);
  g.cyl(0, 0, 0, 0.46, 0.46, 0.05, WHITE, 18, ICE);
  g.disc(0, 0.052, 0, 0.4, shiftHex(ICE, 0.04), 18, 0.36);
  g.pop();
  for (const [dx, dz, c] of [[-0.14, -0.05, RED], [0.16, 0.08, TRAM]] as const) {
    g.box(x + dx, y + 0.05, z + dz, 0.05, 0.12, 0.04, c).sphere(x + dx, y + 0.21, z + dz, 0.03, CREAM, 5).cone(x + dx, y + 0.23, z + dz, 0.032, 0.05, c === RED ? TRAM : RED, 5);
  }
  for (const [dx, dz] of [[-0.42, -0.34], [0.42, 0.34]] as const) g.cyl(x + dx, y, z + dz, 0.015, 0.015, 0.5, IRON, 4);
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    g.sphere(x - 0.42 + u * 0.84, y + 0.5 - Math.sin(u * Math.PI) * 0.1, z - 0.34 + u * 0.68, 0.018, i % 3 ? LIGHT : WHITE, 4);
  }
}

/** The Christmas tree in the park: a tall spruce in tiers with lights all over it and a gilt ball on top. */
function christmasTree(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.2, 0.18, 0.08, WOOD, 8, WHITE);
  g.cyl(x, y + 0.08, z, 0.05, 0.04, 0.15, BARK, 5);
  for (let i = 0; i < 5; i++) {
    const r = 0.42 - i * 0.075,
      ty = y + 0.18 + i * 0.27;
    g.cone(x, ty, z, r, 0.45, i % 2 ? PINE : PINE_DARK, 9);
    g.cone(x, ty + 0.24, z, r * 0.45, 0.2, WHITE, 9);
  }
  g.sphere(x, y + 1.72, z, 0.06, GILT, 6);
}
/** Where the tree's lights hang, for the baked bulbs and the live twinkle. */
const BULBS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const h = 0.25 + (i / 26) * 1.3,
      r = (0.42 - (h - 0.18) * 0.25) * 0.85,
      a = i * 2.4;
    out.push([Math.cos(a) * r, h, -Math.sin(a) * r]);
  }
  return out;
})();

/** A market hut: a little wooden house with a snowy roof, a counter and a lit window. */
function hut(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = v % 2 ? WOOD : mixHex(PINE, BARK, 0.3);
  g.box(x, y, z, 0.5, 0.36, 0.44, wall);
  g.roof(x, y + 0.36, z, 0.58, 0.2, 0.54, SLATE).roof(x, y + 0.4, z, 0.56, 0.17, 0.4, WHITE);
  pane(g, false, z + 0.22, x, y + 0.14, 0.3, 0.14, LIGHT);
  g.box(x, y + 0.12, z + 0.25, 0.34, 0.025, 0.08, CREAM);
  for (let i = 0; i < 3; i++) g.sphere(x - 0.12 + i * 0.12, y + 0.42, z + 0.27, 0.02, [RED, LIGHT, GILT][i]!, 4);
}

/**
 * The National Theatre: a pale building with its front on the street, a raised middle under a tall copper-green
 * roof with a small lantern, and a pavilion at each end with its own green roof.
 */
function theatre(g: Geo, x: number, y: number, z: number): void {
  const wall = mixHex(SNOW, OCHRE, 0.18),
    shade = shiftHex(wall, -0.06);
  g.box(x + 0.15, y, z, 1.9, 0.08, 1.5, GRANITE);
  g.box(x + 0.2, y + 0.08, z, 1.6, 0.56, 1.2, wall, false, shade);
  g.box(x + 0.2, y + 0.64, z, 1.64, 0.04, 1.24, WHITE);
  g.pyramid(x + 0.2, y + 0.68, z, 1.6, 0.16, 1.2, COPPER);
  // The raised middle and its roof.
  g.box(x + 0.3, y + 0.68, z, 0.7, 0.36, 0.8, wall, false, shade);
  g.pyramid(x + 0.3, y + 1.04, z, 0.76, 0.42, 0.86, COPPER).cyl(x + 0.3, y + 1.42, z, 0.06, 0.05, 0.1, WHITE, 6).cone(x + 0.3, y + 1.52, z, 0.06, 0.14, GILT, 6);
  // The end pavilions.
  for (const s of [-1, 1]) {
    g.box(x + 0.2, y + 0.08, z + s * 0.6, 0.5, 0.7, 0.34, wall, false, shade);
    g.pyramid(x + 0.2, y + 0.78, z + s * 0.6, 0.56, 0.26, 0.4, COPPER);
  }
  // The front: tall arched windows and doors, and the lit foyer.
  for (let i = 0; i < 5; i++) {
    const u = z - 0.4 + i * 0.2;
    pane(g, true, x + 1.0, u, y + 0.1, 0.1, 0.24, i === 2 ? LIGHT : mixHex(BARK, IRON, 0.5));
    pane(g, true, x + 1.0, u, y + 0.4, 0.08, 0.14, i % 2 ? LIGHT : GLASS);
  }
  for (let i = 0; i < 6; i++) pane(g, false, z + 0.6, x - 0.4 + i * 0.24, y + 0.3, 0.08, 0.18, i % 2 ? GLASS : LIGHT);
}

/**
 * The City Hall: two square towers of dark red brick, the east one a little taller, and the low block between them.
 * Tall narrow windows in bands; a pale clock face on each tower with nothing written on it.
 */
function cityHall(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 1.5, 0.44, 1.5, BRICK, false, BRICK_DARK);
  g.box(x, y + 0.44, z, 1.54, 0.03, 1.54, WHITE);
  for (const [dx, dz, h] of [[-0.42, -0.42, 1.85], [0.38, 0.38, 2.0]] as const) {
    const tx = x + dx,
      tz = z + dz;
    g.box(tx, y, tz, 0.56, h, 0.56, BRICK, false, BRICK_DARK).box(tx, y + h, tz, 0.6, 0.05, 0.6, WHITE);
    for (let k = 0; k < 6; k++) {
      pane(g, true, tx + 0.28, tz - 0.12 + (k % 2) * 0.24, y + 0.3 + Math.floor(k / 2) * 0.48, 0.06, 0.3, k % 3 ? GLASS : LIGHT);
      pane(g, false, tz + 0.28, tx - 0.12 + (k % 2) * 0.24, y + 0.3 + Math.floor(k / 2) * 0.48, 0.06, 0.3, k % 3 === 1 ? LIGHT : GLASS);
    }
    g.push().at(tx + 0.285, y + h - 0.22, tz).rotZ(Math.PI / 2).cyl(0, 0, 0, 0.1, 0.1, 0.01, CREAM, 10, CREAM).pop();
    g.push().at(tx, y + h - 0.22, tz + 0.285).rotX(Math.PI / 2).cyl(0, 0, 0, 0.1, 0.1, 0.01, CREAM, 10, CREAM).pop();
  }
}

/**
 * The fortress on its point: low grey ramparts round a snowy court, and at the back the castle's pale stone block
 * with two small towers under green pointed roofs. Kept low, because the harbour street runs behind it.
 */
function fortress(g: Geo, x: number, y: number, z: number): void {
  const wall = mixHex(GRANITE, CREAM, 0.3);
  // The rampart round the point, low and thick.
  for (const [wx, wz, w, d] of [[0, -0.85, 3.8, 0.14], [0, 0.85, 3.8, 0.14], [-1.85, 0, 0.14, 1.8], [1.85, 0, 0.14, 1.8]] as const) {
    g.box(x + wx, y, z + wz, w, 0.2, d, GRANITE, false, WHITE);
  }
  for (const s of [-1, 1]) g.box(x + s * 1.85, y, z + 0.85, 0.34, 0.24, 0.34, GRANITE_DARK, false, WHITE);
  // The castle, on the side away from the street.
  const cx = x + 0.6,
    cz = z + 0.3;
  g.box(cx, y, cz, 1.3, 0.42, 0.56, wall, false, shiftHex(wall, -0.04));
  g.roof(cx, y + 0.42, cz, 1.32, 0.18, 0.6, SLATE).roof(cx, y + 0.5, cz, 1.28, 0.1, 0.36, WHITE);
  for (let i = 0; i < 5; i++) pane(g, false, cz + 0.28, cx - 0.48 + i * 0.24, y + 0.16, 0.07, 0.14, i % 2 ? LIGHT : GLASS);
  for (const dx of [-0.6, 0.62]) {
    g.box(cx + dx, y, cz - 0.1, 0.26, 0.6, 0.26, wall).pyramid(cx + dx, y + 0.6, cz - 0.1, 0.32, 0.36, 0.32, COPPER);
  }
  // A few spruce in the court.
  spruce(g, x - 1.2, y, z - 0.2, 0.6);
  spruce(g, x - 0.7, y, z + 0.4, 0.5);
}

/**
 * The Munch Museum: a tall slim block in pale ribbed metal, glass at its foot, and its top storeys bent forward over
 * the water as if to look at it.
 */
function munch(g: Geo, x: number, y: number, z: number): void {
  const h = 1.8,
    w = 0.86,
    d = 1.3;
  g.box(x, y, z, w + 0.1, 0.24, d + 0.1, GLASS);
  g.box(x, y + 0.24, z, w, h - 0.24, d, RIBBED);
  // The ribs of its cladding.
  for (let i = 0; i < 9; i++) {
    pane(g, true, x + w / 2, z - d / 2 + 0.08 + i * ((d - 0.16) / 8), y + 0.28, 0.025, h - 0.3, shiftHex(RIBBED, -0.05));
    if (i < 6) pane(g, false, z + d / 2, x - w / 2 + 0.08 + i * ((w - 0.16) / 5), y + 0.28, 0.025, h - 0.3, shiftHex(RIBBED, 0.04));
  }
  // The top, bent forward.
  g.push().at(x, y + h, z + d / 2 - 0.35).rotX(0.42);
  g.box(0, 0, 0.12, w, 0.62, 0.7, RIBBED, true);
  pane(g, true, w / 2, 0.12, 0.1, 0.5, 0.42, GLASS);
  pane(g, false, 0.47, 0, 0.12, w - 0.2, 0.36, LIGHT);
  g.box(0, 0.62, 0.12, w, 0.04, 0.7, WHITE);
  g.pop();
  g.box(x, y + h, z - 0.3, w, 0.04, d - 0.7, WHITE);
  for (let i = 0; i < 4; i++) pane(g, true, x + w / 2 + 0.05, z - 0.5 + i * 0.32, y + 0.04, 0.22, 0.16, LIGHT);
}

/** A town house: plaster in an Oslo colour, a dark roof under snow, lit windows. `n` picks which. */
function house(g: Geo, x: number, y: number, z: number, v: number): void {
  const h = [0.62, 0.5, 0.74, 0.56][v % 4]!,
    wall = PLASTER[v % 4]!;
  g.box(x, y, z, 0.9, h, 0.86, wall, false, shiftHex(wall, -0.05)).box(x, y, z, 0.92, 0.08, 0.88, GRANITE);
  g.roof(x, y + h, z, 0.94, 0.26, 0.92, SLATE);
  g.roof(x, y + h + 0.06, z, 0.92, 0.2, 0.7, WHITE);
  const floors = h > 0.6 ? 2 : 1;
  for (let f = 0; f < floors; f++)
    for (const u of [-0.25, 0, 0.25]) {
      const lit = rnd(x * 13 + z * 7 + f * 3 + u * 10) > 0.45;
      pane(g, false, z + 0.43, x + u, y + 0.16 + f * 0.24, 0.1, 0.14, lit ? LIGHT : GLASS);
      pane(g, true, x + 0.45, z + u, y + 0.16 + f * 0.24, 0.1, 0.14, !lit ? LIGHT : GLASS);
    }
  g.box(x + 0.25, y + h + 0.05, z - 0.15, 0.1, 0.24, 0.1, BRICK_DARK).box(x + 0.25, y + h + 0.29, z - 0.15, 0.11, 0.025, 0.11, WHITE);
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /** Snow banked along the road wherever there is scenery ground beside it, and a few drifts inside the island. */
  snowfield(g) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY') continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!isRoad(MAP.tile(t.x + dx, t.z + dz))) continue;
        for (let k = 0; k < 2; k++) {
          const u = (rnd(t.x * 31 + t.z * 17 + k + dx * 3) - 0.5) * 0.6;
          drift(g, t.x + dx * 0.28 + (dz ? u : 0), t.y, t.z + dz * 0.28 + (dx ? u : 0), 0.13 + rnd(t.x + t.z * 9 + k) * 0.06);
        }
      }
    }
  },

  /** The quays: a granite kerb along every edge of land at the water, and a dark line of wet stone at the water. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        pane(g, px, at, u, t.y - 0.06, 1, 0.06, GRANITE, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** The tram's rails along Stortingsgata's south side, set in the cobbles, and the wire's poles. */
  rails(g) {
    const { z, from, to } = TRAM_LINE;
    const y = groundAt(from, z) + 0.006;
    laid(g, y - 0.002, mixHex(def.palette.path, SNOW, 0.3), [from - 0.5, z - 0.3], [to + 0.5, z - 0.3], [to + 0.5, z + 0.3], [from - 0.5, z + 0.3]);
    for (const s of [-0.13, 0.13]) laid(g, y, IRON, [from - 0.5, z + s - 0.02], [to + 0.5, z + s - 0.02], [to + 0.5, z + s + 0.02], [from - 0.5, z + s + 0.02]);
    for (let x = from; x <= to; x += 2) g.cyl(x, y, z + 0.36, 0.02, 0.016, 0.72, IRON, 5).box(x, y + 0.7, z + 0.2, 0.02, 0.02, 0.34, IRON);
  },

  /** The pond in the park, frozen: pale ice laid over it with the marks of skates on it. */
  ice(g) {
    for (const t of MAP.tiles) {
      if (!POND(t)) continue;
      const y = t.y + WATER_Y + 0.03;
      laid(g, y, ICE, [t.x - 0.5, t.z - 0.5], [t.x + 0.5, t.z - 0.5], [t.x + 0.5, t.z + 0.5], [t.x - 0.5, t.z + 0.5]);
      const a = rnd(t.x * 5 + t.z);
      laid(g, y + 0.002, WHITE, [t.x - 0.3, t.z - 0.1 + a * 0.2], [t.x + 0.25, t.z + 0.05], [t.x + 0.25, t.z + 0.08], [t.x - 0.3, t.z - 0.07 + a * 0.2]);
    }
  },

  monolith(g, it, y) {
    monolith(g, it.x, y, it.z);
  },

  pine(g, it, y) {
    spruce(g, it.x, y, it.z, it.scale);
  },

  birch(g, it, y) {
    birch(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z * 7));
  },

  /** Two granite figures by the pond, a grown-up swinging a child round, on one low plinth. */
  figures(g, it, y) {
    g.box(it.x, y, it.z, 0.5, 0.1, 0.4, GRANITE_DARK, false, WHITE);
    granite(g, it.x - 0.08, y + 0.1, it.z, 1.1, 0.4, 1);
    g.push().at(it.x + 0.1, y + 0.36, it.z + 0.05).rotZ(-1.1).box(0, 0, 0, 0.06, 0.18, 0.05, GRANITE).sphere(0, 0.22, 0, 0.04, GRANITE, 5).pop();
  },

  palace(g, it, y) {
    palace(g, it.x, y, it.z);
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  storting(g, it, y) {
    storting(g, it.x, y, it.z);
  },

  lion(g, it, y) {
    lion(g, it.x, y, it.z);
  },

  rink(g, it, y) {
    rink(g, it.x, y, it.z);
  },

  tree(g, it, y) {
    christmasTree(g, it.x, y, it.z);
    for (const [bx, by, bz] of BULBS) g.sphere(it.x + bx, y + by, it.z + bz, 0.022, LIGHT, 4);
  },

  hut(g, it, y) {
    hut(g, it.x, y, it.z, it.n ?? 0);
  },

  theatre(g, it, y) {
    theatre(g, it.x, y, it.z);
  },

  /** The tram stop: a glass shelter, a bench, and a pole with a blank blue sign. */
  stop(g, it, y) {
    const { x, z } = it;
    for (const dx of [-0.3, 0.3]) g.box(x + dx, y, z - 0.26, 0.03, 0.4, 0.03, IRON);
    g.box(x, y + 0.4, z - 0.22, 0.74, 0.025, 0.28, IRON).box(x, y + 0.425, z - 0.22, 0.7, 0.02, 0.24, WHITE);
    g.box(x, y + 0.08, z - 0.34, 0.6, 0.3, 0.012, mixHex(GLASS, SNOW, 0.5));
    g.box(x, y + 0.1, z - 0.26, 0.44, 0.02, 0.1, WOOD);
  },

  cityHall(g, it, y) {
    cityHall(g, it.x, y, it.z);
  },

  /** The little harbour ferry, white with a blue band, moored at the City Hall quay. */
  ferry(g) {
    (def.map.reefs ?? []).forEach(([x, z]) => {
      g.push().at(x, WATER_Y, z);
      g.box(0, -0.06, 0, 0.94, 0.18, 0.42, WHITE, true).box(0, 0.06, 0, 0.95, 0.04, 0.43, TRAM);
      g.box(-0.05, 0.12, 0, 0.56, 0.2, 0.3, WHITE).box(-0.05, 0.32, 0, 0.6, 0.02, 0.34, SLATE);
      for (let i = 0; i < 4; i++) pane(g, false, 0.15, -0.26 + i * 0.14, 0.18, 0.09, 0.08, LIGHT);
      g.cyl(0.12, 0.34, 0, 0.04, 0.04, 0.12, RED, 6, IRON);
      g.pop();
    });
  },

  fortress(g, it, y) {
    fortress(g, it.x, y, it.z);
  },

  munch(g, it, y) {
    munch(g, it.x, y, it.z);
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The bridge across the pond in the park: a granite deck a full tile wide, on a low granite arch, with a kerb no
 * higher than a step. Open underneath, where the ice is.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length,
    first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    dir = u1 >= u0 ? 1 : -1,
    c = ax ? first.z : first.x;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.08, 0, 1, 0.08, 1, GRANITE, pal.path);
  const under = first.y - 0.08,
    start = u0 - dir * 0.5,
    segs = 8 * n;
  for (const sd of [-0.42, 0.42]) {
    for (let k = 0; k < segs; k++) {
      const v = (k + 0.5) / segs,
        drop = 0.28 * (2 * v - 1) ** 2;
      put(start + dir * v * n, under - 0.08 - drop, sd, n / segs + 0.01, 0.08 + drop, 0.14, GRANITE_DARK);
    }
    put((u0 + u1) / 2, first.y, sd + Math.sign(sd) * 0.05, n, 0.07, 0.05, GRANITE, WHITE);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the Opera. A white marble roof that comes up out of the fjord in one broad slope to a flat top, the glass of
 * the foyer standing under its west edge, and at the back the plain tall fly tower in pale ribbed metal. The road
 * comes up the roof to her door. Architecture only: there is no figure on any of it.
 */
function monument(g: Geo): void {
  g.push().scale(HER);
  // Her ground is a unit above the fjord; `low` is the city's ground in her local units.
  const low = -groundAt(21, 11) / HER;
  const x0 = -0.35,
    xs = 0.8,
    x1 = 1.5,
    zb = -1.0,
    zr = -0.15,
    zf = 0.45,
    zs = 1.25,
    base = 0.1,
    roof = 1.2;
  const marble = WHITE,
    shade = mixHex(SNOW, FJORD, 0.12);
  // The quay she stands on, down to the city's ground.
  g.box((x0 + x1) / 2, low, (zb + zf) / 2, x1 - x0, base - low, zf - zb, shade, false, marble);
  // The halls: one white block under the high roof.
  g.box((x0 + x1) / 2, base, (zb + zr) / 2, x1 - x0, roof - base, zr - zb, shade, false, marble);
  // The great slope, the roof anyone may walk up: not one ramp but marble planes at different tilts, folded along
  // creases that run aslant and turn back on each other, so that it zig-zags from the fjord's edge to the top.
  // Each crease is [height, z at the west edge, z at the east edge].
  const folds: [number, number, number][] = [
    [low + 0.01, zs + 0.12, zs - 0.18],
    [low + 0.62, 0.78, 1.08],
    [low + 0.82, 0.74, 0.42],
    [base + 0.62, 0.06, 0.34],
    [base + 0.86, 0.06, -0.1],
    [roof, zr, zr],
  ];
  for (let i = 1; i < folds.length; i++) {
    const [ya, la, ra] = folds[i - 1]!,
      [yb, lb, rb] = folds[i]!;
    g.quad([x0, ya, la], [xs, ya, ra], [xs, yb, rb], [x0, yb, lb], i % 2 ? marble : mixHex(marble, FJORD, 0.16));
    // Its east face, down to the city's ground.
    g.quad([xs, low, ra], [xs, low, rb], [xs, yb, rb], [xs, ya, ra], shade);
  }
  // The creases, darker, so the folds read at phone size.
  for (const [y, l, r] of folds.slice(1, -1)) g.quad([x0, y + 0.006, l + 0.014], [xs, y + 0.006, r + 0.014], [xs, y + 0.006, r - 0.014], [x0, y + 0.006, l - 0.014], mixHex(SNOW_SHADE, FJORD, 0.5), true);
  // The foyer beside it: a tall wall of glass leaning out under the roof's edge, mullions, the warm hall behind.
  const lean = 0.12,
    zg = zf - 0.08;
  g.quad([xs, base, zg - lean], [x1 - 0.05, base, zg - lean], [x1 - 0.05, roof, zg], [xs, roof, zg], GLASS);
  g.tri(x1 - 0.05, base, zg - lean, x1 - 0.05, base, zr, x1 - 0.05, roof, zr, shade);
  g.tri(x1 - 0.05, base, zg - lean, x1 - 0.05, roof, zr, x1 - 0.05, roof, zg, GLASS);
  for (let i = 0; i <= 7; i++) {
    const u = xs + 0.03 + (i * (x1 - 0.11 - xs)) / 7;
    g.quad([u - 0.008, base, zg - lean + 0.008], [u + 0.008, base, zg - lean + 0.008], [u + 0.008, roof, zg + 0.008], [u - 0.008, roof, zg + 0.008], mixHex(GLASS, SNOW, 0.5), true);
  }
  for (let i = 0; i < 2; i++) {
    const u = xs + 0.18 + i * 0.3,
      y0 = base + 0.12,
      y1 = base + 0.42,
      z0 = zg - lean + 0.012 + (lean * (y0 - base)) / (roof - base),
      z1 = zg - lean + 0.012 + (lean * (y1 - base)) / (roof - base);
    g.quad([u - 0.07, y0, z0], [u + 0.07, y0, z0], [u + 0.07, y1, z1], [u - 0.07, y1, z1], LIGHT, true);
  }
  // The roof over the foyer: a thin white edge overhanging the glass.
  g.box((xs + x1) / 2, roof, (zr + zf) / 2 + 0.03, x1 - xs, 0.05, zf - zr + 0.06, marble);
  g.box((x0 + x1) / 2, roof, (zb + zr) / 2, x1 - x0, 0.05, zr - zb, marble);
  // The fly tower over the stage: a short, broad block in ribbed white metal, standing a little over the roof.
  const ft = { x: 0.8, z: -0.55, w: 1.1, d: 0.86, h: 0.72 },
    top = roof + 0.05;
  g.box(ft.x, top, ft.z, ft.w, ft.h, ft.d, ALU, false, WHITE);
  for (let i = 0; i < 9; i++) {
    pane(g, true, ft.x + ft.w / 2, ft.z - ft.d / 2 + 0.05 + i * ((ft.d - 0.1) / 8), top + 0.05, 0.018, ft.h - 0.1, shiftHex(ALU, -0.05));
    pane(g, false, ft.z + ft.d / 2, ft.x - ft.w / 2 + 0.05 + i * ((ft.w - 0.1) / 8), top + 0.05, 0.018, ft.h - 0.1, shiftHex(ALU, 0.05));
  }
  // The lower stage house beside it, stepping down to the roof.
  g.box(ft.x + 0.55, top, ft.z + 0.08, 0.3, 0.32, 0.62, ALU, false, WHITE);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const HILL = mixHex(SKY1, '#2A3550', 0.45);
const HILL_FAR = mixHex(SKY1, '#2A3550', 0.25);
/** The hills round the city, wooded and snowy, and on the north-west one of them the great ski jump's long white slide. */
const HILLS = svgUrl(
  `<path d='M0,60 V40 C20,34 40,30 64,32 C84,34 96,24 120,22 C144,20 160,30 184,30 C210,30 226,20 252,22 C280,24 300,34 340,36 V60 Z' fill='${HILL_FAR}'/>` +
    // the ski jump: a slim tower and the long white run down off it
    `<path d='M118,22 L121,4 L124,4 L127,22 Z' fill='${HILL}'/><path d='M123,6 C128,14 134,22 146,27 L144,29 C132,24 126,16 121,7 Z' fill='${WHITE}'/>`,
  340,
  60,
);
/** The city's own low skyline: roofs, a few slim towers, a crane at the harbour. */
const SKYLINE = svgUrl(
  `<g fill='${HILL}'><path d='M0,60 V48 H18 V44 H34 V49 H50 V42 H62 V47 H74 V60 Z'/>` +
    `<path d='M74,60 V40 H80 V30 H86 V40 H92 V60 Z'/><path d='M92,60 V46 H110 V43 H130 V48 H146 V60 Z'/>` +
    `<path d='M146,60 V26 H152 V60 Z M156,60 V30 H162 V60 Z M166,60 V24 H172 V60 Z M176,60 V32 H182 V60 Z'/>` +
    `<path d='M182,60 V46 H204 V42 H224 V47 H246 V60 Z'/>` +
    `<path d='M246,60 V44 H252 V20 H250 V18 H272 V20 H256 V44 H262 V60 Z'/><path d='M262,60 V47 H290 V43 H316 V48 H340 V60 Z'/></g>`,
  340,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY1, SKY2, 0.5)},rgba(142,143,178,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the tram to go from one end of its line to the other, stops included. */
const TRAM_TRIP = 22;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();

  // The blue tram, to and fro along Stortingsgata's south side.
  const tg = new Geo();
  tramCar(tg);
  const tram = new THREE.Mesh(tg.build(), mat);
  tram.name = 'tram';
  const tramY = ctx.groundY(TRAM_LINE.from, TRAM_LINE.z);
  group.add(tram);

  // The tree's lights: each bulb glows and fades on its own slow breath.
  const tree = def.map.scenery.find((s) => s.type === 'tree')!;
  const treeY = ctx.groundY(tree.x, tree.z);
  const bg = new Geo();
  bg.sphere(0, 0, 0, 0.034, LIGHT, 5);
  const bulbMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
  const bulbs = new THREE.InstancedMesh(bg.build(), bulbMat, BULBS.length);
  bulbs.name = 'treeLights';
  bulbs.frustumCulled = false;
  group.add(bulbs);

  // Snow while it snows: a box of slow flakes over the whole island, drawn thicker as the shower comes on.
  const FLAKES = 260;
  const fg = new Geo();
  fg.box(0, 0, 0, 0.045, 0.045, 0.045, WHITE);
  const flakeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const flakes = new THREE.InstancedMesh(fg.build(), flakeMat, FLAKES);
  flakes.name = 'snow';
  flakes.frustumCulled = false;
  flakes.visible = false;
  group.add(flakes);
  const seeds = Array.from({ length: FLAKES }, (_, i) => [rnd(i * 3 + 1) * 26 - 1, rnd(i * 7 + 2) * 17 - 1, rnd(i * 11 + 3), 0.35 + rnd(i * 13) * 0.3] as const);

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the tram ──
    const u = calm ? 0.4 : (time / TRAM_TRIP) % 2,
      leg = u > 1 ? 2 - u : u,
      t = ease(Math.min(1, Math.max(0, (leg - 0.1) / 0.8)));
    tram.position.set(TRAM_LINE.from - 0.1 + t * (TRAM_LINE.to - TRAM_LINE.from + 0.2), tramY + 0.005, TRAM_LINE.z);
    tram.rotation.y = u > 1 ? Math.PI : 0;

    // ── the tree's lights ──
    BULBS.forEach(([bx, by, bz], i) => {
      const k = calm ? 1 : 0.75 + 0.25 * Math.sin(time * 0.9 + i * 1.7);
      dummy.position.set(tree.x + bx, treeY + by, tree.z + bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(k);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    });
    bulbs.instanceMatrix.needsUpdate = true;

    // ── the snow ──
    const want = snowLevel(sim);
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 2));
    if (Math.abs(want - level) < 0.004) level = want;
    flakes.visible = level > 0.01;
    flakeMat.opacity = Math.min(0.85, level * 0.85);
    if (flakes.visible) {
      seeds.forEach(([sx, sz, phase, speed], i) => {
        const fall = calm ? phase : (phase + time * speed * 0.25) % 1;
        const h = 3.2 * (1 - fall);
        dummy.position.set(sx + Math.sin(time * 0.6 + i) * (calm ? 0 : 0.15), h, sz);
        dummy.rotation.set(0, time * 0.5 + i, 0);
        dummy.scale.setScalar(i < FLAKES * Math.max(0.2, level) ? 1 : 0);
        dummy.updateMatrix();
        flakes.setMatrixAt(i, dummy.matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
    }
  };
}

// The Striker breaks away: a spray of snow off his boots.
registerFx('breakaway', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.15, e.z, 12, WHITE, 1.6, 0.6, 0.7, K.chunk, 0.8);
  fx.ring(e.x, y, e.z, 0.3, 1.1, 0.6, RED, 0.5);
});
// The ball: a white ball on a high arc from where it was kicked to the tower it knocks over.
registerFx('ball', (fx, ctx, e) => {
  const y0 = ctx.groundY(e.x, e.z),
    y1 = ctx.groundY(e.x2, e.z2);
  fx.during(0.45, -1, e.x, e.z, (f, _c, _px, _gy, _pz, u) => {
    const x = e.x + (e.x2 - e.x) * u,
      z = e.z + (e.z2 - e.z) * u,
      y = y0 + (y1 - y0) * u + 0.4 + Math.sin(u * Math.PI) * 0.9;
    f.card(FX.orb, x, y, z, 0.14, WHITE);
  });
  fx.ring(e.x2, y1 + 0.02, e.z2, 0.2, 0.9, 0.6, WHITE, 0.6, 0.4);
  fx.burst(e.x2, y1 + 0.5, e.z2, 8, WHITE, 1.5, 0.5, 0.7, K.chunk, 0.7);
});
registerFx('volley', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2, 0.7, RED, 0.35);
});
// He sits down: a calm ring on the snow, and slow pale motes for as long as he sits.
registerFx('zen', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.2, 1.4, i % 2 ? WHITE : PALE_BLUE, 0.5, i * (e.v / 3));
  fx.rise(e.x, y + 0.3, e.z, 14, WHITE, 0.5, 1.2, e.v);
});
// The Scream: rings out from it in the colours of its sky, slow and wide.
registerFx('scream', (fx, ctx, e, y) => {
  const sky = [RED, OCHRE, mixHex(RED, OCHRE, 0.5)];
  for (let i = 0; i < 4; i++) fx.ring(e.x, y + 0.6, e.z, 0.4, e.x2, 1.1, sky[i % 3]!, 0.55, i * 0.18);
  ctx.kick(0.02);
});
// One of the two in hats steps onto the road behind it.
registerFx('onlooker', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 0.8, 0.6, IRON, 0.5);
  fx.rise(e.x, y + 0.2, e.z, 6, SNOW_SHADE, 0.3, 0.8, 0.8);
});
// Snowfall: the flakes thicken over Her, then fall everywhere.
registerFx('stageEventWarn:snowfall', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.8, 1.3, i % 2 ? WHITE : PALE_BLUE, 0.5, i * 0.6);
});
registerFx('stageEvent:snowfall', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = 3; i < road.length; i += 7) fx.ring(road[i]!.x, road[i]!.y, road[i]!.z, 0.2, 0.9, 0.9, WHITE, 0.5, (i % 5) * 0.1);
});
registerFx('snowStops', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.4, 0.3, 0.7, PALE_BLUE, 0.4);
});

export const oslo: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Kick-Sledger: small, in a red knitted jumper and a scarf, leaning on the handles.
    runner: { body: RED, trim: WHITE, prop: BARK, head: 0, features: ['eyes', 'scarf'], pale: IRON },
    // Nisse: grey wool, a long red pointed cap, a white beard.
    soldier: { body: '#8A8E99', trim: RED, prop: WOOD, head: 1, features: ['eyes'], pale: WHITE },
    // Snow Shoveller: in a dark parka behind the broad blade of a snow shovel.
    shieldbearer: { body: '#3B4660', trim: OCHRE, prop: mixHex(RED, IRON, 0.2), head: 2, features: ['eyes'], slab: true },
    // Harbour Gull: white and grey with a yellow beak.
    flyer: { body: '#E8ECF0', trim: '#9AA3AE', prop: OCHRE, head: 0, features: ['beak', 'tail'], pale: IRON },
    // Troll: mossy grey-green, a long nose, big ears and a tail.
    brute: { body: '#6D7A6A', trim: '#4E5A4C', prop: BARK, head: -1, features: ['longSnout', 'ears', 'tail'], pale: CREAM },
  },
  eggs: {
    // A bowl of rice porridge with a knob of butter in it.
    'oslo.porridge': (g) => {
      g.cyl(0, 0, 0, 0.08, 0.15, 0.1, TRAM, 10, WHITE).cyl(0, 0.1, 0, 0.15, 0.15, 0.012, PALE_BLUE, 10);
      g.dome(0, 0.095, 0, 0.13, CREAM, 10, 2, 0.35).box(0, 0.13, 0, 0.05, 0.025, 0.05, GILT);
      g.push().at(0.1, 0.13, 0.04).rotZ(-0.6).box(0, 0, 0, 0.02, 0.18, 0.02, WOOD).pop();
    },
    // A mitten, black and white, with the eight-petalled star on the back.
    'oslo.mitten': (g) => {
      g.box(0, 0, 0, 0.2, 0.05, 0.26, IRON).box(0.08, 0, 0.1, 0.08, 0.05, 0.1, IRON);
      g.box(0, 0, -0.15, 0.2, 0.05, 0.06, WHITE).box(0, 0.002, -0.15, 0.2, 0.05, 0.02, IRON);
      for (let i = 0; i < 4; i++) g.push().at(0, 0.052, 0.02).rotY((i * Math.PI) / 4).box(0, 0, 0, 0.13, 0.004, 0.025, WHITE).pop();
    },
    // A gingerbread heart iced in white loops, on a red ribbon.
    'oslo.gingerbread': (g) => {
      const brown = mixHex(BARK, OCHRE, 0.5);
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.16, 0.03, 0.16, brown).cyl(-0.08, 0, 0, 0.08, 0.08, 0.03, brown, 10).cyl(0, 0, -0.08, 0.08, 0.08, 0.03, brown, 10);
      g.pop();
      g.disc(-0.02, 0.032, -0.02, 0.12, WHITE, 14, 0.105);
      g.box(-0.02, 0.032, -0.11, 0.025, 0.02, 0.14, RED);
    },
  },
  skyShapes: [
    // Far: the low sun going down at three in the afternoon, and the hills round the city with the ski jump on one.
    { depth: 0, name: 'sun', css: `left:62%;bottom:calc(${HORIZON} + 3vmin);width:30vmin;height:30vmin;border-radius:50%;background:radial-gradient(#FFE7C2 18%,rgba(237,184,156,.6) 38%,rgba(237,184,156,0) 70%);opacity:.85` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SKY1, 0.4)},${mixHex(SNOW, SKY1, 0.4)} 10vmin,${mixHex(SNOW, SKY1, 0.25)});opacity:.7`,
    },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:14vmin;background:${HILLS} 0 100%/80vmin 14vmin repeat-x;opacity:.75` },
    // Mid: the city's skyline, and long flat clouds lit from below.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:9vmin;background:${SKYLINE} 0 100%/60vmin 9vmin repeat-x;opacity:.45` },
    { depth: 1, css: `left:40%;top:12%;width:52vmin;height:7vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 560 } },
    { depth: 1, css: `left:4%;top:26%;width:40vmin;height:6vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 660 } },
    // Near: the cold haze along the fjord.
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 3vmin);width:60vmin;height:5vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 400 } },
    { depth: 2, css: `left:30%;bottom:calc(${HORIZON} + 9vmin);width:38vmin;height:4vmin;${CLOUD};opacity:.35`, motion: { kind: 'cross', period: 470 } },
    {
      depth: 2,
      name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:12vmin;background:linear-gradient(rgba(237,184,156,0),rgba(243,245,249,.55),rgba(243,245,249,0))`,
      motion: { kind: 'breathe', period: 20, amount: 0.3 },
    },
    // Front: a few flakes always in the air.
    {
      depth: 3,
      css:
        `left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:-6deg;opacity:.5;background-image:radial-gradient(${SNOW} 1px,transparent 1.6px),radial-gradient(${PALE_BLUE} .9px,transparent 1.4px),radial-gradient(${SNOW} .7px,transparent 1.2px);` +
        'background-size:37vmin 48vmin,29vmin 24vmin,23vmin 16vmin;background-position:3vmin 5vmin,11vmin 17vmin,5vmin 9vmin',
      motion: { kind: 'slide', period: 40, y: 48 },
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:30%;background:linear-gradient(${SKY0},rgba(52,69,106,0));opacity:.5` },
  ],
  /** The Champion dressed for the cold: a knitted jumper with a star yoke, a red bobble hat, and a pair of skis over one shoulder. */
  champion(g) {
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.13, 0.44, 0.15, '#3B4660').box(s, 0, 0.02, 0.15, 0.1, 0.2, IRON);
    g.box(0, 0.44, 0, 0.46, 0.5, 0.28, RED);
    g.box(0, 0.8, 0, 0.47, 0.14, 0.29, WHITE);
    for (let i = 0; i < 5; i++) g.box(-0.18 + i * 0.09, 0.84, 0.146, 0.04, 0.06, 0.004, RED);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, RED).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, RED);
    g.box(-0.3, 0.5, 0, 0.13, 0.08, 0.15, WHITE).box(0.3, 0.5, 0, 0.13, 0.08, 0.15, WHITE);
    g.sphere(0, 1.08, 0, 0.15, CREAM, 6);
    g.dome(0, 1.12, 0, 0.17, RED, 8, 3, 1).cyl(0, 1.08, 0, 0.175, 0.175, 0.06, WHITE, 9).sphere(0, 1.32, 0, 0.06, WHITE, 6);
    g.push().at(0.2, 0.2, -0.15).rotZ(-0.25);
    for (const dz of [-0.03, 0.03]) g.box(0, 0, dz, 0.04, 1.5, 0.025, TRAM).box(0, 1.5, dz + 0.02, 0.04, 0.06, 0.04, TRAM);
    g.pop();
  },
  animate,
};
