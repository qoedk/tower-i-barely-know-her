import * as THREE from 'three';
import { BARGE_LANE, paris as def } from '../../data/worlds/paris';
import type { Palette } from '../../data/types';
import { floodLevel } from '../../sim/events/paris';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { operaGhost } from '../bosses/operaGhost';
import { runawayBalloon } from '../bosses/runawayBalloon';
import { mixHex, shiftHex } from '../color';
import { TINT } from '../fx/ctx';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('runawayBalloon', runawayBalloon);
registerBoss('operaGhost', operaGhost);

/**
 * Paris by day, seen from the north. Pale limestone and zinc-grey roofs, the green of plane trees and of the
 * city's ironwork, a grey-green river, red café awnings, and one tower of brown iron. The Left Bank at the back
 * stands on a tall quay wall; everything on the Right Bank in front is kept low, so the river and whatever
 * floats on it are never hidden. Six palette hues.
 */
const C = def.palette.colors;
const LIMESTONE = C.limestone!,
  ZINC = C.zinc!,
  IRON = C.iron!,
  PLANE = C.plane!,
  SEINE = C.seine!,
  AWNING = C.awning!;
const WHITE = shiftHex(LIMESTONE, 0.06);
const STONE = shiftHex(LIMESTONE, -0.05);
const STONE_DARK = shiftHex(LIMESTONE, -0.13);
const SHADOW = mixHex(ZINC, IRON, 0.55);
const WINDOW = shiftHex(mixHex(ZINC, IRON, 0.4), -0.16);
const ZINC_DARK = shiftHex(ZINC, -0.09);
const ZINC_PALE = shiftHex(ZINC, 0.1);
/** The dark green the city paints its iron: lamps, bookstalls, kiosks, fountains. */
const CARRIAGE = shiftHex(mixHex(PLANE, ZINC, 0.3), -0.3, 0.9);
const LEAF = PLANE;
const LEAF_DARK = shiftHex(PLANE, -0.08);
const BARK = mixHex(LIMESTONE, IRON, 0.35);
const POT = mixHex(AWNING, LIMESTONE, 0.3);
const TILE = shiftHex(mixHex(AWNING, IRON, 0.35), 0.04);
const GILT = def.palette.accent;
const GLASS = mixHex(SEINE, WHITE, 0.5);
const GLASS_DARK = shiftHex(mixHex(SEINE, ZINC, 0.5), -0.1);
const DAMP = mixHex(STONE_DARK, SEINE, 0.2);
const LAWN = shiftHex(PLANE, 0.06);
const GRAVEL = shiftHex(LIMESTONE, -0.02);
const IRON_PALE = shiftHex(IRON, 0.1);
const IRON_DARK = shiftHex(IRON, -0.08);
const FOAM = TINT.foam;

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** The top of the Left Bank's quay wall. */
const BANK = 2;

const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ───────────────────────────── small parts ─────────────────────────────

/** A flat band painted on a wall, between heights `lo` and `hi`, from `a` to `b` along it. `px` true is a wall facing +x at x = `at`. */
function band(g: Geo, px: boolean, at: number, a: number, b: number, lo: number, hi: number, hex: string): void {
  const e = at + 0.005;
  if (px) g.quad([e, lo, b], [e, lo, a], [e, hi, a], [e, hi, b], hex, true);
  else g.quad([a, lo, e], [b, lo, e], [b, hi, e], [a, hi, e], hex, true);
}

/** A round-headed opening painted on a wall: a rectangle with a half-round top. */
function arched(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string): void {
  const e = at + 0.007,
    r = w / 2,
    top = y + h - r,
    n = 5;
  band(g, px, at + 0.002, u - r, u + r, y, top, hex);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI,
      a1 = ((i + 1) / n) * Math.PI;
    const u0 = u + Math.cos(a0) * r,
      u1 = u + Math.cos(a1) * r,
      y0 = top + Math.sin(a0) * r,
      y1 = top + Math.sin(a1) * r;
    if (px) g.tri(e, top, u, e, y1, u1, e, y0, u0, hex, true);
    else g.tri(u, top, e, u0, y0, e, u1, y1, e, hex, true);
  }
}

/**
 * A tapered block: a rectangle `w0` by `d0` centred on (x0, z0) at height y0, joined to one `w1` by `d1` centred
 * on (x1, z1) at y1. Mansard roofs, the tower's legs and the pyramid are all made of these.
 */
function prism(g: Geo, x0: number, y0: number, z0: number, w0: number, d0: number, x1: number, y1: number, z1: number, w1: number, d1: number, hex: string, top = hex): void {
  const ax = x0 - w0 / 2, bx = x0 + w0 / 2, az = z0 - d0 / 2, bz = z0 + d0 / 2;
  const cx = x1 - w1 / 2, dx = x1 + w1 / 2, cz = z1 - d1 / 2, dz = z1 + d1 / 2;
  if (w1 > 0.001 && d1 > 0.001) g.quad([cx, y1, dz], [dx, y1, dz], [dx, y1, cz], [cx, y1, cz], top);
  g.quad([ax, y0, bz], [bx, y0, bz], [dx, y1, dz], [cx, y1, dz], hex);
  g.quad([bx, y0, bz], [bx, y0, az], [dx, y1, cz], [dx, y1, dz], hex);
  g.quad([bx, y0, az], [ax, y0, az], [cx, y1, cz], [dx, y1, cz], hex);
  g.quad([ax, y0, az], [ax, y0, bz], [cx, y1, dz], [cx, y1, cz], hex);
}

/** A chimney stack with its row of clay pots. `along` true runs the row along x. */
function chimney(g: Geo, x: number, y: number, z: number, n: number, along = true): void {
  const len = 0.09 * n + 0.05;
  g.box(x, y, z, along ? len : 0.1, 0.2, along ? 0.1 : len, STONE);
  g.box(x, y + 0.2, z, along ? len + 0.03 : 0.13, 0.025, along ? 0.13 : len + 0.03, WHITE);
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * 0.09;
    g.cyl(x + (along ? u : 0), y + 0.225, z + (along ? 0 : u), 0.026, 0.02, 0.07, POT, 5, SHADOW);
  }
}

/**
 * A mansard roof on a block `w` by `d` whose walls end at `y`: a steep zinc skirt, a low zinc cap, dormers in
 * the skirt on the two sides the camera sees, and chimney stacks along the back.
 */
function mansard(g: Geo, x: number, y: number, z: number, w: number, d: number, k = 1, pots = true): void {
  const rise = 0.24 * k,
    inset = 0.11 * k;
  g.box(x, y - 0.02, z, w + 0.06, 0.045, d + 0.06, WHITE);
  prism(g, x, y + 0.025, z, w, d, x, y + 0.025 + rise, z, w - inset * 2, d - inset * 2, ZINC, ZINC_PALE);
  prism(g, x, y + 0.025 + rise, z, w - inset * 2, d - inset * 2, x, y + 0.025 + rise + 0.07 * k, z, w - inset * 5, d - inset * 4.4, ZINC_PALE, ZINC_PALE);
  // Dormers: a little pale window with a zinc cap, standing out of the skirt.
  const nz = Math.max(1, Math.round(w / (0.34 * k)));
  for (let i = 0; i < nz; i++) {
    const u = x - w / 2 + ((i + 0.5) / nz) * w;
    g.box(u, y + 0.05, z + d / 2 - inset * 0.55, 0.1 * k, 0.15 * k, 0.07 * k, WHITE);
    band(g, false, z + d / 2 - inset * 0.55 + 0.035 * k, u - 0.03 * k, u + 0.03 * k, y + 0.07, y + 0.17 * k, WINDOW);
    g.box(u, y + 0.05 + 0.15 * k, z + d / 2 - inset * 0.55, 0.12 * k, 0.025, 0.09 * k, ZINC_DARK);
  }
  const nx = Math.max(1, Math.round(d / (0.36 * k)));
  for (let i = 0; i < nx; i++) {
    const u = z - d / 2 + ((i + 0.5) / nx) * d;
    g.box(x + w / 2 - inset * 0.55, y + 0.05, u, 0.07 * k, 0.15 * k, 0.1 * k, WHITE);
    band(g, true, x + w / 2 - inset * 0.55 + 0.035 * k, u - 0.03 * k, u + 0.03 * k, y + 0.07, y + 0.17 * k, WINDOW);
    g.box(x + w / 2 - inset * 0.55, y + 0.05 + 0.15 * k, u, 0.09 * k, 0.025, 0.12 * k, ZINC_DARK);
  }
  if (!pots) return;
  const top = y + 0.025 + rise + 0.07 * k;
  chimney(g, x - w * 0.28, top - 0.06, z - d * 0.12, 4);
  if (w > 1.6) chimney(g, x + w * 0.24, top - 0.06, z - d * 0.12, 3);
}

/** A plane tree: a pale mottled trunk and a broad crown in three lobes. About `k` units tall. */
function planeTree(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.4 * k, BARK, 6);
  g.box(x + 0.02 * k, y + 0.12 * k, z + 0.035 * k, 0.03 * k, 0.07 * k, 0.02 * k, WHITE);
  g.sphere(x, y + 0.62 * k, z, 0.27 * k, LEAF, 7);
  g.sphere(x + 0.15 * k, y + 0.52 * k, z + 0.1 * k, 0.19 * k, shiftHex(LEAF, 0.04), 6);
  g.sphere(x - 0.14 * k, y + 0.56 * k, z - 0.06 * k, 0.19 * k, LEAF_DARK, 6);
}

/** A street lamp: a dark green post on a fluted foot, a lantern with a little crown. */
function lamp(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.cyl(x, y, z, 0.055 * k, 0.035 * k, 0.1 * k, CARRIAGE, 6);
  g.cyl(x, y + 0.1 * k, z, 0.02 * k, 0.016 * k, 0.5 * k, CARRIAGE, 5);
  g.box(x, y + 0.6 * k, z, 0.085 * k, 0.11 * k, 0.085 * k, WHITE);
  g.pyramid(x, y + 0.71 * k, z, 0.12 * k, 0.06 * k, 0.12 * k, CARRIAGE);
  g.box(x, y + 0.585 * k, z, 0.1 * k, 0.018, 0.1 * k, CARRIAGE);
}

