import * as THREE from 'three';
import '../bosses/clockworkColumbine';
import '../bosses/midnightStriker';
import { GONDOLA_LANES, venice as def } from '../../data/worlds/venice';
import type { Palette } from '../../data/types';
import { GameMap, type Tile } from '../../sim/map';
import { mixHex, shiftHex } from '../color';
import { TINT } from '../fx/ctx';
import { K, registerFx } from '../fx/effects';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * Venice: three thin islands of pale stone in green water. Brick walls rise straight out of the canals with a
 * white footing at the waterline, the roofs are terracotta, the chimneys flare at the top, and every mooring
 * place has its striped poles. The palaces along the back stand in the water and hide nothing; everything inside
 * the islands is kept low, so that no hull afloat in a canal is lost behind a wall. Six palette hues.
 */
const C = def.palette.colors;
const STONE = C.stone!,
  TERRACOTTA = C.terracotta!,
  PLASTER = C.plaster!,
  LAGOON = C.lagoon!,
  BRASS = C.brass!,
  LACQUER = C.lacquer!;
const BRICK = def.palette.cliff;
const OCHRE = mixHex(PLASTER, BRASS, 0.5);
const ROSE = shiftHex(PLASTER, -0.05, 1.15);
const WHITE = shiftHex(STONE, 0.05);
const SHADOW = mixHex(LACQUER, BRICK, 0.25);
const TIMBER = shiftHex(def.palette.path, -0.28);
const LEAF = shiftHex(mixHex(LAGOON, BRASS, 0.42), -0.06);
const VERDIGRIS = shiftHex(mixHex(LAGOON, STONE, 0.35), 0.04);
const ROOF_DARK = shiftHex(TERRACOTTA, -0.08);
const ALGAE = shiftHex(def.palette.waterDeep, -0.06);
const RIPPLE = mixHex(LAGOON, WHITE, 0.8);

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;

const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';

// ───────────────────────────── small parts ─────────────────────────────

/**
 * A pointed-arch opening painted on a wall. `px` true puts it on a wall that faces +x (at x = `at`), false on one
 * that faces +z (at z = `at`); `u` is its centre along the wall.
 */
function arched(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string): void {
  const e = at + 0.007,
    a = u - w / 2,
    b = u + w / 2,
    top = y + h,
    tip = top + w * 0.62;
  if (px) {
    g.quad([e, y, b], [e, y, a], [e, top, a], [e, top, b], hex, true);
    g.tri(e, top, b, e, top, a, e, tip, u, hex, true);
  } else {
    g.quad([a, y, e], [b, y, e], [b, top, e], [a, top, e], hex, true);
    g.tri(a, top, e, b, top, e, u, tip, e, hex, true);
  }
}

/** A flat band painted on a wall, between heights `lo` and `hi`, from `a` to `b` along it. */
function band(g: Geo, px: boolean, at: number, a: number, b: number, lo: number, hi: number, hex: string): void {
  const e = at + 0.005;
  if (px) g.quad([e, lo, b], [e, lo, a], [e, hi, a], [e, hi, b], hex, true);
  else g.quad([a, lo, e], [b, lo, e], [b, hi, e], [a, hi, e], hex, true);
}

/** The chimney of the lagoon: a slim shaft that flares into an upturned bell, so sparks fall back inside. */
function chimney(g: Geo, x: number, y: number, z: number, k: number, wall: string): void {
  g.box(x, y, z, 0.1 * k, 0.2 * k, 0.1 * k, wall);
  g.cyl(x, y + 0.2 * k, z, 0.06 * k, 0.12 * k, 0.1 * k, wall, 6, SHADOW);
  g.cyl(x, y + 0.3 * k, z, 0.125 * k, 0.125 * k, 0.02 * k, WHITE, 6, SHADOW);
}

/** A striped mooring pole standing in the water, with a gilt cap. `v` picks its colours. */
function pole(g: Geo, x: number, z: number, h: number, v: number): void {
  const a = [TERRACOTTA, LAGOON, LACQUER][v % 3]!,
    b = v % 3 === 2 ? BRASS : WHITE,
    n = 6,
    y0 = WATER_Y - 0.05;
  for (let i = 0; i < n; i++) g.cyl(x, y0 + (h * i) / n, z, 0.04, 0.04, h / n + 0.002, i % 2 ? b : a, 6);
  g.cyl(x, y0 + h, z, 0.055, 0.03, 0.05, BRASS, 6);
}

/** Channel markers: three plain piles driven in side by side and roped together, the tallest with a white head. */
function piles(g: Geo, x: number, z: number): void {
  const y0 = WATER_Y - 0.05;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4,
      h = 0.34 + i * 0.09;
    g.cyl(x + Math.cos(a) * 0.05, y0, z + Math.sin(a) * 0.05, 0.036, 0.032, h, TIMBER, 5, i === 2 ? WHITE : shiftHex(TIMBER, 0.1));
  }
  g.cyl(x, y0 + 0.26, z, 0.085, 0.085, 0.035, mixHex(BRASS, WHITE, 0.5), 6);
}

const WALLS = [PLASTER, OCHRE, STONE, ROSE, PLASTER, OCHRE, ROSE, STONE, PLASTER];

/**
 * A small house: plastered walls on a white footing, shuttered pointed windows on the two faces the camera sees, a
 * terracotta roof (hipped or gabled by turns) and one flared chimney. About a unit tall, so it hides little.
 */
