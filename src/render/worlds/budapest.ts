import * as THREE from 'three';
import { STEAM, budapest as def } from '../../data/worlds/budapest';
import type { Palette } from '../../data/types';
import { steamLevel } from '../../sim/events/budapest';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { bridgeLion, stoneLion } from '../bosses/bridgeLion';
import { paprikaCart } from '../bosses/paprikaCart';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('paprikaCart', paprikaCart);
registerBoss('bridgeLion', bridgeLion);

/**
 * Budapest: pale limestone on both banks, red-brown tile and dome over it, yellow plaster on anything that is for
 * pleasure (the baths, the tram, the funicular), dark iron for the bridge, and the grey-green river between. Buda
 * is the back of the picture and may stand up; Pest is in front of everything and is kept to a storey, so that
 * only Her rises there. Everything here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const LIME = C.limestone!,
  GARNET = C.garnet!,
  OCHRE = C.ochre!,
  DANUBE = C.danube!,
  IRON = C.iron!,
  LINDEN = C.linden!;
const WHITE = shiftHex(LIME, 0.05, 0.5);
const STONE = shiftHex(LIME, -0.06);
const STONE_DARK = shiftHex(LIME, -0.14);
const ROOF = mixHex(GARNET, IRON, 0.3);
const ROOF_DARK = mixHex(GARNET, IRON, 0.5);
const TILE = shiftHex(GARNET, 0.06);
const DOME = shiftHex(GARNET, 0.02, 1.1);
const DOME_PALE = mixHex(GARNET, LIME, 0.3);
const YELLOW = shiftHex(OCHRE, 0.02);
const YELLOW_PALE = mixHex(OCHRE, WHITE, 0.45);
const COPPER = mixHex(DANUBE, LINDEN, 0.45);
const COPPER_PALE = mixHex(COPPER, WHITE, 0.3);
const LEAF = shiftHex(LINDEN, 0.0);
const LEAF_DARK = shiftHex(LINDEN, -0.07);
const LEAF_PALE = shiftHex(LINDEN, 0.06);
const BARK = mixHex(IRON, GARNET, 0.35);
const BARK_PALE = mixHex(BARK, LIME, 0.5);
const PANE = mixHex(IRON, DANUBE, 0.3);
const GLASS = mixHex(DANUBE, WHITE, 0.6);
const POOL = mixHex(DANUBE, '#8FE0DA', 0.55);
const GILT = shiftHex(OCHRE, 0.06);
const STEAM_WHITE = '#F7F4EC';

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

/** A pointed opening painted on a wall: the windows of Her and of the Bastion's arcade. `point` 0 makes it round-headed. */
function lancet(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, point = 1): void {
  const head = (w / 2) * (1 + point * 0.7),
    body = h - head;
  pane(g, px, at, u, y, w, body, hex);
  const e = at + 0.006,
    top = y + body;
  const pts: [number, number][] = [[-w / 2, 0], [-w * 0.3, head * 0.62], [0, head], [w * 0.3, head * 0.62], [w / 2, 0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a0, b0] = pts[i]!,
      [a1, b1] = pts[i + 1]!;
    if (px) g.tri(e, top, u, e, top + b1, u + a1, e, top + b0, u + a0, hex, true);
    else g.tri(u, top, e, u + a0, top + b0, e, u + a1, top + b1, e, hex, true);
  }
}

/** A slender stone pinnacle: a square shaft and a long point. Her roof is a forest of them. */
function pinnacle(g: Geo, x: number, y: number, z: number, w: number, shaft: number, point: number, hex = WHITE, cap = hex): void {
  g.box(x, y, z, w, shaft, w, hex);
  g.pyramid(x, y + shaft, z, w * 1.25, point, w * 1.25, cap);
}

/** A plane tree as the boulevards keep them: a pale mottled trunk and a broad loose crown. */
function plane(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.cyl(x, y, z, 0.05 * k, 0.035 * k, 0.42 * k, BARK_PALE, 6);
  g.sphere(x, y + 0.66 * k, z, 0.3 * k, seed % 2 ? LEAF : LEAF_DARK, 7);
  g.sphere(x + 0.17 * k, y + 0.58 * k, z + 0.1 * k, 0.21 * k, LEAF_PALE, 6);
  g.sphere(x - 0.15 * k, y + 0.6 * k, z - 0.07 * k, 0.2 * k, LEAF_DARK, 6);
  g.sphere(x + 0.02 * k, y + 0.82 * k, z - 0.04 * k, 0.17 * k, seed % 3 ? LEAF_PALE : LEAF, 6);
}

/** A street lamp: an iron post with two globes on a crossbar. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.05, 0.035, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.018, 0.016, 0.46, IRON, 5);
  g.box(x, y + 0.5, z, 0.2, 0.016, 0.016, IRON);
  for (const s of [-0.09, 0.09]) g.sphere(x + s, y + 0.55, z, 0.04, '#FFF1C4', 6);
}

/** Somebody at the baths, in the water to the chest or sitting out of it: a pale body and a bathing cap. */
function bather(g: Geo, x: number, y: number, z: number, cap: string): void {
  g.box(x, y, z, 0.09, 0.09, 0.07, mixHex(LIME, GARNET, 0.14));
  g.sphere(x, y + 0.13, z, 0.04, mixHex(LIME, GARNET, 0.14), 6);
  g.box(x, y + 0.145, z, 0.07, 0.03, 0.07, cap);
}

/** A chessboard in local space, lying flat with its middle at the origin: eight by eight is too fine to see, four by four reads. */
function chessboard(g: Geo, size: number): void {
  g.box(0, 0, 0, size + 0.03, 0.02, size + 0.03, BARK, true);
  const s = size / 4;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x0 = -size / 2 + i * s,
        z0 = -size / 2 + j * s;
      g.quad([x0, 0.022, z0 + s], [x0 + s, 0.022, z0 + s], [x0 + s, 0.022, z0], [x0, 0.022, z0], (i + j) % 2 ? IRON : WHITE, true);
    }
}