/** A bookstall on the parapet: a long green box with its lid propped open and rows of books inside. Along x. */
function bookstall(g: Geo, x: number, y: number, z: number): void {
  // The parapet it sits on.
  g.box(x, y, z + 0.3, 0.96, 0.16, 0.14, STONE, false, WHITE);
  for (const u of [-0.24, 0.24]) {
    g.box(x + u, y + 0.16, z + 0.3, 0.42, 0.14, 0.17, CARRIAGE);
    // The lid, propped open towards the street.
    g.quad([x + u - 0.21, y + 0.3, z + 0.215], [x + u + 0.21, y + 0.3, z + 0.215], [x + u + 0.21, y + 0.47, z + 0.12], [x + u - 0.21, y + 0.47, z + 0.12], CARRIAGE);
    g.quad([x + u + 0.21, y + 0.3, z + 0.215], [x + u - 0.21, y + 0.3, z + 0.215], [x + u - 0.21, y + 0.47, z + 0.12], [x + u + 0.21, y + 0.47, z + 0.12], shiftHex(CARRIAGE, 0.06));
    for (let i = 0; i < 5; i++) g.box(x + u - 0.16 + i * 0.08, y + 0.3, z + 0.3, 0.06, 0.04 + (i % 2) * 0.015, 0.11, [AWNING, WHITE, POT, ZINC_PALE, GILT][i]!);
  }
  // Prints pegged along the lid.
  for (const u of [-0.34, -0.14, 0.14, 0.34]) g.box(x + u, y + 0.36, z + 0.2, 0.07, 0.07, 0.008, u > 0 ? WHITE : POT);
}

// ───────────────────────────── the boulevard ─────────────────────────────

/** The house fronts along the back: [centre x, width, wall height, wall tone, awning]. */
const FRONTS: [number, number, number, string, string][] = [
  [0.72, 2.4, 1.08, LIMESTONE, AWNING],
  [3.2, 2.5, 1.26, WHITE, CARRIAGE],
  [5.78, 2.6, 1.1, STONE, AWNING],
  [8.3, 2.4, 1.3, LIMESTONE, ZINC_DARK],
  [10.86, 2.66, 1.14, WHITE, AWNING],
  [13.5, 2.56, 1.28, STONE, CARRIAGE],
  [16.14, 2.66, 1.12, LIMESTONE, AWNING],
];

/**
 * One block of the boulevard, its front to the camera: a ground floor of shop fronts under awnings, four floors
 * of tall windows with an iron balcony along the second and the fifth, a cornice, and a zinc mansard with
 * dormers and chimney pots.
 */
function front(g: Geo, x: number, w: number, h: number, wall: string, awning: string, i: number): void {
  const y0 = BANK,
    z = -0.02,
    d = 0.84,
    fz = z + d / 2,
    fx = x + w / 2;
  g.box(x, y0, z, w, h, d, wall);
  // The ground floor: a darker band, round-headed shop fronts, an awning over every other one.
  band(g, false, fz, x - w / 2, fx, y0, y0 + 0.3, shiftHex(wall, -0.05));
  band(g, false, fz + 0.001, x - w / 2, fx, y0 + 0.3, y0 + 0.33, WHITE);
  const bays = Math.round(w / 0.42);
  for (let k = 0; k < bays; k++) {
    const u = x - w / 2 + ((k + 0.5) / bays) * w;
    arched(g, false, fz, u, y0 + 0.02, 0.2, 0.25, WINDOW);
    if ((k + i) % 2 === 0) {
      g.quad([u - 0.17, y0 + 0.2, fz + 0.2], [u + 0.17, y0 + 0.2, fz + 0.2], [u + 0.17, y0 + 0.3, fz + 0.01], [u - 0.17, y0 + 0.3, fz + 0.01], awning);
      band(g, false, fz + 0.2, u - 0.17, u + 0.17, y0 + 0.16, y0 + 0.2, awning);
    }
  }
  // The floors above: tall windows, and the balconies.
  const floors = h > 1.2 ? 4 : 3,
    step = (h - 0.4) / floors;
  for (let f = 0; f < floors; f++) {
    const wy = y0 + 0.39 + f * step;
    for (let k = 0; k < bays; k++) {
      const u = x - w / 2 + ((k + 0.5) / bays) * w;
      band(g, false, fz + 0.001, u - 0.055, u + 0.055, wy, wy + step * 0.66, WINDOW);
      band(g, false, fz + 0.002, u - 0.07, u + 0.07, wy - 0.012, wy + 0.004, WHITE);
    }
    if (f === 0 || f === floors - 1) {
      g.box(x, wy - 0.03, fz + 0.025, w - 0.08, 0.018, 0.05, WHITE);
      band(g, false, fz + 0.052, x - w / 2 + 0.04, fx - 0.04, wy - 0.012, wy + 0.05, SHADOW);
    }
    for (const u of [-0.2, 0.2]) band(g, true, fx, z + u * d - 0.05, z + u * d + 0.05, wy, wy + step * 0.66, WINDOW);
  }
  mansard(g, x, y0 + h, z, w, d);
}

// ───────────────────────────── the palace ─────────────────────────────

/** The palace round its courtyard: tiles of the river wing, the south wing and the gate, from the map. */
const PALACE = { x0: 9, x1: 12, north: 11, south: 14, gate: 13, pyramid: [11, 12] as const };

/**
 * A length of palace wing along x, low enough that the road behind it is never lost: a rusticated ground floor
 * with a round-headed arcade, a floor of tall windows between pilasters, and a low zinc mansard.
 */
function wing(g: Geo, x0: number, x1: number, y: number, z: number, h: number, d: number): void {
  const x = (x0 + x1) / 2,
    w = x1 - x0,
    fz = z + d / 2,
    fx = x1;
  g.box(x, y, z, w, h, d, LIMESTONE);
  band(g, false, fz, x0, x1, y, y + h * 0.46, STONE);
  band(g, false, fz + 0.001, x0, x1, y + h * 0.46, y + h * 0.46 + 0.025, WHITE);
  const bays = Math.round(w / 0.3);
  for (let k = 0; k < bays; k++) {
    const u = x0 + ((k + 0.5) / bays) * w;
    arched(g, false, fz, u, y + 0.02, 0.13, h * 0.4, WINDOW);
    band(g, false, fz + 0.002, u - 0.04, u + 0.04, y + h * 0.56, y + h * 0.9, WINDOW);
    band(g, false, fz + 0.001, u + 0.5 * (w / bays) - 0.012, u + 0.5 * (w / bays) + 0.012, y + h * 0.5, y + h, WHITE);
  }
  for (const u of [-0.2, 0.2]) band(g, true, fx, z + u * d - 0.04, z + u * d + 0.04, y + h * 0.56, y + h * 0.9, WINDOW);
  mansard(g, x, y + h, z, w, d, 0.62, false);
}

/** A pavilion at a corner or over a gate: taller than the wings, under a square zinc dome with a little crest. */
function pavilion(g: Geo, x: number, y: number, z: number, w: number, h: number): void {
  const fz = z + w / 2,
    fx = x + w / 2;
  g.box(x, y, z, w, h, w, LIMESTONE);
  band(g, false, fz, x - w / 2, fx, y, y + h * 0.4, STONE);
  band(g, true, fx, z - w / 2, fz, y, y + h * 0.4, STONE);
  for (const px of [false, true]) {
    const c = px ? z : x;
    for (const u of [-0.17, 0.17]) band(g, px, (px ? fx : fz) + 0.001, c + u * w * 1.3 - 0.04, c + u * w * 1.3 + 0.04, y + h * 0.5, y + h * 0.88, WINDOW);
    band(g, px, (px ? fx : fz) + 0.001, c - 0.03, c + 0.03, y + h * 0.56, y + h * 0.8, GILT);
  }
  g.box(x, y + h - 0.02, z, w + 0.07, 0.05, w + 0.07, WHITE);
  prism(g, x, y + h + 0.03, z, w, w, x, y + h + 0.31, z, w * 0.5, w * 0.5, ZINC, ZINC_PALE);
  g.box(x, y + h + 0.31, z, w * 0.5 + 0.03, 0.02, w * 0.5 + 0.03, ZINC_DARK);
  for (const s of [-1, 1]) g.box(x + s * w * 0.2, y + h + 0.33, z, 0.025, 0.07, 0.025, ZINC_DARK);
}

