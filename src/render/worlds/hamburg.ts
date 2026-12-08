import * as THREE from 'three';
import { hamburg as def } from '../../data/worlds/hamburg';
import type { Palette } from '../../data/types';
import { rainLevel } from '../../sim/events/hamburg';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { hummel } from '../bosses/hummel';
import { stoertebeker } from '../bosses/stoertebeker';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('hummel', hummel);
registerBoss('stoertebeker', stoertebeker);

/**
 * Hamburg on a grey day with the sun coming and going: red brick and copper-green roofs, pale stone and white plaster,
 * the grey-green of the harbour water and the blue of the Alster, white sails. What stands up is kept to the back and
 * the sides of the board (the hotel, the Michel, the Rathaus) and the Speicherstadt's warehouses stand behind Her on
 * their canal, so that the road is never long out of sight. Everything is a tint of the world's six hues, the lit
 * windows' warm light and the harbour's paint aside.
 */
const C = def.palette.colors;
const BRICK = C.brick!,
  HARBOUR = C.harbour!,
  ALSTER = C.alster!,
  COPPER = C.copper!,
  SAIL = C.sail!,
  SLATE = C.slate!;
const WHITE = shiftHex(SAIL, 0.02, 0.6);
const BRICK_DARK = shiftHex(BRICK, -0.09);
const BRICK_DEEP = mixHex(BRICK, SLATE, 0.35);
const STONE = mixHex(SAIL, '#C9B79A', 0.55);
const STONE_DARK = shiftHex(STONE, -0.08);
const GRANITE = mixHex(def.palette.cliff, SAIL, 0.25);
const IRON = mixHex(SLATE, '#202530', 0.4);
const GLASS = mixHex(ALSTER, SLATE, 0.45);
const PALE_GLASS = mixHex(ALSTER, SAIL, 0.62);
const COPPER_DARK = shiftHex(COPPER, -0.07);
const LEAF = mixHex(COPPER, '#4F7A45', 0.55);
const LEAF_DARK = shiftHex(LEAF, -0.07);
const LAWN = mixHex(LEAF, SAIL, 0.38);
const BARK = mixHex(SLATE, BRICK, 0.3);
const WOOD = mixHex(BRICK, '#6B4A2E', 0.6);
const CONCRETE = mixHex(def.palette.ground, SLATE, 0.18);
/** The warm light of a lit window on a grey afternoon. */
const LIGHT = '#FFE3A3';
/** The harbour's paint: the boxes on the far bank and the cranes. */
const BOXES = [BRICK, ALSTER, HARBOUR, COPPER, mixHex(BRICK, '#E0B040', 0.6), SLATE];

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her is drawn a little larger than life. */
const HER = 1.15;

/** Repeatable scatter: the city must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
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

/** Windows in a grid on a wall: `cols` across `w` and `rows` up `h`, starting at height `y0`. Some lit. */
function windows(g: Geo, px: boolean, at: number, u: number, y0: number, w: number, h: number, cols: number, rows: number, pw: number, ph: number, seed: number, lit = 0.3, glass = GLASS): void {
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cu = u - w / 2 + (c + 0.5) * (w / cols),
        cy = y0 + (r + 0.5) * (h / rows) - ph / 2;
      pane(g, px, at, cu, cy, pw, ph, rnd(seed * 31 + r * 7 + c * 3) < lit ? LIGHT : glass);
    }
}

/** A lime or a plane: a short trunk and a round crown in two greens. */
function tree(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.36 * k, BARK, 5);
  const lean = (rnd(seed) - 0.5) * 0.08;
  g.sphere(x + lean, y + 0.55 * k, z, 0.3 * k, rnd(seed + 3) > 0.5 ? LEAF : LEAF_DARK, 7);
  g.sphere(x + 0.1 * k, y + 0.72 * k, z + 0.06 * k, 0.2 * k, LEAF, 6);
}

/** A harbour lamp: a dark post and a pale lantern lit warm. */
function lamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.045, 0.03, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.016, 0.014, 0.58, IRON, 5);
  g.box(x, y + 0.6, z, 0.08, 0.1, 0.08, LIGHT).pyramid(x, y + 0.7, z, 0.11, 0.06, 0.11, IRON);
}

/** A boat in local space along x, bow at +x: a hull, a deck and whatever stands on it. */
function hull(g: Geo, len: number, beam: number, h: number, hex: string, deck: string): void {
  g.box(-0.05 * len, -0.06, 0, len * 0.86, h, beam, hex, true);
  g.push().at(len * 0.38, -0.06, 0).rotY(Math.PI / 4).box(0, 0, 0, beam * 0.7, h, beam * 0.7, hex, true).pop();
  g.box(-0.05 * len, h - 0.06, 0, len * 0.84, 0.02, beam - 0.02, deck);
}

// ───────────────────────────── the landmarks ─────────────────────────────

/**
 * The grand hotel by the park: a long, plain, pale block of seven storeys with a flat roof, row on row of windows
 * across its front, the top storey set back, and a glass canopy over the door. No name, sign or flag on it.
 */
function hotel(g: Geo, x: number, y: number, z: number): void {
  const wall = mixHex(SAIL, STONE, 0.45),
    shade = shiftHex(wall, -0.05),
    x0 = x - 1.4,
    x1 = x + 1.45,
    z0 = z - 0.4,
    z1 = z + 0.38,
    h = 1.2;
  g.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, STONE_DARK);
  g.box((x0 + x1) / 2, y + 0.14, (z0 + z1) / 2, x1 - x0, h - 0.14, z1 - z0, wall, false, shade);
  // The top storey, set back, and the flat roof's edge.
  g.box((x0 + x1) / 2, y + h, (z0 + z1) / 2 - 0.05, x1 - x0 - 0.2, 0.15, z1 - z0 - 0.16, shade, false, CONCRETE);
  g.box((x0 + x1) / 2, y + h - 0.02, (z0 + z1) / 2, x1 - x0 + 0.04, 0.03, z1 - z0 + 0.04, WHITE);
  // Six storeys of windows along the front, and along the end towards the road.
  windows(g, false, z1, (x0 + x1) / 2, y + 0.2, x1 - x0 - 0.1, h - 0.24, 14, 6, 0.1, 0.09, 11, 0.32);
  windows(g, true, x1, (z0 + z1) / 2, y + 0.2, z1 - z0 - 0.08, h - 0.24, 4, 6, 0.1, 0.09, 13, 0.32);
  windows(g, false, z1 - 0.08, (x0 + x1) / 2, y + h + 0.03, x1 - x0 - 0.3, 0.1, 12, 1, 0.12, 0.07, 17, 0.4, PALE_GLASS);
  // The door: a lit glass front under a thin canopy on two posts.
  pane(g, false, z1, x + 0.9, y + 0.02, 0.36, 0.14, LIGHT);
  g.box(x + 0.9, y + 0.17, z1 + 0.12, 0.5, 0.025, 0.26, WHITE);
  for (const s of [-1, 1]) g.cyl(x + 0.9 + s * 0.22, y, z1 + 0.22, 0.012, 0.012, 0.17, IRON, 4);
}