function house(g: Geo, x: number, y: number, z: number, k: number, v: number): void {
  const wall = WALLS[v % WALLS.length]!,
    w = 0.8 * k,
    d = 0.72 * k,
    h = (0.6 + 0.16 * (v % 3)) * k;
  g.box(x, y, z, w, h, d, wall);
  g.box(x, y, z, w + 0.03, 0.07, d + 0.03, WHITE);
  g.box(x, y + h - 0.04, z, w + 0.06, 0.05, d + 0.06, WHITE);
  if (v % 2) g.roof(x, y + h + 0.01, z, w + 0.12, 0.3 * k, d + 0.14, TERRACOTTA);
  else g.pyramid(x, y + h + 0.01, z, w + 0.14, 0.34 * k, d + 0.14, TERRACOTTA);
  // The door and the windows.
  const fz = z + d / 2,
    fx = x + w / 2;
  arched(g, false, fz, x - w * 0.22, y + 0.07, 0.15 * k, 0.2 * k, SHADOW);
  const rows = h > 0.7 * k ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const wy = y + h - (0.3 + r * 0.3) * k;
    for (const u of [-0.24, 0.02, 0.26]) {
      if (r === rows - 1 && rows > 1 && u < -0.1) continue;
      arched(g, false, fz, x + u * w, wy, 0.09 * k, 0.11 * k, SHADOW);
      band(g, false, fz + 0.002, x + u * w - 0.06 * k, x + u * w + 0.06 * k, wy - 0.025, wy, WHITE);
    }
    for (const u of [-0.2, 0.18]) {
      arched(g, true, fx, z + u * d, wy, 0.09 * k, 0.11 * k, SHADOW);
      band(g, true, fx + 0.002, z + u * d - 0.06 * k, z + u * d + 0.06 * k, wy - 0.025, wy, WHITE);
    }
  }
  chimney(g, x + (v % 2 ? -0.2 : 0.18) * k, y + h + 0.1 * k, z - 0.12 * k, k, wall);
}

/** The palaces along the back: [centre x, width, height of the cornice above the sea, wall, which chimney carries a pigeon]. */
const PALACES: [number, number, number, string, number][] = [
  [3.8, 2.4, 2.6, ROSE, 0],
  [6.1, 1.8, 2.9, STONE, -0.48],
  [8.55, 2.7, 2.7, OCHRE, 0],
  [11.0, 1.8, 3.1, PLASTER, -0.38],
  [13.45, 2.7, 2.8, STONE, 0.67],
  [16.0, 2.0, 2.8, ROSE, 0],
  [18.1, 1.8, 2.4, OCHRE, 0],
  [20.9, 3.4, 2.55, STONE, 0],
];
/** How far a palace chimney's rim stands above its cornice (the pigeon's perch: see the eggs in the world data). */
const CHIMNEY_TOP = 0.32;

/**
 * A palace standing in the water at the back of the city, its front to the camera: a white water-storey, a brick
 * or plaster front with a gallery of pointed windows on the main floor, a cornice with a row of pointed stone
 * caps, and a low tiled roof behind it. Only what rises above the north bank is seen, so the detail is high up.
 */
function palace(g: Geo, x: number, w: number, top: number, wall: string, perch: number, i: number): void {
  const y0 = WATER_Y - 0.06,
    z = -0.03,
    d = 0.86,
    fz = z + d / 2,
    fx = x + w / 2;
  g.box(x, y0, z, w, top - y0, d, wall);
  g.box(x, y0, z, w + 0.04, 0.3, d + 0.04, WHITE);
  // The main floor: a white band with the gallery cut into it, and a row of small windows above.
  const floor = 1.8 + (i % 2) * 0.08,
    n = Math.max(3, Math.round(w / 0.36));
  band(g, false, fz, x - w / 2, fx, floor - 0.05, floor, WHITE);
  band(g, false, fz, x - w * 0.36, x + w * 0.36, floor, floor + 0.44, WHITE);
  for (let k = 0; k < n; k++) {
    const u = x - w * 0.36 + ((k + 0.5) / n) * w * 0.72;
    arched(g, false, fz + 0.002, u, floor + 0.04, 0.13, 0.22, SHADOW);
  }
  for (const s of [-1, 1]) arched(g, false, fz, x + s * w * 0.43, floor + 0.06, 0.1, 0.2, SHADOW);
  const upper = floor + 0.62;
  if (top - upper > 0.42) for (let k = 0; k < n; k++) arched(g, false, fz, x - w * 0.4 + ((k + 0.5) / n) * w * 0.8, upper, 0.09, 0.13, SHADOW);
  for (const u of [-0.2, 0.2]) {
    arched(g, true, fx, z + u * d, floor + 0.06, 0.1, 0.2, SHADOW);
    if (top - upper > 0.42) arched(g, true, fx, z + u * d, upper, 0.09, 0.13, SHADOW);
  }
  // Cornice, the pointed caps along it, and the roof set back behind them.
  g.box(x, top - 0.02, z, w + 0.08, 0.07, d + 0.08, WHITE);
  const caps = Math.round(w / 0.3);
  for (let k = 0; k < caps; k++) {
    const u = x - w / 2 + ((k + 0.5) / caps) * w;
    g.box(u, top + 0.05, fz - 0.03, 0.09, 0.07, 0.06, WHITE).pyramid(u, top + 0.12, fz - 0.03, 0.11, 0.1, 0.07, WHITE);
  }
  g.pyramid(x, top + 0.05, z - 0.06, w - 0.14, 0.26, d - 0.22, i % 2 ? ROOF_DARK : TERRACOTTA);
  // Chimneys: the perch (when there is one) and its twin at the other end.
  const cy = top + 0.05,
    at = perch || w * 0.3;
  for (const u of [at, -at * 0.8]) {
    const cx = x + u;
    g.box(cx, cy, 0.05, 0.1, CHIMNEY_TOP - 0.17, 0.1, wall);
    g.cyl(cx, cy + CHIMNEY_TOP - 0.17, 0.05, 0.06, 0.12, 0.1, wall, 6, SHADOW);
    g.cyl(cx, cy + CHIMNEY_TOP - 0.07, 0.05, 0.125, 0.125, 0.02, WHITE, 6, SHADOW);
  }
}

/** The black hull of a gondola along x, bow at +x, floating on y = 0: raised ends, a toothed iron at the prow. */
function gondolaHull(g: Geo, len: number): void {
  g.box(0, -0.04, 0, len * 0.56, 0.15, 0.3, LACQUER, true, shiftHex(LACQUER, 0.1));
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++) {
      const lift = s > 0 ? 0.045 : 0.06;
      g.box(s * len * (0.28 + 0.04 + i * 0.075), -0.04 + i * lift, 0, len * 0.08, 0.15, 0.3 - (i + 1) * 0.075, LACQUER, true);
    }
  // The prow iron and the curl at the stern.
  const bow = len * 0.5;
  g.box(bow + 0.015, 0.06, 0, 0.035, 0.26, 0.05, BRASS);
  for (let j = 0; j < 3; j++) g.box(bow + 0.06, 0.13 + j * 0.055, 0, 0.06, 0.025, 0.045, BRASS);
  g.box(-bow - 0.01, 0.12, 0, 0.04, 0.16, 0.05, BRASS);
  // Gilt along the rail, and a cushioned seat amidships.
  for (const sd of [-0.15, 0.15]) g.box(0, 0.105, sd, len * 0.56, 0.015, 0.02, BRASS);
  g.box(len * 0.06, 0.03, 0, 0.34, 0.09, 0.2, TERRACOTTA).box(len * 0.06 - 0.19, 0.03, 0, 0.05, 0.2, 0.2, TERRACOTTA);
}

