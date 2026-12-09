import * as THREE from 'three';
import '../bosses/armouredRunner';
import '../bosses/horseFrightener';
import { RACE, olympia as def } from '../../data/bonus/olympia';
import type { Palette } from '../../data/types';
import { raceLevel } from '../../sim/events/olympia';
import { GameMap } from '../../sim/map';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { lin } from '../fx/pool';
import { SOFT } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * The Statue of Zeus at Olympia (DECISIONS 56 and 24): the sanctuary at midsummer, in the game's own hand. An
 * original composition from the plan of the place; no reconstruction drawing is copied.
 *
 * Six hues and their dilutions: ivory (marble, the god's flesh), gold (his robe, the tripods), olive green (the
 * grove, the banks), track sand, river blue (and, deepened, the shade inside the temple) and fired clay (the roofs).
 * Gold is kept for Her and a handful of small things, so that the seated figure between the columns is the one
 * place the eye is sent.
 *
 * Marks are invented and geometric: rings, bars and dots on the shields, the treasuries and the sills. There is
 * no lettering anywhere, and nothing of the modern games.
 */

const C = def.palette.colors;
const IVORY = C.ivory!,
  GOLD = C.gold!,
  OLIVE = C.olive!,
  SAND = C.sand!,
  RIVER = C.river!,
  CLAY = C.clay!;
const MARBLE = shiftHex(IVORY, -0.02);
const MARBLE_SHADE = mixHex(IVORY, def.palette.cliff, 0.42);
const STONE = mixHex(def.palette.cliff, IVORY, 0.3);
const STONE_DARK = shiftHex(def.palette.cliff, -0.07);
/** The shade inside the temple and in the treasuries' doorways: river blue, deepened. */
const DEEP = shiftHex(mixHex(RIVER, '#2C3A4C', 0.62), -0.02);
const GOLD_DARK = shiftHex(mixHex(GOLD, CLAY, 0.3), -0.08);
const BRONZE = shiftHex(mixHex(GOLD, CLAY, 0.5), -0.16, 0.8);
const CLAY_DARK = shiftHex(CLAY, -0.07);
const CLAY_PALE = mixHex(CLAY, SAND, 0.45);
const BRICK = mixHex(CLAY, SAND, 0.62);
const LEAF = mixHex(OLIVE, IVORY, 0.22);
const LEAF_DARK = shiftHex(OLIVE, -0.07);
const CYPRESS = shiftHex(mixHex(OLIVE, '#3E5A4C', 0.6), -0.03);
const PINE = shiftHex(mixHex(OLIVE, '#4F7353', 0.5), -0.02);
const BARK = shiftHex(mixHex(CLAY, OLIVE, 0.55), -0.14, 0.7);
const REED = mixHex(OLIVE, SAND, 0.35);
const ASH = mixHex(IVORY, def.palette.cliff, 0.6);
const WHITE = shiftHex(IVORY, 0.03, 0.6);

const MAP = new GameMap(def.map);
/** Water is drawn this far below its tile's height (stage.ts). */
const WATER_Y = -0.12;
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Cheap repeatable variation from an integer, 0..1. */
const rnd = (n: number): number => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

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

/** A gabled roof with its ridge along z: `w` wide (x), `d` deep (z), the ridge `h` above `y`. The gables face +z and -z. */
function roofZ(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, hex: string, gable = hex): void {
  const x0 = x - w / 2,
    x1 = x + w / 2,
    z0 = z - d / 2,
    z1 = z + d / 2;
  g.quad([x1, y, z1], [x1, y, z0], [x, y + h, z0], [x, y + h, z1], hex);
  g.quad([x0, y, z0], [x0, y, z1], [x, y + h, z1], [x, y + h, z0], hex);
  g.tri(x0, y, z1, x1, y, z1, x, y + h, z1, gable);
  g.tri(x1, y, z0, x0, y, z0, x, y + h, z0, gable);
}

/** A plain column: a shaft that narrows, a cushion and a square slab on top. */
function column(g: Geo, x: number, y: number, z: number, h: number, r: number, hex = MARBLE): void {
  g.cyl(x, y, z, r, r * 0.8, h - r * 0.9, hex, 8);
  g.cyl(x, y + h - r * 0.9, z, r * 0.8, r * 1.2, r * 0.45, hex, 8);
  g.box(x, y + h - r * 0.45, z, r * 2.7, r * 0.45, r * 2.7, hex);
}

/** An olive: a short twisted trunk and a low, silvery crown. Under a unit tall at scale 1. */
function olive(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  const lean = (rnd(seed) - 0.5) * 0.12;
  g.cyl(x, y, z, 0.07 * k, 0.05 * k, 0.34 * k, BARK, 5);
  g.box(x + lean, y + 0.26 * k, z + 0.03 * k, 0.07 * k, 0.2 * k, 0.07 * k, BARK);
  g.sphere(x + lean, y + 0.6 * k, z, 0.27 * k, seed % 2 ? LEAF : OLIVE, 7);
  g.sphere(x + lean + 0.2 * k, y + 0.5 * k, z + 0.1 * k, 0.18 * k, LEAF, 6);
  g.sphere(x + lean - 0.18 * k, y + 0.52 * k, z - 0.1 * k, 0.17 * k, LEAF_DARK, 6);
}

/** A cypress: a dark flame of a tree. */
function cypress(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.05 * k, 0.16 * k, BARK, 5);
  g.cone(x, y + 0.12 * k, z, 0.2 * k, 0.75 * k, CYPRESS, 7);
  g.cone(x, y + 0.5 * k, z, 0.15 * k, 0.8 * k, shiftHex(CYPRESS, 0.02), 7);
}

/** A stone pine: a bare leaning trunk and a flat, wide head. `n` varies the head. */
function pine(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  const lean = (n - 1) * 0.06 * k;
  g.cyl(x, y, z, 0.06 * k, 0.045 * k, 0.6 * k, BARK, 5);
  g.dome(x + lean, y + 0.56 * k, z, 0.4 * k, n % 2 ? PINE : shiftHex(PINE, 0.03), 8, 3, 0.55);
  g.dome(x + lean + 0.2 * k, y + 0.5 * k, z + 0.16 * k, 0.26 * k, shiftHex(PINE, -0.03), 7, 2, 0.5);
  g.dome(x + lean - 0.22 * k, y + 0.52 * k, z - 0.1 * k, 0.24 * k, PINE, 7, 2, 0.5);
}

/** A two-handled jar. */
function amphora(g: Geo, x: number, y: number, z: number, hex = CLAY): void {
  g.cyl(x, y, z, 0.04, 0.035, 0.04, hex, 6);
  g.cyl(x, y + 0.04, z, 0.05, 0.1, 0.14, hex, 7);
  g.cyl(x, y + 0.18, z, 0.1, 0.045, 0.1, hex, 7);
  g.cyl(x, y + 0.28, z, 0.04, 0.055, 0.06, hex, 6);
}