/** Dammtor station: a small hall of grey stone with an arched roof of glass and iron, by the park. */
function dammtor(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 0.88, 0.26, 0.76, STONE, false, STONE_DARK);
  for (let i = 0; i < 3; i++) pane(g, false, z + 0.38, x - 0.28 + i * 0.28, y + 0.06, 0.16, 0.14, i === 1 ? LIGHT : GLASS);
  // The arched roof along x: slices rising to the crown and falling again, iron ribs over the glass.
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI,
      a1 = ((i + 1) / n) * Math.PI;
    const z0 = z + Math.cos(a0) * 0.38,
      z1 = z + Math.cos(a1) * 0.38,
      y0 = y + 0.26 + Math.sin(a0) * 0.24,
      y1 = y + 0.26 + Math.sin(a1) * 0.24;
    g.quad([x - 0.44, y0, z0], [x + 0.44, y0, z0], [x + 0.44, y1, z1], [x - 0.44, y1, z1], i % 2 ? PALE_GLASS : GLASS);
  }
  for (const dx of [-0.42, -0.14, 0.14, 0.42])
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI,
        a1 = ((i + 1) / n) * Math.PI;
      g.quad([x + dx, y + 0.27 + Math.sin(a0) * 0.245, z + Math.cos(a0) * 0.385], [x + dx + 0.02, y + 0.27 + Math.sin(a0) * 0.245, z + Math.cos(a0) * 0.385], [x + dx + 0.02, y + 0.27 + Math.sin(a1) * 0.245, z + Math.cos(a1) * 0.385], [x + dx, y + 0.27 + Math.sin(a1) * 0.245, z + Math.cos(a1) * 0.385], IRON);
    }
  // The arched end towards the road: a half-round window in the gable.
  pane(g, true, x + 0.44, z, y + 0.27, 0.5, 0.16, GLASS);
}

/** A villa on the Alster's bank: white plaster, a dark hipped roof, lit windows. `v` picks which. */
function villa(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = [WHITE, mixHex(SAIL, STONE, 0.6), mixHex(SAIL, ALSTER, 0.15)][v % 3]!,
    h = [0.5, 0.42, 0.56][v % 3]!;
  g.box(x, y, z, 0.74, h, 0.7, wall, false, shiftHex(wall, -0.04));
  g.pyramid(x, y + h, z, 0.82, 0.3, 0.78, SLATE);
  windows(g, false, z + 0.35, x, y + 0.08, 0.6, h - 0.12, 3, 2, 0.1, 0.1, v + 40, 0.45);
  windows(g, true, x + 0.37, z, y + 0.08, 0.6, h - 0.12, 3, 2, 0.1, 0.1, v + 50, 0.45);
}

/** The pavilion on the Binnenalster's west bank: a low curved white café of glass under a thin flat roof. */
function pavilion(g: Geo, x: number, y: number, z: number): void {
  g.push().at(x, y, z).scale(0.6, 1, 1);
  g.cyl(0, 0, 0, 0.5, 0.5, 0.22, PALE_GLASS, 14, WHITE);
  g.cyl(0, 0.22, 0, 0.56, 0.56, 0.04, WHITE, 14);
  g.pop();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI;
    g.push().at(x, y, z).scale(0.6, 1, 1).rotY(a).box(0.505, 0.02, 0, 0.012, 0.18, 0.05, i % 2 ? LIGHT : GLASS).pop();
  }
}

/** A trading house on the Ballindamm, kept low: dark brick, a copper roof, lit offices. */
function kontor(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 0.62, 0.48, 1.5, BRICK_DEEP, false, shiftHex(BRICK_DEEP, -0.03));
  g.push().at(x, y + 0.48, z).rotY(Math.PI / 2).roof(0, 0, 0, 1.5, 0.16, 0.62, COPPER).pop();
  windows(g, true, x + 0.31, z, y + 0.06, 1.4, 0.38, 7, 3, 0.1, 0.07, 61, 0.4);
}

/**
 * The Michel: a brick church with a copper roof and, rising from its west end, its tall tower: a square brick shaft
 * with a clock face, then stages of pale stone and copper, an open lantern on columns, a green copper cupola and a
 * slim point. Architecture only: the point ends in a plain ball.
 */
function michel(g: Geo, x: number, y: number, z: number): void {
  // The nave: brick under a copper roof, tall round-headed windows.
  const nx = x + 0.15,
    nz = z + 0.25;
  g.box(nx, y, nz, 1.3, 0.62, 0.95, BRICK, false, BRICK_DARK);
  g.roof(nx, y + 0.62, nz, 1.36, 0.36, 1.0, COPPER);
  for (let i = 0; i < 4; i++) {
    pane(g, false, nz + 0.475, nx - 0.45 + i * 0.3, y + 0.14, 0.11, 0.36, i % 2 ? GLASS : mixHex(GLASS, SAIL, 0.25));
  }
  for (let i = 0; i < 3; i++) pane(g, true, nx + 0.65, nz - 0.3 + i * 0.3, y + 0.14, 0.11, 0.36, GLASS);
  // The tower at the west end of it, standing a little out to the south.
  const tx = x - 0.55,
    tz = z + 0.05;
  g.box(tx, y, tz, 0.46, 1.3, 0.46, BRICK, false, BRICK_DARK);
  for (const fy of [0.3, 0.75]) {
    pane(g, false, tz + 0.23, tx, y + fy, 0.1, 0.26, GLASS);
    pane(g, true, tx + 0.23, tz, y + fy, 0.1, 0.26, GLASS);
  }
  // The clock faces, with nothing written on them.
  g.push().at(tx, y + 1.12, tz + 0.235).rotX(Math.PI / 2).cyl(0, 0, 0, 0.08, 0.08, 0.01, STONE, 12, STONE).pop();
  g.push().at(tx + 0.235, y + 1.12, tz).rotZ(-Math.PI / 2).cyl(0, 0, 0, 0.08, 0.08, 0.01, STONE, 12, STONE).pop();
  g.box(tx, y + 1.3, tz, 0.5, 0.05, 0.5, STONE);
  // The stone stage, then the lantern on columns, the copper cupola and the slim point.
  g.cyl(tx, y + 1.35, tz, 0.22, 0.2, 0.26, STONE, 8, STONE_DARK);
  g.cyl(tx, y + 1.61, tz, 0.22, 0.22, 0.04, COPPER, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.cyl(tx + Math.cos(a) * 0.16, y + 1.65, tz - Math.sin(a) * 0.16, 0.022, 0.022, 0.24, STONE, 4);
  }
  g.cyl(tx, y + 1.65, tz, 0.1, 0.1, 0.24, LIGHT, 6);
  g.cyl(tx, y + 1.89, tz, 0.21, 0.19, 0.05, COPPER, 8);
  g.dome(tx, y + 1.94, tz, 0.19, COPPER, 8, 3, 1.1);
  g.cyl(tx, y + 2.12, tz, 0.07, 0.05, 0.12, COPPER_DARK, 6);
  g.cone(tx, y + 2.24, tz, 0.06, 0.36, COPPER, 6);
  g.sphere(tx, y + 2.6, tz, 0.035, STONE, 5);
}

/**
 * The Rathaus: a broad sandstone front to the square with a steep copper roof, rows of tall windows, pavilions at each
 * end, and in the middle the tall tower: a stone shaft with a clock, then a copper spire in stages.
 */