/** The gondolier at the stern, facing the bow: striped shirt, straw hat with a ribbon, and the long oar over the side. */
function gondolier(g: Geo, x: number): void {
  g.box(x, 0.1, 0, 0.11, 0.2, 0.15, LACQUER);
  for (let i = 0; i < 4; i++) g.box(x, 0.3 + i * 0.05, 0, 0.14, 0.05, 0.19, i % 2 ? shiftHex(LAGOON, -0.12) : WHITE);
  g.sphere(x, 0.565, 0, 0.06, shiftHex(PLASTER, 0.06), 6);
  g.cyl(x, 0.6, 0, 0.12, 0.12, 0.02, mixHex(BRASS, WHITE, 0.45), 8).cyl(x, 0.62, 0, 0.07, 0.07, 0.05, mixHex(BRASS, WHITE, 0.45), 8);
  g.cyl(x, 0.62, 0, 0.073, 0.073, 0.02, TERRACOTTA, 8);
  // The oar slants aft and outboard, its blade in the water.
  g.push()
    .at(x + 0.06, 0.4, -0.12)
    .rotZ(0.75)
    .rotX(-0.5)
    .box(0, -0.62, 0, 0.03, 0.95, 0.03, TIMBER)
    .box(0, -0.72, 0, 0.035, 0.2, 0.08, TIMBER)
    .pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** Mooring poles: [x, z, height, colours]. All stand in the water, at the corners of tiles and hard by a quay. */
const POLES: [number, number, number, number][] = [
  // The three mooring places with a gondola tied up: two off the landing island and the square's own landing at
  // the eastern quay. The first pole of each wears the mask, when the mask is there.
  [8.45, 14.42, 0.86, 0],
  [7.5, 14.42, 0.72, 1],
  [15.45, 14.42, 0.86, 1],
  [14.52, 14.42, 0.72, 2],
  [23.05, 1.3, 0.86, 2],
  [23.1, 0.72, 0.72, 0],
  [23.08, 3.28, 0.78, 1],
  [22.86, 2.72, 0.7, 0],
  // The water behind the customs house, behind the south stair of the high bridge and behind the house on the
  // rio, which the walls hide.
  [4.3, 10.7, 0.86, 0],
  [5.28, 10.64, 0.8, 2],
  [12.3, 11.3, 0.8, 1],
  [13.28, 10.72, 0.74, 0],
  [12.3, 5.3, 0.86, 1],
  [13.2, 4.8, 0.74, 0],
  // Along the landing island, the Grand Canal and the rio.
  [10.5, 13.66, 0.7, 1],
  [12.5, 13.66, 0.76, 0],
  [17.5, 13.66, 0.76, 2],
  [7.5, 11.34, 0.7, 0],
  [10.5, 11.34, 0.74, 2],
  [16.5, 11.34, 0.74, 1],
  [8.5, 8.66, 0.7, 2],
  [12.5, 8.66, 0.76, 0],
  [16.5, 8.66, 0.7, 1],
  [11.5, 3.68, 0.9, 1],
  [15.5, 3.68, 0.84, 0],
  [19.5, 3.68, 0.9, 2],
  [10.5, 5.34, 0.7, 2],
  [16.5, 4.34, 0.74, 1],
];

const scenery: WorldArt['scenery'] = {
  /**
   * The walls that stand in the water: a white stone footing and a dark line of weed at the waterline, a coping
   * along the top of every tall wall, and on the long front of the north bank water doors and barred windows.
   */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          tall = t.y - WATER_Y > 0.5;
        band(g, px, at, u - 0.5, u + 0.5, WATER_Y, Math.min(t.y, WATER_Y + (tall ? 0.24 : 0.2)), WHITE);
        band(g, px, at + 0.002, u - 0.5, u + 0.5, WATER_Y, WATER_Y + 0.045, ALGAE);
        if (!tall) continue;
        band(g, px, at, u - 0.5, u + 0.5, t.y - 0.07, t.y, WHITE);
        const k = (t.x * 3 + t.z * 5) % 4;
        if (t.y - WATER_Y < 1) continue;
        if (k === 0) {
          // A water door, with its step.
          arched(g, px, at + 0.002, u, WATER_Y + 0.08, 0.3, 0.42, SHADOW);
          band(g, px, at + 0.004, u - 0.2, u + 0.2, WATER_Y + 0.045, WATER_Y + 0.1, WHITE);
        } else if (k === 2) {
          arched(g, px, at + 0.002, u - 0.2, WATER_Y + 0.5, 0.12, 0.16, SHADOW);
          arched(g, px, at + 0.002, u + 0.2, WATER_Y + 0.5, 0.12, 0.16, SHADOW);
        } else if (k === 3) band(g, px, at + 0.002, u - 0.05, u + 0.05, WATER_Y + 0.36, WATER_Y + 0.44, BRASS);
      }
    }
  },
  /**
   * What marks the water nothing floats on: pale wake lines and channel piles along the gondolas' lanes. (The
   * palaces and the mooring poles, which keep the rest, are items of their own.)
   */
  waterways(g) {
    const y = WATER_Y + 0.012;
    for (const [x0, z0, x1, z1] of GONDOLA_LANES) {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0),
        a = Math.floor(Math.min(along ? x0 : z0, along ? x1 : z1)),
        b = Math.ceil(Math.max(along ? x0 : z0, along ? x1 : z1)),
        c = along ? z0 : x0;
      for (let u = a; u <= b; u++) {
        const t = MAP.tile(along ? u : c, along ? c : u);
        if (!isWater(t) || MAP.bridgeOver(t!.x, t!.z)) continue;
        // Two short dashes a tile, staggered, like the track a hull leaves.
        for (const [du, dc] of [
          [-0.26, -0.13],
          [0.2, 0.12],
        ] as const) {
          const m = u + du,
            s = c + dc;
          if (along) g.quad([m - 0.2, y, s + 0.035], [m + 0.2, y, s + 0.035], [m + 0.2, y, s - 0.035], [m - 0.2, y, s - 0.035], RIPPLE, true);
          else g.quad([s - 0.035, y, m + 0.2], [s + 0.035, y, m + 0.2], [s + 0.035, y, m - 0.2], [s - 0.035, y, m - 0.2], RIPPLE, true);
        }
        if ((u - a) % 2 === 1) {
          const side = ((u - a) >> 1) % 2 ? 0.49 : -0.49;
          // On the western lane the piles keep to the seaward side, clear of the islands.
          if (along) piles(g, u + 0.5, c + side);
          else piles(g, c + 0.46, u + 0.5);
        }
      }
    }
  },
  palaces(g) {
    PALACES.forEach(([x, w, top, wall, perch], i) => palace(g, x, w, top, wall, perch, i));
  },
  poles(g) {
    for (const [x, z, h, v] of POLES) pole(g, x, z, h, v);
  },
  house(g, it, y) {
    house(g, it.x, y, it.z, it.scale, it.n ?? 0);
  },
  /** A tree in a stone ring: the one green thing on the north bank. */
  tree(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.26, 0.26, 0.09, WHITE, 8, shiftHex(BRICK, -0.1));
    g.cyl(x, y + 0.09, z, 0.05, 0.04, 0.42, TIMBER, 6);
    g.sphere(x, y + 0.72, z, 0.3, LEAF, 7)
      .sphere(x + 0.16, y + 0.62, z + 0.1, 0.2, shiftHex(LEAF, 0.04), 6)
      .sphere(x - 0.15, y + 0.66, z - 0.06, 0.2, shiftHex(LEAF, -0.04), 6);
  },
  /** A small arcade at Her foot: three pointed bays under a flat roof with a rail. */
  loggia(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.9, 0.05, 0.62, WHITE);
    for (const u of [-0.39, -0.13, 0.13, 0.39]) g.box(x + u, y + 0.05, z + 0.24, 0.07, 0.5, 0.07, WHITE);
    g.box(x, y + 0.05, z - 0.14, 0.84, 0.5, 0.3, ROSE);
    for (const u of [-0.26, 0, 0.26]) arched(g, false, z + 0.01, x + u, y + 0.07, 0.14, 0.26, SHADOW);
    g.box(x, y + 0.55, z, 0.94, 0.08, 0.66, WHITE);
    g.pyramid(x, y + 0.63, z, 0.86, 0.2, 0.58, TERRACOTTA);
  },
  /** A street lamp: an iron post with three rose glass lanterns. */
  lamp(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.07, 0.05, 0.08, LACQUER, 6).cyl(x, y + 0.08, z, 0.022, 0.022, 0.56, LACQUER, 5);
    g.box(x, y + 0.56, z, 0.34, 0.02, 0.02, LACQUER);
    for (const [dx, dy] of [
      [-0.16, 0.5],
      [0.16, 0.5],
      [0, 0.66],
    ] as const) {
      g.box(x + dx, y + dy, z, 0.075, 0.1, 0.075, shiftHex(PLASTER, 0.1));
      g.pyramid(x + dx, y + dy + 0.1, z, 0.1, 0.05, 0.1, LACQUER);
    }
  },
  /** Water stairs at the end of the north quay, going down into the rio. */
  steps(g, it, y) {
    const { x, z } = it;
    // Four treads down the face of the wall, each standing in the water.
    const foot = WATER_Y - 0.05;
    for (let i = 0; i < 4; i++) g.box(x - 0.1, foot, z + 0.5 + 0.05 * (i + 0.5), 0.5, y - ((y - WATER_Y) * (i + 1)) / 5 - foot, 0.05, WHITE);
    g.cyl(x + 0.3, y, z + 0.32, 0.06, 0.05, 0.2, shiftHex(BRICK, -0.12), 6, WHITE);
    g.cyl(x - 0.32, y, z + 0.1, 0.11, 0.1, 0.22, TIMBER, 8, shiftHex(TIMBER, 0.08));
  },
  /** A market stall under a striped awning. `n` 0 sells fruit, 1 sells fish. */
  stall(g, it, y) {
    const { x, z } = it,
      fish = it.n === 1,
      a = fish ? LAGOON : TERRACOTTA;
    g.box(x, y, z, 0.62, 0.22, 0.36, TIMBER);
    for (const [dx, dz] of [
      [-0.3, -0.18],
      [0.3, -0.18],
      [-0.3, 0.2],
      [0.3, 0.2],
    ] as const)
      g.box(x + dx, y, z + dz, 0.03, dz > 0 ? 0.5 : 0.62, 0.03, TIMBER);
    // The awning slopes to the front, in six stripes.
    for (let i = 0; i < 6; i++) {
      const u = x - 0.3 + (i + 0.5) * 0.11,
        hex = i % 2 ? WHITE : a;
      g.quad([u - 0.055, y + 0.52, z + 0.26], [u + 0.055, y + 0.52, z + 0.26], [u + 0.055, y + 0.64, z - 0.22], [u - 0.055, y + 0.64, z - 0.22], hex);
      g.quad([u - 0.055, y + 0.46, z + 0.262], [u + 0.055, y + 0.46, z + 0.262], [u + 0.055, y + 0.52, z + 0.262], [u - 0.055, y + 0.52, z + 0.262], hex);
    }
    for (let i = 0; i < 4; i++) {
      const u = x - 0.21 + i * 0.14;
      if (fish) g.box(u, y + 0.22, z + 0.02, 0.1, 0.03, 0.22, i % 2 ? WHITE : shiftHex(LAGOON, 0.16));
      else g.sphere(u, y + 0.26, z + 0.04, 0.045, i % 2 ? BRASS : TERRACOTTA, 5).sphere(u + 0.03, y + 0.26, z - 0.08, 0.045, i % 2 ? TERRACOTTA : LEAF, 5);
    }
  },
  /** The well-head of the square: carved stone, an iron arch over it, a bucket on the rim. */
  well(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.36, 0.36, 0.05, WHITE, 8).cyl(x, y + 0.05, z, 0.3, 0.3, 0.05, WHITE, 8);
    g.cyl(x, y + 0.1, z, 0.17, 0.22, 0.3, STONE, 8, SHADOW);
    g.cyl(x, y + 0.4, z, 0.25, 0.25, 0.04, WHITE, 8, LACQUER);
    for (const s of [-1, 1]) g.box(x + s * 0.2, y + 0.44, z, 0.025, 0.3, 0.025, LACQUER);
    g.box(x, y + 0.74, z, 0.43, 0.025, 0.025, LACQUER);
    g.cyl(x + 0.1, y + 0.44, z + 0.14, 0.05, 0.06, 0.1, BRASS, 6, SHADOW);
  },
  /** A bronze flagstaff on a carved foot, with a long swallow-tailed pennant. */
  flagstaff(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.16, 0.12, 0.1, WHITE, 8).cyl(x, y + 0.1, z, 0.08, 0.05, 0.2, shiftHex(BRASS, -0.16), 8);
    g.cyl(x, y + 0.3, z, 0.022, 0.016, 1.05, TERRACOTTA, 5);
    g.sphere(x, y + 1.38, z, 0.035, BRASS, 6);
    for (let i = 0; i < 4; i++) g.box(x + 0.08 + i * 0.1, y + 1.22 - i * 0.012, z, 0.1, 0.12 - i * 0.02, 0.012, i % 2 ? BRASS : TERRACOTTA);
  },
  /** Cargo on the quay: crates, a barrel and a coil of rope. */
  crates(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot).scale(it.scale);
    g.box(-0.16, 0, -0.08, 0.3, 0.26, 0.3, TIMBER).box(-0.16, 0.26, -0.08, 0.2, 0.18, 0.2, shiftHex(TIMBER, 0.08));
    g.box(0.2, 0, -0.14, 0.24, 0.2, 0.24, shiftHex(TIMBER, 0.05));
    g.cyl(0.18, 0, 0.2, 0.1, 0.1, 0.24, shiftHex(TIMBER, -0.05), 8, shiftHex(TIMBER, 0.1));
    g.cyl(-0.2, 0, 0.26, 0.11, 0.11, 0.05, mixHex(BRASS, WHITE, 0.5), 8, TIMBER);
    g.pop();
  },
  /** The barge the marchers came on, tied up at the landing stage: a broad hull and a furled rust sail. */
  barge(g, it) {
    g.push()
      .at(it.x - 0.06, WATER_Y, it.z)
      .rotY(Math.PI / 2);
    g.box(0, -0.04, 0, 0.82, 0.2, 0.44, TIMBER, true, shiftHex(TIMBER, 0.1));
    g.box(0.47, 0, 0, 0.14, 0.2, 0.32, TIMBER, true).box(-0.47, 0, 0, 0.14, 0.2, 0.34, TIMBER, true);
    g.box(0.1, 0.16, 0, 0.3, 0.12, 0.3, shiftHex(TIMBER, 0.12));
    g.cyl(-0.12, 0.16, 0, 0.025, 0.02, 0.7, LACQUER, 5);
    g.box(-0.12, 0.74, 0, 0.5, 0.05, 0.07, TERRACOTTA).box(-0.12, 0.69, 0, 0.44, 0.05, 0.05, ROOF_DARK);
    g.pop();
  },
  /** A gondola at its mooring, nobody aboard. */
  gondola(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(-it.rot);
    gondolaHull(g, 1.45 * it.scale);
    g.pop();
  },
};

