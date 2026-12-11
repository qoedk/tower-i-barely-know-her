import * as THREE from 'three';
import '../bosses/gateBull';
import '../bosses/gateDragon';
import { WATERING, babylon as def } from '../../data/bonus/babylon';
import type { Palette } from '../../data/types';
import { waterLevel } from '../../sim/events/babylon';
import { GameMap, type Tile } from '../../sim/map';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { SOFT } from '../fx/shapes';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * The Hanging Gardens of Babylon (decision 56): a mud-brick city on a broad river, and a hill that somebody built.
 *
 * The hand. Nearly everything is brick: the ground, the houses, the walls and the terraces are one warm clay at
 * three or four strengths, and the road is the lime wash on top of it. Against that, three things are kept for
 * what they name. Blue glaze is the gate, the palace's one band, the lion wall and whatever has stepped down from
 * them. Green is the garden: it grows only on the mound and on Her, and it spills over every edge there. And
 * water is pale and moving wherever it falls, so that the eye follows it from Her top terrace down to the canal.
 * Gold is for the animals on the glaze and a few finials.
 */
const C = def.palette.colors;
const BRICK = C.brick!, GLAZE = C.glaze!, LEAF = C.leaf!, RIVER = C.river!, GOLD = C.gold!, LIME = C.lime!;
const BRICK_L = shiftHex(BRICK, 0.06), BRICK_D = shiftHex(BRICK, -0.09), BRICK_DD = shiftHex(BRICK, -0.19);
const GLAZE_L = shiftHex(GLAZE, 0.12), GLAZE_D = shiftHex(GLAZE, -0.07);
const LEAF_L = shiftHex(LEAF, 0.09), LEAF_D = shiftHex(LEAF, -0.09);
const LIME_D = shiftHex(LIME, -0.1);
/** The inside of an arch or a doorway: brick in deep shade, never black. */
const SHADE = '#5A3D2A';
const WOOD = '#7A5632', TRUNK = '#8E6B45', TRUNK_D = '#75553A', REED = '#C9B26B', REED_D = '#A8914F', CLAY = '#B86F4A', DATE = '#B8762A';
/** Falling and running water: the river's colour let down with white. */
const FALL = mixHex(RIVER, '#FFFFFF', 0.55), FOAM = '#F2FBF8';
const STONE = '#CFC6AE', STONE_D = '#B5AC95';

const MAP = new GameMap(def.map);
/** How far the surface of the river and the canal lies below the tile's own height (stage.ts draws it there). */
const WATER_DROP = 0.12;

/** Repeatable scatter: the garden must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;

/** Run `draw` on a face that looks along +z (or along +x when `side` is set), with local +z pointing out of it. */
function onFace(g: Geo, x: number, y: number, z: number, side: boolean, draw: () => void): void {
  g.push().at(x, y, z);
  if (side) g.rotY(Math.PI / 2);
  draw();
  g.pop();
}

/** A round-headed arch as a shallow dark recess on a face, its foot at the origin: what the terraces stand on. */
function archRecess(g: Geo, w: number, h: number, hex: string, d = 0.016): void {
  const r = w / 2, body = Math.max(0.02, h - r);
  g.box(0, 0, d / 2, w, body, d, hex);
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * (Math.PI / 2), a1 = ((i + 1) / 3) * (Math.PI / 2);
    g.box(0, body + Math.sin(a0) * r, d / 2, 2 * r * Math.cos(a0), (Math.sin(a1) - Math.sin(a0)) * r, d, hex);
  }
}

/** Vines over the lip of a wall on a face: `n` strands of different lengths hanging from `top`, and a tuft on the edge itself. */
function vines(g: Geo, w: number, top: number, n: number, seed: number, reach = 0.5): void {
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.3 + rnd(seed + i) * 0.4) * w) / n, len = (0.12 + rnd(seed * 3 + i) * reach) * Math.min(1, top / 0.6 + 0.2);
    g.box(x, top - len, 0.03, 0.06 + rnd(seed + i * 7) * 0.04, len + 0.03, 0.03, [LEAF, LEAF_D, LEAF_L][i % 3]!);
    if (i % 2 === 0) g.box(x + 0.02, top - len - 0.04, 0.035, 0.035, 0.05, 0.02, LEAF_L);
  }
  g.box(0, top, 0.0, w * 0.9, 0.05, 0.12, LEAF_D);
}

// ───────────────────────────── things that grow ─────────────────────────────

/** A date palm: a ringed trunk with a slight lean, a crown of drooping fronds, and the dates under it. */
function palm(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  g.push().at(x, y, z).rotY(n * 1.3 + x * 0.7).rotZ((rnd(n * 7 + x * 3 + z) - 0.5) * 0.22);
  for (let i = 0; i < 4; i++) g.cyl(0, i * 0.2 * k, 0, (0.07 - i * 0.008) * k, (0.062 - i * 0.008) * k, 0.2 * k, i % 2 ? TRUNK : TRUNK_D, 6);
  const top = 0.8 * k;
  for (let i = 0; i < 7; i++) {
    g.push().at(0, top, 0).rotY(i * 0.9).rotZ(-0.28 - (i % 2) * 0.3);
    g.box(0.22 * k, 0, 0, 0.44 * k, 0.03 * k, 0.13 * k, i % 2 ? LEAF : LEAF_D);
    g.push().at(0.42 * k, 0, 0).rotZ(-0.5).box(0.1 * k, 0, 0, 0.2 * k, 0.025 * k, 0.09 * k, i % 2 ? LEAF_D : LEAF).pop();
    g.pop();
  }
  g.sphere(0, top, 0, 0.075 * k, LEAF_D, 5);
  for (const s of [-1, 1]) g.sphere(s * 0.07 * k, top - 0.09 * k, 0.04 * k, 0.045 * k, DATE, 5);
  g.pop();
}

/** A garden tree. Variant 2 is a cypress: tall, narrow and dark, for a different outline among the round ones. */
function tree(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  if (n % 3 === 2) {
    g.cyl(x, y, z, 0.04 * k, 0.04 * k, 0.14 * k, TRUNK_D, 5);
    g.cone(x, y + 0.12 * k, z, 0.17 * k, 0.5 * k, LEAF_D, 7).cone(x, y + 0.42 * k, z, 0.12 * k, 0.5 * k, shiftHex(LEAF_D, 0.03), 7);
    return;
  }
  g.cyl(x, y, z, 0.07 * k, 0.05 * k, 0.36 * k, TRUNK_D, 6);
  g.dome(x, y + 0.3 * k, z, 0.34 * k, LEAF, 8, 3, 1.1).dome(x + 0.2 * k, y + 0.28 * k, z + 0.14 * k, 0.24 * k, LEAF_L, 7, 3, 1.1);
  g.dome(x - 0.18 * k, y + 0.32 * k, z + 0.1 * k, 0.22 * k, LEAF_D, 7, 3, 1.1);
  // Blossom or fruit: a few pale and gold points, which is all a flat colour needs to be a tree in flower.
  for (let i = 0; i < 4; i++)
    g.sphere(x + (rnd(i + z * 3 + n) - 0.5) * 0.5 * k, y + (0.42 + rnd(i * 3 + x) * 0.2) * k, z + 0.3 * k * rnd(i * 7 + x + n), 0.03 * k, i % 2 ? GOLD : LIME, 5);
}

/** A bed of low shrubs with a few flowers in it. */
function shrubs(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + n, r = 0.2 * k * (i ? 1 : 0);
    g.dome(x + Math.cos(a) * r, y, z + Math.sin(a) * r, (0.15 - (i % 2) * 0.03) * k, [LEAF, LEAF_D, LEAF_L][(i + n) % 3]!, 6, 2, 0.9);
  }
  g.sphere(x + 0.1 * k, y + 0.13 * k, z + 0.12 * k, 0.03 * k, GOLD, 5).sphere(x - 0.16 * k, y + 0.1 * k, z + 0.06 * k, 0.03 * k, LIME, 5);
}

/** Reeds: a clump of thin blades with a few seed heads. Stands on a bank, or in the shallows beside one. */
function reeds(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  for (let i = 0; i < 8; i++) {
    const a = rnd(n * 13 + i) * 6.3, r = 0.06 + rnd(n * 17 + i) * 0.22, h = (0.26 + rnd(n * 19 + i) * 0.28) * k;
    g.push().at(x + Math.cos(a) * r, y, z + Math.sin(a) * r).rotZ((rnd(n * 23 + i) - 0.5) * 0.5);
    g.box(0, 0, 0, 0.024, h, 0.024, i % 3 ? REED_D : LEAF);
    if (i % 4 === 0) g.box(0, h, 0, 0.04, 0.09, 0.04, WOOD);
    g.pop();
  }
}

// ───────────────────────────── brick and glaze ─────────────────────────────