function rathaus(g: Geo, x: number, y: number, z: number): void {
  const fx = x + 0.88,
    w = 1.75,
    d = 1.7;
  g.box(x, y, z, d, 0.06, w + 0.06, GRANITE);
  g.box(x, y + 0.06, z, d - 0.1, 0.72, w, STONE, false, STONE_DARK);
  g.box(x, y + 0.76, z, d - 0.06, 0.04, w + 0.04, STONE_DARK);
  g.push().at(x, y + 0.8, z).rotY(Math.PI / 2).roof(0, 0, 0, w, 0.42, d - 0.1, COPPER).pop();
  // The end pavilions, each with its own steep copper cap.
  for (const s of [-1, 1]) {
    g.box(x + 0.5, y + 0.06, z + s * 0.72, 0.62, 0.84, 0.36, STONE, false, STONE_DARK);
    g.pyramid(x + 0.5, y + 0.9, z + s * 0.72, 0.66, 0.36, 0.4, COPPER);
  }
  // Two rows of tall windows along the front, and the arcade of doors at the foot of the tower.
  for (let i = 0; i < 9; i++) {
    const u = z - 0.8 + i * 0.2;
    if (Math.abs(u - z) < 0.2) continue;
    for (const fy of [0.16, 0.46]) pane(g, true, fx - 0.04, u, y + fy, 0.08, 0.2, rnd(i * 3 + fy * 10) < 0.35 ? LIGHT : GLASS);
  }
  for (let i = 0; i < 6; i++) for (const fy of [0.16, 0.46]) pane(g, false, z + w / 2, x - 0.6 + i * 0.22, y + fy, 0.08, 0.2, (i + (fy > 0.3 ? 1 : 0)) % 3 ? GLASS : LIGHT);
  // The tower, in the middle of the front.
  const tx = fx - 0.12;
  g.box(tx, y + 0.06, z, 0.4, 1.32, 0.4, STONE, false, STONE_DARK);
  for (let i = 0; i < 3; i++) pane(g, true, tx + 0.2, z - 0.1 + i * 0.1, y + 0.1, 0.06, 0.2, i === 1 ? LIGHT : IRON);
  g.push().at(tx + 0.205, y + 1.1, z).rotZ(-Math.PI / 2).cyl(0, 0, 0, 0.1, 0.1, 0.01, SAIL, 12, SAIL).pop();
  g.box(tx, y + 1.38, z, 0.44, 0.04, 0.44, STONE_DARK);
  g.pyramid(tx, y + 1.42, z, 0.42, 0.2, 0.42, COPPER);
  g.cyl(tx, y + 1.56, z, 0.11, 0.09, 0.16, COPPER_DARK, 8);
  g.cyl(tx, y + 1.72, z, 0.12, 0.12, 0.03, COPPER, 8);
  g.cone(tx, y + 1.75, z, 0.1, 0.46, COPPER, 8);
  g.sphere(tx, y + 2.22, z, 0.03, '#E3C15A', 5);
}

/** The Rathausmarkt: pale paving laid over the square and two tall lamps. */
function square(g: Geo, x: number, y: number, z: number): void {
  laid(g, y + 0.006, mixHex(def.palette.path, SAIL, 0.4), [x - 0.48, z - 0.95], [x + 0.48, z - 0.95], [x + 0.48, z + 0.95], [x - 0.48, z + 0.95]);
  for (let i = 0; i < 6; i++) laid(g, y + 0.009, mixHex(def.palette.path, SLATE, 0.15), [x - 0.48, z - 0.9 + i * 0.32], [x + 0.48, z - 0.9 + i * 0.32], [x + 0.48, z - 0.88 + i * 0.32], [x - 0.48, z - 0.88 + i * 0.32]);
  lamp(g, x + 0.2, y, z - 0.6);
  lamp(g, x + 0.2, y, z + 0.6);
}

/**
 * The Alster arcades: a row of white round arches on the Kleine Alster's bank, under a low white house with a copper
 * roof, and two swans on the water before them.
 */
function arcades(g: Geo, x: number, y: number, z: number): void {
  const ax = x + 0.24;
  g.box(x - 0.01, y, z, 0.56, 0.42, 0.56, WHITE, false, shiftHex(WHITE, -0.04));
  g.push().at(x, y + 0.42, z).rotY(Math.PI / 2).roof(0, 0, 0, 0.58, 0.12, 0.56, COPPER).pop();
  // The arches face the canal, to the east.
  for (let i = 0; i < 3; i++) {
    g.push().at(ax + 0.03, y, z - 0.18 + i * 0.18).rotY(Math.PI / 2).arch(0, 0, 0, 0.17, 0.26, 0.04, WHITE, 0.03).pop();
    pane(g, true, ax - 0.01, z - 0.18 + i * 0.18, y, 0.11, 0.18, mixHex(SLATE, LIGHT, 0.25));
  }
  windows(g, true, ax + 0.005, z, y + 0.29, 0.48, 0.1, 3, 1, 0.08, 0.08, 71, 0.5);
  // Two swans on the Kleine Alster.
  for (const [sx, sz] of [[x + 1.05, z - 0.1], [x + 1.55, z + 0.15]] as const) {
    const wy = groundAt(sx, sz) + WATER_Y;
    g.box(sx, wy, sz, 0.14, 0.05, 0.08, WHITE).cyl(sx + 0.06, wy + 0.05, sz, 0.012, 0.012, 0.08, WHITE, 4).box(sx + 0.075, wy + 0.13, sz, 0.035, 0.015, 0.015, '#E08A3A');
  }
}

/**
 * A Speicherstadt warehouse: dark red brick, four storeys of small windows in arched frames, a column of loading doors
 * with a hoist beam at the top, a steep copper roof, and a stepped gable with a little copper turret at the end.
 * `len` is its length along x.
 */
function speicher(g: Geo, x: number, y: number, z: number, len: number, seed: number): void {
  const d = 0.76,
    h = 0.95 + rnd(seed) * 0.15,
    x0 = x - len / 2,
    x1 = x + len / 2;
  g.box(x, y, z, len, 0.08, d + 0.02, BRICK_DEEP);
  g.box(x, y + 0.08, z, len, h - 0.08, d, BRICK, false, BRICK_DARK);
  // Bands of darker brick between the storeys.
  for (let f = 1; f < 4; f++) pane(g, false, z + d / 2, x, y + 0.08 + f * ((h - 0.08) / 4) - 0.01, len, 0.025, BRICK_DEEP, 0.004);
  for (let f = 1; f < 4; f++) pane(g, true, x1, z, y + 0.08 + f * ((h - 0.08) / 4) - 0.01, d, 0.025, BRICK_DEEP, 0.004);
  windows(g, false, z + d / 2, x, y + 0.1, len - 0.12, h - 0.14, Math.max(3, Math.round(len * 5)), 4, 0.06, 0.09, seed, 0.18, mixHex(SLATE, GLASS, 0.4));
  windows(g, true, x1, z, y + 0.1, d - 0.12, h - 0.14, 3, 4, 0.06, 0.09, seed + 5, 0.18, mixHex(SLATE, GLASS, 0.4));
  // The loading doors, one above the other, green, and the hoist beam over them.
  const lx = x0 + len * (0.3 + rnd(seed + 1) * 0.4);
  for (let f = 0; f < 4; f++) pane(g, false, z + d / 2, lx, y + 0.12 + f * ((h - 0.08) / 4), 0.11, 0.13, COPPER_DARK, 0.008);
  g.box(lx, y + h + 0.02, z + d / 2 + 0.06, 0.04, 0.04, 0.16, IRON);
  // The roof, copper green, and the stepped gable at the east end with its turret.
  g.roof(x - 0.06, y + h, z, len - 0.12, 0.3, d + 0.04, COPPER);
  for (let i = 0; i < 4; i++) g.box(x1 - 0.06, y + h + i * 0.08, z, 0.12, 0.08, d - i * 0.18, BRICK);
  g.box(x1 - 0.06, y + h + 0.32, z, 0.1, 0.06, 0.1, BRICK).pyramid(x1 - 0.06, y + h + 0.38, z, 0.12, 0.16, 0.12, COPPER);
  for (const s of [-1, 1]) g.pyramid(x0 + 0.08, y + h, z + s * (d / 2 - 0.06), 0.1, 0.18, 0.1, COPPER_DARK);
}