/** The glass pyramid: four panes of pale glass on a low stone kerb, each ruled into lozenges. Plain: nothing on it. */
function pyramid(g: Geo, x: number, y: number, z: number, w: number, h: number): void {
  g.box(x, y, z, w + 0.1, 0.03, w + 0.1, WHITE);
  g.pyramid(x, y + 0.03, z, w, h, w, GLASS);
  // Glazing bars on the two faces the camera sees: lines up each face and across it.
  const r = w / 2,
    bar = GLASS_DARK;
  for (const px of [false, true]) {
    const at = (t: number, v: number): number[] => {
      // A point on the face: `t` along its foot from -1 to 1, `v` up it from 0 to 1 (the face narrows as it rises).
      const u = t * r * (1 - v),
        out = r * (1 - v) + 0.006,
        yy = y + 0.03 + h * v;
      return px ? [x + out, yy, z + u] : [x + u, yy, z + out];
    };
    const line = (a: number[], b: number[], t: number): void => {
      const s = px ? [0, 0, t] : [t, 0, 0];
      const q = [[a[0]! - s[0]!, a[1]!, a[2]! - s[2]!], [a[0]! + s[0]!, a[1]!, a[2]! + s[2]!], [b[0]! + s[0]!, b[1]!, b[2]! + s[2]!], [b[0]! - s[0]!, b[1]!, b[2]! - s[2]!]];
      if (px) g.quad(q[1]!, q[0]!, q[3]!, q[2]!, bar, true);
      else g.quad(q[0]!, q[1]!, q[2]!, q[3]!, bar, true);
    };
    for (const t of [-0.5, 0, 0.5]) line(at(t, 0), at(t, 0.96), 0.008);
    for (const v of [0.25, 0.5, 0.75]) {
      const a = at(-1, v),
        b = at(1, v);
      if (px) g.quad([b[0]!, b[1]! - 0.008, b[2]!], [a[0]!, a[1]! - 0.008, a[2]!], [a[0]!, a[1]! + 0.008, a[2]!], [b[0]!, b[1]! + 0.008, b[2]!], bar, true);
      else g.quad([a[0]!, a[1]! - 0.008, a[2]!], [b[0]!, b[1]! - 0.008, b[2]!], [b[0]!, b[1]! + 0.008, b[2]!], [a[0]!, a[1]! + 0.008, a[2]!], bar, true);
    }
  }
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /**
   * The quays. The Left Bank's wall in courses of stone with a coping, a dark line of weed at the water and iron
   * mooring rings; on every lower quay a damp wash, a kerb at the water's edge and a few setts, so that ground
   * the river covers is told from dry ground by its pattern as well as by its colour.
   */
  quays(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      if (t.type === 'WATER' || t.type === 'VOID') continue;
      // The tall wall: wherever Left Bank ground looks down on something a level or more below it.
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!n) continue;
        const foot = isWater(n) ? WATER_Y : n.y,
          at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        if (t.y - foot < 0.9) {
          if (isWater(n)) {
            band(g, px, at, u - 0.5, u + 0.5, WATER_Y, Math.min(t.y, WATER_Y + 0.2), WHITE);
            band(g, px, at + 0.002, u - 0.5, u + 0.5, WATER_Y, WATER_Y + 0.045, shiftHex(pal.waterDeep, -0.06));
          }
          continue;
        }
        // Courses, with the joints staggered from one to the next.
        for (let c = 0; foot + 0.1 + c * 0.3 < t.y - 0.12; c++) {
          const cy = foot + 0.1 + c * 0.3;
          band(g, px, at, u - 0.5, u + 0.5, cy, cy + 0.018, STONE_DARK);
          const j = u + (c % 2 ? 0.25 : -0.25);
          band(g, px, at, j - 0.009, j + 0.009, cy + 0.018, Math.min(t.y - 0.1, cy + 0.3), STONE_DARK);
        }
        band(g, px, at, u - 0.5, u + 0.5, t.y - 0.09, t.y, WHITE);
        band(g, px, at + 0.001, u - 0.5, u + 0.5, foot, foot + 0.1, DAMP);
        if (isWater(n)) band(g, px, at + 0.002, u - 0.5, u + 0.5, WATER_Y, WATER_Y + 0.05, shiftHex(pal.waterDeep, -0.06));
        // A mooring ring on every other stone.
        if (!px && (t.x + t.z) % 2 === 0) {
          const ry = foot + 0.36;
          band(g, px, at + 0.002, u - 0.035, u + 0.035, ry, ry + 0.07, SHADOW);
          band(g, px, at + 0.003, u - 0.016, u + 0.016, ry + 0.018, ry + 0.052, STONE);
        }
      }
      if (!t.tide) continue;
      const y = t.y + 0.006;
      if (isPath(t)) {
        // The quay road keeps the road's tone; a row of setts runs along its river edge.
        if (isWater(MAP.tile(t.x, t.z + 1))) for (const s of [-0.34, -0.11, 0.12, 0.35]) g.box(t.x + s, y - 0.004, t.z + 0.45, 0.19, 0.008, 0.07, shiftHex(pal.path, -0.08));
        continue;
      }
      g.quad([t.x - 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], (t.x + t.z) % 2 ? DAMP : shiftHex(DAMP, 0.03), true);
      // Setts in rows, and a pale kerb wherever the quay meets the river.
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) g.box(t.x - 0.3 + c * 0.3 + (r % 2 ? 0.08 : -0.06), y, t.z - 0.3 + r * 0.3, 0.2, 0.004, 0.012, shiftHex(DAMP, -0.06));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
        if (isWater(MAP.tile(t.x + dx, t.z + dz))) g.box(t.x + dx * 0.455, y, t.z + dz * 0.455, dx ? 0.09 : 1, 0.012, dz ? 0.09 : 1, WHITE);
    }
  },
  /** The boulevard along the back, and the lawn and the trees behind the tower. */
  boulevard(g) {
    FRONTS.forEach(([x, w, h, wall, awning], i) => front(g, x, w, h, wall, awning, i));
    // The Field: a lawn either side of a gravel walk, with a clipped row of planes along the back.
    const y = BANK + 0.008;
    for (const [x, z, w, d] of [[18.55, 1.02, 0.9, 1.7], [21.6, 1.02, 0.9, 1.7], [20, 0.2, 2, 0.5]] as const) {
      g.box(x, y, z, w + 0.06, 0.012, d + 0.06, WHITE);
      g.box(x, y + 0.004, z, w, 0.016, d, LAWN);
    }
    for (let x = 18; x <= 23; x++) planeTree(g, x + 0.1, BANK, -0.08, 0.95 + (x % 2) * 0.12);
    // The gravel under the tower, with a kerb.
    g.box(20, y - 0.004, 3, 2.86, 0.008, 2.86, GRAVEL);
  },
  /** The palace: the river wing, the south wing, the gate between its two pavilions, and the pyramid in the court. */
  palace(g) {
    const y = groundAt(PALACE.x0, PALACE.north);
    // The river wing stands behind the courtyard, so it may be the taller of the two.
    wing(g, PALACE.x0 + 0.1, PALACE.x1 + 0.5, y, PALACE.north + 0.06, 0.5, 0.62);
    pavilion(g, PALACE.x1 + 0.12, y, PALACE.north + 0.06, 0.74, 0.74);
    // The south wing is in front of the road through the court: kept to a storey.
    wing(g, PALACE.x0 + 0.1, PALACE.x1 + 0.5, y, PALACE.south + 0.12, 0.3, 0.5);
    // The gate: a pavilion either side of the road, and an arch between them high enough for anyone who comes.
    const gx = PALACE.x0;
    pavilion(g, gx, y, PALACE.gate - 1 + 0.06, 0.74, 0.66);
    pavilion(g, gx, y, PALACE.south + 0.1, 0.7, 0.5);
    g.push().at(gx, y, PALACE.gate).rotY(Math.PI / 2);
    g.box(-0.53, 0, 0, 0.1, 1.34, 0.3, LIMESTONE).box(0.56, 0, 0, 0.1, 1.2, 0.3, LIMESTONE);
    g.box(0, 1.34, 0, 1.2, 0.12, 0.34, LIMESTONE, true).box(0, 1.46, 0, 1.28, 0.04, 0.4, WHITE);
    g.pop();
    pyramid(g, PALACE.pyramid[0], y, PALACE.pyramid[1], 0.8, 0.56);
    // The court's paving: pale flags round the pyramid.
    g.box(PALACE.pyramid[0], y + 0.002, PALACE.pyramid[1], 0.98, 0.006, 0.98, GRAVEL);
  },
  /** The old station on the Left Bank: a long hall under a glass vault, an arcade along its front and a great clock at each end. */
  station(g, it, y) {
    const { x, z } = it,
      w = 3.7,
      d = 0.72,
      h = 0.62,
      fz = z + d / 2;
    g.box(x, y, z, w, h, d, LIMESTONE);
    const bays = 7;
    for (let k = 0; k < bays; k++) {
      const u = x - w / 2 + 0.5 + ((k + 0.5) / bays) * (w - 1);
      arched(g, false, fz, u, y + 0.03, 0.26, 0.5, GLASS_DARK);
      band(g, false, fz + 0.003, u - 0.006, u + 0.006, y + 0.03, y + 0.5, WHITE);
    }
    g.box(x, y + h - 0.02, z, w + 0.06, 0.05, d + 0.06, WHITE);
    // The vault: a half barrel of glass ribs.
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI,
        a1 = ((i + 1) / n) * Math.PI,
        r = d / 2 - 0.05;
      const z0 = z + Math.cos(a0) * r,
        z1 = z + Math.cos(a1) * r,
        y0 = y + h + 0.03 + Math.sin(a0) * r * 0.8,
        y1 = y + h + 0.03 + Math.sin(a1) * r * 0.8;
      g.quad([x - w / 2 + 0.5, y0, z0], [x + w / 2 - 0.5, y0, z0], [x + w / 2 - 0.5, y1, z1], [x - w / 2 + 0.5, y1, z1], i % 2 ? GLASS : shiftHex(GLASS, -0.05));
    }
    // The end pavilions, each with its clock: a pale dial in a dark ring, two hands, no numerals.
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2 - 0.28);
      g.box(px, y, z + 0.03, 0.6, 0.86, d + 0.06, LIMESTONE);
      prism(g, px, y + 0.86, z + 0.03, 0.6, d + 0.06, px, y + 1.1, z + 0.03, 0.36, d - 0.3, ZINC, ZINC_PALE);
      g.push().at(px, y + 0.58, fz + 0.045).rotX(Math.PI / 2);
      g.disc(0, 0, 0, 0.19, SHADOW, 14).disc(0, 0.004, 0, 0.155, WHITE, 14).disc(0, 0.008, 0, 0.02, SHADOW, 6);
      g.pop();
      const e = fz + 0.06;
      g.quad([px - 0.01, y + 0.57, e], [px + 0.01, y + 0.57, e], [px + 0.01, y + 0.7, e], [px - 0.01, y + 0.7, e], SHADOW, true);
      g.quad([px, y + 0.57, e], [px + 0.09, y + 0.62, e], [px + 0.085, y + 0.635, e], [px, y + 0.59, e], SHADOW, true);
      arched(g, false, fz + 0.03, px, y + 0.02, 0.22, 0.3, WINDOW);
    }
  },
  tree(g, it, y) {
    planeTree(g, it.x, y, it.z, it.scale);
  },
  /** A row of plane trees along a quay, in iron grilles: `n` of them, along x from the item. */
  trees(g, it, y) {
    for (let i = 0; i < (it.n ?? 3); i++) {
      const x = it.x + i;
      g.box(x, y + 0.002, it.z, 0.4, 0.008, 0.4, SHADOW);
      planeTree(g, x, y, it.z, it.scale * (0.94 + ((i * 7) % 3) * 0.06));
    }
  },
  lamp(g, it, y) {
    lamp(g, it.x, y, it.z, it.scale);
  },
  bookstall(g, it, y) {
    bookstall(g, it.x, y, it.z);
  },
  /** A corner café: a low front under a red awning, and two round tables with chairs on the pavement. */
  cafe(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z - 0.18, 0.86, 0.46, 0.5, shiftHex(CARRIAGE, 0.05));
    band(g, false, z + 0.07, x - 0.36, x - 0.06, y + 0.06, y + 0.36, WINDOW);
    band(g, false, z + 0.07, x + 0.08, x + 0.36, y + 0.03, y + 0.36, WINDOW);
    g.box(x, y + 0.46, z - 0.18, 0.92, 0.04, 0.56, WHITE);
    for (let i = 0; i < 6; i++) {
      const u = x - 0.42 + (i + 0.5) * 0.14,
        hex = i % 2 ? WHITE : AWNING;
      g.quad([u - 0.07, y + 0.3, z + 0.34], [u + 0.07, y + 0.3, z + 0.34], [u + 0.07, y + 0.43, z + 0.07], [u - 0.07, y + 0.43, z + 0.07], hex);
      band(g, false, z + 0.34, u - 0.07, u + 0.07, y + 0.25, y + 0.3, hex);
    }
    for (const u of [-0.2, 0.22]) {
      g.cyl(x + u, y, z + 0.3, 0.012, 0.012, 0.15, CARRIAGE, 4).cyl(x + u, y + 0.15, z + 0.3, 0.085, 0.085, 0.015, WHITE, 8);
      g.box(x + u + 0.13, y, z + 0.33, 0.05, 0.1, 0.05, POT).box(x + u - 0.12, y, z + 0.36, 0.05, 0.1, 0.05, POT);
    }
  },
  /** A column for playbills: a dark green drum under a little dome. Its bills are blocks of colour and nothing more. */
  column(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.15, 0.15, 0.05, CARRIAGE, 10).cyl(x, y + 0.05, z, 0.125, 0.125, 0.5, WHITE, 10);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      g.push().at(x, y + 0.14 + (i % 2) * 0.04, z).rotY(a).box(0, 0, 0.126, 0.1, 0.26 - (i % 2) * 0.08, 0.006, [AWNING, GILT, ZINC_PALE, POT, SEINE][i]!).pop();
    }
    g.cyl(x, y + 0.55, z, 0.16, 0.14, 0.05, CARRIAGE, 10).dome(x, y + 0.6, z, 0.13, CARRIAGE, 10, 3, 0.7);
    g.cyl(x, y + 0.69, z, 0.02, 0.01, 0.07, CARRIAGE, 5);
  },
  /** The way down to the underground railway: an iron rail round a stair, and two tall stalks that bend over it with a lamp apiece. */
  underground(g, it, y) {
    const { x, z } = it;
    g.box(x, y + 0.002, z, 0.7, 0.01, 0.52, SHADOW);
    for (let i = 0; i < 4; i++) g.box(x - 0.24 + i * 0.16, y + 0.004, z, 0.14, 0.012 + 0.006 * (3 - i), 0.44, shiftHex(STONE_DARK, -0.03 * i));
    for (const s of [-1, 1]) {
      g.box(x, y, z + s * 0.27, 0.74, 0.2, 0.025, CARRIAGE);
      g.box(x, y + 0.2, z + s * 0.27, 0.76, 0.02, 0.04, shiftHex(CARRIAGE, 0.08));
    }
    g.box(x - 0.36, y, z, 0.025, 0.2, 0.56, CARRIAGE);
    for (const s of [-1, 1]) {
      // A stalk: up, and over in three short steps, with an amber bud at the end.
      g.box(x + 0.36, y, z + s * 0.27, 0.035, 0.62, 0.035, CARRIAGE);
      g.box(x + 0.36, y + 0.62, z + s * 0.22, 0.03, 0.03, 0.12, CARRIAGE).box(x + 0.36, y + 0.6, z + s * 0.13, 0.03, 0.03, 0.08, CARRIAGE);
      g.sphere(x + 0.36, y + 0.56, z + s * 0.11, 0.04, POT, 6);
    }
    g.box(x + 0.36, y + 0.2, z, 0.02, 0.12, 0.5, shiftHex(CARRIAGE, 0.1));
  },
  /** A drinking fountain in dark green iron: four small figures' worth of column under a scaled dome, drawn as plain posts. */
  fountain(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.17, 0.14, 0.07, CARRIAGE, 8).cyl(x, y + 0.07, z, 0.11, 0.09, 0.16, CARRIAGE, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      g.cyl(x + Math.cos(a) * 0.065, y + 0.23, z + Math.sin(a) * 0.065, 0.016, 0.016, 0.2, CARRIAGE, 4);
    }
    g.cyl(x, y + 0.43, z, 0.12, 0.1, 0.03, CARRIAGE, 8).dome(x, y + 0.46, z, 0.1, shiftHex(CARRIAGE, 0.06), 8, 3, 0.9);
    g.cyl(x, y + 0.55, z, 0.012, 0.006, 0.07, CARRIAGE, 4);
  },
  /** A newspaper kiosk: an eight-sided green hut under a zinc cap with a scalloped edge. */
  kiosk(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.2, 0.2, 0.42, CARRIAGE, 8);
    band(g, false, z + 0.185, x - 0.07, x + 0.07, y + 0.16, y + 0.34, WINDOW);
    g.box(x, y + 0.14, z + 0.2, 0.2, 0.02, 0.07, WHITE);
    for (let i = 0; i < 3; i++) g.box(x - 0.06 + i * 0.06, y + 0.16, z + 0.215, 0.045, 0.012, 0.05, [AWNING, WHITE, GILT][i]!);
    g.cyl(x, y + 0.42, z, 0.27, 0.22, 0.035, ZINC_DARK, 8).cyl(x, y + 0.455, z, 0.22, 0.05, 0.15, ZINC, 8, ZINC_PALE);
    g.sphere(x, y + 0.62, z, 0.03, ZINC_DARK, 5);
  },
  /** A small old house of the quarter: plaster walls, shutters, a steep tiled roof with one dormer. Kept low. */
  house(g, it, y) {
    const { x, z } = it,
      k = it.scale,
      v = it.n ?? 0,
      w = 0.72 * k,
      d = 0.6 * k,
      h = (0.34 + 0.06 * (v % 2)) * k,
      wall = [LIMESTONE, WHITE, STONE][v % 3]!;
    g.box(x, y, z, w, h, d, wall);
    const fz = z + d / 2,
      fx = x + w / 2;
    band(g, false, fz, x - w * 0.34, x - w * 0.14, y + 0.02, y + h * 0.62, v % 2 ? CARRIAGE : TILE);
    for (const u of [0.08, 0.3]) band(g, false, fz, x + u * w - 0.035, x + u * w + 0.035, y + h * 0.36, y + h * 0.8, WINDOW);
    band(g, true, fx, z - 0.04, z + 0.04, y + h * 0.36, y + h * 0.8, WINDOW);
    g.roof(x, y + h, z, w + 0.08, 0.24 * k, d + 0.1, v % 2 ? TILE : ZINC);
    g.box(x - w * 0.24, y + h + 0.08 * k, z - d * 0.2, 0.08, 0.2 * k, 0.08, wall).cyl(x - w * 0.24, y + h + 0.28 * k, z - d * 0.2, 0.026, 0.02, 0.06, POT, 5, SHADOW);
  },
  /** The island's houses: a huddle of plain old roofs, tiled and steep, walls straight out of the river. */
  roofs(g) {
    const y0 = WATER_Y - 0.04;
    for (const [x, z, w, d, h, rot, tile] of [
      [0.02, 6.98, 0.86, 0.7, 0.92, false, true],
      [0.98, 7.04, 0.78, 0.74, 1.04, true, false],
      [0.0, 8.02, 0.8, 0.72, 0.86, true, true],
      [0.62, 7.56, 0.46, 0.4, 1.16, false, false],
    ] as const) {
      g.box(x, y0, z, w, h - y0, d, tile ? LIMESTONE : STONE);
      g.box(x, y0, z, w + 0.03, 0.24, d + 0.03, WHITE);
      const fz = z + d / 2,
        fx = x + w / 2;
      for (const u of [-0.24, 0.02, 0.26]) {
        band(g, false, fz, x + u * w - 0.035, x + u * w + 0.035, h - 0.3, h - 0.14, WINDOW);
        band(g, false, fz, x + u * w - 0.035, x + u * w + 0.035, h - 0.56, h - 0.4, WINDOW);
      }
      for (const u of [-0.2, 0.2]) band(g, true, fx, z + u * d - 0.035, z + u * d + 0.035, h - 0.3, h - 0.14, WINDOW);
      g.push().at(x, h, z);
      if (rot) g.rotY(Math.PI / 2);
      g.roof(0, 0, 0, (rot ? d : w) + 0.1, 0.34, (rot ? w : d) + 0.1, tile ? TILE : shiftHex(TILE, -0.07));
      g.pop();
      g.box(x - w * 0.22, h + 0.1, z - d * 0.1, 0.09, 0.3, 0.09, STONE).cyl(x - w * 0.22, h + 0.4, z - d * 0.1, 0.028, 0.022, 0.06, POT, 5, SHADOW);
    }
  },
  /** The willow at the island's tip: a short trunk and a crown that hangs to the water in long strands. */
  willow(g, it, y) {
    const { x, z } = it,
      green = shiftHex(mixHex(PLANE, LIMESTONE, 0.2), 0.02);
    g.cyl(x, y, z, 0.05, 0.04, 0.34, BARK, 6);
    g.dome(x, y + 0.34, z, 0.3, green, 8, 3, 0.75);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        r = 0.27;
      g.box(x + Math.cos(a) * r, y + 0.05 + (i % 3) * 0.03, z + Math.sin(a) * r, 0.05, 0.32 - (i % 3) * 0.03, 0.05, i % 2 ? green : shiftHex(green, -0.05));
    }
  },
  /** A merry-go-round: a striped canopy on a post over a round floor, with four plain horses as blocks of colour. */
  carousel(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.36, 0.36, 0.04, WHITE, 12).cyl(x, y + 0.04, z, 0.035, 0.035, 0.36, GILT, 6);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5,
        px = x + Math.cos(a) * 0.23,
        pz = z + Math.sin(a) * 0.23;
      g.cyl(px, y + 0.04, pz, 0.01, 0.01, 0.36, GILT, 4);
      g.box(px, y + 0.13 + (i % 2) * 0.05, pz, 0.12, 0.07, 0.05, [WHITE, POT, ZINC_PALE, WHITE][i]!);
    }
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2,
        a1 = ((i + 1) / 10) * Math.PI * 2,
        r = 0.4,
        hex = i % 2 ? WHITE : AWNING;
      g.tri(x + Math.cos(a0) * r, y + 0.4, z - Math.sin(a0) * r, x + Math.cos(a1) * r, y + 0.4, z - Math.sin(a1) * r, x, y + 0.58, z, hex);
      g.quad([x + Math.cos(a0) * r, y + 0.35, z - Math.sin(a0) * r], [x + Math.cos(a1) * r, y + 0.35, z - Math.sin(a1) * r], [x + Math.cos(a1) * r, y + 0.4, z - Math.sin(a1) * r], [x + Math.cos(a0) * r, y + 0.4, z - Math.sin(a0) * r], hex);
    }
    g.sphere(x, y + 0.6, z, 0.03, GILT, 5);
  },
  /** A café terrace on the pavement: a red awning on two posts, three tables, a hedge in a box. */
  terrace(g, it, y) {
    const { x, z } = it;
    for (const s of [-1, 1]) g.box(x + s * 0.4, y, z - 0.26, 0.025, 0.46, 0.025, CARRIAGE);
    for (let i = 0; i < 6; i++) {
      const u = x - 0.42 + (i + 0.5) * 0.14,
        hex = i % 2 ? WHITE : AWNING;
      g.quad([u - 0.07, y + 0.36, z + 0.1], [u + 0.07, y + 0.36, z + 0.1], [u + 0.07, y + 0.48, z - 0.3], [u - 0.07, y + 0.48, z - 0.3], hex);
      band(g, false, z + 0.1, u - 0.07, u + 0.07, y + 0.31, y + 0.36, hex);
    }
    for (const u of [-0.26, 0, 0.26]) {
      g.cyl(x + u, y, z - 0.06, 0.012, 0.012, 0.14, CARRIAGE, 4).cyl(x + u, y + 0.14, z - 0.06, 0.08, 0.08, 0.015, WHITE, 8);
      g.box(x + u + 0.02, y, z + 0.1, 0.05, 0.09, 0.05, POT);
    }
    g.box(x, y, z + 0.34, 0.86, 0.09, 0.1, CARRIAGE).box(x, y + 0.09, z + 0.34, 0.82, 0.09, 0.08, LEAF_DARK);
  },
  /** The garden: clipped trees in a square of gravel, in two rows. */
  garden(g, it, y) {
    const { x, z } = it;
    g.box(x, y + 0.002, z, 0.92, 0.008, 0.92, GRAVEL);
    for (const [dx, dz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]] as const) {
      g.cyl(x + dx, y, z + dz, 0.025, 0.025, 0.2, BARK, 5);
      g.box(x + dx, y + 0.2, z + dz, 0.3, 0.26, 0.3, (dx > 0) === (dz > 0) ? LEAF : LEAF_DARK);
    }
    if (it.n === 1) pondRim(g, x + 1, y, z);
  },
  /** A stone urn on a plinth, at the garden's corner. */
  urn(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.24, 0.2, 0.24, STONE, false, WHITE);
    g.cyl(x, y + 0.2, z, 0.05, 0.04, 0.06, WHITE, 6).cyl(x, y + 0.26, z, 0.07, 0.12, 0.14, WHITE, 8, LEAF_DARK);
    g.sphere(x, y + 0.42, z, 0.09, LEAF, 6);
  },
  /** The landing: two bollards, a coil of rope and a gangplank out to the barge. */
  landing(g, it, y) {
    const { x, z } = it;
    for (const u of [-0.28, 0.3]) g.cyl(x + u, y, z + 0.3, 0.06, 0.045, 0.16, SHADOW, 6, STONE_DARK);
    g.cyl(x - 0.05, y, z - 0.1, 0.12, 0.12, 0.05, mixHex(GILT, WHITE, 0.5), 8, BARK);
    g.box(x - 0.3, y, z - 0.18, 0.26, 0.2, 0.24, BARK).box(x - 0.26, y + 0.2, z - 0.2, 0.18, 0.14, 0.18, shiftHex(BARK, 0.06));
    g.push().at(x + 0.1, y + 0.02, z + 0.62).rotX(0.12).box(0, 0, 0, 0.22, 0.03, 0.5, BARK, true).pop();
  },
  /** The barge the marchers came on, tied up at the landing: a long dark hull, a low cabin with a red roof, a tiller. Along x. */
  barge(g, it) {
    g.push().at(it.x, WATER_Y, it.z + 0.06).rotY(-it.rot);
    bargeHull(g, 1.7 * it.scale, false);
    g.pop();
  },
  /** A houseboat that never goes anywhere: flower boxes along the cabin roof and a line of washing. */
  houseboat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(-it.rot);
    bargeHull(g, 1.3 * it.scale, true);
    g.pop();
  },
};

