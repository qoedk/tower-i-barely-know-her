import * as THREE from 'three';
import { BOAT_LINE, STORKS, strasbourg as def } from '../../data/worlds/strasbourg';
import type { Palette } from '../../data/types';
import { storkLevel } from '../../sim/events/strasbourg';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { hansTrapp } from '../bosses/hansTrapp';
import { wels } from '../bosses/wels';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('wels', wels);
registerBoss('hansTrapp', hansTrapp);

/**
 * Strasbourg in early autumn: a soft blue sky, plane trees on the turn, red sandstone, half-timbering in dark brown
 * over plaster in sugared-almond colours, steep roofs of brown tile and slate, and the slow green Ill round it all.
 * What stands up is kept to the back of the board and to the west bank (the Neustadt, the tanners' houses, the four
 * towers), and the houses inside the island are kept low, so that the road is always in sight and only Her, at the
 * back of the island with her single spire, stands over the city. Everything is a tint of the world's six hues.
 */
const C = def.palette.colors;
const SAND = C.sandstone!,
  TIMBER = C.timber!,
  CREAM = C.cream!,
  SWEET = C.sweet!,
  RIVER = C.river!,
  SLATE = C.slate!;
const SAND_LIGHT = mixHex(SAND, CREAM, 0.25);
const SAND_PALE = mixHex(SAND, CREAM, 0.5);
const SAND_DARK = shiftHex(SAND, -0.1);
/** The grey-yellow Vosges sandstone of the Neustadt and the dam, against the old town's red. */
const STONE = mixHex(CREAM, SLATE, 0.22);
const STONE_DARK = shiftHex(STONE, -0.08);
/** Brown beaver-tail tiles. */
const TILE = mixHex(SAND, TIMBER, 0.45);
const TILE_DARK = shiftHex(TILE, -0.06);
const SLATE_DARK = shiftHex(SLATE, -0.06);
const GLASS = mixHex(SLATE, '#1E2A3A', 0.45);
/** The rose's glass: deep blue with a little of the stone's red in it. */
const ROSE = mixHex('#33407A', SAND, 0.18);
const DOOR = mixHex(TIMBER, '#1E1A1A', 0.5);
const IRON = '#2E3138';
const BUTTER = mixHex(CREAM, '#E8C36A', 0.5);
const MINT = mixHex(RIVER, CREAM, 0.6);
const BLUE = mixHex('#7FA6C4', CREAM, 0.45);
/** The plaster of the old town's houses, by `n`. */
const PLASTER = [CREAM, SWEET, BUTTER, MINT, BLUE, SAND_LIGHT];
const LEAF = mixHex(RIVER, '#6E9A4A', 0.6);
const LEAF_DARK = shiftHex(LEAF, -0.08);
/** A plane tree on the turn. */
const AUTUMN = mixHex(LEAF, '#D9A441', 0.5);
const BARK = mixHex(TIMBER, STONE, 0.3);
const GERANIUM = mixHex(SAND, '#E0443A', 0.6);
const TWIG = mixHex(TIMBER, CREAM, 0.25);
const WHITE = shiftHex(CREAM, 0.04, 0.6);
const STRAW = '#D9B85C';
const MUD = mixHex(TIMBER, RIVER, 0.35);

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;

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

/** A beam painted on a wall from (ua, ya) to (ub, yb), `t` thick, on the same walls as `pane`: for the braces of half-timbering. */
function brace(g: Geo, px: boolean, at: number, ua: number, ya: number, ub: number, yb: number, t: number, hex: string): void {
  const e = at + 0.008;
  const [p, q] = ua <= ub ? [[ua, ya], [ub, yb]] : [[ub, yb], [ua, ya]];
  if (px) g.quad([e, q[1]!, q[0]!], [e, p[1]!, p[0]!], [e, p[1]! + t, p[0]!], [e, q[1]! + t, q[0]!], hex, true);
  else g.quad([p[0]!, p[1]!, e], [q[0]!, q[1]!, e], [q[0]!, q[1]! + t, e], [p[0]!, p[1]! + t, e], hex, true);
}

/** A pointed arch painted on a wall facing +z: a rectangle and a triangle on top. */
function lancet(g: Geo, zf: number, x: number, y: number, w: number, h: number, hex: string, lift = 0.008): void {
  pane(g, false, zf, x, y, w, h, hex, lift);
  const e = zf + lift;
  g.tri(x - w / 2, y + h, e, x + w / 2, y + h, e, x, y + h + w * 0.7, e, hex, true);
}

/** The same on a wall facing +x. */
function lancetX(g: Geo, xf: number, z: number, y: number, w: number, h: number, hex: string, lift = 0.008): void {
  pane(g, true, xf, z, y, w, h, hex, lift);
  const e = xf + lift;
  g.tri(e, y + h, z + w / 2, e, y + h, z - w / 2, e, y + h + w * 0.7, z, hex, true);
}

/** A flat convex shape painted on the ground at height `y`, from its corners as [x, z] in either order: it always faces up. */
function laid(g: Geo, y: number, hex: string, ...pts: [number, number][]): void {
  const [a, b, c] = pts as [[number, number], [number, number], [number, number]];
  const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
  const p = up ? pts : [...pts].reverse();
  for (let i = 1; i + 1 < p.length; i++) g.tri(p[0]![0], y, p[0]![1], p[i]![0], y, p[i]![1], p[i + 1]![0], y, p[i + 1]![1], hex, true);
}

/** A plane tree on the turn: a mottled trunk and three rounded heads of leaves, some going gold. */
function planeTree(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.42 * k, BARK, 6).box(x + 0.02 * k, y + 0.15 * k, z + 0.03 * k, 0.03 * k, 0.05 * k, 0.012, CREAM);
  const heads: [number, number, number, number][] = [[0, 0.62, 0, 0.3], [0.14, 0.5, 0.08, 0.22], [-0.12, 0.54, -0.06, 0.22]];
  heads.forEach(([dx, dy, dz, r], i) => g.sphere(x + dx * k, y + dy * k, z + dz * k, r * k, rnd(seed + i) > 0.6 ? AUTUMN : i % 2 ? LEAF : LEAF_DARK, 7));
}

/** A weeping willow on the bank: a short trunk, a rounded crown and a long skirt of leaves hanging to the water. */
function willow(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.06 * k, 0.05 * k, 0.4 * k, BARK, 6);
  g.cyl(x, y + 0.14 * k, z, 0.42 * k, 0.3 * k, 0.4 * k, LEAF, 10, LEAF);
  g.dome(x, y + 0.52 * k, z, 0.34 * k, mixHex(LEAF, CREAM, 0.15), 9, 3, 0.7);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.box(x + Math.cos(a) * 0.38 * k, y + 0.06 * k, z - Math.sin(a) * 0.38 * k, 0.05 * k, 0.32 * k, 0.05 * k, LEAF_DARK);
  }
}

/** A window with its shutters, on a wall facing +x or +z. */
function window2(g: Geo, px: boolean, at: number, u: number, y: number, flowers: boolean, shutter: string): void {
  pane(g, px, at, u, y, 0.09, 0.12, GLASS);
  pane(g, px, at, u - 0.07, y, 0.04, 0.12, shutter, 0.004);
  pane(g, px, at, u + 0.07, y, 0.04, 0.12, shutter, 0.004);
  if (flowers) {
    if (px) g.box(at + 0.025, y - 0.03, u, 0.05, 0.03, 0.12, TIMBER).box(at + 0.025, y, u, 0.05, 0.03, 0.12, GERANIUM);
    else g.box(u, y - 0.03, at + 0.025, 0.12, 0.03, 0.05, TIMBER).box(u, y, at + 0.025, 0.12, 0.03, 0.05, GERANIUM);
  }
}

