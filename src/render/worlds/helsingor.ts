import * as THREE from 'three';
import { DUES, TOLL_BAR, helsingor as def } from '../../data/worlds/helsingor';
import type { Palette } from '../../data/types';
import { barLevel } from '../../sim/events/helsingor';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { battlementGhost } from '../bosses/battlementGhost';
import { holgerDanske } from '../bosses/holgerDanske';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl, swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('battlementGhost', battlementGhost);
registerBoss('holgerDanske', holgerDanske);

/**
 * Helsingør on a bright breezy afternoon: pale sandstone and green copper at the castle, low merchant houses in ochre
 * and harbour red with red tiled roofs, grey cobbles, the grey-blue Sound and white sails on it. What stands up is
 * kept to the back of the board (the castle's tall tower at its far corner, the beeches on the cliff) or beside the
 * water (the shipyard's cranes), so that the road through the town is never out of sight. Everything is a tint of
 * the world's six hues, the lit windows aside.
 */
const C = def.palette.colors;
const SANDSTONE = C.sandstone!,
  COPPER = C.copper!,
  RED = C.red!,
  OCHRE = C.ochre!,
  SOUND = C.sound!,
  SAIL = C.sail!;
const IRON = '#2F3238';
const WHITE = shiftHex(SAIL, 0.02);
const STONE = mixHex(def.palette.cliff, SANDSTONE, 0.45);
const STONE_DARK = shiftHex(def.palette.cliff, -0.07);
const SAND_SHADE = shiftHex(SANDSTONE, -0.06);
const COPPER_DARK = shiftHex(COPPER, -0.07);
const TILE = shiftHex(RED, -0.03);
const BRICK = shiftHex(mixHex(RED, OCHRE, 0.15), -0.1);
const WOOD = mixHex(RED, IRON, 0.5);
const TIMBER = mixHex(IRON, WOOD, 0.4);
const GLASS = mixHex(SOUND, '#1E2A3A', 0.45);
const SLATE = mixHex(IRON, SOUND, 0.4);
const LEAF = shiftHex(mixHex(COPPER, '#4F7A36', 0.65), -0.04);
const LEAF_DARK = shiftHex(LEAF, -0.07);
const BARK = mixHex(IRON, OCHRE, 0.25);
const GILT = shiftHex(mixHex(OCHRE, '#E8C24A', 0.6), 0.05);
/** The merchant houses' plaster: ochre, harbour red, a pale green, a pale blue, and white for the half-timbered one. */
const PLASTER = [OCHRE, mixHex(RED, SAIL, 0.12), mixHex(COPPER, SAIL, 0.5), mixHex(SOUND, SAIL, 0.5), WHITE];
/** A lit window on a long northern afternoon. */
const LIGHT = '#FFE6AE';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle painted on a wall. `px` true: the wall faces +x (at x = `at`); false: it faces +z (at z = `at`). `u` is its centre along the wall. */
function pane(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, lift = 0.006): void {
  const e = at + lift,
    a = u - w / 2,
    b = u + w / 2;
  if (px) g.quad([e, y, b], [e, y, a], [e, y + h, a], [e, y + h, b], hex, true);
  else g.quad([a, y, e], [b, y, e], [b, y + h, e], [a, y + h, e], hex, true);
}

/** A flat convex shape laid on the ground at height `y`, from its corners as [x, z] in either order: it always faces up. */
function laid(g: Geo, y: number, hex: string, ...pts: [number, number][]): void {
  const [a, b, c] = pts as [[number, number], [number, number], [number, number]];
  const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
  const p = up ? pts : [...pts].reverse();
  for (let i = 1; i + 1 < p.length; i++) g.tri(p[0]![0], y, p[0]![1], p[i]![0], y, p[i]![1], p[i + 1]![0], y, p[i + 1]![1], hex, true);
}

/** A beech: a grey trunk and a broad round crown in two greens. */
function beech(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.06 * k, 0.045 * k, 0.42 * k, BARK, 6);
  const parts: [number, number, number, number][] = [[0, 0.62, 0, 0.34], [-0.16, 0.52, 0.1, 0.24], [0.15, 0.55, -0.08, 0.25], [0.04, 0.82, 0.04, 0.22]];
  parts.forEach(([dx, dy, dz, r], i) => g.sphere(x + dx * k, y + dy * k, z + dz * k, r * k * (0.92 + rnd(seed + i) * 0.16), i % 2 ? LEAF_DARK : LEAF, 7));
}

/** A lime: a slim trunk and a tall, egg-shaped crown. */
function lime(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.4 * k, BARK, 6);
  g.push().at(x, y + 0.72 * k, z).scale(1, 1.45, 1).sphere(0, 0, 0, 0.26 * k, LEAF, 8).pop();
  g.push().at(x + 0.05 * k, y + 0.95 * k, z + 0.04 * k).scale(1, 1.3, 1).sphere(0, 0, 0, 0.16 * k, LEAF_DARK, 7).pop();
}

/** A Danish street lamp: a dark post and a small lantern with a pointed cap. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.045, 0.03, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.016, 0.014, 0.58, IRON, 5);
  g.box(x, y + 0.6, z, 0.08, 0.1, 0.08, LIGHT).pyramid(x, y + 0.7, z, 0.11, 0.07, 0.11, IRON);
}

/** An old gun on a wooden carriage, its barrel along local +x. */
function gun(g: Geo, k = 1): void {
  g.box(0, 0, 0, 0.36 * k, 0.1 * k, 0.2 * k, WOOD);
  for (const s of [-1, 1]) g.push().at(-0.08 * k, 0.07 * k, s * 0.11 * k).rotX(Math.PI / 2).cyl(0, 0, 0, 0.07 * k, 0.07 * k, 0.02, TIMBER, 8, TIMBER).pop();
  g.push().at(-0.1 * k, 0.16 * k, 0).rotZ(-Math.PI / 2 + 0.06);
  g.cyl(0, 0, 0, 0.06 * k, 0.045 * k, 0.48 * k, IRON, 8).cyl(0, 0.46 * k, 0, 0.055 * k, 0.055 * k, 0.03 * k, IRON, 8);
  g.pop();
}