/** A HafenCity block: pale and new, a flat roof, long bands of glass. `v` picks which. */
function block(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = [WHITE, mixHex(SAIL, HARBOUR, 0.25), mixHex(SAIL, BRICK, 0.2)][v % 3]!,
    h = [0.62, 0.7, 0.55][v % 3]!;
  g.box(x, y, z, 0.8, h, 0.8, wall, false, shiftHex(wall, -0.04));
  for (let f = 0; f < 3; f++) {
    pane(g, false, z + 0.4, x, y + 0.08 + f * (h / 3.2), 0.7, h / 6, f % 2 ? PALE_GLASS : GLASS);
    pane(g, true, x + 0.4, z, y + 0.08 + f * (h / 3.2), 0.7, h / 6, f % 2 ? GLASS : PALE_GLASS);
  }
  g.box(x - 0.15, y + h, z - 0.15, 0.4, 0.06, 0.4, CONCRETE);
}

/**
 * The Landungsbrücken: a long hall of grey-green stone along the quay with copper domes, and a tower at each end, the
 * east one taller, with a clock and a water-level gauge. Kept low, for the road runs along in front of it.
 */
function landungsbruecken(g: Geo, x: number, y: number, z: number): void {
  const wall = mixHex(HARBOUR, STONE, 0.55),
    shade = shiftHex(wall, -0.05);
  g.box(x, y, z, 2.7, 0.42, 0.62, wall, false, shade);
  g.box(x, y + 0.42, z, 2.74, 0.03, 0.66, STONE);
  for (let i = 0; i < 3; i++) g.dome(x - 0.8 + i * 0.8, y + 0.45, z, 0.2, COPPER, 8, 3, 0.9);
  for (let i = 0; i < 8; i++) pane(g, false, z + 0.31, x - 1.2 + i * 0.34, y + 0.08, 0.14, 0.24, i % 3 ? GLASS : LIGHT);
  for (const [tx, h] of [[x - 1.2, 0.85], [x + 1.15, 1.05]] as const) {
    g.box(tx, y, z, 0.32, h, 0.32, wall, false, shade);
    g.pyramid(tx, y + h, z, 0.38, 0.32, 0.38, COPPER);
    g.push().at(tx, y + h - 0.16, z + 0.165).rotX(Math.PI / 2).cyl(0, 0, 0, 0.08, 0.08, 0.01, SAIL, 10, SAIL).pop();
  }
}

/** The old barque moored off the piers: a green hull with a white band, three bare masts with their yards. */
function barque(g: Geo, x: number, z: number): void {
  g.push().at(x, WATER_Y, z);
  hull(g, 1.5, 0.36, 0.2, mixHex(COPPER, SLATE, 0.45), WOOD);
  g.box(-0.08, 0.1, 0.181, 1.25, 0.035, 0.002, WHITE).box(-0.08, 0.1, -0.181, 1.25, 0.035, 0.002, WHITE);
  g.box(-0.08, -0.06, 0, 1.28, 0.05, 0.37, BRICK_DARK);
  g.box(-0.5, 0.16, 0, 0.3, 0.12, 0.24, WHITE);
  for (const [mx, mh] of [[-0.42, 1.0], [0.0, 1.15], [0.4, 1.0]] as const) {
    g.cyl(mx, 0.14, 0, 0.018, 0.012, mh, IRON, 4);
    for (const fy of [0.45, 0.7, 0.92]) if (fy * mh < mh - 0.05) g.box(mx, 0.14 + fy * mh, 0, 0.02, 0.016, 0.4 - fy * 0.22, IRON);
  }
  g.push().at(0.72, 0.16, 0).rotZ(-1.25).cyl(0, 0, 0, 0.014, 0.01, 0.45, IRON, 4).pop();
  g.pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** The park tiles that are laid with grass: the hill, the Alster's banks and the odd garden lower down. */
const GREEN = (t: Tile): boolean => t.type === 'SCENERY' && ((t.y >= 1 && !(t.x === 11 && t.z === 3) && !(t.z === 1 && t.x >= 7 && t.x <= 9)) || (t.x <= 3 && t.z >= 5 && t.z <= 10) || (t.z === 6 && (t.x === 9 || t.x === 10)));

const scenery: WorldArt['scenery'] = {
  /** The quays: brick along every edge of land at the water, and a dark line of wet stone at the water. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        pane(g, px, at, u, t.y - 0.08, 1, 0.08, t.y > 0.6 ? GRANITE : BRICK_DARK, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** The Landungsbrücken's pontoons: a long floating deck with bollards and a gangway up to the quay. */
  pontoons(g) {
    const y = WATER_Y + 0.04;
    g.box(2, y - 0.08, 13.05, 3.0, 0.12, 0.6, mixHex(HARBOUR, SLATE, 0.35), true, mixHex(HARBOUR, SAIL, 0.4));
    for (let i = 0; i < 6; i++) g.cyl(0.75 + i * 0.5, y + 0.04, 13.3, 0.035, 0.03, 0.08, IRON, 5);
    for (const gx of [1, 3]) {
      g.push().at(gx, y + 0.04, 12.62).rotX(-0.15).box(0, 0, 0, 0.18, 0.025, 0.3, CONCRETE).pop();
    }
    // A little ferry kiosk on the pontoon.
    g.box(2.5, y + 0.04, 13.05, 0.4, 0.22, 0.3, WHITE).box(2.5, y + 0.26, 13.05, 0.46, 0.03, 0.36, COPPER);
    pane(g, false, 13.2, 2.5, y + 0.1, 0.26, 0.1, LIGHT);
  },

  /**
   * The far bank: a concrete quay along the far edge of the river on its piles, stacks of boxes in the harbour's paint,
   * and the cranes leaning out over the water.
   */
  farBank(g) {
    const z = 14.3,
      top = 0;
    g.box(11, WATER_Y - 0.12, z, 13.2, top - WATER_Y + 0.12, 0.42, CONCRETE, true, mixHex(CONCRETE, SAIL, 0.25));
    pane(g, false, z + 0.21, 11, WATER_Y - 0.02, 13.2, 0.05, IRON, 0.004);
    for (let x = 5; x <= 17; x++) {
      const k = rnd(x * 5);
      if (k < 0.35) continue;
      const stack = 1 + Math.floor(rnd(x * 7) * 2);
      for (let s = 0; s < stack; s++) g.box(x + (rnd(x + s) - 0.5) * 0.3, top + s * 0.14, z + 0.06, 0.5, 0.14, 0.2, BOXES[Math.floor(rnd(x * 3 + s) * BOXES.length)]!);
    }
    for (const cx of [6, 9.5, 13, 16.5]) {
      const y = top,
        hex = cx % 2 ? mixHex(BRICK, '#E0B040', 0.6) : ALSTER;
      // Four legs on rails, the machine house, and the jib reaching back over the water.
      for (const [dx, dz] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]] as const) g.box(cx + dx, y, z + dz, 0.04, 0.55, 0.04, hex);
      g.box(cx, y + 0.55, z, 0.42, 0.06, 0.36, hex).box(cx, y + 0.61, z + 0.02, 0.24, 0.16, 0.2, hex);
      g.cyl(cx, y + 0.77, z, 0.02, 0.02, 0.35, hex, 4);
      g.push().at(cx, y + 0.75, z).rotX(-0.95).box(0, 0, 0, 0.035, 1.0, 0.035, hex).pop();
    }
  },

  /** Grass on the parks and the banks, and gravel walks across Planten un Blomen. */
  lawns(g) {
    for (const t of MAP.tiles) {
      if (!GREEN(t)) continue;
      laid(g, t.y + 0.005, LAWN, [t.x - 0.5, t.z - 0.5], [t.x + 0.5, t.z - 0.5], [t.x + 0.5, t.z + 0.5], [t.x - 0.5, t.z + 0.5]);
    }
  },

  tree(g, it, y) {
    tree(g, it.x, y, it.z, it.scale, Math.round(it.x * 7 + it.z * 13));
  },

  hotel(g, it, y) {
    hotel(g, it.x, y, it.z);
  },

  dammtor(g, it, y) {
    dammtor(g, it.x, y, it.z);
  },

  villa(g, it, y) {
    villa(g, it.x, y, it.z, it.n ?? 0);
  },

  pavilion(g, it, y) {
    pavilion(g, it.x, y, it.z);
  },

  kontor(g, it, y) {
    kontor(g, it.x, y, it.z);
  },

  michel(g, it, y) {
    michel(g, it.x, y, it.z);
  },

  rathaus(g, it, y) {
    rathaus(g, it.x, y, it.z);
  },

  square(g, it, y) {
    square(g, it.x, y, it.z);
  },

  arcades(g, it, y) {
    arcades(g, it.x, y, it.z);
  },

  speicher(g, it, y) {
    speicher(g, it.x, y, it.z, (it.n ?? 18) / 10, Math.round(it.x * 3 + it.z * 5));
  },

  /** A barge in the canal, moored: a low brick-red lighter with a grey cover over its load. */
  barge(g, it) {
    g.push().at(it.x, WATER_Y, it.z);
    hull(g, 0.8, 0.36, 0.1, BRICK_DARK, IRON);
    g.box(-0.05, 0.04, 0, 0.5, 0.08, 0.3, mixHex(HARBOUR, SLATE, 0.4));
    g.pop();
  },

  block(g, it, y) {
    block(g, it.x, y, it.z, it.n ?? 0);
  },

  lamp(g, it, y) {
    lamp(g, it.x, y, it.z);
  },

  landungsbruecken(g, it, y) {
    landungsbruecken(g, it.x, y, it.z);
  },

  barque(g, it) {
    barque(g, it.x, it.z);
  },

  /** Bollards and a stack of fish crates on the quay. */
  bollards(g, it, y) {
    for (const dx of [-0.3, 0.3]) g.cyl(it.x + dx, y, it.z + 0.3, 0.06, 0.05, 0.12, IRON, 6).cyl(it.x + dx, y + 0.12, it.z + 0.3, 0.075, 0.075, 0.025, IRON, 6);
    for (let i = 0; i < 3; i++) g.box(it.x - 0.1 + (i % 2) * 0.12, y + Math.floor(i / 2) * 0.08, it.z - 0.15, 0.2, 0.08, 0.16, WOOD);
  },

  /** A fish-roll stall on the quay: a little white kiosk under a striped awning. */
  stall(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.5, 0.36, 0.42, WHITE, false, shiftHex(WHITE, -0.04));
    pane(g, true, x + 0.25, z, y + 0.14, 0.32, 0.14, LIGHT);
    g.box(x + 0.27, y + 0.12, z, 0.06, 0.025, 0.38, WOOD);
    for (let i = 0; i < 5; i++) g.push().at(x + 0.34, y + 0.36, z - 0.2 + i * 0.1).rotZ(-0.45).box(0, 0, 0, 0.28, 0.02, 0.1, i % 2 ? WHITE : BRICK).pop();
    g.box(x, y + 0.36, z, 0.54, 0.04, 0.46, SLATE);
  },
};