// ───────────────────────────── bridges ─────────────────────────────

/**
 * A stone bridge. The deck is a thin slab, bare and a full tile wide like the road; under each edge of it a rib
 * springs from one bank to the other: a pale ring of arch-stones with a keystone, and a band of stone under the
 * deck, with open air between the two. Nothing stands between the ribs, so the water shows through under the deck. Where the deck goes on over a quay (the high
 * bridge does, and the road comes back along that quay underneath) the quay has an arch of its own, squarer and
 * as high as the deck allows, and the two arches share a slim pier that stands in the water at the quay's edge.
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
  /** A box at `u` along the span and `sd` across it. */
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.1, 0, 1, 0.1, 1, WHITE, pal.path);
  const under = first.y - 0.1;
  // One arch for each run of deck tiles over the same kind of ground: [first tile, tiles, over water].
  const bays: [number, number, boolean][] = [];
  span.tiles.forEach((t, i) => {
    const wet = t.under === 'WATER',
      bay = bays[bays.length - 1];
    if (bay && bay[2] === wet) bay[1]++;
    else bays.push([i, 1, wet]);
  });
  for (const [i0, len, wet] of bays) {
    const start = u0 + dir * (i0 - 0.5),
      foot = wet ? WATER_Y : span.tiles[i0]!.ground,
      rise = under - foot - 0.03,
      segs = 9 * len;
    // From foot to foot: half an ellipse over water, a squarer opening (room for a Brute) over a quay.
    const curve = (k: number): number => foot + rise * Math.sqrt(Math.max(0, 1 - Math.abs((2 * (k + 0.5)) / segs - 1) ** (wet ? 2 : 5)));
    for (const sd of [-0.44, 0.44]) {
      for (let k = 0; k < segs; k++) {
        const y = curve(k),
          u = start + dir * ((k + 0.5) / segs) * len,
          w = len / segs + 0.01;
        // The spandrel is open: a band of stone under the deck and the ring of the arch, with air between them, so
        // that whoever walks the quay behind the bridge is seen through it.
        const fill = Math.max(y, under - 0.3);
        if (under - fill > 0.004) put(u, fill, sd, w, under - fill, 0.1, STONE);
        // The ring: each stone reaches down to its lower neighbour, so the steep ends of the arch stay unbroken.
        const lo = Math.max(foot - (wet ? 0.05 : 0), Math.min(y, curve(Math.max(0, k - 1)), curve(Math.min(segs - 1, k + 1))) - 0.13);
        put(u, lo, sd * 1.012, w, Math.min(y, under) - lo, 0.12, WHITE);
      }
      put(start + dir * len * 0.5, under - 0.2, sd * 1.03, 0.16, 0.2, 0.13, WHITE);
    }
  }
  // The deck's shade on the water, so the arch stands clear of it.
  for (const t of span.tiles)
    if (t.under === 'WATER') put(ax ? t.x : t.z, WATER_Y + 0.004, 0, 1, 0.004, 0.84, shiftHex(pal.waterDeep, -0.05));
}

