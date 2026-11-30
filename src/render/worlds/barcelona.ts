import * as THREE from 'three';
import { FIRERUN, barcelona as def } from '../../data/worlds/barcelona';
import type { Palette } from '../../data/types';
import { fireRunState } from '../../sim/events/barcelona';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { donBadall } from '../bosses/donBadall';
import { trencadis } from '../bosses/trencadis';
import { mixHex, shiftHex } from '../color';
import { TINT } from '../fx/ctx';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('donBadall', donBadall);
registerBoss('trencadis', trencadis);

/**
 * Barcelona: the city as a model on a table. The ground is the Eixample seen from above: every tile a block with
 * its four corners cut off and a courtyard in the middle, so that every crossing is a little diamond. The stone is
 * the sand colour of the spires, the roofs are terracotta, the sea is a hard blue, and wherever something wants
 * decorating it is done in broken tile: saffron, blue, green, white and red. Six palette hues.
 */
const C = def.palette.colors;
const SAND = C.sand!,
  TERRACOTTA = C.terracotta!,
  SEA = C.sea!,
  LEAF = C.leaf!,
  SAFFRON = C.saffron!,
  INK = C.ink!;
const WHITE = shiftHex(SAND, 0.11, 0.35);
/** The spires' stone: the newer work pale, the older work weathered. */
const STONE = shiftHex(SAND, -0.02);
const STONE_OLD = mixHex(SAND, TERRACOTTA, 0.3);
const STONE_DARK = mixHex(SAND, INK, 0.24);
const SHADOW = mixHex(INK, TERRACOTTA, 0.22);
const ROOF = TERRACOTTA,
  ROOF_PALE = mixHex(TERRACOTTA, SAND, 0.42);
const OCHRE = mixHex(SAND, SAFFRON, 0.38);
const ROSE = mixHex(SAND, TERRACOTTA, 0.36);
const STREET = mixHex(def.palette.path, def.palette.ground, 0.35);
const COURT = mixHex(LEAF, def.palette.ground, 0.42);
const LEAF_DARK = shiftHex(LEAF, -0.09);
const PINE = mixHex(LEAF, INK, 0.3);
const TRUNK = mixHex(TERRACOTTA, INK, 0.5);
const BEACH = shiftHex(mixHex(SAND, SAFFRON, 0.3), 0.04);
const FOAM = '#F4FAFB';
const IRON = mixHex(INK, SEA, 0.2);
/** Broken tile: the five colours every mosaic here is made of. */
const TILES = [SAFFRON, SEA, WHITE, TERRACOTTA, LEAF];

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
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The road, tile by tile, with the way it leaves each tile. */
const ROAD = MAP.groundRoutes[0]!;
const WALK = ROAD.points.map((p, i) => {
  const a = ROAD.points[Math.min(i, ROAD.points.length - 2)]!,
    b = ROAD.points[Math.min(i, ROAD.points.length - 2) + 1]!;
  return { x: p.x, y: p.y, z: p.z, dx: Math.sign(b.x - a.x), dz: Math.sign(b.z - a.z), deck: ROAD.deck[i]! };
});
/** The Diagonal: the stretch the fire-run comes down. */
const DIAGONAL = WALK.slice(FIRERUN.from, FIRERUN.to + 1);
/** La Rambla: from the landing stage to the square at its head. */
const RAMBLA = WALK.slice(0, 8);
/** The beach: the strip between the seafront road and the sea, and the rocks at its north end. */
const onBeach = (t: Tile): boolean => t.x === 20 && t.z <= 11;

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle on the ground. */
function slab(g: Geo, x: number, y: number, z: number, w: number, d: number, hex: string): void {
  g.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], hex, true);
}

/** A flat band painted on a wall. `px` true puts it on a wall that faces +x (at x = `at`), false on one that faces +z. */
function band(g: Geo, px: boolean, at: number, a: number, b: number, lo: number, hi: number, hex: string): void {
  const e = at + 0.006;
  if (px) g.quad([e, lo, b], [e, lo, a], [e, hi, a], [e, hi, b], hex, true);
  else g.quad([a, lo, e], [b, lo, e], [b, hi, e], [a, hi, e], hex, true);
}

/** A round patch of broken tile laid flat: a white ground and a ring of coloured pieces. */
function medallion(g: Geo, x: number, y: number, z: number, r: number, seed: number): void {
  g.disc(x, y, z, r, WHITE, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + seed;
    slab(g, x + Math.cos(a) * r * 0.58, y + 0.002, z + Math.sin(a) * r * 0.58, r * 0.34, r * 0.34, TILES[(i + seed) % TILES.length]!);
  }
  g.disc(x, y + 0.003, z, r * 0.24, TILES[(seed + 1) % TILES.length]!, 6);
}

/** A row of broken-tile pieces along a wall's face: the upper town's only vanity. */
function frieze(g: Geo, px: boolean, at: number, a: number, b: number, y: number, h: number, seed: number): void {
  const n = Math.max(2, Math.round((b - a) / 0.125));
  for (let i = 0; i < n; i++) band(g, px, at, a + ((b - a) * i) / n + 0.012, a + ((b - a) * (i + 1)) / n - 0.012, y, y + h, TILES[(i * 2 + seed) % TILES.length]!);
}

/** A plane tree: a slim pale trunk and a small round crown. Small enough to stand at the corner of a tile. */
function planeTree(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.cyl(x, y, z, 0.035 * k, 0.028 * k, 0.4 * k, mixHex(SAND, TRUNK, 0.35), 5);
  g.sphere(x, y + 0.56 * k, z, 0.2 * k, seed % 2 ? LEAF : LEAF_DARK, 6);
  g.sphere(x + 0.08 * k, y + 0.66 * k, z - 0.05 * k, 0.13 * k, shiftHex(LEAF, 0.05), 5);
}

/** An umbrella pine: a leaning trunk and a wide flat crown. */
function pine(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  const lean = (rnd(seed) - 0.5) * 0.3;
  g.push().at(x, y, z).rotZ(lean);
  g.cyl(0, 0, 0, 0.05 * k, 0.035 * k, 0.6 * k, TRUNK, 5);
  g.pop();
  const tx = x - Math.sin(lean) * 0.6 * k,
    ty = y + 0.58 * k;
  g.dome(tx, ty, z, 0.34 * k, PINE, 8, 2, 0.5);
  g.dome(tx + 0.16 * k, ty + 0.04 * k, z + 0.1 * k, 0.2 * k, shiftHex(PINE, 0.05), 6, 2, 0.5);
  g.cyl(tx, ty - 0.03 * k, z, 0.3 * k, 0.34 * k, 0.035 * k, shiftHex(PINE, -0.06), 8);
}

/** A palm: a ringed trunk and a crown of six fronds. */
function palm(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  const h = (0.78 + rnd(seed) * 0.2) * k;
  for (let i = 0; i < 5; i++) g.cyl(x, y + (h * i) / 5, z, 0.045 * k, 0.04 * k, h / 5 + 0.004, i % 2 ? TRUNK : shiftHex(TRUNK, 0.08), 5);
  for (let i = 0; i < 6; i++) {
    g.push().at(x, y + h, z).rotY((i / 6) * Math.PI * 2 + seed).rotZ(-0.42);
    g.box(0.15 * k, 0, 0, 0.3 * k, 0.02, 0.09 * k, i % 2 ? LEAF : LEAF_DARK).box(0.34 * k, -0.045 * k, 0, 0.14 * k, 0.02, 0.06 * k, LEAF_DARK);
    g.pop();
  }
  g.sphere(x, y + h, z, 0.05 * k, mixHex(SAFFRON, TRUNK, 0.4), 5);
}

/**
 * One honeycomb spire: a shaft that tapers the way a hanging chain would if it were turned upside down, pierced by
 * rows of slots that climb round it, and finished with a knot of broken tile. `r` is its radius at the foot.
 */
function spire(g: Geo, x: number, y: number, z: number, r: number, h: number, hex: string, tip: number): void {
  const n = 7;
  const at = (t: number): number => r * (1 - 0.82 * Math.pow(t, 1.7));
  for (let i = 0; i < n; i++) g.cyl(x, y + (h * i) / n, z, at(i / n), at((i + 1) / n), h / n + 0.002, i % 2 ? hex : shiftHex(hex, -0.05), 8);
  // The slots: on the two faces the camera sees and the corner between them, climbing.
  const dark = mixHex(hex, INK, 0.62);
  for (let i = 1; i < 24; i++) {
    const t = 0.14 + (Math.floor(i / 2) / 12) * 0.72,
      rr = at(t) * 1.01,
      a = (i % 4) * (Math.PI / 2) + (Math.floor(i / 4) % 2) * (Math.PI / 4);
    g.push().at(x + Math.cos(a) * rr, y + h * t, z + Math.sin(a) * rr).rotY(-a);
    g.box(0, 0, 0, 0.012, h * 0.05, Math.max(0.025, rr * 0.5), dark);
    g.pop();
  }
  // The finial: a collar, a knot of coloured pieces, and a ball. Shapes only, and no two alike.
  const top = y + h,
    k = r / 0.13;
  g.cyl(x, top - 0.01, z, at(1) * 1.5, at(1) * 1.2, 0.05 * k, WHITE, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + tip;
    g.box(x + Math.cos(a) * 0.035 * k, top + 0.04 * k, z + Math.sin(a) * 0.035 * k, 0.045 * k, 0.06 * k, 0.045 * k, TILES[(i + tip) % TILES.length]!);
  }
  g.sphere(x, top + 0.14 * k, z, 0.05 * k, tip % 2 ? SAFFRON : TERRACOTTA, 6);
}