/** The rim of the garden's pond: a stone ring, with gravel in the corners of its square tile so that the water reads as round. */
function pondRim(g: Geo, x: number, y: number, z: number): void {
    // The corners of the square tile are gravel, so the water reads as round.
    const n = 20,
      r = 0.44;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2,
        a1 = ((i + 1) / n) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      // Out to the tile's edge along each ray.
      const e0 = 0.5 / Math.max(Math.abs(c0), Math.abs(s0)),
        e1 = 0.5 / Math.max(Math.abs(c1), Math.abs(s1));
      g.quad([x + c0 * r, y, z - s0 * r], [x + c0 * e0, y, z - s0 * e0], [x + c1 * e1, y, z - s1 * e1], [x + c1 * r, y, z - s1 * r], GRAVEL, true);
      g.quad([x + c0 * (r - 0.05), y + 0.03, z - s0 * (r - 0.05)], [x + c0 * (r + 0.03), y + 0.03, z - s0 * (r + 0.03)], [x + c1 * (r + 0.03), y + 0.03, z - s1 * (r + 0.03)], [x + c1 * (r - 0.05), y + 0.03, z - s1 * (r - 0.05)], WHITE, true);
      g.quad([x + c0 * (r + 0.03), y, z - s0 * (r + 0.03)], [x + c1 * (r + 0.03), y, z - s1 * (r + 0.03)], [x + c1 * (r + 0.03), y + 0.03, z - s1 * (r + 0.03)], [x + c0 * (r + 0.03), y + 0.03, z - s0 * (r + 0.03)], STONE);
    }
}

