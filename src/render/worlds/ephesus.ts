import * as THREE from 'three';
import { ephesus as def } from '../../data/bonus/ephesus';
import type { Palette } from '../../data/types';
import { waterLevel } from '../../sim/events/ephesus';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { marshBoar } from '../bosses/marshBoar';
import { moonStag } from '../bosses/moonStag';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl, swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('moonStag', moonStag);
registerBoss('marshBoar', marshBoar);

/**
 * The Temple of Artemis at Ephesus, towards evening: a violet sky going to gold at the horizon, the marsh in reed
 * green and still water, and at the back, on its terrace of firm ground, the temple in marble cream. Everything that
 * stands up is kept to the back of the board (the cypresses, the stoa, the temple itself); the marsh and the harbour
 * in front of it are dressed low, in reeds, tussocks, jars and nets, so that the causeways are always in sight and
 * only the forest of columns stands over the water. Everything is a tint of the world's six hues.
 */
const C = def.palette.colors;
const MARBLE = C.marble!,
  REED = C.reed!,
  MARSH = C.marsh!,
  HONEY = C.honey!,
  DUSK = C.dusk!,
  CYPRESS = C.cypress!;
const WHITE = shiftHex(MARBLE, 0.04, 0.7);
/** Marble in shadow: what is behind a column, under an eave, inside a doorway. */
const SHADE = mixHex(MARBLE, DUSK, 0.3);
const DEEP = mixHex(MARBLE, DUSK, 0.62);
const DARK = mixHex(DUSK, '#1E1A2C', 0.55);
/** The paving of the firm ground: grey-violet stone, so that the cream of the sacred way is the road and nothing else is. */
const PAVE = mixHex(mixHex(MARBLE, DUSK, 0.24), '#B9AE9A', 0.35);
const PAVE_DARK = shiftHex(PAVE, -0.05);
const ROOF = mixHex(MARBLE, HONEY, 0.3);
const ROOF_DARK = shiftHex(ROOF, -0.07);
const GILT = shiftHex(HONEY, 0.04);
const BRONZE = mixHex(HONEY, '#5A4630', 0.5);
const STRAW = mixHex(HONEY, MARBLE, 0.45);
const REED_DARK = shiftHex(REED, -0.1);
const REED_PALE = mixHex(REED, STRAW, 0.5);
/** A cattail's head, and wet timber. */
const TIMBER = mixHex(CYPRESS, '#5A4632', 0.6);
const TIMBER_PALE = mixHex(TIMBER, MARBLE, 0.4);
const MUD = mixHex('#6B5B45', MARSH, 0.25);
const MUD_DARK = shiftHex(MUD, -0.08);
const CYPRESS_DARK = shiftHex(CYPRESS, -0.06);
const LAUREL = mixHex(CYPRESS, REED, 0.5);
const TAMARISK = mixHex(REED, '#D9B6C0', 0.4);
const CLAY = mixHex(HONEY, '#B5613F', 0.4);
const HERON = mixHex(MARBLE, '#7C8AA0', 0.6);
const FLAME = '#F2B24A';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;

/** Repeatable scatter: the marsh must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
/** The reed causeway: the stretch of road laid in planks over piles, between the stone causeway and the river. */
const isPlankRoad = (t: Tile): boolean => t.type === 'PATH' && t.y === 0.5 && t.x >= 9 && t.z >= 9 && t.z <= 11;

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle painted on a wall. `px` true: the wall faces +x (at x = `at`); false: it faces +z (at z = `at`). `u` is its centre along the wall. */
function pane(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, lift = 0.006): void {
  const e = at + lift,
    a = u - w / 2,
    b = u + w / 2;
  if (px) g.quad([e, y, b], [e, y, a], [e, y + h, a], [e, y + h, b], hex, true);
  else g.quad([a, y, e], [b, y, e], [b, y + h, e], [a, y + h, e], hex, true);
}

/** A flat rectangle painted on the ground at height `y`, from (x0, z0) to (x1, z1). */
function laid(g: Geo, y: number, x0: number, z0: number, x1: number, z1: number, hex: string): void {
  g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], hex, true);
}

/** A clump of reeds: thin stalks leaning a little every way, some with a dark head. `spread` is the clump's radius. */
function reeds(g: Geo, x: number, y: number, z: number, n: number, spread: number, tall: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = rnd(seed + i) * Math.PI * 2,
      r = spread * Math.sqrt(rnd(seed + i * 3 + 1)),
      h = tall * (0.6 + 0.4 * rnd(seed + i * 7 + 2)),
      hex = [REED, REED_PALE, REED_DARK, STRAW][i % 4]!;
    g.push().at(x + Math.cos(a) * r, y, z + Math.sin(a) * r).rotZ((rnd(seed + i * 5) - 0.5) * 0.36).rotX((rnd(seed + i * 11) - 0.5) * 0.36);
    g.box(0, 0, 0, 0.026, h, 0.026, hex);
    if (i % 3 === 0) g.box(0, h - 0.02, 0, 0.05, 0.11, 0.05, TIMBER);
    g.pop();
  }
}

/** A cypress: a short trunk and a narrow dark flame of a tree, in three stacked cones. */
function cypress(g: Geo, x: number, y: number, z: number, k: number, v: number): void {
  const h = (1.5 + (v % 3) * 0.22) * k,
    r = 0.2 * k;
  g.cyl(x, y, z, 0.045 * k, 0.04 * k, 0.2 * k, TIMBER, 5);
  g.cyl(x, y + 0.16 * k, z, r, r * 0.86, h * 0.34, v % 2 ? CYPRESS : CYPRESS_DARK, 7);
  g.cyl(x, y + 0.16 * k + h * 0.34, z, r * 0.86, r * 0.5, h * 0.34, CYPRESS, 7);
  g.cone(x, y + 0.16 * k + h * 0.68, z, r * 0.5, h * 0.36, v % 2 ? CYPRESS_DARK : CYPRESS, 7);
}

/** A column on its own: a base, a slender shaft and a spreading capital. Local to (x, y, z); `h` to the top of the capital. */
function column(g: Geo, x: number, y: number, z: number, h: number, r: number, hex: string, sides = 6): void {
  g.box(x, y, z, r * 3, 0.045, r * 3, hex);
  g.cyl(x, y + 0.045, z, r, r * 0.86, h - 0.11, hex, sides);
  g.box(x, y + h - 0.065, z, r * 3.3, 0.065, r * 2.6, hex);
}

/** A small hull: pointed at both ends, a thwart or two. Local space, on the water, lying along x. */
function hull(g: Geo, len: number, hex: string): void {
  const inside = shiftHex(hex, -0.1);
  g.box(0, 0, 0, len * 0.62, 0.13, 0.3, hex, false, inside);
  // Each end is the same box turned a quarter and drawn out to a point.
  for (const s of [-1, 1]) g.push().at(s * len * 0.31, 0, 0).scale(1.25, 1, 1).rotY(Math.PI / 4).box(0, 0, 0, 0.212, 0.15, 0.212, hex, false, inside).pop();
  g.box(-len * 0.12, 0.1, 0, 0.05, 0.04, 0.3, TIMBER_PALE).box(len * 0.14, 0.1, 0, 0.05, 0.04, 0.3, TIMBER_PALE);
}

// ───────────────────────────── scenery ─────────────────────────────

/** Height of the stoa's eave and of its ridge above that. */
const STOA_H = 0.62,
  STOA_ROOF = 0.2;