/** A crane's mast: a yellow lattice on a concrete foot, with the cab at the top. The jib is live (see `animate`). */
function craneMast(g: Geo, x: number, y: number, z: number, h: number): void {
  g.box(x, y, z, 0.3, 0.06, 0.3, STONE_DARK);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.box(x + sx * 0.045, y + 0.06, z + sz * 0.045, 0.022, h, 0.022, SAFFRON);
  const n = Math.round(h / 0.2);
  for (let i = 0; i < n; i++) {
    const yy = y + 0.06 + (h * (i + 0.5)) / n;
    g.box(x, yy, z + 0.045, 0.11, 0.016, 0.016, shiftHex(SAFFRON, -0.08)).box(x + 0.045, yy, z, 0.016, 0.016, 0.11, shiftHex(SAFFRON, -0.08));
  }
  g.box(x, y + 0.06 + h, z, 0.16, 0.05, 0.16, IRON);
}

/** A crane's jib, built about its own pivot: the long arm, the short one with its counterweight, the tie rods, the cab and the hook. */
function craneJib(g: Geo, k: number): void {
  const long = 1.5 * k,
    short = 0.5 * k;
  g.box((long - short) / 2, 0.05, 0, long + short, 0.035, 0.05, SAFFRON);
  for (let i = 0; i < 7; i++) g.box(-short + ((long + short) * (i + 0.5)) / 7, 0.085, 0, 0.02, 0.05, 0.05, shiftHex(SAFFRON, -0.08));
  g.box((long - short) / 2, 0.13, 0, (long + short) * 0.86, 0.016, 0.03, SAFFRON);
  g.box(0, 0.05, 0, 0.05, 0.36, 0.05, SAFFRON).pyramid(0, 0.41, 0, 0.07, 0.07, 0.07, SAFFRON);
  g.box(-short + 0.08, -0.07, 0, 0.16, 0.13, 0.12, STONE_DARK);
  g.box(0.1, -0.06, 0.06, 0.13, 0.11, 0.1, WHITE).box(0.1, -0.02, 0.112, 0.09, 0.05, 0.004, IRON);
  // The hook, on a long line, with a block of stone that has been on its way up for some time.
  g.box(long * 0.72, -0.62 * k, 0, 0.012, 0.67 * k, 0.012, IRON);
  g.box(long * 0.72, -0.62 * k - 0.11, 0, 0.16, 0.11, 0.12, STONE, true);
}

const WALLS = [SAND, OCHRE, ROSE, WHITE, shiftHex(SAND, -0.04), ROSE, OCHRE, WHITE];

/**
 * One block of the grid, built up: a ring of houses with the four corners cut off, a flat roof in tile or pale
 * render, and the courtyard open in the middle with a tree in it. Never more than half a unit tall, so that a
 * block in front of the road hides none of it.
 */
function block(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = WALLS[v % WALLS.length]!,
    roof = v % 3 === 0 ? ROOF_PALE : v % 3 === 1 ? ROOF : shiftHex(ROOF, 0.06),
    h = 0.24 + (v % 4) * 0.05,
    o = 0.43,
    t = 0.17,
    c = 0.17;
  // The courtyard.
  slab(g, x, y + 0.012, z, 0.56, 0.56, COURT);
  // Four sides, each a little short of the corner, and four cut corners turned to face the crossing.
  const side = 2 * (o - c);
  g.box(x, y, z - o + t / 2, side, h, t, wall, false, roof).box(x, y, z + o - t / 2, side, h, t, wall, false, roof);
  g.box(x - o + t / 2, y, z, t, h, side, wall, false, roof).box(x + o - t / 2, y, z, t, h, side, wall, false, roof);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    g.push().at(x + sx * (o - c / 2 - 0.035), y, z + sz * (o - c / 2 - 0.035)).rotY((sx * sz > 0 ? -1 : 1) * (Math.PI / 4));
    g.box(0, 0, 0, c * 1.5, h, t * 0.9, wall, false, roof);
    g.pop();
  }
  // Windows on the two street fronts the camera sees, and on the cut corner between them.
  const rows = h > 0.3 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const wy = y + 0.09 + r * 0.13;
    for (const u of [-0.17, -0.06, 0.06, 0.17]) {
      band(g, false, z + o, x + u - 0.022, x + u + 0.022, wy, wy + 0.06, SHADOW);
      band(g, true, x + o, z + u - 0.022, z + u + 0.022, wy, wy + 0.06, SHADOW);
    }
  }
  // What is on the roof: a stair head, a water tank, sometimes an awning in broken-tile colours.
  g.box(x - 0.2, y + h, z - o + t / 2, 0.1, 0.07, 0.1, WHITE);
  if (v % 2) g.cyl(x + o - t / 2, y + h, z - 0.12, 0.045, 0.045, 0.08, STONE_DARK, 6);
  else g.box(x + 0.14, y + h, z + o - t / 2, 0.16, 0.03, 0.1, TILES[v % TILES.length]!);
  // The tree in the courtyard.
  g.sphere(x + ((v % 3) - 1) * 0.06, y + 0.14, z + 0.02, 0.11, v % 2 ? LEAF : LEAF_DARK, 6);
}