/** Half-timbering on one face of a storey: posts, a sill and a head beam, and a pair of braces between the windows. */
function timbers(g: Geo, px: boolean, at: number, u0: number, u1: number, y0: number, h: number): void {
  const t = 0.022;
  pane(g, px, at, (u0 + u1) / 2, y0, u1 - u0, t, TIMBER, 0.008);
  pane(g, px, at, (u0 + u1) / 2, y0 + h - t, u1 - u0, t, TIMBER, 0.008);
  const n = 4;
  for (let i = 0; i <= n; i++) pane(g, px, at, u0 + 0.012 + ((u1 - u0 - 0.024) * i) / n, y0, t, h, TIMBER, 0.008);
  const m = (u0 + u1) / 2,
    q = (u1 - u0) / n;
  brace(g, px, at, m - q, y0, m, y0 + h - t, t, TIMBER);
  brace(g, px, at, m + q, y0, m, y0 + h - t, t, TIMBER);
}

// ───────────────────────────── houses ─────────────────────────────

/** Wall heights of the old town's houses, by `n`; and the steep roof over them. */
const HOUSE_H = [0.56, 0.66, 0.5, 0.72, 0.6, 0.54];
const HOUSE_ROOF = 0.4;
/** The tanners' houses: three storeys, the open drying loft, and a tall roof. */
const TANNERY_H = 0.82,
  LOFT_H = 0.18,
  TANNERY_ROOF = 0.5;
const KAMMER_H = 0.74,
  KAMMER_ROOF = 0.3;

/**
 * A house in the old town: a ground floor of sandstone or plaster, the floors above half-timbered over plaster in
 * one of the sweet-shop colours and jutting out a little, and a steep roof of brown tile with its gable to the east.
 */
function house(g: Geo, x: number, y: number, z: number, v: number, k: number): void {
  const h = HOUSE_H[v % HOUSE_H.length]! * k,
    wall = PLASTER[v % PLASTER.length]!,
    w = 0.8 * k,
    d = 0.78 * k,
    low = 0.2 * k;
  g.box(x, y, z, w, low, d, v % 2 ? SAND_LIGHT : STONE, false, wall);
  g.box(x, y + low, z, w + 0.04, h - low, d + 0.04, wall, false, shiftHex(wall, -0.05));
  const xf = x + w / 2 + 0.02,
    zf = z + d / 2 + 0.02;
  const floors = Math.max(1, Math.round((h - low) / (0.22 * k)));
  const fh = (h - low) / floors;
  for (let f = 0; f < floors; f++) {
    timbers(g, false, zf, x - w / 2 - 0.02, x + w / 2 + 0.02, y + low + f * fh, fh);
    timbers(g, true, xf, z - d / 2 - 0.02, z + d / 2 + 0.02, y + low + f * fh, fh);
    const flowers = (v + f) % 3 === 0;
    window2(g, false, zf, x - w / 4 + 0.02, y + low + f * fh + fh * 0.3, flowers, RIVER);
    window2(g, true, xf, z + d / 4 - 0.02, y + low + f * fh + fh * 0.3, !flowers, RIVER);
  }
  // The door and a shop window below.
  pane(g, false, z + d / 2, x + w * 0.25, y, 0.12, 0.16, DOOR);
  pane(g, true, x + w / 2, z - d * 0.15, y + 0.04, 0.22, 0.12, GLASS);
  // The roof, its gable to the east: steep, with a dormer on the side the camera sees.
  const roof = v % 3 === 2 ? SLATE : TILE;
  g.roof(x, y + h, z, w + 0.1, HOUSE_ROOF * k, d + 0.12, roof);
  timbers(g, true, xf, z - d / 2 + 0.06, z + d / 2 - 0.06, y + h, 0.12 * k);
  g.box(x - 0.05, y + h + 0.06 * k, z + d * 0.26, 0.16, 0.13 * k, 0.12, wall).roof(x - 0.05, y + h + 0.19 * k, z + d * 0.26, 0.2, 0.08, 0.16, roof);
  pane(g, false, z + d * 0.26 + 0.06, x - 0.05, y + h + 0.08 * k, 0.08, 0.08, GLASS);
}

/**
 * A tanner's house in Petite France: three storeys of half-timbering over a stone floor at the water, and under a
 * tall roof the open loft where the hides were hung to dry, a gallery of posts with the wind going through it.
 */
function tannery(g: Geo, x: number, y: number, z: number, v: number): void {
  const w = 0.86,
    d = 0.84,
    wall = [CREAM, BUTTER, SWEET, CREAM][v % 4]!,
    low = 0.2;
  g.box(x, y, z, w, low, d, STONE, false, wall);
  g.box(x, y + low, z, w + 0.04, TANNERY_H - low, d + 0.04, wall, false, shiftHex(wall, -0.05));
  const xf = x + w / 2 + 0.02;
  for (let f = 0; f < 3; f++) {
    const fy = y + low + f * ((TANNERY_H - low) / 3),
      fh = (TANNERY_H - low) / 3;
    timbers(g, true, xf, z - d / 2 - 0.02, z + d / 2 + 0.02, fy, fh);
    timbers(g, false, z + d / 2 + 0.02, x - w / 2 - 0.02, x + w / 2 + 0.02, fy, fh);
    window2(g, true, xf, z - 0.18, fy + fh * 0.3, f === 1, TIMBER);
    window2(g, true, xf, z + 0.2, fy + fh * 0.3, f === 0, TIMBER);
  }
  // The drying loft: a dark open storey with posts along it, hides hanging inside.
  const ly = y + TANNERY_H;
  g.box(x - 0.04, ly, z, w - 0.12, LOFT_H, d - 0.12, DOOR);
  g.box(x, ly, z, w + 0.08, 0.025, d + 0.08, TIMBER);
  for (let i = 0; i < 6; i++) {
    const u = -d / 2 + 0.04 + (i * (d - 0.08)) / 5;
    g.box(x + w / 2 + 0.02, ly, z + u, 0.03, LOFT_H, 0.03, TIMBER);
    if (i < 5) g.box(x + w / 2 - 0.12, ly + 0.03, z + u + 0.07, 0.01, LOFT_H - 0.07, 0.1, i % 2 ? mixHex(CREAM, TIMBER, 0.35) : mixHex(SAND, CREAM, 0.4));
  }
  for (let i = 0; i < 5; i++) g.box(x - w / 2 + 0.06 + (i * (w - 0.12)) / 4, ly, z + d / 2 + 0.02, 0.03, LOFT_H, 0.03, TIMBER);
  // The roof over it, overhanging the gallery.
  g.push().at(x, ly + LOFT_H, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.16, TANNERY_ROOF, w + 0.2, TILE).pop();
  g.push().at(x, ly + LOFT_H + 0.14, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.02, 0.12, 0.3, TILE_DARK).pop();
}

/**
 * The carved house on the cathedral square: a ground floor of red sandstone arches, and three storeys of dark carved
 * timber jutting out one over another, closely set with small leaded windows, under a steep roof.
 */