/** A sailing ship of the old Sound trade, in local space along x with its bow at +x: a dark hull, three masts, white sails. */
function sailingShip(g: Geo, k = 1): void {
  g.box(0, -0.08 * k, 0, 1.2 * k, 0.22 * k, 0.34 * k, WOOD, true).box(0, 0.12 * k, 0, 1.18 * k, 0.04 * k, 0.33 * k, OCHRE);
  g.box(-0.45 * k, 0.14 * k, 0, 0.26 * k, 0.12 * k, 0.32 * k, WOOD);
  g.push().at(0.62 * k, 0.1 * k, 0).rotZ(-1.1).box(0, 0, 0, 0.025 * k, 0.4 * k, 0.025 * k, TIMBER).pop();
  ([[-0.3, 1.1], [0.05, 1.35], [0.38, 1.05]] as const).forEach(([mx, h]) => {
    g.cyl(mx * k, 0.14 * k, 0, 0.022 * k, 0.016 * k, h * k, TIMBER, 5);
    for (let i = 0; i < 3; i++) {
      const w = (0.42 - i * 0.08) * k,
        y = (0.3 + i * 0.3) * k;
      g.box(mx * k + 0.01, y, 0, 0.03 * k, 0.26 * k, w, SAIL);
      g.box(mx * k, y + 0.27 * k, 0, 0.02 * k, 0.015 * k, w + 0.04 * k, TIMBER);
    }
  });
}

/** A Helsingør ferry in local space along x: a white double-ended hull with a dark band, two decks of windows, an ochre funnel. */
function ferryBoat(g: Geo): void {
  g.box(0, -0.1, 0, 1.5, 0.24, 0.5, WHITE, true).box(0, 0.08, 0, 1.52, 0.05, 0.51, SOUND);
  g.box(0, 0.14, 0, 1.2, 0.2, 0.44, WHITE).box(0, 0.34, 0, 0.9, 0.16, 0.38, WHITE);
  for (let i = 0; i < 8; i++) pane(g, false, 0.22, -0.5 + i * 0.14, 0.2, 0.09, 0.07, i % 3 ? GLASS : LIGHT);
  for (let i = 0; i < 6; i++) pane(g, false, 0.19, -0.36 + i * 0.14, 0.38, 0.09, 0.06, GLASS);
  g.box(0.08, 0.5, 0, 0.16, 0.16, 0.14, OCHRE).box(0.08, 0.64, 0, 0.17, 0.03, 0.15, IRON);
}

// ───────────────────────────── the landmarks ─────────────────────────────

/**
 * A merchant house of the old town: two low storeys in plaster, a steep red tiled roof with its gable to the lane,
 * small white-framed windows. `v` picks the colour; the white one is half-timbered, dark beams across its plaster.
 */
function house(g: Geo, x: number, y: number, z: number, v: number, k: number): void {
  const h = [0.52, 0.6, 0.48, 0.62, 0.56][v % 5]! * k,
    w = 0.82 * k,
    d = 0.78 * k,
    wall = PLASTER[v % 5]!;
  g.box(x, y, z, w, h, d, wall, false, shiftHex(wall, -0.05)).box(x, y, z, w + 0.02, 0.06, d + 0.02, STONE);
  g.roof(x, y + h, z, w + 0.06, 0.4 * k, d + 0.06, TILE);
  // A ridge cap and a chimney.
  g.box(x, y + h + 0.38 * k, z, w + 0.04, 0.03, 0.05, shiftHex(TILE, -0.06));
  g.box(x + 0.22 * k, y + h + 0.1, z - 0.12 * k, 0.09, 0.32 * k, 0.09, BRICK);
  const floors = h > 0.5 ? 2 : 1;
  for (let f = 0; f < floors; f++)
    for (const u of [-0.24, 0, 0.24]) {
      const lit = rnd(x * 13 + z * 7 + f * 3 + u * 10) > 0.7;
      pane(g, false, z + d / 2, x + u * k, y + 0.1 + f * 0.24 * k, 0.11, 0.13, WHITE);
      pane(g, false, z + d / 2, x + u * k, y + 0.115 + f * 0.24 * k, 0.07, 0.1, lit ? LIGHT : GLASS, 0.008);
      pane(g, true, x + w / 2, z + u * k, y + 0.1 + f * 0.24 * k, 0.11, 0.13, WHITE);
      pane(g, true, x + w / 2, z + u * k, y + 0.115 + f * 0.24 * k, 0.07, 0.1, !lit ? GLASS : LIGHT, 0.008);
    }
  if (v % 5 === 4) {
    // Half-timbered: posts, a rail between the storeys and a brace or two, dark against the white.
    for (const u of [-0.38, -0.12, 0.12, 0.38]) pane(g, false, z + d / 2, x + u * k, y + 0.06, 0.03, h - 0.06, TIMBER, 0.01);
    pane(g, false, z + d / 2, x, y + h * 0.5, w, 0.03, TIMBER, 0.01);
    for (const u of [-0.38, -0.12, 0.12, 0.38]) pane(g, true, x + w / 2, z + u * k, y + 0.06, 0.03, h - 0.06, TIMBER, 0.01);
    pane(g, true, x + w / 2, z, y + h * 0.5, d, 0.03, TIMBER, 0.01);
  }
  // The door on the lane side.
  pane(g, false, z + d / 2, x - 0.36 * k + 0.07, y + 0.05, 0.08, 0.15, v % 2 ? COPPER_DARK : WOOD, 0.009);
}

/**
 * Marienlyst on the cliff among the beeches: a long, low white palace with a shallow slate roof, a slightly raised
 * middle with a pediment, and tall windows.
 */
function marienlyst(g: Geo, x: number, y: number, z: number): void {
  const w = 2.5,
    d = 0.66,
    h = 0.56;
  g.box(x, y, z, w + 0.06, 0.05, d + 0.06, STONE);
  g.box(x, y + 0.05, z, w, h, d, WHITE, false, shiftHex(WHITE, -0.04));
  g.box(x, y + 0.05 + h, z, w + 0.04, 0.03, d + 0.04, shiftHex(SANDSTONE, -0.02));
  g.push().at(x, y + 0.08 + h, z).scale(1, 1, 1).pyramid(0, 0, 0, w, 0.2, d, SLATE).pop();
  g.box(x, y + 0.05, z + 0.05, 0.6, h + 0.08, d + 0.06, WHITE);
  g.push().at(x, y + 0.13 + h, z + d / 2 + 0.04).rotY(Math.PI / 2).roof(0, 0, 0, 0.12, 0.14, 0.64, WHITE).pop();
  for (let i = 0; i < 9; i++) {
    const u = x - 1.1 + i * 0.275;
    pane(g, false, z + d / 2 + (Math.abs(u - x) < 0.3 ? 0.06 : 0), u, y + 0.14, 0.09, 0.3, GLASS);
  }
  for (let i = 0; i < 2; i++) pane(g, true, x + w / 2, z - 0.15 + i * 0.3, y + 0.14, 0.09, 0.3, GLASS);
}