// ───────────────────────────── Her ─────────────────────────────

/** Her, the bell tower. The numbers are in her own units; `HER` scales them so that she stands about four tall. */
const HER = 0.98;
const SHAFT = { w: 0.78, y: 0.3, h: 2.12 };
/** Where the bell hangs, above her foot (for the live bell in `animate`). */
const BELL_Y = (SHAFT.y + SHAFT.h + 0.08 + 0.46) * HER;

function monument(g: Geo, pal: Palette): void {
  g.push().scale(HER);
  const { w, y: y0, h } = SHAFT,
    r = w / 2;
  // Three steps of white stone.
  g.box(0, 0, 0, 1.04, 0.1, 1.04, WHITE).box(0, 0.1, 0, 0.94, 0.1, 0.94, WHITE).box(0, 0.2, 0, 0.86, 0.1, 0.86, STONE);
  // The shaft: brick, with a white pilaster up every corner and two shallow blind panels a face.
  g.box(0, y0, 0, w, h, w, pal.cliff);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (r - 0.04), y0, sz * (r - 0.04), 0.13, h, 0.13, WHITE);
  for (const px of [false, true]) {
    for (const u of [-0.13, 0.13]) band(g, px, r, u - 0.085, u + 0.085, y0 + 0.5, y0 + 1.5, shiftHex(pal.cliff, -0.045));
    // The stair's slit windows climb round the corner.
    for (let i = 0; i < 3; i++) arched(g, px, r + 0.002, (px ? 0.13 : -0.13) * (i % 2 ? -1 : 1), y0 + 0.62 + i * 0.3 + (px ? 0.15 : 0), 0.045, 0.1, SHADOW);
    band(g, px, r, -r, r, y0 + 1.56, y0 + 1.62, WHITE);
  }
  arched(g, false, r + 0.002, 0, y0, 0.2, 0.3, SHADOW);
  // The clock, on both faces the camera sees: a gilt ring, a pale dial, two hands at ten to two.
  const cy = y0 + 1.86;
  for (const px of [false, true]) {
    g.push();
    if (px) g.at(r + 0.012, cy, 0).rotZ(-Math.PI / 2);
    else g.at(0, cy, r + 0.012).rotX(Math.PI / 2);
    g.disc(0, 0, 0, 0.2, BRASS, 16).disc(0, 0.004, 0, 0.16, WHITE, 16).disc(0, 0.008, 0, 0.025, LACQUER, 8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.disc(Math.cos(a) * 0.13, 0.008, Math.sin(a) * 0.13, i % 3 ? 0.008 : 0.014, LACQUER, 5);
    }
    g.pop();
    const e = r + 0.024;
    for (const [a, len] of [
      [-1.05, 0.085],
      [1.05, 0.125],
    ] as const) {
      const s = Math.sin(a) * len,
        c = Math.cos(a) * len;
      if (px) g.quad([e, cy - 0.012, 0.012], [e, cy - 0.012, -0.012], [e, cy + c, -s - 0.01], [e, cy + c, -s + 0.01], LACQUER, true);
      else g.quad([-0.012, cy - 0.012, e], [0.012, cy - 0.012, e], [s + 0.01, cy + c, e], [s - 0.01, cy + c, e], LACQUER, true);
    }
  }
  // The bell chamber: white piers, two pointed openings a face, the bell inside (it is live: see `animate`).
  const y1 = y0 + h;
  g.box(0, y1, 0, w + 0.18, 0.08, w + 0.18, WHITE);
  const yb = y1 + 0.08,
    hb = 0.56,
    rb = (w + 0.04) / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (rb - 0.07), yb, sz * (rb - 0.07), 0.14, hb, 0.14, WHITE);
  for (const s of [-1, 1]) g.box(0, yb, s * (rb - 0.05), 0.07, hb, 0.07, WHITE).box(s * (rb - 0.05), yb, 0, 0.07, hb, 0.07, WHITE);
  for (const s of [-1, 1]) {
    g.box(0, yb + hb - 0.12, s * (rb - 0.05), w, 0.12, 0.08, WHITE).box(s * (rb - 0.05), yb + hb - 0.12, 0, 0.08, 0.12, w, WHITE);
    g.box(0, yb, s * (rb - 0.03), w, 0.1, 0.04, STONE).box(s * (rb - 0.03), yb, 0, 0.04, 0.1, w, STONE);
  }
  g.box(0, yb, 0, w - 0.1, 0.03, w - 0.1, SHADOW);
  // Cornice, a row of little caps, the attic, and the copper spire gone green.
  const y2 = yb + hb;
  g.box(0, y2, 0, w + 0.22, 0.07, w + 0.22, WHITE);
  for (const s of [-1, 1])
    for (const u of [-0.36, -0.12, 0.12, 0.36]) {
      g.pyramid(u, y2 + 0.07, s * (r + 0.06), 0.09, 0.12, 0.09, WHITE);
      g.pyramid(s * (r + 0.06), y2 + 0.07, u, 0.09, 0.12, 0.09, WHITE);
    }
  g.box(0, y2 + 0.07, 0, w - 0.14, 0.24, w - 0.14, pal.cliff).box(0, y2 + 0.27, 0, w - 0.08, 0.05, w - 0.08, WHITE);
  g.pyramid(0, y2 + 0.32, 0, w - 0.1, 0.92, w - 0.1, VERDIGRIS);
  // The vane: a gilt ball and a pennant that points down the wind.
  const yt = y2 + 1.24;
  g.cyl(0, yt - 0.04, 0, 0.018, 0.012, 0.22, BRASS, 5).sphere(0, yt + 0.02, 0, 0.05, BRASS, 6);
  g.box(0.1, yt + 0.12, 0, 0.2, 0.05, 0.014, BRASS).pyramid(0, yt + 0.18, 0, 0.04, 0.07, 0.04, BRASS);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const svg = (body: string, w: number, h: number): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${body}</svg>`)}")`;