/** A river barge along x, bow at +x, floating on y = 0. `home` gives it flower boxes and washing instead of a cargo. */
function bargeHull(g: Geo, len: number, home: boolean): void {
  const hull = shiftHex(mixHex(IRON, ZINC, 0.5), -0.2);
  g.box(0, -0.05, 0, len * 0.84, 0.2, 0.46, hull, true, BARK);
  g.box(len * 0.46, -0.03, 0, len * 0.1, 0.2, 0.32, hull, true).box(-len * 0.455, -0.05, 0, len * 0.08, 0.22, 0.4, hull, true);
  g.box(0, 0.15, 0.225, len * 0.84, 0.03, 0.02, AWNING).box(0, 0.15, -0.225, len * 0.84, 0.03, 0.02, AWNING);
  // The cabin aft, with two round windows a side.
  g.box(-len * 0.24, 0.15, 0, len * 0.26, 0.2, 0.36, WHITE);
  g.box(-len * 0.24, 0.35, 0, len * 0.3, 0.035, 0.4, home ? LEAF_DARK : AWNING);
  for (const u of [-0.08, 0.08]) band(g, false, 0.181, -len * 0.24 + u * len - 0.035, -len * 0.24 + u * len + 0.035, 0.22, 0.29, WINDOW);
  g.box(-len * 0.4, 0.15, 0, 0.03, 0.18, 0.03, BARK).box(-len * 0.44, 0.31, 0, 0.14, 0.025, 0.025, BARK);
  if (home) {
    for (const u of [-0.32, -0.16]) g.box(u * len, 0.385, 0.12, len * 0.12, 0.05, 0.08, POT).box(u * len, 0.435, 0.12, len * 0.1, 0.05, 0.06, LEAF);
    for (const u of [0.1, 0.38]) g.box(u * len, 0.15, 0, 0.02, 0.34, 0.02, BARK);
    g.box(0.24 * len, 0.47, 0, len * 0.28, 0.008, 0.008, BARK);
    for (let i = 0; i < 4; i++) g.box((0.13 + i * 0.07) * len, 0.37 + (i % 2) * 0.02, 0, 0.07, 0.1 - (i % 2) * 0.02, 0.012, [WHITE, AWNING, WHITE, ZINC_PALE][i]!);
  } else {
    // The hold, under a tarpaulin.
    g.box(len * 0.14, 0.15, 0, len * 0.42, 0.07, 0.36, ZINC_DARK).box(len * 0.14, 0.22, 0, len * 0.36, 0.04, 0.26, ZINC);
  }
}

// ───────────────────────────── bridges ─────────────────────────────