/** Stepped merlons along a run on local x, standing on y: the crenellation every wall in this city has. */
function merlons(g: Geo, x0: number, x1: number, y: number, z: number, d: number, hex: string, size = 0.2): void {
  const n = Math.max(1, Math.round((x1 - x0) / (size * 1.6)));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    g.box(x, y, z, size, size * 0.5, d, hex).box(x, y + size * 0.5, z, size * 0.5, size * 0.4, d, hex);
  }
}

/**
 * One animal of the glazed reliefs on a face (local x along the wall, y up), striding towards `dir`. Simple
 * blocks, as the bricks themselves make them: a bull with a horn, a dragon with a long neck and a raised tail, a
 * lion with a mane.
 */
function relief(g: Geo, kind: 'bull' | 'dragon' | 'lion', dir: number, k: number, hex: string, trim: string): void {
  const t = 0.014, z = 0.016 + t / 2;
  const b = (x: number, y: number, w: number, h: number, c = hex): void => void g.box(x * dir * k, y * k, z, w * k, h * k, t, c);
  for (const lx of [-0.12, -0.06, 0.07, 0.13]) b(lx, 0, 0.03, 0.1);
  if (kind === 'bull') {
    b(0, 0.1, 0.32, 0.11);
    b(0.19, 0.13, 0.09, 0.1);
    b(0.22, 0.23, 0.03, 0.06, trim);
    b(-0.17, 0.07, 0.02, 0.12, trim);
  } else if (kind === 'dragon') {
    b(0, 0.1, 0.3, 0.08);
    b(0.15, 0.16, 0.045, 0.16);
    b(0.2, 0.3, 0.1, 0.045);
    b(0.17, 0.345, 0.02, 0.06, trim);
    b(-0.16, 0.14, 0.03, 0.17);
    b(-0.13, 0.3, 0.06, 0.03, trim);
  } else {
    b(0, 0.11, 0.34, 0.12);
    b(0.13, 0.12, 0.08, 0.16, trim);
    b(0.2, 0.17, 0.09, 0.1);
    b(-0.19, 0.15, 0.03, 0.1);
    b(-0.21, 0.25, 0.06, 0.03, trim);
  }
}

/** A row of small gold rosettes on a pale band, on a face: the gate's ornament, as squares set on their corners. */
function rosettes(g: Geo, w: number, n: number, band = LIME): void {
  g.box(0, 0, 0.012, w, 0.07, 0.02, band);
  for (let i = 0; i < n; i++) g.push().at(-w / 2 + ((i + 0.5) * w) / n, 0.035, 0.026).rotZ(Math.PI / 4).box(0, -0.018, 0, 0.036, 0.036, 0.008, GOLD).pop();
}

/** One tower of the gate: blue glaze from foot to crown, three rows of animals on both faces the camera sees. */
function gateTower(g: Geo, x: number, y: number, z: number, w: number, h: number, flip: number): void {
  g.box(x, y, z, w + 0.06, 0.12, w + 0.06, GLAZE_D);
  g.box(x, y, z, w, h, w, GLAZE, false, GLAZE_L);
  for (const side of [false, true]) {
    const fx = side ? x + w / 2 : x, fz = side ? z : z + w / 2;
    onFace(g, fx, y + 0.14, fz, side, () => rosettes(g, w, 6));
    onFace(g, fx, y + h - 0.28, fz, side, () => rosettes(g, w, 6));
    for (let r = 0; r < 3; r++)
      onFace(g, fx, y + 0.34 + r * 0.46, fz, side, () => relief(g, r % 2 ? 'dragon' : 'bull', side ? 1 : flip, 1.05, r % 2 ? LIME : GOLD, r % 2 ? GOLD : LIME));
  }
  // The crown: a pale course and stepped merlons on the two faces that show.
  g.box(x, y + h, z, w + 0.08, 0.06, w + 0.08, LIME, false, GLAZE_L);
  merlons(g, x - w / 2, x + w / 2, y + h + 0.06, z + w / 2 - 0.05, 0.1, GLAZE, 0.22);
  g.push().at(x + w / 2 - 0.05, 0, z).rotY(Math.PI / 2);
  merlons(g, -w / 2, w / 2, y + h + 0.06, 0, 0.1, GLAZE, 0.22);
  g.pop();
}

/** A flat-roofed house of mud brick. `n` picks its size, its wash and what is on the roof. */
function house(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  const w = (0.8 - (n % 2) * 0.1) * k, d = (0.74 - ((n >> 1) % 2) * 0.08) * k, h = (0.48 + (n % 3) * 0.13) * k;
  const wall = n % 4 === 3 ? LIME_D : [BRICK, BRICK_L, BRICK_D][n % 3]!;
  g.box(x, y, z, w, h, d, wall);
  g.box(x, y + h, z, w + 0.05, 0.06, d + 0.05, shiftHex(wall, -0.05), false, shiftHex(wall, 0.03));
  g.box(x, y + h + 0.06, z, w - 0.14, 0.004, d - 0.14, shiftHex(wall, -0.03));
  onFace(g, x - w * 0.2, y, z + d / 2, false, () => g.box(0, 0, 0.008, 0.16 * k, 0.3 * k, 0.016, SHADE));
  onFace(g, x + w * 0.22, y + h * 0.5, z + d / 2, false, () => g.box(0, 0, 0.008, 0.1 * k, 0.1 * k, 0.016, SHADE));
  onFace(g, x + w / 2, y + h * 0.45, z - d * 0.1, true, () => g.box(0, 0, 0.008, 0.1 * k, 0.13 * k, 0.016, SHADE));
  // The ends of the roof beams, a row of dots under the parapet.
  for (let i = 0; i < 5; i++) g.box(x - w / 2 + ((i + 0.5) * w) / 5, y + h - 0.09 * k, z + d / 2 + 0.01, 0.04, 0.04, 0.02, WOOD);
  const top = y + h + 0.06;
  if (n % 4 === 1) {
    // An upper room at the back of the roof, with its own door on to it.
    g.box(x - w * 0.15, top, z - d * 0.18, w * 0.55, 0.3 * k, d * 0.5, shiftHex(wall, 0.03), false, shiftHex(wall, 0.06));
    onFace(g, x - w * 0.15, top, z - d * 0.18 + d * 0.25, false, () => g.box(0, 0, 0.008, 0.12 * k, 0.2 * k, 0.016, SHADE));
  } else if (n % 4 === 2) {
    // A striped awning on four poles: somebody sleeps up here in summer.
    for (const [dx, dz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]] as const) g.box(x + dx * k, top, z + dz * k, 0.03, 0.26 * k, 0.03, WOOD);
    for (let i = 0; i < 4; i++) g.box(x - 0.21 * k + i * 0.14 * k, top + 0.26 * k, z, 0.14 * k, 0.02, 0.5 * k, i % 2 ? LIME : GLAZE_L);
  } else if (n % 4 === 0) {
    // Jars on the roof and a ladder up to them.
    g.cyl(x + 0.14 * k, top, z - 0.1 * k, 0.07 * k, 0.05 * k, 0.14 * k, CLAY, 6).cyl(x - 0.06 * k, top, z - 0.16 * k, 0.05 * k, 0.04 * k, 0.1 * k, CLAY, 6);
    g.push().at(x + w / 2 + 0.07, y, z + d * 0.22).rotZ(0.16);
    for (const s of [-0.07, 0.07]) g.box(0, 0, s, 0.02, h + 0.1, 0.02, WOOD);
    for (let i = 1; i < 5; i++) g.box(0, (i * (h + 0.1)) / 5, 0, 0.02, 0.02, 0.16, WOOD);
    g.pop();
  }
}