/** A standing figure, abstract on purpose: a base, a tapering body, a round head. `arm` raises one arm. */
function figure(g: Geo, x: number, y: number, z: number, k: number, hex: string, arm = false): void {
  g.cyl(x, y, z, 0.1 * k, 0.065 * k, 0.42 * k, hex, 6);
  g.box(x, y + 0.36 * k, z, 0.22 * k, 0.06 * k, 0.13 * k, hex);
  g.sphere(x, y + 0.5 * k, z, 0.075 * k, hex, 6);
  if (arm) g.push().at(x + 0.12 * k, y + 0.38 * k, z).rotZ(-0.5).box(0, 0, 0, 0.045 * k, 0.26 * k, 0.05 * k, hex).pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** The marks on the treasuries' gables: a different invented one for each town that built one. */
function gableMark(g: Geo, n: number, x: number, y: number, z: number): void {
  const e = z + 0.008;
  if (n % 5 === 0) pane(g, false, e, x, y + 0.05, 0.12, 0.12, GOLD, 0);
  else if (n % 5 === 1) for (const s of [-0.1, 0, 0.1]) pane(g, false, e, x + s, y + 0.05, 0.05, 0.05 + (s === 0 ? 0.08 : 0), DEEP, 0);
  else if (n % 5 === 2) pane(g, false, e, x, y + 0.05, 0.3, 0.05, CLAY, 0);
  else if (n % 5 === 3) for (const s of [-0.07, 0.07]) pane(g, false, e, x + s, y + 0.05, 0.07, 0.1, GOLD, 0);
  else pane(g, false, e, x, y + 0.04, 0.08, 0.16, DEEP, 0);
}

const scenery: WorldArt['scenery'] = {
  /**
   * What is laid on the ground and painted on its walls: the dressed stone of Her platform and of the grove's wall,
   * the track's stone sills and its lanes, the grass of the infield.
   */
  dressing(g) {
    const mon = MAP.monument;
    for (const t of MAP.tiles) {
      if (t.type === 'WATER' || t.type === 'VOID') continue;
      const platform = t.y >= mon.y && t.x >= 2 && t.x <= 4 && t.z <= 4;
      const grove = t.x <= 12 && t.z <= 9 && t.y >= 1;
      if (!platform && !grove) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!n || n.type === 'VOID' || n.y >= t.y) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        if (platform) {
          // Her platform: three courses of pale stone, each a little darker than the one above it.
          const rise = t.y - n.y,
            each = rise / 3;
          for (let i = 0; i < 3; i++) pane(g, px, at, u, n.y + i * each, 1, each - 0.02, i === 2 ? MARBLE : shiftHex(MARBLE_SHADE, 0.02 * i), 0.004);
        } else if (t.y - n.y <= 0.5 && n.type !== 'PATH') {
          // The grove's wall: a coping of pale stone along its top.
          pane(g, px, at, u, t.y - 0.08, 1, 0.08, MARBLE, 0.004);
          pane(g, px, at, u, t.y - 0.3, 1, 0.02, STONE_DARK, 0.004);
        }
      }
    }
    // The track: a stone sill across each end of both straights, a groove for the toes cut along each.
    const ty = groundAt(16, 8) + 0.006;
    const groove = shiftHex(def.palette.path, -0.09);
    for (const z of [8, 10])
      for (const x of [14.5, 20.5]) {
        laid(g, ty, WHITE, [x - 0.07, z - 0.46], [x + 0.07, z - 0.46], [x + 0.07, z + 0.46], [x - 0.07, z + 0.46]);
        for (const o of [-0.03, 0.03]) laid(g, ty + 0.001, groove, [x + o - 0.008, z - 0.42], [x + o + 0.008, z - 0.42], [x + o + 0.008, z + 0.42], [x + o - 0.008, z + 0.42]);
      }
    // Lanes, faint: three to a straight, between the sills.
    for (const z of [8, 10]) for (const o of [-0.24, 0, 0.24]) laid(g, ty - 0.002, shiftHex(def.palette.path, -0.035), [14.7, z + o - 0.012], [20.3, z + o - 0.012], [20.3, z + o + 0.012], [14.7, z + o + 0.012]);
    // The infield: mown grass between the straights, a shade greener than the banks.
    const gy = groundAt(16, 9) + 0.005;
    laid(g, gy, shiftHex(mixHex(def.palette.ground, OLIVE, 0.35), 0.02), [13.56, 8.56], [21.44, 8.56], [21.44, 9.44], [13.56, 9.44]);
    // The ramp at Her feet: three treads the width of the road, up to the temple's floor.
    for (let i = 0; i < 3; i++) g.box(mon.x, mon.y, mon.z - 0.2 - i * 0.13, 1.1, 0.1 * (i + 1), 0.13, MARBLE_SHADE, false, MARBLE);
  },

  cypress(g, it) {
    cypress(g, it.x, groundAt(it.x, it.z), it.z, it.scale * 1.25);
  },
  olive(g, it) {
    olive(g, it.x, groundAt(it.x, it.z), it.z, it.scale, Math.round(it.x * 3 + it.z * 7));
  },
  pine(g, it) {
    pine(g, it.x, groundAt(it.x, it.z), it.z, it.scale * 1.15, it.n ?? 0);
  },
  rocks(g, it) {
    const k = it.scale,
      y = groundAt(it.x, it.z);
    for (let i = 0; i < (it.n ?? 2); i++)
      g.push()
        .at(it.x - 0.2 * k + i * 0.3 * k, y, it.z + (i % 2) * 0.22 * k - 0.1 * k)
        .rotY(0.5 + i * 1.1)
        .box(0, 0, 0, 0.36 * k, (0.16 + (i % 3) * 0.1) * k, 0.3 * k, i % 2 ? STONE : STONE_DARK)
        .pop();
  },

  /** A three-legged cauldron of gilded bronze, of the kind given as a prize and then given to the god. */
  tripod(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.4, 0.08, 0.4, MARBLE_SHADE, false, MARBLE);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      g.box(it.x + Math.cos(a) * 0.12, y + 0.08, it.z + Math.sin(a) * 0.12, 0.035, 0.42, 0.035, GOLD_DARK);
    }
    g.cyl(it.x, y + 0.44, it.z, 0.12, 0.19, 0.14, GOLD, 8, DEEP);
    for (const s of [-1, 1]) g.box(it.x + s * 0.19, y + 0.56, it.z, 0.03, 0.12, 0.1, GOLD_DARK);
  },

  /** A treasury: a town's strongroom built as a temple no bigger than a shed. Two columns between the wall ends, a tiled gable. */
  treasury(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 0,
      x = it.x,
      z = it.z + 0.02;
    const wall = n % 2 ? MARBLE : shiftHex(MARBLE, -0.03);
    g.box(x, y, z, 0.86, 0.08, 0.92, STONE, false, MARBLE);
    g.box(x, y + 0.08, z - 0.12, 0.74, 0.62, 0.62, wall);
    for (const s of [-1, 1]) {
      g.box(x + s * 0.33, y + 0.08, z + 0.3, 0.08, 0.62, 0.22, wall);
      column(g, x + s * 0.13, y + 0.08, z + 0.36, 0.62, 0.05);
    }
    pane(g, false, z + 0.19, x, y + 0.08, 0.3, 0.5, DEEP);
    g.box(x, y + 0.7, z, 0.82, 0.09, 0.9, MARBLE_SHADE, false, MARBLE);
    roofZ(g, x, y + 0.79, z, 0.9, 0.26, 0.98, n % 3 === 1 ? CLAY_PALE : CLAY, MARBLE);
    gableMark(g, n, x, y + 0.79, z + 0.49);
    g.sphere(x, y + 1.08, z + 0.47, 0.035, GOLD, 5);
  },

  /** The round building at the end of the row: a ring of columns on three steps, a drum inside it, a tiled cone and a bronze poppy on top. */
  tholos(g, it) {
    const y = groundAt(it.x, it.z),
      { x, z } = it;
    g.cyl(x, y, z, 0.66, 0.66, 0.07, STONE, 14, MARBLE).cyl(x, y + 0.07, z, 0.6, 0.6, 0.07, MARBLE_SHADE, 14, MARBLE);
    g.cyl(x, y + 0.14, z, 0.34, 0.34, 0.74, shiftHex(MARBLE, -0.03), 12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      column(g, x + Math.cos(a) * 0.52, y + 0.14, z + Math.sin(a) * 0.52, 0.72, 0.045);
    }
    // The door, on the side the camera sees.
    g.push().at(x, y, z).rotY(Math.PI / 4).box(0, 0.14, 0.335, 0.16, 0.5, 0.02, DEEP).pop();
    g.cyl(x, y + 0.86, z, 0.6, 0.6, 0.09, MARBLE, 14).cyl(x, y + 0.95, z, 0.64, 0.64, 0.03, MARBLE_SHADE, 14, CLAY);
    g.cyl(x, y + 0.98, z, 0.62, 0.08, 0.34, CLAY, 14, CLAY_DARK);
    g.cyl(x, y + 1.32, z, 0.05, 0.03, 0.06, GOLD_DARK, 6).sphere(x, y + 1.42, z, 0.06, GOLD, 6);
  },

  /** A few rows of stone seats on the bank: the only ones in the stadium, for those who judged. */
  seats(g, it) {
    const y = groundAt(it.x, it.z);
    for (let i = 0; i < 2; i++) g.box(it.x - 0.06, y + i * 0.09, it.z - 0.12 - i * 0.2, 0.8 - i * 0.1, 0.1, 0.2, i ? MARBLE_SHADE : STONE, false, MARBLE);
    if (it.n) amphora(g, it.x + 0.32, y, it.z + 0.2, CLAY_PALE);
  },

  /** A boundary pillar with a head on it and nothing else. */
  herm(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.3, 0.07, 0.3, STONE);
    g.box(it.x, y + 0.07, it.z, 0.17, 0.62, 0.15, MARBLE_SHADE, false, MARBLE);
    for (const s of [-1, 1]) g.box(it.x + s * 0.12, y + 0.52, it.z, 0.07, 0.06, 0.07, MARBLE_SHADE);
    g.sphere(it.x, y + 0.8, it.z, 0.1, MARBLE, 6);
  },

  /** One of the bronze figures put up along the way into the stadium, each paid for by the fine of somebody who cheated. */
  fined(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.34, 0.24, 0.34, STONE, false, MARBLE);
    g.box(it.x, y + 0.24, it.z, 0.26, 0.05, 0.26, MARBLE_SHADE);
    figure(g, it.x, y + 0.29, it.z, 1, BRONZE, !!it.n);
  },

  /** The arched way into the stadium, spanning the road from the pier this item stands on to the one two tiles south. */
  arch(g, it) {
    const road = groundAt(it.x, it.z + 1);
    g.push().at(it.x, road, it.z + 1).rotY(Math.PI / 2);
    g.arch(0, 0, 0, 2.14, 2.2, 0.46, MARBLE_SHADE, 0.36);
    // The stones of the head, picked out: a keystone and a band along the top.
    g.box(0, 2.2, 0, 2.2, 0.07, 0.52, MARBLE);
    g.box(0, 1.92, 0, 0.16, 0.28, 0.5, CLAY_PALE);
    g.pop();
    for (const dz of [-0.89, 0.89]) g.box(it.x, road, it.z + 1 + dz, 0.56, 0.12, 0.44, STONE);
  },

  /** A turning post: a short column with a bronze knob. The second one has had a wreath's worth of ribbon tied round it. */
  post(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.17, 0.15, 0.07, STONE, 8, MARBLE);
    g.cyl(it.x, y + 0.07, it.z, 0.09, 0.07, 0.7, MARBLE, 8);
    g.cyl(it.x, y + 0.77, it.z, 0.11, 0.11, 0.04, MARBLE_SHADE, 8).sphere(it.x, y + 0.87, it.z, 0.06, BRONZE, 6);
    if (it.n) g.cyl(it.x, y + 0.5, it.z, 0.095, 0.09, 0.05, CLAY, 8);
  },

  /** The judges' seat in the infield: a low stone stand with a bench, and the mast the race is called from. */
  judges(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.82, 0.12, 0.6, STONE, false, MARBLE);
    g.box(it.x - 0.05, y + 0.12, it.z - 0.14, 0.6, 0.14, 0.22, MARBLE_SHADE, false, MARBLE);
    g.box(it.x - 0.05, y + 0.26, it.z - 0.23, 0.6, 0.16, 0.05, MARBLE_SHADE);
    // The mast; its pennant is live (see `animate`).
    g.box(it.x + 0.32, y + 0.12, it.z + 0.2, 0.035, 1.0, 0.035, BARK).sphere(it.x + 0.32, y + 1.14, it.z + 0.2, 0.035, BRONZE, 5);
  },

  /** The stone the runners start from at the east end, with its two posts. */
  sill(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x - 0.2, y, it.z, 0.2, 0.06, 0.84, MARBLE_SHADE, false, MARBLE);
    for (const s of [-0.36, 0.36]) g.box(it.x - 0.2, y + 0.06, it.z + s, 0.06, 0.34, 0.06, BARK);
  },

  /** What is left of the stadium's south bank: a low swell of turf, with somebody's cushion left on it. */
  mound(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 0;
    g.dome(it.x, y, it.z, 0.44, mixHex(def.palette.ground, OLIVE, 0.4), 9, 2, 0.4);
    g.dome(it.x + 0.2, y, it.z - 0.12, 0.26, mixHex(def.palette.ground, OLIVE, 0.25), 7, 2, 0.45);
    if (n === 1) g.box(it.x - 0.1, y + 0.15, it.z + 0.12, 0.16, 0.04, 0.12, CLAY_PALE);
    if (n === 2) olive(g, it.x - 0.12, y + 0.1, it.z, 0.7, 5);
  },

  /** The gate: two columns, a beam and a low gable, spanning the way in from the post this item stands on. */
  gate(g, it) {
    const road = groundAt(it.x, it.z + 1);
    for (const dz of [0.22, 1.78]) {
      g.box(it.x, road, it.z + dz, 0.3, 0.1, 0.3, STONE);
      column(g, it.x, road + 0.1, it.z + dz, 1.2, 0.085);
    }
    g.box(it.x, road + 1.3, it.z + 1, 0.3, 0.12, 1.9, MARBLE_SHADE, false, MARBLE);
    g.push().at(it.x, road + 1.42, it.z + 1).rotY(Math.PI / 2).roof(0, 0, 0, 1.96, 0.24, 0.36, CLAY).pop();
  },

  /** The olive the wreaths are cut from: older and broader than the rest, with ribbons tied in it. */
  wreathTree(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.3, 0.3, 0.05, STONE, 10, MARBLE_SHADE);
    olive(g, it.x, y + 0.05, it.z, 1.15, 3);
    for (const [dx, dy, dz, hex] of [[0.2, 0.5, 0.16, GOLD], [-0.16, 0.56, 0.2, CLAY], [0.02, 0.42, 0.3, WHITE]] as const) g.box(it.x + dx, y + dy, it.z + dz, 0.03, 0.16, 0.03, hex);
  },

  /** The great altar: no building at all, only the ash of every offering made here, heaped on a stone ring. Its smoke is live. */
  altar(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.42, 0.42, 0.1, STONE, 12, MARBLE_SHADE);
    g.cyl(it.x, y + 0.1, it.z, 0.34, 0.2, 0.22, ASH, 10).cyl(it.x, y + 0.32, it.z, 0.2, 0.07, 0.2, shiftHex(ASH, 0.03), 9, STONE_DARK);
    g.box(it.x + 0.3, y, it.z + 0.3, 0.22, 0.07, 0.22, MARBLE_SHADE, false, MARBLE);
  },

  /** A statue on its base. `n` picks who: an ivory figure, a bronze one, a bronze one with an arm raised. */
  statue(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 0;
    g.box(it.x, y, it.z, 0.36, 0.2, 0.36, STONE, false, MARBLE);
    figure(g, it.x, y + 0.2, it.z, 1.1, n ? BRONZE : MARBLE, n === 2);
    if (!n) g.cyl(it.x, y + 0.76, it.z, 0.09, 0.09, 0.025, OLIVE, 7);
  },

  /** The sculptor's workshop: brick on a stone footing, as long as the room the god sits in, with a tiled roof and a yard. */
  workshop(g, it) {
    const y = groundAt(it.x, it.z),
      { x, z } = it;
    g.box(x - 0.05, y, z - 0.1, 1.6, 0.16, 1.5, STONE);
    g.box(x - 0.05, y + 0.16, z - 0.1, 1.5, 0.74, 1.4, BRICK);
    for (let i = 0; i < 3; i++) pane(g, true, x + 0.7, z - 0.1, y + 0.3 + i * 0.18, 1.4, 0.014, shiftHex(BRICK, -0.06), 0.004);
    for (let i = 0; i < 3; i++) pane(g, false, z + 0.6, x - 0.05, y + 0.3 + i * 0.18, 1.5, 0.014, shiftHex(BRICK, -0.06), 0.004);
    // A tall door in the long side, two high windows, a bench of work outside.
    pane(g, true, x + 0.7, z - 0.1, y + 0.16, 0.3, 0.52, DEEP);
    for (const u of [-0.6, 0.4]) pane(g, true, x + 0.7, z + u, y + 0.6, 0.16, 0.16, DEEP);
    for (const u of [-0.5, 0.05, 0.5]) pane(g, false, z + 0.6, x + u, y + 0.6, 0.16, 0.16, DEEP);
    g.push().at(x - 0.05, y + 0.9, z - 0.1).rotY(Math.PI / 2).roof(0, 0, 0, 1.52, 0.4, 1.62, CLAY).pop();
    g.box(x - 0.05, y + 1.28, z - 0.1, 0.06, 0.04, 1.54, CLAY_DARK);
  },

  amphorae(g, it) {
    const y = groundAt(it.x, it.z);
    for (let i = 0; i < (it.n ?? 3); i++) amphora(g, it.x - 0.26 + i * 0.26, y, it.z + (i % 2) * 0.16 - 0.08, i % 2 ? CLAY_PALE : CLAY);
  },

  /** The workshop's yard: blocks waiting to be cut, and a tusk. */
  blocks(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x - 0.16, y, it.z - 0.14, 0.4, 0.22, 0.3, MARBLE_SHADE, false, MARBLE);
    g.push().at(it.x + 0.2, y, it.z + 0.05).rotY(0.5).box(0, 0, 0, 0.26, 0.16, 0.22, STONE, false, MARBLE).pop();
    g.push().at(it.x - 0.2, y + 0.24, it.z - 0.14).rotZ(-1.2).cyl(0, 0, 0, 0.04, 0.012, 0.36, WHITE, 6).pop();
  },

  /** A stone trough of river water, for washing the dust off. */
  trough(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.7, 0.2, 0.36, STONE, false, MARBLE_SHADE);
    g.box(it.x, y + 0.14, it.z, 0.58, 0.07, 0.24, STONE, false, RIVER);
    g.box(it.x - 0.42, y, it.z, 0.07, 0.4, 0.07, STONE).box(it.x - 0.36, y + 0.33, it.z, 0.12, 0.04, 0.05, BRONZE);
  },

  /** A bench with what an athlete leaves on one: an oil flask, a scraper, a sponge. */
  strigils(g, it) {
    const y = groundAt(it.x, it.z);
    for (const s of [-0.26, 0.26]) g.box(it.x + s, y, it.z, 0.07, 0.16, 0.24, STONE);
    g.box(it.x, y + 0.16, it.z, 0.7, 0.05, 0.28, MARBLE_SHADE, false, MARBLE);
    g.sphere(it.x - 0.18, y + 0.26, it.z, 0.05, BRONZE, 6).box(it.x + 0.05, y + 0.21, it.z + 0.04, 0.2, 0.02, 0.03, BRONZE).sphere(it.x + 0.24, y + 0.24, it.z - 0.04, 0.045, SAND, 5);
  },

  reeds(g, it) {
    const y = groundAt(it.x, it.z) + WATER_Y;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + (it.n ?? 0),
        r = 0.1 + (i % 3) * 0.11,
        h = (0.3 + rnd(i + (it.n ?? 0) * 7) * 0.26) * it.scale;
      g.box(it.x + Math.cos(a) * r, y, it.z + Math.sin(a) * r * 0.8 + 0.12, 0.03, h, 0.03, i % 2 ? REED : LEAF_DARK);
      if (i % 3 === 0) g.box(it.x + Math.cos(a) * r, y + h, it.z + Math.sin(a) * r * 0.8 + 0.12, 0.045, 0.1, 0.045, BARK);
    }
  },

  /** A flat-bottomed river boat pulled in against the bank. */
  boat(g, it) {
    const y = groundAt(it.x, it.z) + WATER_Y;
    g.push().at(it.x, y, it.z).rotY(it.rot);
    g.box(0, -0.03, 0, 0.84, 0.15, 0.32, BARK, true, CLAY_PALE);
    for (const s of [-1, 1]) g.push().at(s * 0.42, -0.03, 0).rotY(Math.PI / 4).box(0, 0, 0, 0.23, 0.17, 0.23, BARK, true, CLAY_PALE).pop();
    g.box(0, 0.1, 0, 0.06, 0.04, 0.3, SAND).box(0.2, 0.12, 0, 0.3, 0.03, 0.04, SAND);
    g.pop();
  },

  /** Stepping stones where the river is shallow. */
  stones(g, it) {
    const y = groundAt(it.x, it.z) + WATER_Y;
    for (let i = 0; i < 3; i++) g.cyl(it.x - 0.3 + i * 0.3, y - 0.02, it.z + (i % 2) * 0.14 - 0.05, 0.13 - (i % 2) * 0.02, 0.1, 0.07, i % 2 ? STONE : STONE_DARK, 7, STONE);
  },
};