function kammerzell(g: Geo, x: number, y: number, z: number): void {
  const w = 0.84,
    d = 0.84,
    low = 0.2,
    wood = mixHex(TIMBER, '#2B1E16', 0.3);
  g.box(x, y, z, w, low, d, SAND, false, SAND_LIGHT);
  for (let i = 0; i < 3; i++) {
    lancet(g, z + d / 2, x - 0.26 + i * 0.26, y + 0.02, 0.16, 0.08, DOOR);
    lancetX(g, x + w / 2, z - 0.26 + i * 0.26, y + 0.02, 0.16, 0.08, DOOR);
  }
  const fh = (KAMMER_H - low) / 3;
  for (let f = 0; f < 3; f++) {
    const o = 0.03 * (f + 1),
      fy = y + low + f * fh;
    g.box(x, fy, z, w + o * 2, fh, d + o * 2, wood, false, mixHex(wood, CREAM, 0.2));
    g.box(x, fy, z, w + o * 2 + 0.02, 0.025, d + o * 2 + 0.02, mixHex(wood, CREAM, 0.3));
    for (let i = 0; i < 6; i++) {
      const u = -0.33 + i * 0.132;
      pane(g, false, z + d / 2 + o, x + u, fy + 0.05, 0.08, fh - 0.09, mixHex(GLASS, CREAM, 0.25));
      pane(g, true, x + w / 2 + o, z + u, fy + 0.05, 0.08, fh - 0.09, mixHex(GLASS, CREAM, 0.25));
    }
  }
  const top = y + KAMMER_H,
    o = 0.1;
  g.roof(x, top, z, w + o * 2 + 0.04, KAMMER_ROOF, d + o * 2 + 0.04, TILE);
  for (const dz of [-0.2, 0.2]) {
    g.box(x - 0.1, top + 0.04, z + dz, 0.12, 0.1, 0.1, wood).roof(x - 0.1, top + 0.14, z + dz, 0.14, 0.06, 0.12, TILE);
  }
}

/** The height of the roof's ridge a stork's nest sits on, from what is built on its tile. */
function ridgeAt(x: number, z: number): number {
  const it = def.map.scenery.find((s) => s.x === x && s.z === z && s.type !== 'nest');
  if (it?.type === 'tannery') return TANNERY_H + LOFT_H + TANNERY_ROOF;
  if (it?.type === 'kammerzell') return KAMMER_H + KAMMER_ROOF;
  if (it?.type === 'house') return (HOUSE_H[(it.n ?? 0) % HOUSE_H.length]! + HOUSE_ROOF) * it.scale;
  return 0.5;
}

/** A Neustadt block across the canal: four storeys of grey-yellow sandstone, tall windows, a slate mansard. */
function stoneHouse(g: Geo, x: number, y: number, z: number, v: number): void {
  const h = [0.86, 0.78, 0.92][v % 3]!,
    w = 0.86,
    d = 0.8;
  g.box(x, y, z, w, h, d, STONE, false, STONE_DARK);
  g.box(x, y, z, w + 0.02, 0.16, d + 0.02, STONE_DARK);
  g.box(x, y + h - 0.04, z, w + 0.04, 0.04, d + 0.04, CREAM);
  for (let f = 0; f < 3; f++)
    for (const u of [-0.25, 0, 0.25]) {
      pane(g, false, z + d / 2, x + u, y + 0.22 + f * 0.2, 0.08, 0.13, GLASS);
      pane(g, true, x + w / 2, z + u, y + 0.22 + f * 0.2, 0.08, 0.13, GLASS);
    }
  g.box(x, y + h, z, w - 0.06, 0.16, d - 0.06, SLATE).pyramid(x, y + h + 0.16, z, w - 0.06, 0.12, d - 0.06, SLATE_DARK);
  g.box(x + 0.2, y + h + 0.16, z - 0.2, 0.08, 0.14, 0.08, STONE_DARK);
}

// ───────────────────────────── landmarks ─────────────────────────────

/**
 * One of the four square towers of the Ponts Couverts: rough sandstone, a few slit windows, and a steep dark pyramid
 * roof. They stand in a line along the west side of the bridge, as they once guarded the river.
 */
function pontTower(g: Geo, x: number, y: number, z: number, v: number): void {
  const h = 0.96 + (v % 2) * 0.1,
    w = 0.56;
  const rubble = mixHex(SAND, STONE, 0.45);
  g.box(x, y - 0.12, z, w + 0.06, 0.12, w + 0.06, STONE_DARK);
  g.box(x, y, z, w, h, w, rubble, false, shiftHex(rubble, 0.04));
  for (let i = 0; i < 6; i++) {
    const r = rnd(v * 11 + i);
    pane(g, i % 2 === 0, i % 2 ? z + w / 2 : x + w / 2, (i % 2 ? x : z) + (r - 0.5) * 0.36, y + 0.1 + (i / 6) * (h - 0.2), 0.1, 0.05, shiftHex(rubble, -0.07), 0.004);
  }
  for (const fy of [0.4, 0.7]) {
    pane(g, true, x + w / 2, z, y + fy, 0.05, 0.12, DOOR);
    pane(g, false, z + w / 2, x, y + fy + 0.06, 0.05, 0.12, DOOR);
  }
  g.box(x, y + h, z, w + 0.06, 0.03, w + 0.06, TIMBER);
  g.pyramid(x, y + h + 0.03, z, w + 0.1, 0.5, w + 0.1, SLATE);
}

/** The Barrage Vauban: a long stone dam across the river, arched below at the water, its roof a terrace with a rail and a few planted pots. */
function barrage(g: Geo, x: number, y: number, z: number): void {
  const len = 2.9,
    w = 0.86,
    h = 0.56,
    water = WATER_Y;
  g.box(x, water, z, w, y + h - water, len, STONE, false, mixHex(STONE, CREAM, 0.3));
  // The arches the river runs through, along the face the camera sees.
  for (let i = 0; i < 6; i++) {
    const u = z - len / 2 + 0.25 + (i * (len - 0.5)) / 5;
    pane(g, true, x + w / 2, u, water, 0.26, y - water + 0.06, mixHex(RIVER, '#1E2A3A', 0.5));
    g.tri(x + w / 2 + 0.006, y + 0.06, u + 0.13, x + w / 2 + 0.006, y + 0.06, u - 0.13, x + w / 2 + 0.006, y + 0.18, u, mixHex(RIVER, '#1E2A3A', 0.5), true);
    pane(g, true, x + w / 2, u, y + 0.26, 0.08, 0.12, GLASS);
  }
  pane(g, true, x + w / 2, z, y + h - 0.1, len, 0.03, STONE_DARK);
  // The terrace on its roof.
  g.box(x + w / 2 - 0.02, y + h, z, 0.025, 0.08, len, IRON).box(x - w / 2 + 0.02, y + h, z, 0.025, 0.08, len, IRON);
  for (let i = 0; i < 4; i++) {
    const u = z - 1.1 + i * 0.73;
    g.cyl(x, y + h, u, 0.07, 0.08, 0.08, TILE, 6).sphere(x, y + h + 0.12, u, 0.08, i % 2 ? LEAF : GERANIUM, 6);
  }
}