/**
 * The bridges come down from the Left Bank's quay wall to the low Right Bank, so each deck is a ramp. It is a
 * thin slab, bare and a full tile wide like the road, and under each of its edges a rib carries it from pier to
 * pier with open air between: whoever walks the lower quay under the first bay, and whatever floats beside the
 * bridge, is seen through it. Four bridges, four makes: plain stone arches, stone arches with a round bay over
 * every pier, a footbridge of iron hoops, and a single iron span between four lamp standards.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const n = span.tiles.length,
    first = span.tiles[0]!,
    last = span.tiles[n - 1]!,
    x = first.x,
    dir = last.z >= first.z ? 1 : -1,
    style = span.style ?? 'stone';
  // Deck height anywhere along the span, from the walker's own line: it falls evenly from one head to the other.
  const slope = n > 1 ? (last.y - first.y) / ((last.z - first.z) || 1) : 0;
  const top = (z: number): number => first.y + (z - first.z) * slope;
  const zA = Math.min(first.z, last.z) - 0.5,
    zB = Math.max(first.z, last.z) + 0.5;
  const iron = style === 'iron' || style === 'lamps';
  const side = iron ? CARRIAGE : WHITE,
    thick = iron ? 0.07 : 0.1;
  // The deck: one ramp, with a wedge on the low bank's head so that the walker's line and the stone agree.
  const lowEnd = top(zA) < top(zB) ? zA : zB,
    wedge = lowEnd === zA ? zA - 0.5 : zB + 0.5;
  const slab = (z0: number, z1: number, flatAt?: number): void => {
    const y0 = top(z0),
      y1 = flatAt ?? top(z1);
    g.quad([x - 0.5, y0, z0], [x - 0.5, y1, z1], [x + 0.5, y1, z1], [x + 0.5, y0, z0], pal.path);
    g.quad([x + 0.5, y0 - thick, z0], [x + 0.5, y0, z0], [x + 0.5, y1, z1], [x + 0.5, y1 - thick, z1], side);
    g.quad([x - 0.5, y0 - thick, z1 > z0 ? z0 : z0], [x - 0.5, y1 - thick, z1], [x - 0.5, y1, z1], [x - 0.5, y0, z0], side);
    g.quad([x - 0.5, y0 - thick, z0], [x + 0.5, y0 - thick, z0], [x + 0.5, y1 - thick, z1], [x - 0.5, y1 - thick, z1], shiftHex(side, -0.1));
  };
  slab(zA, zB);
  if (lowEnd === zB) slab(zB, wedge, groundAt(x, wedge));
  else {
    // The same wedge at the other end, wound the other way.
    const y0 = groundAt(x, wedge),
      y1 = top(zA);
    g.quad([x - 0.5, y0, wedge], [x - 0.5, y1, zA], [x + 0.5, y1, zA], [x + 0.5, y0, wedge], pal.path);
    g.quad([x + 0.5, y0 - 0.02, wedge], [x + 0.5, y0, wedge], [x + 0.5, y1, zA], [x + 0.5, y1 - thick, zA], side);
  }
  const foot = WATER_Y - 0.05;
  const under = (z: number): number => top(z) - thick;
  /** A rib from z0 to z1 under one edge of the deck: an arch ring whose crown meets the deck, in `hex`. */
  const rib = (sd: number, z0: number, z1: number, base: number, flat: number, hex: string, w = 0.1, fill = true): void => {
    const segs = Math.max(10, Math.round(Math.abs(z1 - z0) * 14));
    const curve = (k: number): number => {
      const zz = z0 + ((k + 0.5) / segs) * (z1 - z0),
        rise = under(zz) - base - 0.02;
      return base + rise * Math.pow(Math.max(0, 1 - Math.abs((2 * (k + 0.5)) / segs - 1) ** flat), 1 / flat);
    };
    for (let k = 0; k < segs; k++) {
      const zz = z0 + ((k + 0.5) / segs) * (z1 - z0),
        y = curve(k),
        len = Math.abs(z1 - z0) / segs + 0.012,
        u = under(zz);
      // The spandrel is left open but for a band under the deck.
      if (fill) {
        // Solid where the ring comes close to the deck, a band of stone under the deck where it does not.
        const fy = u - y < 0.34 ? y : u - 0.14;
        if (u - fy > 0.004) g.box(x + sd, fy, zz, w, u - fy, len, STONE, true);
      }
      const lo = Math.max(base - 0.04, Math.min(y, curve(Math.max(0, k - 1)), curve(Math.min(segs - 1, k + 1))) - 0.1);
      g.box(x + sd * 1.012, lo, zz, w + 0.02, Math.min(y, u) - lo, len, hex, true);
    }
  };
  /**
   * A pier at z: a slim post under each edge of the deck and nothing between them, so that the quay and the
   * water behind the bridge are seen through it. Each has a cutwater, pointing up or down the stream.
   */
  const pier = (z: number, w: number, hex: string, base = foot): void => {
    for (const s of [-1, 1]) {
      g.box(x + s * 0.44, base, z, 0.14, under(z) - base, w, hex, true);
      g.pyramid(x + s * 0.55, base, z, 0.1, 0.3, w, hex);
    }
  };
  // Where the piers stand: the quay's edge, then every second tile.
  const quayEdge = dir > 0 ? zA + 1 : zB - 1,
    farBank = dir > 0 ? zB : zA;
  const landBase = (z: number): number => {
    const t = MAP.tile(x, Math.round(z));
    return t && !isWater(t) ? t.y : foot;
  };
  if (style === 'stone' || style === 'bays') {
    const marks = [quayEdge, quayEdge + dir * 2, farBank];
    const head = dir > 0 ? zA : zB;
    // The first bay is square and tall: the lower quay runs under it.
    for (const sd of [-0.44, 0.44]) rib(sd, head, quayEdge, landBase(head + dir * 0.5), 5, WHITE);
    pier(quayEdge, 0.16, STONE);
    for (let i = 0; i + 1 < marks.length; i++) {
      const a = marks[i]!,
        b = marks[i + 1]!,
        mid = (a + b) / 2,
        base = Math.max(foot, landBase(mid));
      for (const sd of [-0.44, 0.44]) {
        rib(sd, a, b, base, 2, WHITE);
        // A keystone.
        g.box(x + sd * 1.03, under(mid) - 0.14, mid, 0.13, 0.14, 0.14, STONE);
      }
      if (i + 2 < marks.length) pier(b, 0.2, STONE, Math.max(foot, landBase(b)));
    }
    if (style === 'bays')
      // A round bay over each pier, level with the deck: a place to stand out of the traffic.
      for (const z of [quayEdge, quayEdge + dir * 2])
        for (const s of [-1, 1]) {
          const y = top(z);
          g.cyl(x + s * 0.5, y - 0.34, z, 0.06, 0.2, 0.26, STONE, 8).cyl(x + s * 0.5, y - 0.08, z, 0.2, 0.2, 0.08, WHITE, 8, pal.path);
        }
  } else if (style === 'iron') {
    // The footbridge: slim stone piers and, between them, hoops of iron with struts up to the deck.
    const marks = [dir > 0 ? zA : zB, quayEdge, quayEdge + dir * 2, farBank];
    for (let i = 0; i + 1 < marks.length; i++) {
      const a = marks[i]!,
        b = marks[i + 1]!,
        mid = (a + b) / 2,
        base = i === 0 ? landBase(mid) : foot + 0.3;
      for (const sd of [-0.46, 0.46]) {
        rib(sd, a, b, base, i === 0 ? 5 : 2.2, CARRIAGE, 0.045, false);
        if (i > 0) for (const f of [0.2, 0.35, 0.65, 0.8]) {
          const zz = a + (b - a) * f,
            arc = base + (under(zz) - base - 0.02) * Math.pow(Math.max(0, 1 - Math.abs(2 * f - 1) ** 2.2), 1 / 2.2);
          g.box(x + sd, arc, zz, 0.03, Math.max(0.01, under(zz) - arc), 0.03, CARRIAGE);
        }
      }
      if (i > 0 && i + 1 < marks.length) for (const s of [-1, 1]) g.box(x + s * 0.46, foot, a, 0.08, under(a) - foot, 0.1, STONE, true);
    }
    // Plank lines across the deck, and a lamp at each quarter.
    for (let z = zA + 0.25; z < zB; z += 0.5) g.quad([x - 0.5, top(z) + 0.004, z - 0.012], [x - 0.5, top(z) + 0.004, z + 0.012], [x + 0.5, top(z) + 0.004, z + 0.012], [x + 0.5, top(z) + 0.004, z - 0.012], shiftHex(pal.path, -0.07), true);
    for (const z of [quayEdge, quayEdge + dir * 2]) for (const s of [-1, 1]) lamp(g, x + s * 0.46, top(z), z, 0.72);
  } else {
    // The bridge with the lamps: one low iron arch from bank to bank past the quay, garlanded, and four standards.
    const head = dir > 0 ? zA : zB;
    for (const sd of [-0.45, 0.45]) {
      rib(sd, head, quayEdge, landBase(head + dir * 0.5), 5, WHITE);
      rib(sd, quayEdge, farBank, foot + 0.12, 2.6, CARRIAGE, 0.06, false);
      for (let f = 0.1; f < 0.95; f += 0.1) {
        const zz = quayEdge + (farBank - quayEdge) * f,
          arc = foot + 0.12 + (under(zz) - foot - 0.14) * Math.pow(Math.max(0, 1 - Math.abs(2 * f - 1) ** 2.6), 1 / 2.6);
        g.box(x + sd, arc, zz, 0.025, Math.max(0.01, under(zz) - arc), 0.025, CARRIAGE);
      }
      // A gilt boss at the crown.
      const mid = (quayEdge + farBank) / 2;
      g.box(x + sd * 1.06, under(mid) - 0.12, mid, 0.05, 0.12, 0.18, GILT);
    }
    pier(quayEdge, 0.2, STONE);
    // The standards: a stone pylon at each corner with a gilt finial, and candelabra along the deck.
    for (const z of [zA, zB])
      for (const s of [-1, 1]) {
        const y = top(z) - (z === lowEnd ? 0 : 0.02),
          px = x + s * 0.62;
        g.box(px, y - 0.3, z, 0.2, 1.0, 0.2, LIMESTONE).box(px, y + 0.7, z, 0.26, 0.05, 0.26, WHITE);
        g.sphere(px, y + 0.83, z, 0.07, GILT, 6).pyramid(px, y + 0.88, z, 0.06, 0.1, 0.06, GILT);
      }
    for (const f of [0.3, 0.5, 0.7]) {
      const zz = zA + (zB - zA) * f;
      for (const s of [-1, 1]) {
        const px = x + s * 0.47,
          y = top(zz);
        g.cyl(px, y, zz, 0.018, 0.014, 0.34, CARRIAGE, 5).box(px, y + 0.32, zz, 0.2, 0.014, 0.014, CARRIAGE);
        for (const u of [-0.09, 0, 0.09]) g.sphere(px + u, y + 0.37 + (u ? 0 : 0.05), zz, 0.032, WHITE, 5);
      }
    }
  }
  // The deck's shade on the water.
  for (const t of span.tiles) if (t.under === 'WATER') g.box(x, WATER_Y + 0.004, t.z, 0.84, 0.004, 1, shiftHex(pal.waterDeep, -0.05));
}

// ───────────────────────────── Her ─────────────────────────────

/** Her own units are scaled by this so that she stands about four tall. */
const HER = 1.1;
/** Half the spread of her feet, and the heights of her three platforms. */
const FOOT = 0.74,
  P1 = 1.02,
  P2 = 1.98,
  P3 = 3.46;

/**
 * The iron tower. Four legs splayed at the foot and curving in, a great round arch between each pair, a broad
 * first platform, a smaller second, then the four legs become one tapering shaft of lattice up to a little
 * third platform, a cabin and a mast. All of it brown iron, by day.
 */