const scenery: WorldArt['scenery'] = {
  /**
   * The paving. Firm ground that is not for building on is laid in marble slabs, darker at the joints, and the
   * terrace in a paler marble still, so that the green plots among them read as the places to build. The sacred way
   * has a kerb of pale stone along each side; the harbour street and the stone causeway are jointed across; the reed
   * causeway is planked.
   */
  paving(g) {
    for (const t of MAP.tiles) {
      if (t.type === 'SCENERY' && t.y === 0.5) {
        // Marsh that is not for building on: wet earth showing through the sedge, and a puddle where it lies lowest.
        const seed = t.x * 41 + t.z * 59,
          y = t.y + 0.004;
        laid(g, y, t.x - 0.5, t.z - 0.5, t.x + 0.5, t.z + 0.5, mixHex(def.palette.ground, MUD, 0.3));
        for (let i = 0; i < 2; i++) {
          const x = t.x + (rnd(seed + i) - 0.5) * 0.5,
            z = t.z + (rnd(seed + i * 5 + 1) - 0.5) * 0.5,
            r = 0.1 + rnd(seed + i * 9 + 2) * 0.08;
          g.disc(x, y + 0.002, z, r + 0.03, mixHex(MUD, def.palette.ground, 0.3), 8);
          g.disc(x, y + 0.004, z, r, mixHex(MARSH, WHITE, 0.2), 8);
        }
      }
      if (t.type === 'SCENERY' && t.y >= 1) {
        const hex = t.y >= 2 ? mixHex(PAVE, WHITE, 0.45) : PAVE,
          joint = shiftHex(hex, -0.06),
          y = t.y + 0.004;
        laid(g, y, t.x - 0.5, t.z - 0.5, t.x + 0.5, t.z + 0.5, hex);
        laid(g, y + 0.002, t.x - 0.5, t.z - 0.012, t.x + 0.5, t.z + 0.012, joint);
        const off = (t.x + t.z) % 2 ? 0.25 : -0.25;
        laid(g, y + 0.002, t.x + off - 0.012, t.z - 0.5, t.x + off + 0.012, t.z, joint);
        laid(g, y + 0.002, t.x - off - 0.012, t.z, t.x - off + 0.012, t.z + 0.5, joint);
      }
      if (t.type !== 'PATH') continue;
      const y = t.y + 0.004;
      const along = isRoad(MAP.tile(t.x - 1, t.z)) || isRoad(MAP.tile(t.x + 1, t.z));
      const across = isRoad(MAP.tile(t.x, t.z - 1)) || isRoad(MAP.tile(t.x, t.z + 1));
      if (t.y >= 1) {
        // The sacred way: a kerb on each side that has no road beyond it.
        const kerb = mixHex(def.palette.path, WHITE, 0.6);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (isRoad(MAP.tile(t.x + dx, t.z + dz))) continue;
          if (dx) laid(g, y, t.x + dx * 0.5 - (dx > 0 ? 0.09 : 0), t.z - 0.5, t.x + dx * 0.5 + (dx > 0 ? 0 : 0.09), t.z + 0.5, kerb);
          else laid(g, y, t.x - 0.5, t.z + dz * 0.5 - (dz > 0 ? 0.09 : 0), t.x + 0.5, t.z + dz * 0.5 + (dz > 0 ? 0 : 0.09), kerb);
        }
        laid(g, y, t.x - 0.16, t.z - 0.16, t.x + 0.16, t.z + 0.16, shiftHex(def.palette.path, -0.04));
      } else if (isPlankRoad(t)) {
        // Planks across the way, a dark gap between each.
        const gap = shiftHex(TIMBER_PALE, -0.06);
        for (let i = -2; i <= 2; i++) {
          if (along && !across) laid(g, y, t.x + i * 0.2 - 0.012, t.z - 0.46, t.x + i * 0.2 + 0.012, t.z + 0.46, gap);
          else laid(g, y, t.x - 0.46, t.z + i * 0.2 - 0.012, t.x + 0.46, t.z + i * 0.2 + 0.012, gap);
        }
      } else {
        // Stone: one joint across the way and a pale slab in the middle of each tile.
        const joint = shiftHex(def.palette.path, -0.07);
        if (along && !across) laid(g, y, t.x - 0.012, t.z - 0.5, t.x + 0.012, t.z + 0.5, joint);
        else if (across && !along) laid(g, y, t.x - 0.5, t.z - 0.012, t.x + 0.5, t.z + 0.012, joint);
      }
    }
  },

  /**
   * The banks. Where the marsh meets water the stage's wall is painted over in wet earth with a fringe of reeds
   * standing in the shallows; where a causeway does, it stays stone and gets a dark culvert for the water to pass.
   */
  banks(g) {
    for (const t of MAP.tiles) {
      if (t.type === 'WATER' || t.type === 'VOID' || t.y > 0.5) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y,
          drop = t.y - water;
        if (isRoad(t) || t.z === 12 || (t.x === 7 && t.z === 13)) {
          // A causeway, the harbour street's quay or the mole: stone. Where a causeway has water on both sides
          // it gets a culvert for the river to pass.
          pane(g, px, at, u, water, 1, 0.05, shiftHex(def.palette.waterDeep, -0.08), 0.004);
          if (isRoad(t) && isWater(MAP.tile(t.x - (px ? 1 : 0), t.z - (px ? 0 : 1)))) {
            pane(g, px, at, u, water, 0.36, 0.26, DARK, 0.005);
            pane(g, px, at, u, water + 0.26, 0.24, 0.07, DARK, 0.005);
          }
          continue;
        }
        if (drop > 0.3) {
          pane(g, px, at, u, water, 1, drop - 0.1, MUD, 0.004);
          pane(g, px, at, u, water, 1, 0.07, MUD_DARK, 0.005);
          pane(g, px, at, u, t.y - 0.1, 1, 0.1, REED_DARK, 0.005);
        } else pane(g, px, at, u, water, 1, drop, REED_DARK, 0.004);
        // The fringe: reeds out of the shallows at the foot of the bank, in clumps, never taller than the bank by
        // more than a hand and never within a fifth of a tile of a road.
        const seed = t.x * 31 + t.z * 17 + (px ? 5 : 0);
        for (const side of [-1, 1]) {
          const beside = MAP.tile(t.x + (px ? 0 : side), t.z + (px ? side : 0));
          if (isRoad(beside) || rnd(seed + side) < 0.3) continue;
          const v = u + side * (0.16 + rnd(seed + side * 3) * 0.12),
            off = at + 0.1;
          reeds(g, px ? off : v, water, px ? v : off, 6, 0.09, Math.min(0.5, drop + 0.14), seed + side * 9);
        }
      }
    }
  },

  /**
   * The reed beds: every water tile too choked for anything to float in (`reefs` in the map) is planted thick, on a
   * low bar of silt, with a few stalks gone to seed. Kept short, and a clear fifth of a tile back from any road.
   */
  reedBeds(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      const t = MAP.tile(x, z);
      if (!t) continue;
      const y = t.y + WATER_Y,
        seed = x * 53 + z * 29;
      g.push().at(x, y - 0.01, z).scale(1, 0.14, 1).dome(0, 0, 0, 0.36, MUD, 8, 2).pop();
      const tall = t.y > 0 ? 0.42 : 0.62;
      reeds(g, x - 0.1, y, z - 0.08, 9, 0.2, tall, seed);
      reeds(g, x + 0.12, y, z + 0.1, 8, 0.18, tall * 0.9, seed + 40);
      reeds(g, x - 0.05, y, z + 0.16, 5, 0.12, tall * 0.75, seed + 80);
    }
  },

  cypress(g, it, y) {
    cypress(g, it.x, y, it.z, it.scale, it.n ?? 0);
  },

  /** The great altar in its court: a long low table of marble on two steps, with a bronze bowl for the fire. */
  altar(g, it, y) {
    g.box(it.x, y, it.z, 1.5, 0.07, 0.62, PAVE_DARK, false, PAVE);
    g.box(it.x, y + 0.07, it.z, 1.3, 0.07, 0.48, MARBLE);
    g.box(it.x, y + 0.14, it.z, 1.1, 0.2, 0.34, WHITE, false, MARBLE);
    for (let i = 0; i < 5; i++) pane(g, false, it.z + 0.17, it.x - 0.4 + i * 0.2, y + 0.2, 0.08, 0.08, i % 2 ? HONEY : SHADE);
    g.cyl(it.x, y + 0.34, it.z, 0.1, 0.14, 0.06, BRONZE, 8, DARK);
  },

  /** A bronze tripod: three legs, a ring and a shallow bowl. */
  tripod(g, it, y) {
    const k = it.scale;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + (it.n ?? 0);
      g.push().at(it.x + Math.cos(a) * 0.13 * k, y, it.z + Math.sin(a) * 0.13 * k).rotY(-a).rotZ(0.2).box(0, 0, 0, 0.03, 0.44 * k, 0.03, BRONZE).pop();
    }
    g.cyl(it.x, y + 0.2 * k, it.z, 0.09 * k, 0.09 * k, 0.02, BRONZE, 8);
    g.cyl(it.x, y + 0.42 * k, it.z, 0.07 * k, 0.15 * k, 0.07 * k, GILT, 8, BRONZE);
  },

  /** A laurel: a short stem and a clipped round head. */
  laurel(g, it, y) {
    const k = it.scale;
    g.cyl(it.x, y, it.z, 0.04 * k, 0.035 * k, 0.24 * k, TIMBER, 5);
    g.sphere(it.x, y + 0.42 * k, it.z, 0.24 * k, LAUREL, 7);
    g.sphere(it.x + 0.1 * k, y + 0.52 * k, it.z + 0.06 * k, 0.15 * k, shiftHex(LAUREL, 0.05), 6);
  },

  /**
   * The stoa along the back of the sacred way: a low hall `n` tiles long, open to the south through a row of
   * columns, under a shallow tiled roof. Low enough that the cypresses stand over it.
   */
  stoa(g, it, y) {
    const len = it.n ?? 4,
      d = 0.72;
    g.box(it.x, y, it.z, len, 0.06, d + 0.1, PAVE_DARK, false, PAVE);
    g.box(it.x, y + 0.06, it.z - d / 2 + 0.06, len - 0.1, STOA_H - 0.06, 0.12, MARBLE);
    g.box(it.x, y + 0.06, it.z - 0.04, len - 0.2, STOA_H - 0.12, d - 0.3, DEEP);
    const n = Math.round(len * 2.5);
    for (let i = 0; i <= n; i++) column(g, it.x - len / 2 + 0.12 + (i * (len - 0.24)) / n, y + 0.06, it.z + d / 2 - 0.06, STOA_H - 0.14, 0.036, WHITE, 5);
    for (const s of [-1, 1]) g.box(it.x + s * (len / 2 - 0.08), y + 0.06, it.z, 0.12, STOA_H - 0.14, d - 0.08, MARBLE);
    g.box(it.x, y + STOA_H - 0.08, it.z, len + 0.04, 0.08, d + 0.06, WHITE);
    g.roof(it.x, y + STOA_H, it.z, len + 0.1, STOA_ROOF, d + 0.14, ROOF);
    for (let i = 0; i < Math.round(len * 3); i++) pane(g, false, it.z + d / 2 + 0.03, it.x - len / 2 + 0.2 + i * 0.33, y + STOA_H - 0.065, 0.1, 0.045, i % 2 ? HONEY : SHADE);
  },

  /** The hives: three straw skeps on a stone shelf, each with its little dark door. */
  hives(g, it, y) {
    g.box(it.x, y, it.z, 0.82, 0.16, 0.36, PAVE_DARK, false, PAVE);
    for (let i = 0; i < 3; i++) {
      const x = it.x - 0.26 + i * 0.26;
      g.dome(x, y + 0.16, it.z, 0.115, i % 2 ? STRAW : shiftHex(STRAW, -0.05), 7, 3, 1.5);
      for (const h of [0.05, 0.11]) g.cyl(x, y + 0.16 + h, it.z, 0.112 - h * 0.3, 0.112 - h * 0.3, 0.012, BRONZE, 7);
      pane(g, false, it.z + 0.112, x, y + 0.17, 0.045, 0.04, DARK);
    }
  },

  /**
   * A votive column: a slender shaft on a stepped base with something small and gilt on top (a bee, a crescent, a
   * hind), given by somebody who wanted it noticed. The marks on the base are invented, not writing.
   */
  votive(g, it, y) {
    const h = 1.0 + ((it.n ?? 0) % 2) * 0.12,
      v = (it.n ?? 0) % 3;
    g.box(it.x, y, it.z, 0.34, 0.07, 0.34, PAVE_DARK, false, PAVE).box(it.x, y + 0.07, it.z, 0.24, 0.1, 0.24, MARBLE);
    for (const u of [-0.06, 0, 0.06]) pane(g, false, it.z + 0.12, it.x + u, y + 0.1, 0.03, 0.04, u ? SHADE : HONEY);
    column(g, it.x, y + 0.17, it.z, h, 0.05, WHITE, 7);
    const top = y + 0.17 + h;
    if (v === 0) {
      // A bee: a striped body and two pale wings.
      g.box(it.x, top + 0.03, it.z, 0.1, 0.08, 0.16, GILT).box(it.x, top + 0.03, it.z, 0.105, 0.085, 0.04, DARK);
      for (const s of [-1, 1]) g.push().at(it.x + s * 0.04, top + 0.1, it.z - 0.01).rotZ(-s * 0.6).box(s * 0.07, 0, 0, 0.14, 0.012, 0.09, WHITE).pop();
    } else if (v === 1) {
      // A crescent on its back.
      for (const [dx, dy, a] of [[-0.085, 0.07, 0.9], [-0.04, 0.025, 0.35], [0.04, 0.025, -0.35], [0.085, 0.07, -0.9]] as const)
        g.push().at(it.x + dx, top + dy, it.z).rotZ(a).box(0, 0, 0, 0.035, 0.075, 0.035, GILT).pop();
    } else {
      // A hind, standing.
      g.box(it.x, top + 0.07, it.z, 0.06, 0.06, 0.16, GILT);
      for (const dz of [-0.06, 0.06]) g.box(it.x, top, it.z + dz, 0.03, 0.07, 0.025, GILT);
      g.box(it.x, top + 0.12, it.z + 0.09, 0.045, 0.07, 0.05, GILT);
    }
  },

  /** A treasury: a small marble house with two columns in its porch and a pediment, for what the city leaves with the goddess. */
  treasury(g, it, y) {
    const w = 1.1,
      d = 0.72,
      h = 0.5;
    g.box(it.x, y, it.z, w + 0.16, 0.06, d + 0.16, PAVE_DARK, false, PAVE);
    g.box(it.x - 0.12, y + 0.06, it.z, w - 0.3, h, d, MARBLE, false, SHADE);
    pane(g, true, it.x - 0.12 + (w - 0.3) / 2, it.z, y + 0.06, 0.2, 0.36, DARK);
    for (const s of [-1, 1]) column(g, it.x + w / 2 - 0.08, y + 0.06, it.z + s * 0.24, h, 0.04, WHITE, 6);
    g.box(it.x, y + 0.06 + h, it.z, w + 0.04, 0.07, d + 0.06, WHITE);
    g.roof(it.x, y + 0.13 + h, it.z, w + 0.1, 0.22, d + 0.12, ROOF);
    pane(g, true, it.x + w / 2 + 0.05, it.z, y + 0.15 + h, 0.2, 0.06, SHADE, 0.004);
    g.sphere(it.x + w / 2 + 0.03, y + 0.37 + h, it.z, 0.04, GILT, 5);
  },

  /** A well: a round marble head and a beam over it. */
  well(g, it, y) {
    g.cyl(it.x, y, it.z, 0.2, 0.18, 0.2, MARBLE, 9, DARK);
    for (const s of [-1, 1]) g.box(it.x + s * 0.19, y, it.z, 0.04, 0.48, 0.04, TIMBER);
    g.box(it.x, y + 0.46, it.z, 0.46, 0.04, 0.05, TIMBER).box(it.x, y + 0.3, it.z, 0.02, 0.16, 0.02, STRAW);
  },

  /** A tamarisk: a leaning stem and soft, feathery heads, pink-grey over the green. */
  tamarisk(g, it, y) {
    const k = it.scale;
    g.push().at(it.x, y, it.z).rotZ(0.14).cyl(0, 0, 0, 0.04 * k, 0.03 * k, 0.34 * k, TIMBER, 5).pop();
    const heads: [number, number, number, number][] = [[-0.04, 0.46, 0, 0.2], [0.12, 0.38, 0.08, 0.15], [-0.14, 0.36, -0.06, 0.14]];
    heads.forEach(([dx, dy, dz, r], i) => g.push().at(it.x + dx * k, y + dy * k, it.z + dz * k).scale(1, 0.8, 1).sphere(0, 0, 0, r * k, i ? mixHex(TAMARISK, REED, 0.3) : TAMARISK, 6).pop());
  },

  /** A tussock: marsh grass in a tuft, and one yellow flag. */
  tussock(g, it, y) {
    const seed = Math.round(it.x * 13 + it.z * 7) + (it.n ?? 0);
    g.push().at(it.x, y, it.z).scale(1, 0.3, 1).dome(0, 0, 0, 0.2, REED_DARK, 7, 2).pop();
    reeds(g, it.x, y, it.z, 9, 0.16, 0.32 * it.scale, seed);
    g.box(it.x + 0.12, y, it.z + 0.1, 0.02, 0.24, 0.02, REED_DARK).box(it.x + 0.12, y + 0.24, it.z + 0.1, 0.07, 0.05, 0.07, HONEY);
  },

  /** A heron, standing on one leg and thinking about fish. */
  heron(g, it, y) {
    const k = it.scale;
    g.push().at(it.x, y, it.z).rotY(((it.n ?? 0) ? -1 : 1) * 0.7);
    g.box(0, 0, 0, 0.018, 0.3 * k, 0.018, TIMBER);
    g.box(0, 0.28 * k, -0.02, 0.1 * k, 0.13 * k, 0.26 * k, HERON).box(0, 0.3 * k, -0.12, 0.09 * k, 0.07 * k, 0.12 * k, DARK);
    g.box(0, 0.38 * k, 0.1, 0.04 * k, 0.24 * k, 0.04 * k, WHITE).box(0, 0.6 * k, 0.12, 0.055 * k, 0.055 * k, 0.09 * k, WHITE);
    g.box(0, 0.615 * k, 0.24, 0.02 * k, 0.02 * k, 0.16 * k, HONEY).box(0, 0.66 * k, 0.06, 0.02 * k, 0.015 * k, 0.12 * k, DARK);
    g.pop();
  },

  /** Lily pads, flat on the water, and a white flower or two. A hull may share their tile. */
  lilies(g, it) {
    const t = MAP.tile(Math.round(it.x), Math.round(it.z)),
      y = (t?.y ?? 0) + WATER_Y + 0.02,
      seed = Math.round(it.x * 19 + it.z * 23);
    for (let i = 0; i < 5; i++) {
      const x = it.x + (rnd(seed + i) - 0.5) * 0.6,
        z = it.z + (rnd(seed + i * 5 + 1) - 0.5) * 0.6;
      g.disc(x, y, z, (0.07 + rnd(seed + i * 9) * 0.04) * it.scale, i % 2 ? REED : REED_DARK, 7);
      if (i % 3 === 0) g.cone(x, y, z, 0.035, 0.045, WHITE, 5).cone(x, y + 0.02, z, 0.016, 0.04, HONEY, 4);
    }
  },

  /** Wine jars off a ship, stacked against each other. */
  amphorae(g, it, y) {
    const spots: [number, number, number][] = [[-0.14, -0.06, 0], [0.1, -0.1, 0.25], [0, 0.14, -0.2]];
    spots.forEach(([dx, dz, lean], i) => {
      g.push().at(it.x + dx, y, it.z + dz).rotZ(lean);
      g.cyl(0, 0, 0, 0.035, 0.1, 0.16, (i + (it.n ?? 0)) % 2 ? CLAY : shiftHex(CLAY, -0.07), 7);
      g.cyl(0, 0.16, 0, 0.1, 0.045, 0.12, CLAY, 7).cyl(0, 0.28, 0, 0.035, 0.045, 0.08, shiftHex(CLAY, -0.07), 6, DARK);
      g.pop();
    });
  },

  /** Nets hung out to dry on a rail between two posts, with their cork floats. */
  nets(g, it, y) {
    const along = (it.n ?? 0) % 2 === 1;
    g.push().at(it.x, y, it.z).rotY(along ? Math.PI / 2 : 0);
    for (const s of [-1, 1]) g.box(s * 0.32, 0, 0, 0.04, 0.42, 0.04, TIMBER);
    g.box(0, 0.4, 0, 0.7, 0.03, 0.03, TIMBER_PALE);
    for (let i = 0; i < 6; i++) g.box(-0.25 + i * 0.1, 0.12 + (i % 2) * 0.03, 0, 0.012, 0.28 - (i % 2) * 0.03, 0.012, mixHex(MARSH, DARK, 0.3));
    g.box(0, 0.24, 0, 0.56, 0.012, 0.014, mixHex(MARSH, DARK, 0.3)).box(0, 0.14, 0, 0.56, 0.012, 0.014, mixHex(MARSH, DARK, 0.3));
    for (let i = 0; i < 4; i++) g.sphere(-0.21 + i * 0.14, 0.11, 0.02, 0.03, CLAY, 5);
    g.pop();
  },

  /** The old mole: a block of harbour stone with a bronze basket on a post, where a fire is kept for boats coming in late. */
  mole(g, it, y) {
    laid(g, y + 0.004, it.x - 0.5, it.z - 0.5, it.x + 0.5, it.z + 0.5, PAVE);
    g.box(it.x, y, it.z, 0.7, 0.1, 0.7, PAVE_DARK, false, PAVE);
    g.box(it.x, y + 0.1, it.z, 0.07, 0.5, 0.07, TIMBER);
    g.cyl(it.x, y + 0.58, it.z, 0.07, 0.14, 0.1, BRONZE, 7, DARK);
    for (const [dx, dz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3]] as const) g.cyl(it.x + dx, y + 0.1, it.z + dz, 0.04, 0.035, 0.12, TIMBER, 5);
  },

  /** A fishing boat riding in the harbour: a tarred hull, a short mast, the sail furled along its yard. */
  boat(g, it) {
    const k = it.scale;
    g.push().at(it.x, WATER_Y - 0.02, it.z).rotY(it.rot).scale(k);
    hull(g, 0.95, (it.n ?? 0) % 2 ? mixHex(TIMBER, CLAY, 0.35) : TIMBER);
    g.box(0.02, 0.1, 0, 0.035, 0.5, 0.035, TIMBER_PALE);
    g.push().at(0.02, 0.5, 0).rotZ(0.12).box(0, 0, 0, 0.5, 0.03, 0.03, TIMBER_PALE).box(0, -0.05, 0, 0.42, 0.06, 0.06, WHITE).pop();
    g.pop();
  },

  /** A skiff in the old basin, down by the stern in the silt, with reeds coming up through it. */
  skiff(g, it) {
    g.push().at(it.x, WATER_Y - 0.07, it.z).rotY(it.rot).rotZ(0.16);
    hull(g, 0.8, mixHex(TIMBER, MUD, 0.5));
    g.pop();
    reeds(g, it.x - 0.2, WATER_Y, it.z + 0.12, 5, 0.1, 0.4, 91);
  },
};