/** The Palais Rohan on the quay: a long pale palace front to the river, two wings forward round its court towards the cathedral, a gate in the court's wall, a slate roof. Kept low beside the road. */
function rohan(g: Geo, x: number, y: number, z: number): void {
  const pale = mixHex(STONE, SAND_LIGHT, 0.3),
    shade = shiftHex(pale, -0.05);
  // The main front, along the quay.
  const mx = x + 0.15,
    mz = z + 0.45;
  g.box(mx, y, mz, 3.1, 0.5, 0.7, pale, false, shade);
  g.box(mx, y + 0.5, mz, 3.14, 0.03, 0.74, CREAM);
  g.push().at(mx, y + 0.53, mz).roof(0, 0, 0, 3.1, 0.2, 0.7, SLATE).pop();
  for (let i = 0; i < 13; i++) {
    const u = mx - 1.4 + i * 0.233;
    pane(g, false, mz + 0.35, u, y + 0.08, 0.08, 0.14, GLASS);
    pane(g, false, mz + 0.35, u, y + 0.3, 0.08, 0.12, GLASS);
  }
  g.box(mx, y, mz + 0.38, 0.6, 0.56, 0.06, pale).roof(mx, y + 0.56, mz + 0.38, 0.66, 0.12, 0.08, CREAM);
  // The wings and the court's wall, low.
  for (const dx of [-1.3, 1.45]) {
    g.box(x + dx, y, z - 0.35, 0.5, 0.4, 0.7, pale, false, shade);
    g.roof(x + dx, y + 0.4, z - 0.35, 0.54, 0.14, 0.74, SLATE);
    for (const u of [-0.2, 0.15]) pane(g, true, x + dx + 0.25, z - 0.35 + u, y + 0.12, 0.08, 0.14, GLASS);
  }
  g.box(x, y, z - 0.62, 2.3, 0.18, 0.06, pale, false, CREAM);
  g.box(x, y, z - 0.62, 0.36, 0.28, 0.1, pale, false, CREAM);
  pane(g, false, z - 0.57, x, y, 0.16, 0.2, DOOR);
  laid(g, y + 0.005, mixHex(def.palette.path, CREAM, 0.3), [x - 1.05, z - 0.6], [x + 1.2, z - 0.6], [x + 1.2, z + 0.1], [x - 1.05, z + 0.1]);
}

/** The Palais du Rhin across the canal: a heavy grey palace with a broad dome over the middle and a lantern on it. */
function rhin(g: Geo, x: number, y: number, z: number): void {
  const grey = mixHex(STONE, SLATE, 0.2),
    shade = shiftHex(grey, -0.06);
  g.box(x, y, z, 2.6, 0.7, 0.8, grey, false, shade);
  g.box(x, y + 0.7, z, 2.66, 0.05, 0.86, CREAM);
  g.box(x, y + 0.75, z, 2.4, 0.14, 0.7, SLATE).pyramid(x, y + 0.89, z, 2.4, 0.1, 0.7, SLATE_DARK);
  for (let i = 0; i < 9; i++) for (const fy of [0.14, 0.42]) pane(g, false, z + 0.4, x - 1.1 + i * 0.275, y + fy, 0.09, 0.16, GLASS);
  // The middle, raised, under its dome.
  g.box(x, y, z + 0.1, 0.7, 0.92, 0.8, grey, false, shade);
  g.cyl(x, y + 0.92, z + 0.1, 0.3, 0.3, 0.12, grey, 12, CREAM);
  g.dome(x, y + 1.04, z + 0.1, 0.3, mixHex(RIVER, SLATE, 0.5), 12, 4);
  g.cyl(x, y + 1.32, z + 0.1, 0.06, 0.05, 0.1, CREAM, 6).cone(x, y + 1.42, z + 0.1, 0.06, 0.08, SLATE_DARK, 6);
  for (let i = 0; i < 3; i++) lancet(g, z + 0.5, x - 0.18 + i * 0.18, y + 0.08, 0.1, 0.26, GLASS);
}

/** A lock on the canal in Petite France: stone sides, two pairs of dark timber gates, and their balance beams. */
function lock(g: Geo, x: number, z: number): void {
  const top = groundAt(x, z - 1),
    water = WATER_Y;
  g.box(x, water, z + 0.42, 1, top - water, 0.16, STONE, false, mixHex(STONE, CREAM, 0.3));
  for (const dx of [-0.36, 0.36]) {
    for (const s of [-1, 1]) {
      g.push().at(x + dx, water, z + s * 0.17).rotY(s * (dx < 0 ? 0.25 : -0.25));
      g.box(0, 0, 0, 0.05, top - water + 0.02, 0.36, DOOR);
      g.pop();
    }
    g.box(x + dx + (dx < 0 ? -0.2 : 0.2), top + 0.04, z - 0.36, 0.42, 0.04, 0.04, TIMBER);
  }
}