/** A gull on its feet: a white body, grey wings folded, a yellow bill. */
function gull(g: Geo, x: number, y: number, z: number, turn: number): void {
  g.push().at(x, y, z).rotY(turn);
  g.box(0, 0.03, 0, 0.11, 0.05, 0.06, WHITE).box(-0.01, 0.05, 0, 0.1, 0.03, 0.065, mixHex(IRON, WHITE, 0.6));
  g.sphere(0.06, 0.1, 0, 0.028, WHITE, 5).box(0.1, 0.09, 0, 0.03, 0.012, 0.014, OCHRE);
  g.pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** The pool in the park: the water tiles east of the river that are not the river. */
const POOL_TILES = MAP.tiles.filter((t) => t.type === 'WATER' && t.x > 15);
/** The column the tram's rails run down, and the rows they run through. */
const RAILS = { x: 14, from: 3.5, to: 14.5 };
/** The funicular's slope: from the lower station on the bank to the upper one on the hilltop, along one row. */
const SLOPE = { z: 12, x0: 8.5, y0: 1.85, x1: 3.5, y1: 2.85 };
const slopeY = (x: number): number => SLOPE.y0 + ((SLOPE.x0 - x) / (SLOPE.x0 - SLOPE.x1)) * (SLOPE.y1 - SLOPE.y0);
const SLOPE_ANGLE = Math.atan2(SLOPE.y1 - SLOPE.y0, SLOPE.x0 - SLOPE.x1);

/** The fronts of the boulevard: [plaster, height, what stands on the roof]. */
const FRONTS: [string, number, number][] = [
  [YELLOW_PALE, 1.16, 0],
  [WHITE, 1.3, 1],
  [mixHex(GARNET, WHITE, 0.72), 1.1, 0],
  [mixHex(OCHRE, LIME, 0.75), 1.34, 2],
  [mixHex(COPPER, WHITE, 0.7), 1.2, 0],
];

const scenery: WorldArt['scenery'] = {
  /**
   * The river's walls. Buda's bank is a storey and a half of stone with a kerb along the top and a dark line at
   * the water; the island and the south bank have low green edges; the pool has a pale tiled rim.
   */
  embankments(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        if (n!.x > 15) {
          // The pool's rim: pale tile, and a blue line at the water.
          pane(g, px, at, u, water, 1, t.y - water, WHITE, 0.004);
          pane(g, px, at, u, water, 1, 0.035, POOL, 0.006);
          continue;
        }
        if (t.y - water < 0.3) {
          pane(g, px, at, u, water, 1, t.y - water, STONE, 0.004);
          pane(g, px, at, u, water, 1, 0.04, shiftHex(def.palette.waterDeep, -0.08), 0.006);
          continue;
        }
        // The high bank: coursed stone, a white kerb, a mooring ring now and then.
        pane(g, px, at, u, t.y - 0.08, 1, 0.08, WHITE, 0.004);
        for (const cy of [0.35, 0.7, 1.05]) pane(g, px, at, u, water + cy, 1, 0.012, STONE_DARK, 0.004);
        pane(g, px, at, u, water, 1, 0.07, shiftHex(def.palette.waterDeep, -0.1), 0.004);
        if ((t.x + t.z) % 3 === 0) pane(g, px, at, u, water + 0.16, 0.07, 0.07, IRON, 0.008);
      }
    }
    // Her stair is hers: its walls are her own stone, with a blind arcade where they are tall enough for one.
    const stair = MAP.groundRoutes[0]!.points.slice(-5, -1);
    for (const p of stair) {
      for (const px of [true, false]) {
        const n = MAP.tile(p.x + (px ? 1 : 0), p.z + (px ? 0 : 1));
        if (!n || n.y >= p.y) continue;
        const at = (px ? p.x : p.z) + 0.5,
          u = px ? p.z : p.x,
          h = p.y - n.y;
        pane(g, px, at, u, n.y, 1, h, LIME, 0.006);
        pane(g, px, at, u, n.y, 1, Math.min(0.14, h * 0.3), STONE, 0.008);
        pane(g, px, at, u, p.y - 0.05, 1, 0.05, WHITE, 0.008);
        if (h >= 0.9) for (const o of [-0.3, 0, 0.3]) lancet(g, px, at + 0.004, u + o, n.y + 0.22, 0.14, Math.min(0.62, h - 0.42), STONE_DARK, 0.6);
      }
      // A lamp on a stone post at each landing's outer corner.
      g.box(p.x + 0.44, p.y, p.z + 0.44, 0.1, 0.16, 0.1, WHITE).sphere(p.x + 0.44, p.y + 0.21, p.z + 0.44, 0.05, '#FFF1C4', 6);
    }
    // The two Pest bridgeheads and the steps down from them: dressed stone, a shade darker than Her, with a pale coping.
    for (const t of MAP.tiles) {
      if (!isLand(t) || t.x < 13 || t.y <= 0 || t.x === MAP.monument.x || stair.some((p) => p.x === t.x && p.z === t.z)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!n || n.y >= t.y) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          h = t.y - n.y;
        pane(g, px, at, u, n.y, 1, h, STONE, 0.006);
        pane(g, px, at, u, t.y - 0.05, 1, 0.05, WHITE, 0.008);
        for (let cy = 0.3; cy < h - 0.1; cy += 0.3) pane(g, px, at, u, n.y + cy, 1, 0.012, STONE_DARK, 0.008);
      }
    }
    // The Pest quay has its wall on the far side from the camera: a kerb along its edge says where the land stops.
    for (const t of MAP.tiles) {
      if (!isLand(t) || t.x > 15 || !isWater(MAP.tile(t.x - 1, t.z))) continue;
      const x = t.x - 0.5,
        y = t.y + 0.006;
      laid(g, y, WHITE, [x, t.z - 0.5], [x + 0.07, t.z - 0.5], [x + 0.07, t.z + 0.5], [x, t.z + 0.5]);
      if (t.z % 2 === 0) g.cyl(x + 0.1, t.y, t.z, 0.035, 0.03, 0.1, IRON, 6);
    }
  },

  /** The tram's rails: two lines of iron down the quay, set flush where the road crosses them, on sleepers elsewhere. */
  rails(g) {
    for (let z = Math.ceil(RAILS.from); z <= Math.floor(RAILS.to); z++) {
      const t = MAP.tile(RAILS.x, z);
      if (!t || !isLand(t)) continue;
      const y = groundAt(RAILS.x, z) + 0.006,
        road = t.type === 'PATH';
      // The head of the Chain Bridge stands on one of these tiles only as a deck overhead; the rails go under it.
      if (!road) {
        laid(g, y - 0.002, mixHex(def.palette.ground, IRON, 0.16), [RAILS.x - 0.24, z - 0.5], [RAILS.x + 0.24, z - 0.5], [RAILS.x + 0.24, z + 0.5], [RAILS.x - 0.24, z + 0.5]);
        for (const dz of [-0.33, 0, 0.33]) laid(g, y, BARK_PALE, [RAILS.x - 0.2, z + dz - 0.04], [RAILS.x + 0.2, z + dz - 0.04], [RAILS.x + 0.2, z + dz + 0.04], [RAILS.x - 0.2, z + dz + 0.04]);
      }
      for (const s of [-0.12, 0.12]) laid(g, y + 0.003, IRON, [RAILS.x + s - 0.018, z - 0.5], [RAILS.x + s + 0.018, z - 0.5], [RAILS.x + s + 0.018, z + 0.5], [RAILS.x + s - 0.018, z + 0.5]);
      // The wire's posts, on the river side, every other tile.
      if (!road && z % 2 === 0 && z !== 11) {
        g.cyl(RAILS.x - 0.36, y, z, 0.022, 0.018, 0.72, IRON, 5);
        g.box(RAILS.x - 0.18, y + 0.7, z, 0.38, 0.014, 0.014, IRON);
      }
    }
  },

  /**
   * Round the pool: a pale apron of tiles, a ladder at each end, a few bathers who are in no hurry, and the iron
   * grates beside the road where the steam comes up.
   */
  poolside(g, _it, _y, pal) {
    const xs = POOL_TILES.map((t) => t.x),
      zs = POOL_TILES.map((t) => t.z);
    const x0 = Math.min(...xs) - 0.5,
      x1 = Math.max(...xs) + 0.5,
      z0 = Math.min(...zs) - 0.5,
      z1 = Math.max(...zs) + 0.5,
      y = groundAt(x0 - 0.5, z0) + 0.006;
    const rim = 0.16;
    laid(g, y, WHITE, [x0 - rim, z0 - rim], [x1 + rim, z0 - rim], [x1 + rim, z0], [x0 - rim, z0]);
    laid(g, y, WHITE, [x0 - rim, z1], [x1 + rim, z1], [x1 + rim, z1 + rim], [x0 - rim, z1 + rim]);
    laid(g, y, WHITE, [x0 - rim, z0], [x0, z0], [x0, z1], [x0 - rim, z1]);
    laid(g, y, WHITE, [x1, z0], [x1 + rim, z0], [x1 + rim, z1], [x1, z1]);
    // The water is warmer and bluer than the river: a tint laid on it, and lane lines.
    const wy = WATER_Y + 0.012;
    laid(g, wy, POOL, [x0, z0], [x1, z0], [x1, z1], [x0, z1]);
    for (const lx of [x0 + 1, x0 + 2]) laid(g, wy + 0.003, mixHex(POOL, WHITE, 0.5), [lx - 0.015, z0 + 0.12], [lx + 0.015, z0 + 0.12], [lx + 0.015, z1 - 0.12], [lx - 0.015, z1 - 0.12]);
    // Ladders.
    for (const lx of [x0 + 0.3, x1 - 0.3]) for (const s of [-0.07, 0.07]) g.box(lx + s, wy - 0.05, z0 + 0.03, 0.016, 0.3, 0.016, IRON);
    // Bathers along the far wall, where they are out of every boat's way.
    const caps = [GARNET, YELLOW, DANUBE, WHITE];
    for (let i = 0; i < 4; i++) bather(g, x0 + 0.4 + i * 0.72 + rnd(i) * 0.1, wy - 0.02, z0 + 0.09, caps[i]!);
    // The vents: iron grates in the pavement beside the stretch the steam lies on.
    const road = MAP.groundRoutes[0]!.points;
    for (let i = STEAM.from; i <= STEAM.to; i += 2) {
      const p = road[i]!,
        q = road[Math.min(road.length - 1, i + 1)]!,
        along = Math.abs(q.x - p.x) > 0.5;
      const gx = p.x + (along ? 0 : -0.43),
        gz = p.z + (along ? -0.43 : 0);
      g.box(gx, p.y + 0.004, gz, along ? 0.34 : 0.1, 0.008, along ? 0.1 : 0.34, IRON, false, mixHex(IRON, pal.path, 0.25));
      for (let k = -1; k <= 1; k++) g.box(gx + (along ? k * 0.1 : 0), p.y + 0.013, gz + (along ? 0 : k * 0.1), along ? 0.03 : 0.08, 0.002, along ? 0.08 : 0.03, mixHex(IRON, '#000000', 0.3), false);
    }
  },

  /** Three piles lashed together in midstream, and the gulls that own them. */
  gulls(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      if (def.map.scenery.some((s) => Math.round(s.x) === x && Math.round(s.z) === z && s.type !== 'gulls')) continue;
      const y = WATER_Y;
      for (const [dx, dz, h] of [[-0.09, -0.04, 0.42], [0.09, -0.06, 0.36], [0, 0.1, 0.48]] as const) g.cyl(x + dx, y - 0.1, z + dz, 0.06, 0.05, h + 0.1, BARK, 6, BARK_PALE);
      g.cyl(x, y + 0.2, z, 0.17, 0.17, 0.05, IRON, 8);
      gull(g, x - 0.09, y + 0.42, z - 0.04, 0.6);
      gull(g, x, y + 0.48, z + 0.1, -2.2);
      g.disc(x, y + 0.012, z, 0.4, mixHex(def.palette.water, WHITE, 0.45), 12, 0.34);
    }
  },

  /**
   * The Bastion: a white terrace along the edge of the hilltop, an arcade of round arches facing the river, and
   * seven turrets with pointed caps, one for each of the tribes; the middle one is the tallest.
   */
  bastion(g, it, y) {
    const { x, z } = it,
      fx = x + 0.56;
    // The terrace wall and its walk.
    g.box(x + 0.34, y, z, 0.5, 0.42, 2.9, WHITE, false, STONE);
    g.box(x + 0.34, y + 0.42, z, 0.58, 0.04, 2.96, STONE);
    for (let i = 0; i < 9; i++) {
      const u = z - 1.28 + i * 0.32;
      lancet(g, true, fx + 0.03, u, y + 0.06, 0.17, 0.28, PANE, 0);
      g.box(fx + 0.02, y + 0.46, u + 0.16, 0.05, 0.07, 0.1, WHITE);
    }
    // A double stair down the front, as the road passes below it.
    g.push().at(fx + 0.04, y - 0.5, z + 1.1).rotY(Math.PI / 2).stairs(0, 0, 0, 0.5, 0.5, 0.3, 4, STONE).pop();
    // The seven turrets: [along the terrace, set back, radius, height].
    const towers: [number, number, number, number][] = [
      [-1.36, 0.36, 0.15, 0.62], [-0.92, 0.1, 0.13, 0.5], [-0.46, 0.36, 0.15, 0.7], [0, 0.04, 0.21, 0.98],
      [0.46, 0.36, 0.15, 0.7], [0.92, 0.1, 0.13, 0.5], [1.36, 0.36, 0.15, 0.62],
    ];
    for (const [u, back, r, h] of towers) {
      const tx = x + 0.34 - back + 0.1,
        tz = z + u;
      g.cyl(tx, y, tz, r, r, h, WHITE, 10);
      g.cyl(tx, y + h, tz, r + 0.035, r + 0.035, 0.05, STONE, 10);
      g.cone(tx, y + h + 0.05, tz, r + 0.02, r * 2.6, LIME, 10);
      g.sphere(tx, y + h + 0.05 + r * 2.6, tz, 0.018, GILT, 5);
      // Narrow openings round the top of the drum.
      for (let k = 0; k < 4; k++) {
        const a = k * 0.62 - 0.1;
        g.push().at(tx, y + h - 0.2, tz).rotY(a).box(0, 0, r + 0.002, 0.04, 0.13, 0.008, PANE).pop();
      }
    }
    // The church behind it is only a roof over the wall: a steep one of patterned tile. A building, and drawn as one.
    g.box(x - 0.42, y, z - 0.3, 0.62, 0.7, 1.5, WHITE);
    g.push().at(x - 0.42, y + 0.7, z - 0.3).rotY(Math.PI / 2).roof(0, 0, 0, 1.5, 0.5, 0.66, mixHex(OCHRE, GARNET, 0.45)).pop();
    for (let i = 0; i < 5; i++) {
      const u = z - 0.9 + i * 0.3;
      g.quad([x - 0.1, y + 0.72, u + 0.1], [x - 0.1, y + 0.72, u - 0.1], [x - 0.26, y + 0.96, u - 0.1], [x - 0.26, y + 0.96, u + 0.1], i % 2 ? YELLOW_PALE : COPPER, true);
    }
    for (let i = 0; i < 4; i++) lancet(g, true, x - 0.11, z - 0.84 + i * 0.36, y + 0.16, 0.1, 0.36, PANE);
    pinnacle(g, x - 0.42, y + 0.7, z + 0.62, 0.2, 0.46, 0.7, WHITE, ROOF);
  },

  /**
   * The castle: a long palace on the southern end of the hill, pale stone under a low roof, with a columned
   * front in the middle of it and a green copper dome above that. It is the back of the picture.
   */
  castle(g, it, y) {
    const { x, z } = it,
      len = 3.3,
      w = 1.0,
      h = 0.62,
      cz = z - 0.1,
      fx = x + w / 2;
    g.box(x, y, cz, w, h, len, LIME);
    g.box(x, y, cz, w + 0.02, 0.14, len + 0.02, STONE_DARK).box(x, y + h, cz, w + 0.06, 0.04, len + 0.06, WHITE);
    g.push().at(x, y + h + 0.04, cz).rotY(Math.PI / 2).roof(0, 0, 0, len, 0.16, w, ROOF_DARK).pop();
    for (let i = 0; i < 11; i++) {
      const u = cz - len / 2 + 0.2 + i * 0.29;
      if (Math.abs(u - cz) < 0.5) continue;
      pane(g, true, fx, u, y + 0.19, 0.11, 0.14, PANE);
      pane(g, true, fx, u, y + 0.39, 0.11, 0.17, PANE);
    }
    for (const u of [-0.3, 0, 0.3]) pane(g, false, cz + len / 2, x + u, y + 0.39, 0.11, 0.17, PANE);
    // The middle pavilion: six columns, an attic with a row of urns, and the dome.
    g.box(x + 0.1, y, cz, w, h + 0.16, 1.0, LIME).box(x + 0.1, y + h + 0.16, cz, w + 0.06, 0.04, 1.06, WHITE);
    for (let i = 0; i < 6; i++) g.cyl(fx + 0.13, y + 0.14, cz - 0.4 + i * 0.16, 0.03, 0.026, h - 0.02, WHITE, 6);
    g.box(fx + 0.13, y, cz, 0.12, 0.14, 0.96, STONE_DARK);
    for (let i = 0; i < 5; i++) g.sphere(fx + 0.1, y + h + 0.23, cz - 0.4 + i * 0.2, 0.03, WHITE, 5);
    g.cyl(x + 0.1, y + h + 0.2, cz, 0.3, 0.3, 0.2, LIME, 12, WHITE);
    for (let k = 0; k < 6; k++) g.push().at(x + 0.1, y + h + 0.23, cz).rotY(k * 0.5 - 0.2).box(0, 0, 0.3, 0.06, 0.13, 0.01, PANE).pop();
    g.dome(x + 0.1, y + h + 0.4, cz, 0.3, COPPER, 12, 4, 1.05);
    g.cyl(x + 0.1, y + h + 0.69, cz, 0.06, 0.05, 0.1, COPPER_PALE, 6).cone(x + 0.1, y + h + 0.79, cz, 0.06, 0.16, COPPER, 6);
    // A terrace in front of it, with a rail of stone balusters along the edge of the hill.
    for (let i = 0; i < 9; i++) g.box(x + 1.42, y, cz - 1.4 + i * 0.35, 0.05, 0.11, 0.05, WHITE);
    g.box(x + 1.42, y + 0.11, cz, 0.06, 0.025, 2.9, WHITE);
  },

  /**
   * The funicular: a track straight up the hillside on a stone ramp, with an arched footbridge over the middle of
   * it. The two cars are the animator's.
   */
  funicular(g) {
    const { z, x0, x1 } = SLOPE,
      n = 20;
    for (let i = 0; i < n; i++) {
      const a = x0 - (i / n) * (x0 - x1),
        b = x0 - ((i + 1) / n) * (x0 - x1);
      const ya = slopeY(a),
        yb = slopeY(b),
        low = Math.min(groundAt(a - 0.001, z), groundAt(b + 0.001, z));
      // The bed, and the wall under it on the camera's side.
      g.quad([a, ya, z + 0.3], [a, ya, z - 0.3], [b, yb, z - 0.3], [b, yb, z + 0.3], STONE, true);
      g.quad([b, low, z + 0.3], [a, low, z + 0.3], [a, ya, z + 0.3], [b, yb, z + 0.3], shiftHex(STONE_DARK, -0.02), true);
      for (const s of [-0.2, -0.07, 0.07, 0.2]) g.quad([a, ya + 0.008, z + s + 0.012], [a, ya + 0.008, z + s - 0.012], [b, yb + 0.008, z + s - 0.012], [b, yb + 0.008, z + s + 0.012], IRON, true);
    }
    g.quad([x0, groundAt(x0 - 0.01, z), z - 0.3], [x0, groundAt(x0 - 0.01, z), z + 0.3], [x0, slopeY(x0), z + 0.3], [x0, slopeY(x0), z - 0.3], STONE_DARK, true);
    // The footbridge: two posts and a flat arch, well above the cars.
    const bx = 6,
      by = slopeY(bx);
    for (const s of [-0.36, 0.36]) g.box(bx, groundAt(bx, z), z + s, 0.09, by - groundAt(bx, z) + 0.5, 0.07, WHITE);
    g.box(bx, by + 0.44, z, 0.11, 0.07, 0.8, WHITE, true);
    // The upper station: a small iron-and-glass shed on the hilltop.
    const uy = groundAt(x1 - 0.2, z);
    g.box(x1 - 0.12, uy, z, 0.5, 0.3, 0.66, GLASS).box(x1 - 0.12, uy + 0.3, z, 0.58, 0.035, 0.74, IRON);
    g.push().at(x1 - 0.12, uy + 0.335, z).rotY(Math.PI / 2).roof(0, 0, 0, 0.74, 0.12, 0.58, COPPER).pop();
    for (const s of [-0.22, 0, 0.22]) pane(g, false, z + 0.33, x1 - 0.12 + s, uy, 0.014, 0.3, IRON);
  },

  /** The lower station on the bank: an open iron canopy, kept low because the road is behind it. */
  lowerStation(g, it, y) {
    const { x, z } = it;
    for (const [dx, dz] of [[-0.3, -0.26], [0.3, -0.26], [-0.3, 0.26], [0.3, 0.26]] as const) g.cyl(x + dx, y, z + dz, 0.02, 0.02, 0.36, IRON, 5);
    g.box(x, y + 0.36, z, 0.76, 0.025, 0.66, IRON);
    g.roof(x, y + 0.385, z, 0.76, 0.09, 0.66, COPPER);
    g.box(x + 0.2, y, z + 0.34, 0.3, 0.1, 0.08, BARK_PALE);
  },

  /** A villa on the hillside: pale plaster, a red tile roof with broad eaves, a loggia facing the river. */
  villa(g, it, y) {
    const v = it.n ?? 0,
      { x, z } = it,
      wall = [YELLOW_PALE, WHITE, mixHex(GARNET, WHITE, 0.75)][v % 3]!,
      h = 0.44 + (v % 2) * 0.08;
    g.box(x - 0.04, y, z - 0.04, 0.66, h, 0.6, wall);
    g.box(x - 0.04, y, z - 0.04, 0.68, 0.07, 0.62, STONE_DARK);
    g.pyramid(x - 0.04, y + h, z - 0.04, 0.8, 0.26, 0.74, v % 2 ? TILE : ROOF);
    for (const u of [-0.18, 0.1]) pane(g, true, x + 0.29, z - 0.04 + u, y + 0.16, 0.12, 0.17, PANE);
    lancet(g, false, z + 0.26, x - 0.2, y + 0.07, 0.1, 0.24, PANE, 0);
    pane(g, false, z + 0.26, x + 0.1, y + 0.16, 0.12, 0.17, PANE);
    g.box(x + 0.16, y + h + 0.1, z - 0.2, 0.08, 0.2, 0.08, STONE);
    // A cypress at the garden's corner.
    g.cone(x - 0.4, y, z + 0.36, 0.09, 0.5, LEAF_DARK, 6);
  },

  /** Vines on the south-facing slope: short rows on stakes. */
  vines(g, it, y) {
    const { x, z } = it;
    for (let r = 0; r < 4; r++) {
      const rz = z - 0.33 + r * 0.22;
      g.box(x, y + 0.07, rz, 0.8, 0.12, 0.09, r % 2 ? LEAF : LEAF_DARK, false, LEAF_PALE);
      for (const s of [-0.38, 0, 0.38]) g.box(x + s, y, rz, 0.02, 0.24, 0.02, BARK_PALE);
    }
  },

  /** The old well on the Bastion's terrace: a stone ring under an iron hoop. */
  well(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.2, 0.2, 0.16, STONE, 10, shiftHex(def.palette.waterDeep, -0.1));
    for (const s of [-0.19, 0.19]) g.box(x + s, y + 0.16, z, 0.022, 0.3, 0.022, IRON);
    g.box(x, y + 0.45, z, 0.42, 0.022, 0.022, IRON);
    g.box(x + 0.34, y, z + 0.32, 0.3, 0.1, 0.1, BARK_PALE).box(x + 0.34, y + 0.1, z + 0.36, 0.3, 0.1, 0.022, BARK_PALE);
  },

  /** The castle's gate: two stone posts, an iron arch between them, and on top of it a raven with a ring in its beak. */
  gate(g, it, y) {
    const { x, z } = it;
    for (const s of [-0.32, 0.32]) g.box(x + s, y, z, 0.12, 0.4, 0.12, STONE).pyramid(x + s, y + 0.4, z, 0.16, 0.07, 0.16, WHITE);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI,
        a1 = ((i + 1) / 6) * Math.PI;
      g.box(x + (Math.cos(a0) + Math.cos(a1)) * 0.16, y + 0.38 + Math.min(Math.sin(a0), Math.sin(a1)) * 0.16, z, Math.abs(Math.cos(a0) - Math.cos(a1)) * 0.32 + 0.01, 0.022, 0.022, IRON);
    }
    for (const s of [-0.2, -0.07, 0.07, 0.2]) g.box(x + s, y, z, 0.014, 0.36, 0.014, IRON);
    g.box(x, y + 0.56, z, 0.09, 0.06, 0.05, IRON).box(x + 0.05, y + 0.6, z, 0.05, 0.04, 0.04, IRON).box(x + 0.09, y + 0.6, z, 0.035, 0.014, 0.014, GILT);
  },

  /** A thermal spring let out of the hillside: a stone trough, a spout, and water too warm to drink. */
  spring(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z - 0.22, 0.5, 0.36, 0.12, STONE).box(x, y + 0.36, z - 0.22, 0.56, 0.04, 0.16, WHITE);
    g.box(x, y, z + 0.02, 0.44, 0.14, 0.34, STONE, false, POOL);
    g.box(x, y + 0.24, z - 0.13, 0.04, 0.03, 0.08, IRON);
    g.sphere(x - 0.06, y + 0.24, z + 0.04, 0.06, STEAM_WHITE, 5).sphere(x + 0.07, y + 0.34, z, 0.045, STEAM_WHITE, 5);
  },

  /** The tip of the island: a round clump of old trees, a pale pavilion among them, and a strand of gravel. */
  island(g, it, y) {
    const { x, z } = it;
    plane(g, x - 0.22, y, z - 0.2, 0.74, 1);
    plane(g, x + 0.24, y, z - 0.12, 0.62, 2);
    plane(g, x - 0.04, y, z + 0.16, 0.5, 3);
    g.cyl(x + 0.24, y, z + 0.28, 0.1, 0.1, 0.2, WHITE, 8).cone(x + 0.24, y + 0.2, z + 0.28, 0.14, 0.12, COPPER, 8);
  },

  /** A landing stage: a pontoon on the water with a gangway ashore, and a small waiting room on it. */
  landing(g, it) {
    const { x, z } = it,
      y = WATER_Y;
    g.box(x, y - 0.04, z, 0.74, 0.1, 0.5, IRON, true, BARK_PALE);
    g.box(x - 0.12, y + 0.06, z - 0.06, 0.34, 0.2, 0.26, WHITE).roof(x - 0.12, y + 0.26, z - 0.06, 0.4, 0.08, 0.3, COPPER);
    pane(g, false, z + 0.07, x - 0.12, y + 0.1, 0.2, 0.1, PANE);
    for (const s of [-0.3, 0.3]) g.cyl(x + s, y - 0.1, z + 0.3, 0.03, 0.03, 0.34, BARK, 5, WHITE);
  },

  /** A white river boat at the quay: a long low hull, a saloon with a row of windows, an awning on the top deck. */
  riverboat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(Math.PI / 2);
    g.box(0, -0.06, 0, 0.74, 0.16, 0.34, WHITE, true, BARK_PALE);
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) g.box(s * (0.37 + 0.04 + i * 0.08), -0.06 + i * 0.02, 0, 0.08, 0.16 - i * 0.02, 0.34 - (i + 1) * 0.11, WHITE, true, BARK_PALE);
    g.box(0, -0.06, 0, 0.76, 0.045, 0.35, GARNET);
    g.box(-0.04, 0.1, 0, 0.5, 0.13, 0.26, WHITE);
    for (const sd of [-0.131, 0.131]) g.box(-0.04, 0.14, sd, 0.44, 0.05, 0.004, PANE);
    for (const [dx, dz] of [[-0.26, -0.11], [0.18, -0.11], [-0.26, 0.11], [0.18, 0.11]] as const) g.box(dx, 0.23, dz, 0.014, 0.12, 0.014, IRON);
    g.box(-0.04, 0.35, 0, 0.5, 0.018, 0.28, YELLOW);
    g.cyl(-0.2, 0.23, 0, 0.035, 0.03, 0.2, IRON, 6, GARNET);
    g.pop();
  },

  quayTree(g, it, y) {
    plane(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z));
  },
  tree(g, it, y) {
    plane(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z));
  },

  /**
   * A house of the boulevard: four storeys of plaster with stone bands, a mansard of dark tile, and on some a
   * corner turret or a small dome. They stand along the north edge, behind everything.
   */
  house(g, it, y) {
    const v = it.n ?? 0,
      { x, z } = it,
      [wall, h, top] = FRONTS[v % FRONTS.length]!,
      w = 0.96,
      d = 0.7,
      fz = z + d / 2;
    g.box(x, y, z, w, h, d, wall);
    g.box(x, y, z, w + 0.012, 0.2, d + 0.012, shiftHex(wall, -0.08));
    for (const by of [0.2, h - 0.2]) g.box(x, y + by, z, w + 0.02, 0.025, d + 0.02, WHITE);
    g.box(x, y + h, z, w + 0.05, 0.035, d + 0.05, WHITE);
    g.box(x, y + h + 0.035, z, w - 0.08, 0.17, d - 0.06, ROOF_DARK, false, ROOF);
    const floors = Math.round((h - 0.3) / 0.25);
    for (let f = 0; f < floors; f++) for (const u of [-0.32, -0.11, 0.11, 0.32]) pane(g, false, fz, x + u, y + 0.27 + f * 0.25, 0.1, 0.15, PANE);
    lancet(g, false, fz, x, y, 0.16, 0.2, IRON, 0);
    for (const u of [-0.3, 0.3]) pane(g, false, fz, x + u, y + 0.04, 0.2, 0.13, GLASS);
    for (const u of [-0.22, 0.22]) pane(g, false, fz - 0.03, x + u, y + h + 0.07, 0.09, 0.09, WHITE, 0.012);
    for (let f = 0; f < floors; f++) pane(g, true, x + w / 2, z, y + 0.27 + f * 0.25, 0.1, 0.15, PANE);
    if (top === 1) {
      g.cyl(x + 0.34, y + h * 0.4, z + 0.26, 0.13, 0.13, h * 0.6 + 0.12, wall, 8);
      g.dome(x + 0.34, y + h + 0.12, z + 0.26, 0.15, COPPER, 8, 3, 1.3).sphere(x + 0.34, y + h + 0.34, z + 0.26, 0.02, GILT, 5);
    } else if (top === 2) {
      g.box(x, y + h + 0.03, z + 0.2, 0.34, 0.24, 0.2, wall).pyramid(x, y + h + 0.27, z + 0.2, 0.4, 0.28, 0.26, ROOF);
    } else g.box(x - 0.26, y + h + 0.2, z - 0.1, 0.1, 0.16, 0.1, STONE);
  },

  /**
   * The bath-house: yellow, long and pleased with itself. Two wings of tall round-headed windows between white
   * pilasters, a domed pavilion at each end and a larger one in the middle with a columned porch, facing its pool.
   */
  baths(g, it, y) {
    const { x, z } = it,
      w = 2.8,
      d = 0.9,
      h = 0.56,
      fz = z + d / 2;
    g.box(x, y, z, w, h, d, YELLOW);
    g.box(x, y, z, w + 0.02, 0.08, d + 0.02, WHITE).box(x, y + h, z, w + 0.05, 0.04, d + 0.05, WHITE);
    g.box(x, y + h + 0.04, z, w - 0.1, 0.07, d - 0.1, ROOF_DARK, false, ROOF);
    for (let i = 0; i < 12; i++) {
      const u = x - w / 2 + 0.2 + i * (w - 0.4) / 11;
      if (Math.abs(u - x) < 0.5 || Math.abs(Math.abs(u - x) - 1.2) < 0.26) continue;
      lancet(g, false, fz, u, y + 0.14, 0.11, 0.3, PANE, 0);
      g.box(u + 0.11, y + 0.08, fz, 0.035, h - 0.08, 0.03, WHITE);
    }
    for (const u of [-0.25, 0.25]) pane(g, true, x + w / 2, z + u, y + 0.2, 0.12, 0.22, PANE);
    const pavilion = (px: number, pw: number, ph: number, r: number, porch: boolean): void => {
      g.box(px, y, z + 0.06, pw, ph, d + 0.12, YELLOW);
      g.box(px, y, z + 0.06, pw + 0.02, 0.08, d + 0.14, WHITE).box(px, y + ph, z + 0.06, pw + 0.07, 0.045, d + 0.19, WHITE);
      const pf = z + 0.06 + (d + 0.12) / 2;
      lancet(g, false, pf, px, y + 0.1, pw * 0.26, ph * 0.62, PANE, 0);
      for (const s of [-1, 1]) g.box(px + s * (pw / 2 - 0.04), y + 0.08, pf, 0.06, ph - 0.08, 0.035, WHITE);
      if (porch) {
        for (const u of [-0.3, -0.1, 0.1, 0.3]) g.cyl(px + u, y + 0.08, pf + 0.12, 0.028, 0.024, ph * 0.62, WHITE, 6);
        g.box(px, y + 0.08 + ph * 0.62, pf + 0.1, 0.74, 0.05, 0.16, WHITE);
        g.push().at(px, y + 0.13 + ph * 0.62, pf + 0.1).roof(0, 0, 0, 0.74, 0.13, 0.18, YELLOW_PALE).pop();
        g.box(px, y, pf + 0.16, 0.8, 0.04, 0.24, WHITE).box(px, y + 0.04, pf + 0.12, 0.72, 0.04, 0.16, WHITE);
      }
      // The drum, the dome, and the little lantern on it.
      g.cyl(px, y + ph + 0.045, z + 0.06, r * 0.98, r * 0.98, r * 0.42, YELLOW_PALE, 12, WHITE);
      for (let k = 0; k < 5; k++) g.push().at(px, y + ph + 0.07, z + 0.06).rotY(k * 0.55 - 0.3).box(0, 0, r * 0.98, r * 0.24, r * 0.26, 0.008, PANE).pop();
      g.dome(px, y + ph + 0.045 + r * 0.42, z + 0.06, r, COPPER, 12, 4, 0.95);
      g.cyl(px, y + ph + r * 1.3, z + 0.06, r * 0.2, r * 0.18, r * 0.3, COPPER_PALE, 6).cone(px, y + ph + r * 1.6, z + 0.06, r * 0.22, r * 0.5, COPPER, 6);
    };
    pavilion(x - 1.2, 0.54, 0.64, 0.22, false);
    pavilion(x + 1.2, 0.54, 0.64, 0.22, false);
    pavilion(x, 0.92, 0.78, 0.36, true);
  },

  /** A table in the park with a game on it and nobody at it: they are in the pool. */
  chessTable(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.05, 0.04, 0.2, STONE, 6).box(x, y + 0.2, z, 0.36, 0.03, 0.36, STONE);
    g.push().at(x, y + 0.232, z);
    chessboard(g, 0.26);
    g.pop();
    for (const [dx, dz, hex] of [[-0.07, -0.05, WHITE], [0.04, 0.07, IRON], [0.09, -0.08, WHITE], [-0.05, 0.09, IRON]] as const) g.cone(x + dx, y + 0.254, z + dz, 0.02, 0.07, hex, 5);
    for (const s of [-0.3, 0.3]) g.cyl(x + s, y, z, 0.07, 0.07, 0.13, STONE, 7);
    plane(g, x - 0.3, y, z - 0.34, 0.5, 2);
  },

  /** Towels on a line between two posts, and a pile of them on a stool. */
  towels(g, it, y) {
    const { x, z } = it,
      cloth = [WHITE, YELLOW, mixHex(DANUBE, WHITE, 0.45), mixHex(GARNET, WHITE, 0.5), WHITE];
    for (const s of [-0.36, 0.36]) g.box(x - 0.1, y, z + s, 0.022, 0.4, 0.022, IRON);
    g.box(x - 0.1, y + 0.38, z, 0.01, 0.01, 0.72, IRON);
    cloth.forEach((hex, i) => g.box(x - 0.1, y + 0.2, z - 0.28 + i * 0.14, 0.012, 0.18, 0.11, hex));
    g.box(x + 0.22, y, z + 0.2, 0.16, 0.12, 0.16, BARK_PALE);
    for (let i = 0; i < 3; i++) g.box(x + 0.22, y + 0.12 + i * 0.03, z + 0.2, 0.15, 0.03, 0.13, cloth[i]!);
  },

  /** Loungers beside the pool, and one parasol. */
  loungers(g, it, y) {
    const { x, z } = it;
    for (const dz of [-0.24, 0.16]) {
      g.box(x - 0.08, y + 0.05, z + dz, 0.4, 0.025, 0.15, WHITE);
      g.push().at(x + 0.16, y + 0.06, z + dz).rotZ(0.6).box(0.07, 0, 0, 0.16, 0.022, 0.15, WHITE).pop();
      g.box(x - 0.14, y + 0.075, z + dz, 0.2, 0.012, 0.13, dz < 0 ? YELLOW : mixHex(DANUBE, WHITE, 0.4));
      for (const s of [-0.22, 0.08]) g.box(x + s, y, z + dz, 0.02, 0.05, 0.13, IRON);
    }
    if (Math.round(z) % 2) {
      g.cyl(x + 0.3, y, z - 0.04, 0.012, 0.012, 0.44, IRON, 4);
      g.cone(x + 0.3, y + 0.38, z - 0.04, 0.22, 0.1, YELLOW, 8);
    }
  },

  /** The park gate: two stone posts and a tall iron arch over the road, at the edge of the board where the march comes in. */
  parkGate(g, it, y) {
    const x = it.x + 0.42,
      z = it.z - 1;
    for (const s of [-0.58, 0.58]) {
      g.box(x, y, z + s, 0.16, 0.56, 0.16, STONE).box(x, y + 0.56, z + s, 0.2, 0.04, 0.2, WHITE).sphere(x, y + 0.66, z + s, 0.06, YELLOW, 6);
    }
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI,
        a1 = ((i + 1) / n) * Math.PI;
      g.box(x, y + 0.56 + Math.min(Math.sin(a0), Math.sin(a1)) * 0.42, z + (Math.cos(a0) + Math.cos(a1)) * 0.29, 0.03, 0.03, Math.abs(Math.cos(a0) - Math.cos(a1)) * 0.58 + 0.012, IRON);
    }
    g.sphere(x, y + 1.02, z, 0.035, GILT, 5);
    // Railings running on from it, and a plane tree.
    for (let i = 0; i < 5; i++) g.box(x, y, z + 0.72 + i * 0.13, 0.014, 0.3, 0.014, IRON);
    g.box(x, y + 0.28, z + 0.98, 0.014, 0.014, 0.6, IRON);
    plane(g, it.x - 0.1, y, it.z + 0.1, 0.6, 4);
  },

  /** The tram stop: a sign on a post, a low bench and a yellow line. */
  tramStop(g, it, y) {
    const { x, z } = it;
    g.cyl(x + 0.36, y, z - 0.3, 0.016, 0.016, 0.44, IRON, 5).box(x + 0.36, y + 0.36, z - 0.3, 0.14, 0.1, 0.014, YELLOW);
    g.box(x + 0.36, y, z + 0.14, 0.12, 0.09, 0.4, BARK_PALE);
    laid(g, y + 0.007, YELLOW, [x + 0.24, z - 0.45], [x + 0.27, z - 0.45], [x + 0.27, z + 0.45], [x + 0.24, z + 0.45]);
  },

  /** The lawn behind Her, on the river side: clipped grass, a gravel edge and a bed of red flowers. */
  lawn(g, it, y, pal) {
    const { x, z } = it;
    g.box(x, y, z, 0.86, 0.03, 0.86, mixHex(pal.ground, STONE_DARK, 0.3), false, LEAF_PALE);
    g.box(x, y + 0.03, z, 0.34, 0.03, 0.34, LEAF_DARK, false, LEAF_DARK);
    for (let i = 0; i < 6; i++) g.sphere(x - 0.11 + rnd(i + x * 7 + z) * 0.22, y + 0.075, z - 0.11 + rnd(i * 5 + z * 3) * 0.22, 0.035, i % 3 ? TILE : WHITE, 5);
  },

  /** A tall staff in front of Her with a long plain banner: the city's red, and nothing written on it. */
  flagstaff(g, it, y) {
    const { x, z } = it;
    g.cyl(x - 0.3, y, z, 0.05, 0.035, 0.08, STONE, 6).cyl(x - 0.3, y + 0.08, z, 0.016, 0.01, 1.3, WHITE, 5).sphere(x - 0.3, y + 1.4, z, 0.026, GILT, 5);
    for (let i = 0; i < 4; i++) g.box(x - 0.3 + 0.012, y + 0.82 + i * 0.13, z + 0.07 + (i % 2) * 0.012, 0.012, 0.13, 0.13, i % 2 ? GARNET : TILE, true);
    g.box(x + 0.1, y, z - 0.2, 0.6, 0.1, 0.12, LEAF_DARK, false, LEAF);
  },

  /** A coffee house's terrace: three round tables under parasols. The city does its thinking here. */
  cafe(g, it, y) {
    const { x, z } = it;
    for (const [dx, dz, hex] of [[-0.24, -0.2, YELLOW], [0.2, -0.02, WHITE], [-0.14, 0.28, GARNET]] as const) {
      g.cyl(x + dx, y, z + dz, 0.012, 0.012, 0.36, IRON, 4);
      g.cyl(x + dx, y + 0.14, z + dz, 0.09, 0.09, 0.016, WHITE, 8);
      g.cone(x + dx, y + 0.32, z + dz, 0.19, 0.09, hex, 8);
      g.box(x + dx + 0.13, y, z + dz + 0.04, 0.05, 0.09, 0.05, BARK);
    }
  },

  /** A round kiosk for the papers, with a pointed copper cap. */
  kiosk(g, it, y) {
    const { x, z } = it;
    g.cyl(x - 0.1, y, z - 0.1, 0.2, 0.2, 0.36, LEAF_DARK, 8).cyl(x - 0.1, y + 0.36, z - 0.1, 0.26, 0.26, 0.035, WHITE, 8);
    g.cone(x - 0.1, y + 0.395, z - 0.1, 0.23, 0.2, COPPER, 8).sphere(x - 0.1, y + 0.61, z - 0.1, 0.026, GILT, 5);
    g.push().at(x - 0.1, y + 0.16, z - 0.1).rotY(-Math.PI / 4).box(0, 0, 0.2, 0.18, 0.13, 0.012, PANE).pop();
    streetLamp(g, x + 0.3, y, z + 0.28);
  },

  /** The plinth at the Pest end of the Chain Bridge. Its lion is the animator's: on the day he gets down, it stands empty. */
  stoneLion(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.74, 0.1, 0.5, STONE_DARK, false, STONE);
    g.box(x, y + 0.1, z, 0.62, 0.34, 0.4, LIME);
    g.box(x, y + 0.44, z, 0.7, 0.05, 0.46, WHITE);
    pane(g, false, z + 0.2, x, y + 0.18, 0.36, 0.16, STONE_DARK);
  },

  /** Market stalls: striped awnings, crates of peppers, and strings of dried paprika hung along the front. */
  market(g, it, y) {
    const { x, z } = it;
    for (const [dx, stripe] of [[-0.24, GARNET], [0.24, YELLOW]] as const) {
      g.box(x + dx, y, z - 0.1, 0.4, 0.16, 0.3, BARK_PALE);
      for (const [px, pz] of [[-0.18, -0.24], [0.18, -0.24], [-0.18, 0.04], [0.18, 0.04]] as const) g.box(x + dx + px, y + 0.16, z + pz, 0.016, 0.24, 0.016, BARK);
      for (let i = 0; i < 4; i++) g.box(x + dx - 0.15 + i * 0.1, y + 0.4, z - 0.1, 0.1, 0.02, 0.4, i % 2 ? WHITE : stripe);
      for (let i = 0; i < 4; i++) g.box(x + dx - 0.14 + i * 0.09, y + 0.27, z + 0.05, 0.03, 0.12, 0.03, i % 2 ? GARNET : TILE);
      for (let i = 0; i < 3; i++) g.sphere(x + dx - 0.1 + i * 0.1, y + 0.18, z - 0.06, 0.04, [TILE, YELLOW, LEAF][i]!, 5);
    }
  },

  crates(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot).scale(it.scale);
    g.box(-0.16, 0, -0.08, 0.28, 0.22, 0.28, BARK_PALE).box(-0.16, 0.22, -0.08, 0.2, 0.14, 0.2, shiftHex(BARK_PALE, 0.06));
    g.box(0.2, 0, -0.14, 0.22, 0.18, 0.22, BARK);
    g.cyl(0.18, 0, 0.2, 0.1, 0.1, 0.22, BARK, 8, BARK_PALE);
    for (let i = 0; i < 4; i++) g.sphere(-0.22 + i * 0.045, 0.38, -0.08 + (i % 2) * 0.05, 0.035, TILE, 5);
    g.pop();
  },

  bollards(g, it, y) {
    for (const [dx, dz] of [[-0.24, 0.3], [0.2, 0.32], [0.3, -0.16]] as const) g.cyl(it.x + dx, y, it.z + dz, 0.055, 0.065, 0.15, IRON, 7, shiftHex(IRON, 0.12));
    g.cyl(it.x - 0.12, y, it.z - 0.1, 0.13, 0.13, 0.05, BARK_PALE, 8, BARK);
  },

  bench(g, it, y) {
    const { x, z } = it;
    for (const s of [-0.2, 0.2]) g.box(x + s, y, z, 0.03, 0.11, 0.18, IRON);
    g.box(x, y + 0.11, z + 0.03, 0.5, 0.024, 0.15, BARK_PALE).box(x, y + 0.15, z - 0.06, 0.5, 0.13, 0.024, BARK_PALE);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },
};