/**
 * The footbridge over the backwater: a slab of dressed stone the width of the road, flush and unfenced, with a
 * band of fired clay along its edge so the span stands out and a stepped corbel at each abutment. Nothing stands
 * in the water under it.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const x = span.along === 'x',
    n = span.tiles.length;
  span.tiles.forEach((t, i) => {
    g.box(t.x, t.y - 0.12, t.z, 1, 0.12, 1, CLAY_PALE, true, pal.path);
    for (const [end, dir] of [[0, -1], [n - 1, 1]] as const) {
      if (i !== end) continue;
      for (let k = 0; k < 2; k++) {
        const len = 0.34 - k * 0.14,
          off = dir * (0.5 - len / 2);
        g.box(t.x + (x ? off : 0), t.y - 0.12 - 0.1 * (k + 1), t.z + (x ? 0 : off), x ? len : 0.7, 0.1, x ? 0.7 : len, STONE, true);
      }
    }
  });
}

// ───────────────────────────── Her ─────────────────────────────

/** Where the temple's parts stand, in Her own space: the origin is the middle of Her tile, at the platform's height, and the temple lies behind it. */
const TEMPLE = {
  /** Middle and length of the whole building along z. */
  zc: -2.46,
  /** Floor of the temple above the platform: three steps. */
  floor: 0.3,
  /** Height of a column. */
  col: 2.8,
  /** The front row of columns, and how far apart the rows down the sides stand. */
  front: -0.78,
  bay: 0.68,
  /** Half the width between the corner columns, and where the two inner columns of the front stand: a wide middle bay, so the god is seen. */
  half: 1.18,
  inner: 0.66,
};