/** A glass-roofed river boat, along x: a low cream hull with a green band, a long glass roof, the wheelhouse at the front. */
function boatHull(g: Geo): void {
  g.box(0, -0.06, 0, 1.0, 0.14, 0.32, CREAM, true).box(0, 0.04, 0, 1.01, 0.03, 0.33, RIVER);
  g.box(-0.04, 0.07, 0, 0.84, 0.1, 0.3, CREAM);
  g.box(-0.04, 0.17, 0, 0.82, 0.08, 0.28, mixHex(BLUE, '#FFFFFF', 0.3), false, mixHex(BLUE, GLASS, 0.3));
  for (let i = 0; i < 7; i++) g.box(-0.42 + i * 0.12, 0.17, 0, 0.012, 0.085, 0.285, CREAM);
  g.box(0.43, 0.07, 0, 0.1, 0.16, 0.24, CREAM).box(0.43, 0.23, 0, 0.12, 0.02, 0.26, SLATE);
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /** The quays: a stone kerb along every edge of land at the water, and a dark line of wet stone at the water. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        pane(g, px, at, u, t.y - 0.06, 1, 0.06, STONE, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** Kerbs of pale stone where the old town's pavements meet the road. */
  setts(g) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY' || t.z < 2 || t.z > 10) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        if (!isRoad(MAP.tile(t.x + dx, t.z + dz))) continue;
        if (dx) laid(g, t.y + 0.004, mixHex(def.palette.path, CREAM, 0.45), [t.x + 0.36, t.z - 0.5], [t.x + 0.5, t.z - 0.5], [t.x + 0.5, t.z + 0.5], [t.x + 0.36, t.z + 0.5]);
        else laid(g, t.y + 0.004, mixHex(def.palette.path, CREAM, 0.45), [t.x - 0.5, t.z + 0.36], [t.x + 0.5, t.z + 0.36], [t.x + 0.5, t.z + 0.5], [t.x - 0.5, t.z + 0.5]);
      }
    }
  },

  /** Geraniums in boxes along the quays, as the city puts them on every bridge and balcony. */
  flowers(g) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY' || (t.x + t.z) % 2) continue;
      const s = MAP.tile(t.x, t.z + 1);
      if (!isWater(s)) continue;
      g.box(t.x, t.y, t.z + 0.4, 0.5, 0.06, 0.1, TIMBER);
      for (let i = 0; i < 4; i++) g.sphere(t.x - 0.18 + i * 0.12, t.y + 0.08, t.z + 0.4, 0.045, i % 2 ? GERANIUM : SWEET, 5);
    }
  },

  barrage(g, it, y) {
    barrage(g, it.x, y, it.z);
  },

  pontTower(g, it, y) {
    pontTower(g, it.x, y, it.z, it.n ?? 0);
  },

  tannery(g, it, y) {
    tannery(g, it.x, y, it.z, it.n ?? 0);
  },

  willow(g, it, y) {
    willow(g, it.x, y, it.z, it.scale);
  },

  tree(g, it, y) {
    planeTree(g, it.x, y, it.z, it.scale, Math.round(it.x * 7 + it.z * 13));
  },

  lock(g, it) {
    lock(g, it.x, it.z);
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0, it.scale);
  },

  kammerzell(g, it, y) {
    kammerzell(g, it.x, y, it.z);
  },

  /** The cathedral square at her feet: paving of pale sandstone setts. */
  parvis(g, it, y) {
    laid(g, y + 0.004, mixHex(SAND_PALE, CREAM, 0.4), [it.x - 0.5, it.z - 0.5], [it.x + 0.5, it.z - 0.5], [it.x + 0.5, it.z + 0.5], [it.x - 0.5, it.z + 0.5]);
    for (let i = 0; i < 4; i++) laid(g, y + 0.006, SAND_PALE, [it.x - 0.5, it.z - 0.4 + i * 0.25], [it.x + 0.5, it.z - 0.4 + i * 0.25], [it.x + 0.5, it.z - 0.38 + i * 0.25], [it.x - 0.5, it.z - 0.38 + i * 0.25]);
  },

  rohan(g, it, y) {
    rohan(g, it.x, y, it.z);
  },

  stoneHouse(g, it, y) {
    stoneHouse(g, it.x, y, it.z, it.n ?? 0);
  },

  rhin(g, it, y) {
    rhin(g, it.x, y, it.z);
  },

  /** A stork's nest on a ridge: a broad untidy disc of twigs. The storks themselves come and go (see `animate`). */
  nest(g, it, y) {
    const top = y + ridgeAt(it.x, it.z);
    g.cyl(it.x, top - 0.04, it.z, 0.15, 0.2, 0.08, TWIG, 9, shiftHex(TWIG, -0.08));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.push().at(it.x + Math.cos(a) * 0.17, top + 0.02, it.z - Math.sin(a) * 0.17).rotY(a + 0.6);
      g.box(0, 0, 0, 0.012, 0.012, 0.16, shiftHex(TWIG, -0.12));
      g.pop();
    }
  },

  /** The glass-roofed boats, moored below the Palais Rohan. */
  boat(g) {
    (def.map.reefs ?? []).forEach(([x, z]) => {
      g.push().at(x, WATER_Y, z);
      boatHull(g);
      g.pop();
    });
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The Ponts Couverts: the roofs are long gone, and what is left is a plain sandstone deck a full tile wide on low
 * arches over the channels, with a kerb no higher than a step. Open underneath, where the river runs.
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
  const rubble = mixHex(SAND, STONE, 0.45);
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.08, 0, 1, 0.08, 1, rubble, pal.path);
  const under = first.y - 0.08,
    start = u0 - dir * 0.5,
    segs = 8 * n;
  for (const sd of [-0.42, 0.42]) {
    for (let k = 0; k < segs; k++) {
      const v = (k + 0.5) / segs,
        arch = (k % 8) / 8 + 1 / 16,
        drop = 0.24 * (2 * arch - 1) ** 2;
      put(start + dir * v * n, under - 0.06 - drop, sd, n / segs + 0.01, 0.06 + drop, 0.14, shiftHex(rubble, -0.06));
    }
    put((u0 + u1) / 2, first.y, sd + Math.sign(sd) * 0.05, n, 0.07, 0.05, rubble, SAND_PALE);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** Height of the west front, to the platform both towers share. */
const PLATFORM = 1.75;
/** The north tower's octagon above the platform, and the spire on it. */
const OCTAGON = 0.95,
  SPIRE = 1.15;

/**
 * Her: the cathedral, in red-pink sandstone, turned a quarter so that her great west front faces the camera. The
 * front is one tall block to the platform, laced all over with thin stone tracery like the strings of a harp, three
 * deep doorways under pointed gables and over the middle one the round rose window. On the north tower only (to the
 * left) the open octagon with its four stair turrets and then the spire, a stepped stack of little open turrets to a
 * lantern and a knob; the south tower stops at the platform, as it always has. Behind the front the nave and its
 * aisles, flying buttresses on the side the camera sees, the transept and a low tower over the crossing, the choir.
 * Architecture only: there is no figure, sign or symbol on any of it.
 */
function monument(g: Geo): void {
  const zf = 0.45;
  // The close she stands on.
  g.box(0, -0.04, -1.5, 2.96, 0.06, 3.96, SAND_DARK, false, mixHex(SAND_PALE, CREAM, 0.4));

  // ── the body of the church, behind the front ──
  const nz = -1.25,
    nd = 1.6,
    navH = 0.95,
    aisleH = 0.55;
  g.box(0, 0, nz, 1.0, navH, nd, SAND, false, SAND_LIGHT);
  g.push().at(0, navH, nz).rotY(Math.PI / 2).roof(0, 0, 0, nd, 0.42, 1.06, SLATE).pop();
  for (const s of [-1, 1]) {
    g.box(s * 0.9, 0, nz, 0.8, aisleH, nd, SAND, false, SAND_LIGHT);
    const z0 = nz - nd / 2,
      z1 = nz + nd / 2,
      hi = aisleH + 0.18,
      lo = aisleH;
    if (s > 0) g.quad([0.5, hi, z1], [1.3, lo, z1], [1.3, lo, z0], [0.5, hi, z0], SLATE);
    else g.quad([-1.3, lo, z1], [-0.5, hi, z1], [-0.5, hi, z0], [-1.3, lo, z0], SLATE);
  }
  for (let i = 0; i < 5; i++) {
    const z = nz - nd / 2 + 0.17 + i * 0.315;
    lancetX(g, 0.5, z, aisleH + 0.2, 0.1, 0.12, GLASS);
    lancetX(g, 1.3, z, 0.12, 0.12, 0.24, GLASS);
    // A flying buttress from the aisle's outer pier up to the nave wall, and the pier's pinnacle.
    g.box(1.32, 0, z + 0.15, 0.08, aisleH + 0.12, 0.08, SAND_LIGHT).cone(1.32, aisleH + 0.12, z + 0.15, 0.05, 0.18, SAND_LIGHT, 5);
    g.push().at(0.92, aisleH + 0.22, z + 0.15).rotZ(0.42).box(0, 0, 0, 0.82, 0.05, 0.05, SAND_LIGHT).pop();
  }
  // The transept, the low tower over the crossing, and the choir.
  const tz = -2.3;
  g.box(0, 0, tz, 2.7, navH, 0.5, SAND, false, SAND_LIGHT);
  g.roof(0, navH, tz, 2.72, 0.38, 0.54, SLATE);
  lancetX(g, 1.35, tz, 0.3, 0.16, 0.36, GLASS);
  g.cyl(0, navH + 0.2, tz, 0.26, 0.26, 0.34, SAND, 8, SAND_LIGHT).cone(0, navH + 0.54, tz, 0.3, 0.36, SLATE, 8);
  g.box(0, 0, -3.0, 1.0, 0.86, 0.8, SAND, false, SAND_LIGHT);
  g.push().at(0, 0.86, -3.0).rotY(Math.PI / 2).roof(0, 0, 0, 0.8, 0.36, 1.04, SLATE).pop();
  for (const z of [-3.2, -2.85]) lancetX(g, 0.5, z, 0.2, 0.1, 0.36, GLASS);

  // ── the west front ──
  g.box(0, 0, 0, 2.9, PLATFORM, 0.9, SAND, false, SAND_LIGHT);
  // Thin stone strings over the towers' faces, standing out from the wall like the strings of a harp, and the tall
  // openings behind them.
  for (const cx of [-1.0, 1.0]) {
    for (const dx of [-0.2, 0.2]) lancet(g, zf, cx + dx, 0.82, 0.14, 0.56, DOOR);
    for (let i = 0; i < 13; i++) pane(g, false, zf, cx - 0.39 + i * 0.065, 0.66, 0.014, PLATFORM - 0.72, SAND_PALE, 0.016);
  }
  for (let i = 0; i < 5; i++) {
    const z = -0.36 + i * 0.18;
    lancetX(g, 1.45, z, 0.82, 0.1, 0.56, DOOR);
    pane(g, true, 1.45, z + 0.05, 0.66, 0.014, PLATFORM - 0.72, SAND_PALE, 0.016);
  }
  // The rose: a deep blue wheel in a square frame, sixteen spokes, a ring and a boss at the hub.
  const ry = 1.14,
    rr = 0.33;
  pane(g, false, zf, 0, ry - 0.4, 0.84, 0.82, SAND_DARK, 0.004);
  g.push().at(0, ry, zf + 0.008).rotX(Math.PI / 2);
  g.disc(0, 0, 0, rr + 0.05, SAND_PALE, 24, rr);
  g.disc(0, 0.002, 0, rr, ROSE, 24);
  g.disc(0, 0.006, 0, 0.11, SAND_PALE, 16, 0.08);
  g.disc(0, 0.006, 0, 0.045, SAND_PALE, 10);
  g.pop();
  for (let i = 0; i < 16; i++) {
    g.push().at(0, ry, zf + 0.016).rotZ((i / 16) * Math.PI * 2);
    g.box(0, 0.1, 0, 0.014, rr - 0.1, 0.008, SAND_PALE);
    g.pop();
  }
  for (const cx of [-0.31, 0.31]) lancet(g, zf, cx, 1.1, 0.06, 0.34, DOOR);
  // The three doorways: deep and dark under pointed arches, each with a tall gable over it.
  for (const [cx, w, h] of [[0, 0.34, 0.36], [-1.0, 0.24, 0.28], [1.0, 0.24, 0.28]] as const) {
    lancet(g, zf, cx, 0.04, w + 0.12, h, SAND_DARK, 0.006);
    lancet(g, zf, cx, 0.04, w, h - 0.04, DOOR, 0.01);
    const e = zf + 0.014,
      gy = h + 0.06 + w * 0.6;
    g.tri(cx - w / 2 - 0.08, gy - 0.05, e, cx + w / 2 + 0.08, gy - 0.05, e, cx, gy + w * 1.1, e, SAND_LIGHT, true);
    g.tri(cx - w / 2 - 0.02, gy - 0.02, e + 0.004, cx + w / 2 + 0.02, gy - 0.02, e + 0.004, cx, gy + w * 0.9, e + 0.004, SAND_DARK, true);
  }
  // Bands of pale stone across the front: a ledge over the doors, a gallery of small arches over the rose.
  g.box(0, 0.62, zf, 2.92, 0.04, 0.06, SAND_PALE);
  g.box(0, 1.52, zf, 2.92, 0.04, 0.06, SAND_PALE);
  for (let i = 0; i < 14; i++) lancet(g, zf + 0.03, -0.52 + i * 0.08, 1.56, 0.04, 0.08, SAND_DARK, 0.004);
  // The buttresses up the front, each ending in a pinnacle over the platform.
  for (const x of [-1.42, -0.55, 0.55, 1.42]) {
    g.box(x, 0, zf, 0.12, PLATFORM + 0.04, 0.12, SAND_LIGHT, false, SAND_PALE);
    g.cone(x, PLATFORM + 0.04, zf, 0.06, 0.24, SAND_LIGHT, 6);
  }
  g.box(1.42, 0, -0.42, 0.12, PLATFORM + 0.04, 0.12, SAND_LIGHT, false, SAND_PALE).cone(1.42, PLATFORM + 0.04, -0.42, 0.06, 0.24, SAND_LIGHT, 6);
  // The platform's rail, and the south tower's top: no spire, only a little watch house and its pinnacles.
  g.box(0.45, PLATFORM, zf - 0.03, 2.0, 0.07, 0.03, SAND_PALE).box(1.43, PLATFORM, 0, 0.03, 0.07, 0.86, SAND_PALE);
  g.box(1.0, PLATFORM, -0.08, 0.36, 0.2, 0.3, SAND, false, SAND_LIGHT).pyramid(1.0, PLATFORM + 0.2, -0.08, 0.4, 0.12, 0.34, SLATE);
  for (const [x, z] of [[0.62, 0.3], [1.38, 0.3], [1.38, -0.36], [0.62, -0.36]] as const) g.cone(x, PLATFORM, z, 0.04, 0.18, SAND_LIGHT, 5);

  // ── the north tower: the octagon, its four stair turrets, then the spire ──
  const nx = -1.0,
    oy = PLATFORM,
    or = 0.36;
  g.cyl(nx, oy, 0, or, or - 0.02, OCTAGON, SAND, 8, SAND_LIGHT);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2,
      ap = or * Math.cos(Math.PI / 8) - 0.01;
    g.push().at(nx + Math.cos(a) * ap, oy, -Math.sin(a) * ap).rotY(a);
    g.box(0.006, 0.12, 0, 0.012, OCTAGON - 0.26, 0.12, DOOR);
    g.box(0.012, 0.12, 0, 0.012, OCTAGON - 0.26, 0.016, SAND_PALE);
    g.pop();
  }
  g.cyl(nx, oy + OCTAGON, 0, or + 0.03, or + 0.03, 0.05, SAND_PALE, 8);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      tx = nx + Math.cos(a) * (or + 0.06),
      tz = -Math.sin(a) * (or + 0.06);
    g.cyl(tx, oy, tz, 0.08, 0.07, OCTAGON + 0.02, SAND_LIGHT, 6).cone(tx, oy + OCTAGON + 0.02, tz, 0.08, 0.2, SAND_LIGHT, 6);
    for (let k = 0; k < 6; k++) {
      const b = k * 1.3 + i;
      g.box(tx + Math.cos(b) * 0.07, oy + 0.1 + k * 0.14, tz - Math.sin(b) * 0.07, 0.03, 0.06, 0.03, DOOR);
    }
  }
  // The spire: a slender core and round it a stepped stack of little open turrets, getting smaller to the top.
  const sy = oy + OCTAGON + 0.05,
    tiers = 7,
    th = SPIRE / (tiers + 1);
  g.cyl(nx, sy, 0, 0.17, 0.03, SPIRE, SAND_DARK, 8);
  for (let i = 0; i < tiers; i++) {
    const s = 0.3 * (1 - i / (tiers + 0.5)),
      y = sy + i * th,
      r = 0.05 * (1 - i / (tiers + 3));
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      g.cyl(nx + cx * s, y, cz * s, r, r * 0.9, th * 0.75, i % 2 ? SAND : SAND_LIGHT, 6).cone(nx + cx * s, y + th * 0.75, cz * s, r * 1.1, th * 0.55, SAND_LIGHT, 6);
    }
    g.box(nx, y + th * 0.72, s, s * 2, 0.025, 0.025, SAND_PALE).box(nx + s, y + th * 0.72, 0, 0.025, 0.025, s * 2, SAND_PALE);
    g.box(nx, y + th * 0.72, -s, s * 2, 0.025, 0.025, SAND_PALE).box(nx - s, y + th * 0.72, 0, 0.025, 0.025, s * 2, SAND_PALE);
  }
  const ly = sy + tiers * th;
  g.cyl(nx, ly, 0, 0.06, 0.05, 0.1, SAND_LIGHT, 8).cone(nx, ly + 0.1, 0, 0.05, 0.16, SAND, 8).sphere(nx, ly + 0.28, 0, 0.03, SAND_PALE, 6);
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const HILL = mixHex(SKY1, '#4A5A7A', 0.4);
const HILL_FAR = mixHex(SKY1, '#4A5A7A', 0.22);
/** The Vosges to the west, long and blue, and the Black Forest's darker line across the Rhine. */
const HILLS = svgUrl(
  `<path d='M0,60 V38 C30,30 50,24 80,26 C110,28 124,18 150,18 C176,18 196,28 226,30 C256,32 280,26 310,28 L340,30 V60 Z' fill='${HILL_FAR}'/>` +
    `<path d='M0,60 V48 C40,44 70,42 110,44 C150,46 190,40 230,42 C270,44 300,46 340,44 V60 Z' fill='${HILL}'/>`,
  340,
  60,
);
/** The city's low roofs, steep and gabled, with one far slim spire that is not Her's. */
const SKYLINE = svgUrl(
  `<g fill='${HILL}'><path d='M0,60 V48 L8,40 L16,48 H26 L34,38 L42,48 H58 L64,42 L70,48 H90 V60 Z'/>` +
    `<path d='M90,60 V46 L100,36 L110,46 H128 L136,40 L144,46 H168 L176,34 L184,46 H200 V60 Z'/>` +
    `<path d='M200,60 V47 L210,39 L220,47 H240 V30 L243,22 L246,30 V47 H262 L272,40 L282,47 H340 V60 Z'/></g>`,
  340,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY1, '#FFFFFF', 0.6)},rgba(255,255,255,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the boat to go from one end of its run to the other, pauses included. */
const BOAT_TRIP = 40;

/** A stork standing on one leg on its nest: white, black flight feathers folded along its back, a long red bill. */
function storkStanding(g: Geo): void {
  g.box(0, 0, 0, 0.015, 0.12, 0.015, GERANIUM);
  g.push().at(0, 0.12, 0);
  g.box(0, 0, 0, 0.1, 0.1, 0.22, WHITE);
  g.box(0, 0.02, -0.03, 0.11, 0.07, 0.18, IRON);
  g.box(0, 0.08, 0.1, 0.04, 0.14, 0.04, WHITE).box(0, 0.22, 0.12, 0.05, 0.05, 0.07, WHITE);
  g.box(0, 0.22, 0.2, 0.018, 0.018, 0.12, GERANIUM);
  g.pop();
}

/** A stork in flight: wings out wide, white with black ends, neck and legs stretched. */
function storkFlying(g: Geo): void {
  g.box(0, 0, 0, 0.08, 0.07, 0.3, WHITE);
  for (const s of [-1, 1]) {
    g.box(s * 0.16, 0.03, 0, 0.24, 0.012, 0.12, WHITE).box(s * 0.34, 0.03, -0.01, 0.14, 0.012, 0.12, IRON);
  }
  g.box(0, 0.01, 0.2, 0.03, 0.03, 0.1, WHITE).box(0, 0.01, 0.29, 0.015, 0.015, 0.1, GERANIUM);
  g.box(0, -0.01, -0.22, 0.012, 0.012, 0.14, GERANIUM);
}

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();

  // The glass-roofed boat, to and fro along the Ill.
  const bg = new Geo();
  boatHull(bg);
  const boat = new THREE.Mesh(bg.build(), mat);
  boat.name = 'boat';
  group.add(boat);

  // The storks: standing on the nests while they are home, circling down to them and away again either side.
  const nests = STORKS.nests.map(([x, z]) => ({ x, z, y: ctx.groundY(x, z) + ridgeAt(x, z) + 0.02 }));
  const sg = new Geo();
  storkStanding(sg);
  const standing = new THREE.InstancedMesh(sg.build(), mat, nests.length);
  standing.name = 'storks';
  standing.frustumCulled = false;
  group.add(standing);
  const fg = new Geo();
  storkFlying(fg);
  const flying = new THREE.InstancedMesh(fg.build(), mat, nests.length);
  flying.name = 'storksFlying';
  flying.frustumCulled = false;
  group.add(flying);

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the boat ──
    const u = calm ? 0.3 : (time / BOAT_TRIP) % 2,
      leg = u > 1 ? 2 - u : u,
      t = ease(Math.min(1, Math.max(0, (leg - 0.08) / 0.84)));
    boat.position.set(BOAT_LINE.from + t * (BOAT_LINE.to - BOAT_LINE.from), WATER_Y + (calm ? 0 : Math.sin(time * 0.8) * 0.01), BOAT_LINE.z);
    boat.rotation.y = u > 1 ? Math.PI : 0;

    // ── the storks ──
    const want = storkLevel(sim);
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 3));
    if (Math.abs(want - level) < 0.004) level = want;
    const home = level > 0.97;
    standing.visible = home;
    flying.visible = level > 0.01 && !home;
    nests.forEach((n, i) => {
      if (home) {
        dummy.position.set(n.x, n.y, n.z);
        dummy.rotation.set(0, i * 2.1 + (calm ? 0 : Math.sin(time * 0.3 + i) * 0.3), 0);
        dummy.scale.setScalar(1.4);
        dummy.updateMatrix();
        standing.setMatrixAt(i, dummy.matrix);
      } else {
        const away = 1 - level,
          a = (calm ? 0 : time * 0.45) + i * 2.1,
          r = 0.4 + away * 2.2;
        dummy.position.set(n.x + Math.cos(a) * r, n.y + 0.25 + away * 2.6, n.z - Math.sin(a) * r);
        dummy.rotation.set(0, a + Math.PI, calm ? 0 : Math.sin(time * 1.2 + i) * 0.12);
        dummy.scale.setScalar(1.4);
        dummy.updateMatrix();
        flying.setMatrixAt(i, dummy.matrix);
      }
    });
    standing.instanceMatrix.needsUpdate = true;
    flying.instanceMatrix.needsUpdate = true;
  };
}