function monument(g: Geo): void {
  g.push().scale(HER);
  // Where a leg's centre stands at a given height: the curve of the tower's outline.
  const spread = (y: number): number => (y <= P1 ? FOOT - (FOOT - 0.43) * Math.pow(y / P1, 0.8) : 0.43 - (0.43 - 0.2) * Math.pow((y - P1) / (P2 - P1), 0.86));
  const girth = (y: number): number => (y <= P1 ? 0.32 - 0.08 * (y / P1) : 0.22 - 0.07 * ((y - P1) / (P2 - P1)));
  // The lattice on a leg face: two crossing bars and a rail, painted a shade paler on the two faces the camera sees.
  const lattice = (x0: number, z0: number, w0: number, y0: number, x1: number, z1: number, w1: number, y1: number): void => {
    const t = 0.022;
    // +z face.
    const a = [x0 - w0 / 2, y0, z0 + w0 / 2 + 0.004], b = [x0 + w0 / 2, y0, z0 + w0 / 2 + 0.004], c = [x1 + w1 / 2, y1, z1 + w1 / 2 + 0.004], d = [x1 - w1 / 2, y1, z1 + w1 / 2 + 0.004];
    g.quad([a[0]!, a[1]!, a[2]!], [a[0]! + t * 2, a[1]!, a[2]!], [c[0]!, c[1]!, c[2]!], [c[0]! - t * 2, c[1]!, c[2]!], IRON_PALE, true);
    g.quad([b[0]! - t * 2, b[1]!, b[2]!], [b[0]!, b[1]!, b[2]!], [d[0]! + t * 2, d[1]!, d[2]!], [d[0]!, d[1]!, d[2]!], IRON_PALE, true);
    // +x face.
    const e = [x0 + w0 / 2 + 0.004, y0, z0 + w0 / 2], f = [x0 + w0 / 2 + 0.004, y0, z0 - w0 / 2], h = [x1 + w1 / 2 + 0.004, y1, z1 - w1 / 2], i = [x1 + w1 / 2 + 0.004, y1, z1 + w1 / 2];
    g.quad([e[0]!, e[1]!, e[2]!], [e[0]!, e[1]!, e[2]! - t * 2], [h[0]!, h[1]!, h[2]!], [h[0]!, h[1]!, h[2]! + t * 2], IRON_DARK, true);
    g.quad([f[0]!, f[1]!, f[2]! + t * 2], [f[0]!, f[1]!, f[2]!], [i[0]!, i[1]!, i[2]! - t * 2], [i[0]!, i[1]!, i[2]!], IRON_DARK, true);
  };
  // Masonry feet.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * FOOT, 0, sz * FOOT, 0.46, 0.07, 0.46, STONE, false, WHITE);
  // The legs, foot to second platform, in short straight pieces along the curve.
  const cuts = [0.07, 0.36, 0.68, P1, 1.34, 1.66, P2];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const y0 = cuts[i]!,
      y1 = cuts[i + 1]!;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x0 = sx * spread(y0), z0 = sz * spread(y0), x1 = sx * spread(y1), z1 = sz * spread(y1);
        prism(g, x0, y0, z0, girth(y0), girth(y0), x1, y1, z1, girth(y1), girth(y1), IRON);
        lattice(x0, z0, girth(y0), y0, x1, z1, girth(y1), y1);
      }
    // A girdle at each cut above the arches, tying the four legs.
    if (y0 > P1 && y0 < P2) {
      const s = spread(y0);
      for (const sgn of [-1, 1]) g.box(0, y0 - 0.02, sgn * s, s * 2, 0.04, 0.035, IRON_DARK).box(sgn * s, y0 - 0.02, 0, 0.035, 0.04, s * 2, IRON_DARK);
    }
  }
  // The four great arches under the first platform: a round hoop from leg to leg, and a lattice band over it.
  const hoop = 12,
    r = 0.47,
    cy = 0.44,
    off = spread(0.66) + 0.02;
  for (const px of [false, true])
    for (const sgn of [-1, 1])
      for (let k = 0; k < hoop; k++) {
        const a0 = (k / hoop) * Math.PI,
          a1 = ((k + 1) / hoop) * Math.PI,
          u = (Math.cos(a0) + Math.cos(a1)) * 0.5 * r,
          y = cy + (Math.sin(a0) + Math.sin(a1)) * 0.5 * r,
          len = Math.hypot(Math.cos(a0) - Math.cos(a1), Math.sin(a0) - Math.sin(a1)) * r + 0.02;
        const tilt = (a0 + a1) / 2 - Math.PI / 2;
        g.push();
        if (px) g.at(sgn * off, y, u).rotX(-tilt).box(0, -0.03, 0, 0.06, 0.06, len, IRON_PALE, true);
        else g.at(u, y, sgn * off).rotZ(tilt).box(0, -0.03, 0, len, 0.06, 0.06, IRON_PALE, true);
        g.pop();
      }
  // First platform: the deck, a gallery band with a row of small arches, and a rail.
  g.box(0, P1 - 0.11, 0, 1.06, 0.07, 1.06, IRON_DARK, true);
  g.box(0, P1 - 0.04, 0, 1.2, 0.05, 1.2, IRON, true, IRON_PALE);
  g.box(0, P1 + 0.01, 0, 1.12, 0.09, 1.12, IRON_PALE, false, IRON);
  for (const px of [false, true]) for (let k = 0; k < 9; k++) band(g, px, 0.56, -0.5 + k * 0.118 + 0.02, -0.5 + k * 0.118 + 0.085, P1 + 0.025, P1 + 0.085, IRON_DARK);
  // Second platform.
  g.box(0, P2 - 0.05, 0, 0.66, 0.05, 0.66, IRON, true, IRON_PALE).box(0, P2, 0, 0.6, 0.07, 0.6, IRON_PALE, false, IRON);
  for (const px of [false, true]) for (let k = 0; k < 5; k++) band(g, px, 0.3, -0.26 + k * 0.11, -0.26 + k * 0.11 + 0.07, P2 + 0.015, P2 + 0.06, IRON_DARK);
  // The shaft: one tapering lattice, crossed all the way up.
  const shaft = [[P2 + 0.07, 0.4], [2.4, 0.3], [2.76, 0.23], [3.1, 0.17], [P3, 0.12]] as const;
  for (let i = 0; i + 1 < shaft.length; i++) {
    const [y0, w0] = shaft[i]!,
      [y1, w1] = shaft[i + 1]!;
    prism(g, 0, y0, 0, w0, w0, 0, y1, 0, w1, w1, IRON);
    lattice(0, 0, w0, y0, 0, 0, w1, y1);
    g.box(0, y1 - 0.015, 0, w1 + 0.03, 0.03, w1 + 0.03, IRON_DARK);
  }
  // Third platform, the cabin, the lantern and the mast.
  g.box(0, P3, 0, 0.24, 0.045, 0.24, IRON_PALE, true).box(0, P3 + 0.045, 0, 0.15, 0.13, 0.15, IRON);
  for (const px of [false, true]) band(g, px, 0.075, -0.05, 0.05, P3 + 0.075, P3 + 0.14, IRON_DARK);
  g.box(0, P3 + 0.175, 0, 0.19, 0.03, 0.19, IRON_PALE).cyl(0, P3 + 0.205, 0, 0.055, 0.05, 0.1, IRON, 6);
  g.dome(0, P3 + 0.305, 0, 0.06, IRON_PALE, 6, 3, 0.9).cyl(0, P3 + 0.35, 0, 0.012, 0.005, 0.34, IRON_DARK, 4);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

/** How far above the bottom of the screen the roofs meet the sky: clear of the interface's bars (`--foot`). */
const HORIZON = 'calc(var(--foot, 90px) + 7vmin)';
/** A far line of roofs: mansards, chimney stacks and a few plain domes, all one flat tone. */
const ROOFS = svgUrl(
  `<path d='M0,40 V30 L4,24 H22 L26,30 V27 H30 V22 H33 V27 H40 L43,21 H60 L63,27 H70 V25 Q78,10 86,25 H92 V29 L96,23 H118 L121,29 H128 V24 H131 V20 H134 V24 H140 L144,19 H166 L170,26 H180 V28 L184,22 H200 L203,28 H210 V23 H213 V26 H222 Q229,14 236,26 H244 L248,21 H268 L272,28 H282 V24 H285 V28 H300 V40 Z' fill='${mixHex(ZINC, LIMESTONE, 0.5)}'/>`,
  300,
  40,
);
/** One tile of mist for the foot of the screen: a soft crest that meets itself at the tile's edge. */
const MIST = svgUrl(`<path d='M0,6 C14,6 16,2 28,2 S42,6 50,6 S66,2 78,2 S92,6 100,6 V40 H0 Z' fill='${WHITE}'/>`, 100, 40);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(245,232,214,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the travelling barge to go the length of its lane and come back. */
const BARGE_PERIOD = 150;
/** How many towers can be under the curtain at once. */
const DRAPES = 24;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();

  // The flood: one sheet of shallow water per quay tile, lying in wait until the river comes up.
  const quay = map.tiles.filter((t) => t.tide);
  const lap = mixHex(SEINE, FOAM, 0.6);
  const sheet = (road: boolean): THREE.InstancedMesh => {
    const fg = new Geo();
    fg.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], SEINE, true);
    // Two pale wavelets and a fleck of foam on every sheet: a shape, so that flooded ground is not told by colour alone.
    for (const [x, z, len] of [[-0.12, -0.22, 0.4], [0.12, 0.24, 0.32]] as const)
      fg.box(x, 0.003, z, len, 0.003, 0.03, lap).box(x - len * 0.34, 0.003, z + 0.05, len * 0.3, 0.003, 0.026, lap).box(x + len * 0.34, 0.003, z + 0.05, len * 0.3, 0.003, 0.026, lap);
    fg.disc(0.3, 0.004, -0.3, 0.04, FOAM, 6);
    const m = new THREE.InstancedMesh(
      fg.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: road ? 0.5 : 0.84, depthWrite: false }),
      Math.max(1, quay.length),
    );
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = 2;
    group.add(m);
    return m;
  };
  const flood = sheet(false),
    ford = sheet(true);

  // The flood mark on the quay wall: a gilt float on a staff at the landing, which the river lifts.
  const gauge = new Geo();
  gauge.box(0, 0, 0, 0.05, 0.9, 0.05, WHITE).box(0, 0.6, 0, 0.16, 0.03, 0.06, AWNING);
  for (let i = 0; i < 4; i++) gauge.box(0, 0.12 + i * 0.16, 0.027, 0.052, 0.02, 0.004, SHADOW);
  const staff = new THREE.Mesh(gauge.build(), mat);
  const fg = new Geo();
  fg.cyl(0, 0, 0, 0.1, 0.1, 0.07, GILT, 8).cyl(0, 0.07, 0, 0.07, 0.05, 0.03, shiftHex(GILT, -0.1), 8);
  const float = new THREE.Mesh(fg.build(), mat);
  const landing = def.map.scenery.find((s) => s.type === 'landing');
  if (landing) {
    staff.position.set(landing.x + 0.42, groundAt(landing.x, landing.z), landing.z - 0.36);
    float.position.copy(staff.position);
    group.add(staff, float);
  }

  // The barge that goes up and down the bend of the river.
  const bg = new Geo();
  bargeHull(bg, 1.5, false);
  const barge = new THREE.Mesh(bg.build(), mat);
  barge.name = 'barge';
  group.add(barge);

  // The curtain: a red swag over every tower it has stopped, for as long as it holds.
  const dg = new Geo();
  for (let i = 0; i < 5; i++) {
    const u = -0.32 + i * 0.16,
      drop = 0.16 + (i === 0 || i === 4 ? 0.2 : i === 2 ? 0 : 0.08);
    dg.box(u, -drop, 0, 0.16, drop, 0.05, i % 2 ? shiftHex(AWNING, -0.06) : AWNING);
  }
  dg.box(0, 0, 0, 0.86, 0.05, 0.07, GILT);
  for (const u of [-0.4, 0.4]) dg.sphere(u, -0.4, 0, 0.035, GILT, 5);
  const drapes = new THREE.InstancedMesh(dg.build(), mat, DRAPES);
  drapes.count = 0;
  drapes.frustumCulled = false;
  group.add(drapes);
  const held: { id: number; x: number; z: number; from: number; until: number }[] = [];

  const dummy = new THREE.Object3D();
  let level = 0;
  return (time, rawDt, events) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    for (const e of events) {
      if (e.type !== 'fx' || e.s !== 'curtained') continue;
      const at = held.find((h) => h.id === e.id);
      if (at) at.until = time + e.v;
      else if (held.length < DRAPES) held.push({ id: e.id, x: e.x, z: e.z, from: time, until: time + e.v });
    }

    // The view's own river follows the simulation's, eased, so that a flood cut short by the end of a wave drains
    // away instead of vanishing.
    const want = floodLevel(sim);
    level += (want - level) * (calm ? 1 : Math.min(1, dt * 3.2));
    if (Math.abs(want - level) < 0.002) level = want;
    if (level > 0.004) {
      let n = 0,
        r = 0;
      for (const t of quay) {
        const k = ease(level);
        const bob = calm ? 0 : Math.sin(time * 1.1 + t.x * 0.9 + t.z * 1.3) * 0.006;
        dummy.position.set(t.x, t.y + 0.015 + 0.06 * k + bob, t.z);
        dummy.rotation.set(0, ((t.x * 7 + t.z * 3) % 4) * (Math.PI / 2), 0);
        dummy.scale.set(0.3 + 0.7 * k, 1, 0.3 + 0.7 * k);
        dummy.updateMatrix();
        if (isPath(t)) ford.setMatrixAt(r++, dummy.matrix);
        else flood.setMatrixAt(n++, dummy.matrix);
      }
      flood.count = n;
      ford.count = r;
      flood.instanceMatrix.needsUpdate = true;
      ford.instanceMatrix.needsUpdate = true;
    } else if (flood.count || ford.count) flood.count = ford.count = 0;
    float.position.y = staff.position.y + 0.08 + 0.5 * ease(level);

    // ── the barge ──
    const [x0, z0, x1, z1] = BARGE_LANE;
    const p = calm ? 0.4 : ((time / BARGE_PERIOD) % 1) * 2,
      back = p >= 1,
      q = back ? p - 1 : p,
      f = back ? 1 - ease(q) : ease(q),
      turn = q > 0.93 ? ease((q - 0.93) / 0.07) * Math.PI : 0;
    barge.position.set(x0 + (x1 - x0) * f, WATER_Y + (calm ? 0 : Math.sin(time * 0.8) * 0.01), z0 + (z1 - z0) * f);
    barge.rotation.set(0, -(Math.atan2(z1 - z0, x1 - x0) + (back ? Math.PI : 0) + turn), 0);

    // ── the curtain ──
    let d = 0;
    for (let i = held.length - 1; i >= 0; i--) {
      const h = held[i]!;
      if (time >= h.until || !sim.tower(h.id)) {
        held.splice(i, 1);
        continue;
      }
      // It drops in a quarter of a second and is whisked up over the last quarter.
      const k = calm ? 1 : Math.min(ease((time - h.from) / 0.25), ease((h.until - time) / 0.25));
      const top = ctx.groundY(h.x, h.z) + 1.5;
      dummy.position.set(h.x, top + (1 - k) * 0.5, h.z);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.scale.set(1, 0.2 + 0.8 * k, 1);
      dummy.updateMatrix();
      drapes.setMatrixAt(d++, dummy.matrix);
    }
    drapes.count = d;
    drapes.instanceMatrix.needsUpdate = true;
  };
}