/** The customs house on the harbour: an ochre house with a red roof, and the striped post of the toll bar at its corner. */
function customs(g: Geo, x: number, y: number, z: number): void {
  const w = 0.6,
    d = 0.72,
    h = 0.58;
  const cx = x - 0.12;
  g.box(cx, y, z, w, h, d, OCHRE, false, shiftHex(OCHRE, -0.05)).box(cx, y, z, w + 0.02, 0.06, d + 0.02, STONE);
  g.push().at(cx, y + h, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.06, 0.36, w + 0.06, TILE).pop();
  for (const u of [-0.2, 0.2]) {
    pane(g, true, cx + w / 2, z + u, y + 0.3, 0.12, 0.15, WHITE);
    pane(g, true, cx + w / 2, z + u, y + 0.315, 0.08, 0.12, GLASS, 0.008);
  }
  pane(g, true, cx + w / 2, z, y + 0.05, 0.12, 0.2, COPPER_DARK);
  for (const u of [-0.15, 0.15]) {
    pane(g, false, z + d / 2, cx + u, y + 0.3, 0.12, 0.15, WHITE);
    pane(g, false, z + d / 2, cx + u, y + 0.315, 0.08, 0.12, GLASS, 0.008);
  }
  // The toll bar's post, striped like the bar itself.
  const [px, pz] = TOLL_BAR.post;
  const bx = px + 0.28;
  g.box(bx, y, pz, 0.1, 0.06, 0.1, STONE);
  for (let i = 0; i < 4; i++) g.box(bx, y + 0.06 + i * 0.09, pz, 0.06, 0.09, 0.06, i % 2 ? WHITE : RED);
}

/** The town pump in the square: a green iron pump on a ring of stone, with a trough. */
function pump(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.42, 0.42, 0.03, STONE, 14, mixHex(def.palette.path, STONE, 0.5));
  g.box(x + 0.12, y + 0.03, z, 0.34, 0.12, 0.18, STONE_DARK, false, mixHex(SOUND, STONE, 0.4));
  g.cyl(x - 0.06, y + 0.03, z, 0.07, 0.06, 0.5, COPPER_DARK, 8).sphere(x - 0.06, y + 0.55, z, 0.07, COPPER, 7).cone(x - 0.06, y + 0.6, z, 0.035, 0.09, GILT, 6);
  g.push().at(x + 0.01, y + 0.38, z).rotZ(-1.2).box(0, 0, 0, 0.02, 0.18, 0.02, COPPER_DARK).pop();
  g.push().at(x - 0.12, y + 0.44, z).rotZ(0.9).box(0, 0, 0, 0.02, 0.2, 0.02, IRON).pop();
  for (const [dx, dz] of [[-0.3, 0.25], [0.3, -0.25]] as const) {
    g.box(x + dx, y + 0.03, z + dz, 0.3, 0.12, 0.08, WOOD).box(x + dx, y + 0.03, z + dz - 0.06, 0.3, 0.2, 0.03, WOOD);
  }
}

/** The station: a long low hall of red brick with a pale cornice and a small tower with a copper cap at its corner. */
function station(g: Geo, x: number, y: number, z: number): void {
  g.box(x - 0.05, y, z - 0.08, 0.8, 0.4, 0.6, BRICK, false, shiftHex(BRICK, -0.04));
  g.box(x - 0.05, y + 0.4, z - 0.08, 0.84, 0.03, 0.64, SANDSTONE);
  g.roof(x - 0.05, y + 0.43, z - 0.08, 0.84, 0.2, 0.64, SLATE);
  for (let i = 0; i < 4; i++) pane(g, false, z + 0.22, x - 0.35 + i * 0.2, y + 0.13, 0.09, 0.18, i % 2 ? LIGHT : GLASS);
  g.box(x + 0.26, y, z + 0.13, 0.22, 0.62, 0.22, BRICK).box(x + 0.26, y + 0.62, z + 0.13, 0.25, 0.03, 0.25, SANDSTONE);
  g.pyramid(x + 0.26, y + 0.65, z + 0.13, 0.25, 0.2, 0.25, COPPER);
  g.push().at(x + 0.375, y + 0.48, z + 0.13).rotZ(Math.PI / 2).cyl(0, 0, 0, 0.06, 0.06, 0.008, WHITE, 10, WHITE).pop();
}

/** One of the old shipyard's halls: long and brick, a pale gable end to the harbour and big doors. */
function hall(g: Geo, x: number, y: number, z: number): void {
  // Kept low and to the back of its quay, so that the moat behind it still shows.
  const w = 1.56,
    d = 0.7,
    h = 0.36;
  z += 0.12;
  g.box(x, y, z, w, h, d, BRICK, false, shiftHex(BRICK, -0.05));
  g.roof(x, y + h, z, w + 0.04, 0.24, d + 0.06, SLATE);
  for (let i = 0; i < 3; i++) {
    const u = x - 0.5 + i * 0.5;
    pane(g, false, z + d / 2, u, y + 0.03, 0.26, 0.24, i === 1 ? LIGHT : shiftHex(WOOD, -0.04));
    pane(g, false, z + d / 2, u, y + 0.27, 0.3, 0.05, WHITE);
  }
  for (let i = 0; i < 3; i++) pane(g, true, x + w / 2, z - 0.2 + i * 0.2, y + 0.14, 0.1, 0.14, GLASS);
}

/**
 * An old shipyard crane on the quay: a portal on four legs, the cab and its machinery house on a turntable, and a
 * long lattice jib reaching out over the harbour. Painted rust red, now a monument to the yard.
 */
function crane(g: Geo, x: number, y: number, z: number, k: number): void {
  const paint = shiftHex(mixHex(RED, OCHRE, 0.35), -0.04);
  for (const [dx, dz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]] as const) g.box(x + dx * k, y, z + dz * k, 0.06, 0.75 * k, 0.06, paint);
  g.box(x, y + 0.75 * k, z, 0.6 * k, 0.06, 0.6 * k, paint);
  g.box(x, y + 0.81 * k, z - 0.05, 0.42 * k, 0.32 * k, 0.4 * k, paint).roof(x, y + 1.13 * k, z - 0.05, 0.44 * k, 0.1, 0.42 * k, SLATE);
  pane(g, false, z + 0.2 * k - 0.05, x, y + 0.92 * k, 0.24 * k, 0.12 * k, GLASS);
  // The A-frame and the jib, out towards the water (+z).
  g.push().at(x, y + 1.13 * k, z - 0.2 * k).rotX(0.25).box(0, 0, 0, 0.05, 0.62 * k, 0.05, paint).pop();
  g.push().at(x, y + 0.95 * k, z + 0.12 * k).rotX(-1.0);
  for (const s of [-1, 1]) g.box(s * 0.05, 0, 0, 0.03, 1.5 * k, 0.03, paint);
  for (let i = 1; i < 7; i++) g.box(0, i * 0.21 * k, 0, 0.12, 0.02, 0.02, paint);
  g.pop();
  // The hook, hanging from the jib's end.
  const tipZ = z + 0.12 * k + Math.sin(1.0) * 1.5 * k,
    tipY = y + 0.95 * k + Math.cos(1.0) * 1.5 * k;
  g.box(x, tipY - 0.5 * k, tipZ, 0.01, 0.5 * k, 0.01, IRON).box(x, tipY - 0.56 * k, tipZ, 0.06, 0.06, 0.04, IRON);
}