// The Wels thrashes on the bottom: the water about it goes brown in slow rings.
registerFx('silt', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, e.x2, 1.4, i % 2 ? MUD : mixHex(MUD, CREAM, 0.3), 0.55, i * 0.25);
  fx.burst(e.x, y + 0.1, e.z, 10, MUD, 1.2, 0.7, 0.7, K.drop, 0.6);
});
registerFx('silted', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.5, 0.2, 0.9, MUD, 0.45);
  fx.rise(e.x, y + 0.1, e.z, 5, MUD, 0.3, 0.6, 1.2);
});
// It goes under where it was and comes up further on, and the splash puts out the towers round it.
registerFx('dive', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 0.8, 0.6, RIVER, 0.5);
  const y2 = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x2, y2, e.z2, 0.3, 2, 0.9, RIVER, 0.55, 0.25);
  fx.burst(e.x2, y2 + 0.2, e.z2, 18, mixHex(RIVER, CREAM, 0.4), 2, 0.7, 0.8, K.drop, 1.2);
  ctx.kick(0.015);
});
// Hans Trapp spreads his arms: straw blows off him and his shadow runs out over the towers.
registerFx('scarecrow', (fx, _ctx, e, y) => {
  for (let i = 0; i < 2; i++) fx.ring(e.x, y, e.z, 0.4, e.x2, 1.2, i % 2 ? STRAW : TIMBER, 0.5, i * 0.3);
  fx.burst(e.x, y + 1.2, e.z, 14, STRAW, 1.4, 1.1, 0.8, K.ribbon, 0.5);
});
registerFx('frightened', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.45, 0.25, 0.8, STRAW, 0.45);
  fx.burst(e.x, y + 0.7, e.z, 4, STRAW, 0.6, 0.8, 0.6, K.ribbon, 0.4);
});
// A man of straw climbs out of the sack.
registerFx('strawMan', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.3, e.z, 8, STRAW, 1, 0.7, 0.7, K.ribbon, 0.8);
  fx.ring(e.x, y, e.z, 0.2, 0.7, 0.6, TIMBER, 0.45);
});
// The storks come home: the clatter of bills, rings about each nest, and the reach of their luck.
registerFx('stageEventWarn:theStorks', (fx, ctx) => {
  STORKS.nests.forEach(([x, z], i) => {
    const y = ctx.groundY(x, z);
    for (let k = 0; k < 2; k++) fx.ring(x, y, z, 0.3, 1.2, 1.2, k % 2 ? WHITE : IRON, 0.45, i * 0.3 + k * 0.6);
  });
});
registerFx('stageEvent:theStorks', (fx, ctx) => {
  STORKS.nests.forEach(([x, z], i) => {
    const y = ctx.groundY(x, z);
    fx.ring(x, y, z, 0.4, STORKS.reach, 1.4, WHITE, 0.5, i * 0.2);
    fx.rise(x, y + 0.3, z, 8, WHITE, STORKS.reach * 0.6, 1, 1.4);
  });
});
registerFx('storksLeave', (fx, ctx) => {
  STORKS.nests.forEach(([x, z]) => fx.ring(x, ctx.groundY(x, z), z, STORKS.reach, 0.3, 0.8, WHITE, 0.35));
});