// ───────────────────────────── the plank bridges ─────────────────────────────

/**
 * A plank bridge: boards laid across two long timbers, a full tile wide, a hand above the water. Nothing stands
 * under it (the water is for floats), so the timbers carry it from bank to bank and the cross-bearers show at its
 * edges. No rail: nobody crossing a marsh has a hand free.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length,
    first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    c = ax ? first.z : first.x,
    mid = (u0 + u1) / 2;
  const put = (u: number, y: number, side: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + side, y, ax ? c + side : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  const y = first.y;
  for (const t of span.tiles) {
    const u = ax ? t.x : t.z;
    put(u, t.y - 0.05, 0, 1, 0.05, 1, TIMBER_PALE, pal.path);
    // The gaps between the boards, and the ends of the bearers under them.
    for (let i = -2; i <= 2; i++) put(u + i * 0.2, t.y, 0, 0.022, 0.004, 0.94, shiftHex(TIMBER_PALE, -0.08));
    for (const s of [-0.3, 0.3]) put(u + s, t.y - 0.11, 0, 0.08, 0.06, 1.1, TIMBER);
  }
  for (const side of [-0.34, 0.34]) put(mid, y - 0.19, side, n + 0.5, 0.09, 0.1, shiftHex(TIMBER, -0.05));
}

// ───────────────────────────── Her ─────────────────────────────

/** The stylobate's height above the terrace, the columns' height, and what stands on them. */
const STEP = 0.52,
  SHAFT = 2.3,
  BEAM = 0.3,
  GABLE = 0.62;