/** The god: seated on his throne in the porch, a sceptre in his left hand and the small winged figure standing on his right. Ivory flesh, a robe of gold. */
function god(g: Geo): void {
  const y = TEMPLE.floor;
  // The throne: a high back, arms, a footstool.
  g.box(0, y, -1.2, 0.86, 0.7, 0.5, BRONZE, false, GOLD_DARK);
  g.box(0, y, -1.42, 0.92, 2.0, 0.08, BRONZE, false, GOLD_DARK);
  for (const s of [-1, 1]) {
    g.box(s * 0.4, y + 0.7, -1.2, 0.08, 0.2, 0.5, BRONZE, false, GOLD_DARK);
    g.sphere(s * 0.42, y + 2.06, -1.42, 0.06, GOLD, 6);
  }
  g.box(0, y, -0.82, 0.58, 0.18, 0.26, BRONZE, false, GOLD_DARK);
  // The robe over his knees and falling to his feet.
  g.box(0, y + 0.7, -1.08, 0.64, 0.22, 0.6, GOLD);
  g.box(0, y + 0.18, -0.84, 0.6, 0.54, 0.16, GOLD, false, GOLD);
  for (const s of [-1, 1]) g.box(s * 0.15, y + 0.18, -0.73, 0.13, 0.07, 0.14, IVORY);
  // The body: bare to the waist on his right, the robe over his left shoulder.
  g.box(0, y + 0.92, -1.24, 0.6, 0.72, 0.32, IVORY);
  g.box(0, y + 0.9, -1.24, 0.64, 0.17, 0.36, GOLD);
  g.box(0.17, y + 0.9, -1.24, 0.3, 0.8, 0.36, GOLD);
  g.box(0, y + 1.62, -1.24, 0.8, 0.12, 0.32, IVORY);
  g.box(0.25, y + 1.62, -1.24, 0.32, 0.13, 0.35, GOLD);
  // The head: hair and beard of gold, and a wreath of olive.
  g.cyl(0, y + 1.72, -1.22, 0.09, 0.09, 0.08, IVORY, 6);
  g.sphere(0, y + 1.94, -1.2, 0.19, IVORY, 8);
  g.dome(0, y + 1.96, -1.23, 0.2, GOLD_DARK, 8, 3);
  g.box(0, y + 1.72, -1.06, 0.2, 0.2, 0.1, GOLD_DARK);
  g.cyl(0, y + 2.02, -1.21, 0.215, 0.215, 0.04, LEAF_DARK, 8);
  // His right arm, out over his knee, and the winged figure on its palm.
  g.box(-0.47, y + 1.14, -1.22, 0.14, 0.5, 0.16, IVORY);
  g.box(-0.47, y + 1.12, -1.0, 0.13, 0.12, 0.42, IVORY);
  g.cyl(-0.47, y + 1.24, -0.84, 0.055, 0.03, 0.2, GOLD, 6).sphere(-0.47, y + 1.48, -0.84, 0.04, IVORY, 5);
  for (const s of [-1, 1]) g.push().at(-0.47, y + 1.38, -0.86).rotZ(s * 0.7).box(s * 0.08, 0, 0, 0.16, 0.035, 0.02, WHITE).pop();
  // His left arm and the sceptre, a bird on its tip.
  g.box(0.47, y + 1.14, -1.22, 0.14, 0.5, 0.16, GOLD);
  g.box(0.47, y + 1.3, -1.04, 0.12, 0.12, 0.34, IVORY);
  g.box(0.49, y, -0.9, 0.045, 2.42, 0.045, GOLD);
  g.sphere(0.49, y + 2.47, -0.9, 0.055, GOLD, 6).box(0.49, y + 2.46, -0.9, 0.2, 0.03, 0.05, GOLD);
}