// ───────────────────────────── the bridges ─────────────────────────────

/**
 * Two bridges, told apart by their `style`.
 *
 * The Chain Bridge: a thin deck, a full tile wide like the road, hung from iron chains that run over two stone
 * towers standing in the river. Each tower is a gateway the road passes through: two slim piers outside the
 * deck's edges and a heavy lintel across them, so nothing but a pier's width ever stands in front of a walker.
 * Three lions sit at its ends; the fourth plinth is on the square, and its lion comes and goes.
 *
 * Margaret Bridge: lower in its manner, a yellow stone deck on flat iron arches between two river piers.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length,
    first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    dir = u1 >= u0 ? 1 : -1,
    c = ax ? first.z : first.x,
    deck = first.y;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  const lo = Math.min(u0, u1) - 0.5,
    hi = Math.max(u0, u1) + 0.5;
  const water = (span.tiles.find((t) => t.under === 'WATER')?.ground ?? 0) + WATER_Y - 0.1;
  if (span.style === 'chain') {
    for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.08, 0, 1, 0.08, 1, IRON, pal.path);
    for (const sd of [-0.47, 0.47]) put((lo + hi) / 2, deck - 0.15, sd, hi - lo, 0.07, 0.05, shiftHex(IRON, 0.06));
    // The towers stand on the first and the last tile of open river.
    const wet = span.tiles.filter((t) => t.under === 'WATER').map((t) => (ax ? t.x : t.z));
    const towers = [Math.min(...wet), Math.max(...wet)];
    const top = deck + 1.16;
    for (const u of towers) {
      for (const sd of [-0.64, 0.64]) {
        put(u, water, sd, 0.5, deck - 0.3 - water, 0.34, STONE, WHITE);
        put(u, deck - 0.3, sd, 0.34, top - deck + 0.3, 0.22, LIME);
        put(u, deck + 0.66, sd, 0.38, 0.04, 0.26, WHITE);
        put(u, deck + 0.1, sd, 0.36, 0.03, 0.24, STONE);
      }
      put(u, top - 0.26, 0, 0.34, 0.26, 1.5, LIME);
      put(u, top, 0, 0.44, 0.05, 1.6, WHITE);
      put(u, top + 0.05, 0, 0.3, 0.08, 1.3, STONE);
      put(u, top + 0.13, 0, 0.2, 0.05, 0.9, WHITE);
      // The head of the arch: stepped corbels under the lintel.
      for (const sd of [-1, 1]) {
        put(u, top - 0.38, sd * 0.47, 0.34, 0.12, 0.12, LIME);
        put(u, top - 0.32, sd * 0.37, 0.34, 0.06, 0.1, LIME);
      }
    }
    // The chains: down from each tower to its bank, and in one long curve between the two.
    const chainY = (u: number): number => {
      const [a, b] = towers as [number, number];
      if (u < a) return deck + 0.1 + ((u - lo) / (a - lo)) ** 1.5 * (top - 0.14 - deck - 0.1);
      if (u > b) return deck + 0.1 + ((hi - u) / (hi - b)) ** 1.5 * (top - 0.14 - deck - 0.1);
      const v = (u - a) / (b - a);
      return deck + 0.24 + (top - 0.14 - deck - 0.24) * (2 * v - 1) ** 2;
    };
    const segs = Math.round((hi - lo) * 9);
    for (const sd of [-0.56, 0.56])
      for (let k = 0; k < segs; k++) {
        const u = lo + ((k + 0.5) / segs) * (hi - lo),
          y = chainY(u);
        put(u, y, sd, (hi - lo) / segs + 0.012, 0.045, 0.035, IRON);
        if (k % 3 === 1 && y - deck > 0.16) put(u, deck, sd, 0.014, y - deck, 0.014, shiftHex(IRON, 0.1));
      }
    // The lions: two at the Buda end and one at the far corner of the Pest end, each on its own plinth.
    const lion = (u: number, sd: number, ground: number, face: number): void => {
      const x = ax ? u : c + sd,
        z = ax ? c + sd : u;
      g.box(x, ground, z, 0.3, deck - ground + 0.2, 0.22, LIME, false, WHITE);
      g.push().at(x, deck + 0.2, z).rotY(face).scale(0.36);
      stoneLion(g, LIME, STONE_DARK);
      g.pop();
    };
    const buda = dir > 0 ? lo : hi,
      pest = dir > 0 ? hi : lo;
    const toPest = ax ? (pest > buda ? Math.PI / 2 : -Math.PI / 2) : pest > buda ? 0 : Math.PI;
    lion(buda - Math.sign(pest - buda) * 0.1, -0.68, deck, toPest + Math.PI);
    lion(buda - Math.sign(pest - buda) * 0.1, 0.68, deck, toPest + Math.PI);
    lion(pest - Math.sign(pest - buda) * 0.1, -0.68, groundAt(ax ? pest - 0.3 : c - 0.68, ax ? c - 0.68 : pest - 0.3), toPest);
    return;
  }
  // Margaret Bridge.
  const stone = mixHex(LIME, OCHRE, 0.4);
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.09, 0, 1, 0.09, 1, stone, pal.path);
  const under = deck - 0.09;
  for (let i = 0; i < n; i++) {
    const a = lo + i,
      segs = 8;
    for (const sd of [-0.44, 0.44])
      for (let k = 0; k < segs; k++) {
        const v = (k + 0.5) / segs,
          rise = 0.4 * (1 - (2 * v - 1) ** 2);
        put(a + v, under - 0.07 - (0.4 - rise), sd, 1 / segs + 0.01, 0.07, 0.07, YELLOW);
        if (k % 2 === 1 && rise < 0.36) put(a + v, under - (0.4 - rise), sd, 0.025, 0.4 - rise, 0.04, shiftHex(YELLOW, -0.08));
      }
    if (i > 0) {
      // A river pier, pointed against the stream, with a lamp on each side of the deck above it.
      put(a, water, 0, 0.2, under - 0.36 - water, 1.06, STONE, WHITE);
      for (const sd of [-0.6, 0.6]) {
        put(a, water, sd, 0.12, under - 0.5 - water, 0.16, STONE, WHITE);
        put(a, deck, sd * 0.86, 0.02, 0.3, 0.02, IRON);
        const lx = ax ? a : c + sd * 0.86,
          lz = ax ? c + sd * 0.86 : a;
        g.sphere(lx, deck + 0.33, lz, 0.04, '#FFF1C4', 6);
      }
    }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** Her own ground is as high as the hilltop; the square she stands in is this far below it, and her wings this far. */