/** The platform in local space: Her tile is its east porch, and the temple runs west from it. */
const X0 = -6.36,
  X1 = 0.2,
  HALF = 1.42;
/** Where the goddess stands: in the deep porch, between the columns, seen from the front and from the flank. */
const STATUE_X = -1.25;

/**
 * Her statue: tall, still and formal, as the old cult images were. A tapering body in bands of gold and dark wood,
 * each band set with a row of small squares (invented marks, not writing), the forearms held out from the elbows, a
 * pale face, a disc behind the head and the tower crown on it. Local to her plinth.
 */
function goddess(g: Geo): void {
  const wood = mixHex(DARK, '#4A3426', 0.5);
  g.box(0, 0, 0, 0.56, 0.1, 0.56, PAVE_DARK, false, PAVE).box(0, 0.1, 0, 0.42, 0.1, 0.42, WHITE);
  // The body: five tiers narrowing from the shoulders to the feet.
  for (let i = 0; i < 5; i++) {
    const w = 0.2 + i * 0.022,
      y = 0.2 + i * 0.17;
    g.box(0, y, 0, w, 0.17, w * 0.82, i % 2 ? wood : GILT);
    for (const u of [-0.05, 0, 0.05]) {
      pane(g, true, w / 2, u, y + 0.05, 0.028, 0.06, i % 2 ? GILT : wood, 0.004);
      pane(g, false, (w * 0.82) / 2, u, y + 0.05, 0.028, 0.06, i % 2 ? GILT : wood, 0.004);
    }
  }
  g.box(0, 0.2, 0, 0.26, 0.04, 0.22, GILT);
  // Shoulders, a broad collar, and the forearms held out towards whoever comes up the steps.
  g.box(0, 1.05, 0, 0.4, 0.16, 0.24, GILT).box(0, 1.03, 0, 0.3, 0.05, 0.27, WHITE);
  for (const s of [-1, 1]) g.box(0.16, 0.92, s * 0.17, 0.26, 0.05, 0.06, wood).box(0.3, 0.9, s * 0.17, 0.07, 0.07, 0.07, GILT);
  // The head, the disc behind it and the tower crown.
  g.box(0, 1.21, 0, 0.1, 0.06, 0.1, wood);
  g.push().at(-0.07, 1.4, 0).rotZ(Math.PI / 2).cyl(0, 0, 0, 0.25, 0.25, 0.025, WHITE, 12, mixHex(WHITE, HONEY, 0.25)).pop();
  g.sphere(0, 1.37, 0, 0.11, MARBLE, 7);
  g.cyl(0, 1.46, 0, 0.1, 0.12, 0.2, GILT, 8);
  for (let i = 0; i < 8; i += 2) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    g.box(Math.cos(a) * 0.105, 1.66, Math.sin(a) * 0.105, 0.05, 0.05, 0.05, GILT);
  }
}