// ───────────────────────────── the bridges ─────────────────────────────

/**
 * The bridges: a deck a full tile wide in the path's colour, thin and open, with no parapet. The Lombard bridge
 * stands on low stone arches over the Alster with a slim lamp at each corner; the Speicherstadt's bridge is a brick
 * deck on a green iron arch.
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
  const lombard = span.style === 'lombard';
  const edge = lombard ? GRANITE : BRICK_DARK;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.08, 0, 1, 0.08, 1, edge, pal.path);
  const under = Math.min(first.y, last.y) - 0.08,
    start = u0 - dir * 0.5;
  if (lombard) {
    // A low arch under each tile, and the piers between them standing in the water.
    for (const sd of [-0.44, 0.44])
      for (let i = 0; i < n; i++) {
        const segs = 6;
        for (let k = 0; k < segs; k++) {
          const v = (k + 0.5) / segs,
            drop = 0.26 * (2 * v - 1) ** 2;
          put(start + dir * (i + v), under - 0.05 - drop, sd, 1 / segs + 0.01, 0.05 + drop, 0.12, edge);
        }
      }
    for (let i = 0; i <= n; i++) put(start + dir * i, first.ground + WATER_Y - 0.05, 0, 0.16, under - first.ground - WATER_Y + 0.05, 0.96, GRANITE);
    // A slim lamp at each corner of the deck.
    for (const u of [start + dir * 0.1, start + dir * (n - 0.1)])
      for (const sd of [-0.47, 0.47]) {
        const x = ax ? u : c + sd,
          z = ax ? c + sd : u;
        g.cyl(x, first.y, z, 0.014, 0.012, 0.42, IRON, 4).box(x, first.y + 0.42, z, 0.06, 0.07, 0.06, LIGHT);
      }
  } else {
    // A green iron arch under the deck, springing from the canal walls.
    const segs = 8 * n;
    for (const sd of [-0.42, 0.42])
      for (let k = 0; k < segs; k++) {
        const v = (k + 0.5) / segs,
          drop = 0.3 * (2 * v - 1) ** 2;
        put(start + dir * v * n, under - 0.04 - drop, sd, n / segs + 0.01, 0.04, 0.06, COPPER_DARK);
      }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** The heights of the wave roof's crests and troughs along her length, west to east, over the top of the glass. */
const WAVE = [0.55, 0.14, 0.66, 0.2, 0.78, 0.28, 1.1];
/** The roof's height at `u` (0 west to 1 east) over the glass: smooth crests between the points of `WAVE`. */
const waveAt = (u: number): number => {
  const f = Math.min(WAVE.length - 1.0001, Math.max(0, u * (WAVE.length - 1))),
    i = Math.floor(f),
    k = (1 - Math.cos((f - i) * Math.PI)) / 2;
  return WAVE[i]! + (WAVE[i + 1]! - WAVE[i]!) * k;
};
/** Her glass: the river's grey-blue in it, paler towards the sky. */
const HER_GLASS = mixHex(ALSTER, SAIL, 0.42);
const HER_GLASS_SIDE = mixHex(HER_GLASS, SLATE, 0.16);

/**
 * Her: the Elbphilharmonie. A dark red-brick warehouse on the river's point, with rows of small dark windows; on its
 * roof the plaza, a dark band all round; and standing on that a taller body of glass, pale and sparkling with curved
 * panes, under a white roof that rises and falls along her length in crests and troughs, highest at the east end.
 * The road comes up the long stair to her door. Architecture only.
 */