const HER_Y = MAP.monument.y,
  WING_Y = groundAt(MAP.monument.x, MAP.monument.z + 1) - HER_Y;

/**
 * Her: the Parliament. She is drawn in the board's own directions, from the pavement up, over the ground the map
 * raises for her: a middle block as high as the hill across the river, a long wing on either side with two
 * floors of pointed windows, a steep dark roof and a row of pinnacles along every eave, and a turreted pavilion
 * at each end. On top of the middle block, where the great stair arrives, is the porch with her door; over it
 * the sixteen-sided drum in its ring of buttresses, the red-brown dome and its spire, with a slim tower on
 * either side. The origin is the top of her own tile; everything below it is negative.
 */
function monument(g: Geo): void {
  const G = -HER_Y,
    W = WING_Y,
    wingH = W - G;
  // The middle block, from the pavement to the porch.
  g.box(0, G, 0, 1.04, -G, 1.04, LIME);
  g.box(0, G, 0, 1.06, 0.16, 1.06, STONE);
  for (const by of [W, -0.5]) g.box(0, by, 0, 1.06, 0.03, 1.06, WHITE);
  g.box(0, -0.04, 0, 1.1, 0.04, 1.1, WHITE);
  // Its sides above the wings' roofs, and what shows of its front above the stair.
  for (const u of [-0.3, 0, 0.3]) {
    lancet(g, false, 0.52, u, W + 0.52, 0.11, 0.38, PANE);
    lancet(g, true, 0.52, u, -0.42, 0.11, 0.3, PANE);
  }
  for (const u of [-0.45, -0.15, 0.15, 0.45]) g.box(0.52, -0.5, u, 0.04, 0.46, 0.05, WHITE).box(u, W + 0.4, 0.52, 0.05, -W - 0.44, 0.04, WHITE);
  // The wings: the northern one twice the length of the southern, which has the stair in front of it.
  for (const s of [-1, 1]) {
    const len = s < 0 ? 2 : 1,
      c = s * (0.5 + len / 2);
    g.box(0, G, c, 1.02, wingH, len + 0.02, LIME);
    g.box(0, G, c, 1.04, 0.16, len + 0.04, STONE);
    g.box(0, G + wingH * 0.5, c, 1.04, 0.03, len + 0.04, WHITE);
    g.box(0, W - 0.04, c, 1.07, 0.04, len + 0.07, WHITE);
    for (let i = 0; i < len * 4; i++) {
      const u = c - len / 2 + 0.125 + i * 0.25;
      lancet(g, true, 0.51, u, G + 0.26, 0.1, 0.34, PANE);
      lancet(g, true, 0.51, u, G + wingH * 0.5 + 0.12, 0.1, 0.44, PANE);
    }
    for (let i = 0; i <= len * 4; i++) {
      // A buttress between every pair of windows, and a pinnacle on it, front and back.
      const u = c - len / 2 + i * 0.25;
      g.box(0.52, G + 0.16, u, 0.04, wingH - 0.2, 0.05, WHITE);
      for (const fx of [0.5, -0.5]) pinnacle(g, fx, W, u, 0.055, 0.1, 0.3);
    }
    // The roof: steep and dark, its ridge along the building, with dormers and a crest of small points.
    g.push().at(0, W, c).rotY(Math.PI / 2).roof(0, 0, 0, len, 0.46, 0.92, ROOF).pop();
    for (let i = 0; i < len * 2; i++) {
      const u = c - len / 2 + 0.25 + i * 0.5;
      g.box(0.3, W + 0.08, u, 0.07, 0.12, 0.1, LIME).pyramid(0.3, W + 0.2, u, 0.1, 0.12, 0.14, ROOF_DARK);
    }
    for (let i = 0; i < len * 5; i++) g.pyramid(0, W + 0.45, c - len / 2 + 0.1 + i * 0.2, 0.04, 0.1, 0.04, WHITE);
    // The end pavilion: a little taller, a hipped roof of its own, a turret at each corner.
    const ez = s * (0.5 + len - 0.14),
      eh = wingH + 0.22;
    g.box(0, G, ez, 1.1, eh, 0.36, LIME);
    g.box(0, G, ez, 1.12, 0.16, 0.38, STONE).box(0, G + eh, ez, 1.14, 0.04, 0.4, WHITE);
    g.pyramid(0, G + eh + 0.04, ez, 1.0, 0.56, 0.3, ROOF);
    g.pyramid(0, G + eh + 0.56, ez, 0.045, 0.14, 0.045, WHITE);
    lancet(g, true, 0.55, ez, G + 0.26, 0.12, 0.34, PANE);
    lancet(g, true, 0.55, ez, G + wingH * 0.5 + 0.12, 0.12, 0.56, PANE);
    for (const u of [-0.3, 0, 0.3]) {
      lancet(g, false, s > 0 ? ez + 0.18 : ez - 0.192, u, G + 0.26, 0.11, 0.34, PANE);
      lancet(g, false, s > 0 ? ez + 0.18 : ez - 0.192, u, G + wingH * 0.5 + 0.12, 0.11, 0.56, PANE);
    }
    for (const cx of [-0.55, 0.55]) for (const cz of [-0.18, 0.18]) {
      g.cyl(cx, G, ez + cz, 0.06, 0.055, eh + 0.16, WHITE, 6);
      g.cone(cx, G + eh + 0.16, ez + cz, 0.075, 0.42, WHITE, 6);
    }
    // The slim tower beside the dome, on the river side.
    const tx = -0.3,
      tz = s * 0.66,
      top = 1.5;
    g.box(tx, W, tz, 0.2, top - W, 0.2, LIME);
    for (const by of [0, 0.5, 1.0]) g.box(tx, by, tz, 0.22, 0.025, 0.22, WHITE);
    for (const by of [0.1, 0.62, 1.1]) {
      lancet(g, true, tx + 0.1, tz, by, 0.07, 0.3, PANE);
      lancet(g, false, s > 0 ? tz + 0.1 : tz - 0.112, tx, by, 0.07, 0.3, PANE);
    }
    g.box(tx, top, tz, 0.24, 0.035, 0.24, WHITE);
    g.pyramid(tx, top + 0.035, tz, 0.19, 0.8, 0.19, ROOF);
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) pinnacle(g, tx + cx * 0.1, top + 0.035, tz + cz * 0.1, 0.035, 0.07, 0.22);
    g.sphere(tx, top + 0.85, tz, 0.02, GILT, 5);
  }
  // The porch at the head of the stair: her door, tall and dark, under a gable, between two pinnacles.
  g.box(0, 0, 0, 0.96, 0.46, 0.96, LIME);
  g.box(0, 0.46, 0, 1.02, 0.04, 1.02, WHITE);
  lancet(g, true, 0.48, 0, 0, 0.26, 0.4, IRON);
  for (const u of [-0.32, 0.32]) lancet(g, true, 0.48, u, 0.08, 0.1, 0.3, PANE);
  for (const u of [-0.3, 0, 0.3]) lancet(g, false, 0.48, u, 0.08, 0.1, 0.3, PANE);
  g.push().at(0.44, 0.5, 0).rotY(Math.PI / 2).roof(0, 0, 0, 0.5, 0.2, 0.1, LIME).pop();
  for (const cx of [-0.48, 0.48]) for (const cz of [-0.48, 0.48]) pinnacle(g, cx, 0.5, cz, 0.06, 0.12, 0.32);
  // The drum: sixteen sides, a tall window in each, and a ring of buttresses that end in pinnacles.
  const dy = 0.5,
    r = 0.43,
    drum = 0.5;
  g.cyl(0, dy, 0, r + 0.04, r + 0.03, 0.06, STONE, 16);
  g.cyl(0, dy + 0.06, 0, r, r, drum, LIME, 16, WHITE);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.push().at(0, dy + 0.06, 0).rotY(a);
    lancet(g, false, r * Math.cos(Math.PI / 16), 0, 0.07, 0.08, 0.36, PANE);
    g.pop();
    g.push().at(0, dy + 0.06, 0).rotY(a + Math.PI / 16);
    g.box(0, 0, r + 0.03, 0.045, drum + 0.02, 0.07, WHITE);
    g.pyramid(0, drum + 0.02, r + 0.04, 0.055, 0.24, 0.055, WHITE);
    g.pop();
  }
  g.cyl(0, dy + 0.06 + drum, 0, r + 0.04, r + 0.04, 0.04, WHITE, 16);
  // The dome: tall and ribbed, the colour of old brick.
  const by = dy + 0.1 + drum,
    tall = 1.36;
  g.dome(0, by, 0, r, DOME, 16, 6, tall);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 16;
    g.push().at(0, by, 0).rotY(a);
    for (let k = 0; k < 5; k++) {
      const t0 = (k / 5) * 1.25,
        t1 = ((k + 1) / 5) * 1.25;
      const r0 = Math.cos(t0) * (r + 0.006),
        r1 = Math.cos(t1) * (r + 0.006),
        y0 = Math.sin(t0) * r * tall,
        y1 = Math.sin(t1) * r * tall;
      g.quad([-0.016, y0, r0], [0.016, y0, r0], [0.016, y1, r1], [-0.016, y1, r1], DOME_PALE, true);
    }
    g.pop();
  }
  // The lantern and the spire.
  const ly = by + r * tall - 0.05;
  g.cyl(0, ly, 0, 0.12, 0.1, 0.05, WHITE, 8).cyl(0, ly + 0.05, 0, 0.085, 0.08, 0.18, LIME, 8);
  for (let k = 0; k < 8; k++) g.push().at(0, ly + 0.07, 0).rotY((k / 8) * Math.PI * 2).box(0, 0, 0.083, 0.034, 0.13, 0.006, PANE).pop();
  g.cyl(0, ly + 0.23, 0, 0.105, 0.105, 0.03, WHITE, 8);
  g.cone(0, ly + 0.26, 0, 0.095, 0.66, DOME, 8);
  g.cyl(0, ly + 0.9, 0, 0.008, 0.006, 0.14, GILT, 4).sphere(0, ly + 0.92, 0, 0.028, GILT, 6);
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 11vmin)`;
const SKY1 = def.palette.sky[1]!;
const FAR = mixHex(SKY1, DANUBE, 0.26);
const FARTHER = mixHex(SKY1, DANUBE, 0.14);
/** The Buda hills, a long way off: soft wooded backs, one with a lookout tower on it. */
const HILLS = svgUrl(
  `<path fill='${FARTHER}' d='M0,60 V40 C30,22 60,18 92,30 C120,12 160,8 196,26 C230,14 262,20 290,34 C320,24 344,30 360,40 V60 Z'/>` +
    `<path fill='${FARTHER}' d='M150,12 h3 v-9 h2 v9 h3 v4 h-8 Z'/>`,
  360,
  60,
);
/** The town along the far bank in one flat tone: roofs, a dome, a pair of slim towers, chimneys, a gasholder. */
const SKYLINE = svgUrl(
  `<g fill='${FAR}'><path d='M0,60 V46 H16 V41 H30 V47 H46 V39 H60 V46 H72 V60 Z'/>` +
    `<path d='M72,60 V44 H80 V30 C80,20 100,20 100,30 V44 H108 V60 Z M88,22 H92 V13 H88 Z'/>` +
    `<path d='M108,60 V46 H124 V42 H138 V47 H150 V60 Z'/>` +
    `<path d='M150,60 V42 H156 V22 L159,10 L162,22 V42 H172 V22 L175,10 L178,22 V42 H184 V60 Z'/>` +
    `<path d='M184,60 V45 H200 V40 H216 V47 H230 V60 Z'/>` +
    `<path d='M230,60 V40 H236 V26 H240 V40 H252 C252,32 276,32 276,40 V60 Z'/>` +
    `<path d='M276,60 V46 H292 V41 H306 V47 H322 V43 H340 V48 H360 V60 Z'/></g>`,
  360,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(245,241,230,0))`;