/** A boat in the harbour, in local space along x: a small wooden sloop with a mast, or a fishing boat with a wheelhouse. */
function boat(g: Geo, v: number): void {
  if (v % 2) {
    g.box(0, -0.06, 0, 0.7, 0.14, 0.26, mixHex(SOUND, IRON, 0.3), true).box(0, 0.08, 0, 0.7, 0.03, 0.26, RED);
    g.box(-0.12, 0.11, 0, 0.2, 0.18, 0.18, WHITE).box(-0.12, 0.29, 0, 0.22, 0.02, 0.2, RED);
    g.cyl(0.14, 0.11, 0, 0.012, 0.01, 0.42, TIMBER, 4);
    return;
  }
  g.box(0, -0.06, 0, 0.78, 0.14, 0.24, WOOD, true).box(0, 0.08, 0, 0.78, 0.025, 0.24, WHITE);
  g.cyl(0.04, 0.1, 0, 0.015, 0.012, 0.75, TIMBER, 4);
  g.push().at(0.07, 0.15, 0).rotZ(0.12);
  g.tri(0, 0, 0, 0, 0.62, 0, 0.32, 0.02, 0, SAIL).tri(0.32, 0.02, 0, 0, 0.62, 0, 0, 0, 0, SAIL);
  g.pop();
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
        pane(g, px, at, u, t.y - 0.07, 1, 0.07, t.y > 0.6 ? SANDSTONE : STONE, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** Kronborg's ramparts: a coping of sandstone along the top of every edge the ramparts show to the moat. */
  ramparts(g) {
    const fort = (t: Tile | undefined): boolean => !!t && t.x >= 15 && t.x <= 21 && t.z >= 1 && t.z <= 6 && t.y >= 0.99;
    for (const t of MAP.tiles) {
      if (!fort(t)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = MAP.tile(t.x + dx, t.z + dz);
        if (fort(n) || isRoad(n)) continue;
        if (dx) g.box(t.x + dx * 0.46, t.y, t.z, 0.08, 0.05, 1, SANDSTONE);
        else g.box(t.x, t.y, t.z + dz * 0.46, 1, 0.05, 0.08, SANDSTONE);
      }
    }
  },

  /** Cobbles on the town's lanes: a scatter of setts a shade darker than the road. */
  cobbles(g) {
    const sett = shiftHex(def.palette.path, -0.05);
    for (const t of MAP.tiles) {
      if (t.type !== 'PATH' || t.y > 0.1 || MAP.tile(t.x, t.z)?.type === 'WATER') continue;
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          if (rnd(t.x * 31 + t.z * 7 + i * 3 + j) > 0.55) continue;
          const x = t.x - 0.33 + i * 0.33,
            z = t.z - 0.33 + j * 0.33;
          laid(g, t.y + 0.004, sett, [x - 0.12, z - 0.12], [x + 0.12, z - 0.12], [x + 0.12, z + 0.12], [x - 0.12, z + 0.12]);
        }
    }
  },

  beech(g, it, y) {
    beech(g, it.x, y, it.z, it.scale, Math.round(it.x * 5 + it.z * 11));
  },

  lime(g, it, y) {
    lime(g, it.x, y, it.z, it.scale);
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0, it.scale);
  },

  marienlyst(g, it, y) {
    marienlyst(g, it.x, y, it.z);
  },

  /** An old gun on the grass, pointing out to sea. */
  gun(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.x > 15 ? Math.PI / 2 : Math.PI * 0.75);
    gun(g, 1.1);
    g.pop();
  },

  /** The gun battery on the east rampart: a low parapet with embrasures and three guns run out over the Sound. */
  battery(g, it, y) {
    const x = it.x + 0.34;
    for (let i = 0; i < 4; i++) g.box(x, y, it.z - 0.75 + i * 0.5, 0.14, 0.14, 0.22, SANDSTONE, false, WHITE);
    for (let i = 0; i < 3; i++) {
      g.push().at(it.x - 0.05, y, it.z - 0.5 + i * 0.5);
      gun(g, 1);
      g.pop();
    }
  },

  pump(g, it, y) {
    pump(g, it.x, y, it.z);
  },

  customs(g, it, y) {
    customs(g, it.x, y, it.z);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  /** A bench by the lane, under nothing in particular. */
  bench(g, it, y) {
    g.box(it.x, y + 0.12, it.z - 0.1, 0.5, 0.03, 0.14, WOOD).box(it.x, y + 0.15, it.z - 0.17, 0.5, 0.14, 0.03, WOOD);
    for (const dx of [-0.2, 0.2]) g.box(it.x + dx, y, it.z - 0.1, 0.03, 0.12, 0.12, IRON);
  },

  /** Three iron bollards on the quay. */
  bollards(g, it, y) {
    for (let i = 0; i < 3; i++) g.cyl(it.x - 0.28 + i * 0.28, y, it.z - 0.25, 0.06, 0.05, 0.14, IRON, 7).sphere(it.x - 0.28 + i * 0.28, y + 0.15, it.z - 0.25, 0.055, IRON, 6);
  },

  station(g, it, y) {
    station(g, it.x, y, it.z);
  },

  hall(g, it, y) {
    hall(g, it.x, y, it.z);
  },

  crane(g, it, y) {
    crane(g, it.x, y, it.z, it.scale);
  },

  /** The ferry at its berth at the end of the south quay, bow to the Sound. */
  ferry(g, it) {
    g.push().at(it.x + 0.45, WATER_Y, it.z);
    ferryBoat(g);
    g.pop();
  },

  boat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY((it.n ?? 0) % 2 ? 0.4 : -0.3);
    boat(g, it.n ?? 0);
    g.pop();
  },

  /** The ships waiting in the Sound are live (they ride the swell); here only the dark water round each hull. */
  ship(g, it) {
    g.push().at(it.x, WATER_Y + 0.004, it.z).scale(1, 1, 0.45).disc(0, 0, 0, 0.7 * it.scale, shiftHex(def.palette.water, -0.04), 14).pop();
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The bridge over the moat to the castle's south gate: a sandstone deck a full tile wide on a brick arch, rising from
 * the shipyard quay to the ramparts. A kerb no higher than a step; open underneath, where the moat is.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x';
  for (const t of span.tiles) {
    g.box(t.x, t.y - 0.1, t.z, 1, 0.1, 1, SANDSTONE, true, pal.path);
    for (const sd of [-0.46, 0.46]) g.box(t.x + (ax ? 0 : sd), t.y, t.z + (ax ? sd : 0), ax ? 1 : 0.06, 0.05, ax ? 0.06 : 1, SAND_SHADE);
    // A low brick arch under the deck, its feet on the moat's banks.
    const segs = 8;
    for (let k = 0; k < segs; k++) {
      const v = (k + 0.5) / segs,
        drop = 0.3 * (2 * v - 1) ** 2,
        u = -0.5 + v;
      const h = 0.06 + drop;
      if (ax) g.box(t.x + u, t.y - 0.1 - h, t.z, 1 / segs + 0.01, h, 0.9, BRICK);
      else g.box(t.x, t.y - 0.1 - h, t.z + u, 0.9, h, 1 / segs + 0.01, BRICK);
    }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** A stepped Dutch gable standing up from a roof's eave, in local space facing +z (or +x when `px`). */
function gable(g: Geo, px: boolean, at: number, u: number, y: number, w: number): void {
  const steps: [number, number][] = [[w, 0.14], [w * 0.68, 0.12], [w * 0.36, 0.1]];
  let yy = y;
  for (const [sw, sh] of steps) {
    if (px) g.box(at, yy, u, 0.08, sh, sw, SANDSTONE, false, shiftHex(SANDSTONE, 0.03));
    else g.box(u, yy, at, sw, sh, 0.08, SANDSTONE, false, shiftHex(SANDSTONE, 0.03));
    yy += sh;
  }
  if (px) g.cone(at, yy, u, 0.025, 0.1, COPPER, 5);
  else g.cone(u, yy, at, 0.025, 0.1, COPPER, 5);
  if (px) pane(g, true, at + 0.04, u, y + 0.03, w * 0.25, 0.09, GLASS);
  else pane(g, false, at + 0.04, u, y + 0.03, w * 0.25, 0.09, GLASS);
}

/** A copper lantern stage of a spire: an open octagon with dark openings and a bulb of copper over it. */
function lantern(g: Geo, x: number, y: number, z: number, r: number, h: number): number {
  g.cyl(x, y, z, r, r * 0.92, h, COPPER, 8);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 4 + (i * Math.PI) / 4;
    g.push().at(x, y, z).rotY(a).box(r * 0.93, h * 0.2, 0, 0.01, h * 0.55, r * 0.5, IRON).pop();
  }
  g.cyl(x, y + h, z, r * 1.12, r * 1.12, 0.03, COPPER_DARK, 8);
  g.dome(x, y + h + 0.03, z, r * 1.02, COPPER, 8, 3, 0.8);
  return y + h + 0.03 + r * 0.75;
}

/**
 * Her: Kronborg. Four wings of pale sandstone round a square courtyard, steep green copper roofs with stepped gables
 * along them, rows of small windows. Tall towers at the corners: at the far north-west corner the Trumpeters' Tower,
 * much the tallest, a plain square shaft under a spire of three copper lanterns stacked one on another and a
 * needle on top; a round tower with its own spire at the north-east; a square tower with a low copper cap at the
 * south-west; a small one at the south-east; and stair turrets in the courtyard. The road comes in through the gate
 * in the south wing. Architecture only: no flag flies.
 */
function monument(g: Geo): void {
  const S = 1.08,
    cz = -0.46,
    D = 0.46,
    wall = 0.92,
    roofH = 0.4;
  const n0 = cz - S,
    n1 = cz + S;
  // The four wings: north and south along x, west and east along z between them.
  g.box(0, 0, n0 + D / 2, 2 * S, wall, D, SANDSTONE, false, SAND_SHADE);
  g.box(0, 0, n1 - D / 2, 2 * S, wall, D, SANDSTONE, false, SAND_SHADE);
  g.box(-S + D / 2, 0, cz, D, wall, 2 * S - 2 * D, SANDSTONE, false, SAND_SHADE);
  g.box(S - D / 2, 0, cz, D, wall, 2 * S - 2 * D, SANDSTONE, false, SAND_SHADE);
  // A band of darker stone round the foot and a cornice under the roofs.
  g.box(0, 0, n1 - D / 2, 2 * S + 0.02, 0.1, D + 0.02, SAND_SHADE);
  g.box(S - D / 2, 0, cz, D + 0.02, 0.1, 2 * S, SAND_SHADE);
  g.box(0, wall - 0.05, n1 - D / 2, 2 * S + 0.03, 0.05, D + 0.03, WHITE);
  g.box(S - D / 2, wall - 0.05, cz, D + 0.03, 0.05, 2 * S + 0.03, WHITE);
  // The copper roofs.
  g.roof(0, wall, n0 + D / 2, 2 * S + 0.04, roofH, D + 0.08, COPPER);
  g.roof(0, wall, n1 - D / 2, 2 * S + 0.04, roofH, D + 0.08, COPPER);
  for (const sx of [-1, 1]) g.push().at(sx * (S - D / 2), wall, cz).rotY(Math.PI / 2).roof(0, 0, 0, 2 * S - 0.1, roofH, D + 0.08, COPPER).pop();
  // Stepped gables along the south and east fronts, the two the camera sees.
  for (const u of [-0.62, 0.62]) gable(g, false, n1 - 0.02, u, wall, 0.3);
  for (const u of [cz - 0.6, cz + 0.6]) gable(g, true, S - 0.02, u, wall, 0.3);
  // Windows: two rows on the south and east fronts, and the gate in the middle of the south wing.
  for (let i = 0; i < 8; i++) {
    const u = -S + 0.16 + i * ((2 * S - 0.32) / 7);
    for (const fy of [0.2, 0.55]) {
      if (fy < 0.3 && Math.abs(u) < 0.2) continue;
      pane(g, false, n1, u, fy, 0.08, 0.17, (i + (fy > 0.3 ? 1 : 0)) % 4 ? GLASS : LIGHT);
      pane(g, true, S, cz - S + 0.16 + i * ((2 * S - 0.32) / 7), fy, 0.08, 0.17, (i + (fy > 0.3 ? 0 : 1)) % 3 ? GLASS : LIGHT);
    }
  }
  // The gate: a round-headed opening with a sandstone surround.
  pane(g, false, n1, 0, 0.0, 0.36, 0.46, SAND_SHADE, 0.008);
  pane(g, false, n1, 0, 0.0, 0.24, 0.32, IRON, 0.012);
  g.push().at(0, 0.32, n1 + 0.012).rotX(Math.PI / 2).cyl(0, 0, 0, 0.12, 0.12, 0.002, IRON, 10, IRON).pop();
  // The courtyard: pale paving, and an octagonal stair turret in its two far corners.
  g.box(0, 0, cz, 2 * S - 2 * D, 0.02, 2 * S - 2 * D, mixHex(SANDSTONE, def.palette.path, 0.5));
  for (const [tx, tz] of [[-S + D + 0.08, n0 + D + 0.08], [S - D - 0.08, n0 + D + 0.08]] as const) {
    g.cyl(tx, 0, tz, 0.11, 0.11, 1.18, SANDSTONE, 8).cone(tx, 1.18, tz, 0.13, 0.26, COPPER, 8);
  }

  // The Trumpeters' Tower, at the far corner: a square shaft and its spire of stacked copper lanterns.
  {
    const tx = -S + 0.18,
      tz = n0 + 0.18,
      shaft = 1.95;
    g.box(tx, 0, tz, 0.54, shaft, 0.54, SANDSTONE, false, SAND_SHADE);
    for (const fy of [1.0, 1.45]) {
      pane(g, false, tz + 0.27, tx, fy, 0.09, 0.18, GLASS);
      pane(g, true, tx + 0.27, tz, fy, 0.09, 0.18, GLASS);
    }
    g.box(tx, shaft, tz, 0.6, 0.06, 0.6, WHITE);
    // A balustrade round the walk where the trumpeters stood.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.push().at(tx, shaft + 0.06, tz).rotY(a).box(0.28, 0, 0, 0.03, 0.08, 0.56, SAND_SHADE).pop();
    }
    let y = shaft + 0.06;
    g.pyramid(tx, y, tz, 0.48, 0.14, 0.48, COPPER);
    y = lantern(g, tx, y + 0.1, tz, 0.19, 0.28);
    y = lantern(g, tx, y - 0.02, tz, 0.13, 0.22);
    y = lantern(g, tx, y - 0.02, tz, 0.085, 0.16);
    g.cone(tx, y - 0.02, tz, 0.05, 0.42, COPPER_DARK, 6);
    g.sphere(tx, y + 0.42, tz, 0.035, GILT, 6);
  }
  // The round tower at the north-east corner, with a spire of its own.
  {
    const tx = S - 0.16,
      tz = n0 + 0.16;
    g.cyl(tx, 0, tz, 0.24, 0.24, 1.42, SANDSTONE, 12);
    g.cyl(tx, 1.42, tz, 0.27, 0.27, 0.05, WHITE, 12);
    const y = lantern(g, tx, 1.47, tz, 0.17, 0.2);
    g.cone(tx, y - 0.02, tz, 0.07, 0.5, COPPER_DARK, 8).sphere(tx, y + 0.48, tz, 0.03, GILT, 6);
    for (const a of [0, 0.8]) pane(g, true, tx + 0.23 * Math.cos(a), tz - 0.23 * Math.sin(a), 0.95, 0.07, 0.16, GLASS);
  }
  // The square tower at the south-west corner, under a low copper cap, with a bare staff.
  {
    const tx = -S + 0.16,
      tz = n1 - 0.16;
    g.box(tx, 0, tz, 0.44, 1.26, 0.44, SANDSTONE, false, SAND_SHADE).box(tx, 1.26, tz, 0.48, 0.05, 0.48, WHITE);
    g.pyramid(tx, 1.31, tz, 0.46, 0.3, 0.46, COPPER);
    g.cyl(tx, 1.6, tz, 0.012, 0.01, 0.32, IRON, 4);
    for (const fy of [0.35, 0.8]) pane(g, false, tz + 0.22, tx, fy, 0.08, 0.16, GLASS);
  }
  // The small tower at the south-east corner.
  {
    const tx = S - 0.14,
      tz = n1 - 0.14;
    g.cyl(tx, 0, tz, 0.18, 0.18, 1.14, SANDSTONE, 10).cyl(tx, 1.14, tz, 0.2, 0.2, 0.04, WHITE, 10);
    g.cone(tx, 1.18, tz, 0.2, 0.42, COPPER, 10).sphere(tx, 1.6, tz, 0.025, GILT, 5);
  }
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const SHORE = mixHex(SKY1, '#4A6A6A', 0.4);
const SHORE_FAR = mixHex(SKY1, '#4A6A6A', 0.22);
/** The Swedish shore across the Sound: a long low coast, a town on its slope with a square old tower at the top. */
const SWEDEN = svgUrl(
  `<path d='M0,60 V44 C30,42 60,40 90,41 C120,42 140,38 170,37 C200,36 230,40 260,40 C290,40 310,42 340,43 V60 Z' fill='${SHORE_FAR}'/>` +
    `<g fill='${SHORE}'><path d='M120,60 V44 H128 V40 H136 V43 H142 V38 H150 V42 H158 V36 H162 V30 H170 V36 H174 V41 H184 V39 H192 V43 H202 V41 H212 V45 H222 V60 Z'/>` +
    // the old square tower on the hill, and a slim spire
    `<path d='M163,30 V18 H172 V30 Z'/><path d='M193,43 V30 L195,24 L197,30 V43 Z'/></g>`,
  340,
  60,
);
/** A ship's sails on the horizon. */
const SAILS = svgUrl(
  `<g fill='${SAIL}'><path d='M8,20 L14,4 L14,20 Z'/><path d='M15,20 L22,2 L22,20 Z'/><path d='M23,20 L28,7 L28,20 Z'/></g><path d='M4,21 H32 L29,25 H7 Z' fill='${mixHex(SOUND, '#333333', 0.4)}'/>`,
  36,
  26,
);
/** The ferry crossing to Sweden, small and white with an ochre funnel. */
const FERRY_SHAPE = svgUrl(
  `<path d='M2,14 H58 L54,20 H6 Z' fill='${SAIL}'/><path d='M10,9 H46 V14 H10 Z' fill='${SAIL}'/><path d='M26,4 H32 V9 H26 Z' fill='${OCHRE}'/><path d='M2,15 H58 V16.5 H2 Z' fill='${SOUND}'/>`,
  60,
  22,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY2, '#FFFFFF', 0.4)},rgba(240,230,207,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();

  // The toll bar: a striped arm on the post at the customs house that comes down across the road for the dues.
  const ag = new Geo();
  for (let i = 0; i < 6; i++) ag.box(0.06 + i * 0.17, -0.025, 0, 0.17, 0.05, 0.05, i % 2 ? WHITE : RED);
  ag.box(1.06, -0.05, 0, 0.04, 0.1, 0.04, RED);
  const arm = new THREE.Mesh(ag.build(), mat);
  arm.name = 'tollBar';
  const [px, pz] = TOLL_BAR.post;
  arm.position.set(px + 0.28, ctx.groundY(px, pz) + 0.4, pz);
  group.add(arm);

  // The ships waiting in the Sound to pay their dues, riding the swell.
  const ships = def.map.scenery
    .filter((s) => s.type === 'ship')
    .map((s, i) => {
      const sg = new Geo();
      sailingShip(sg, s.scale);
      const m = new THREE.Mesh(sg.build(), mat);
      m.name = 'ship';
      m.position.set(s.x, WATER_Y, s.z);
      m.rotation.y = i % 2 ? Math.PI * 0.55 : Math.PI * 0.05;
      group.add(m);
      return m;
    });

  let level = barLevel(sim);
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    // ── the toll bar ── (it says something, so it follows the sim even when motion is reduced; only the easing goes)
    const want = barLevel(sim) >= 0.3 ? Math.min(1, barLevel(sim)) : 0;
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 3));
    arm.rotation.z = (1 - level) * (Math.PI / 2) * 0.96;

    // ── the ships ──
    ships.forEach((m, i) => {
      const s = calm ? 0 : Math.sin(time * 0.55 + i * 2.1);
      m.position.y = WATER_Y + s * 0.015;
      m.rotation.x = s * 0.025;
    });
  };
}