/** A small boat's hull along x, bow at +x, floating on y = 0. */
function hull(g: Geo, len: number, beam: number, hex: string, rail: string): void {
  g.box(0, -0.05, 0, len * 0.6, 0.17, beam, hex, true, shiftHex(hex, 0.1));
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++) g.box(s * len * (0.3 + 0.035 + i * 0.07), -0.05 + i * 0.03, 0, len * 0.075, 0.17, beam - (i + 1) * (beam / 4.2), hex, true);
  for (const sd of [-beam / 2, beam / 2]) g.box(0, 0.115, sd, len * 0.6, 0.016, 0.022, rail);
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /**
   * The ground, tile by tile. Building ground in the city is a block of the grid drawn from above: the four cut
   * corners are street, so every crossing is a diamond, and the courtyard is a green square. The parapet and the
   * hillside (HIGH) are paved terraces with a tile at each corner. The beach is sand. Where a tower may stand is
   * told by pattern as well as by the checker.
   */
  blocks(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      const y = t.y + 0.005,
        seed = t.x * 31 + t.z * 17;
      if (onBeach(t)) {
        slab(g, t.x, y, t.z, 1, 1, t.type === 'BUILD' && (t.x + t.z) % 2 === 0 ? shiftHex(BEACH, -0.02) : BEACH);
        // Rake marks, and where the sea reaches.
        for (let i = 0; i < 3; i++) slab(g, t.x - 0.1 + rnd(seed + i) * 0.2, y + 0.002, t.z - 0.3 + i * 0.3, 0.3 + rnd(seed + i * 3) * 0.2, 0.022, shiftHex(BEACH, -0.05));
        if (isWater(MAP.tile(t.x + 1, t.z))) slab(g, t.x + 0.43, y + 0.003, t.z, 0.14, 1, mixHex(BEACH, SEA, 0.16));
        continue;
      }
      if (t.type === 'HIGH') {
        const edge = shiftHex(pal.high, -0.08);
        for (const s of [-0.41, 0.41]) {
          slab(g, t.x, y, t.z + s, 0.86, 0.045, edge);
          slab(g, t.x + s, y, t.z, 0.045, 0.86, edge);
        }
        let i = 0;
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) slab(g, t.x + sx * 0.41, y + 0.002, t.z + sz * 0.41, 0.085, 0.085, TILES[(seed + i++) % TILES.length]!);
      } else if (t.type === 'BUILD') {
        // The streets: a hairline along each side and a triangle at each corner.
        const c = 0.17;
        for (const s of [-0.48, 0.48]) {
          slab(g, t.x, y, t.z + s, 1, 0.04, STREET);
          slab(g, t.x + s, y, t.z, 0.04, 1, STREET);
        }
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const)
          g.tri(t.x + sx * 0.5, y + 0.001, t.z + sz * 0.5, t.x + sx * (0.5 - c), y + 0.001, t.z + sz * 0.5, t.x + sx * 0.5, y + 0.001, t.z + sz * (0.5 - c), STREET, true)
            .tri(t.x + sx * 0.5, y + 0.001, t.z + sz * 0.5, t.x + sx * 0.5, y + 0.001, t.z + sz * (0.5 - c), t.x + sx * (0.5 - c), y + 0.001, t.z + sz * 0.5, STREET, true);
        // The courtyard, and the line of the roofs round it.
        slab(g, t.x, y, t.z, 0.5, 0.5, shiftHex(pal.ground, -0.045));
        slab(g, t.x, y + 0.001, t.z, 0.3, 0.3, COURT);
      } else if (t.type === 'SCENERY' && t.y < 1) {
        slab(g, t.x, y, t.z, 1, 1, mixHex(pal.ground, STREET, 0.22));
      } else if (t.type === 'SCENERY') {
        // The upper town and the hill: dry garden ground, a darker wash and a few stones.
        const hill = t.x <= 5;
        slab(g, t.x, y, t.z, 1, 1, mixHex(pal.ground, hill ? LEAF : OCHRE, hill ? 0.2 : 0.22));
        for (let i = 0; i < 2; i++) g.dome(t.x - 0.36 + rnd(seed + i * 3) * 0.72, y, t.z - 0.36 + rnd(seed + i * 4) * 0.72, 0.04 + rnd(seed + i) * 0.03, STONE_DARK, 5, 2, 0.6);
      }
    }
  },

  /**
   * The two great walls, dressed on the faces the camera sees: a pale coping, a row of broken tile under it, and
   * a buttress at every bay. The hill's front has no buttresses: the terrace's columns stand there instead.
   */
  walls(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t) || t.y < 1.4) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'VOID') continue;
        const lo = nb.type === 'WATER' ? nb.y + WATER_Y : nb.y,
          h = t.y - lo;
        if (h < 0.4 || (isPath(t) && isPath(nb))) continue;
        const px = dx === 1,
          at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        band(g, px, at, u - 0.5, u + 0.5, t.y - 0.07, t.y, WHITE);
        if (h < 1) continue;
        frieze(g, px, at + 0.001, u - 0.5, u + 0.5, t.y - 0.17, 0.07, t.x + t.z);
        const hall = t.y > 1.6 && !px && t.x <= 3;
        if (hall) continue;
        // A leaning buttress at the joint between two bays.
        if (px) g.box(at + 0.03, lo, u - 0.5, 0.06, h - 0.2, 0.12, shiftHex(def.palette.cliff, 0.04));
        else g.box(u - 0.5, lo, at + 0.03, 0.12, h - 0.2, 0.06, shiftHex(def.palette.cliff, 0.04));
        // A round window on every other bay.
        if ((t.x + t.z) % 2 === 0 && !isPath(t)) {
          g.push();
          if (px) g.at(at + 0.008, lo + h * 0.48, u).rotZ(-Math.PI / 2);
          else g.at(u, lo + h * 0.48, at + 0.008).rotX(Math.PI / 2);
          g.disc(0, 0, 0, 0.13, WHITE, 10).disc(0, 0.002, 0, 0.09, SHADOW, 10);
          g.pop();
        }
      }
    }
  },

  /**
   * What makes each street itself. La Rambla has its paving in waves and a plane tree at every corner on both
   * hands. The Diagonal carries a spark wheel on each tile, lit or not, so the stretch the fire-run comes down
   * can always be told from the rest of the road. Every other street has a pale kerb along its open sides.
   */
  avenues(g, _it, _y, pal) {
    WALK.forEach((t, i) => {
      if (t.deck) return;
      const y = t.y + 0.005;
      if (i < RAMBLA.length) {
        // Waves across the walk, light and dark by turns.
        for (let k = 0; k < 4; k++)
          for (let s = 0; s < 6; s++) {
            const u = -0.5 + (s + 0.5) / 6,
              w = -0.375 + k * 0.25 + Math.sin((s / 6) * Math.PI * 2 + k) * 0.035;
            slab(g, t.x + w, y, t.z + u, 0.07, 1 / 6 + 0.004, k % 2 ? shiftHex(pal.path, 0.1) : shiftHex(pal.path, -0.1));
          }
        return;
      }
      for (const [dx, dz] of SIDES) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (isPath(nb) || (nb && nb.y > t.y)) continue;
        slab(g, t.x + dx * 0.465, y, t.z + dz * 0.465, dx ? 0.05 : 1, dz ? 0.05 : 1, shiftHex(pal.path, 0.08));
      }
      if (i >= FIRERUN.from && i <= FIRERUN.to) {
        // The wheel: eight short spokes about a hub, flat on the paving.
        for (let k = 0; k < 8; k++) {
          g.push().at(t.x, y + 0.002, t.z).rotY((k / 8) * Math.PI * 2 + 0.2);
          g.box(0.13, -0.003, 0, 0.13, 0.006, 0.035, k % 2 ? SAFFRON : TERRACOTTA, true);
          g.pop();
        }
        g.disc(t.x, y + 0.004, t.z, 0.05, WHITE, 8);
      }
    });
    // The Rambla's trees stand at the corners of its tiles, on both hands, so no tower's ground is taken.
    RAMBLA.forEach((t, i) => {
      for (const s of [-0.5, 0.5]) {
        if (i === 0 && s > 0) continue;
        // The row on the camera's side is kept small, so nobody walking the promenade is lost behind it.
        planeTree(g, t.x + 0.5, t.y, t.z + s, (s > 0 ? 0.62 : 0.84) + rnd(i * 5 + (s > 0 ? 3 : 0)) * 0.16, i + (s > 0 ? 1 : 0));
      }
    });
    // The Diagonal has one at each of its corners, on the outside of the turn.
    DIAGONAL.forEach((t, i) => {
      const p = DIAGONAL[i - 1];
      if (!p || t.deck || (p.dx === t.dx && p.dz === t.dz) || t.y > 0.4) return;
      const ox = (p.dx - t.dx) * 0.5,
        oz = (p.dz - t.dz) * 0.5;
      if (isPath(MAP.tile(Math.round(t.x + ox * 2), Math.round(t.z + oz * 2)))) return;
      planeTree(g, t.x + ox, t.y, t.z + oz, 0.72, i);
    });
  },

  /** The edge of the sea: foam along the beach, a quay wall round the harbour, rocks off the north end and one buoy. */
  shore(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        if (onBeach(t) && px) {
          // Foam, in two broken lines.
          for (let i = 0; i < 3; i++) slab(g, at + 0.07, WATER_Y + 0.012, u - 0.33 + i * 0.33, 0.07, 0.24, FOAM);
          slab(g, at + 0.2, WATER_Y + 0.012, u + (rnd(t.z) - 0.5) * 0.3, 0.035, 0.4, mixHex(FOAM, pal.water, 0.45));
        } else {
          band(g, px, at, u - 0.5, u + 0.5, WATER_Y, t.y, shiftHex(STONE, -0.03));
          band(g, px, at + 0.002, u - 0.5, u + 0.5, t.y - 0.05, t.y, WHITE);
          band(g, px, at + 0.002, u - 0.5, u + 0.5, WATER_Y, WATER_Y + 0.04, shiftHex(pal.waterDeep, -0.08));
        }
      }
    }
    for (const [x, z] of def.map.reefs ?? []) {
      const y = WATER_Y - 0.04;
      if (z > 6) {
        // The harbour buoy: a striped cone with a ball on top.
        g.cyl(x, y + 0.02, z, 0.17, 0.17, 0.07, TERRACOTTA, 8, shiftHex(TERRACOTTA, 0.08)).cyl(x, y + 0.09, z, 0.13, 0.05, 0.22, WHITE, 8).cyl(x, y + 0.31, z, 0.05, 0.03, 0.14, TERRACOTTA, 6);
        g.sphere(x, y + 0.49, z, 0.05, SAFFRON, 6);
      } else {
        const seed = x * 7 + z * 11;
        g.dome(x - 0.1, y, z + 0.08, 0.32, STONE_DARK, 7, 3, 0.75).dome(x + 0.22, y, z - 0.16, 0.2, shiftHex(STONE_DARK, 0.06), 6, 2, 0.8);
        g.dome(x - 0.26, y, z - 0.24, 0.13, shiftHex(STONE_DARK, -0.05), 5, 2, 0.8);
        slab(g, x + (rnd(seed) - 0.5) * 0.2, WATER_Y + 0.012, z + 0.42, 0.5, 0.04, FOAM);
      }
    }
  },

  /**
   * The mosaic terrace: an open square on the hill, three tiles by three, with the wavy bench all along its front
   * and one side, and under its front a hall of leaning white columns.
   */
  terrace(g, it, y) {
    const { x, z } = it;
    slab(g, x, y + 0.008, z, 2.9, 2.9, shiftHex(BEACH, 0.03));
    medallion(g, x - 0.1, y + 0.012, z - 0.2, 0.42, 1);
    medallion(g, x + 0.75, y + 0.012, z + 0.5, 0.24, 3);
    medallion(g, x - 0.85, y + 0.012, z + 0.55, 0.2, 2);
    // The bench: a low seat and a back that wanders in and out, every piece a different colour.
    const front = z + 1.44,
      n = 26;
    for (let i = 0; i < n; i++) {
      const u = x - 1.42 + (2.84 * (i + 0.5)) / n,
        w = Math.sin((i / n) * Math.PI * 5) * 0.06;
      g.box(u, y, front - 0.09 + w, 2.84 / n + 0.004, 0.09, 0.14, WHITE);
      g.box(u, y + 0.09, front - 0.03 + w, 2.84 / n + 0.004, 0.1, 0.045, TILES[(i * 3) % TILES.length]!, false, WHITE);
    }
    const side = x + 1.44;
    for (let i = 0; i < n; i++) {
      const u = z - 1.42 + (2.84 * (i + 0.5)) / n,
        w = Math.sin((i / n) * Math.PI * 5) * 0.05;
      g.box(side - 0.03 + w, y, u, 0.045, 0.17, 2.84 / n + 0.004, TILES[(i * 3 + 1) % TILES.length]!, false, WHITE);
    }
    // The hall under the front: a dark recess painted on the wall, and six columns that lean in towards it.
    const wall = z + 1.5,
      lo = MAP.tile(Math.round(x), Math.round(z) + 2)?.y ?? 0,
      h = y - lo;
    band(g, false, wall, x - 1.38, x + 1.38, lo + 0.04, y - 0.36, SHADOW);
    frieze(g, false, wall + 0.002, x - 1.5, x + 1.5, y - 0.3, 0.1, 2);
    band(g, false, wall + 0.001, x - 1.5, x + 1.5, y - 0.36, y - 0.3, WHITE);
    for (let i = 0; i < 6; i++) {
      const cx = x - 1.3 + i * 0.52;
      g.push().at(cx, lo, wall + 0.15).rotX(-0.07);
      g.cyl(0, 0, 0, 0.085, 0.07, h - 0.44, WHITE, 8).cyl(0, h - 0.44, 0, 0.07, 0.12, 0.06, WHITE, 8).box(0, h - 0.38, 0, 0.26, 0.04, 0.2, WHITE);
      g.pop();
    }
  },

  /** A gate lodge: lumpy brown stone under a white roof like icing, and a slim turret in blue-and-white check under a mushroom cap. */
  lodge(g, it, y) {
    const { x, z } = it,
      k = it.scale,
      brown = mixHex(TERRACOTTA, SAND, 0.45);
    g.box(x, y, z, 0.62 * k, 0.4 * k, 0.5 * k, brown);
    g.dome(x, y + 0.4 * k, z, 0.36 * k, WHITE, 8, 3, 0.62);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.sphere(x + Math.cos(a) * 0.3 * k, y + 0.43 * k, z + Math.sin(a) * 0.24 * k, 0.05 * k, i % 2 ? WHITE : mixHex(WHITE, SAFFRON, 0.4), 5);
    }
    band(g, false, z + 0.25 * k, x - 0.08 * k, x + 0.08 * k, y, y + 0.2 * k, SHADOW);
    band(g, true, x + 0.31 * k, z - 0.07 * k, z + 0.07 * k, y + 0.16 * k, y + 0.3 * k, SHADOW);
    if (it.n === 0) {
      const tx = x + 0.2 * k,
        tz = z - 0.08 * k;
      for (let i = 0; i < 6; i++) g.cyl(tx, y + 0.5 * k + i * 0.09 * k, tz, 0.065 * k - i * 0.004, 0.06 * k - i * 0.004, 0.092 * k, i % 2 ? SEA : WHITE, 6);
      g.dome(tx, y + 1.04 * k, tz, 0.13 * k, TERRACOTTA, 8, 3, 0.7);
      for (let i = 0; i < 5; i++) g.sphere(tx + Math.cos(i * 1.3) * 0.08 * k, y + 1.08 * k + (i % 2) * 0.02, tz + Math.sin(i * 1.3) * 0.08 * k, 0.022 * k, WHITE, 4);
    } else g.cyl(x - 0.16 * k, y + 0.56 * k, z, 0.05 * k, 0.07 * k, 0.16 * k, WHITE, 6).dome(x - 0.16 * k, y + 0.72 * k, z, 0.1 * k, mixHex(TERRACOTTA, SAFFRON, 0.4), 6, 2, 0.7);
  },
  pine(g, it, y) {
    pine(g, it.x, y, it.z, it.scale, Math.round(it.x * 7 + it.z * 13));
  },
  palm(g, it, y) {
    palm(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z * 5));
  },
  plane(g, it, y) {
    planeTree(g, it.x, y, it.z, 1.15 * it.scale, Math.round(it.x + it.z));
    g.cyl(it.x, y, it.z, 0.16 * it.scale, 0.16 * it.scale, 0.02, STONE_DARK, 8, mixHex(TRUNK, SAND, 0.5));
  },
  /** An agave on the dry slope: a rosette of grey-green blades, and one tall flower spike. */
  agave(g, it, y) {
    const { x, z } = it,
      hex = mixHex(LEAF, SEA, 0.25);
    for (let i = 0; i < 9; i++) {
      g.push().at(x, y, z).rotY((i / 9) * Math.PI * 2).rotZ(-0.7 - (i % 3) * 0.25);
      g.pyramid(0, 0, 0, 0.07, 0.34, 0.035, i % 2 ? hex : shiftHex(hex, 0.06));
      g.pop();
    }
    g.cyl(x, y, z, 0.02, 0.015, 0.7, shiftHex(LEAF, -0.05), 5);
    for (let i = 0; i < 4; i++) g.sphere(x + (i % 2 ? 0.07 : -0.07), y + 0.48 + i * 0.07, z, 0.045, mixHex(SAFFRON, LEAF, 0.35), 5);
    g.dome(x + 0.34, y, z + 0.26, 0.11, STONE_DARK, 6, 2, 0.6).dome(x - 0.3, y, z + 0.3, 0.08, STONE, 5, 2, 0.6);
  },

  /**
   * The stair up to the terrace: two flights either side of a tiled plinth, and on the plinth the lizard, in
   * broken tile, looking down the hill with its mouth a little open.
   */
  lizardStair(g, it, y) {
    const { x, z } = it,
      wall = z - 0.5;
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.box(x + s * 0.36, y, wall + 0.09 + i * 0.1, 0.3, 0.5 - i * 0.1, 0.1, WHITE, false, shiftHex(STONE, 0.04));
    g.box(x, y, wall + 0.3, 0.38, 0.3, 0.56, WHITE);
    frieze(g, false, wall + 0.58, x - 0.19, x + 0.19, y + 0.06, 0.16, 1);
    // The lizard: a body of five tiled pieces, a head, a tail up the back of the plinth and four splayed legs.
    g.push().at(x, y + 0.3, wall + 0.34).scale(1.45);
    for (let i = 0; i < 5; i++) g.box(Math.sin(i * 1.2) * 0.02, 0, -0.2 + i * 0.085, 0.13 - Math.abs(i - 2) * 0.018, 0.085 - Math.abs(i - 2) * 0.008, 0.09, TILES[(i * 2) % TILES.length]!, false, TILES[(i * 2 + 1) % TILES.length]!);
    g.box(0, 0.01, 0.24, 0.12, 0.075, 0.13, SEA, false, SAFFRON).box(0, 0, 0.315, 0.08, 0.025, 0.03, TERRACOTTA);
    for (const s of [-1, 1]) {
      g.sphere(s * 0.045, 0.09, 0.23, 0.022, WHITE, 5);
      g.box(s * 0.1, 0, -0.12, 0.09, 0.035, 0.04, LEAF).box(s * 0.1, 0, 0.12, 0.09, 0.035, 0.04, SAFFRON);
    }
    g.box(0.03, 0, -0.27, 0.05, 0.04, 0.1, LEAF);
    g.pop();
  },
  /** Steps from the upper town up on to the hill, against the hill's side. */
  hillStair(g, it, y) {
    const { x, z } = it;
    for (let i = 0; i < 4; i++) g.box(x - 0.44 + i * 0.1, y, z, 0.1, 0.5 - i * 0.125, 0.56, WHITE, false, shiftHex(STONE, 0.03));
    for (const s of [-0.3, 0.3]) g.box(x - 0.3, y, z + s, 0.4, 0.08, 0.04, TILES[s > 0 ? 0 : 1]!);
  },

  /** A house of the upper town: rendered walls, shutters, a tiled hip roof, and now and then a little tower. */
  villa(g, it, y) {
    const { x, z } = it,
      k = it.scale,
      v = it.n ?? 0,
      wall = WALLS[(v + 1) % WALLS.length]!,
      w = 0.7 * k,
      d = 0.56 * k,
      h = (0.34 + (v % 3) * 0.06) * k;
    g.box(x, y, z, w, h, d, wall).pyramid(x, y + h, z, w + 0.1, 0.22 * k, d + 0.1, v % 2 ? ROOF : shiftHex(ROOF, 0.06));
    for (const u of [-0.2, 0.02, 0.22]) band(g, false, z + d / 2, x + u * w - 0.04 * k, x + u * w + 0.04 * k, y + h * 0.42, y + h * 0.78, v % 2 ? SEA : LEAF_DARK);
    for (const u of [-0.18, 0.18]) band(g, true, x + w / 2, z + u * d - 0.04 * k, z + u * d + 0.04 * k, y + h * 0.42, y + h * 0.78, v % 2 ? SEA : LEAF_DARK);
    band(g, false, z + d / 2 + 0.001, x - w * 0.42 - 0.03 * k, x - w * 0.42 + 0.05 * k, y, y + h * 0.5, SHADOW);
    if (v % 2 === 0) g.box(x - w * 0.3, y + h, z - d * 0.2, 0.2 * k, 0.26 * k, 0.2 * k, wall).pyramid(x - w * 0.3, y + h + 0.26 * k, z - d * 0.2, 0.26 * k, 0.16 * k, 0.26 * k, TILES[v % TILES.length]!);
  },
  /** A flower kiosk: a green iron stall with its shutters up and buckets of colour on the shelf. */
  kiosk(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z - 0.08, 0.6, 0.42, 0.3, shiftHex(LEAF_DARK, -0.06)).box(x, y + 0.42, z - 0.02, 0.72, 0.04, 0.5, IRON);
    g.box(x, y, z + 0.16, 0.56, 0.16, 0.18, TRUNK);
    for (let i = 0; i < 5; i++) g.sphere(x - 0.22 + i * 0.11, y + 0.2, z + 0.16, 0.055, TILES[i % TILES.length]!, 5);
  },
  /** A fountain: a round basin, a smaller one above it, and water standing in both. */
  fountain(g, it, y, pal) {
    const { x, z } = it,
      k = it.scale;
    g.cyl(x, y, z, 0.4 * k, 0.4 * k, 0.12 * k, WHITE, 12, pal.water);
    g.cyl(x, y, z, 0.43 * k, 0.43 * k, 0.04 * k, STONE, 12);
    frieze(g, false, z + 0.4 * k, x - 0.18 * k, x + 0.18 * k, y + 0.035 * k, 0.07 * k, 0);
    g.cyl(x, y + 0.12 * k, z, 0.05 * k, 0.04 * k, 0.26 * k, WHITE, 6).cyl(x, y + 0.38 * k, z, 0.07 * k, 0.2 * k, 0.05 * k, WHITE, 10, pal.water);
    g.cyl(x, y + 0.43 * k, z, 0.02 * k, 0.012 * k, 0.16 * k, FOAM, 5).sphere(x, y + 0.6 * k, z, 0.04 * k, FOAM, 5);
  },
  /** Cut stone waiting its turn: three blocks, squared and numbered in the mason's head only. */
  stone(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot).scale(it.scale);
    g.box(-0.12, 0, 0, 0.34, 0.2, 0.26, STONE).box(0.2, 0, 0.08, 0.24, 0.16, 0.24, shiftHex(STONE, -0.03)).box(-0.06, 0.2, 0.02, 0.24, 0.16, 0.2, shiftHex(STONE, 0.03));
    g.box(0.24, 0, -0.24, 0.3, 0.05, 0.1, mixHex(TRUNK, SAND, 0.4));
    g.pop();
  },
  /** The builders' hut: a tin cabin on blocks with a plan pinned to the door. */
  hut(g, it, y) {
    const { x, z } = it;
    for (const s of [-0.22, 0.22]) g.box(x + s, y, z, 0.1, 0.06, 0.4, STONE_DARK);
    g.box(x, y + 0.06, z, 0.66, 0.34, 0.44, WHITE, false, shiftHex(SEA, 0.1));
    band(g, false, z + 0.22, x - 0.24, x - 0.08, y + 0.08, y + 0.34, SEA);
    band(g, false, z + 0.221, x - 0.2, x - 0.12, y + 0.2, y + 0.3, WHITE);
    band(g, false, z + 0.22, x + 0.04, x + 0.24, y + 0.2, y + 0.32, SHADOW);
    band(g, true, x + 0.33, z - 0.1, z + 0.1, y + 0.2, y + 0.32, SHADOW);
  },
  /** A crane's mast. `n` 0 is the tall one behind Her, 1 the shorter one at her east end. */
  crane(g, it, y) {
    craneMast(g, it.x, y, it.z, CRANES[it.n ?? 0]!.h);
  },
  /** Where the next spire will go: a stump of honeycomb two courses high inside a cage of scaffolding. */
  scaffold(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.2, 0.18, 0.5, STONE, 8, STONE_DARK);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.box(x + sx * 0.3, y, z + sz * 0.3, 0.025, 1.3, 0.025, IRON);
    for (let i = 1; i <= 3; i++) {
      const yy = y + i * 0.4;
      g.box(x, yy, z + 0.3, 0.62, 0.02, 0.02, IRON).box(x + 0.3, yy, z, 0.02, 0.02, 0.62, IRON);
      g.box(x, yy, z - 0.3, 0.62, 0.02, 0.02, IRON).box(x - 0.3, yy, z, 0.02, 0.02, 0.62, IRON);
      if (i < 3) g.box(x + 0.02, yy + 0.02, z + 0.26, 0.5, 0.015, 0.1, mixHex(TRUNK, SAND, 0.5));
    }
    // A green net over one side, as there always is.
    band(g, true, x + 0.31, z - 0.3, z + 0.3, y + 0.42, y + 1.2, mixHex(LEAF, SEA, 0.3));
  },
  rocks(g, it, y) {
    const { x, z } = it;
    g.dome(x - 0.12, y, z - 0.1, 0.3, STONE_DARK, 7, 3, 0.7).dome(x + 0.22, y, z + 0.14, 0.2, shiftHex(STONE_DARK, 0.06), 6, 2, 0.8).dome(x - 0.2, y, z + 0.3, 0.12, shiftHex(STONE_DARK, -0.04), 5, 2, 0.8);
  },
  /** A fishing boat drawn up on the sand, lying a little on its side. */
  beached(g, it, y) {
    g.push().at(it.x, y + 0.07, it.z).rotY(it.rot).rotX(0.22);
    hull(g, 0.8, 0.28, SEA, WHITE);
    g.box(0, 0.06, 0, 0.3, 0.02, 0.24, WHITE);
    g.pop();
  },
  /** Parasols on the beach, striped, with a towel under each. */
  parasols(g, it, y) {
    const v = it.n ?? 0;
    for (const [i, [dx, dz]] of ([[-0.2, -0.22], [0.14, 0.2]] as const).entries()) {
      const x = it.x + dx,
        z = it.z + dz,
        a = TILES[(v * 2 + i * 3) % TILES.length]!,
        b = a === WHITE ? SEA : WHITE;
      slab(g, x + 0.04, y + 0.014, z + 0.14, 0.2, 0.34, TILES[(v + i * 2 + 1) % TILES.length]!);
      g.cyl(x, y, z, 0.012, 0.012, 0.36, WHITE, 4);
      for (let s = 0; s < 8; s++) {
        const a0 = (s / 8) * Math.PI * 2,
          a1 = ((s + 1) / 8) * Math.PI * 2;
        g.tri(x + Math.cos(a0) * 0.24, y + 0.33, z - Math.sin(a0) * 0.24, x + Math.cos(a1) * 0.24, y + 0.33, z - Math.sin(a1) * 0.24, x, y + 0.42, z, s % 2 ? a : b);
      }
    }
  },
  /** A beach bar: a counter under a reed roof, two stools, and a board with nothing written on it. */
  beachBar(g, it, y) {
    const { x, z } = it;
    g.box(x - 0.06, y, z, 0.42, 0.2, 0.5, WHITE, false, mixHex(TRUNK, SAND, 0.5));
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) g.box(x - 0.06 + sx * 0.22, y, z + sz * 0.27, 0.03, 0.38, 0.03, TRUNK);
    g.pyramid(x - 0.06, y + 0.36, z, 0.66, 0.14, 0.74, mixHex(SAFFRON, TRUNK, 0.45));
    for (const s of [-0.14, 0.14]) g.cyl(x + 0.28, y, z + s, 0.012, 0.012, 0.13, IRON, 4).cyl(x + 0.28, y + 0.13, z + s, 0.045, 0.045, 0.02, TERRACOTTA, 6);
    for (let i = 0; i < 3; i++) g.cyl(x - 0.06, y + 0.2, z - 0.14 + i * 0.14, 0.02, 0.016, 0.07, TILES[i]!, 5);
  },
  /** The lifeguard's chair: a tall white frame, a seat nobody is in, and a plain saffron pennant. */
  lifeguard(g, it, y) {
    const { x, z } = it;
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) g.push().at(x + sx * 0.15, y, z + sz * 0.15).rotZ(sx * 0.12).rotX(-sz * 0.12).box(0, 0, 0, 0.025, 0.44, 0.025, WHITE).pop();
    g.box(x, y + 0.42, z, 0.3, 0.03, 0.3, WHITE).box(x - 0.14, y + 0.45, z, 0.025, 0.16, 0.3, WHITE);
    g.cyl(x - 0.14, y + 0.45, z - 0.14, 0.008, 0.008, 0.34, IRON, 4);
    g.tri(x - 0.14, y + 0.79, z - 0.14, x - 0.14, y + 0.69, z - 0.14, x + 0.04, y + 0.74, z - 0.14, SAFFRON, true).tri(x - 0.14, y + 0.69, z - 0.14, x - 0.14, y + 0.79, z - 0.14, x + 0.04, y + 0.74, z - 0.14, SAFFRON, true);
    slab(g, x + 0.26, y + 0.014, z + 0.28, 0.16, 0.3, TERRACOTTA);
  },
  block(g, it, y) {
    block(g, it.x, y, it.z, it.n ?? 0);
  },
  /** The market hall: low walls, and a roof that rolls like a blanket in every colour the tile-maker had. */
  market(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.84, 0.18, 0.78, WHITE);
    for (const u of [-0.26, 0, 0.26]) {
      band(g, false, z + 0.39, x + u - 0.07, x + u + 0.07, y + 0.02, y + 0.15, SHADOW);
      band(g, true, x + 0.42, z + u - 0.07, z + u + 0.07, y + 0.02, y + 0.15, SHADOW);
    }
    // Three waves of roof, each in six strips.
    for (let w = 0; w < 3; w++)
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI,
          b = ((s + 1) / 6) * Math.PI,
          cx = x - 0.3 + w * 0.3,
          hex = TILES[(w * 2 + s) % TILES.length]!;
        g.quad([cx - Math.cos(a) * 0.16, y + 0.18 + Math.sin(a) * 0.14, z + 0.43], [cx - Math.cos(b) * 0.16, y + 0.18 + Math.sin(b) * 0.14, z + 0.43], [cx - Math.cos(b) * 0.16, y + 0.18 + Math.sin(b) * 0.14, z - 0.43], [cx - Math.cos(a) * 0.16, y + 0.18 + Math.sin(a) * 0.14, z - 0.43], hex);
        g.tri(cx - Math.cos(a) * 0.16, y + 0.18 + Math.sin(a) * 0.14, z + 0.43, cx, y + 0.18, z + 0.43, cx - Math.cos(b) * 0.16, y + 0.18 + Math.sin(b) * 0.14, z + 0.43, WHITE);
      }
  },
  /** The ground under the viaduct: paving, and what the builders keep out of the rain there. */
  yard(g, it, y) {
    const { x, z } = it;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) slab(g, x - 0.3 + i * 0.3, y + 0.012, z - 0.3 + j * 0.3, 0.26, 0.26, (i + j) % 2 ? shiftHex(STONE, 0.02) : shiftHex(STONE, -0.04));
  },
  /** A small square with a bench and a lamp. */
  plaza(g, it, y) {
    const { x, z } = it;
    medallion(g, x, y + 0.012, z - 0.06, 0.34, 2);
    g.box(x - 0.3, y, z - 0.34, 0.3, 0.07, 0.09, WHITE);
    g.cyl(x + 0.36, y, z - 0.34, 0.03, 0.02, 0.5, IRON, 5).sphere(x + 0.36, y + 0.54, z - 0.34, 0.05, mixHex(SAFFRON, WHITE, 0.5), 6);
  },
  /** The old town: a knot of narrow houses under one jumble of tiled roofs, kept to the back of its tile. */
  oldTown(g, it, y) {
    const { x, z } = it,
      v = it.n ?? 0;
    const houses: [number, number, number, number, number][] = [
      [-0.28, -0.24, 0.3, 0.32, 0.3],
      [0.04, -0.26, 0.28, 0.28, 0.38],
      [0.32, -0.2, 0.26, 0.36, 0.28],
      [-0.2, 0.02, 0.36, 0.2, 0.22],
    ];
    houses.forEach(([dx, dz, w, d, h], i) => {
      const wall = WALLS[(v * 3 + i) % WALLS.length]!;
      g.box(x + dx, y, z + dz, w, h, d, wall);
      if (i % 2) g.roof(x + dx, y + h, z + dz, w + 0.04, 0.09, d + 0.04, i === 1 ? ROOF : ROOF_PALE);
      else g.box(x + dx, y + h, z + dz, w + 0.03, 0.03, d + 0.03, ROOF);
      band(g, false, z + dz + d / 2, x + dx - 0.03, x + dx + 0.03, y + h * 0.4, y + h * 0.75, SHADOW);
      band(g, true, x + dx + w / 2, z + dz - 0.03, z + dz + 0.03, y + h * 0.4, y + h * 0.75, SHADOW);
    });
    // Washing between two of them.
    for (let i = 0; i < 4; i++) g.box(x - 0.12 + i * 0.07, y + 0.2, z - 0.04, 0.045, 0.06, 0.008, TILES[(i + v) % TILES.length]!);
  },
  /** The column at the foot of the Rambla: a stepped foot, an iron shaft, a gilt capital and a plain globe. Nobody stands on it. */
  column(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.36, 0.36, 0.08, WHITE, 8).cyl(x, y + 0.08, z, 0.28, 0.24, 0.16, STONE, 8).box(x, y + 0.24, z, 0.3, 0.26, 0.3, WHITE);
    frieze(g, false, z + 0.15, x - 0.15, x + 0.15, y + 0.3, 0.1, 3);
    frieze(g, true, x + 0.15, z - 0.15, z + 0.15, y + 0.3, 0.1, 1);
    g.cyl(x, y + 0.5, z, 0.085, 0.065, 1.5, IRON, 8);
    for (let i = 0; i < 3; i++) g.cyl(x, y + 0.72 + i * 0.44, z, 0.09 - i * 0.006, 0.09 - i * 0.006, 0.03, SAFFRON, 8);
    g.cyl(x, y + 2.0, z, 0.07, 0.14, 0.1, SAFFRON, 8).cyl(x, y + 2.1, z, 0.15, 0.15, 0.035, WHITE, 8);
    g.sphere(x, y + 2.25, z, 0.11, SAFFRON, 8);
  },
  /** The boat the marchers came on, tied up at the landing stage: a broad hull with a striped awning. */
  barge(g, it) {
    g.push().at(it.x - 0.04, WATER_Y, it.z).rotY(Math.PI / 2);
    hull(g, 0.92, 0.44, mixHex(TRUNK, TERRACOTTA, 0.3), WHITE);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) g.box(sx * 0.2, 0.1, sz * 0.17, 0.02, 0.26, 0.02, WHITE);
    for (let i = 0; i < 5; i++) g.box(-0.2 + i * 0.1, 0.36, 0, 0.1, 0.02, 0.4, i % 2 ? WHITE : TERRACOTTA);
    g.pop();
  },
  /** A fishing boat with its lateen yard slung along the hull and the sail furled on it. */
  llagut(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(-it.rot).scale(it.scale);
    hull(g, 0.9, 0.34, WHITE, SEA);
    g.box(0, -0.02, 0, 0.5, 0.05, 0.26, shiftHex(SEA, 0.12));
    g.cyl(0.08, 0.1, 0, 0.018, 0.014, 0.5, TRUNK, 5);
    g.push().at(0.08, 0.5, 0).rotZ(0.5).box(0, 0, 0, 0.9, 0.022, 0.022, TRUNK).box(0, -0.04, 0, 0.7, 0.05, 0.04, mixHex(WHITE, SAFFRON, 0.25)).pop();
    g.pop();
  },
};