/** A raven: two shallow strokes, darker than a gull's. */
const BIRD = svgUrl(`<path d='M2,10 C8,2 14,3 18,9 C22,3 28,2 34,10' fill='none' stroke='${mixHex(IRON, def.palette.sky[0]!, 0.4)}' stroke-width='2.2' stroke-linecap='round'/>`, 36, 14);
/** A long low ripple, for the river running on past the board. */
const RIPPLE = (hex: string): string => svgUrl(`<path d='M0,6 C20,2 40,2 60,6 S100,10 120,6' fill='none' stroke='${hex}' stroke-width='1.4' stroke-linecap='round'/>`, 120, 12);

// ───────────────────────────── live decoration ─────────────────────────────

/** Puffs of steam over the road, four to a tile of the stretch, and a few that always stand over the pool. */
const PUFFS_PER_TILE = 4;
const WISPS = 7;

/** The tram in local space, along z with its front at +z: two yellow cars on dark trucks, a pale roof and the pantograph. */
function tram(g: Geo): void {
  for (const s of [-1, 1]) {
    const cz = s * 0.37;
    g.box(0, 0.05, cz, 0.3, 0.07, 0.6, IRON, true);
    g.box(0, 0.12, cz, 0.34, 0.26, 0.7, YELLOW, true);
    g.box(0, 0.12, cz, 0.345, 0.06, 0.705, shiftHex(YELLOW, -0.07));
    g.box(0, 0.38, cz, 0.3, 0.04, 0.66, WHITE);
    for (const sd of [-0.171, 0.171]) for (let i = 0; i < 4; i++) g.box(sd, 0.25, cz - 0.24 + i * 0.16, 0.006, 0.09, 0.11, PANE);
    g.box(0, 0.25, cz + s * 0.351, 0.24, 0.09, 0.006, PANE);
    g.sphere(0, 0.17, cz + s * 0.352, 0.022, '#FFF1C4', 5);
  }
  g.box(0, 0.16, 0, 0.26, 0.2, 0.06, IRON);
  g.push().at(0, 0.42, 0.37).rotX(0.5).box(0, 0, 0, 0.012, 0.2, 0.012, IRON).pop();
  g.push().at(0, 0.42, 0.37).rotX(-0.5).box(0, 0, 0, 0.012, 0.2, 0.012, IRON).pop();
  g.box(0, 0.59, 0.37, 0.2, 0.012, 0.03, IRON);
}