function monument(g: Geo): void {
  const { zc, floor, col, front, bay, half, inner } = TEMPLE;
  // Three steps all round.
  for (let i = 0; i < 3; i++) g.box(0, i * 0.1, zc, 2.9 - i * 0.12, 0.1, 3.96 - i * 0.12, i % 2 ? MARBLE : MARBLE_SHADE, false, MARBLE);
  // The room behind the porch. Its front wall is in shade, which is what the gold is seen against.
  g.box(0, floor, -2.84, 1.84, col, 2.72, shiftHex(MARBLE_SHADE, -0.02));
  pane(g, false, -1.48, 0, floor, 1.84, col, DEEP);
  pane(g, false, -1.48, 0, floor, 1.84, 0.08, GOLD_DARK, 0.008);
  god(g);
  // The columns: four across the front, with a wide bay in the middle, and six down each side.
  for (const s of [-1, 1]) {
    column(g, s * inner, floor, front, col, 0.115);
    for (let i = 0; i < 6; i++) column(g, s * half, floor, front - i * bay, col, 0.115);
    column(g, s * inner, floor, front - 5 * bay, col, 0.115);
  }
  // Beam, frieze and cornice. The frieze's upright bars are painted, as they were.
  const top = floor + col,
    zm = front - 2.5 * bay,
    len = 5 * bay + 0.3;
  g.box(0, top, zm, half * 2 + 0.3, 0.16, len, MARBLE);
  g.box(0, top + 0.16, zm, half * 2 + 0.26, 0.15, len - 0.04, MARBLE_SHADE);
  for (let u = -half; u <= half + 0.01; u += half / 4) pane(g, false, zm + (len - 0.04) / 2, u, top + 0.17, 0.08, 0.13, DEEP);
  for (let i = 0; i <= 12; i++) pane(g, true, half + 0.13, zm - (len - 0.04) / 2 + 0.12 + (i * (len - 0.28)) / 12, top + 0.17, 0.08, 0.13, DEEP);
  g.box(0, top + 0.31, zm, half * 2 + 0.46, 0.05, len + 0.16, MARBLE);
  // The roof, tiled; the gable's field painted, with a gold disc in it; gold on the ridge and at the corners.
  const ry = top + 0.36,
    rw = half * 2 + 0.46,
    rd = len + 0.16,
    zf = zm + rd / 2;
  roofZ(g, 0, ry, zm, rw, 0.62, rd, CLAY, MARBLE);
  g.tri(-rw / 2 + 0.3, ry + 0.06, zf + 0.006, rw / 2 - 0.3, ry + 0.06, zf + 0.006, 0, ry + 0.5, zf + 0.006, DEEP, true);
  g.push().at(0, ry + 0.2, zf + 0.012).rotX(Math.PI / 2).cyl(0, 0, 0, 0.1, 0.1, 0.012, GOLD, 10, GOLD).pop();
  for (const s of [-1, 1]) pane(g, false, zf + 0.012, s * 0.42, ry + 0.09, 0.2, 0.07, IVORY, 0);
  g.box(0, ry + 0.6, zm, 0.07, 0.04, rd, CLAY_DARK);
  for (let i = 1; i < 7; i++) for (const s of [-1, 1]) g.push().at((s * rw) / 4, ry + 0.31, zm - rd / 2 + (i * rd) / 7).rotZ(-s * Math.atan2(0.62, rw / 2)).box(0, 0, 0, rw / 2 + 0.1, 0.02, 0.035, CLAY_DARK).pop();
  g.sphere(0, ry + 0.74, zf - 0.04, 0.09, GOLD, 6).box(0, ry + 0.6, zf - 0.04, 0.05, 0.1, 0.05, GOLD_DARK);
  for (const s of [-1, 1]) g.pyramid(s * (rw / 2 - 0.06), ry, zf - 0.06, 0.12, 0.2, 0.12, GOLD);
}