/**
 * Her: the temple. A platform of four tall steps, far longer than it is wide, and on it the forest: two rows of tall
 * slender columns all the way round, eight across the front and eighteen down the flank, the bottom drum of every
 * front column banded in gilt as the carved ones were. Behind them the dark of the cella, and in the deep porch at
 * the east end the goddess herself, glimpsed between the columns. Over it all one long roof and a broad pediment
 * with the three openings the old one had. Her tile is the porch; the building runs west from it.
 */
function monument(g: Geo): void {
  const cx = (X0 + X1) / 2,
    len = X1 - X0,
    wide = HALF * 2;
  // The steps: four courses all the way round, each a little inside the one below.
  for (let i = 0; i < 4; i++) {
    const out = (3 - i) * 0.085;
    g.box(cx, (i * STEP) / 4, 0, len + out * 2, STEP / 4, wide + out * 2, i % 2 ? MARBLE : WHITE, false, i === 3 ? mixHex(PAVE, WHITE, 0.5) : MARBLE);
  }

  // The cella: a long dark box behind the columns, its door towards the porch. It stops short of the east end.
  const cellaE = -2.05,
    cellaW = X0 + 0.86,
    cellaHalf = 0.62;
  g.box((cellaE + cellaW) / 2, STEP, 0, cellaE - cellaW, SHAFT, cellaHalf * 2, SHADE, false, DEEP);
  pane(g, true, cellaE, 0, STEP, 0.5, SHAFT * 0.72, DARK);
  pane(g, true, cellaE, 0, STEP + SHAFT * 0.72, 0.62, 0.06, GILT);
  for (let i = 0; i < 7; i++) pane(g, false, cellaHalf, cellaW + 0.3 + i * 0.55, STEP + 0.1, 0.03, SHAFT - 0.3, DEEP, 0.004);

  // The goddess in the porch.
  g.push().at(STATUE_X, STEP, 0);
  goddess(g);
  g.pop();

  // The forest. Spacing is the same both ways, so the corner columns belong to both rows.
  const gap = 0.36,
    r = 0.07,
    nx = 18,
    nz = 8;
  const xs = Array.from({ length: nx }, (_, i) => X1 - 0.12 - i * gap),
    zs = Array.from({ length: nz }, (_, i) => -(nz - 1) * gap * 0.5 + i * gap);
  const stand = (x: number, z: number, front: boolean): void => {
    column(g, x, STEP, z, SHAFT, r, WHITE, 6);
    // The carved drum at the foot of a front column: a gilt band, and a darker one under it.
    if (front) g.cyl(x, STEP + 0.045, z, r + 0.012, r + 0.008, 0.26, GILT, 6).cyl(x, STEP + 0.305, z, r + 0.014, r + 0.014, 0.025, BRONZE, 6);
  };
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const ring = Math.min(i, nx - 1 - i, j, nz - 1 - j);
      // Two rows all the way round; a third across the front, standing in the porch either side of the goddess.
      if (ring > 1 && !(i === 2 && j !== 3 && j !== 4)) continue;
      // Behind the cella nothing can be seen: the far flank is left out past the porch.
      if (j <= 1 && i > 3) continue;
      stand(xs[i]!, zs[j]!, i === 0);
    }

  // What the columns carry: the beam, a band of small squares in gilt and shadow, the cornice.
  const top = STEP + SHAFT;
  g.box(cx, top, 0, len - 0.04, BEAM * 0.55, wide - 0.14, WHITE);
  g.box(cx, top + BEAM * 0.55, 0, len, BEAM * 0.3, wide - 0.1, MARBLE);
  for (let i = 0; i < 26; i++) pane(g, false, (wide - 0.1) / 2, X0 + 0.14 + i * 0.25, top + BEAM * 0.58, 0.1, BEAM * 0.22, i % 2 ? GILT : SHADE, 0.004);
  for (let i = 0; i < 11; i++) pane(g, true, X1, -1.25 + i * 0.25, top + BEAM * 0.58, 0.1, BEAM * 0.22, i % 2 ? SHADE : GILT, 0.004);
  g.box(cx, top + BEAM * 0.85, 0, len + 0.12, BEAM * 0.15, wide + 0.04, WHITE);

  // The roof, its ridge running west, and the pediment over the porch.
  const eave = top + BEAM;
  g.roof(cx, eave, 0, len + 0.16, GABLE, wide + 0.1, ROOF);
  for (let i = 1; i < 13; i++) {
    // Cover tiles down the south slope: a thin dark rib every half tile.
    const x = X0 + i * 0.5,
      z0 = 0.06,
      z1 = (wide + 0.1) / 2,
      y0 = eave + GABLE * (1 - z0 / z1) + 0.006;
    g.quad([x - 0.02, eave + 0.006, z1], [x + 0.02, eave + 0.006, z1], [x + 0.02, y0, z0], [x - 0.02, y0, z0], ROOF_DARK, true);
  }
  g.box(cx, eave + GABLE - 0.02, 0, len + 0.16, 0.04, 0.06, ROOF_DARK);
  // The tympanum: recessed, with a door in the middle and a window either side, as the old pediment had.
  const xf = X1 + 0.085;
  g.tri(xf, eave + 0.05, 1.22, xf, eave + 0.05, -1.22, xf, eave + GABLE - 0.07, 0, SHADE, true);
  pane(g, true, xf, 0, eave + 0.07, 0.2, 0.3, DARK, 0.003);
  for (const s of [-1, 1]) pane(g, true, xf, s * 0.5, eave + 0.07, 0.13, 0.17, DARK, 0.003);
  // Acroteria: a gilt finial on the ridge and one at each corner of the front.
  g.cyl(X1 + 0.06, eave + GABLE, 0, 0.05, 0.02, 0.16, GILT, 6).sphere(X1 + 0.06, eave + GABLE + 0.2, 0, 0.055, GILT, 6);
  for (const s of [-1, 1]) g.pyramid(X1 + 0.04, eave + 0.02, s * (HALF + 0.02), 0.1, 0.16, 0.1, GILT);
  g.pyramid(X0 - 0.02, eave + GABLE, 0, 0.1, 0.16, 0.1, GILT);
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 10vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const HILL = mixHex(SKY1, DUSK, 0.5);
const HILL_FAR = mixHex(SKY1, DUSK, 0.26);
/** The hills behind the plain: two long backs, and on the nearer one the old city's wall with a tower or two. */
const HILLS = svgUrl(
  `<path d='M0,60 V40 C40,30 70,18 110,20 C150,22 170,34 210,32 C250,30 280,22 310,26 L340,30 V60 Z' fill='${HILL_FAR}'/>` +
    `<path d='M0,60 V46 C30,44 60,34 100,36 C130,38 150,46 190,46 C240,46 270,38 300,40 C320,41 330,44 340,46 V60 Z' fill='${HILL}'/>` +
    `<path d='M84,37 h4 v-3 h3 v3 h12 v-4 h3 v4 h10 v2 h-32 z' fill='${HILL}'/>`,
  340,
  60,
);
/** Reeds along the bottom of the sky: the marsh goes on past the edge of the board. */
const REED_LINE = svgUrl(
  Array.from({ length: 22 }, (_, i) => {
    const x = 4 + i * 9 + rnd(i) * 5,
      h = 10 + rnd(i * 3 + 1) * 12,
      lean = (rnd(i * 7 + 2) - 0.5) * 6;
    return `<path d='M${x.toFixed(1)},30 L${(x + lean).toFixed(1)},${(30 - h).toFixed(1)}' stroke='${mixHex(SKY2, CYPRESS, 0.45)}' stroke-width='1.1' fill='none'/>` + (i % 3 ? '' : `<ellipse cx='${(x + lean).toFixed(1)}' cy='${(30 - h).toFixed(1)}' rx='1.1' ry='2.6' fill='${mixHex(SKY2, CYPRESS, 0.6)}'/>`);
  }).join(''),
  200,
  30,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY1, '#FFFFFF', 0.45)},rgba(255,255,255,0))`;
const MIST = `border-radius:50%;background:radial-gradient(closest-side,${mixHex(SKY2, '#FFFFFF', 0.6)},rgba(255,255,255,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

const find = (type: string) => def.map.scenery.filter((s) => s.type === type);

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();

  // High water: one sheet per tile of inland water, lying on the surface until the river backs up, then rising to
  // a hand over the planks. The harbour does not rise with it, and the last reach before the sea rises half as far.
  const sea = map.tiles.filter((t) => t.type === 'WATER' && t.z >= 13);
  const inland = map.tiles
    .filter((t) => t.type === 'WATER' && t.z < 13)
    .map((t) => {
      const d = Math.min(...sea.map((s) => Math.max(Math.abs(s.x - t.x), Math.abs(s.z - t.z))));
      const base = t.y + WATER_Y,
        full = t.y > 0 ? t.y + 0.06 : 0.555;
      return { t, base, lift: (full - base) * Math.min(1, d / 2) };
    });
  // Two pale wavelets and a fleck on every sheet: a shape, so that the flood is not told by colour alone.
  const wave = mixHex(MARSH, WHITE, 0.6),
    fg = new Geo();
  fg.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], mixHex(MARSH, def.palette.water, 0.5), true);
  for (const [x, z, w] of [[-0.12, -0.22, 0.4], [0.12, 0.24, 0.32]] as const)
    fg.box(x, 0.003, z, w, 0.003, 0.03, wave).box(x - w * 0.34, 0.003, z + 0.05, w * 0.3, 0.003, 0.026, wave).box(x + w * 0.34, 0.003, z + 0.05, w * 0.3, 0.003, 0.026, wave);
  fg.disc(0.3, 0.004, -0.3, 0.04, WHITE, 6);
  const flood = new THREE.InstancedMesh(fg.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false }), Math.max(1, inland.length));
  flood.name = 'highWater';
  flood.count = 0;
  flood.frustumCulled = false;
  flood.renderOrder = 2;
  group.add(flood);

  // The bees: a few about each row of hives, and a few that have gone to look at the goddess.
  const hives = find('hives').map((h) => ({ x: h.x, y: ctx.groundY(h.x, h.z) + 0.5, z: h.z }));
  const mon = map.monument;
  const homes = [...hives, ...hives, { x: mon.x + STATUE_X + 0.5, y: mon.y + STEP + 1.5, z: mon.z + 0.4 }];
  const bg = new Geo();
  bg.box(0, 0, 0, 0.045, 0.04, 0.085, HONEY).box(0, 0, 0, 0.048, 0.043, 0.02, DARK).box(0, 0, 0.03, 0.048, 0.043, 0.012, DARK);
  for (const s of [-1, 1]) bg.box(s * 0.045, 0.035, -0.005, 0.07, 0.006, 0.045, WHITE);
  const bees = new THREE.InstancedMesh(bg.build(), flatMaterial(), homes.length * 2);
  bees.name = 'bees';
  bees.frustumCulled = false;
  group.add(bees);

  // The fires: one in the bowl on the great altar, one in the basket on the mole.
  const fires = [...find('altar').map((a) => ({ x: a.x, y: ctx.groundY(a.x, a.z) + 0.4, z: a.z })), ...find('mole').map((m) => ({ x: m.x, y: ctx.groundY(m.x, m.z) + 0.68, z: m.z }))];
  const flg = new Geo();
  flg.cone(0, 0, 0, 0.07, 0.2, FLAME, 6).cone(0.01, 0, 0.01, 0.04, 0.13, '#FBE3A0', 5);
  const flames = new THREE.InstancedMesh(flg.build(), flatMaterial(), Math.max(1, fires.length));
  flames.name = 'flames';
  flames.count = fires.length;
  flames.frustumCulled = false;
  group.add(flames);

  // The gilding on the goddess catches the last of the light: a small warm glow in the porch, brighter while the river rises.
  const glowMat = new THREE.MeshBasicMaterial({ color: '#FFE2A0', transparent: true, opacity: 0.2, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), glowMat);
  glow.position.set(mon.x + STATUE_X, mon.y + STEP + 1.25, mon.z);
  group.add(glow);

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    // The view's own river follows the simulation's, eased, so that a rise cut short by the end of a wave drains
    // away instead of vanishing.
    const want = waterLevel(sim);
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 3.2));
    if (Math.abs(want - level) < 0.002) level = want;

    // ── high water ──
    if (level > 0.004) {
      const k = ease(level);
      let n = 0;
      for (const w of inland) {
        const bob = calm ? 0 : Math.sin(time * 1.1 + w.t.x * 0.9 + w.t.z * 1.3) * 0.005;
        dummy.position.set(w.t.x, w.base + 0.012 + w.lift * k + bob, w.t.z);
        dummy.rotation.set(0, ((w.t.x * 7 + w.t.z * 3) % 4) * (Math.PI / 2), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        flood.setMatrixAt(n++, dummy.matrix);
      }
      flood.count = n;
      flood.instanceMatrix.needsUpdate = true;
    } else if (flood.count) flood.count = 0;

    // ── the bees ──
    for (let i = 0; i < homes.length * 2; i++) {
      const h = homes[i % homes.length]!,
        a = (calm ? 0 : time * (0.5 + (i % 3) * 0.13)) + i * 2.4,
        r = 0.22 + (i % 4) * 0.09;
      dummy.position.set(h.x + Math.cos(a) * r, h.y + Math.sin(a * 1.7 + i) * 0.12, h.z + Math.sin(a) * r * 0.8);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bees.setMatrixAt(i, dummy.matrix);
    }
    bees.instanceMatrix.needsUpdate = true;

    // ── the fires ──
    fires.forEach((f, i) => {
      const flick = calm ? 1 : 0.9 + 0.16 * Math.sin(time * 5.3 + i * 2) + 0.08 * Math.sin(time * 8.9 + i);
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, calm ? 0 : time * 0.7 + i, 0);
      dummy.scale.set(1, flick, 1);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
    });
    flames.instanceMatrix.needsUpdate = true;

    // ── the goddess ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.8);
    const rising = want > 0 && want < 1 ? 1 : 0;
    glowMat.opacity = 0.14 + 0.1 * pulse + 0.2 * rising * (calm ? 1 : 0.5 + 0.5 * Math.sin(time * 4));
    glow.scale.setScalar(0.92 + 0.12 * pulse + 0.25 * rising);
  };
}