/** A car of the funicular in local space, along x and already tilted to the slope: three stepped compartments. */
function funicularCar(g: Geo): void {
  g.push().rotZ(-SLOPE_ANGLE);
  g.box(0, 0.02, 0, 0.5, 0.04, 0.24, IRON, true);
  g.pop();
  for (let i = 0; i < 3; i++) {
    const cx = (i - 1) * 0.16,
      cy = 0.05 - (i - 1) * 0.16 * Math.tan(SLOPE_ANGLE);
    g.box(cx, cy, 0, 0.16, 0.2, 0.26, YELLOW, true);
    g.box(cx, cy + 0.2, 0, 0.18, 0.025, 0.28, GARNET);
    for (const sd of [-0.131, 0.131]) g.box(cx, cy + 0.09, sd, 0.1, 0.07, 0.004, PANE);
  }
}

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const mat = flatMaterial();

  // The tram: one mesh, going up and down the quay south of the square and under the Chain Bridge.
  const tg = new Geo();
  tram(tg);
  const car = new THREE.Mesh(tg.build(), mat);
  car.name = 'tram';
  const tramY = groundAt(RAILS.x, 12);
  const run = { from: 9.95, to: 13.95 };
  car.position.set(RAILS.x, tramY, run.to - 0.6);
  group.add(car);

  // The funicular: two cars on one rope, so one goes up as the other comes down.
  const fg = new Geo();
  funicularCar(fg);
  const cars = new THREE.InstancedMesh(fg.build(), mat, 2);
  cars.frustumCulled = false;
  cars.name = 'funicular';
  group.add(cars);
  const setCars = (u: number): void => {
    for (let i = 0; i < 2; i++) {
      const v = i ? 1 - u : u,
        x = SLOPE.x0 - 0.5 - v * (SLOPE.x0 - SLOPE.x1 - 1.1);
      dummy.position.set(x, slopeY(x) + 0.02, SLOPE.z + (i ? 0.135 : -0.135));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.9);
      dummy.updateMatrix();
      cars.setMatrixAt(i, dummy.matrix);
    }
    cars.instanceMatrix.needsUpdate = true;
  };
  setCars(0.3);

  // The steam: soft pale balls standing over the stretch of road it lies on. A shape, so the hiding is never told
  // by colour alone; and thin enough that whoever is inside it can still be made out.
  const road = map.groundRoutes[0]!.points.slice(STEAM.from, STEAM.to + 1);
  const puffs = road.length * PUFFS_PER_TILE;
  const steamMat = new THREE.MeshBasicMaterial({ color: STEAM_WHITE, transparent: true, opacity: 0, depthWrite: false });
  const steam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), steamMat, puffs);
  steam.frustumCulled = false;
  steam.name = 'steam';
  steam.visible = false;
  steam.renderOrder = 4;
  group.add(steam);
  const seat = (i: number): { x: number; y: number; z: number; r: number } => {
    const p = road[Math.floor(i / PUFFS_PER_TILE)]!,
      k = i % PUFFS_PER_TILE;
    return { x: p.x + (rnd(i * 3 + 1) - 0.5) * 0.9, y: p.y + 0.22 + k * 0.16 + rnd(i * 7) * 0.1, z: p.z + (rnd(i * 5 + 2) - 0.5) * 0.9, r: 0.36 + rnd(i * 11) * 0.22 };
  };
  // And what always hangs over warm water in cool air.
  const wispMat = new THREE.MeshBasicMaterial({ color: STEAM_WHITE, transparent: true, opacity: 0.3, depthWrite: false });
  const wisps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 7, 5), wispMat, WISPS);
  wisps.frustumCulled = false;
  wisps.name = 'wisps';
  wisps.renderOrder = 3;
  group.add(wisps);

  // The fourth lion, on his plinth on the square until the day he gets down.
  const plinth = def.map.scenery.find((s) => s.type === 'stoneLion')!;
  const lg = new Geo();
  lg.scale(0.5);
  stoneLion(lg, LIME, STONE_DARK);
  const lion = new THREE.Mesh(lg.build(), mat);
  lion.name = 'plinthLion';
  lion.position.set(plinth.x, groundAt(plinth.x, plinth.z) + 0.49, plinth.z);
  lion.rotation.y = Math.PI / 2;
  group.add(lion);

  let level = 0,
    ride = 0.2,
    rope = 0.3;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the tram ── out, a wait at the stop, and back: an eased shuttle, forty seconds the round trip.
    if (!calm) ride = (ride + dt / 40) % 1;
    const leg = ride < 0.5 ? ride * 2 : 2 - ride * 2;
    const along = ease(Math.min(1, Math.max(0, (leg - 0.08) / 0.84)));
    car.position.z = run.from + 0.6 + along * (run.to - run.from - 1.2);

    // ── the funicular ── slower still.
    if (!calm) {
      rope = (rope + dt / 56) % 1;
      const r = rope < 0.5 ? rope * 2 : 2 - rope * 2;
      setCars(ease(Math.min(1, Math.max(0, (r - 0.1) / 0.8))));
    }

    // ── the steam ──
    const want = steamLevel(sim);
    level += (want - level) * (calm ? 1 : Math.min(1, dt * 3));
    if (Math.abs(want - level) < 0.004) level = want;
    steam.visible = level > 0.01;
    if (steam.visible) {
      steamMat.opacity = 0.56 * ease(level);
      for (let i = 0; i < puffs; i++) {
        const s = seat(i),
          drift = calm ? 0 : Math.sin(time * 0.5 + i * 1.3) * 0.08;
        dummy.position.set(s.x + drift, s.y + (calm ? 0 : Math.sin(time * 0.7 + i) * 0.05) + (1 - level) * -0.15, s.z + drift * 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.r * 2 * (0.5 + 0.5 * level), s.r * 1.5 * (0.4 + 0.6 * level), s.r * 2 * (0.5 + 0.5 * level));
        dummy.updateMatrix();
        steam.setMatrixAt(i, dummy.matrix);
      }
      steam.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < WISPS; i++) {
      const t = POOL_TILES[i % POOL_TILES.length]!,
        u = calm ? rnd(i * 13) : (time * (0.05 + rnd(i) * 0.03) + rnd(i * 13)) % 1;
      dummy.position.set(t.x + (rnd(i * 3) - 0.5) * 0.7, WATER_Y + 0.12 + u * 0.7, t.z + (rnd(i * 5) - 0.5) * 0.7);
      dummy.rotation.set(0, 0, 0);
      const fade = Math.sin(u * Math.PI);
      dummy.scale.set(0.34 * fade + 0.02, 0.3 * fade + 0.02, 0.34 * fade + 0.02);
      dummy.updateMatrix();
      wisps.setMatrixAt(i, dummy.matrix);
    }
    wisps.instanceMatrix.needsUpdate = true;
    wispMat.opacity = 0.26 + 0.2 * level;

    // ── the plinth ── empty from the moment the Lion is on the road.
    lion.visible = !sim.enemies.some((e) => e.boss?.id === 'bridgeLion' && !e.dead);
  };
}