/** Clay water jars: three of them, one on its side. */
function jars(g: Geo, x: number, y: number, z: number, k = 1): void {
  for (const [dx, dz, s] of [[-0.14, -0.06, 1], [0.1, -0.12, 0.8]] as const) {
    g.cyl(x + dx * k, y, z + dz * k, 0.05 * s * k, 0.09 * s * k, 0.1 * s * k, CLAY, 7);
    g.cyl(x + dx * k, y + 0.1 * s * k, z + dz * k, 0.09 * s * k, 0.04 * s * k, 0.1 * s * k, CLAY, 7).cyl(x + dx * k, y + 0.2 * s * k, z + dz * k, 0.04 * s * k, 0.055 * s * k, 0.035 * s * k, shiftHex(CLAY, 0.06), 7);
  }
  g.push().at(x + 0.08 * k, y + 0.06 * k, z + 0.14 * k).rotZ(Math.PI / 2).rotX(0.5).cyl(0, -0.1 * k, 0, 0.04 * k, 0.07 * k, 0.2 * k, shiftHex(CLAY, -0.05), 7).pop();
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her proportions, shared with the falling water and the screw in `animate`. Five terraces that share their back
 * corner and step in from the two faces the camera sees, so every ledge and every arcade is in view.
 */
const HER = { tiers: 5, th: 0.66, fx: 0.5, fz: 0.5, sx: 0.5, sz: 0.42, xb: -2.45, zb: -1.95 } as const;
const herX = (i: number): number => HER.fx - i * HER.sx;
const herZ = (i: number): number => HER.fz - i * HER.sz;
/** Where the water falls on each tier's front face, in Her own space: a little further left each time, so it steps down. */
const HER_FALLS = [-1.0, -1.2, -1.4, -1.6, -1.8];
/** The screw: its two ends in Her own space. It lies against the terraces' east side like a ladder. */
const SCREW = { ax: 1.05, ay: 0.12, bx: -1.4, by: 3.45, z: -1.62 } as const;

/** A small planting for one of Her ledges: `kind` 0 shrub, 1 tree, 2 palm, 3 cypress. */
function planting(g: Geo, x: number, y: number, z: number, kind: number, seed: number): void {
  if (kind === 2) palm(g, x, y, z, 0.42 + rnd(seed) * 0.1, seed);
  else if (kind === 1) tree(g, x, y, z, 0.4 + rnd(seed) * 0.1, seed % 2);
  else if (kind === 3) tree(g, x, y, z, 0.5, 2);
  else {
    g.dome(x, y, z, 0.1, [LEAF, LEAF_L, LEAF_D][seed % 3]!, 6, 2, 0.8).dome(x + 0.09, y, z + 0.04, 0.07, LEAF_D, 5, 2, 0.8);
    g.sphere(x + 0.03, y + 0.08, z + 0.07, 0.022, seed % 2 ? GOLD : LIME, 5);
  }
}

/**
 * Her: the gardens. Five brick terraces on arcades, each smaller than the one below, every ledge a bed of trees,
 * palms and shrubs with vines hanging over its edge; thin falls of water step down the front from tier to tier;
 * the screw that fetches the water back lies up the east side; and on the top terrace a pavilion over the cistern
 * with the garden's tallest palm beside it. The road walks in through the great arch at the foot.
 */
function monument(g: Geo): void {
  const { tiers, th, xb, zb } = HER;
  for (let i = 0; i < tiers; i++) {
    const y = i * th, x1 = herX(i), z1 = herZ(i), w = x1 - xb, d = z1 - zb, cx = (xb + x1) / 2, cz = (zb + z1) / 2;
    const brick = i % 2 ? BRICK_L : BRICK;
    g.box(cx, y, cz, w, th, d, brick, false, LEAF);
    // A pier at the corner the camera looks at, so each terrace has an edge.
    g.box(x1 - 0.04, y, z1 - 0.04, 0.14, th - 0.06, 0.14, BRICK_D);
    g.box(cx, y, cz, w + 0.03, 0.07, d + 0.03, BRICK_D);
    g.box(cx + 0.02, y + th - 0.06, cz + 0.02, w + 0.04, 0.06, d + 0.04, LIME, false, LEAF_D);
    // The arcade on the front, leaving out the bay the water falls down.
    const fall = HER_FALLS[i]!;
    for (let x = x1 - 0.34; x - 0.2 > xb; x -= 0.46) {
      if (Math.abs(x - fall) < 0.26 || (i === 0 && Math.abs(x) < 0.52)) continue;
      onFace(g, x, y + 0.07, z1, false, () => archRecess(g, 0.32, th * 0.66, SHADE));
    }
    // And on the east side.
    for (let z = z1 - 0.34; z - 0.2 > zb; z -= 0.45) onFace(g, x1, y + 0.07, z, true, () => archRecess(g, 0.32, th * 0.66, SHADE));
    // The fall: a pale stroke under a stone lip, and the pool it lands in.
    onFace(g, fall, y, z1, false, () => {
      g.box(0, 0, 0.02, 0.16, th, 0.03, FALL).box(0, th - 0.05, 0.05, 0.26, 0.07, 0.1, STONE);
    });
    if (i > 0) g.disc(fall, y + 0.012, z1 + 0.15, 0.16, FALL, 10);
    // Vines over both edges of the ledge.
    onFace(g, cx, y, z1, false, () => vines(g, w - 0.3, th - 0.02, Math.max(2, Math.round(w * 1.5)), i * 11 + 3, 0.2));
    onFace(g, x1, y, cz, true, () => vines(g, d - 0.3, th - 0.02, Math.max(2, Math.round(d * 1.5)), i * 13 + 5, 0.2));
    if (i === tiers - 1) continue;
    // The planting, on the front ledge and on the east one. The water's own bay is left as a path of stone.
    const top = y + th, zl = (herZ(i + 1) + z1) / 2, xl = (herX(i + 1) + x1) / 2;
    let s = i * 17;
    for (let x = x1 - 0.22; x - 0.15 > xb; x -= 0.5, s++) {
      if (Math.abs(x - fall) < 0.2 || Math.abs(x - HER_FALLS[i + 1]!) < 0.2) continue;
      planting(g, x, top, zl + (rnd(s) - 0.5) * 0.1, [0, 1, 0, 2, 0, 3, 1][s % 7]!, s);
    }
    for (let z = herZ(i + 1) - 0.22; z - 0.15 > zb; z -= 0.5, s++) {
      if (Math.abs(z - SCREW.z) < 0.26) continue;
      planting(g, xl + (rnd(s) - 0.5) * 0.1, top, z, [1, 0, 2, 0, 3][s % 5]!, s);
    }
  }
  // The great arch at the foot, where the road comes in: pale stone round a dark mouth, a gold boss over it.
  onFace(g, 0, 0, herZ(0), false, () => {
    g.box(0, 0, 0.02, 0.72, 0.5, 0.04, LIME);
    g.push().at(0, 0, 0.03);
    archRecess(g, 0.52, 0.46, SHADE, 0.02);
    g.pop();
    g.push().at(0, 0.44, 0.05).rotZ(Math.PI / 4).box(0, -0.035, 0, 0.07, 0.07, 0.016, GOLD).pop();
  });
  // The top terrace: the cistern under its pavilion, a channel to the first fall, the tallest palm and one round tree.
  const ty = tiers * th, tx = (xb + herX(tiers - 1)) / 2, tz = (zb + herZ(tiers - 1)) / 2;
  g.box(tx - 0.12, ty, tz - 0.1, 0.44, 0.1, 0.4, STONE, false, FALL);
  for (const [dx, dz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]] as const) g.box(tx - 0.12 + dx, ty + 0.1, tz - 0.1 + dz, 0.05, 0.36, 0.05, LIME);
  g.box(tx - 0.12, ty + 0.46, tz - 0.1, 0.56, 0.05, 0.52, LIME, false, BRICK_L);
  merlons(g, tx - 0.4, tx + 0.16, ty + 0.51, tz + 0.13, 0.06, GLAZE, 0.14);
  g.sphere(tx - 0.12, ty + 0.62, tz - 0.1, 0.05, GOLD, 6).box(tx - 0.12, ty + 0.51, tz - 0.1, 0.03, 0.1, 0.03, GOLD);
  g.box(HER_FALLS[tiers - 1]!, ty + 0.004, (tz + herZ(tiers - 1)) / 2 + 0.1, 0.1, 0.012, 0.3, FALL);
  palm(g, tx + 0.28, ty, tz + 0.08, 0.95, 3);
  tree(g, tx - 0.3, ty, tz + 0.2, 0.5, 1);
  // The screw's bed: a wooden trough up the east side on a post at every ledge. The turning part is in `animate`.
  const dx = SCREW.bx - SCREW.ax, dy = SCREW.by - SCREW.ay, len = Math.hypot(dx, dy);
  g.push().at(SCREW.ax, SCREW.ay, SCREW.z).rotZ(Math.atan2(-dx, dy));
  g.box(-0.06, 0, 0, 0.04, len, 0.2, WOOD).cyl(0, 0, 0, 0.03, 0.03, len, GOLD, 6);
  for (let i = 0; i <= 6; i++) g.box(-0.03, (i * len) / 6 - (i === 6 ? 0.05 : 0), 0, 0.1, 0.05, 0.24, TRUNK_D);
  g.pop();
  for (let i = 0; i < tiers; i++) {
    const y = (i + 1) * th, x = SCREW.ax + ((y - SCREW.ay) / dy) * dx + 0.06;
    g.box(x, y, SCREW.z, 0.05, 0.12, 0.05, WOOD);
  }
  // Its foot stands in a small stone basin.
  g.box(SCREW.ax + 0.04, 0, SCREW.z, 0.4, 0.09, 0.3, STONE, false, FALL);
}

// ───────────────────────────── the board ─────────────────────────────