/** The two cranes: where each mast stands (a scenery item), how tall it is and how long its jib. */
const CRANES = def.map.scenery
  .filter((s) => s.type === 'crane')
  .map((s) => ({ x: s.x, z: s.z, h: s.n ? 2.5 : 3.7, k: s.n ? 0.72 : 1, n: s.n ?? 0 }));

// ───────────────────────────── the viaduct ─────────────────────────────

/**
 * The viaduct: a thin deck, as wide and as bare as the road, on arches that are a hanging chain turned upside
 * down. One arch to a tile, on each edge of the deck, with open air inside it, so whoever walks the top road is
 * seen through it. The arches' feet meet on the line between two tiles, never in the road.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x';
  const put = (t: { x: number; z: number }, u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? t.x + u : t.x + sd, y, ax ? t.z + sd : t.z + u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) {
    put(t, 0, t.y - 0.1, 0, 1, 0.1, 1, WHITE, pal.path);
    const under = t.y - 0.1,
      foot = Number.isNaN(t.ground) ? under - 1.4 : t.ground,
      rise = under - foot - 0.02,
      segs = 12;
    const curve = (k: number): number => foot + rise * (1 - Math.pow(Math.abs((2 * (k + 0.5)) / segs - 1), 2.4));
    for (const sd of [-0.45, 0.45]) {
      for (let k = 0; k < segs; k++) {
        const y = curve(k),
          lo = Math.max(foot, Math.min(y, curve(Math.max(0, k - 1)), curve(Math.min(segs - 1, k + 1))) - 0.1);
        put(t, -0.5 + (k + 0.5) / segs, lo, sd, 1 / segs + 0.006, Math.min(y, under) - lo, 0.1, k % 2 ? STONE : shiftHex(STONE, 0.035));
      }
      // A course of broken tile along the edge of the deck.
      for (let k = 0; k < 6; k++) put(t, -0.5 + (k + 0.5) / 6, under - 0.002, sd * 1.115, 1 / 6 - 0.03, 0.07, 0.012, TILES[(k + Math.round(t.x + t.z)) % TILES.length]!);
    }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** Her own units are scaled by this, so that the tall spire stands about three and a half above her forecourt. */