// The cart comes round a corner on one wheel: dust, and a few peppers over the side.
registerFx('cartCorner', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, Math.min(14, 4 + Math.round(e.v * 2)), GARNET, 1.8, 0.6, 0.7, K.chunk, 0.9);
  fx.ring(e.x, y, e.z, 0.2, 0.8, 0.5, LIME, 0.5);
});
registerFx('cartDust', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.1, e.z, 4, STONE, 1.2, 0.5, 0.7, K.mote, 0.4);
});
// The Lion is a statue again: a ring of stone closing on him.
registerFx('statue', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.3, 0.5, 0.7, LIME, 0.6);
  fx.ring(e.x, y + 0.9, e.z, 0.9, 0.4, 0.7, WHITE, 0.4, 0.15);
});
// He sits: the ground he guards is marked for as long as he sits on it.
registerFx('plinth', (fx, _ctx, e, y) => {
  const r = e.x2 || 3;
  fx.ring(e.x, y, e.z, r * 0.3, r, 0.8, LIME, 0.55);
  fx.ring(e.x, y, e.z, r, r, Math.max(0.5, e.v - 0.8), WHITE, 0.4, 0.8);
  fx.rise(e.x, y + 0.1, e.z, 8, STONE, 0.7, 0.9, 1.1);
});
registerFx('pounce', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 16, STONE, 2.4, 0.6, 0.9, K.chunk, 0.8);
  fx.ring(e.x, y, e.z, 0.3, 1.6, 0.6, WHITE, 0.5);
  ctx.kick(0.03);
});
// The steam: wisps from the vents as it is first heard, a long white ring as it comes down, drops as it lifts.
registerFx('stageEventWarn:bathSteam', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = STEAM.from; i <= STEAM.to; i += 2) {
    const p = road[i]!;
    fx.rise(p.x, p.y + 0.05, p.z, 6, STEAM_WHITE, 0.3, 1.1, 1.6);
    fx.ring(p.x, p.y, p.z, 0.15, 0.7, 1.2, STEAM_WHITE, 0.55, (i - STEAM.from) * 0.12);
  }
});
registerFx('stageEvent:bathSteam', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = STEAM.from; i <= STEAM.to; i += 3) {
    const p = road[i]!;
    fx.ring(p.x, p.y, p.z, 0.4, 1.5, 1.1, STEAM_WHITE, 0.5);
  }
});
registerFx('steamLift', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.5, e.z, Math.min(18, 6 + e.v), mixHex(DANUBE, WHITE, 0.5), 1.4, 0.7, 0.6, K.drop, 0.9);
  fx.ring(e.x, y, e.z, 0.5, 2.2, 0.9, STEAM_WHITE, 0.4);
});