// ───────────────────────────── sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY1 = def.palette.sky[1]!;
const FAR = mixHex(SKY1, RIVER, 0.3);
const NEAR = mixHex(SKY1, OLIVE, 0.42);
/** The hills of the valley: round, wooded, one behind another. */
const HILLS = svgUrl(`<path d='M0,40 L0,26 C10,14 20,10 30,18 C38,6 52,4 62,16 C70,10 82,12 90,22 C96,18 100,20 100,26 L100,40 Z' fill='${FAR}'/>`, 100, 40);
const HILLS_NEAR = svgUrl(`<path d='M0,30 L0,20 C8,12 18,10 26,16 C36,8 48,10 56,18 C66,10 80,8 90,16 L100,20 L100,30 Z' fill='${NEAR}'/>`, 100, 30);
/** A row of cypresses on the skyline. */
const CYPRESSES = svgUrl(
  `<g fill='${mixHex(SKY1, CYPRESS, 0.5)}'>${[4, 13, 19, 34, 41, 58, 66, 73, 90].map((x, i) => `<path d='M${x},20 C${x - 2.2},${12 - (i % 3) * 2} ${x - 1},${4 - (i % 2) * 2} ${x},${2 - (i % 3)} C${x + 1},${4 - (i % 2) * 2} ${x + 2.2},${12 - (i % 3) * 2} ${x},20 Z'/>`).join('')}</g>`,
  100,
  20,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(245,236,216,0))`;
const BIRD = svgUrl(`<path d='M2,10 C8,3 14,4 18,9 C22,4 28,3 34,10' fill='none' stroke='${mixHex(BARK, def.palette.sky[0]!, 0.45)}' stroke-width='2' stroke-linecap='round'/>`, 36, 14);

// ───────────────────────────── live decoration ─────────────────────────────

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const mat = flatMaterial();
  const road = map.groundRoutes[0]!;

  // The race: a chevron on every tile of the lap, pointing the way the field runs. They are there while a race is
  // called or run and not otherwise, so it is told by a shape and not by a colour.
  const lap: { x: number; y: number; z: number; a: number; dx: number; dz: number }[] = [];
  for (let i = RACE.from; i < RACE.to; i++) {
    const p = road.points[i]!,
      q = road.points[i + 1]!;
    lap.push({ x: (p.x + q.x) / 2, y: Math.max(p.y, q.y) + 0.02, z: (p.z + q.z) / 2, a: Math.atan2(q.x - p.x, q.z - p.z), dx: q.x - p.x, dz: q.z - p.z });
  }
  const cg = new Geo();
  for (const s of [-1, 1]) laid(cg, 0, WHITE, [0, 0.2], [s * 0.3, -0.06], [s * 0.3, -0.2], [0, 0.06]);
  const chevMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const chevrons = new THREE.InstancedMesh(cg.build(), chevMat, lap.length);
  chevrons.frustumCulled = false;
  chevrons.name = 'olympia-chevrons';
  chevrons.visible = false;
  chevrons.renderOrder = 2;
  group.add(chevrons);
  const setChevrons = (slide: number): void => {
    lap.forEach((c, i) => {
      dummy.position.set(c.x + c.dx * slide, c.y, c.z + c.dz * slide);
      dummy.rotation.set(0, c.a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      chevrons.setMatrixAt(i, dummy.matrix);
    });
    chevrons.instanceMatrix.needsUpdate = true;
  };
  setChevrons(0);

  // The pennant on the judges' mast: down while the track is quiet, run up when a race is called.
  const seat = def.map.scenery.find((s) => s.type === 'judges')!;
  const mast = { x: seat.x + 0.32, y: groundAt(seat.x, seat.z) + 0.12, z: seat.z + 0.2 };
  const pg = new Geo();
  pg.tri(0, 0, 0, 0.34, 0.09, 0, 0, 0.18, 0, CLAY, true).tri(0, 0, 0, 0, 0.18, 0, 0.34, 0.09, 0, CLAY, true);
  pg.tri(0, 0.06, 0.001, 0.12, 0.09, 0.001, 0, 0.12, 0.001, WHITE, true).tri(0, 0.06, -0.001, 0, 0.12, -0.001, 0.12, 0.09, -0.001, WHITE, true);
  const pennant = new THREE.Mesh(pg.build(), mat);
  pennant.name = 'olympia-pennant';
  group.add(pennant);

  // Smoke from the great altar: a few pale puffs going straight up in the still air.
  const altar = def.map.scenery.find((s) => s.type === 'altar')!;
  const smokeAt = { x: altar.x, y: groundAt(altar.x, altar.z) + 0.52, z: altar.z };
  const sg = new Geo();
  sg.sphere(0, 0, 0, 0.1, WHITE, 6);
  const smokeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false });
  const PUFFS = 5;
  const smoke = new THREE.InstancedMesh(sg.build(), smokeMat, PUFFS);
  smoke.frustumCulled = false;
  smoke.name = 'olympia-smoke';
  group.add(smoke);

  // Two swallows over the stadium.
  const bg = new Geo();
  for (const s of [-1, 1]) bg.tri(0, 0, 0.06, s * 0.24, 0.04, -0.04, 0, 0, -0.05, DEEP).tri(0, 0, -0.05, s * 0.24, 0.04, -0.04, 0, 0, 0.06, DEEP);
  const swallows = [new THREE.Mesh(bg.build(), mat), new THREE.Mesh(bg.build(), mat)];
  swallows.forEach((m, i) => {
    m.name = `olympia-swallow-${i}`;
    group.add(m);
  });

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    const t = calm ? 0 : time;

    // ── the race ──
    const want = raceLevel(sim);
    // With the clock stopped (a pause, a stepped frame) there is nothing to ease: the track is simply as it is.
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 4));
    if (Math.abs(want - level) < 0.004) level = want;
    chevrons.visible = level > 0.01;
    chevMat.opacity = Math.min(1, level * 1.4) * 0.85;
    // While it is run the chevrons travel the way the field does, a third of a tile and back to the start.
    if (chevrons.visible && !calm) setChevrons(level > 0.6 ? ((time * 0.9) % 1) * 0.34 - 0.17 : 0);
    const up = ease(Math.min(1, level * 2));
    pennant.position.set(mast.x + 0.02, mast.y + 0.2 + up * 0.72, mast.z);
    pennant.rotation.y = -0.5 + Math.sin(t * 1.3) * 0.12 * up;

    // ── the altar ──
    for (let i = 0; i < PUFFS; i++) {
      const u = calm ? (i + 0.5) / PUFFS : (time * 0.11 + i / PUFFS) % 1;
      dummy.position.set(smokeAt.x + Math.sin(u * 5 + i) * 0.06 * u, smokeAt.y + u * 1.3, smokeAt.z + Math.cos(u * 4 + i * 2) * 0.05 * u);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar((0.5 + u * 1.3) * Math.min(1, u * 6) * (1 - u * u));
      dummy.updateMatrix();
      smoke.setMatrixAt(i, dummy.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;

    // ── the swallows ──
    swallows.forEach((m, i) => {
      const a = t * 0.16 + i * 2.7 + 0.6;
      m.position.set(17.5 + Math.cos(a) * (5 + i * 1.5), 4.6 + i * 0.5 + Math.sin(t * 0.33 + i) * 0.25, 8 + Math.sin(a) * 3.2);
      m.rotation.set(0, -a, Math.sin(t * 1.2 + i) * 0.16);
    });
  };
}

// ───────────────────────────── what the bosses and the games do ─────────────────────────────

// The Runner in Armour comes off the mark: dust where he stood, and a thin ring for the shield.
registerFx('raceStart', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.15, e.z, 12, SAND, 1.8, 0.6, 0.9, K.mote, 0.4);
  fx.ring(e.x, y + 0.03, e.z, 0.3, 1.3, 0.5, SAND, 0.6);
  fx.ring(e.x, y + 0.6, e.z, 0.5, 0.7, Math.max(0.4, e.v), GOLD_DARK, 0.45, 0, SOFT.ringThin);
});
// He turns at the post.
registerFx('secondLength', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.03, e.z, 1.2, 0.3, 0.6, WHITE, 0.6, 0, SOFT.ringThin);
  fx.burst(e.x, y + 0.2, e.z, 8, SAND, 1.4, 0.5, 0.8, K.mote, 0.4);
});
// The shield goes down.
registerFx('shieldDown', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 0.7, e.z, 4, BRONZE, 1.6, 0.8, 1.3, K.shield, 0.9);
  fx.ring(e.x, y + 0.03, e.z, 0.3, 1.5, 0.6, BRONZE, 0.55);
  ctx.kick(0.02);
});
/** How wide the haunted patch is, from the ability's own data. */
const HAUNT_R = def.boss.abilities.find((a) => a.type === 'hauntedTurn')?.params.radius ?? 1.6;
// The Horse-Frightener haunts a turn: a ring where it stands, and at the turn a mark that stays as long as the haunting does.
registerFx('hauntedTurn', (fx, ctx, e, y) => {
  const oy = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x, y + 0.03, e.z, 1.2, 0.3, 0.6, WHITE, 0.5, 0, SOFT.ringThin);
  fx.ring(e.x2, oy + 0.04, e.z2, 0.2, 1.6, 0.7, WHITE, 0.6);
  fx.during(e.v, -1, e.x2, e.z2, (f, c, px, _gy, pz, u) => {
    const d = f.scratch,
      env = Math.min(1, u * 6, (1 - u) * 5),
      turn = c.settings.reducedMotion ? 0 : u * e.v * 0.5;
    // A wheel of pale spokes lying on the road, turning slowly: the shape says "here", whatever the colours are.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI + turn;
      d.position.set(px, oy + 0.05, pz);
      d.rotation.set(0, a, 0);
      d.scale.set(HAUNT_R * 1.9 * c.dyn, 1, 0.1 * c.dyn);
      d.updateMatrix();
      c.soft.put(SOFT.quad, d.matrix, lin(WHITE), 0.5 * env);
    }
    d.position.set(px, oy + 0.05, pz);
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(HAUNT_R * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.ringThin, d.matrix, lin(WHITE), 0.7 * env);
  });
});
// Somebody takes fright: a start of dust at its feet and a small ring.
registerFx('fright', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.5, e.z, 4, WHITE, 1.4, 0.4, 0.7, K.paper, 0.8);
  fx.ring(e.x, y + 0.03, e.z, 0.15, 0.6, 0.4, WHITE, 0.5, 0, SOFT.ringThin);
});
// The colts come through.
registerFx('bolted', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 16, SAND, 2.4, 0.7, 1, K.mote, 0.5);
  fx.ring(e.x, y + 0.03, e.z, 0.4, 2.2, 0.7, SAND, 0.6);
  ctx.kick(0.02);
});
// The race is called: rings at the crossing, where the lap begins; then one along the track as they go.
registerFx('stageEventWarn:theRace', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.03, e.z, 0.2, 1.5, 1.2, i % 2 ? CLAY : WHITE, 0.55, i * 0.7);
});
registerFx('stageEvent:theRace', (fx, ctx) => {
  const pts = ctx.map.groundRoutes[0]!.points;
  for (let i = RACE.from; i <= RACE.to; i += 4) fx.ring(pts[i]!.x, pts[i]!.y + 0.03, pts[i]!.z, 0.2, 0.9, 0.7, WHITE, 0.55, ((i - RACE.from) / 4) * 0.08);
});
registerFx('raceOver', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.03, e.z, 1.3, 0.3, 0.7, MARBLE_SHADE, 0.4);
});

/** Olympia: the temple with the god in it, the treasuries, the grove, the stadium and the river. */
export const olympia: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Stray Colt: chestnut, a dark mane, long in the face.
    runner: { body: '#A8714C', trim: '#4E3A34', prop: IVORY, head: -1, features: ['ears', 'longSnout', 'tail'] },
    // Truce-Breaker: wine-red tunic, a bronze helmet with a crest.
    soldier: { body: '#7A3F4B', trim: BRONZE, prop: '#D9C9A6', head: 0, features: ['crest', 'eyes'] },
    // Shield-Carrier: dark behind one of the temple's round bronze shields.
    shieldbearer: { body: '#4F4560', trim: CLAY, prop: mixHex(GOLD, CLAY, 0.35), head: 0, features: ['crest'] },
    // Gadfly: dark, glassy wings, eyes too big for it.
    flyer: { body: '#3E4744', trim: '#A9C4BE', prop: '#DCE7E2', head: -1, features: ['eyes', 'mandibles', 'stalks'], pale: CLAY_PALE },
    // Prize Bull: nearly black, pale horns, a ribbon.
    brute: { body: '#4A3B3C', trim: CLAY, prop: IVORY, head: -1, features: ['bullHorns', 'snout', 'tail'], pale: IVORY },
  },
  eggs: {
    // An olive wreath, stood on edge to face the camera: a ring of leaves and a twist of ribbon.
    'olympia.wreath': (g) => {
      g.push().rotY(Math.PI / 4);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.push().at(Math.cos(a) * 0.11, 0.13 + Math.sin(a) * 0.11, 0).rotZ(a + 0.9).box(0, -0.03, 0, 0.035, 0.07, 0.025, i % 2 ? LEAF_DARK : OLIVE).pop();
      }
      g.box(0, 0, 0, 0.03, 0.06, 0.02, GOLD);
      g.pop();
    },
    // A sculptor's mould: a slab of fired clay with one fold of the robe pressed into it.
    'olympia.mould': (g) => {
      g.box(0, 0, 0, 0.26, 0.07, 0.2, CLAY_DARK, false, CLAY);
      for (let i = 0; i < 4; i++) g.push().at(-0.08 + i * 0.055, 0.07, 0).rotY(0.25).box(0, 0, 0, 0.022, 0.012, 0.16, i % 2 ? CLAY_PALE : GOLD).pop();
    },
    // A pair of jumping weights: stone, each with a grip cut through it.
    'olympia.weights': (g) => {
      for (const s of [-1, 1]) {
        g.push().at(s * 0.08, 0, s * 0.03).rotY(0.4 * s);
        g.box(0, 0, 0, 0.09, 0.07, 0.2, STONE_DARK, false, STONE).box(0, 0.07, 0.06, 0.09, 0.035, 0.07, STONE).box(0, 0.07, -0.06, 0.09, 0.035, 0.07, STONE);
        g.pop();
      }
    },
  },
  skyShapes: [
    // Far: the midsummer sun in its haze, and the wooded hills of the valley.
    { depth: 0, name: 'sun', css: `left:20%;top:8%;width:24vmin;height:24vmin;border-radius:50%;background:radial-gradient(${WHITE} 24%,rgba(245,236,216,0) 70%);opacity:.8` },
    { depth: 0, name: 'horizon', css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY1, OLIVE, 0.3)},${mixHex(SKY1, OLIVE, 0.48)} 14vmin,${mixHex(SKY1, SAND, 0.5)});opacity:.7` },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:15vmin;background:${HILLS} 0 100%/88vmin 15vmin repeat-x;opacity:.55` },
    // Mid: nearer hills, cypresses on the skyline, a long cloud.
    { depth: 1, name: 'hillsNear', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:9vmin;background:${HILLS_NEAR} 0 100%/70vmin 9vmin repeat-x;opacity:.5` },
    { depth: 1, name: 'cypresses', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:6vmin;background:${CYPRESSES} 0 100%/58vmin 6vmin repeat-x;opacity:.4` },
    { depth: 1, css: `left:56%;top:14%;width:46vmin;height:6vmin;${CLOUD};opacity:.55`, motion: { kind: 'cross', period: 600 } },
    // Near: the heat lying on the plain, one more cloud, a bird or two.
    {
      depth: 2,
      name: 'heat',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:12vmin;background:linear-gradient(rgba(245,236,216,0),rgba(245,236,216,.65),rgba(245,236,216,0))`,
      motion: { kind: 'breathe', period: 16, amount: 0.3 },
    },
    { depth: 2, css: `left:6%;top:26%;width:34vmin;height:5vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 460 } },
    { depth: 2, css: `left:30%;top:20%;width:4vmin;height:1.5vmin;background:${BIRD} 0 0/100% 100% no-repeat;opacity:.5`, motion: [{ kind: 'cross', period: 260 }, { kind: 'bob', period: 6, y: 1 }] },
    // Front: the river's own light, low across the foot of the sky.
    {
      depth: 3,
      css: `left:-10%;bottom:calc(${FOOT} - 2vmin);width:120%;height:8vmin;background:linear-gradient(rgba(127,180,194,0),rgba(127,180,194,.32),rgba(127,180,194,0))`,
      motion: [{ kind: 'breathe', period: 13, amount: 0.3 }, { kind: 'sway', period: 44, x: 3 }],
    },
  ],
  /** The Champion as a victor of the games: a white tunic, an olive wreath, a javelin, and a discus carried like a shield. */
  champion(g) {
    g.box(-0.1, 0, 0, 0.13, 0.46, 0.15, SAND).box(0.1, 0, 0, 0.13, 0.46, 0.15, SAND);
    g.box(0, 0.4, 0, 0.46, 0.56, 0.28, WHITE);
    g.box(0, 0.5, 0, 0.5, 0.07, 0.31, GOLD);
    g.box(-0.3, 0.52, 0, 0.11, 0.4, 0.13, SAND).box(0.3, 0.52, 0, 0.11, 0.4, 0.13, SAND);
    g.sphere(0, 1.1, 0, 0.16, SAND, 7);
    g.cyl(0, 1.16, 0, 0.18, 0.18, 0.05, LEAF_DARK, 8, SAND);
    g.push().at(-0.34, 0.66, 0.1).rotX(Math.PI / 2).cyl(0, 0, 0, 0.24, 0.24, 0.05, BRONZE, 10, GOLD_DARK).pop();
    g.box(0.36, 0.05, 0.08, 0.035, 1.5, 0.035, BARK).pyramid(0.36, 1.55, 0.08, 0.07, 0.2, 0.07, BRONZE);
  },
  animate,
};