/** The three falls of the board's own terraces: the tile above, the way the wall faces, and how far the water drops. */
const FALLS: { x: number; z: number; side: boolean }[] = [
  { x: 4, z: 3, side: false },
  { x: 4, z: 6, side: false },
  { x: 9, z: 6, side: true },
];
const isFall = (t: Tile, side: boolean): boolean => FALLS.some((f) => f.x === t.x && f.z === t.z && f.side === side);
/** A ford: the tile, and whether the channel that crosses it runs along x (the palace spout's) or along z (the garden's stream). */
const FORDS = WATERING.fords.map(([x, z]) => ({ x, z, alongX: x === 12 }));
/** Where a sluice board stands, at the upstream edge of a ford, on the scenery tile above it. */
const SLUICES = [
  { x: 4, z: 4.44, alongX: false },
  { x: 4, z: 8.44, alongX: false },
  { x: 11.44, z: 6, alongX: true },
];

/** A length of open channel on the ground: a brick-lined runnel with a thread of water in it. */
function channel(g: Geo, x: number, y: number, z: number, len: number, alongX: boolean): void {
  const w = 0.3;
  g.box(x, y, z, alongX ? len : w, 0.035, alongX ? w : len, BRICK_D, false, BRICK_DD);
  g.box(x, y + 0.036, z, alongX ? len : 0.1, 0.004, alongX ? 0.1 : len, RIVER);
}

/** A square brick basin with water standing in it. */
function basin(g: Geo, x: number, y: number, z: number, w = 0.74): void {
  g.box(x, y, z, w, 0.12, w, BRICK_D, false, LIME);
  g.box(x, y + 0.12, z, w - 0.16, 0.004, w - 0.16, RIVER);
  g.box(x - 0.1, y + 0.125, z + 0.06, 0.2, 0.003, 0.03, FALL);
}