export const strasbourg: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // River Rat: wet brown-grey, a pointed snout, round ears and a long tail.
    runner: { body: '#7A6E66', trim: mixHex(SWEET, '#7A6E66', 0.4), prop: TIMBER, head: -1, features: ['snout', 'ears', 'tail'], pale: IRON },
    // Straw Man: tied-up straw under a flat straw hat.
    soldier: { body: STRAW, trim: shiftHex(STRAW, -0.14), prop: TIMBER, head: 2, features: ['eyes'], pale: IRON },
    // Tanner: a leather apron, a cap, and a wet hide stretched on a frame in front of him.
    shieldbearer: { body: mixHex(TIMBER, SLATE, 0.3), trim: CREAM, prop: mixHex(CREAM, TIMBER, 0.35), head: 0, features: ['eyes'], slab: true },
    // Jackdaw: dark grey with a paler nape, a short beak and a pale eye.
    flyer: { body: '#3A3A44', trim: '#8E939E', prop: IRON, head: -1, features: ['beak', 'tail'], pale: '#DDE3EA' },
    // Towing Horse: a big bay with a dark mane and tail.
    brute: { body: '#7A4A2E', trim: '#2E2420', prop: CREAM, head: -1, features: ['longSnout', 'ears', 'tail'], pale: CREAM },
  },
  eggs: {
    // A bretzel, brown and shiny, tied in its knot, with salt on it.
    'strasbourg.bretzel': (g) => {
      const brown = mixHex(TIMBER, '#C27A3A', 0.5);
      const pts: [number, number][] = [];
      for (let i = 0; i <= 22; i++) {
        const t = (i / 22) * Math.PI * 2;
        pts.push([Math.sin(t) * 0.14, -Math.cos(t) * 0.08 + Math.cos(2 * t) * 0.06]);
      }
      pts.forEach(([x, z], i) => g.sphere(x, 0.03, z, 0.032, brown, 5).box(x, 0.06, z, 0.012, 0.008, 0.012, i % 3 ? WHITE : brown));
      g.sphere(0, 0.03, 0.12, 0.034, brown, 5);
    },
    // A kougelhopf on its plate: a tall fluted ring, almonds round the top, sugar over it.
    'strasbourg.kougelhopf': (g) => {
      const crust = mixHex(TIMBER, '#D79A4A', 0.6);
      g.cyl(0, 0, 0, 0.17, 0.18, 0.015, CREAM, 14);
      g.cyl(0, 0.015, 0, 0.14, 0.1, 0.16, crust, 12, WHITE);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.push().at(Math.cos(a) * 0.125, 0.015, -Math.sin(a) * 0.125).rotY(a).box(0, 0, 0, 0.03, 0.15, 0.03, shiftHex(crust, -0.08)).pop();
      }
      g.cyl(0, 0.175, 0, 0.04, 0.04, 0.01, mixHex(CREAM, TIMBER, 0.2), 8);
      for (let i = 0; i < 6; i++) g.box(Math.cos(i) * 0.08, 0.176, -Math.sin(i) * 0.08, 0.03, 0.01, 0.015, CREAM);
    },
    // A single letter of cast metal type: a little block with an invented mark raised on its face.
    'strasbourg.type': (g) => {
      const metal = mixHex(SLATE, CREAM, 0.35);
      g.box(0, 0, 0, 0.1, 0.24, 0.1, metal, false, shiftHex(metal, 0.06));
      g.box(-0.02, 0.24, 0, 0.03, 0.02, 0.07, IRON).box(0.015, 0.24, -0.02, 0.05, 0.02, 0.025, IRON).box(0.015, 0.24, 0.025, 0.05, 0.02, 0.025, IRON);
      g.box(0, 0.08, 0.052, 0.1, 0.012, 0.004, shiftHex(metal, -0.1));
    },
  },
  skyShapes: [
    // Far: a soft autumn sun, the Vosges and the Black Forest.
    { depth: 0, name: 'sun', css: `left:18%;bottom:calc(${HORIZON} + 18vmin);width:22vmin;height:22vmin;border-radius:50%;background:radial-gradient(#FFF4DA 20%,rgba(243,226,198,.6) 40%,rgba(243,226,198,0) 70%);opacity:.8` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SKY1, 0.3)},${mixHex(SKY2, CREAM, 0.4)} 10vmin,${SKY2});opacity:.7`,
    },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:14vmin;background:${HILLS} 0 100%/90vmin 14vmin repeat-x;opacity:.7` },
    // Mid: the roofs of the city, and high fair-weather clouds.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:9vmin;background:${SKYLINE} 0 100%/60vmin 9vmin repeat-x;opacity:.4` },
    { depth: 1, css: `left:48%;top:10%;width:34vmin;height:12vmin;${CLOUD};opacity:.8`, motion: { kind: 'cross', period: 600 } },
    { depth: 1, css: `left:8%;top:22%;width:26vmin;height:9vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 700 } },
    // Near: a haze along the river.
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 4vmin);width:50vmin;height:6vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 420 } },
    {
      depth: 2,
      name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:12vmin;background:linear-gradient(rgba(243,226,198,0),rgba(247,240,228,.5),rgba(243,226,198,0))`,
      motion: { kind: 'breathe', period: 22, amount: 0.3 },
    },
    // Front: a few plane-tree leaves drifting down past the camera, slowly and sideways.
    {
      depth: 3,
      css:
        `left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:8deg;opacity:.45;background-image:radial-gradient(ellipse 1.6px 1px,${AUTUMN} 70%,transparent 100%),radial-gradient(ellipse 1.3px .8px,${mixHex(AUTUMN, GERANIUM, 0.4)} 70%,transparent 100%),radial-gradient(ellipse 1.1px .7px,${LEAF} 70%,transparent 100%);` +
        'background-size:53vmin 60vmin,41vmin 30vmin,31vmin 20vmin;background-position:7vmin 3vmin,19vmin 13vmin,2vmin 9vmin',
      motion: { kind: 'slide', period: 60, y: 60 },
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:30%;background:linear-gradient(${SKY0},rgba(127,166,196,0));opacity:.5` },
  ],
  /** The Champion in Alsatian dress: a red skirt, a black bodice over a white blouse, and the great black bow on her head. */
  champion(g) {
    g.cyl(0, 0, 0, 0.3, 0.2, 0.5, GERANIUM, 10).box(0, 0.06, 0, 0.6, 0.04, 0.5, shiftHex(GERANIUM, -0.1));
    g.box(0, 0.5, 0, 0.36, 0.34, 0.24, IRON);
    g.box(0, 0.84, 0, 0.38, 0.08, 0.26, WHITE);
    g.box(-0.24, 0.52, 0, 0.12, 0.38, 0.14, WHITE).box(0.24, 0.52, 0, 0.12, 0.38, 0.14, WHITE);
    g.box(0, 0.36, 0.13, 0.26, 0.2, 0.02, mixHex(CREAM, SWEET, 0.3));
    g.sphere(0, 1.04, 0, 0.15, CREAM, 6);
    g.box(0, 1.16, -0.02, 0.16, 0.1, 0.16, IRON);
    for (const s of [-1, 1]) {
      g.push().at(s * 0.17, 1.24, -0.02).rotZ(s * -0.35);
      g.box(0, 0, 0, 0.3, 0.18, 0.04, IRON);
      g.pop();
    }
  },
  animate,
};