// ───────────────────────────── boss and stage effects ─────────────────────────────

// The Moon Stag leaves the ground: dust where it took off, a trail of gilt motes over the road, a ring where it lands.
registerFx('bound', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.5, 0.15, 0.5, WHITE, 0.5);
  fx.burst(e.x, y + 0.1, e.z, 8, MUD, 1, 0.5, 0.6, K.chunk, 0.6);
  const y2 = ctx.groundY(e.x2, e.z2);
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    fx.rise(e.x + (e.x2 - e.x) * u, y + (y2 - y) * u + 0.6 + Math.sin(u * Math.PI) * 0.9, e.z + (e.z2 - e.z) * u, 3, GILT, 0.12, 0.3, 0.9);
  }
  fx.ring(e.x2, y2, e.z2, 0.15, 0.9, 0.7, GILT, 0.55, 0.15);
  fx.ring(e.x2, y2, e.z2, 0.1, 0.5, 0.5, WHITE, 0.45, 0.25);
});
// The Marsh Boar heaves: the ground goes out from under it in rings, and clods come down round the towers it threw.
registerFx('rootUp', (fx, ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, e.x2, 0.9 + i * 0.2, i % 2 ? MUD : REED_DARK, 0.55, i * 0.14);
  fx.burst(e.x, y + 0.2, e.z, 16, MUD, 2.4, 0.9, 1, K.chunk, 1.1);
  fx.burst(e.x, y + 0.2, e.z, 8, REED, 1.8, 0.9, 0.7, K.ribbon, 1);
  ctx.kick(0.03);
});
registerFx('uprooted', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.5, 0.2, 0.8, MUD, 0.5);
  fx.burst(e.x, y + 0.5, e.z, 5, MUD, 1, 0.7, 0.7, K.chunk, 0.5);
});
// It lies down in the mud: slow dark rings and a slop of drops; then gets up caked, with a paler ring that dries.
registerFx('wallow', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.5, 1.3, i % 2 ? MUD_DARK : MUD, 0.5, i * 0.5);
  fx.burst(e.x, y + 0.15, e.z, 14, MUD_DARK, 1.3, 0.9, 0.8, K.drop, 0.7);
});
registerFx('caked', (fx, _ctx, e, y) => {
  const cake = mixHex(MUD, MARBLE, 0.45);
  fx.ring(e.x, y, e.z, 1.2, 0.5, 1.1, cake, 0.55);
  fx.burst(e.x, y + 0.9, e.z, 10, cake, 0.9, 1, 0.8, K.chunk, 0.4);
});
// High water: ripples run in under both plank bridges as the river backs up, a wide ring when it stands over them,
// and one going the other way when it falls.
const SPANS = (def.map.bridges ?? []).map((b) => ({ x: (b.from[0] + b.to[0]) / 2, z: (b.from[1] + b.to[1]) / 2 }));
registerFx('stageEventWarn:highWater', (fx, ctx) => {
  SPANS.forEach((s, i) => {
    const y = ctx.groundY(s.x, Math.round(s.z)) + 0.1;
    for (let k = 0; k < 3; k++) fx.ring(s.x, y, s.z, 1.8, 0.4, 1.3, k % 2 ? WHITE : MARSH, 0.45, i * 0.25 + k * 0.9);
  });
});
registerFx('stageEvent:highWater', (fx, ctx) => {
  SPANS.forEach((s, i) => {
    const y = ctx.groundY(s.x, Math.round(s.z)) + 0.6;
    fx.ring(s.x, y, s.z, 0.3, 1.6, 1.2, WHITE, 0.5, i * 0.2);
    fx.burst(s.x, y, s.z, 8, mixHex(MARSH, WHITE, 0.5), 1, 0.8, 0.7, K.drop, 0.6);
  });
});
registerFx('waterFalls', (fx, ctx) => {
  SPANS.forEach((s) => fx.ring(s.x, ctx.groundY(s.x, Math.round(s.z)) + 0.3, s.z, 0.4, 1.6, 1, MARSH, 0.4));
});