const scenery: WorldArt['scenery'] = {
  /**
   * The garden's terrace walls, dressed on the faces the camera sees: a blind arch to every bay, which is what the
   * terraces are said to have stood on; a pale coping; and green hanging over the edge. Where a stream comes over,
   * the bay has a stone spout and a stroke of falling water instead (it moves in `animate`).
   */
  terraces(g) {
    for (const t of MAP.tiles) {
      if (t.type === 'VOID' || t.type === 'WATER') continue;
      for (const side of [true, false]) {
        const nb = MAP.tile(t.x + (side ? 1 : 0), t.z + (side ? 0 : 1));
        if (!nb || nb.type === 'VOID' || nb.type === 'WATER') continue;
        const h = t.y - nb.y;
        if (h < 0.9 || (isPath(t) && isPath(nb))) continue;
        const seed = t.x * 31 + t.z * 17 + (side ? 7 : 0);
        onFace(g, t.x + (side ? 0.5 : 0), nb.y, t.z + (side ? 0 : 0.5), side, () => {
          g.box(-0.5, 0, 0.02, 0.1, h - 0.07, 0.04, BRICK_D);
          g.box(0, h - 0.07, 0.03, 1, 0.07, 0.06, LIME);
          if (isFall(t, side)) {
            g.box(0, 0, 0.025, 0.2, h - 0.04, 0.03, FALL).box(0, h - 0.1, 0.07, 0.3, 0.1, 0.14, STONE);
            return;
          }
          g.push().at(0.02, 0, 0);
          archRecess(g, 0.56, h * 0.72, SHADE);
          g.pop();
          // Green over the edge wherever the ground above is garden and not road.
          if (!isPath(t)) vines(g, 0.8, h - 0.05, 2 + Math.floor(rnd(seed) * 3), seed, 0.45);
        });
      }
    }
  },

  /**
   * The water's way down: the basins the falls land in, the open channels between them, and the fords, where a
   * channel crosses the road under two rows of stepping stones. A sluice frame stands at the head of three of the
   * fords; its board, and the water that covers the stones when it lifts, are in `animate`.
   */
  waterworks(g) {
    basin(g, 4, groundAt(4, 4), 3.86);
    channel(g, 4, groundAt(4, 4), 4.36, 0.3, false);
    channel(g, 4, groundAt(4, 6), 6, 1, false);
    basin(g, 4, groundAt(4, 7), 6.86);
    channel(g, 4, groundAt(4, 7), 7.36, 0.3, false);
    channel(g, 4, groundAt(4, 8), 8, 1, false);
    basin(g, 9, groundAt(9, 6), 6, 0.6);
    channel(g, 9.42, groundAt(9, 6), 6, 0.16, true);
    basin(g, 9.86, groundAt(10, 6), 6);
    channel(g, 10.36, groundAt(10, 6), 6, 0.3, true);
    channel(g, 11, groundAt(11, 6), 6, 1, true);
    // The stream from Her foot to the first ford.
    for (const f of FORDS) {
      const y = groundAt(f.x, f.z);
      g.box(f.x, y, f.z, f.alongX ? 1 : 0.42, 0.006, f.alongX ? 0.42 : 1, BRICK_DD);
      g.box(f.x, y + 0.006, f.z, f.alongX ? 1 : 0.14, 0.003, f.alongX ? 0.14 : 1, RIVER);
      // Stepping stones: two to a stride, three strides to the road's width.
      for (const a of [-0.11, 0.11])
        for (const b of [-0.3, 0, 0.3]) g.box(f.x + (f.alongX ? b : a), y, f.z + (f.alongX ? a : b), 0.15, 0.03, 0.15, STONE, false, LIME);
    }
    for (const s of SLUICES) {
      const y = groundAt(s.x, s.z);
      for (const o of [-0.2, 0.2]) g.box(s.x + (s.alongX ? 0 : o), y, s.z + (s.alongX ? o : 0), 0.05, 0.34, 0.05, WOOD);
      g.box(s.x, y + 0.34, s.z, s.alongX ? 0.06 : 0.5, 0.04, s.alongX ? 0.5 : 0.06, WOOD);
    }
  },

  /** The banks: reeds standing in the shallows along the river and the canal, thicker towards the front. */
  banks(g) {
    // Water shut in between two banks is drawn by the stage as all foam. Give the canal its colour back, with the
    // foam left as a rim and two ripple marks, so it reads as water.
    const land = (x: number, z: number): boolean => {
      const n = MAP.tile(x, z);
      return !!n && n.type !== 'VOID' && n.type !== 'WATER';
    };
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER') continue;
      const xm = land(t.x - 1, t.z), xp = land(t.x + 1, t.z), zm = land(t.x, t.z - 1), zp = land(t.x, t.z + 1);
      if (!((xm || zp) && (xp || zp) && (xp || zm) && (xm || zm))) continue;
      const y = t.y - 0.094, x0 = t.x - (xm ? 0.4 : 0.5), x1 = t.x + (xp ? 0.4 : 0.5), z0 = t.z - (zm ? 0.4 : 0.5), z1 = t.z + (zp ? 0.4 : 0.5);
      g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], RIVER, true);
      g.box(t.x - 0.1, y, t.z - 0.14, 0.34, 0.003, 0.03, shiftHex(RIVER, 0.1)).box(t.x + 0.12, y, t.z + 0.18, 0.26, 0.003, 0.03, shiftHex(RIVER, 0.1));
    }
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER' || MAP.bridgeOver(t.x, t.z)) continue;
      const y = t.y - WATER_DROP;
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'WATER' || nb.type === 'VOID') continue;
        const seed = t.x * 13 + t.z * 29 + dx * 3 + dz * 5;
        if (rnd(seed) > (isPath(nb) ? 0.25 : 0.5)) continue;
        reeds(g, t.x + dx * 0.36 + (rnd(seed + 1) - 0.5) * (dx ? 0 : 0.5), y, t.z + dz * 0.36 + (rnd(seed + 2) - 0.5) * (dz ? 0 : 0.5), 0.8 + rnd(seed + 3) * 0.4, seed);
      }
    }
  },

  /**
   * The gate: two towers of blue glazed brick with the road between them and an arch over it, high enough for
   * anything that walks this road. Rows of bulls and dragons in relief, bands of rosettes, stepped merlons. No
   * script and no device: the animals are the ornament.
   */
  gate(g, it, y) {
    const w = 0.84, h = 2.1, x0 = it.x, x1 = it.x + 2, cx = it.x + 1, z = it.z + 0.04;
    gateTower(g, x0, y, z, w, h, 1);
    gateTower(g, x1, y, z, w, h, -1);
    const span = x1 - x0 - w;
    g.arch(cx, y, z, span, 1.95, 0.5, GLAZE, 0.08);
    g.box(cx, y + 1.95, z, span, 0.13, 0.52, GLAZE, false, GLAZE_L);
    onFace(g, cx, y + 1.98, z + 0.26, false, () => rosettes(g, span, 8));
    merlons(g, cx - span / 2, cx + span / 2, y + 2.08, z + 0.2, 0.1, GLAZE, 0.2);
  },

  /** The city wall along the front: mud brick, a darker foot, stepped merlons and a buttress every tile and a half. */
  cityWall(g, it, y) {
    const n = it.n ?? 2, x0 = it.x - n / 2, x1 = it.x + n / 2, z = it.z + 0.18;
    g.box(it.x, y, z, n, 0.46, 0.34, BRICK, false, BRICK_L);
    g.box(it.x, y, z + 0.02, n, 0.1, 0.36, BRICK_D);
    merlons(g, x0, x1, y + 0.46, z + 0.1, 0.12, BRICK, 0.2);
    for (let x = x0 + 0.5; x < x1; x += 1.5) {
      g.box(x, y, z + 0.03, 0.34, 0.58, 0.42, BRICK_L, false, LIME_D);
      merlons(g, x - 0.17, x + 0.17, y + 0.58, z + 0.17, 0.1, BRICK_L, 0.16);
    }
  },

  /** The same wall up the east edge of the city. */
  cityWallEast(g, it, y) {
    const n = it.n ?? 2, z0 = it.z - n / 2, z1 = it.z + n / 2, x = it.x + 0.18;
    g.box(x, y, it.z, 0.34, 0.46, n, BRICK, false, BRICK_L);
    g.box(x + 0.02, y, it.z, 0.36, 0.1, n, BRICK_D);
    g.push().at(x + 0.1, 0, 0).rotY(Math.PI / 2);
    merlons(g, -z1, -z0, y + 0.46, 0, 0.12, BRICK, 0.2);
    g.pop();
    for (let z = z0 + 1; z < z1; z += 2) g.box(x + 0.03, y, z, 0.42, 0.58, 0.34, BRICK_L, false, LIME_D);
  },

  /**
   * The wall of striding lions beside the processional way: a glazed panel on a brick foot, a lion to every tile,
   * on the face that looks at the road and at the camera.
   */
  lionWall(g, it, y) {
    const n = it.n ?? 2, x = it.x - 0.06, d = 0.28;
    g.box(x, y, it.z, d + 0.04, 0.12, n - 0.08, BRICK_D);
    g.box(x, y + 0.12, it.z, d, 0.46, n - 0.12, GLAZE, false, GLAZE_L);
    g.box(x, y + 0.58, it.z, d + 0.04, 0.05, n - 0.08, LIME, false, GLAZE_L);
    g.push().at(x + d / 2 - 0.05, 0, 0).rotY(Math.PI / 2);
    merlons(g, -(it.z + n / 2 - 0.06), -(it.z - n / 2 + 0.06), y + 0.63, 0, 0.1, GLAZE, 0.18);
    g.pop();
    for (let i = 0; i < n; i++) {
      const z = it.z - n / 2 + i + 0.5;
      onFace(g, x + d / 2, y + 0.2, z, true, () => relief(g, 'lion', -1, 1.25, GOLD, LIME));
    }
    onFace(g, x + d / 2, y + 0.125, it.z, true, () => rosettes(g, n - 0.14, n * 5));
  },

  /** A brazier on a tripod, banked low: a glow, not a flame. */
  brazier(g, it, y) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      g.push().at(it.x + Math.cos(a) * 0.1, y, it.z + Math.sin(a) * 0.1).rotZ(Math.cos(a) * 0.25).rotX(-Math.sin(a) * 0.25).box(0, 0, 0, 0.025, 0.3, 0.025, WOOD).pop();
    }
    g.cyl(it.x, y + 0.28, it.z, 0.09, 0.14, 0.08, BRICK_DD, 8, '#E8944A');
    g.sphere(it.x + 0.03, y + 0.36, it.z, 0.035, GOLD, 5).sphere(it.x - 0.04, y + 0.36, it.z + 0.03, 0.03, '#E8944A', 5);
    g.box(it.x - 0.24, y, it.z, 0.1, 0.1, 0.9, BRICK_D, false, LIME_D);
  },

  /** A palm in a glazed pot, on the kerb. */
  potPalm(g, it, y) {
    g.box(it.x - 0.24, y, it.z, 0.1, 0.1, 0.9, BRICK_D, false, LIME_D);
    g.cyl(it.x + 0.12, y, it.z, 0.1, 0.14, 0.18, GLAZE, 7, BRICK_DD).cyl(it.x + 0.12, y + 0.18, it.z, 0.15, 0.15, 0.03, GOLD, 7, BRICK_DD);
    palm(g, it.x + 0.12, y + 0.18, it.z, 0.48, 1);
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
  },

  /**
   * The palace beside the gardens: one long block of niched mud brick under a band of blue glaze, a tall doorway,
   * a tower at each front corner and a smaller upper storey. Lower than Her first two terraces.
   */
  palace(g, it, y) {
    const cx = it.x, cz = it.z, w = 2.76, d = 1.76, h = 1.1, fz = cz + d / 2, fx = cx + w / 2;
    g.box(cx, y, cz, w, h, d, BRICK_L, false, BRICK);
    g.box(cx, y, cz, w + 0.06, 0.1, d + 0.06, BRICK_D);
    // The niched front: a buttress strip to every bay, on both faces that show.
    for (let i = 0; i < 9; i++) g.box(cx - w / 2 + 0.16 + i * 0.305, y + 0.1, fz + 0.02, 0.12, h - 0.38, 0.04, i === 4 ? BRICK_L : BRICK);
    for (let i = 0; i < 6; i++) g.box(fx + 0.02, y + 0.1, cz - d / 2 + 0.15 + i * 0.29, 0.04, h - 0.38, 0.12, BRICK);
    onFace(g, cx, y + h - 0.27, fz, false, () => {
      g.box(0, 0, 0.012, w, 0.16, 0.024, GLAZE);
      g.push().at(0, 0.045, 0.014);
      rosettes(g, w - 0.1, 16, GLAZE);
      g.pop();
    });
    onFace(g, fx, y + h - 0.27, cz, true, () => {
      g.box(0, 0, 0.012, d, 0.16, 0.024, GLAZE);
      g.push().at(0, 0.045, 0.014);
      rosettes(g, d - 0.1, 10, GLAZE);
      g.pop();
    });
    onFace(g, cx, y + 0.1, fz, false, () => {
      g.box(0, 0, 0.03, 0.52, 0.76, 0.06, GLAZE);
      g.push().at(0, 0, 0.05);
      archRecess(g, 0.36, 0.66, SHADE, 0.02);
      g.pop();
    });
    g.box(cx, y + h, cz, w + 0.06, 0.05, d + 0.06, LIME, false, BRICK);
    merlons(g, cx - w / 2, cx + w / 2, y + h + 0.05, fz - 0.03, 0.1, BRICK_L, 0.2);
    g.push().at(fx - 0.03, 0, 0).rotY(Math.PI / 2);
    merlons(g, -(cz + d / 2), -(cz - d / 2), y + h + 0.05, 0, 0.1, BRICK_L, 0.2);
    g.pop();
    for (const tx of [cx - w / 2 + 0.24, fx - 0.24]) {
      g.box(tx, y, fz - 0.2, 0.5, h + 0.34, 0.5, BRICK, false, BRICK_L);
      g.box(tx, y + h + 0.34, fz - 0.2, 0.56, 0.05, 0.56, LIME, false, BRICK_L);
      merlons(g, tx - 0.25, tx + 0.25, y + h + 0.39, fz + 0.02, 0.08, BRICK, 0.18);
      onFace(g, tx, y + h - 0.02, fz + 0.05, false, () => g.box(0, 0, 0.008, 0.1, 0.2, 0.016, SHADE));
    }
    // The upper storey, set back, with a row of small windows.
    g.box(cx - 0.1, y + h + 0.05, cz - 0.3, 1.5, 0.4, 0.9, BRICK, false, BRICK_L);
    g.box(cx - 0.1, y + h + 0.45, cz - 0.3, 1.56, 0.04, 0.96, LIME, false, BRICK_L);
    for (let i = 0; i < 4; i++) onFace(g, cx - 0.1 - 0.54 + i * 0.36, y + h + 0.17, cz + 0.15, false, () => g.box(0, 0, 0.008, 0.1, 0.16, 0.016, SHADE));
    merlons(g, cx - 0.85, cx + 0.65, y + h + 0.49, cz + 0.12, 0.08, BRICK, 0.16);
  },

  palm(g, it, y) {
    palm(g, it.x, y, it.z, 1.15 * (it.scale ?? 1), it.n ?? 0);
  },
  tree(g, it, y) {
    tree(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
  },
  shrubs(g, it, y) {
    shrubs(g, it.x, y, it.z, it.scale ?? 1, it.n ?? 0);
  },
  /** The grove inside the road's loop: three date palms of different heights over a little undergrowth. */
  palmGrove(g, it, y) {
    palm(g, it.x - 0.25, y, it.z - 0.22, 1.05, 0);
    palm(g, it.x + 0.24, y, it.z - 0.06, 1.3, 1);
    palm(g, it.x - 0.04, y, it.z + 0.28, 0.85, 2);
    g.dome(it.x - 0.3, y, it.z + 0.1, 0.08, LEAF, 5, 2, 0.8);
  },
  reedBed(g, it, y) {
    reeds(g, it.x - 0.18, y, it.z + 0.1, 1, (it.n ?? 0) + it.x);
    reeds(g, it.x + 0.2, y, it.z - 0.12, 0.85, (it.n ?? 0) + it.z + 5);
  },
  jars(g, it, y) {
    jars(g, it.x, y, it.z);
  },

  /** A shaduf: a long pole on a forked post, a clay weight at one end and a bucket over the river at the other. */
  shaduf(g, it, y) {
    for (const s of [-0.07, 0.07]) g.box(it.x + 0.1, y, it.z + s, 0.04, 0.56, 0.04, WOOD);
    g.box(it.x + 0.1, y + 0.5, it.z, 0.03, 0.03, 0.2, TRUNK_D);
    g.push().at(it.x + 0.1, y + 0.54, it.z).rotZ(0.32);
    g.box(-0.2, 0, 0, 1.0, 0.035, 0.035, TRUNK);
    g.sphere(0.3, -0.02, 0, 0.09, CLAY, 6);
    g.pop();
    // The rope and the bucket hang over the water.
    g.box(it.x - 0.56, y + 0.02, it.z, 0.012, 0.3, 0.012, REED_D);
    g.cyl(it.x - 0.56, y - 0.1, it.z, 0.05, 0.065, 0.12, WOOD, 6, RIVER);
    jars(g, it.x + 0.1, y, it.z + 0.3, 0.8);
  },

  /** A landing on the river bank: a few planks on posts, a mooring post and bundles of cut reed. */
  landing(g, it, y) {
    for (let i = 0; i < 3; i++) g.box(it.x + 0.44, y + 0.02, it.z - 0.26 + i * 0.26, 0.5, 0.04, 0.22, WOOD, true, TRUNK);
    g.box(it.x + 0.63, y - 0.7, it.z - 0.3, 0.05, 0.9, 0.05, TRUNK_D).box(it.x + 0.63, y - 0.7, it.z + 0.3, 0.05, 0.92, 0.05, TRUNK_D);
    for (let i = 0; i < 3; i++) g.push().at(it.x - 0.2, y + 0.05 + i * 0.07, it.z - 0.1 + i * 0.04).rotX(Math.PI / 2).cyl(0, -0.25, 0, 0.05, 0.05, 0.5, i % 2 ? REED : REED_D, 6).pop();
  },

  /**
   * A reed boat: bundles bound into a hull that turns up at both ends, with a cargo of jars. Afloat on the river,
   * so it keeps its own tile.
   */
  boat(g, it) {
    const y = groundAt(it.x, it.z) - WATER_DROP - 0.03;
    g.push().at(it.x, y, it.z).rotY(Math.PI / 2 + (it.rot ?? 0));
    g.box(0, 0, 0, 0.84, 0.11, 0.26, REED, true);
    g.box(0, 0.11, 0, 0.7, 0.02, 0.16, REED_D);
    for (const s of [-1, 1]) {
      g.box(s * 0.47, 0.03, 0, 0.14, 0.13, 0.2, REED, true);
      g.box(s * 0.56, 0.12, 0, 0.1, 0.16, 0.15, REED, true);
      g.box(s * 0.6, 0.26, 0, 0.07, 0.13, 0.11, REED_D, true);
      g.box(s * 0.56, 0.36, 0, 0.09, 0.06, 0.09, REED, true);
      g.box(s * 0.26, 0, 0, 0.025, 0.115, 0.27, WOOD);
    }
    g.box(0, 0, 0, 0.025, 0.115, 0.27, WOOD);
    if (it.n) g.box(0.05, 0.13, 0, 0.3, 0.09, 0.14, REED_D).box(0.05, 0.22, 0, 0.26, 0.06, 0.1, REED);
    else jars(g, 0, 0.13, 0.02, 0.7);
    g.push().at(-0.3, 0.14, 0.1).rotZ(0.9).box(0, 0, 0, 0.5, 0.02, 0.02, WOOD).pop();
    g.pop();
    g.disc(it.x + 0.2, y + 0.04, it.z + 0.5, 0.26, FALL, 12, 0.235);
  },
};