// The ghost points: a pale ring from it, and a thread of light to each tower it haunts, for as long as it haunts it.
registerFx('remember', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.05, e.z, 0.3, e.x2, 0.9, WHITE, 0.4);
});
registerFx('haunt', (fx, ctx, e) => {
  const y0 = ctx.groundY(e.x, e.z) + 1.0,
    y1 = ctx.groundY(e.x2, e.z2) + 0.9;
  fx.during(0.8, -1, e.x, e.z, (f, _c, _px, _gy, _pz, u) => {
    for (let i = 0; i < 6; i++) {
      const v = Math.min(1, u * 1.4 - i * 0.06);
      if (v <= 0) continue;
      f.card(FX.orb, e.x + (e.x2 - e.x) * v, y0 + (y1 - y0) * v + Math.sin(v * Math.PI) * 0.3, e.z + (e.z2 - e.z) * v, 0.08, i % 2 ? WHITE : mixHex(SOUND, WHITE, 0.6));
    }
  });
  fx.rise(e.x2, y1, e.z2, 8, mixHex(SOUND, WHITE, 0.7), 0.3, 0.8, e.v);
});
// Here and everywhere: down through the boards in a pale mist, and up again further on.
registerFx('ghostSinks', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.6, 0.1, 0.8, WHITE, 0.5);
  fx.rise(e.x, y, e.z, 14, mixHex(SOUND, WHITE, 0.7), 0.4, 0.6, 1.2);
});
registerFx('ghostRises', (fx, ctx, e) => {
  const y = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x2, y + 0.02, e.z2, 0.1, 0.8, 0.8, WHITE, 0.5);
  fx.rise(e.x2, y, e.z2, 16, WHITE, 0.35, 1.2, 1.2);
});
// He nods off: slow pale motes rising for as long as he sleeps, and a ring of stone dust.
registerFx('doze', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.3, 1.0, 1.2, STONE, 0.45);
  fx.rise(e.x, y + 1.6, e.z, 10, mixHex(STONE, WHITE, 0.4), 0.3, 1.0, e.v);
});
// Denmark is in danger: the stone cracks off him in chips, and his knights come up out of the ground behind him.
registerFx('awaken', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 1, e.z, 18, STONE, 2, 0.9, 0.9, K.chunk, 0.9);
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.03, e.z, 0.3, 1.6, 1.1, i % 2 ? GILT : RED, 0.5, i * 0.2);
  ctx.kick(0.025);
});
registerFx('knight', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.2, 0.8, 0.7, STONE, 0.5);
  fx.burst(e.x, y + 0.1, e.z, 6, STONE_DARK, 1, 0.5, 0.6, K.chunk, 0.6);
});
// The Sound Dues: trumpets at Her, the bar coming down, and a glint of coin from everyone who pays.
registerFx('stageEventWarn:soundDues', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.05, e.z, 0.4, 2.0, 1.3, i % 2 ? GILT : COPPER, 0.5, i * 0.6);
});
registerFx('stageEvent:soundDues', (fx, ctx) => {
  const [x, z] = TOLL_BAR.road;
  const y = ctx.groundY(x, z);
  fx.ring(x, y + 0.03, z, 0.2, 1.2, 0.9, RED, 0.55);
  fx.ring(x, y + 0.03, z, 0.2, 1.5, 1.1, WHITE, 0.4, 0.2);
});
registerFx('duesPaid', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.45, e.z, 3, GILT, 0.8, 0.5, 0.5, K.coin, 0.8);
});
registerFx('barUp', (fx, ctx) => {
  const [x, z] = TOLL_BAR.road;
  fx.ring(x, ctx.groundY(x, z) + 0.03, z, 1.0, 0.3, 0.6, WHITE, 0.35);
});