/** How far above the bottom of the screen the lagoon meets the sky: clear of the interface's bars (`--foot`). */
const HORIZON = 'calc(var(--foot, 90px) + 9vmin)';
/** A far shore: low roofs, a few flared chimneys and two plain towers, all one flat tone. */
const SHORE = svg(
  `<path d='M0,40 V31 H14 V27 H22 V30 H37 V24 H41 V19 H44 V24 H58 V29 H73 V26 H80 V12 L83,7 L86,12 V26 H97 V30 H118 V25 H131 V28 H150 V22 H154 V17 H157 V22 H171 V29 H190 V26 H204 V30 H222 V24 H236 V15 L239,10 L242,15 V24 H255 V29 H276 V27 H290 V31 H300 V40 Z' fill='${mixHex(LAGOON, STONE, 0.55)}'/>`,
  300,
  40,
);
/** One tile of slow water for the foot of the screen: a soft crest that meets itself at the tile's edge. */
const swell = (fill: string): string =>
  svg(`<path d='M0,6 C14,6 16,2 28,2 S42,6 50,6 S66,2 78,2 S92,6 100,6 V40 H0 Z' fill='${fill}'/>`, 100, 40);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(248,242,229,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** A travelling gondola, bow to stern. Short enough to turn about on the lane without crossing into the next tile's hull. */
const GONDOLA_LENGTH = 1.24;
/** Seconds for a gondola to go the length of its lane and come back. */
const GONDOLA_PERIOD = [96, 132, 84];
/** The share of each pass spent turning round at the end of the lane. */
const TURN = 0.07;

function animate(ctx: AnimateCtx): Animator {
  const { group, map } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();

  // Three gondolas, each one mesh: hull, gondolier, and now and then a passenger under a parasol.
  const boats = GONDOLA_LANES.map((_, i) => {
    const g = new Geo();
    gondolaHull(g, GONDOLA_LENGTH);
    gondolier(g, -0.43);
    if (i !== 1) {
      g.box(0.12, 0.12, 0, 0.12, 0.2, 0.16, i ? ROSE : OCHRE).sphere(0.12, 0.38, 0, 0.055, shiftHex(PLASTER, 0.06), 6);
      g.cyl(0.12, 0.32, 0.02, 0.012, 0.012, 0.3, LACQUER, 4).cone(0.12, 0.6, 0.02, 0.2, 0.09, i ? WHITE : TERRACOTTA, 8);
    }
    const m = new THREE.Mesh(g.build(), mat);
    m.name = 'gondola';
    group.add(m);
    return m;
  });

  // Her bell, hung in the open chamber.
  const mon = map.monument;
  const bg = new Geo();
  bg.cyl(0, -0.3, 0, 0.19, 0.1, 0.2, BRASS, 8, shiftHex(BRASS, -0.1)).cyl(0, -0.1, 0, 0.1, 0.05, 0.06, BRASS, 8);
  bg.cyl(0, -0.36, 0, 0.035, 0.035, 0.07, LACQUER, 5).box(0, -0.04, 0, 0.5, 0.05, 0.05, TIMBER);
  const bell = new THREE.Mesh(bg.build(), mat);
  bell.name = 'bell';
  bell.position.set(mon.x, mon.y + BELL_Y, mon.z);
  group.add(bell);

  /** Seconds left of the swell after the Striker's hammer, when everything afloat rocks harder. */
  let heave = 0;
  /** The bell rings out when a wave is cleared, then settles. */
  let peal = 0;

  return (time, dt, events) => {
    for (const e of events) {
      if (e.type === 'fx' && e.s === 'acquaAlta') heave = 3;
      else if (e.type === 'waveCleared' || e.type === 'victory') peal = 4;
    }
    heave = Math.max(0, heave - dt);
    peal = Math.max(0, peal - dt);
    const rock = calm ? 0 : 1 + 3 * ease(heave / 3) * Math.min(1, (3 - heave) * 4);

    boats.forEach((b, i) => {
      const [x0, z0, x1, z1] = GONDOLA_LANES[i]!;
      // One pass out and one back. The boat eases away from each end, and turns about while it is all but still.
      const p = calm ? 0.36 : ((time / GONDOLA_PERIOD[i]! + i * 0.37) % 1) * 2,
        back = p >= 1,
        q = back ? p - 1 : p,
        f = back ? 1 - ease(q) : ease(q);
      const heading = Math.atan2(z1 - z0, x1 - x0) + (back ? Math.PI : 0),
        turn = q > 1 - TURN ? ease((q - (1 - TURN)) / TURN) * Math.PI : 0;
      b.position.set(x0 + (x1 - x0) * f, WATER_Y + (calm ? 0 : Math.sin(time * 0.9 + i * 2) * 0.012 * rock), z0 + (z1 - z0) * f);
      b.rotation.set(calm ? 0 : Math.sin(time * 0.7 + i) * 0.025 * rock, -(heading + turn), 0);
    });

    // A slow swing; a wider one for a few seconds after a wave is cleared.
    bell.rotation.z = calm ? 0 : Math.sin(time * 1.3) * (0.06 + 0.3 * ease(peal / 4));
  };
}

// The Striker's hammer: the canals heave outward from the blow, and every hull it reaches throws spray.
registerFx('acquaAlta', (fx, ctx, e, y) => {
  const r = e.x2 || 5;
  fx.ring(e.x, y, e.z, 0.6, r, 1.1, TINT.foam, 0.6);
  fx.ring(e.x, y, e.z, 0.3, r * 0.8, 1.1, ctx.pal.water, 0.5, 0.15);
  fx.ring(e.x, y, e.z, 0.2, r * 0.55, 1.1, TINT.foam, 0.4, 0.3);
  fx.burst(e.x, y + 0.2, e.z, 16, TINT.foam, 2.6, 0.7, 1, K.drop, 1.2);
  ctx.kick(0.03);
});
registerFx('tossed', (fx, ctx, e) => {
  fx.burst(e.x, WATER_Y + 0.1, e.z, 9, TINT.foam, 1.6, 0.6, 0.9, K.drop, 1.4);
  fx.ring(e.x, WATER_Y + 0.02, e.z, 0.25, 0.9, 0.9, ctx.pal.water, 0.5);
});
// The Columbine's spring lets go: a ring of brass sparks at her feet.
registerFx('windUp', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.5, e.z, 12, BRASS, 2.2, 0.5, 0.8, K.spark, 0.8);
  fx.ring(e.x, y, e.z, 0.3, 1.4, 0.5, BRASS, 0.5);
});