/**
 * Two bridges. The river bridge is a flat stone deck on boat-shaped piers standing in the stream, the way the
 * city's own was built. The plank over the canal's mouth is three boards on two beams. Both are open underneath
 * and have no parapet: the walking surface is a full tile wide in the road's colour.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x';
  const put = (t: { x: number; z: number }, u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(t.x + (ax ? u : sd), y, t.z + (ax ? sd : u), ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  if (span.style !== 'piers') {
    for (const t of span.tiles) {
      put(t, 0, t.y - 0.06, 0, 1, 0.06, 1, WOOD, pal.path);
      for (const sd of [-0.36, 0.36]) put(t, 0, t.y - 0.16, sd, 1.3, 0.1, 0.1, TRUNK_D);
    }
    return;
  }
  for (const t of span.tiles) {
    put(t, 0, t.y - 0.1, 0, 1, 0.1, 1, STONE_D, pal.path);
    for (const sd of [-0.47, 0.47]) put(t, 0, t.y - 0.17, sd, 1, 0.07, 0.06, STONE);
  }
  // A pier under each end tile of the deck and under the middle of a long one, each with a cutwater up and down stream.
  span.tiles.forEach((t, i) => {
    if (t.under !== 'WATER' || (i !== 0 && i !== span.tiles.length - 1 && i !== (span.tiles.length - 1) / 2)) return;
    const foot = t.ground - 0.3, h = t.y - 0.1 - foot;
    put(t, 0, foot, 0, 0.4, h, 1.0, STONE, STONE_D);
    for (const sd of [-1, 1]) {
      put(t, 0, foot, sd * 0.6, 0.3, h - 0.12, 0.22, STONE_D, STONE);
      put(t, 0, foot, sd * 0.76, 0.16, h - 0.26, 0.14, STONE_D, STONE);
    }
  });
}

// ───────────────────────────── the living garden ─────────────────────────────

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Strokes of falling water to a fall, flights on the screw, and ripples to a running ford. */
const STROKES = 4, FLIGHTS = 22, RIPPLES = 3;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const mon = map.monument;
  const d = new THREE.Object3D();

  // ── Falling water: short pale strokes sliding down every fall, Her five and the board's three. ──
  const falls: { x: number; z: number; top: number; h: number; side: boolean }[] = [];
  for (let i = 0; i < HER.tiers; i++) falls.push({ x: mon.x + HER_FALLS[i]!, z: mon.z + herZ(i) + 0.045, top: mon.y + (i + 1) * HER.th - 0.06, h: HER.th - 0.08, side: false });
  for (const f of FALLS) {
    const top = ctx.groundY(f.x, f.z), foot = ctx.groundY(f.x + (f.side ? 1 : 0), f.z + (f.side ? 0 : 1));
    falls.push({ x: f.x + (f.side ? 0.545 : 0), z: f.z + (f.side ? 0 : 0.545), top: top - 0.1, h: top - foot - 0.12, side: f.side });
  }
  const sg = new Geo();
  sg.quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], FOAM, true);
  const strokes = new THREE.InstancedMesh(sg.build(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), falls.length * STROKES);
  strokes.name = 'babylon-falls';
  strokes.frustumCulled = false;
  group.add(strokes);

  // ── The screw: a row of flights that travel up the shaft, which is how a turning screw looks from the side. ──
  const fg = new Geo();
  fg.cyl(0, -0.012, 0, 0.1, 0.1, 0.024, STONE, 8, LIME);
  const flights = new THREE.InstancedMesh(fg.build(), flatMaterial(), FLIGHTS);
  flights.name = 'babylon-screw';
  flights.frustumCulled = false;
  group.add(flights);
  const sa = new THREE.Vector3(mon.x + SCREW.ax, mon.y + SCREW.ay, mon.z + SCREW.z), sb = new THREE.Vector3(mon.x + SCREW.bx, mon.y + SCREW.by, mon.z + SCREW.z);
  const axis = sb.clone().sub(sa), length = axis.length();
  axis.normalize();
  const tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  let turned = 0;

  // ── The watering: a sheet of water over each ford that widens as the boards lift, ripples on it, and the boards. ──
  const sheetMat = new THREE.MeshBasicMaterial({ color: FALL, transparent: true, opacity: 0.86, depthWrite: false });
  const sheets = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sheetMat, FORDS.length);
  sheets.name = 'babylon-fords';
  sheets.frustumCulled = false;
  sheets.count = 0;
  sheets.renderOrder = 2;
  group.add(sheets);
  const rg = new Geo();
  rg.box(0, 0, 0, 0.3, 0.004, 0.035, FOAM, false, FOAM);
  const ripples = new THREE.InstancedMesh(rg.build(), flatMaterial(), FORDS.length * RIPPLES);
  ripples.frustumCulled = false;
  ripples.count = 0;
  group.add(ripples);
  const bg = new Geo();
  bg.box(0, 0, 0, 0.36, 0.22, 0.03, TRUNK, true, TRUNK_D).box(0, 0.08, 0.016, 0.36, 0.03, 0.004, GOLD);
  const boards = new THREE.InstancedMesh(bg.build(), flatMaterial(), SLUICES.length);
  boards.frustumCulled = false;
  group.add(boards);

  return (time, dt) => {
    const level = waterLevel(sim), k = ease(level);
    const t = calm ? 0 : time;

    // The falls run faster and fuller while the sluices are open.
    let n = 0;
    for (const [fi, f] of falls.entries()) {
      for (let i = 0; i < STROKES; i++) {
        const u = (((t * (0.55 + 0.35 * k) + rnd(fi * 7 + i) + i / STROKES) % 1) + 1) % 1;
        const len = 0.1 + 0.08 * u, off = (rnd(fi * 13 + i * 5) - 0.5) * 0.07;
        d.position.set(f.x + (f.side ? 0 : off), f.top - u * Math.max(0.05, f.h - len), f.z + (f.side ? off : 0));
        d.rotation.set(0, f.side ? Math.PI / 2 : 0, 0);
        d.scale.set(0.022 + 0.02 * k, -len, 1);
        d.updateMatrix();
        strokes.setMatrixAt(n++, d.matrix);
      }
    }
    strokes.instanceMatrix.needsUpdate = true;

    // The screw turns all day, and twice as fast for the watering.
    if (!calm) turned += dt * (0.22 + 0.3 * k);
    for (let i = 0; i < FLIGHTS; i++) {
      const u = (i + (turned % 1)) / FLIGHTS;
      d.position.copy(sa).addScaledVector(axis, 0.1 + u * (length - 0.2));
      d.quaternion.copy(tilt);
      d.scale.setScalar(1);
      d.updateMatrix();
      flights.setMatrixAt(i, d.matrix);
    }
    flights.instanceMatrix.needsUpdate = true;

    // The fords: dry, they show their stepping stones; running, the water is over them and moving.
    let ns = 0, nr = 0;
    if (level > 0.02)
      for (const [fi, f] of FORDS.entries()) {
        const y = ctx.groundY(f.x, f.z) + 0.034;
        d.rotation.set(0, 0, 0);
        d.position.set(f.x, y, f.z);
        d.scale.set(f.alongX ? 1 : 0.16 + 0.5 * k, 1, f.alongX ? 0.16 + 0.5 * k : 1);
        d.updateMatrix();
        sheets.setMatrixAt(ns++, d.matrix);
        for (let i = 0; i < RIPPLES; i++) {
          // The palace spout's runnel flows east to the river; the garden's stream flows south to the canal.
          const u = (((t * 0.5 + i / RIPPLES + fi * 0.37) % 1) + 1) % 1, at = -0.42 + u * 0.84;
          d.position.set(f.x + (f.alongX ? at : 0), y + 0.004, f.z + (f.alongX ? 0 : at));
          d.rotation.set(0, f.alongX ? Math.PI / 2 : 0, 0);
          d.scale.set((0.5 + k) * Math.sin(u * Math.PI), 1, 1);
          d.updateMatrix();
          ripples.setMatrixAt(nr++, d.matrix);
        }
      }
    sheets.count = ns;
    ripples.count = nr;
    sheets.instanceMatrix.needsUpdate = true;
    ripples.instanceMatrix.needsUpdate = true;
    sheetMat.opacity = 0.5 + 0.36 * k;

    SLUICES.forEach((s, i) => {
      d.position.set(s.x, ctx.groundY(s.x, s.z) + 0.02 + 0.2 * k, s.z);
      d.rotation.set(0, s.alongX ? Math.PI / 2 : 0, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      boards.setMatrixAt(i, d.matrix);
    });
    boards.instanceMatrix.needsUpdate = true;
    // For the tests, and for anyone who wants to know how far the boards are up.
    sheets.userData.level = level;
  };
}