/** Kept here so the tests and the art agree on where the bar is. */
export const BAR_TILE = DUES.bar;

export const helsingor: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Deckhand: a striped jersey, rolled trousers, bare feet and a knitted cap.
    runner: { body: mixHex(SOUND, SAIL, 0.25), trim: WHITE, prop: WOOD, head: 0, features: ['eyes', 'scarf'], pale: IRON },
    // Strolling Player: a red cloak, a pale painted mask and a feathered cap.
    soldier: { body: RED, trim: GILT, prop: WOOD, head: 2, features: ['eyes', 'plumeTail'], pale: WHITE },
    // Toll Keeper: a dark coat behind the iron-bound chest of the dues.
    shieldbearer: { body: SLATE, trim: OCHRE, prop: WOOD, head: 2, features: ['eyes'], slab: true },
    // Cormorant: black with a dark green sheen and a hooked yellow beak.
    flyer: { body: '#2A2F33', trim: mixHex(COPPER, IRON, 0.5), prop: OCHRE, head: 0, features: ['beak', 'tail'], pale: OCHRE },
    // Lindworm: a long scaly serpent, green-grey with a crest down its back.
    brute: { body: mixHex(COPPER, IRON, 0.35), trim: COPPER_DARK, prop: STONE_DARK, head: -1, features: ['longSnout', 'crest', 'tail'], pale: OCHRE },
  },
  eggs: {
    // A skull on the grass: round, pale, two dark eyes and a jaw.
    'helsingor.skull': (g) => {
      const bone = mixHex(SAIL, OCHRE, 0.15);
      g.sphere(0, 0.1, 0, 0.1, bone, 9).box(0, 0.02, 0.03, 0.1, 0.06, 0.1, bone);
      for (const s of [-1, 1]) g.box(s * 0.035, 0.1, 0.09, 0.035, 0.035, 0.012, IRON);
      g.box(0, 0.055, 0.095, 0.015, 0.025, 0.01, IRON);
      for (let i = 0; i < 4; i++) g.box(-0.03 + i * 0.02, 0.025, 0.08, 0.012, 0.02, 0.01, IRON);
    },
    // An ice cream: a long waffle cone, three scoops, jam, and a chocolate marshmallow on top.
    'helsingor.icecream': (g) => {
      g.push().rotZ(-0.35);
      g.push().rotX(Math.PI).cone(0, -0.22, 0, 0.065, 0.22, OCHRE, 8).pop();
      g.sphere(0, 0.25, 0, 0.065, SAIL, 7).sphere(0.03, 0.31, 0.01, 0.055, mixHex(RED, SAIL, 0.45), 7).sphere(-0.02, 0.36, -0.01, 0.05, mixHex(OCHRE, SAIL, 0.5), 7);
      g.box(0, 0.36, 0.04, 0.08, 0.02, 0.02, RED);
      g.dome(0, 0.39, 0, 0.04, mixHex(WOOD, IRON, 0.4), 7, 2, 1.4);
      g.pop();
    },
    // A gilt paper crown on a cardboard band.
    'helsingor.crown': (g) => {
      g.cyl(0, 0, 0, 0.1, 0.1, 0.06, GILT, 10);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.push().at(Math.cos(a) * 0.09, 0.06, -Math.sin(a) * 0.09).rotY(a).pyramid(0, 0, 0, 0.02, 0.07, 0.06, GILT).pop();
      }
      g.sphere(0, 0.03, 0.1, 0.015, RED, 5).sphere(0.06, 0.03, 0.08, 0.012, COPPER, 5);
    },
  },
  skyShapes: [
    // Far: the Swedish shore across the Sound, a long low coast and a town on its slope, and white sails on the water.
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SKY1, 0.4)},${mixHex(SOUND, SKY1, 0.45)} 9vmin,${mixHex(SOUND, SKY1, 0.3)});opacity:.75`,
    },
    { depth: 0, name: 'sweden', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:10vmin;background:${SWEDEN} 0 100%/70vmin 10vmin repeat-x;opacity:.7` },
    { depth: 1, css: `left:30%;bottom:calc(${HORIZON} - 1vmin);width:5vmin;height:3.6vmin;background:${SAILS} center/contain no-repeat;opacity:.75`, motion: { kind: 'cross', period: 900 } },
    { depth: 1, css: `left:72%;bottom:calc(${HORIZON} - 1.4vmin);width:4vmin;height:2.9vmin;background:${SAILS} center/contain no-repeat;opacity:.6`, motion: { kind: 'cross', period: 1100, x: -1 } },
    // The ferry going over to Sweden and back.
    { depth: 2, name: 'ferry', css: `left:10%;bottom:calc(${HORIZON} - 3vmin);width:7vmin;height:2.6vmin;background:${FERRY_SHAPE} center/contain no-repeat;opacity:.85`, motion: { kind: 'cross', period: 520 } },
    // Mid and near: tall fair-weather clouds and a few long low ones.
    { depth: 1, css: `left:8%;top:10%;width:36vmin;height:14vmin;${CLOUD};opacity:.8`, motion: { kind: 'cross', period: 480 } },
    { depth: 1, css: `left:58%;top:18%;width:44vmin;height:12vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 560 } },
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 6vmin);width:60vmin;height:5vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 380 } },
    { depth: 2, css: `left:40%;top:6%;width:30vmin;height:6vmin;${CLOUD};opacity:.55`, motion: { kind: 'cross', period: 420 } },
    {
      depth: 2,
      name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:10vmin;background:linear-gradient(rgba(240,230,207,0),rgba(245,242,234,.45),rgba(245,242,234,0))`,
      motion: { kind: 'breathe', period: 22, amount: 0.25 },
    },
    // The Sound's swell: a far line under the haze, and a near one along the foot of the sky.
    {
      depth: 2,
      css: `left:-36vmin;bottom:calc(${FOOT} + 3vmin);width:calc(100% + 72vmin);height:2.4vmin;background:${swell(mixHex(SOUND, SAIL, 0.5))} 0 0/36vmin 2.4vmin repeat-x;opacity:.5`,
      motion: [{ kind: 'slide', period: 64, x: 36 }, { kind: 'bob', period: 9, y: 0.35 }],
    },
    {
      depth: 3,
      css: `left:-44vmin;bottom:calc(${FOOT} - 1vmin);width:calc(100% + 88vmin);height:3vmin;background:${swell(mixHex(SOUND, SAIL, 0.3), 1.6)} 0 0/44vmin 3vmin repeat-x;opacity:.55`,
      motion: [{ kind: 'slide', period: 52, x: -44 }, { kind: 'bob', period: 7, y: 0.45 }],
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:30%;background:linear-gradient(${SKY0},rgba(126,166,194,0));opacity:.5` },
  ],
  /** The Champion as the prince of the play: a black doublet, a white ruff, a short cape, and a skull in one hand. */
  champion(g) {
    const black = '#25262C';
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.13, 0.46, 0.15, black).box(s, 0, 0.02, 0.15, 0.08, 0.2, IRON);
    g.box(0, 0.46, 0, 0.46, 0.5, 0.28, black);
    for (let i = 0; i < 4; i++) g.box(0, 0.52 + i * 0.1, 0.142, 0.04, 0.04, 0.004, GILT);
    g.cyl(0, 0.94, 0, 0.2, 0.2, 0.07, WHITE, 12);
    g.box(0, 0.5, -0.16, 0.5, 0.44, 0.04, mixHex(black, RED, 0.25));
    g.box(-0.3, 0.52, 0, 0.12, 0.42, 0.14, black).box(0.3, 0.52, 0, 0.12, 0.42, 0.14, black);
    g.sphere(0, 1.1, 0, 0.15, mixHex(SAIL, OCHRE, 0.3), 6);
    g.dome(0, 1.15, 0, 0.16, black, 8, 2, 0.8);
    g.sphere(0.34, 0.5, 0.1, 0.07, mixHex(SAIL, OCHRE, 0.15), 7);
  },
  animate,
};