export const venice: WorldArt = {
  scenery,
  monument,
  skins: {
    // Canal Rat: small, grey-brown, all ears and tail.
    runner: { body: '#7C6E66', trim: PLASTER, prop: LACQUER, head: -1, features: ['ears', 'snout', 'tail'] },
    // Clockwork Bravo: a wind-up swordsman in plum under a flat black hat.
    soldier: { body: def.palette.enemy, trim: BRASS, prop: LACQUER, head: 2, features: ['eyes', 'scarf'] },
    // Maskbearer: a porter behind one enormous carnival mask, white with a long nose.
    shieldbearer: { body: LACQUER, trim: WHITE, prop: WHITE, head: 1, features: ['longSnout'], pale: BRASS },
    // Brass Pigeon: a clockwork bird, brass wings on a dark body.
    flyer: { body: '#4A5560', trim: BRASS, prop: LACQUER, head: -1, features: ['beak', 'plumeTail'] },
    // Furnace Golem: a slab of dark glass with the fire still in it.
    brute: { body: '#3F4A56', trim: TERRACOTTA, prop: BRASS, head: -1, features: ['glow', 'eye'], pale: '#FFD9A0' },
  },
  eggs: {
    // Asleep in the gondola: a ginger cat curled nose to tail.
    'venice.cat': (g) => {
      const fur = mixHex(TERRACOTTA, BRASS, 0.5);
      g.dome(0, 0.03, 0, 0.1, fur, 8, 3, 0.7);
      g.sphere(0.09, 0.07, 0.04, 0.05, fur, 6);
      g.pyramid(0.07, 0.11, 0.02, 0.03, 0.04, 0.03, fur).pyramid(0.11, 0.11, 0.06, 0.03, 0.04, 0.03, fur);
      g.box(-0.04, 0.03, 0.1, 0.14, 0.03, 0.03, WHITE);
    },
    // The mask, face to the camera: white, with a long nose and a terracotta ribbon either side.
    'venice.mask': (g) => {
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0.05, 0.2, 0.13, 0.03, WHITE);
      g.box(-0.05, 0.07, 0.068, 0.05, 0.03, 0.004, LACQUER).box(0.05, 0.07, 0.068, 0.05, 0.03, 0.004, LACQUER);
      g.pyramid(0, 0.02, 0.1, 0.04, 0.05, 0.1, WHITE);
      g.box(-0.13, 0.03, 0.04, 0.06, 0.03, 0.01, TERRACOTTA).box(0.13, 0.03, 0.04, 0.06, 0.03, 0.01, TERRACOTTA);
      g.pop();
    },
    // The pigeon on the chimney, in a hat folded from a sheet of paper.
    'venice.pigeon': (g) => {
      g.push().rotY(Math.PI / 4);
      g.sphere(0, 0.07, 0, 0.065, '#6C7780', 6).sphere(0, 0.15, 0.04, 0.04, '#6C7780', 6);
      g.box(0, 0.05, -0.08, 0.05, 0.03, 0.08, '#56606A').pyramid(0, 0.135, 0.085, 0.02, 0.02, 0.04, BRASS);
      g.roof(0, 0.185, 0.035, 0.16, 0.08, 0.05, WHITE);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a pale morning sun in the haze, and where the lagoon meets the sky a far shore of roofs and towers.
    { depth: 0, name: 'sun', css: `left:16%;top:12%;width:22vmin;height:22vmin;border-radius:50%;background:radial-gradient(${WHITE} 30%,rgba(248,242,229,0) 70%);opacity:.75` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(LAGOON, STONE, 0.6)},${mixHex(LAGOON, STONE, 0.3)} 14vmin,${LAGOON});opacity:.5`,
    },
    {
      depth: 0,
      name: 'shore',
      css: `left:-8%;bottom:${HORIZON};width:116%;height:7vmin;background:${SHORE} 0 100%/64vmin 7vmin repeat-x;opacity:.42`,
    },
    // Mid: long flat clouds, and a far gondola of mist that never arrives.
    { depth: 1, css: `left:54%;top:16%;width:46vmin;height:7vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 560 } },
    { depth: 1, css: `left:8%;top:30%;width:34vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 680 } },
    { depth: 1, css: `left:76%;top:40%;width:40vmin;height:6vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 760 } },
    // Near: mist lying on the water.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 3vmin);width:120%;height:9vmin;background:linear-gradient(rgba(246,233,216,0),rgba(246,233,216,.6),rgba(246,233,216,0))`,
      motion: { kind: 'breathe', period: 15, amount: 0.35 },
    },
    {
      depth: 2,
      css: `left:-34vmin;bottom:-2vmin;width:calc(100% + 68vmin);height:11vmin;background:${swell(mixHex(LAGOON, STONE, 0.25))} 0 0/34vmin 11vmin repeat-x;opacity:.4`,
      motion: [
        { kind: 'slide', period: 70, x: 34 },
        { kind: 'bob', period: 9, y: 0.35 },
      ],
    },
    // Front: the near swell.
    {
      depth: 3,
      css: `left:-44vmin;bottom:-2vmin;width:calc(100% + 88vmin);height:7vmin;background:${swell(LAGOON)} 0 0/44vmin 7vmin repeat-x;opacity:.5`,
      motion: [
        { kind: 'slide', period: 58, x: -44 },
        { kind: 'bob', period: 7, y: 0.45 },
      ],
    },
  ],
  bridge,
  /** The Champion as a gondolier: striped shirt, straw hat with a ribbon, and the long oar for a weapon. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, LACQUER).box(0.1, 0, 0, 0.13, 0.42, 0.15, LACQUER);
    for (let i = 0; i < 5; i++) g.box(0, 0.42 + i * 0.1, 0, 0.46, 0.1, 0.28, i % 2 ? shiftHex(LAGOON, -0.12) : WHITE);
    g.box(0, 0.46, 0, 0.48, 0.07, 0.3, TERRACOTTA);
    g.box(-0.3, 0.5, 0, 0.12, 0.4, 0.14, WHITE).box(0.3, 0.5, 0, 0.12, 0.4, 0.14, WHITE);
    g.sphere(0, 1.08, 0, 0.15, shiftHex(PLASTER, 0.06), 6);
    const straw = mixHex(BRASS, WHITE, 0.45);
    g.cyl(0, 1.17, 0, 0.3, 0.3, 0.04, straw, 10).cyl(0, 1.21, 0, 0.17, 0.17, 0.1, straw, 10).cyl(0, 1.21, 0, 0.175, 0.175, 0.04, TERRACOTTA, 10);
    g.box(0.34, 0.05, 0.12, 0.045, 1.5, 0.045, shiftHex(pal.path, -0.28)).box(0.34, 1.4, 0.12, 0.05, 0.36, 0.14, shiftHex(pal.path, -0.2));
  },
  animate,
};