// The Seine starts to rise: a pale line runs along both lower quays.
registerFx('stageEventWarn:flood', (fx, ctx) => {
  for (const t of ctx.map.tiles) if (t.tide && (t.x + t.z) % 2 === 0) fx.ring(t.x, t.y + 0.02, t.z, 0.1, 0.62, 1.4, FOAM, 0.5, ((t.x * 3 + t.z) % 5) * 0.12);
});
// The balloon goes up: its sandbags burst on the road where it stood, and dust rises where it will come down.
registerFx('liftOff', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 14, TINT.sand, 2.2, 0.7, 0.9, K.chunk, 0.8);
  fx.ring(e.x, y, e.z, 0.2, 1.1, 0.6, TINT.sand, 0.5);
  fx.ring(e.x2, y, e.z2, 0.9, 0.3, e.v, AWNING, 0.45);
});
registerFx('touchDown', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 1.2, 0.6, TINT.dust, 0.55);
  fx.burst(e.x, y + 0.1, e.z, 10, TINT.dust, 1.6, 0.6, 0.8, K.mote, 0.6);
  ctx.kick(0.02);
});
// The curtain comes down: a red ring to the edge of its reach, and gilt dust off every tower it covers.
registerFx('curtain', (fx, ctx, e, y) => {
  const r = e.x2 || 6;
  fx.ring(e.x, y, e.z, 0.5, r, 0.9, AWNING, 0.6);
  fx.ring(e.x, y, e.z, 0.3, r * 0.7, 0.9, GILT, 0.4, 0.12);
  fx.burst(e.x, y + 1.4, e.z, 14, AWNING, 2.2, 0.8, 1, K.ribbon, 0.7);
  ctx.kick(0.03);
});
registerFx('curtainMissed', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 1.4, e.z, 8, AWNING, 1.4, 0.7, 0.8, K.ribbon, 1.2);
  fx.ring(e.x, y, e.z, 0.2, 0.9, 0.5, TINT.dust, 0.4);
});
registerFx('curtained', (fx, ctx, e) => {
  const top = ctx.towerTop(e.id);
  fx.burst(e.x, (Number.isNaN(top) ? ctx.groundY(e.x, e.z) + 1 : top) + 0.1, e.z, 6, GILT, 1.2, 0.6, 0.7, K.mote, 0.6);
});

export const paris: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Runaway Poodle: white, clipped, all ears and pompom tail.
    runner: { body: WHITE, trim: shiftHex(LIMESTONE, -0.1), prop: AWNING, head: -1, features: ['ears', 'snout', 'plumeTail'] },
    // Lead Hussar: a toy soldier in a dark coat and a tall hat, gilt at the trim.
    soldier: { body: def.palette.enemy, trim: AWNING, prop: GILT, head: 0, features: ['eyes'] },
    // Easel Bearer: a painter in a smock behind his canvas, under a flat cap.
    shieldbearer: { body: shiftHex(ZINC, -0.14), trim: shiftHex(def.palette.enemy, -0.05), prop: WHITE, head: 2, features: ['scarf'], slab: true, pale: AWNING },
    // Chimney Swift: a dark sickle of a bird.
    flyer: { body: '#3F4756', trim: shiftHex(ZINC, -0.05), prop: def.palette.enemy, head: -1, features: ['beak', 'tail'] },
    // Stray Caryatid: pale stone, with the slab of the balcony she has walked off with still on her head.
    brute: { body: shiftHex(LIMESTONE, -0.16), trim: ZINC_DARK, prop: STONE_DARK, head: 2, features: ['bands', 'eyes'], pale: def.palette.enemy },
  },
  eggs: {
    // A baguette, left lying across a bookstall.
    'paris.baguette': (g) => {
      const crust = mixHex(GILT, IRON, 0.25);
      g.push().rotY(0.5);
      g.box(0, 0, 0, 0.3, 0.05, 0.065, crust, true, shiftHex(crust, 0.1));
      for (const s of [-1, 1]) g.box(s * 0.165, 0.008, 0, 0.04, 0.036, 0.05, crust, true);
      for (const u of [-0.09, -0.02, 0.05, 0.12]) g.box(u, 0.05, 0, 0.02, 0.006, 0.05, WHITE);
      g.pop();
    },
    // One brass padlock, shackle up.
    'paris.padlock': (g) => {
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.13, 0.11, 0.05, GILT, true, shiftHex(GILT, 0.1));
      for (const s of [-1, 1]) g.box(s * 0.04, 0.11, 0, 0.022, 0.07, 0.022, ZINC_PALE);
      g.box(0, 0.17, 0, 0.102, 0.022, 0.022, ZINC_PALE);
      g.box(0, 0.035, 0.026, 0.025, 0.04, 0.004, SHADOW);
      g.pop();
    },
    // A fishing rod propped on the kerb, and on the end of its line one boot.
    'paris.boot': (g) => {
      g.push().rotY(Math.PI / 4);
      g.push().at(0, 0, -0.14).rotX(0.9).box(0, 0, 0, 0.028, 0.62, 0.028, BARK).pop();
      g.box(0, -0.06, 0.35, 0.008, 0.44, 0.008, WHITE);
      g.box(0, -0.2, 0.35, 0.08, 0.15, 0.08, SHADOW, true).box(0, -0.2, 0.41, 0.08, 0.06, 0.12, SHADOW, true).box(0, -0.065, 0.35, 0.095, 0.025, 0.095, AWNING);
      // A tin of bait and a folding stool, to show where he was sitting.
      g.cyl(-0.12, 0, -0.1, 0.035, 0.035, 0.05, GILT, 6).box(0.12, 0, -0.14, 0.11, 0.09, 0.09, CARRIAGE);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a pale high sun, and the far roofs of the city along the foot of the sky.
    { depth: 0, name: 'sun', css: `left:14%;top:10%;width:20vmin;height:20vmin;border-radius:50%;background:radial-gradient(${WHITE} 30%,rgba(245,232,214,0) 70%);opacity:.7` },
    {
      depth: 0,
      name: 'haze',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(ZINC, LIMESTONE, 0.62)},${mixHex(ZINC, LIMESTONE, 0.8)} 12vmin,${LIMESTONE});opacity:.55`,
    },
    { depth: 0, name: 'roofs', css: `left:-8%;bottom:${HORIZON};width:116%;height:8vmin;background:${ROOFS} 0 100%/72vmin 8vmin repeat-x;opacity:.4` },
    // Mid: long flat clouds that pass.
    { depth: 1, css: `left:56%;top:14%;width:46vmin;height:7vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 540 } },
    { depth: 1, css: `left:6%;top:30%;width:36vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 660 } },
    { depth: 1, css: `left:74%;top:42%;width:40vmin;height:6vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 760 } },
    // Near: a band of river mist over the far roofs.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 3vmin);width:120%;height:9vmin;background:linear-gradient(rgba(245,232,214,0),rgba(245,232,214,.6),rgba(245,232,214,0))`,
      motion: { kind: 'breathe', period: 16, amount: 0.35 },
    },
    // A nearer line of roofs, paler, that slides slowly by.
    {
      depth: 2,
      css: `left:-36vmin;bottom:calc(${HORIZON} - 5vmin);width:calc(100% + 72vmin);height:6vmin;background:${ROOFS} 0 100%/36vmin 6vmin repeat-x;opacity:.22`,
      motion: { kind: 'slide', period: 90, x: 36 },
    },
    // Front: the river mist along the foot of the screen, in slow soft crests.
    {
      depth: 3,
      css: `left:-44vmin;bottom:-2vmin;width:calc(100% + 88vmin);height:7vmin;background:${MIST} 0 0/44vmin 7vmin repeat-x;opacity:.5`,
      motion: [
        { kind: 'slide', period: 64, x: -44 },
        { kind: 'bob', period: 8, y: 0.4 },
      ],
    },
  ],
  /** The Champion as a painter of the quays: a blue smock, a red scarf, a flat cap, and a brush as long as a pike. */
  champion(g) {
    const smock = shiftHex(mixHex(ZINC, SEINE, 0.4), -0.08);
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, SHADOW).box(0.1, 0, 0, 0.13, 0.42, 0.15, SHADOW);
    g.box(0, 0.4, 0, 0.48, 0.52, 0.3, smock);
    g.box(0, 0.86, 0, 0.5, 0.07, 0.32, AWNING).box(0.12, 0.72, 0.15, 0.08, 0.16, 0.03, AWNING);
    g.box(-0.3, 0.5, 0, 0.12, 0.4, 0.14, smock).box(0.3, 0.5, 0, 0.12, 0.4, 0.14, smock);
    g.sphere(0, 1.08, 0, 0.15, shiftHex(POT, 0.2), 6);
    g.cyl(0, 1.17, 0, 0.2, 0.19, 0.05, SHADOW, 10).sphere(0, 1.23, 0, 0.025, SHADOW, 5);
    // The palette on the left arm, the brush in the right hand.
    g.cyl(-0.38, 0.56, 0.1, 0.14, 0.14, 0.02, BARK, 8);
    for (let i = 0; i < 3; i++) g.sphere(-0.42 + i * 0.05, 0.585, 0.12 + (i % 2) * 0.05, 0.022, [AWNING, GILT, SEINE][i]!, 4);
    g.box(0.34, 0.05, 0.12, 0.04, 1.36, 0.04, BARK).box(0.34, 1.41, 0.12, 0.06, 0.06, 0.06, ZINC_PALE).pyramid(0.34, 1.47, 0.12, 0.09, 0.2, 0.09, AWNING);
  },
  animate,
};