// ───────────────────────────── boss and stage event pictures ─────────────────────────────

// The Watering. The warning: a ring closes on every ford for as long as the boards take to lift.
registerFx('stageEventWarn:theWatering', (fx, ctx, e) => {
  for (const f of FORDS) {
    const y = ctx.groundY(f.x, f.z);
    fx.ring(f.x, y + 0.04, f.z, 1.3, 0.45, Math.max(0.4, e.v), FOAM, 0.8, 0, SOFT.ringThin);
    fx.ring(f.x, y + 0.04, f.z, 1.3, 0.45, Math.max(0.4, e.v * 0.5), RIVER, 0.6, e.v * 0.5, SOFT.ringThin);
  }
});
// It runs: the water arrives at each ford with a splash.
registerFx('stageEvent:theWatering', (fx, ctx) => {
  for (const f of FORDS) {
    const y = ctx.groundY(f.x, f.z);
    fx.ring(f.x, y + 0.04, f.z, 0.2, 0.9, 0.8, FOAM, 0.7);
    fx.burst(f.x, y + 0.1, f.z, 6, FALL, 1.2, 0.6, 0.6, K.drop, 0.8);
  }
});
// Somebody steps into a running ford.
registerFx('fordSplash', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.08, 0.42, 0.5, FOAM, 0.6, 0, SOFT.ringThin);
  fx.burst(e.x, y + 0.12, e.z, 2, FOAM, 0.9, 0.4, 0.45, K.drop, 0.8);
});
// The Gate Bull's toss: the tower goes up in a scatter of brick and comes down askew.
registerFx('hornToss', (fx, ctx, e, y) => {
  const gy = ctx.groundY(e.x2, e.z2), top = ctx.towerTop(e.id);
  fx.bolt(e.x, y + 0.9, e.z, e.x2, gy + 0.5, e.z2, 0.1, 0.3, GOLD);
  fx.ring(e.x2, gy + 0.04, e.z2, 0.2, 1.1, 0.6, GOLD, 0.6);
  fx.burst(e.x2, Number.isNaN(top) ? gy + 0.6 : top, e.z2, 9, BRICK_D, 2.2, 0.8, 0.8, K.chunk, 0.9);
  for (let i = 0; i < 3; i++) fx.ring(e.x2, gy + 0.05, e.z2, 0.55, 0.45, Math.max(0.5, e.v / 3), GOLD, 0.5, (i * e.v) / 3, SOFT.ringThin);
  ctx.kick(0.04);
});
registerFx('hornMiss', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.0, 0.5, GOLD, 0.4, 0, SOFT.ringThin);
});
// The Dragon's long neck. While it draws back, the tower it has chosen is ringed: two rings closing, one after the other.
registerFx('neckAim', (fx, ctx, e) => {
  const gy = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x2, gy + 0.05, e.z2, 1.3, 0.5, Math.max(0.4, e.v), LIME, 0.85, 0, SOFT.ringThin);
  fx.ring(e.x2, gy + 0.05, e.z2, 1.3, 0.5, Math.max(0.4, e.v * 0.5), GLAZE_L, 0.8, e.v * 0.5, SOFT.ringThin);
});
// The bite: the neck is there and back in a blink, and the tower stays marked for as long as it works slowly.
registerFx('neckBite', (fx, ctx, e, y) => {
  const gy = ctx.groundY(e.x2, e.z2), top = ctx.towerTop(e.id), ty = Number.isNaN(top) ? gy + 0.6 : top;
  fx.bolt(e.x, y + 1.5, e.z, e.x2, ty, e.z2, 0.12, 0.4, LIME);
  fx.bolt(e.x, y + 1.5, e.z, e.x2, ty, e.z2, 0.05, 0.5, GLAZE_L);
  fx.burst(e.x2, ty, e.z2, 7, GLAZE_L, 1.6, 0.7, 0.7, K.shard, 0.7);
  for (let i = 0; i < 4; i++) fx.ring(e.x2, gy + 0.05, e.z2, 0.6, 0.4, Math.max(0.6, e.v / 4), GLAZE_L, 0.55, (i * e.v) / 4, SOFT.ringThin);
});
registerFx('neckMiss', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.2, 0.5, LIME, 0.4, 0, SOFT.ringThin);
});
// The row steps down: glaze flies off the wall behind the dragon, and each guard lands in a puff of mortar.
registerFx('stepDown', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.8, 0.6, GLAZE_L, 0.5, 0, SOFT.ringThin);
  fx.burst(e.x, y + 0.9, e.z, 10, GLAZE, 2, 0.7, 0.8, K.chunk, 0.6);
});
registerFx('steppedDown', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.3, e.z, 4, LIME_D, 1.1, 0.5, 0.6, K.chunk, 0.6);
});