const HER = 1.3;

/**
 * Her: the unfinished spires. Two fronts of four honeycomb spires each, one front weathered and one new, a nave
 * between them, and in the middle the tall spire, which stops short in a cage of scaffolding where its top
 * should be. Architecture only: every finial is a knot of coloured tile and a ball.
 */
function monument(g: Geo): void {
  // The fronts lie north and south of the nave, so the road comes in at the west door, between the two rows.
  g.push().scale(HER).rotY(Math.PI / 2);
  // The platform and the nave.
  g.box(0, 0, 0, 1.5, 0.08, 1.06, WHITE).box(0, 0.08, 0, 1.38, 0.06, 0.94, STONE);
  g.box(0, 0.14, 0, 1.1, 0.74, 0.5, STONE, false, STONE_DARK);
  g.roof(0, 0.88, 0, 1.12, 0.26, 0.52, shiftHex(STONE, -0.05));
  // Tall windows along the nave, and the three doors of the front the camera sees, each under a pointed hood.
  for (const u of [-0.42, -0.21, 0, 0.21, 0.42]) band(g, false, 0.25, u - 0.035, u + 0.035, 0.42, 0.8, SHADOW);
  for (const u of [-0.15, 0.15]) band(g, true, 0.55, u - 0.04, u + 0.04, 0.36, 0.8, SHADOW);
  // The two fronts. The far one is the older work, a little shorter and darker; the near one is new and pale.
  const fronts: [number, string, number, number][] = [
    [-0.4, STONE_OLD, 0.92, 0],
    [0.4, STONE, 1, 1],
  ];
  for (const [z, hex, k, f] of fronts) {
    g.box(0, 0.14, z, 1.24, 0.62 * k, 0.16, hex);
    for (const [i, u] of [-0.45, -0.15, 0.15, 0.45].entries()) {
      const inner = i === 1 || i === 2;
      spire(g, u, 0.4, z, 0.165, (inner ? 2.4 : 2.0) * k, hex, i + f * 2);
    }
    // A gable between the middle pair, and the porch.
    g.push().at(0, 0.76 * k, z).rotY(Math.PI / 2).roof(0, 0, 0, 0.18, 0.34, 0.32, hex).pop();
    if (z > 0) {
      for (const u of [-0.3, 0, 0.3]) {
        band(g, false, z + 0.08, u - (u ? 0.055 : 0.075), u + (u ? 0.055 : 0.075), 0.14, u ? 0.4 : 0.5, SHADOW);
        g.tri(u - 0.09, u ? 0.4 : 0.5, z + 0.087, u + 0.09, u ? 0.4 : 0.5, z + 0.087, u, (u ? 0.4 : 0.5) + 0.14, z + 0.087, WHITE, true);
      }
      // The rose: a ring of tile, not a picture of anything.
      g.push().at(0, 0.68, z + 0.088).rotX(Math.PI / 2);
      g.disc(0, 0, 0, 0.085, WHITE, 10);
      for (let i = 0; i < 6; i++) g.disc(Math.cos(i * 1.047) * 0.05, 0.002, Math.sin(i * 1.047) * 0.05, 0.02, TILES[i % TILES.length]!, 5);
      g.pop();
    }
  }
  // The four lesser towers round the crossing, and the tall one in the middle, not yet at its full height.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) spire(g, sx * 0.3, 0.86, sz * 0.13, 0.1, 1.5, shiftHex(STONE, 0.03), sx + sz + 2);
  const top = 0.86 + 2.36;
  const at = (t: number): number => 0.24 * (1 - 0.5 * Math.pow(t, 1.5));
  for (let i = 0; i < 8; i++) g.cyl(0, 0.86 + (2.36 * i) / 8, 0, at(i / 8), at((i + 1) / 8), 2.36 / 8 + 0.002, i % 2 ? shiftHex(STONE, 0.05) : shiftHex(STONE, 0.02), 8);
  for (let i = 1; i < 14; i++) {
    const t = 0.08 + (i / 14) * 0.84,
      rr = at(t) * 1.01,
      a = [0, 0.8, 1.57][i % 3]!;
    g.push().at(Math.cos(a) * rr, 0.86 + 2.36 * t, Math.sin(a) * rr).rotY(-a).box(0, 0, 0, 0.012, 0.1, rr * 0.4, mixHex(STONE, INK, 0.62)).pop();
    g.push().at(-Math.cos(a) * rr, 0.86 + 2.36 * t, -Math.sin(a) * rr).rotY(-a).box(0, 0, 0, 0.012, 0.1, rr * 0.4, mixHex(STONE, INK, 0.62)).pop();
  }
  // Where it stops: a ragged course, a cage of scaffolding, a platform, and a green net down one side.
  g.cyl(0, top, 0, 0.12, 0.1, 0.07, STONE_DARK, 8);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.box(sx * 0.19, top - 0.5, sz * 0.19, 0.02, 0.92, 0.02, IRON);
  for (const yy of [top - 0.48, top - 0.14, top + 0.2, top + 0.4]) {
    g.box(0, yy, 0.19, 0.4, 0.018, 0.018, IRON).box(0.19, yy, 0, 0.018, 0.018, 0.4, IRON);
    g.box(0, yy, -0.19, 0.4, 0.018, 0.018, IRON).box(-0.19, yy, 0, 0.018, 0.018, 0.4, IRON);
  }
  g.box(0, top + 0.2, 0, 0.42, 0.02, 0.42, mixHex(TRUNK, SAND, 0.5));
  band(g, false, 0.2, -0.19, 0.19, top - 0.46, top + 0.18, mixHex(LEAF, SEA, 0.3));
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

/** How far above the bottom of the screen the sea meets the sky: clear of the interface's bars (`--foot`). */
const HORIZON = 'calc(var(--foot, 90px) + 10vmin)';
const HAZE = def.palette.sky[2]!;
const HILL = mixHex(mixHex(LEAF, SEA, 0.45), HAZE, 0.5);
/** The hills behind the city: one long ridge, with a mast and a few pines on its skyline. One tile, repeated. */
const RIDGE = svgUrl(
  `<path d='M0,60 V44 C20,40 34,30 52,28 C66,26 74,18 92,16 L96,16 L96,4 L98,4 L98,16 C116,16 128,26 146,28 C170,30 188,22 210,24 C232,26 244,36 262,38 C278,40 290,42 300,44 V60 Z' fill='${HILL}'/>` +
    `<g fill='${HILL}'><ellipse cx='150' cy='26' rx='7' ry='3'/><ellipse cx='214' cy='22' rx='8' ry='3'/><ellipse cx='40' cy='31' rx='6' ry='2.5'/></g>`,
  300,
  60,
);
/** Sails far out: three small lateen triangles on the line of the sea. */
const SAILS = svgUrl(
  `<g fill='${mixHex(WHITE, HAZE, 0.3)}'><path d='M20,30 L34,30 L22,8 Z'/><path d='M110,30 L120,30 L112,14 Z'/><path d='M214,30 L230,30 L217,6 Z'/></g><g fill='${mixHex(SEA, HAZE, 0.4)}'><rect x='16' y='30' width='22' height='3'/><rect x='107' y='30' width='16' height='2.4'/><rect x='210' y='30' width='24' height='3'/></g>`,
  300,
  36,
);
const swellFill = (fill: string): string => svgUrl(`<path d='M0,6 C14,6 16,2 28,2 S42,6 50,6 S66,2 78,2 S92,6 100,6 V40 H0 Z' fill='${fill}'/>`, 100, 40);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(255,250,236,0))`;
/** A flock of parakeets a long way off: a few green ticks, all heading the same way. */
const FLOCK = svgUrl(
  `<g fill='none' stroke='${mixHex(LEAF, INK, 0.2)}' stroke-width='1.6' stroke-linecap='round'>${[[8, 14], [26, 6], [40, 18], [58, 9], [76, 15], [90, 5]].map(([x, y]) => `<path d='M${x},${y} l5,-4 l5,4'/>`).join('')}</g>`,
  104,
  24,
);

// ───────────────────────────── live decoration ─────────────────────────────

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();
  const groundAt = (x: number, z: number): number => map.tile(Math.round(x), Math.round(z))?.y ?? 0;

  // The cranes' jibs: each swings slowly to and fro over the work, as it has since the mast went up.
  const jibs = CRANES.map((c) => {
    const g = new Geo();
    craneJib(g, c.k);
    const m = new THREE.Mesh(g.build(), mat);
    m.name = 'jib';
    m.position.set(c.x, groundAt(c.x, c.z) + 0.11 + c.h, c.z);
    group.add(m);
    return m;
  });

  // The spark wheels of the Diagonal: one to a tile, lying dark on the paving (the map's own dressing) until the
  // drums start; then each stands up on its post, turns, and throws sparks. A shape that moves, not a colour.
  const wg = new Geo();
  wg.box(0, 0, 0, 0.03, 0.62, 0.03, IRON);
  const post = new THREE.InstancedMesh(wg.build(), mat, DIAGONAL.length);
  const sg = new Geo();
  for (let k = 0; k < 8; k++) {
    sg.push().rotZ((k / 8) * Math.PI * 2);
    sg.box(0.11, -0.014, 0, 0.14, 0.028, 0.03, k % 2 ? SAFFRON : TERRACOTTA, true).box(0.2, -0.02, 0, 0.05, 0.04, 0.04, '#FFF1C7', true);
    sg.pop();
  }
  sg.push().rotX(Math.PI / 2).cyl(0, -0.025, 0, 0.045, 0.045, 0.05, '#FFF1C7', 8).pop();
  const wheel = new THREE.InstancedMesh(sg.build(), mat, DIAGONAL.length);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#FFD76A', transparent: true, opacity: 0.9, depthWrite: false });
  const PER = 5;
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.055, 0), sparkMat, DIAGONAL.length * PER + 40);
  for (const m of [post, wheel, sparks]) {
    m.frustumCulled = false;
    m.count = 0;
    group.add(m);
  }

  /** Where the wheel on a tile of the Diagonal stands: on the side of the road away from the camera. */
  const stand = DIAGONAL.map((t) => ({ x: t.x - (t.dz ? 0.4 : 0), z: t.z - (t.dx ? 0.4 : 0), y: t.y }));

  let level = 0,
    spin = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    jibs.forEach((m, i) => {
      m.rotation.y = (i ? 2.5 : 0.5) + (calm ? 0 : Math.sin(time * 0.07 + i * 2) * 0.55);
    });

    const now = fireRunState(sim);
    level += (now.level - level) * (calm ? 1 : Math.min(1, dt * 3));
    if (Math.abs(now.level - level) < 0.004) level = now.level;
    if (!calm) spin += dt * (now.burning ? 7 : 1.5) * level;
    let n = 0,
      s = 0;
    if (level > 0.01) {
      const up = ease(level);
      stand.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, up, 1);
        dummy.updateMatrix();
        post.setMatrixAt(n, dummy.matrix);
        dummy.position.set(p.x, p.y + 0.62 * up, p.z);
        dummy.rotation.set(0, Math.PI / 4, spin * (i % 2 ? 1 : -1) + i);
        dummy.scale.setScalar(0.35 + 0.65 * up);
        dummy.updateMatrix();
        wheel.setMatrixAt(n, dummy.matrix);
        n++;
        if (!now.burning) return;
        for (let k = 0; k < PER; k++) {
          const u = calm ? (k + 0.5) / PER : (time * 0.9 + k / PER + i * 0.37) % 1,
            a = i * 1.7 + k * 2.4 + Math.floor(time * 0.9 + k / PER + i * 0.37) * 1.3;
          dummy.position.set(p.x + Math.cos(a) * u * 0.55, p.y + 0.62 + u * 0.5 - u * u * 0.9, p.z + Math.sin(a) * u * 0.55 + 0.2 * u);
          dummy.rotation.set(a, a * 2, 0);
          dummy.scale.setScalar((1 - u) * (0.6 + (k % 3) * 0.3));
          dummy.updateMatrix();
          sparks.setMatrixAt(s++, dummy.matrix);
        }
      });
    }
    // A patch of sparks breathed on to the road: a ring of them leaping where it burns.
    for (const zn of sim.zones) {
      if (zn.kind !== 'sparks' || sim.tick >= zn.until || s > DIAGONAL.length * PER + 28) continue;
      const y = groundAt(zn.x, zn.z);
      for (let k = 0; k < 12; k++) {
        const u = calm ? (k % 4) / 4 : (time * 1.1 + k * 0.31) % 1,
          a = k * 2.4 + zn.id,
          r = zn.r * (0.25 + ((k * 7) % 10) / 13);
        dummy.position.set(zn.x + Math.cos(a) * r, y + 0.08 + u * 0.7 - u * u * 0.5, zn.z + Math.sin(a) * r);
        dummy.rotation.set(a, a, 0);
        dummy.scale.setScalar((1 - u) * 1.3);
        dummy.updateMatrix();
        sparks.setMatrixAt(s++, dummy.matrix);
      }
    }
    post.count = wheel.count = n;
    sparks.count = s;
    if (n) post.instanceMatrix.needsUpdate = wheel.instanceMatrix.needsUpdate = true;
    if (s) sparks.instanceMatrix.needsUpdate = true;
  };
}

// The drums: a slow ring at each end of the Diagonal, the far one late, in the order the fire-run will come.
registerFx('stageEventWarn:theFireRun', (fx) => {
  const a = DIAGONAL[0]!,
    b = DIAGONAL[DIAGONAL.length - 1]!;
  fx.ring(a.x, a.y, a.z, 0.2, 1.3, 1.6, SAFFRON, 0.6);
  fx.ring(b.x, b.y, b.z, 0.2, 1.3, 1.6, SAFFRON, 0.6, 1.2);
});
registerFx('stageEvent:theFireRun', (fx) => {
  for (const t of DIAGONAL) fx.burst(t.x, t.y + 0.6, t.z, 4, TINT.ember, 1.6, 0.5, 0.8, K.spark, 1.2);
});
// A yawn goes from where it started to the tower that caught it: a slow drift of pale motes, and they settle on the sleeper.
registerFx('yawn', (fx, ctx, e) => {
  const y0 = ctx.groundY(e.x, e.z) + 1.2,
    y1 = ctx.groundY(e.x2, e.z2) + 0.9;
  for (let i = 1; i <= 5; i++) fx.rise(e.x + ((e.x2 - e.x) * i) / 5, y0 + ((y1 - y0) * i) / 5, e.z + ((e.z2 - e.z) * i) / 5, 2, TINT.paper, 0.12, 0.5, 0.9);
  fx.ring(e.x2, ctx.groundY(e.x2, e.z2), e.z2, 0.7, 0.2, 0.9, TINT.paper, 0.55);
  fx.rise(e.x2, y1, e.z2, 8, TINT.arcanePale, 0.25, 1.4, 1);
});
// The giant comes down in a heap of paste and cloth, and somebody gets out from under it.
registerFx('porter', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.9, e.z, 16, TINT.paper, 2.2, 0.8, 1.1, K.paper, 1.1);
  fx.ring(e.x, y, e.z, 0.3, 1.3, 0.6, TINT.dust, 0.5);
});
// The Drac's breath: a line of sparks from his mouth to the road ahead, and a ring where they take.
registerFx('sparkBreath', (fx, ctx, e, y) => {
  const gy = ctx.groundY(e.x2, e.z2);
  fx.bolt(e.x, y + 1.1, e.z, e.x2, gy + 0.2, e.z2, 0.07, 0.6, TINT.ember);
  fx.ring(e.x2, gy, e.z2, 0.3, 1.7, 0.8, SAFFRON, 0.6);
  fx.burst(e.x2, gy + 0.2, e.z2, 18, TINT.ember, 2.4, 0.7, 0.9, K.spark, 1.3);
});

export const barcelona: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Capgròs: a festival big-head, a small runner under a very large paste face with a painted smile.
    runner: { body: '#B5533C', trim: WHITE, prop: SAFFRON, head: -1, features: ['dish', 'eyes'], pale: '#F3D9B8' },
    // Trabucaire: a festival blunderbuss man, plum jacket, red cap, a sash.
    soldier: { body: def.palette.enemy, trim: TERRACOTTA, prop: INK, head: 2, features: ['scarf', 'eyes'] },
    // Parasol Porter: armoured by the striped beach parasol it will not put down.
    shieldbearer: { body: '#3F6E8C', trim: WHITE, prop: SAFFRON, head: 1, features: ['bands'], pale: WHITE },
    // Green Parakeet: the city is full of them.
    flyer: { body: '#5E9E4E', trim: SAFFRON, prop: INK, head: -1, features: ['beak', 'plumeTail'], pale: '#CFE7A8' },
    // Fire Ox: a fire-run ox on wheels, sparks at its horns.
    brute: { body: '#4A3A44', trim: TERRACOTTA, prop: SAFFRON, head: -1, features: ['bullHorns', 'glow'], pale: '#FFD9A0' },
  },
  eggs: {
    // Her, in sand: four little spires and a twig for a crane.
    'barcelona.sandcastle': (g) => {
      const sand = shiftHex(BEACH, -0.07);
      g.box(0, 0, 0, 0.26, 0.05, 0.16, sand);
      for (const [i, u] of [-0.09, -0.03, 0.03, 0.09].entries()) g.cyl(u, 0.05, 0, 0.026, 0.008, i === 1 || i === 2 ? 0.2 : 0.15, sand, 6);
      g.box(0.14, 0, -0.04, 0.012, 0.22, 0.012, TRUNK).box(0.09, 0.21, -0.04, 0.14, 0.012, 0.012, TRUNK);
      g.box(-0.16, 0, 0.08, 0.05, 0.04, 0.05, SEA).box(-0.16, 0.04, 0.08, 0.008, 0.06, 0.008, WHITE);
    },
    // A living statue: a figure in one colour from hat to shoes on a box, with a coin dish in front of it.
    'barcelona.statue': (g) => {
      const bronze = mixHex(SAFFRON, TRUNK, 0.5);
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.14, 0.08, 0.14, WHITE);
      g.box(0, 0.08, 0, 0.09, 0.14, 0.06, bronze).sphere(0, 0.25, 0, 0.035, bronze, 6);
      g.cyl(0, 0.27, 0, 0.055, 0.055, 0.01, bronze, 8).cyl(0, 0.28, 0, 0.032, 0.032, 0.04, bronze, 8);
      g.box(0.07, 0.15, 0, 0.07, 0.025, 0.025, bronze).box(-0.06, 0.1, 0, 0.025, 0.1, 0.025, bronze);
      g.cyl(0, 0, 0.14, 0.04, 0.05, 0.015, IRON, 8, SAFFRON);
      g.pop();
    },
    // A parakeet at home in a hard hat, the hat upside down, the bird looking out.
    'barcelona.parakeet': (g) => {
      g.push().rotY(Math.PI / 4);
      g.push().at(0, 0.09, 0).rotX(Math.PI).dome(0, 0, 0, 0.1, SAFFRON, 8, 3, 0.9).pop();
      g.box(0, 0.085, 0.07, 0.16, 0.012, 0.08, SAFFRON);
      g.sphere(0, 0.12, 0, 0.055, '#5E9E4E', 6).sphere(0, 0.18, 0.03, 0.036, '#5E9E4E', 6);
      g.pyramid(0, 0.165, 0.07, 0.02, 0.02, 0.035, SAFFRON).box(0, 0.1, -0.08, 0.03, 0.02, 0.08, '#4C8640');
      g.pop();
    },
  },
  skyShapes: [
    // Far: a high white sun, the line of the sea, and behind the city its hills.
    { depth: 0, name: 'sun', css: `left:70%;top:8%;width:18vmin;height:18vmin;border-radius:50%;background:radial-gradient(#FFFBEA 34%,rgba(255,251,234,0) 70%);opacity:.9` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SEA, HAZE, 0.62)},${mixHex(SEA, HAZE, 0.3)} 12vmin,${SEA});opacity:.55`,
    },
    { depth: 0, name: 'ridge', css: `left:-8%;bottom:${HORIZON};width:116%;height:13vmin;background:${RIDGE} 0 100%/78vmin 13vmin repeat-x;opacity:.5` },
    { depth: 0, name: 'sails', css: `left:-8%;bottom:calc(${HORIZON} - 6.4vmin);width:116%;height:7vmin;background:${SAILS} 0 100%/60vmin 7vmin repeat-x;opacity:.6` },
    // Mid: a few small clouds that take all afternoon, and parakeets going over.
    { depth: 1, css: `left:12%;top:14%;width:34vmin;height:6vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 620 } },
    { depth: 1, css: `left:48%;top:26%;width:26vmin;height:5vmin;${CLOUD};opacity:.55`, motion: { kind: 'cross', period: 760 } },
    { depth: 1, css: `left:82%;top:38%;width:30vmin;height:5vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 700 } },
    { depth: 1, name: 'flock', css: `left:30%;top:20%;width:13vmin;height:3vmin;background:${FLOCK} 0 0/100% 100% no-repeat;opacity:.7`, motion: [{ kind: 'cross', period: 210 }, { kind: 'bob', period: 6, y: 0.6 }] },
    // Near: heat haze lying on the water.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 3vmin);width:120%;height:8vmin;background:linear-gradient(rgba(248,233,200,0),rgba(248,233,200,.55),rgba(248,233,200,0))`,
      motion: { kind: 'breathe', period: 13, amount: 0.3 },
    },
    {
      depth: 2,
      css: `left:-34vmin;bottom:-2vmin;width:calc(100% + 68vmin);height:11vmin;background:${swellFill(mixHex(SEA, HAZE, 0.25))} 0 0/34vmin 11vmin repeat-x;opacity:.4`,
      motion: [{ kind: 'slide', period: 64, x: 34 }, { kind: 'bob', period: 8, y: 0.35 }],
    },
    // Front: the near swell.
    {
      depth: 3,
      css: `left:-44vmin;bottom:-2vmin;width:calc(100% + 88vmin);height:7vmin;background:${swellFill(SEA)} 0 0/44vmin 7vmin repeat-x;opacity:.5`,
      motion: [{ kind: 'slide', period: 52, x: -44 }, { kind: 'bob', period: 6.5, y: 0.45 }],
    },
  ],
  /** The Champion as a master builder: hard hat, a sash at the waist, a long mason's level for a staff. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, INK).box(0.1, 0, 0, 0.13, 0.42, 0.15, INK);
    g.box(0, 0.42, 0, 0.46, 0.52, 0.28, WHITE);
    g.box(0, 0.42, 0, 0.48, 0.1, 0.3, TERRACOTTA).box(0.16, 0.26, 0.15, 0.08, 0.2, 0.02, TERRACOTTA);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, WHITE).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, WHITE);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    g.dome(0, 1.12, 0, 0.18, SAFFRON, 8, 3, 0.85).box(0, 1.12, 0.12, 0.3, 0.025, 0.14, SAFFRON);
    g.box(0.36, 0.05, 0.12, 0.06, 1.46, 0.035, mixHex(SAFFRON, TRUNK, 0.3)).box(0.36, 0.8, 0.14, 0.04, 0.12, 0.01, SEA);
  },
  animate,
};