export const ephesus: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Marsh Hare: sandy brown, long ears laid forward, a pale scut.
    runner: { body: mixHex('#B79C78', DUSK, 0.12), trim: mixHex('#8E7558', DUSK, 0.15), prop: TIMBER, head: -1, features: ['ears', 'tail', 'eyes'], pale: WHITE },
    // Reed Heron: grey, upright, a long yellow bill and a dark plume laid back from the crown.
    soldier: { body: HERON, trim: DARK, prop: HONEY, head: -1, features: ['beak', 'crest'], pale: WHITE },
    // Shield Clasher: a dusk-violet tunic, a crested helmet and a round bronze shield.
    shieldbearer: { body: DUSK, trim: GILT, prop: BRONZE, head: 1, features: ['crest', 'eyes'], pale: WHITE },
    // Temple Bee: honey-gold banded with dark, feelers up, pale wings.
    flyer: { body: HONEY, trim: DARK, prop: WHITE, head: -1, features: ['stalks', 'eyes'], pale: WHITE },
    // Marsh Ox: black-brown, wide horns, mud to the knee.
    brute: { body: mixHex('#4A3B34', DUSK, 0.2), trim: MUD, prop: MARBLE, head: -1, features: ['bullHorns', 'ears', 'tail'], pale: MARBLE },
  },
  eggs: {
    // One drum of a column that was never needed: fluted, lying on its side, a square socket in the end of it.
    'ephesus.drum': (g) => {
      g.push().at(0, 0.15, 0).rotZ(Math.PI / 2).rotY(0.5);
      g.cyl(0, -0.13, 0, 0.15, 0.15, 0.26, WHITE, 12, MARBLE);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.box(Math.cos(a) * 0.15, -0.13, Math.sin(a) * 0.15, 0.022, 0.26, 0.022, SHADE);
      }
      g.box(0, 0.13, 0, 0.07, 0.004, 0.07, DEEP).box(0, -0.134, 0, 0.07, 0.004, 0.07, DEEP, true);
      g.pop();
      g.box(0.02, 0, 0.14, 0.12, 0.03, 0.05, REED_DARK);
    },
    // A piece of honeycomb on a leaf: six-sided cells, some capped, one drop running off the corner.
    'ephesus.comb': (g) => {
      g.disc(0, 0.004, 0, 0.19, LAUREL, 8);
      g.box(0, 0.006, 0, 0.26, 0.07, 0.2, HONEY, false, GILT);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) g.cyl(-0.09 + i * 0.06 + (j % 2) * 0.03, 0.076, -0.055 + j * 0.055, 0.024, 0.024, 0.004, (i + j) % 3 ? BRONZE : STRAW, 6);
      g.sphere(0.14, 0.03, 0.09, 0.022, GILT, 5);
    },
    // A sandal, sunk to the strap: the sole on edge in a pat of mud, the thongs standing up out of it.
    'ephesus.sandal': (g) => {
      const hide = mixHex(CLAY, TIMBER, 0.5);
      g.push().at(0, 0, 0).scale(1, 0.22, 1).dome(0, 0, 0, 0.19, MUD, 8, 2).pop();
      g.push().at(0, 0.03, 0).rotY(0.5).rotX(-0.35);
      g.box(0, 0, 0, 0.11, 0.025, 0.27, hide, true, shiftHex(hide, 0.06));
      g.box(0, 0.025, 0.07, 0.115, 0.07, 0.016, shiftHex(hide, -0.08)).box(0, 0.025, -0.02, 0.115, 0.06, 0.016, shiftHex(hide, -0.08));
      g.box(0, 0.025, -0.11, 0.016, 0.11, 0.016, shiftHex(hide, -0.08));
      g.pop();
    },
  },
  skyShapes: [
    // Far: the moon coming up full behind the temple, the last warmth along the horizon, the hills of the old city.
    { depth: 0, name: 'moon', css: `left:20%;bottom:calc(${HORIZON} + 20vmin);width:17vmin;height:17vmin;border-radius:50%;background:radial-gradient(#FFF8E6 58%,rgba(255,244,214,.55) 62%,rgba(255,244,214,0) 74%);opacity:.9` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, HONEY, 0.25)},${mixHex(SKY2, MARSH, 0.35)} 7vmin,${mixHex(SKY2, MARSH, 0.6)});opacity:.8`,
    },
    // The marsh beyond the board: still water, with a line of light on it here and there.
    { depth: 1, name: 'water', css: `left:-10%;bottom:calc(${FOOT} + 5vmin);width:120%;height:1.6vmin;background:${swell(mixHex(SKY2, '#FFFFFF', 0.5), 1)} 0 0/38vmin 1.6vmin repeat-x;opacity:.5`, motion: { kind: 'slide', period: 46, x: 38 } },
    { depth: 2, css: `left:-10%;bottom:calc(${FOOT} + 1.5vmin);width:120%;height:1.8vmin;background:${swell(mixHex(SKY2, '#FFFFFF', 0.5), 1)} 0 0/52vmin 1.8vmin repeat-x;opacity:.4`, motion: { kind: 'slide', period: 60, x: -52 } },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:15vmin;background:${HILLS} 0 100%/95vmin 15vmin repeat-x;opacity:.75` },
    // Mid: long evening clouds, lit from underneath.
    { depth: 1, css: `left:52%;top:12%;width:44vmin;height:9vmin;${CLOUD};opacity:.75`, motion: { kind: 'cross', period: 640 } },
    { depth: 1, css: `left:6%;top:24%;width:32vmin;height:7vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 760 } },
    // Near: mist lying on the marsh, breathing, and the reeds that go on past the edge of the board.
    { depth: 2, name: 'mist', css: `left:-10%;bottom:calc(${HORIZON} - 6vmin);width:120%;height:13vmin;background:linear-gradient(rgba(247,224,186,0),rgba(250,240,222,.55),rgba(247,224,186,0))`, motion: { kind: 'breathe', period: 24, amount: 0.3 } },
    { depth: 2, css: `left:-24%;bottom:calc(${HORIZON} + 3vmin);width:56vmin;height:7vmin;${MIST};opacity:.5`, motion: { kind: 'cross', period: 460 } },
    { depth: 2, name: 'reeds', css: `left:-8%;bottom:calc(${FOOT} - 1vmin);width:116%;height:11vmin;background:${REED_LINE} 0 100%/70vmin 11vmin repeat-x;opacity:.5`, motion: { kind: 'sway', period: 9, x: 0.5 } },
    // Front: reed down and the odd late bee drifting past the camera.
    {
      depth: 3,
      css:
        `left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:-6deg;opacity:.5;background-image:radial-gradient(circle 1.3px,${mixHex(WHITE, SKY2, 0.3)} 70%,transparent 100%),radial-gradient(circle 1px,${GILT} 70%,transparent 100%),radial-gradient(circle .9px,${WHITE} 70%,transparent 100%);` +
        'background-size:47vmin 60vmin,61vmin 30vmin,29vmin 20vmin;background-position:5vmin 4vmin,23vmin 11vmin,3vmin 8vmin',
      motion: { kind: 'slide', period: 70, y: -60 },
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:32%;background:linear-gradient(${mixHex(SKY0, DUSK, 0.35)},rgba(142,134,184,0));opacity:.6` },
  ],
  /** The Champion as a huntress: a short white tunic belted in gold, boots, a quiver on her back and a laurel band in her hair. */
  champion(g) {
    for (const s of [-1, 1]) g.box(s * 0.1, 0, 0, 0.12, 0.34, 0.14, mixHex(CLAY, TIMBER, 0.4)).box(s * 0.1, 0.34, 0, 0.1, 0.14, 0.12, MARBLE);
    g.cyl(0, 0.42, 0, 0.26, 0.19, 0.24, WHITE, 8);
    g.box(0, 0.66, 0, 0.36, 0.3, 0.22, WHITE).box(0, 0.64, 0, 0.38, 0.05, 0.24, GILT);
    g.box(-0.24, 0.56, 0, 0.1, 0.36, 0.12, MARBLE).box(0.24, 0.56, 0, 0.1, 0.36, 0.12, MARBLE);
    g.push().at(0.06, 0.6, -0.15).rotZ(-0.35).box(0, 0, 0, 0.1, 0.42, 0.08, BRONZE).box(0, 0.42, 0, 0.02, 0.1, 0.02, WHITE).box(0.03, 0.42, 0, 0.02, 0.08, 0.02, WHITE).pop();
    g.sphere(0, 1.1, 0, 0.15, MARBLE, 6);
    g.box(0, 1.16, -0.03, 0.3, 0.1, 0.26, mixHex(TIMBER, CLAY, 0.4)).box(0, 1.13, 0, 0.32, 0.035, 0.3, LAUREL);
    g.sphere(0, 1.2, -0.16, 0.08, mixHex(TIMBER, CLAY, 0.4), 5);
  },
  animate,
};