// ───────────────────────────── the sky ─────────────────────────────

const HORIZON = 'calc(var(--foot, 90px) + 12vmin)';
/** The plain's far edge, with the stepped temple tower standing on it a long way off, and palms either side. */
const PLAIN =
  'polygon(0 100%,0 62%,7% 58%,' +
  '11% 58%,11% 46%,12.5% 46%,12.5% 34%,14% 34%,14% 22%,15.5% 22%,15.5% 10%,18% 10%,18% 22%,19.5% 22%,19.5% 34%,21% 34%,21% 46%,22.5% 46%,22.5% 58%,' +
  '30% 56%,38% 60%,46% 54%,56% 58%,66% 52%,78% 58%,85% 54%,92% 60%,100% 56%,100% 100%)';

export const babylon: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Scorpion Scout: low, quick, pincers out in front and the tail held up over its back.
    runner: { body: '#9A6A3C', trim: '#5C3A20', prop: GOLD, head: -1, features: ['claws', 'tail', 'eyes'], pale: LIME },
    // Brick Spearman: a soldier off the glazed frieze, blue coat, gold hem, a pointed helmet.
    soldier: { body: GLAZE, trim: GOLD, prop: LIME_D, head: 1, features: ['eyes'], pale: LIME },
    // Reed-shield Guard: his shield is a tall mat of bound reeds, stood on its end.
    shieldbearer: { body: '#A8744A', trim: REED_D, prop: REED, head: 1, slab: true, features: ['eyes'], pale: LIME },
    // Clay Pigeon: fired, not hatched. The pale wing tips are where the glaze ran out.
    flyer: { body: CLAY, trim: LIME, prop: BRICK_DD, head: -1, features: ['beak', 'plumeTail'] },
    // Striding Lion: straight off the wall of the processional way, gold on blue, and not in a hurry.
    brute: { body: '#D9A23F', trim: GLAZE, prop: '#B8822A', head: -1, features: ['ears', 'snout', 'tail'], pale: LIME },
  },
  eggs: {
    // A wooden bucket on its side with its rope still on, in the puddle it made.
    'babylon.bucket'(g) {
      g.disc(0.02, 0.006, 0.04, 0.17, RIVER, 12);
      g.push().at(0, 0.08, 0).rotY(0.6).rotZ(Math.PI / 2);
      g.cyl(0, -0.09, 0, 0.065, 0.08, 0.17, WOOD, 7, SHADE);
      g.cyl(0, -0.05, 0, 0.078, 0.078, 0.02, GOLD, 7).cyl(0, 0.03, 0, 0.083, 0.083, 0.02, GOLD, 7);
      g.pop();
      g.box(0.1, 0.004, 0.12, 0.2, 0.014, 0.014, REED_D).box(0.19, 0.004, 0.07, 0.014, 0.014, 0.1, REED_D);
    },
    // A clay tablet propped on a brick, ruled in rows of small pressed marks (invented: dots and bars), and the reed that made them.
    'babylon.tally'(g) {
      g.box(0, 0, -0.06, 0.14, 0.06, 0.08, BRICK_D);
      g.push().at(0, 0.02, 0).rotY(0.3).rotX(-0.7);
      g.box(0, 0, 0, 0.2, 0.26, 0.03, shiftHex(CLAY, 0.1));
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 4; i++) g.box(-0.066 + i * 0.044, 0.04 + r * 0.055, 0.017, (r + i) % 3 ? 0.012 : 0.028, 0.02, 0.004, SHADE);
      g.pop();
      g.push().at(0.14, 0.01, 0.08).rotY(-0.5).box(0, 0, 0, 0.012, 0.012, 0.2, REED).pop();
    },
    // A blue glazed brick lying on the ground, face up: one gold paw on it, four toes and a pad.
    'babylon.paw'(g) {
      g.push().rotY(0.5);
      g.box(0, 0, 0, 0.26, 0.09, 0.17, GLAZE, false, GLAZE_L);
      g.box(0, 0.09, 0, 0.22, 0.004, 0.13, GLAZE);
      g.box(0.0, 0.094, 0.02, 0.07, 0.006, 0.06, GOLD);
      for (let i = 0; i < 4; i++) g.box(-0.054 + i * 0.036, 0.094, -0.035 - (i === 1 || i === 2 ? 0.012 : 0), 0.024, 0.006, 0.024, GOLD);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a pale sun in the haze, and the edge of the plain with the stepped temple tower on it, far off and small.
    { depth: 0, css: 'left:14%;top:11%;width:13vmin;height:13vmin;border-radius:50%;background:#FFF6DC;opacity:.9;box-shadow:0 0 9vmin 4vmin rgba(255,240,200,.5)' },
    { depth: 0, name: 'plain', css: `left:-9%;bottom:${HORIZON};width:118%;height:13vmin;background:linear-gradient(#A8916C,#C4AD84);opacity:.7;clip-path:${PLAIN}` },
    // Mid: dust lying along the horizon, and a nearer line of low dunes.
    { depth: 1, css: `left:-9%;bottom:calc(${HORIZON} - 5vmin);width:118%;height:13vmin;background:linear-gradient(transparent,rgba(243,223,178,.6),transparent)`, motion: { kind: 'breathe', period: 16, amount: 0.25 } },
    {
      depth: 1,
      css: `left:-9%;bottom:calc(${HORIZON} - 2vmin);width:118%;height:5vmin;background:linear-gradient(#D9C398,#E4D2AA);opacity:.6;clip-path:polygon(0 100%,0 60%,12% 30%,24% 55%,38% 20%,52% 50%,66% 25%,80% 55%,92% 30%,100% 50%,100% 100%)`,
      motion: { kind: 'sway', period: 90, x: 1 },
    },
    // Near: two long thin clouds, high up, one each way.
    {
      depth: 2,
      css: 'left:-30vw;top:16%;width:44vmin;height:4.5vmin;border-radius:3vmin;background:linear-gradient(rgba(255,255,255,.7),rgba(255,246,222,.5));box-shadow:8vmin 2vmin 0 -1.2vmin rgba(255,250,235,.4)',
      motion: { kind: 'cross', period: 260 },
    },
    {
      depth: 2,
      css: 'left:66vw;top:30%;width:34vmin;height:3.6vmin;border-radius:3vmin;background:linear-gradient(rgba(255,255,255,.6),rgba(255,246,222,.4));box-shadow:6vmin 1.6vmin 0 -1vmin rgba(255,250,235,.35)',
      motion: { kind: 'cross', period: 320, x: -1 },
    },
    // Front: the heat coming off the plain, along the foot of the sky.
    { depth: 3, css: 'left:-12%;bottom:4%;width:124%;height:20%;background:linear-gradient(rgba(243,223,178,0),rgba(243,223,178,.4) 55%,rgba(243,223,178,0))', motion: [{ kind: 'sway', period: 50, x: 1.5 }, { kind: 'breathe', period: 13, amount: 0.3 }] },
  ],
  /** The Champion as a captain of the gate: a long fringed robe in blue and gold, a pointed helmet, a squared beard, a spear and a reed shield. */
  champion(g) {
    g.cyl(0, 0, 0, 0.26, 0.2, 0.74, GLAZE, 8);
    g.cyl(0, 0, 0, 0.27, 0.26, 0.06, GOLD, 8).cyl(0, 0.3, 0, 0.245, 0.24, 0.05, GOLD, 8);
    for (let i = 0; i < 6; i++) g.box(Math.cos(i * 1.05) * 0.26, 0.06, Math.sin(i * 1.05) * 0.26, 0.04, 0.07, 0.04, LIME);
    g.box(0, 0.7, 0, 0.5, 0.3, 0.28, GLAZE).box(0, 0.74, 0.145, 0.3, 0.05, 0.012, GOLD);
    g.box(-0.31, 0.52, 0, 0.12, 0.42, 0.14, GLAZE_D).box(0.31, 0.52, 0, 0.12, 0.42, 0.14, GLAZE_D);
    g.sphere(0, 1.1, 0, 0.15, '#D9A77C', 6);
    g.box(0, 0.9, 0.11, 0.16, 0.18, 0.08, SHADE);
    g.cone(0, 1.16, 0, 0.17, 0.3, GOLD, 8).cyl(0, 1.13, 0, 0.175, 0.175, 0.04, LIME, 8);
    g.box(-0.4, 0.36, 0.14, 0.34, 0.62, 0.05, REED, false, REED_D);
    for (let i = 0; i < 3; i++) g.box(-0.4, 0.46 + i * 0.2, 0.168, 0.34, 0.03, 0.01, WOOD);
    g.box(0.4, 0.08, 0.1, 0.035, 1.56, 0.035, WOOD).pyramid(0.4, 1.64, 0.1, 0.07, 0.2, 0.07, LIME);
  },
  animate,
};