function monument(g: Geo): void {
  g.push().scale(HER);
  // Her ground is a unit above the quay; `low` is the quay's level in her local units.
  const low = -groundAt(17, 12) / HER;
  const x0 = -0.72,
    x1 = 0.42,
    z0 = -0.7,
    z1 = 0.42,
    brick = 0.5,
    plaza = 0.1;
  // The warehouse, from the water to the plaza, with rows of small dark windows.
  g.box((x0 + x1) / 2, low, (z0 + z1) / 2, x1 - x0, brick - low, z1 - z0, BRICK_DEEP, false, BRICK_DARK);
  const rows = 8,
    span = brick - low - 0.12;
  for (let r = 0; r < rows; r++) {
    const y = low + 0.06 + (r * span) / rows;
    for (let c = 0; c < 6; c++) pane(g, false, z1, x0 + 0.1 + c * ((x1 - x0 - 0.2) / 5), y, 0.05, 0.06, r === 2 && c === 3 ? LIGHT : IRON, 0.004);
    for (let c = 0; c < 6; c++) pane(g, true, x1, z0 + 0.1 + c * ((z1 - z0 - 0.2) / 5), y, 0.05, 0.06, IRON, 0.004);
  }
  // The plaza: a dark band of shadow and glass all round, lit here and there.
  g.box((x0 + x1) / 2, brick, (z0 + z1) / 2, x1 - x0 - 0.04, plaza, z1 - z0 - 0.04, mixHex(SLATE, GLASS, 0.3));
  for (let i = 0; i < 5; i++) pane(g, false, z1 - 0.02, x0 + 0.15 + i * 0.22, brick + 0.02, 0.1, 0.06, LIGHT, 0.004);
  // The glass body, a little wider than the warehouse, its walls rising to the roof's wavy line.
  const gx0 = x0 - 0.04,
    gx1 = x1 + 0.04,
    gz0 = z0 - 0.04,
    gz1 = z1 + 0.04,
    base = brick + plaza,
    wall = 1.0;
  const n = 32;
  const xs = (i: number): number => gx0 + (i / n) * (gx1 - gx0);
  const top = (i: number): number => base + wall + waveAt(i / n);
  const edge = 0.07;
  for (let i = 0; i < n; i++) {
    const a = xs(i),
      b = xs(i + 1);
    // The front (screen-left) and the back, glass to the roofline.
    g.quad([a, base, gz1], [b, base, gz1], [b, top(i + 1), gz1], [a, top(i), gz1], HER_GLASS);
    g.quad([b, base, gz0], [a, base, gz0], [a, top(i), gz0], [b, top(i + 1), gz0], HER_GLASS);
    // The roof: a white sheet across her width, and its white edge standing proud of the glass.
    g.quad([a, top(i), gz1 + 0.03], [b, top(i + 1), gz1 + 0.03], [b, top(i + 1), gz0 - 0.03], [a, top(i), gz0 - 0.03], WHITE);
    g.quad([a, top(i) - edge, gz1 + 0.031], [b, top(i + 1) - edge, gz1 + 0.031], [b, top(i + 1), gz1 + 0.031], [a, top(i), gz1 + 0.031], WHITE);
  }
  // The east end (screen-right) up to the highest crest, and the west end.
  g.quad([gx1, base, gz1], [gx1, base, gz0], [gx1, top(n), gz0], [gx1, top(n), gz1], HER_GLASS_SIDE);
  g.quad([gx1 + 0.031, top(n) - edge, gz1 + 0.03], [gx1 + 0.031, top(n) - edge, gz0 - 0.03], [gx1 + 0.031, top(n), gz0 - 0.03], [gx1 + 0.031, top(n), gz1 + 0.03], WHITE);
  g.quad([gx0, base, gz0], [gx0, base, gz1], [gx0, top(0), gz1], [gx0, top(0), gz0], HER_GLASS);
  // The glass's floors: thin pale lines across both seen faces, under the roof.
  const roofAt = (x: number): number => base + wall + waveAt((x - gx0) / (gx1 - gx0));
  for (let f = 1; f <= 11; f++) {
    const y = base + f * 0.19;
    for (let i = 0; i < n; i++) {
      const a = xs(i),
        b = xs(i + 1);
      if (y > Math.min(top(i), top(i + 1)) - edge - 0.02) continue;
      g.quad([a, y, gz1 + 0.004], [b, y, gz1 + 0.004], [b, y + 0.018, gz1 + 0.004], [a, y + 0.018, gz1 + 0.004], mixHex(HER_GLASS, SAIL, 0.5));
    }
    if (y < top(n) - edge - 0.02) pane(g, true, gx1, (gz0 + gz1) / 2, y, gz1 - gz0, 0.018, mixHex(HER_GLASS_SIDE, SAIL, 0.4), 0.004);
  }
  // The curved panes that make the glass sparkle: white arcs, and a few lit rooms.
  for (let r = 0; r < 11; r++) {
    const y = base + 0.06 + r * 0.19;
    for (let c = 0; c < 11; c++) {
      const u = gx0 + 0.06 + c * ((gx1 - gx0 - 0.12) / 10);
      if (y + 0.1 > roofAt(u) - edge - 0.02) continue;
      const lit = rnd(r * 17 + c * 5) < 0.16;
      pane(g, false, gz1, u, y, 0.06, 0.08, lit ? LIGHT : WHITE, 0.006);
      if (!lit) pane(g, false, gz1, u, y + 0.02, 0.035, 0.05, HER_GLASS, 0.008);
    }
    for (let c = 0; c < 7; c++) {
      if (y + 0.1 > top(n) - edge - 0.02) continue;
      const u = gz0 + 0.08 + c * ((gz1 - gz0 - 0.16) / 6);
      const lit = rnd(r * 13 + c * 11) < 0.14;
      pane(g, true, gx1, u, y, 0.06, 0.08, lit ? LIGHT : WHITE, 0.006);
      if (!lit) pane(g, true, gx1, u, y + 0.02, 0.035, 0.05, HER_GLASS_SIDE, 0.008);
    }
  }
  // The door at the top of the stair: a lit arch in the warehouse's east wall.
  pane(g, true, x1, 0, 0.02, 0.2, 0.26, LIGHT, 0.006);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const FAR = mixHex(SKY1, '#3A4558', 0.3);
const NEAR = mixHex(SKY1, '#3A4558', 0.5);
/** The flat land round the city: a long low line of trees and roofs, and the tall thin television tower. */
const FLATLAND = svgUrl(
  `<path d='M0,60 V44 C30,42 50,40 80,41 C120,42 150,38 190,39 C230,40 260,42 300,41 L340,42 V60 Z' fill='${FAR}'/>` +
    `<path d='M206,41 V14 H208 V8 H204 V6 H214 V8 H210 V14 H212 V41 Z' fill='${FAR}'/>`,
  340,
  60,
);
/** The city's own skyline: roofs, slim spires and the harbour's cranes. */
const SKYLINE = svgUrl(
  `<g fill='${NEAR}'><path d='M0,60 V48 H16 V45 H34 V49 H52 V44 H68 V48 H84 V60 Z'/>` +
    `<path d='M84,60 V30 L87,14 L90,30 V60 Z M100,60 V34 L102,22 L104,34 V60 Z'/><path d='M104,60 V47 H130 V44 H150 V48 H170 V60 Z'/>` +
    `<path d='M170,60 V40 H176 V20 H178 L196,26 V28 H178 V40 H184 V60 Z'/><path d='M184,60 V46 H206 V43 H230 V47 H246 V60 Z'/>` +
    `<path d='M246,60 V36 H250 V18 H252 L270,24 V26 H252 V36 H256 V60 Z'/><path d='M256,60 V48 H290 V44 H316 V49 H340 V60 Z'/></g>`,
  340,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY1, SKY2, 0.4)},rgba(175,192,203,0))`;
const GREY = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY0, SKY1, 0.4)},rgba(110,138,163,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the harbour ferry to go from one end of its run to the other, stops included. */
const FERRY_TRIP = 30;
/** Where the white sails tack to and fro on the Außenalster: [x from, x to, z, seconds a leg]. */
const SAILS: [number, number, number, number][] = [
  [14.2, 20.6, 0.4, 46],
  [20.2, 14.8, 1.3, 58],
  [15.5, 19.8, 2.1, 52],
];
/** The fountain in the Binnenalster. */
const FOUNTAIN = { x: 15.5, z: 4.6 };

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();

  // The harbour ferry, to and fro on the Elbe between the piers and the point.
  const fg = new Geo();
  hull(fg, 0.9, 0.34, 0.16, WHITE, mixHex(HARBOUR, SAIL, 0.4));
  fg.box(-0.05, 0.1, 0, 0.5, 0.18, 0.28, WHITE).box(-0.05, 0.28, 0, 0.54, 0.03, 0.32, ALSTER);
  for (let i = 0; i < 4; i++) pane(fg, false, 0.141, -0.25 + i * 0.13, 0.15, 0.08, 0.08, LIGHT);
  fg.cyl(0.12, 0.3, 0, 0.035, 0.035, 0.1, BRICK, 6, SLATE);
  const ferry = new THREE.Mesh(fg.build(), mat);
  ferry.name = 'ferry';
  group.add(ferry);
  const riverY = ctx.groundY(10, 13) + WATER_Y;

  // White sails on the Außenalster.
  const sails = SAILS.map(([, , , ], i) => {
    const sg = new Geo();
    hull(sg, 0.36, 0.14, 0.06, WHITE, WOOD);
    sg.cyl(0, 0.02, 0, 0.01, 0.008, 0.46, IRON, 4);
    sg.tri(0.01, 0.06, 0, 0.01, 0.46, 0, 0.2, 0.06, 0, WHITE).tri(0.01, 0.06, 0, 0.2, 0.06, 0, 0.01, 0.46, 0, WHITE);
    sg.tri(-0.01, 0.1, 0, -0.01, 0.38, 0, -0.13, 0.1, 0, i % 2 ? SAIL : mixHex(SAIL, ALSTER, 0.2)).tri(-0.01, 0.1, 0, -0.13, 0.1, 0, -0.01, 0.38, 0, SAIL);
    const m = new THREE.Mesh(sg.build(), mat);
    m.name = `sail${i}`;
    group.add(m);
    return m;
  });
  const lakeY = ctx.groundY(16, 1) + WATER_Y;

  // The fountain: a tall white jet that rises and settles slowly.
  const jg = new Geo();
  jg.cone(0, 0, 0, 0.09, 1, WHITE, 8);
  jg.dome(0, 0, 0, 0.18, mixHex(SAIL, ALSTER, 0.3), 8, 2, 0.4);
  const jetMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false });
  const jet = new THREE.Mesh(jg.build(), jetMat);
  jet.name = 'fountain';
  jet.position.set(FOUNTAIN.x, ctx.groundY(FOUNTAIN.x, FOUNTAIN.z) + WATER_Y, FOUNTAIN.z);
  group.add(jet);

  // Drizzle while it rains: a box of thin slanting streaks over the whole island, drawn thicker as the shower comes on.
  const DROPS = 420;
  const dg = new Geo();
  dg.box(0, 0, 0, 0.028, 0.38, 0.028, mixHex(SAIL, ALSTER, 0.3));
  const dropMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const drops = new THREE.InstancedMesh(dg.build(), dropMat, DROPS);
  drops.name = 'drizzle';
  drops.frustumCulled = false;
  drops.visible = false;
  group.add(drops);
  const seeds = Array.from({ length: DROPS }, (_, i) => [rnd(i * 3 + 1) * 26 - 1, rnd(i * 7 + 2) * 17 - 1, rnd(i * 11 + 3), 0.9 + rnd(i * 13) * 0.4] as const);

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the ferry ──
    const u = calm ? 0.3 : (time / FERRY_TRIP) % 2,
      leg = u > 1 ? 2 - u : u,
      t = ease(Math.min(1, Math.max(0, (leg - 0.1) / 0.8)));
    ferry.position.set(4.5 + t * 10, riverY, 13.1 + Math.sin(t * Math.PI) * 0.15);
    ferry.rotation.y = u > 1 ? Math.PI : 0;

    // ── the sails ──
    sails.forEach((m, i) => {
      const [a, b, z, period] = SAILS[i]!;
      const p = calm ? 0.5 : (time / period + i * 0.37) % 2,
        l = p > 1 ? 2 - p : p,
        s = ease(l);
      m.position.set(a + (b - a) * s, lakeY, z + Math.sin(time * 0.3 + i) * (calm ? 0 : 0.08));
      m.rotation.y = (p > 1 ? Math.PI : 0) + (b < a ? Math.PI : 0);
      m.rotation.x = calm ? 0 : Math.sin(time * 0.7 + i * 2) * 0.05;
    });

    // ── the fountain ──
    jet.scale.set(1, calm ? 0.9 : 0.75 + 0.2 * Math.sin(time * 0.5), 1);

    // ── the drizzle ──
    const want = rainLevel(sim);
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 2));
    if (Math.abs(want - level) < 0.004) level = want;
    drops.visible = level > 0.01;
    dropMat.opacity = Math.min(0.7, level * 0.7);
    if (drops.visible) {
      seeds.forEach(([sx, sz, phase, speed], i) => {
        const fall = calm ? phase : (phase + time * speed * 0.6) % 1;
        dummy.position.set(sx - fall * 0.4, 3.4 * (1 - fall), sz - fall * 0.2);
        dummy.rotation.set(0.12, 0, 0.12);
        dummy.scale.setScalar(i < DROPS * Math.max(0.2, level) ? 1 : 0);
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
    }
  };
}

// The Hummel swings a bucket: water on an arc from him to each tower it soaks, and a splash where it lands.
registerFx('bucket', (fx, ctx, e) => {
  const y0 = ctx.groundY(e.x, e.z),
    y1 = ctx.groundY(e.x2, e.z2);
  fx.during(0.5, -1, e.x, e.z, (f, _c, _px, _gy, _pz, u) => {
    const x = e.x + (e.x2 - e.x) * u,
      z = e.z + (e.z2 - e.z) * u,
      y = y0 + (y1 - y0) * u + 0.9 + Math.sin(u * Math.PI) * 0.7;
    f.card(FX.orb, x, y, z, 0.12, PALE_GLASS);
  });
  fx.burst(e.x2, y1 + 0.7, e.z2, 10, PALE_GLASS, 1.1, 0.6, 0.6, K.drop, 0.6);
  fx.ring(e.x2, y1 + 0.02, e.z2, 0.2, 0.8, 0.8, ALSTER, 0.5, 0.4);
});
registerFx('douse', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2, 0.8, ALSTER, 0.35);
});
// He shouts back and stomps off: a puff of dust and a ring in the brick's red.
registerFx('morsMors', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 10, STONE, 1.2, 0.6, 0.7, K.chunk, 0.6);
  fx.ring(e.x, y, e.z, 0.3, 1.2, 0.7, BRICK, 0.5);
});
// Down in one: foam and a gilt glint rising off him as the tankard empties.
registerFx('downInOne', (fx, _ctx, e, y) => {
  fx.rise(e.x, y + 1.6, e.z, 10, WHITE, 0.4, 1.0, 1.2);
  fx.ring(e.x, y, e.z, 0.3, 1.1, 1.0, '#E3C15A', 0.45);
});
// An equal share: coins lifting off the road towards him.
registerFx('plunder', (fx, _ctx, e, y) => {
  if (e.v <= 0) return;
  fx.burst(e.x, y + 0.8, e.z, 12, '#E3C15A', 0.9, 0.9, 0.7, K.coin, 0.9);
  fx.ring(e.x, y, e.z, 0.6, 0.2, 0.8, '#E3C15A', 0.5);
});
// The walk: slow rings round him for as long as it lasts, and one round each crewman spared.
registerFx('lastWalk', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.4, 1.6, 1.4, i % 2 ? WHITE : BRICK, 0.45, i * (e.v / 3));
});
registerFx('spared', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.15, 0.6, 0.7, WHITE, 0.55);
  fx.rise(e.x, y + 0.3, e.z, 5, LAWN, 0.2, 0.6, 0.8);
});
// Drizzle: the cloud comes over Her, then it rains everywhere.
registerFx('stageEventWarn:drizzle', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.8, 1.3, i % 2 ? SAIL : ALSTER, 0.5, i * 0.6);
});
registerFx('stageEvent:drizzle', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = 3; i < road.length; i += 7) fx.ring(road[i]!.x, road[i]!.y, road[i]!.z, 0.15, 0.7, 0.9, PALE_GLASS, 0.5, (i % 5) * 0.1);
});
registerFx('drizzleStops', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.4, 0.3, 0.7, SAIL, 0.4);
});

export const hamburg: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Harbour Rat: grey, a long snout, round ears and a long tail.
    runner: { body: '#7D8288', trim: '#C7A39A', prop: SLATE, head: -1, features: ['snout', 'ears', 'tail'], pale: IRON },
    // Docker: a navy peaked cap and a striped shirt.
    soldier: { body: '#3D4F6E', trim: SAIL, prop: WOOD, head: 1, features: ['eyes'], pale: WHITE },
    // Fish Wife: a green apron and a headscarf, behind a fish crate the width of a stall.
    shieldbearer: { body: HARBOUR, trim: SAIL, prop: WOOD, head: 2, features: ['eyes', 'scarf'], slab: true },
    // Fish-Roll Gull: white and grey with a yellow beak.
    flyer: { body: '#E8ECF0', trim: '#9AA3AE', prop: '#E3B23C', head: 0, features: ['beak', 'tail'], pale: IRON },
    // Walrus: heavy and brown with whiskers and two long tusks.
    brute: { body: '#8C6F5C', trim: '#6E5546', prop: BARK, head: -1, features: ['snout', 'tusks'], pale: SAIL },
  },
  eggs: {
    // A fish roll: a crusty roll, pink herring, white onion rings and a gherkin.
    'hamburg.fischbroetchen': (g) => {
      const crust = mixHex('#D9A15A', BRICK, 0.15);
      g.push().rotY(0.4);
      g.dome(0, 0, 0, 0.13, crust, 8, 2, 0.45).box(0, 0.05, 0, 0.22, 0.03, 0.1, '#E7A2A0').box(0, 0.08, 0, 0.2, 0.02, 0.08, '#E7A2A0');
      g.cyl(0.04, 0.095, 0, 0.035, 0.035, 0.01, WHITE, 8).cyl(-0.05, 0.095, 0.01, 0.03, 0.03, 0.01, WHITE, 8);
      g.box(0, 0.1, 0.03, 0.12, 0.025, 0.03, LEAF_DARK);
      g.push().at(0, 0.11, 0).dome(0, 0, 0, 0.12, crust, 8, 2, 0.4).pop();
      g.pop();
    },
    // A sailor's cap: navy, a black band and a short shiny peak.
    'hamburg.cap': (g) => {
      g.cyl(0, 0, 0, 0.13, 0.14, 0.08, '#2D3A55', 12, '#33425F').cyl(0, 0, 0, 0.132, 0.132, 0.03, '#15181F', 12);
      g.push().at(0.12, 0.02, 0).rotZ(-0.2).box(0, 0, 0, 0.1, 0.015, 0.2, '#15181F').pop();
      g.box(0.1, 0.035, 0, 0.012, 0.012, 0.16, '#E3C15A');
    },
    // A brass room key on a red tassel.
    'hamburg.roomKey': (g) => {
      const brass = '#D4AE4C';
      g.push().rotY(0.5);
      g.cyl(-0.09, 0, 0, 0.06, 0.06, 0.02, brass, 10).cyl(-0.09, 0.002, 0, 0.03, 0.03, 0.02, def.palette.ground, 8);
      g.box(0.04, 0, 0, 0.2, 0.02, 0.025, brass).box(0.12, 0, 0.03, 0.02, 0.02, 0.05, brass).box(0.08, 0, 0.025, 0.02, 0.02, 0.04, brass);
      g.box(-0.18, 0, 0, 0.06, 0.02, 0.02, BRICK).cone(-0.24, 0, 0, 0.035, 0.08, BRICK, 6);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a pale sun that comes and goes, the flat land round the city and the television tower.
    {
      depth: 0, name: 'sun', css: `left:66%;top:16%;width:22vmin;height:22vmin;border-radius:50%;background:radial-gradient(#FFF4DA 20%,rgba(233,227,211,.55) 42%,rgba(233,227,211,0) 70%);opacity:.75`,
      motion: { kind: 'breathe', period: 26, amount: 0.5 },
    },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SKY1, 0.4)},${mixHex(SAIL, SKY1, 0.4)} 10vmin,${mixHex(SAIL, SKY1, 0.25)});opacity:.7`,
    },
    { depth: 0, name: 'flatland', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:14vmin;background:${FLATLAND} 0 100%/80vmin 14vmin repeat-x;opacity:.7` },
    // Mid: the city's skyline with the cranes, and big soft clouds going over.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:9vmin;background:${SKYLINE} 0 100%/60vmin 9vmin repeat-x;opacity:.45` },
    { depth: 1, css: `left:30%;top:8%;width:60vmin;height:14vmin;${GREY};opacity:.65`, motion: { kind: 'cross', period: 420 } },
    { depth: 1, css: `left:2%;top:22%;width:46vmin;height:10vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:70%;top:30%;width:40vmin;height:9vmin;${GREY};opacity:.5`, motion: { kind: 'cross', period: 480 } },
    // Near: low cloud along the river.
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 4vmin);width:64vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 380 } },
    { depth: 2, css: `left:40%;bottom:calc(${HORIZON} + 10vmin);width:42vmin;height:5vmin;${CLOUD};opacity:.4`, motion: { kind: 'cross', period: 440 } },
    {
      depth: 2,
      name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:12vmin;background:linear-gradient(rgba(233,227,211,0),rgba(243,241,234,.5),rgba(233,227,211,0))`,
      motion: { kind: 'breathe', period: 22, amount: 0.3 },
    },
    // Front: a fine drizzle, blown a little off the river. Tile heights divide the slide so the loop never shows.
    {
      depth: 3,
      name: 'drizzle',
      css:
        `left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:10deg;opacity:.4;background-image:radial-gradient(ellipse .5px 2.6px,${WHITE} 60%,transparent 100%),radial-gradient(ellipse .45px 2.2px,${mixHex(SAIL, SKY1, 0.5)} 60%,transparent 100%),radial-gradient(ellipse .4px 1.8px,${WHITE} 60%,transparent 100%);` +
        'background-size:31vmin 48vmin,23vmin 24vmin,17vmin 16vmin;background-position:4vmin 7vmin,13vmin 15vmin,8vmin 3vmin',
      motion: { kind: 'slide', period: 32, y: 48 },
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:30%;background:linear-gradient(${SKY0},rgba(110,138,163,0));opacity:.5` },
  ],
  /** The Champion dressed for the weather: a yellow oilskin and sou'wester, navy trousers and sea boots. */
  champion(g) {
    const oil = '#E8B83A',
      oilDark = shiftHex(oil, -0.08);
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.13, 0.44, 0.15, '#2D3A55').box(s, 0, 0.02, 0.15, 0.16, 0.2, IRON);
    g.box(0, 0.4, 0, 0.5, 0.56, 0.3, oil, false, oilDark);
    for (let i = 0; i < 4; i++) g.box(0, 0.48 + i * 0.11, 0.152, 0.04, 0.04, 0.004, IRON);
    g.box(-0.31, 0.5, 0, 0.13, 0.44, 0.15, oil).box(0.31, 0.5, 0, 0.13, 0.44, 0.15, oil);
    g.sphere(0, 1.08, 0, 0.15, mixHex(SAIL, '#D9A87A', 0.45), 6);
    // The sou'wester: a round crown and a brim that is long at the back.
    g.dome(0, 1.14, 0, 0.16, oil, 8, 3, 0.9);
    g.cyl(0, 1.12, -0.04, 0.25, 0.25, 0.025, oilDark, 10);
  },
  animate,
};