export const budapest: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Fare Dodger: a grey coat, a yellow ticket he did not buy, a scarf out behind.
    runner: { body: '#7C8794', trim: OCHRE, prop: WHITE, head: 1, features: ['eyes', 'scarf'], pale: WHITE },
    // Wooden Hussar: a red painted coat, blue breeches, a tall black hat with a plume.
    soldier: { body: '#B0483A', trim: shiftHex(DANUBE, -0.12), prop: IRON, head: 2, features: ['eyes', 'topknot'] },
    // Bath Chess Master: a towel, a bathing cap, and the board held up in front of him.
    shieldbearer: { body: '#D8C4AE', trim: WHITE, prop: IRON, head: 0, features: ['eyes'], slab: true, pale: IRON },
    // Ring Raven: black, with the gold ring in its beak.
    flyer: { body: '#2C2E36', trim: GILT, prop: '#454852', head: -1, features: ['beak', 'tail'], pale: GILT },
    // Walking Cauldron: black iron, a red glow under the lid.
    brute: { body: '#3F444B', trim: TILE, prop: '#2B2F35', head: -1, features: ['eyes', 'glow'], pale: OCHRE },
  },
  eggs: {
    // The tongue the sculptor is said to have left out, on the chip of stone it came away with.
    'budapest.tongue': (g) => {
      g.box(0, 0, 0, 0.24, 0.05, 0.18, STONE, false, LIME);
      g.box(0, 0.05, 0.01, 0.1, 0.03, 0.14, mixHex(GARNET, WHITE, 0.35)).sphere(0, 0.065, 0.08, 0.05, mixHex(GARNET, WHITE, 0.35), 6);
      g.box(0, 0.081, 0.02, 0.008, 0.002, 0.1, GARNET);
    },
    // A game left afloat: the board on a cork float, four pieces still standing.
    'budapest.chess': (g) => {
      g.cyl(0, -0.02, 0, 0.2, 0.2, 0.05, YELLOW_PALE, 10, BARK_PALE);
      g.push().at(0, 0.032, 0).rotY(0.4);
      chessboard(g, 0.24);
      g.pop();
      for (const [dx, dz, hex] of [[-0.06, -0.04, WHITE], [0.05, 0.06, IRON], [0.07, -0.06, WHITE], [-0.04, 0.08, IRON]] as const) g.cone(dx, 0.056, dz, 0.022, 0.08, hex, 5);
      g.disc(0, -0.018, 0, 0.3, WHITE, 12, 0.24);
    },
    // A chimney cake: a hollow spiral of dough rolled in sugar, on its paper, with a little steam still coming off.
    'budapest.cake': (g) => {
      g.box(0, 0, 0, 0.22, 0.008, 0.22, WHITE);
      for (let i = 0; i < 6; i++) g.cyl(0, 0.008 + i * 0.045, 0, 0.085 - i * 0.004, 0.08 - i * 0.004, 0.045, i % 2 ? mixHex(OCHRE, GARNET, 0.45) : mixHex(OCHRE, GARNET, 0.3), 9, IRON);
      g.sphere(0.03, 0.34, 0, 0.03, STEAM_WHITE, 5).sphere(-0.02, 0.41, 0.02, 0.022, STEAM_WHITE, 5);
    },
  },
  skyShapes: [
    // Far: a low gold sun in the river haze, the plain to the horizon, and the hills behind Buda.
    { depth: 0, name: 'sun', css: `left:20%;top:12%;width:19vmin;height:19vmin;border-radius:50%;background:radial-gradient(${mixHex(WHITE, OCHRE, 0.25)} 26%,rgba(245,236,214,0) 70%);opacity:.8` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(DANUBE, SKY1, 0.74)},${mixHex(DANUBE, SKY1, 0.5)} 14vmin,${mixHex(DANUBE, SKY1, 0.3)});opacity:.6`,
    },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:15vmin;background:${HILLS} 0 100%/96vmin 15vmin repeat-x;opacity:.55` },
    // Mid: the town along the far bank, and long flat clouds going over.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:10vmin;background:${SKYLINE} 0 100%/64vmin 10vmin repeat-x;opacity:.34` },
    { depth: 1, css: `left:52%;top:13%;width:50vmin;height:7vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:8%;top:27%;width:36vmin;height:6vmin;${CLOUD};opacity:.55`, motion: { kind: 'cross', period: 640 } },
    { depth: 1, css: `left:80%;top:35%;width:42vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 720 } },
    // Near: mist lying on the river, a raven or two, the first ripples.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 4vmin);width:120%;height:10vmin;background:linear-gradient(rgba(245,236,214,0),rgba(245,236,214,.6),rgba(245,236,214,0))`,
      motion: { kind: 'breathe', period: 18, amount: 0.35 },
    },
    { depth: 2, css: `left:22%;top:22%;width:4.2vmin;height:1.6vmin;background:${BIRD} 0 0/100% 100% no-repeat;opacity:.6`, motion: [{ kind: 'cross', period: 230 }, { kind: 'bob', period: 6, y: 1 }] },
    { depth: 2, css: `left:68%;top:30%;width:3.2vmin;height:1.3vmin;background:${BIRD} 0 0/100% 100% no-repeat;opacity:.5`, motion: [{ kind: 'cross', period: 280, x: -1 }, { kind: 'bob', period: 7, y: 0.9 }] },
    {
      depth: 2,
      css: `left:-40vmin;bottom:calc(${FOOT} + 3vmin);width:calc(100% + 80vmin);height:2.4vmin;background:${RIPPLE(mixHex(DANUBE, WHITE, 0.5))} 0 0/40vmin 2.4vmin repeat-x;opacity:.45`,
      motion: [{ kind: 'slide', period: 70, x: 40 }, { kind: 'bob', period: 10, y: 0.3 }],
    },
    // Front: the near ripples.
    {
      depth: 3,
      css: `left:-48vmin;bottom:calc(${FOOT} - 1vmin);width:calc(100% + 96vmin);height:2.8vmin;background:${RIPPLE(mixHex(DANUBE, WHITE, 0.3))} 0 0/48vmin 2.8vmin repeat-x;opacity:.5`,
      motion: [{ kind: 'slide', period: 58, x: -48 }, { kind: 'bob', period: 8, y: 0.4 }],
    },
  ],
  /** The Champion as a hussar: a red braided jacket, blue breeches, a fur-trimmed coat slung from one shoulder, a tall hat with a plume and a curved sabre. */
  champion(g) {
    const blue = shiftHex(DANUBE, -0.14);
    g.box(-0.1, 0, 0, 0.13, 0.44, 0.15, blue).box(0.1, 0, 0, 0.13, 0.44, 0.15, blue);
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0.02, 0.14, 0.18, 0.2, IRON);
    g.box(0, 0.44, 0, 0.46, 0.5, 0.28, GARNET);
    for (let i = 0; i < 4; i++) g.box(0, 0.52 + i * 0.1, 0.142, 0.3 - i * 0.02, 0.025, 0.012, GILT);
    g.box(0, 0.44, 0, 0.48, 0.06, 0.3, GILT);
    g.box(0.3, 0.52, 0, 0.12, 0.4, 0.14, GARNET);
    // The slung coat, with its fur edge.
    g.box(-0.3, 0.5, -0.04, 0.16, 0.46, 0.22, blue).box(-0.3, 0.92, -0.04, 0.18, 0.05, 0.24, BARK);
    g.sphere(0, 1.08, 0, 0.15, WHITE, 6);
    g.cyl(0, 1.12, 0, 0.16, 0.17, 0.3, IRON, 9).box(0, 1.14, 0.15, 0.2, 0.03, 0.03, GILT);
    g.box(0, 1.42, 0.1, 0.04, 0.2, 0.04, WHITE);
    g.push().at(0.38, 0.3, 0.1).rotZ(-0.12).box(0, 0, 0, 0.04, 1.0, 0.04, WHITE).pop();
    g.box(0.36, 0.42, 0.1, 0.12, 0.04, 0.08, GILT);
  },
  animate,
};
