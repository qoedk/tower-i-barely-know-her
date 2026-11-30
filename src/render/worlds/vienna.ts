import * as THREE from 'three';
import { TRAM_LINE, WALTZ, vienna as def } from '../../data/worlds/vienna';
import type { Palette } from '../../data/types';
import { mastersWaltz } from '../../sim/abilities/vienna';
import { onTheFloor, waltzState } from '../../sim/events/vienna';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { basilisk } from '../bosses/basilisk';
import { dancingMaster } from '../bosses/dancingMaster';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('dancingMaster', dancingMaster);
registerBoss('basilisk', basilisk);

/**
 * Vienna: pale limestone and plaster, zinc-grey mansards, green copper on the domes, imperial yellow on the palace,
 * and the red of the trams and of the giant wheel's cabins. The old town is the back of the board and what stands
 * tall is kept to its two back edges and to the Prater's corner, so the road is never behind a wall. Everything
 * here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const LIMESTONE = C.limestone!,
  KAISER = C.kaiser!,
  COPPER = C.copper!,
  TRAM = C.tram!,
  SOOT = C.soot!,
  MOCHA = C.mocha!;
const WHITE = shiftHex(LIMESTONE, 0.06, 0.5);
const STONE_DARK = shiftHex(LIMESTONE, -0.1);
/** The cathedral's own stone: limestone that has stood in coal smoke for a few centuries. */
const GOTHIC = mixHex(LIMESTONE, SOOT, 0.2);
const GOTHIC_DARK = mixHex(LIMESTONE, SOOT, 0.36);
const GRANITE = def.palette.cliff;
const ZINC = mixHex(SOOT, def.palette.water, 0.42);
const ZINC_DARK = shiftHex(ZINC, -0.06);
const COPPER_PALE = mixHex(COPPER, WHITE, 0.3);
const COPPER_DARK = shiftHex(COPPER, -0.1);
const LEAF = shiftHex(mixHex(COPPER, KAISER, 0.36), -0.05);
const LEAF_DARK = shiftHex(LEAF, -0.07);
const LAWN = mixHex(LEAF, def.palette.ground, 0.35);
const PLASTER = mixHex(KAISER, WHITE, 0.72);
const PALACE = shiftHex(KAISER, 0.03);
const PANE = mixHex(SOOT, def.palette.water, 0.3);
const GLASS = mixHex(def.palette.water, WHITE, 0.6);
const GILT = shiftHex(KAISER, 0.07);
const TIMBER = mixHex(MOCHA, SOOT, 0.3);
const MARBLE = shiftHex(WHITE, 0.03, 0.3);
const ASPHALT = mixHex(def.palette.ground, SOOT, 0.22);
const PARQUET = mixHex(def.palette.path, KAISER, 0.45);
const PARQUET_DARK = mixHex(def.palette.path, MOCHA, 0.42);
const STONE_GREY = '#8F8B84';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** The giant wheel: where its axle is above the ground, how big it is and how many cabins hang on it. */
const WHEEL = { r: 1.85, axle: 2.12, cabins: 14, turn: Math.PI / 4 };
/** The top of Her spire, shared with the island card's sense of proportion. */
const SPIRE_TOP = 4.2;
/** Her is drawn larger than life. */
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

/** A flat rectangle laid on the ground at height `y`, facing up. */
function laid(g: Geo, y: number, x0: number, z0: number, x1: number, z1: number, hex: string): void {
  g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], hex, true);
}

/** A window: a pale frame with a dark pane in it. */
function sash(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, frame = WHITE): void {
  pane(g, px, at, u, y, w, h, frame);
  pane(g, px, at, u, y + 0.014, w - 0.03, h - 0.028, PANE, 0.009);
}

/** An opening with a head painted on a wall: round, or pointed when `gothic` is set. */
function arched(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, gothic = false): void {
  pane(g, px, at, u, y, w, h, hex);
  const e = at + 0.006,
    top = y + h,
    r = w / 2;
  if (gothic) {
    if (px) g.tri(e, top, u + r, e, top, u - r, e, top + w * 0.9, u, hex, true);
    else g.tri(u - r, top, e, u + r, top, e, u, top + w * 0.9, e, hex, true);
    return;
  }
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI,
      a1 = ((i + 1) / 4) * Math.PI;
    const p0 = [u + Math.cos(a0) * r, top + Math.sin(a0) * r],
      p1 = [u + Math.cos(a1) * r, top + Math.sin(a1) * r];
    if (px) g.tri(e, top, u, e, p0[1]!, p0[0]!, e, p1[1]!, p1[0]!, hex, true);
    else g.tri(u, top, e, p0[0]!, p0[1]!, e, p1[0]!, p1[1]!, e, hex, true);
  }
}

/** A chestnut or a lime, round-headed, as the city's avenues are planted. */
function chestnut(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.36 * k, TIMBER, 6);
  g.sphere(x, y + 0.62 * k, z, 0.3 * k, seed % 2 ? LEAF : LEAF_DARK, 7);
  g.sphere(x + 0.16 * k, y + 0.52 * k, z + 0.1 * k, 0.2 * k, shiftHex(LEAF, 0.04), 6);
  g.sphere(x - 0.15 * k, y + 0.56 * k, z - 0.07 * k, 0.2 * k, LEAF_DARK, 6);
}

/** A copper dome gone green, on a drum, with a lantern and a gilt ball. */
function cupola(g: Geo, x: number, y: number, z: number, r: number, drum = r * 0.5): void {
  g.cyl(x, y, z, r, r, drum, LIMESTONE, 10, WHITE);
  g.cyl(x, y + drum, z, r * 1.08, r * 1.08, r * 0.1, WHITE, 10);
  g.dome(x, y + drum + r * 0.1, z, r, COPPER, 10, 4, 1.05);
  g.cyl(x, y + drum + r * 1.1, z, r * 0.2, r * 0.2, r * 0.3, COPPER_PALE, 6).cone(x, y + drum + r * 1.4, z, r * 0.24, r * 0.3, COPPER, 6);
  g.sphere(x, y + drum + r * 1.76, z, r * 0.09, GILT, 5);
}

/** A mansard of zinc over a block `w` by `d` at height `y`: steep below, a flat top, and dormers along the front. */
function mansard(g: Geo, x: number, y: number, z: number, w: number, d: number, h: number, hex = ZINC): void {
  const i = 0.1;
  g.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2 - i, y + h, z + d / 2 - i], [x - w / 2 + i, y + h, z + d / 2 - i], hex);
  g.quad([x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [x - w / 2 + i, y + h, z - d / 2 + i], [x + w / 2 - i, y + h, z - d / 2 + i], hex);
  g.quad([x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x + w / 2 - i, y + h, z - d / 2 + i], [x + w / 2 - i, y + h, z + d / 2 - i], shiftHex(hex, -0.05));
  g.quad([x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x - w / 2 + i, y + h, z + d / 2 - i], [x - w / 2 + i, y + h, z - d / 2 + i], shiftHex(hex, -0.05));
  g.quad([x - w / 2 + i, y + h, z + d / 2 - i], [x + w / 2 - i, y + h, z + d / 2 - i], [x + w / 2 - i, y + h, z - d / 2 + i], [x - w / 2 + i, y + h, z - d / 2 + i], shiftHex(hex, 0.06));
}

/** A street lamp: a dark post with two arms and a pale globe on each. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.055, 0.04, 0.07, SOOT, 6).cyl(x, y + 0.07, z, 0.02, 0.016, 0.5, SOOT, 5);
  g.box(x, y + 0.55, z, 0.26, 0.016, 0.016, SOOT);
  for (const s of [-0.12, 0.12]) g.sphere(x + s, y + 0.52, z, 0.045, shiftHex(KAISER, 0.16, 0.5), 6);
}

/**
 * A horse in local space along x, head at +x, feet on y = 0: four legs, a barrel, an arched neck, a head and a
 * tail. `k` is its size (a cab horse is about 0.3 to the withers).
 */
function horse(g: Geo, hex: string, k = 1, mane = shiftHex(hex, -0.12)): void {
  for (const [dx, dz] of [[-0.13, -0.045], [-0.13, 0.045], [0.11, -0.045], [0.11, 0.045]] as const) g.box(dx * k, 0, dz * k, 0.035 * k, 0.17 * k, 0.035 * k, hex);
  g.box(-0.01 * k, 0.16 * k, 0, 0.32 * k, 0.13 * k, 0.12 * k, hex);
  g.push().at(0.15 * k, 0.24 * k, 0).rotZ(-0.6).box(0, 0, 0, 0.07 * k, 0.17 * k, 0.07 * k, hex).pop();
  g.box(0.24 * k, 0.34 * k, 0, 0.13 * k, 0.06 * k, 0.06 * k, hex);
  g.box(0.14 * k, 0.3 * k, 0, 0.03 * k, 0.12 * k, 0.03 * k, mane);
  g.push().at(-0.17 * k, 0.26 * k, 0).rotZ(0.45).box(0, -0.15 * k, 0, 0.03 * k, 0.15 * k, 0.03 * k, mane).pop();
}

/** A wheel standing in the x-y plane at (x, y, z): a dark tyre, a pale face and a hub. */
function cartWheel(g: Geo, x: number, y: number, z: number, r: number, hex = SOOT): void {
  g.push().at(x, y, z).rotX(Math.PI / 2).cyl(0, -0.012, 0, r, r, 0.024, hex, 10, hex).cyl(0, -0.014, 0, r * 0.72, r * 0.72, 0.028, KAISER, 8, KAISER).cyl(0, -0.016, 0, r * 0.2, r * 0.2, 0.032, hex, 6, hex).pop();
}

/**
 * A fiacre: the two-horse cab of the city. An open carriage with its hood folded back, two large wheels and two
 * small, the coachman's box in front, and a pair of dark horses. Along x, the horses at +x.
 */
function fiaker(g: Geo, x: number, y: number, z: number): void {
  g.push().at(x - 0.14, y, z - 0.08);
  for (const s of [-0.13, 0.13]) {
    cartWheel(g, -0.13, 0.13, s, 0.13);
    cartWheel(g, 0.15, 0.09, s, 0.09);
  }
  g.box(0, 0.14, 0, 0.44, 0.1, 0.22, SOOT, true).box(-0.06, 0.24, 0, 0.26, 0.06, 0.2, TRAM);
  g.push().at(-0.2, 0.24, 0).rotZ(0.5).box(0, 0, 0, 0.05, 0.2, 0.22, SOOT).pop();
  g.box(0.17, 0.24, 0, 0.1, 0.12, 0.2, SOOT).box(0.17, 0.36, 0, 0.12, 0.03, 0.2, MOCHA);
  // The coachman: a dark coat and a bowler hat.
  g.box(0.17, 0.39, 0, 0.09, 0.14, 0.11, SOOT).sphere(0.17, 0.57, 0, 0.04, WHITE, 5).cyl(0.17, 0.59, 0, 0.045, 0.04, 0.045, SOOT, 6).cyl(0.17, 0.585, 0, 0.065, 0.065, 0.01, SOOT, 6);
  g.box(0.33, 0.2, 0, 0.26, 0.016, 0.016, TIMBER);
  g.pop();
  for (const s of [-0.075, 0.075]) {
    g.push().at(x + 0.3, y, z - 0.08 + s);
    horse(g, s < 0 ? shiftHex(MOCHA, -0.08) : MOCHA, 0.92, SOOT);
    g.pop();
  }
}

/** A round marble-topped table on one iron leg, with two bentwood chairs. Its top is `TABLE_Y` above the ground. */
const TABLE_Y = 0.36;
function coffeeTable(g: Geo, x: number, y: number, z: number, turn: number): void {
  g.cyl(x, y, z, 0.07, 0.03, 0.03, SOOT, 6).cyl(x, y + 0.03, z, 0.018, 0.018, TABLE_Y - 0.05, SOOT, 5);
  g.cyl(x, y + TABLE_Y - 0.02, z, 0.15, 0.15, 0.02, MARBLE, 10, MARBLE);
  for (const a of [turn, turn + Math.PI * 0.9]) {
    const cx = x + Math.cos(a) * 0.23,
      cz = z + Math.sin(a) * 0.23;
    g.cyl(cx, y, cz, 0.05, 0.06, 0.17, TIMBER, 6, MOCHA);
    g.push().at(cx + Math.cos(a) * 0.05, y + 0.17, cz + Math.sin(a) * 0.05).rotY(-a + Math.PI / 2).box(0, 0, 0, 0.11, 0.16, 0.014, TIMBER).pop();
  }
}

/** A park bench, green. Its seat is `SEAT_Y` above the ground. */
const SEAT_Y = 0.15;
function parkBench(g: Geo, x: number, y: number, z: number): void {
  for (const s of [-0.22, 0.22]) g.box(x + s, y, z, 0.03, SEAT_Y - 0.025, 0.2, SOOT);
  g.box(x, y + SEAT_Y - 0.025, z + 0.03, 0.54, 0.025, 0.17, LEAF_DARK).box(x, y + SEAT_Y + 0.02, z - 0.07, 0.54, 0.15, 0.025, LEAF_DARK);
}

/** A tram in local space along x: red below and cream above, a row of windows, a lamp at each end and a pole on the roof. */
function tramCar(g: Geo): void {
  g.box(0, 0.05, 0, 0.86, 0.17, 0.26, TRAM, true).box(0, 0.22, 0, 0.86, 0.15, 0.26, WHITE).box(0, 0.37, 0, 0.9, 0.035, 0.28, shiftHex(SOOT, 0.2));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(-0.32 + i * 0.16, 0.235, s * 0.131, 0.11, 0.1, 0.004, PANE);
  for (const s of [-1, 1]) g.box(s * 0.431, 0.23, 0, 0.004, 0.11, 0.18, PANE).sphere(s * 0.435, 0.12, 0, 0.022, shiftHex(KAISER, 0.15, 0.5), 5);
  for (const s of [-0.26, 0.26]) g.box(s, 0, 0, 0.14, 0.05, 0.2, SOOT);
  g.push().at(-0.05, 0.4, 0).rotZ(-0.5).box(0, 0, 0, 0.012, 0.26, 0.012, SOOT).pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** The stretch of the road that is the Ring proper, as tiles along it: from the opera's corner to the inner street's turn. */
const ROAD = MAP.groundRoutes[0]!.points;
const RING = { from: ROAD.findIndex((p) => p.x === 16 && p.z === 11), to: ROAD.findIndex((p) => p.x === 10 && p.z === 1) };

const scenery: WorldArt['scenery'] = {
  /**
   * What is laid on the ground: the dance floor (parquet on every road tile within the band's earshot, and a ring
   * of brass studs at its edge), the square before Her west door, and the lawn of the palace wing.
   */
  paving(g, _it, _y, pal) {
    const { x: px, z: pz } = WALTZ.pavilion;
    // The floor: four boards to the tile, laid herringbone, in two tones of wood.
    for (const t of MAP.tiles) {
      if (t.type !== 'PATH' || Math.hypot(t.x - px, t.z - pz) > WALTZ.earshot) continue;
      const y = t.y + 0.005,
        n = 4,
        s = 0.92 / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const x0 = t.x - 0.46 + i * s,
            z0 = t.z - 0.46 + j * s;
          laid(g, y, x0 + 0.006, z0 + 0.006, x0 + s - 0.006, z0 + s - 0.006, (i + j) % 2 ? PARQUET : PARQUET_DARK);
        }
    }
    // The edge of earshot: a brass stud every third of a tile, wherever the ground is the old town's.
    const floor = groundAt(px, pz),
      studs = 60;
    for (let i = 0; i < studs; i++) {
      const a = (i / studs) * Math.PI * 2,
        x = px + Math.cos(a) * (WALTZ.earshot + 0.42),
        z = pz + Math.sin(a) * (WALTZ.earshot + 0.42);
      const t = MAP.tile(Math.round(x), Math.round(z));
      if (!t || t.y !== floor || t.type === 'VOID' || t.type === 'WATER') continue;
      g.disc(x, t.y + 0.006, z, 0.045, GILT, 6);
    }
    // The cathedral's square: bands of darker setts fanning out from the west door.
    const her = MAP.monument;
    const band = mixHex(pal.ground, GRANITE, 0.5);
    for (const [x, z] of [[17, 8], [18, 8], [19, 8], [16, 8]] as const) {
      const t = MAP.tile(x, z);
      if (!t) continue;
      for (let i = 0; i < 3; i++) laid(g, t.y + 0.004, x - 0.46, z - 0.4 + i * 0.3, x + 0.46, z - 0.34 + i * 0.3, band);
    }
    g.disc(her.x - 0.06, her.y + 0.004, her.z, 0.44, band, 14, 0.36);
  },

  /**
   * The tram's rails: two dark lines down the middle of the Ring, wherever the road is the Ring and is level; and
   * the stretch of the Ring the road does not use, east of the old town, with the mouth of the cutting it comes
   * out of.
   */
  rails(g) {
    const road = MAP.groundRoutes[0]!.points;
    for (let i = RING.from; i < RING.to; i++) {
      const a = road[i]!,
        b = road[i + 1]!;
      if (a.y !== b.y) continue;
      const y = a.y + 0.007,
        ax = a.x !== b.x;
      for (const s of [-0.13, 0.13]) {
        if (ax) laid(g, y, Math.min(a.x, b.x) - 0.13, a.z + s - 0.014, Math.max(a.x, b.x) + 0.13, a.z + s + 0.014, shiftHex(SOOT, 0.16));
        else laid(g, y, a.x + s - 0.014, Math.min(a.z, b.z) - 0.13, a.x + s + 0.014, Math.max(a.z, b.z) + 0.13, shiftHex(SOOT, 0.16));
      }
    }
    // The tram's own stretch: asphalt, two rails, sleepers of setts, and the cutting's mouth in the old town's wall.
    const { z, from, to } = TRAM_LINE;
    const y = groundAt(from + 1, z) + 0.004,
      x0 = Math.floor(from) - 0.5 + 0.02,
      x1 = to + 0.3;
    laid(g, y, x0, z - 0.3, x1, z + 0.3, ASPHALT);
    for (const s of [-0.13, 0.13]) laid(g, y + 0.003, x0, z + s - 0.014, x1, z + s + 0.014, shiftHex(SOOT, 0.16));
    for (const s of [-0.3, 0.3]) laid(g, y + 0.002, x0, z + s - 0.012, x1, z + s + 0.012, WHITE);
    arched(g, true, x0 - 0.02, z, y, 0.5, 0.42, SOOT);
    pane(g, true, x0 - 0.02, z, y + 0.42 + 0.25, 0.62, 0.05, WHITE);
    // The buffer where the line ends, at the quay.
    g.box(x1 + 0.05, y, z, 0.05, 0.14, 0.4, SOOT).box(x1 + 0.05, y + 0.14, z, 0.07, 0.04, 0.44, TRAM);
  },

  /**
   * The walls of the canal and of the river: a pale kerb along the top, a dark line of weed at the water. Where
   * the bank is a meadow there is grass down to the water instead.
   */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        if (t.y - water < 0.3) {
          pane(g, px, at, u, water, 1, t.y - water, LEAF, 0.004);
          continue;
        }
        pane(g, px, at, u, t.y - 0.07, 1, 0.07, WHITE, 0.004);
        pane(g, px, at, u, water, 1, 0.05, shiftHex(def.palette.waterDeep, -0.08), 0.004);
        // An iron rail along the top, low, and a mooring ring.
        pane(g, px, at, u, t.y - 0.3, 0.07, 0.07, SOOT, 0.006);
      }
    }
  },

  tree(g, it, y) {
    chestnut(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z));
  },

  /** A clipped box hedge round a bed of something in flower. */
  hedge(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.74, 0.13, 0.74, LEAF_DARK, false, LEAF);
    g.box(x, y + 0.13, z, 0.5, 0.012, 0.5, mixHex(def.palette.ground, TIMBER, 0.4), false);
    for (let i = 0; i < 7; i++) g.sphere(x - 0.18 + rnd(i + x) * 0.36, y + 0.18, z - 0.18 + rnd(i * 3 + z) * 0.36, 0.045, i % 3 ? mixHex(TRAM, WHITE, 0.35) : KAISER, 5);
  },

  /** A round basin with a small jet in the middle of it. */
  fountain(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.34, 0.34, 0.1, WHITE, 12, def.palette.water);
    g.cyl(x, y + 0.1, z, 0.05, 0.04, 0.2, STONE_DARK, 7).cyl(x, y + 0.3, z, 0.13, 0.04, 0.035, WHITE, 8, def.palette.water);
    g.cone(x, y + 0.33, z, 0.03, 0.16, GLASS, 5);
  },

  bench(g, it, y) {
    parkBench(g, it.x, y, it.z);
    chestnut(g, it.x - 0.3, y, it.z - 0.3, 0.5, 1);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  /** An advertising column: a fat drum under a little copper cap, pasted with posters that say nothing. */
  column(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.15, 0.15, 0.05, STONE_DARK, 10).cyl(x, y + 0.05, z, 0.13, 0.13, 0.42, PLASTER, 10);
    g.cyl(x, y + 0.47, z, 0.16, 0.16, 0.03, COPPER_DARK, 10).cone(x, y + 0.5, z, 0.14, 0.1, COPPER, 10).sphere(x, y + 0.62, z, 0.022, GILT, 5);
    const poster = [TRAM, KAISER, COPPER, WHITE, MOCHA];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      g.push().at(x, y + 0.12 + (i % 2) * 0.06, z).rotY(a).box(0, 0, 0.131, 0.11, 0.2, 0.004, poster[i]!).pop();
    }
  },

  /** A tram stop: a glass shelter, a bench in it, and a post with a blank round sign. */
  stop(g, it, y) {
    const { x, z } = it;
    for (const s of [-0.3, 0.3]) g.box(x + s, y, z - 0.32, 0.025, 0.42, 0.025, SOOT);
    g.box(x, y + 0.08, z - 0.33, 0.6, 0.3, 0.01, GLASS).box(x, y + 0.42, z - 0.24, 0.7, 0.025, 0.26, ZINC);
    g.box(x, y + 0.12, z - 0.26, 0.4, 0.02, 0.09, TIMBER);
    g.box(x + 0.4, y, z - 0.38, 0.02, 0.56, 0.02, SOOT);
    g.push().at(x + 0.4, y + 0.56, z - 0.38).rotX(Math.PI / 2).cyl(0, -0.01, 0, 0.07, 0.07, 0.02, TRAM, 10, TRAM).cyl(0, -0.012, 0, 0.045, 0.045, 0.024, WHITE, 8, WHITE).pop();
  },

  /**
   * The houses along the Ring: five storeys of plaster with a stone ground floor, a heavy cornice, a zinc mansard
   * with dormers, and on some a copper dome at the corner. They are the back of the picture.
   */
  block(g, it, y) {
    const v = it.n ?? 0,
      { x, z } = it,
      wall = [WHITE, PLASTER, LIMESTONE, mixHex(COPPER, WHITE, 0.78), PLASTER, WHITE, mixHex(TRAM, WHITE, 0.8), LIMESTONE][v % 8]!,
      h = 1.06 + (v % 3) * 0.1,
      zc = z - 0.08,
      d = 0.8,
      fz = zc + d / 2;
    g.box(x, y, zc, 0.98, h, d, wall);
    g.box(x, y, zc, 0.99, 0.2, d + 0.012, shiftHex(wall, -0.08));
    g.box(x, y + h, zc, 1.02, 0.04, d + 0.05, WHITE);
    mansard(g, x, y + h + 0.04, zc, 0.96, d, 0.17, v % 2 ? ZINC_DARK : ZINC);
    for (let f = 0; f < 4; f++) for (const u of [-0.33, -0.11, 0.11, 0.33]) pane(g, false, fz, x + u, y + 0.25 + f * 0.2, 0.09, 0.12, PANE);
    for (const u of [-0.33, 0, 0.33]) arched(g, false, fz, x + u, y + 0.03, 0.12, 0.1, PANE);
    for (const u of [-0.22, 0.22]) g.box(x + u, y + h + 0.06, fz - 0.07, 0.1, 0.09, 0.08, WHITE);
    for (let f = 0; f < 4; f++) for (const u of [-0.2, 0.2]) pane(g, true, x + 0.49, zc + u, y + 0.25 + f * 0.2, 0.09, 0.12, PANE);
    if (v % 3 === 1) cupola(g, x + 0.3, y + h + 0.04, fz - 0.2, 0.15, 0.1);
    else g.box(x - 0.24, y + h + 0.2, zc - 0.14, 0.1, 0.14, 0.1, STONE_DARK);
  },

  /**
   * The town hall: a long front of pale stone in the pointed style with an arcade at its foot, a steep grey roof,
   * one tall tower in the middle of the front and two lesser ones either side of it. It faces the Ring.
   */
  townHall(g, it, y) {
    const { x, z } = it,
      w = 0.84,
      len = 1.9,
      h = 0.92,
      fx = x + w / 2;
    g.box(x, y, z, w, h, len, LIMESTONE);
    g.box(x, y, z, w + 0.015, 0.06, len + 0.015, STONE_DARK).box(x, y + h, z, w + 0.04, 0.035, len + 0.04, WHITE);
    g.push().at(x, y + h + 0.035, z).rotY(Math.PI / 2).roof(0, 0, 0, len, 0.42, w + 0.02, ZINC).pop();
    for (let i = 0; i < 9; i++) {
      const u = z - len / 2 + (i + 0.5) * (len / 9);
      arched(g, true, fx, u, y + 0.06, 0.11, 0.16, PANE, true);
      arched(g, true, fx, u, y + 0.46, 0.08, 0.2, PANE, true);
    }
    // The towers: the great one, and two a third its height again above the eaves.
    const tower = (u: number, s: number, top: number, sp: number): void => {
      g.box(fx - 0.02, y, u, s, top, s, LIMESTONE);
      g.box(fx - 0.02, y + top, u, s + 0.05, 0.04, s + 0.05, WHITE);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.pyramid(fx - 0.02 + (dx * s) / 2, y + top + 0.04, u + (dz * s) / 2, 0.06, 0.16, 0.06, STONE_DARK);
      g.pyramid(fx - 0.02, y + top + 0.04, u, s * 0.86, sp, s * 0.86, ZINC_DARK);
      g.sphere(fx - 0.02, y + top + sp + 0.05, u, 0.022, GILT, 5);
      arched(g, true, fx - 0.02 + s / 2, u, y + top - 0.3, s * 0.34, 0.16, PANE, true);
    };
    tower(z, 0.36, 1.7, 0.8);
    arched(g, true, fx + 0.16, z, y + 0.06, 0.16, 0.26, SOOT, true);
    g.push().at(fx + 0.165, y + 1.3, z).rotZ(Math.PI / 2).cyl(0, -0.006, 0, 0.09, 0.09, 0.012, WHITE, 10, WHITE).pop();
    for (const s of [-1, 1]) {
      tower(z + s * 0.5, 0.2, 1.3, 0.5);
      tower(z + s * 0.9, 0.17, 1.12, 0.4);
    }
  },

  /**
   * The parliament: white, in the Greek style. A long low body, a porch of eight columns under a pediment in the
   * middle of the front, a ramp up to it, and a pavilion at each end.
   */
  parliament(g, it, y) {
    const { x, z } = it,
      w = 0.8,
      len = 1.86,
      h = 0.56,
      fx = x + w / 2;
    g.box(x, y, z, w, 0.12, len, STONE_DARK).box(x, y + 0.12, z, w - 0.04, h - 0.12, len - 0.04, WHITE);
    g.box(x, y + h, z, w, 0.04, len, MARBLE);
    for (let i = 0; i < 10; i++) {
      const u = z - len / 2 + (i + 0.5) * (len / 10);
      if (Math.abs(u - z) > 0.3) pane(g, true, fx - 0.02, u, y + 0.2, 0.07, 0.24, PANE);
    }
    // The porch.
    g.box(fx + 0.1, y, z, 0.26, 0.14, 0.72, MARBLE);
    for (let i = 0; i < 6; i++) g.cyl(fx + 0.18, y + 0.14, z - 0.3 + i * 0.12, 0.025, 0.022, 0.42, MARBLE, 6);
    g.box(fx + 0.1, y + 0.56, z, 0.28, 0.045, 0.74, MARBLE);
    g.push().at(fx + 0.1, y + 0.605, z).rotY(Math.PI / 2).roof(0, 0, 0, 0.74, 0.16, 0.28, MARBLE).pop();
    pane(g, true, fx - 0.02, z, y + 0.14, 0.14, 0.3, SOOT);
    // The ramp, either side of the porch, and the end pavilions.
    for (const s of [-1, 1]) {
      g.push().at(fx + 0.14, y, z + s * 0.56).rotY(s > 0 ? Math.PI / 2 : -Math.PI / 2).stairs(-0.2, 0, 0, 0.4, 0.14, 0.2, 3, STONE_DARK).pop();
      g.box(x + 0.06, y + 0.12, z + s * 0.78, w - 0.02, h + 0.06, 0.28, WHITE).box(x + 0.06, y + h + 0.18, z + s * 0.78, w + 0.02, 0.04, 0.32, MARBLE);
      g.push().at(x + 0.06, y + h + 0.22, z + s * 0.78).rotY(Math.PI / 2).roof(0, 0, 0, 0.32, 0.1, w, MARBLE).pop();
      for (const u of [-0.07, 0.07]) pane(g, true, fx + 0.05, z + s * 0.78 + u, y + 0.22, 0.05, 0.3, PANE);
    }
  },

  /**
   * The museum: a long front of warm stone, two floors of round-headed windows, and the great octagonal dome in
   * the middle with four little ones at its corners.
   */
  museum(g, it, y) {
    const { x, z } = it,
      w = 0.86,
      len = 1.8,
      h = 0.72,
      fx = x + w / 2,
      stone = mixHex(LIMESTONE, KAISER, 0.14);
    g.box(x, y, z, w, h, len, stone);
    g.box(x, y, z, w + 0.015, 0.2, len + 0.015, shiftHex(stone, -0.08)).box(x, y + h, z, w + 0.04, 0.04, len + 0.04, WHITE);
    g.box(x, y + h + 0.04, z, w - 0.1, 0.06, len - 0.1, ZINC);
    for (let i = 0; i < 9; i++) {
      const u = z - len / 2 + (i + 0.5) * (len / 9);
      arched(g, true, fx, u, y + 0.26, 0.09, 0.2, PANE);
      pane(g, true, fx, u, y + 0.05, 0.09, 0.1, PANE);
    }
    g.box(fx - 0.02, y, z, 0.16, h + 0.1, 0.5, stone).box(fx - 0.02, y + h + 0.1, z, 0.2, 0.04, 0.54, WHITE);
    arched(g, true, fx + 0.06, z, y, 0.14, 0.24, SOOT);
    g.cyl(x, y + h + 0.1, z, 0.3, 0.3, 0.26, stone, 8, WHITE);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.push().at(x, y + h + 0.14, z).rotY(a).box(0, 0, 0.28, 0.08, 0.16, 0.012, PANE).pop();
    }
    g.dome(x, y + h + 0.36, z, 0.31, COPPER, 8, 4, 1.15).cyl(x, y + h + 0.7, z, 0.06, 0.06, 0.1, COPPER_PALE, 6).cone(x, y + h + 0.8, z, 0.07, 0.1, COPPER, 6).sphere(x, y + h + 0.93, z, 0.025, GILT, 5);
    for (const [dx, dz] of [[-0.24, -0.6], [0.24, -0.6], [-0.24, 0.6], [0.24, 0.6]] as const) cupola(g, x + dx, y + h + 0.1, z + dz, 0.09, 0.06);
  },

  /**
   * The pavilion where the band plays: eight slim white posts on a round stone floor, a low rail, and a bell of
   * green copper for a roof. Music stands inside it, and nobody at them.
   */
  pavilion(g, it, y) {
    const { x, z } = it,
      r = 0.36;
    g.cyl(x, y, z, r + 0.07, r + 0.09, 0.07, STONE_DARK, 8, WHITE);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8,
        px = x + Math.cos(a) * r,
        pz = z + Math.sin(a) * r;
      g.cyl(px, y + 0.07, pz, 0.018, 0.016, 0.5, WHITE, 5);
      const b = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      if (i !== 1) g.push().at((px + x + Math.cos(b) * r) / 2, y + 0.16, (pz + z + Math.sin(b) * r) / 2).rotY(-(a + b) / 2 + Math.PI / 2).box(0, 0, 0, 0.27, 0.014, 0.014, WHITE).pop();
    }
    g.cyl(x, y + 0.57, z, r + 0.06, r + 0.06, 0.03, WHITE, 8);
    g.cone(x, y + 0.6, z, r + 0.04, 0.26, COPPER, 8).cone(x, y + 0.78, z, 0.12, 0.16, COPPER_DARK, 8).sphere(x, y + 0.96, z, 0.03, GILT, 6);
    for (const [dx, dz] of [[-0.12, 0.05], [0.1, 0.1], [0, -0.12]] as const) g.box(x + dx, y + 0.07, z + dz, 0.012, 0.22, 0.012, SOOT).box(x + dx, y + 0.29, z + dz, 0.08, 0.06, 0.012, WHITE);
  },

  /**
   * The palace's wing on its lawn: a concave front of pale stone, columns between tall windows, a balustrade, and
   * over the gate in the middle a great dome of green copper. Low at the ends, so the street behind is seen.
   */
  wing(g, it, y) {
    const { x, z } = it;
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.3,
        sx = x + Math.sin(a) * 1.55,
        sz = z - 0.2 + (1 - Math.cos(a)) * 1.55,
        h = i === 0 ? 0.74 : 0.58;
      g.push().at(sx, y, sz).rotY(-a);
      g.box(0, 0, 0, 0.5, h, 0.36, LIMESTONE).box(0, 0, 0, 0.51, 0.16, 0.37, STONE_DARK).box(0, h, 0, 0.54, 0.035, 0.4, WHITE);
      for (const u of [-0.15, 0.15]) {
        sash(g, false, 0.18, u, 0.22, 0.08, h - 0.34);
        g.box(u * 1.55, 0.16, 0.19, 0.03, h - 0.16, 0.03, WHITE);
      }
      if (i === 0) arched(g, false, 0.18, 0, 0, 0.14, 0.26, SOOT);
      else for (let k = 0; k < 4; k++) g.box(-0.2 + k * 0.133, h + 0.035, 0.16, 0.02, 0.05, 0.02, WHITE);
      g.pop();
    }
    cupola(g, x, y + 0.775, z - 0.2, 0.25, 0.12);
    for (const s of [-1, 1]) cupola(g, x + s * 0.86, y + 0.615, z - 0.02, 0.1, 0.05);
  },

  /**
   * The coffee house on the corner: cream plaster, tall round-headed windows with the lamps lit behind them, a
   * striped awning along the front and a zinc mansard. The tables are the next item's.
   */
  coffeeHouse(g, it, y) {
    const { x, z } = it,
      w = 1.8,
      d = 0.7,
      h = 0.74,
      zc = z - 0.08,
      fz = zc + d / 2,
      glow = shiftHex(KAISER, 0.12, 0.7);
    g.box(x, y, zc, w, h, d, PLASTER);
    g.box(x, y, zc, w + 0.012, 0.07, d + 0.012, MOCHA).box(x, y + h, zc, w + 0.04, 0.035, d + 0.04, WHITE);
    mansard(g, x, y + h + 0.035, zc, w, d, 0.18);
    for (let i = 0; i < 6; i++) {
      const u = x - w / 2 + (i + 0.5) * (w / 6);
      arched(g, false, fz, u, y + 0.09, 0.16, 0.22, i === 2 ? MOCHA : glow);
      pane(g, false, fz, u, y + 0.5, 0.1, 0.13, PANE);
      if (i % 2 === 0) g.box(u, y + h + 0.06, fz - 0.07, 0.1, 0.09, 0.08, WHITE);
    }
    for (const u of [-0.17, 0.17]) {
      arched(g, true, x + w / 2, zc + u, y + 0.09, 0.16, 0.22, glow);
      pane(g, true, x + w / 2, zc + u, y + 0.5, 0.1, 0.13, PANE);
    }
    // The awning: stripes, sloping out over the pavement.
    for (let i = 0; i < 12; i++) {
      const u = x - w / 2 + (i + 0.5) * (w / 12);
      g.quad([u - w / 24, y + 0.36, fz + 0.2], [u + w / 24, y + 0.36, fz + 0.2], [u + w / 24, y + 0.44, fz], [u - w / 24, y + 0.44, fz], i % 2 ? WHITE : TRAM);
    }
    // The sign: a gilt coffee pot's worth of nothing, hung on a bracket at the corner.
    g.box(x + w / 2 + 0.08, y + 0.6, fz - 0.04, 0.16, 0.014, 0.014, SOOT);
    g.push().at(x + w / 2 + 0.14, y + 0.52, fz - 0.04).rotX(Math.PI / 2).cyl(0, -0.008, 0, 0.06, 0.06, 0.016, GILT, 8, GILT).pop();
  },

  /** Marble tables set out of doors, with their chairs. What is on one of them is the curiosity. */
  tables(g, it, y) {
    const { x, z } = it;
    coffeeTable(g, x + 0.18, y, z + 0.2, 0.4);
    coffeeTable(g, x - 0.22, y, z - 0.02, 2.1);
    coffeeTable(g, x + 0.2, y, z - 0.26, 3.6);
  },

  fiaker(g, it, y) {
    fiaker(g, it.x, y, it.z);
  },

  /**
   * The opera: a block of warm stone with a loggia of five arches over an arcade on its front, two lower wings,
   * and the long curved roof of green copper over the house.
   */
  opera(g, it, y) {
    const { x, z } = it,
      stone = mixHex(LIMESTONE, KAISER, 0.2),
      w = 1.5,
      d = 1.3,
      h = 0.66;
    g.box(x, y, z - 0.08, w, h, d, stone);
    g.box(x, y, z - 0.08, w + 0.015, 0.06, d + 0.015, STONE_DARK).box(x, y + h, z - 0.08, w + 0.05, 0.04, d + 0.05, WHITE);
    // The house's roof: a vault, drawn as three slabs.
    g.box(x, y + h + 0.04, z - 0.14, w - 0.3, 0.14, d - 0.3, COPPER_DARK).box(x, y + h + 0.18, z - 0.14, w - 0.5, 0.1, d - 0.36, COPPER).box(x, y + h + 0.28, z - 0.14, w - 0.78, 0.06, d - 0.42, COPPER_PALE);
    // The front: a porch a little forward of the block, an arcade below and the loggia above it.
    const fz = z - 0.08 + d / 2 + 0.1;
    g.box(x, y, fz - 0.06, 1.0, h - 0.06, 0.2, stone).box(x, y + h - 0.06, fz - 0.06, 1.04, 0.035, 0.24, WHITE);
    for (let i = 0; i < 5; i++) {
      const u = x - 0.38 + i * 0.19;
      arched(g, false, fz + 0.04, u, y + 0.03, 0.11, 0.14, SOOT);
      arched(g, false, fz + 0.04, u, y + 0.33, 0.11, 0.13, shiftHex(KAISER, 0.12, 0.7));
    }
    for (const s of [-1, 1]) g.sphere(x + s * 0.46, y + h + 0.03, fz - 0.06, 0.04, COPPER, 6);
    // The side the camera also sees.
    for (let i = 0; i < 6; i++) {
      const u = z - 0.08 - d / 2 + (i + 0.5) * (d / 6);
      arched(g, true, x + w / 2, u, y + 0.08, 0.1, 0.14, PANE);
      arched(g, true, x + w / 2, u, y + 0.36, 0.1, 0.13, PANE);
    }
  },

  /**
   * The colonnade on the hill above the palace garden: a glazed middle of three tall arches under an attic, and an
   * open arcade of four arches either side of it, with a balustrade along the top. It looks down the garden.
   */
  colonnade(g, it, y) {
    const { x, z } = it,
      zc = z - 0.12,
      stone = mixHex(WHITE, KAISER, 0.16);
    g.box(x, y, zc, 2.86, 0.05, 0.5, STONE_DARK);
    // The middle.
    g.box(x, y + 0.05, zc, 0.84, 0.6, 0.34, stone).box(x, y + 0.65, zc, 0.9, 0.04, 0.4, WHITE).box(x, y + 0.69, zc, 0.6, 0.16, 0.3, stone).box(x, y + 0.85, zc, 0.66, 0.03, 0.34, WHITE);
    for (const u of [-0.26, 0, 0.26]) arched(g, false, zc + 0.17, x + u, y + 0.07, 0.15, 0.36, GLASS);
    g.cyl(x, y + 0.88, zc, 0.07, 0.05, 0.08, WHITE, 6).sphere(x, y + 1.0, zc, 0.05, GILT, 6);
    // The wings: piers and arches, open, so that the sky is seen through them.
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 4; i++) g.box(x + s * (0.46 + i * 0.235), y + 0.05, zc, 0.06, 0.44, 0.2, stone);
      g.box(x + s * 0.93, y + 0.49, zc, 0.98, 0.1, 0.22, stone).box(x + s * 0.93, y + 0.59, zc, 1.02, 0.03, 0.26, WHITE);
      for (let i = 0; i < 9; i++) g.box(x + s * (0.5 + i * 0.108), y + 0.62, zc + 0.1, 0.02, 0.05, 0.02, WHITE);
      g.box(x + s * 0.93, y + 0.67, zc + 0.1, 0.96, 0.015, 0.03, WHITE);
      g.cyl(x + s * 1.4, y + 0.62, zc, 0.04, 0.03, 0.1, WHITE, 6);
    }
    // Steps down the hill's face, and the green of it.
    const foot = groundAt(x, z + 1);
    for (let i = 0; i < 4; i++) pane(g, false, z + 0.5, x, foot + 0.1 + i * ((y - foot - 0.1) / 4), 0.5 - i * 0.06, (y - foot - 0.1) / 4 - 0.03, mixHex(LAWN, WHITE, 0.3), 0.006);
  },

  /**
   * The palace garden, four tiles by two: gravel walks, eight beds of clipped scrollwork in red and yellow, cones
   * of yew at the corners, and at the foot of the hill the great basin.
   */
  parterre(g, it, y) {
    const cx = it.x,
      cz = it.z,
      gravel = mixHex(def.palette.ground, KAISER, 0.18);
    laid(g, y + 0.004, cx - 1.96, cz - 0.96, cx + 1.96, cz + 0.96, gravel);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        if (j === 0 && (i === 1 || i === 2)) continue;
        const bx = cx - 1.47 + i * 0.98,
          bz = cz - 0.47 + j * 0.94;
        g.box(bx, y, bz, 0.78, 0.035, 0.74, LEAF_DARK, false, LAWN);
        // The scrollwork: a lozenge of one colour in a border of the other.
        const a = (i + j) % 2 ? TRAM : KAISER,
          b = (i + j) % 2 ? KAISER : TRAM;
        g.push().at(bx, y + 0.04, bz).rotY(Math.PI / 4).box(0, 0, 0, 0.36, 0.012, 0.36, mixHex(a, WHITE, 0.2), false).box(0, 0.012, 0, 0.18, 0.012, 0.18, mixHex(b, WHITE, 0.15), false).pop();
        for (const [dx, dz] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]] as const) g.sphere(bx + dx, y + 0.06, bz + dz, 0.04, mixHex(b, WHITE, 0.2), 5);
      }
    for (const [dx, dz] of [[-1.9, -0.9], [1.9, -0.9], [-1.9, 0.9], [1.9, 0.9], [-0.5, 0.9], [0.5, 0.9]] as const) g.cone(cx + dx, y, cz + dz, 0.07, 0.3, LEAF_DARK, 6);
    // The basin at the hill's foot, with rockwork behind it and a jet.
    g.box(cx, y, cz - 0.52, 1.5, 0.09, 0.56, WHITE, false, def.palette.water);
    for (let i = 0; i < 5; i++) g.box(cx - 0.4 + i * 0.2, y, cz - 0.82, 0.22, 0.14 + rnd(i) * 0.14, 0.14, i % 2 ? STONE_DARK : GRANITE);
    g.cone(cx, y + 0.09, cz - 0.5, 0.04, 0.24, GLASS, 5);
  },

  /**
   * The yellow palace: a very long front, three floors of windows in white frames, a taller block in the middle
   * with a double stair up to its door, pavilions at the ends, and a balustrade along a flat roof.
   */
  palace(g, it, y) {
    const { x, z } = it,
      w = 3.7,
      d = 0.56,
      h = 0.62,
      zc = z - 0.1,
      fz = zc + d / 2;
    g.box(x, y, zc, w, h, d, PALACE);
    g.box(x, y, zc, w + 0.015, 0.14, d + 0.015, shiftHex(PALACE, -0.07)).box(x, y + h, zc, w + 0.04, 0.035, d + 0.04, WHITE);
    g.box(x, y + h + 0.035, zc, w - 0.12, 0.05, d - 0.12, mixHex(ZINC, MOCHA, 0.3));
    const bays = 22;
    for (let i = 0; i < bays; i++) {
      const u = x - w / 2 + (i + 0.5) * (w / bays);
      if (Math.abs(u - x) < 0.42) continue;
      sash(g, false, fz, u, y + 0.18, 0.08, 0.2);
      sash(g, false, fz, u, y + 0.43, 0.08, 0.1);
      pane(g, false, fz, u, y + 0.04, 0.08, 0.07, PANE);
    }
    for (let i = 0; i < 19; i++) g.box(x - w / 2 + 0.1 + i * ((w - 0.2) / 18), y + h + 0.035, fz - 0.02, 0.02, 0.05, 0.02, WHITE);
    // The middle: a storey taller, a step forward, with its stair.
    g.box(x, y, fz + 0.03, 0.8, h + 0.2, 0.18, PALACE).box(x, y + h + 0.2, fz + 0.03, 0.86, 0.035, 0.22, WHITE);
    for (const u of [-0.28, -0.14, 0, 0.14, 0.28]) {
      arched(g, false, fz + 0.12, x + u, y + 0.3, 0.075, 0.2, PANE);
      pane(g, false, fz + 0.12, x + u, y + 0.62, 0.075, 0.1, PANE);
      g.box(x + u + 0.07, y + 0.22, fz + 0.125, 0.02, h - 0.02, 0.014, WHITE);
    }
    g.box(x, y, fz + 0.2, 0.5, 0.2, 0.16, WHITE);
    for (const s of [-1, 1]) g.push().at(x + s * 0.25, y, fz + 0.2).rotY(s > 0 ? 0 : Math.PI).stairs(0, 0, 0, 0.3, 0.2, 0.14, 3, STONE_DARK).pop();
    pane(g, false, fz + 0.28, x, y + 0.03, 0.12, 0.14, SOOT);
    for (const s of [-1, 1]) {
      g.box(x + s * (w / 2 - 0.2), y, fz + 0.02, 0.44, h + 0.06, 0.12, PALACE).box(x + s * (w / 2 - 0.2), y + h + 0.06, fz + 0.02, 0.48, 0.03, 0.16, WHITE);
      for (const u of [-0.11, 0.11]) sash(g, false, fz + 0.08, x + s * (w / 2 - 0.2) + u, y + 0.18, 0.08, 0.2);
    }
    // The end the camera sees.
    for (const u of [-0.14, 0.14]) sash(g, true, x + w / 2, zc + u, y + 0.18, 0.08, 0.2);
  },

  /** An obelisk at the palace gate: a stone needle on a plinth with a gilt point. */
  obelisk(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.2, 0.14, 0.2, WHITE).box(x, y + 0.14, z, 0.14, 0.04, 0.14, STONE_DARK);
    g.cyl(x, y + 0.18, z, 0.055, 0.03, 0.44, LIMESTONE, 4).pyramid(x, y + 0.62, z, 0.06, 0.07, 0.06, GILT);
  },

  /** Two market stalls: trestles of fruit and greens under striped awnings, and crates beside them. */
  stalls(g, it, y) {
    const { x, z } = it;
    for (const [k, dx] of [[0, -0.48], [1, 0.48]] as const) {
      const sx = x + dx;
      g.box(sx, y, z, 0.66, 0.16, 0.34, TIMBER);
      const goods = k ? [TRAM, KAISER, LEAF] : [LEAF, mixHex(TRAM, KAISER, 0.5), COPPER_PALE];
      for (let i = 0; i < 3; i++) g.box(sx - 0.2 + i * 0.2, y + 0.16, z + 0.02, 0.17, 0.05, 0.26, goods[i]!);
      for (const [px, pz] of [[-0.31, -0.15], [0.31, -0.15], [-0.31, 0.15], [0.31, 0.15]] as const) g.box(sx + px, y + 0.16, z + pz, 0.02, 0.26, 0.02, TIMBER);
      for (let i = 0; i < 6; i++) g.box(sx - 0.3 + i * 0.12, y + 0.42, z, 0.12, 0.02, 0.44, i % 2 ? WHITE : k ? COPPER : TRAM);
    }
    g.box(x, y, z + 0.3, 0.18, 0.1, 0.16, MOCHA);
  },

  /**
   * The giant wheel's standing parts: two A-frames of dark iron on stone feet with the axle between them, and the
   * little hall at its foot. The wheel itself turns, so it is the animator's.
   */
  wheel(g, it, y) {
    const { x, z } = it;
    g.push().at(x, y, z).rotY(WHEEL.turn);
    for (const s of [-1, 1]) {
      for (const leg of [-1, 1]) {
        g.box(leg * 0.62, 0, s * 0.2, 0.2, 0.09, 0.16, STONE_DARK);
        g.push().at(leg * 0.62, 0.09, s * 0.2).rotZ(leg * Math.atan2(0.62, WHEEL.axle - 0.09)).box(0, 0, 0, 0.055, Math.hypot(0.62, WHEEL.axle - 0.09), 0.055, SOOT).pop();
      }
      g.box(0, WHEEL.axle * 0.52, s * 0.2, 0.64, 0.035, 0.035, SOOT);
    }
    g.push().at(0, WHEEL.axle, 0).rotX(Math.PI / 2).cyl(0, -0.24, 0, 0.07, 0.07, 0.48, SOOT, 8, SOOT).pop();
    // The hall at its foot: a low shed with a red roof.
    g.box(0, 0, 0.34, 0.7, 0.2, 0.2, PLASTER).roof(0, 0.2, 0.34, 0.76, 0.1, 0.26, TRAM);
    g.pop();
  },

  /** A roundabout: wooden horses under a striped tent. It does not turn; its horses have gone to pull cabs. */
  roundabout(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.42, 0.44, 0.06, TIMBER, 12, PARQUET).cyl(x, y + 0.06, z, 0.03, 0.03, 0.5, GILT, 6);
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2,
        a1 = ((i + 1) / 12) * Math.PI * 2;
      g.tri(x + Math.cos(a0) * 0.46, y + 0.5, z - Math.sin(a0) * 0.46, x + Math.cos(a1) * 0.46, y + 0.5, z - Math.sin(a1) * 0.46, x, y + 0.74, z, i % 2 ? WHITE : TRAM);
    }
    g.cyl(x, y + 0.46, z, 0.46, 0.46, 0.04, WHITE, 12).sphere(x, y + 0.76, z, 0.03, GILT, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      g.box(x + Math.cos(a) * 0.3, y + 0.06, z + Math.sin(a) * 0.3, 0.012, 0.4, 0.012, GILT);
      g.push().at(x + Math.cos(a) * 0.3, y + 0.14, z + Math.sin(a) * 0.3).rotY(-a + Math.PI / 2);
      horse(g, i % 2 ? WHITE : MOCHA, 0.5);
      g.pop();
    }
  },

  /** An excursion boat at its landing on the canal: long, white, flat-roofed, with a red line along her side. */
  boat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(Math.PI / 2);
    g.box(0, -0.05, 0, 0.74, 0.16, 0.3, WHITE, true).box(0, 0.03, 0, 0.75, 0.03, 0.31, TRAM);
    for (const s of [-1, 1]) g.box(s * 0.42, -0.05, 0, 0.12, 0.14, 0.2, WHITE, true);
    g.box(-0.04, 0.11, 0, 0.5, 0.11, 0.24, GLASS).box(-0.04, 0.22, 0, 0.56, 0.02, 0.28, WHITE);
    g.box(0.16, 0.24, 0, 0.05, 0.1, 0.05, TRAM);
    g.pop();
    // The landing: a pontoon against the quay.
    g.box(it.x - 0.36, WATER_Y, it.z, 0.14, 0.06, 0.6, TIMBER);
  },
};

// ───────────────────────────── the bridges ─────────────────────────────

/**
 * Both bridges are thin decks, bare and a full tile wide like the road, with nothing between deck and ground but
 * a flat arch of iron under each edge. The canal bridge is stone-coloured with green ribs; the footbridge has
 * dark ones and a slim pier on the one tile under it that is not road.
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
    canal = span.style === 'canal',
    rib = canal ? COPPER : SOOT,
    drop = canal ? 0.2 : 0.34;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.09, 0, 1, 0.09, 1, shiftHex(GRANITE, 0.06), pal.path);
  const under = first.y - 0.09,
    start = u0 - dir * 0.5,
    segs = 8 * n;
  for (const sd of [-0.45, 0.45])
    for (let k = 0; k < segs; k++) {
      const v = (k + 0.5) / segs,
        sag = drop * (1 - (2 * v - 1) ** 2);
      put(start + dir * v * n, under - 0.06 - (drop - sag), sd, n / segs + 0.01, 0.06, 0.06, rib);
      if (k % 4 === 2 && drop - sag > 0.03) put(start + dir * v * n, under - (drop - sag), sd, 0.03, drop - sag, 0.04, shiftHex(rib, -0.06));
    }
  // A low kerb along each edge, and a lamp at each end of the canal bridge.
  for (const sd of [-0.48, 0.48]) for (const t of span.tiles) put(ax ? t.x : t.z, t.y, sd, 1, 0.05, 0.04, canal ? WHITE : SOOT);
  for (const t of span.tiles) {
    if (t.under === 'PATH' || t.under === 'ENTRANCE' || t.under === 'WATER' || t.under === 'VOID') continue;
    const u = ax ? t.x : t.z;
    for (const sd of [-0.42, 0.42]) put(u + dir * 0.36, t.ground, sd, 0.12, under - t.ground - 0.05, 0.12, GRANITE);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** The four glazes of the roof, in the order the zigzags are laid: yellow, green, white and black. */
const GLAZE = [KAISER, shiftHex(COPPER, -0.12, 1.2), WHITE, SOOT];

/**
 * One slope of the roof, tiled in chevrons. The slope runs along x from `x0` to `x1` and climbs from the eaves
 * (`y0`, `ze`) to the ridge (`y1`, `zr`). It is cut into `cols` by `rows` cells and each cell along its diagonal,
 * the diagonals leaning one way for `half` columns and the other way for the next `half`, so that the bands of
 * glaze run in zigzags up the roof: every band is one colour, and each is a tile deep.
 */
function chevrons(g: Geo, x0: number, x1: number, y0: number, y1: number, ze: number, zr: number, cols: number, rows: number, half: number): void {
  const south = ze > zr;
  const p = (u: number, v: number): [number, number, number] => [x0 + ((x1 - x0) * u) / cols, y0 + ((y1 - y0) * v) / rows, ze + ((zr - ze) * v) / rows];
  const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], band: number): void => {
    const hex = GLAZE[((band % GLAZE.length) + GLAZE.length) % GLAZE.length]!;
    if (south) g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex);
    else g.tri(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], hex);
  };
  for (let i = 0; i < cols; i++) {
    const k = i % half,
      up = Math.floor(i / half) % 2 === 0;
    for (let r = 0; r < rows; r++) {
      if (up) {
        tri(p(i, r), p(i + 1, r), p(i + 1, r + 1), r - k - 1);
        tri(p(i, r), p(i + 1, r + 1), p(i, r + 1), r - k);
      } else {
        tri(p(i, r), p(i + 1, r), p(i, r + 1), r + k - half);
        tri(p(i + 1, r), p(i + 1, r + 1), p(i, r + 1), r + k - half + 1);
      }
    }
  }
}

/** A pinnacle: a slim square shaft with a pointed cap. */
function pinnacle(g: Geo, x: number, y: number, z: number, w: number, h: number, hex = GOTHIC): void {
  g.box(x, y, z, w, h * 0.5, w, hex).pyramid(x, y + h * 0.5, z, w * 1.3, h * 0.5, w * 1.3, GOTHIC_DARK);
}

/**
 * Her: the cathedral. The west door is at the road's end and the nave runs east from it, so the south side, the
 * one that is known, is the one the camera sees: the steep roof tiled in zigzags of yellow, green, white and
 * black, the two short towers of the west front, and half-way down the south wall the one great spire. Drawn as a
 * building: stone, glass and tile, and no sign on it anywhere.
 */
function monument(g: Geo): void {
  // The nave: x from the west front to the choir, z either side of the road's line.
  g.push().scale(HER);
  const X0 = 0.3,
    X1 = 1.9,
    HW = 0.46,
    WALL = 0.96,
    RIDGE = 2.3;
  g.box((X0 + X1) / 2 + 0.06, 0, 0.02, X1 - X0 + 0.5, 0.05, 1.5, STONE_DARK);
  g.box((X0 + X1) / 2, 0.05, 0, X1 - X0, WALL, HW * 2, GOTHIC);
  g.box((X0 + X1) / 2, 0.05, 0, X1 - X0 + 0.02, 0.12, HW * 2 + 0.02, GOTHIC_DARK);
  g.box((X0 + X1) / 2, WALL + 0.02, 0, X1 - X0 + 0.04, 0.05, HW * 2 + 0.06, WHITE);
  // Buttresses with pinnacles, and a tall pointed window in every bay between them.
  const bays = 6;
  for (let i = 0; i <= bays; i++) {
    const u = X0 + 0.04 + (i * (X1 - X0 - 0.08)) / bays;
    for (const s of [-1, 1]) {
      g.box(u, 0.05, s * (HW + 0.05), 0.07, WALL - 0.12, 0.12, GOTHIC);
      pinnacle(g, u, WALL - 0.07, s * (HW + 0.07), 0.05, 0.3);
    }
    if (i < bays) {
      const mid = u + (X1 - X0 - 0.08) / bays / 2;
      arched(g, false, HW, mid, 0.26, 0.11, 0.48, PANE, true);
      pane(g, false, HW, mid, 0.26, 0.012, 0.5, GOTHIC, 0.009);
    }
  }
  // The roof: the chevrons on both slopes, a stone gable at the west end and a hip of tile over the choir.
  const EAVE = WALL + 0.07;
  chevrons(g, X0, X1, EAVE, RIDGE, HW + 0.03, 0, 10, 6, 2);
  chevrons(g, X0, X1, EAVE, RIDGE, -HW - 0.03, 0, 10, 6, 2);
  g.box((X0 + X1) / 2, RIDGE - 0.02, 0, X1 - X0, 0.035, 0.03, SOOT);
  g.tri(X0, EAVE, -HW - 0.03, X0, EAVE, HW + 0.03, X0, RIDGE, 0, GOTHIC);
  // The choir: lower, three-sided, with its own roof of the same tile, laid plain.
  g.box(X1 + 0.14, 0.05, 0, 0.3, WALL + 0.02, HW * 2, GOTHIC);
  g.box(X1 + 0.15, WALL + 0.02, 0, 0.32, 0.05, HW * 2 + 0.06, WHITE);
  for (const u of [-0.22, 0, 0.22]) arched(g, true, X1 + 0.29, u, 0.26, 0.1, 0.4, PANE, true);
  // The east end of the roof is hipped, and its tiles are laid in plain bands of the same four glazes.
  const HIP = 0.3,
    bands = 6;
  for (let r = 0; r < bands; r++) {
    const f0 = r / bands,
      f1 = (r + 1) / bands,
      lo: [number, number, number] = [X1 + HIP * (1 - f0), EAVE + (RIDGE - EAVE) * f0, (HW + 0.03) * (1 - f0)],
      hi: [number, number, number] = [X1 + HIP * (1 - f1), EAVE + (RIDGE - EAVE) * f1, (HW + 0.03) * (1 - f1)];
    g.quad([lo[0], lo[1], lo[2]], [lo[0], lo[1], -lo[2]], [hi[0], hi[1], -hi[2]], [hi[0], hi[1], hi[2]], GLAZE[(r + 1) % GLAZE.length]!);
    // The two slivers of the long slopes that run out over the hip.
    g.quad([X1, lo[1], lo[2]], [lo[0], lo[1], lo[2]], [hi[0], hi[1], hi[2]], [X1, hi[1], hi[2]], GLAZE[r % GLAZE.length]!);
    g.quad([lo[0], lo[1], -lo[2]], [X1, lo[1], -lo[2]], [X1, hi[1], -hi[2]], [hi[0], hi[1], -hi[2]], GLAZE[r % GLAZE.length]!);
  }

  // The west front: a tall wall with the great door and the window over it, between the two old towers.
  g.box(X0 - 0.06, 0.05, 0, 0.2, 1.34, HW * 2 + 0.16, GOTHIC);
  g.box(X0 - 0.06, 1.39, 0, 0.22, 0.04, HW * 2 + 0.2, WHITE);
  g.push().at(X0 - 0.06, 1.43, 0).rotY(Math.PI / 2).roof(0, 0, 0, HW * 1.1, 0.34, 0.2, GOTHIC).pop();
  for (const s of [-1, 1]) {
    const tz = s * (HW - 0.02);
    g.cyl(X0 - 0.06, 0.05, tz, 0.15, 0.14, 1.7, GOTHIC, 8, WHITE);
    for (const by of [0.7, 1.2]) g.cyl(X0 - 0.06, by, tz, 0.16, 0.16, 0.035, WHITE, 8);
    for (let i = 0; i < 4; i++) g.push().at(X0 - 0.06, 1.34, tz).rotY((i / 4) * Math.PI * 2 + Math.PI / 4).box(0, 0, 0.142, 0.05, 0.22, 0.01, PANE).pop();
    g.cone(X0 - 0.06, 1.75, tz, 0.16, 0.62, GOTHIC_DARK, 8).sphere(X0 - 0.06, 2.39, tz, 0.022, GILT, 5);
  }

  // The north tower, which was never finished: a square stump under a small copper cap. It shows over the ridge.
  g.box(1.2, 0.05, -HW - 0.26, 0.46, 1.72, 0.46, GOTHIC);
  g.box(1.2, 1.77, -HW - 0.26, 0.5, 0.04, 0.5, WHITE);
  g.cyl(1.2, 1.81, -HW - 0.26, 0.17, 0.17, 0.2, GOTHIC, 8).dome(1.2, 2.01, -HW - 0.26, 0.19, COPPER, 8, 3, 1.1).sphere(1.2, 2.26, -HW - 0.26, 0.025, GILT, 5);

  // The south tower: square, in three stages that draw in, then an octagon, then the spire.
  const TX = 0.66,
    TZ = HW + 0.25;
  const stage = (y: number, w: number, h: number): void => {
    g.box(TX, y, TZ, w, h, w, GOTHIC);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      g.box(TX + (dx * w) / 2, y, TZ + (dz * w) / 2, 0.07, h, 0.07, GOTHIC_DARK);
      pinnacle(g, TX + (dx * w) / 2, y + h, TZ + (dz * w) / 2, 0.055, 0.26);
    }
    g.box(TX, y + h, TZ, w + 0.05, 0.035, w + 0.05, WHITE);
  };
  stage(0.05, 0.52, 1.1);
  stage(1.185, 0.44, 0.7);
  stage(1.92, 0.36, 0.5);
  arched(g, false, TZ + 0.26, TX, 0.05, 0.16, 0.34, SOOT, true);
  for (const [y, w, h] of [[0.62, 0.52, 0.3], [1.36, 0.44, 0.34], [2.02, 0.36, 0.26]] as const) {
    arched(g, false, TZ + w / 2, TX, y, w * 0.3, h, PANE, true);
    arched(g, true, TX + w / 2, TZ, y, w * 0.3, h, PANE, true);
    // A gablet over each opening.
    g.tri(TX - w * 0.24, y + h + 0.12, TZ + w / 2 + 0.008, TX + w * 0.24, y + h + 0.12, TZ + w / 2 + 0.008, TX, y + h + 0.3, TZ + w / 2 + 0.008, GOTHIC_DARK, true);
    g.tri(TX + w / 2 + 0.008, y + h + 0.12, TZ + w * 0.24, TX + w / 2 + 0.008, y + h + 0.12, TZ - w * 0.24, TX + w / 2 + 0.008, y + h + 0.3, TZ, GOTHIC_DARK, true);
  }
  g.cyl(TX, 2.455, TZ, 0.17, 0.15, 0.36, GOTHIC, 8, WHITE);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.push().at(TX, 2.5, TZ).rotY(a).box(0, 0, 0.156, 0.045, 0.24, 0.01, PANE).pop();
    pinnacle(g, TX + Math.cos(a) * 0.19, 2.72, TZ + Math.sin(a) * 0.19, 0.035, 0.24);
  }
  g.cyl(TX, 2.815, TZ, 0.19, 0.19, 0.03, WHITE, 8);
  // The spire: eight sides, crockets up every edge, and a finial of two knobs and a point.
  const base = 2.845,
    tall = SPIRE_TOP - 0.2 - base;
  g.cone(TX, base, TZ, 0.165, tall, GOTHIC, 8);
  for (let k = 1; k < 7; k++) {
    const u = k / 7.4,
      r = 0.165 * (1 - u) + 0.004;
    for (let i = 0; i < 8; i += 2) {
      const a = ((i + (k % 2)) / 8) * Math.PI * 2;
      g.box(TX + Math.cos(a) * r, base + u * tall, TZ + Math.sin(a) * r, 0.028, 0.035, 0.028, GOTHIC_DARK);
    }
  }
  g.sphere(TX, SPIRE_TOP - 0.2, TZ, 0.035, GOTHIC_DARK, 6).cyl(TX, SPIRE_TOP - 0.18, TZ, 0.012, 0.008, 0.1, GILT, 5).sphere(TX, SPIRE_TOP - 0.06, TZ, 0.03, GILT, 6).cone(TX, SPIRE_TOP - 0.04, TZ, 0.014, 0.08, GILT, 5);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 10vmin)`;
const SKY = def.palette.sky[1]!;
const FAR = mixHex(SKY, LEAF_DARK, 0.3);
const FARTHER = mixHex(SKY, def.palette.water, 0.22);
/** The wooded hills west of the city, with vineyards in rows on their near slopes and one mast on the highest. */
const HILLS = svgUrl(
  `<path d='M0,60 V40 C30,22 52,30 78,24 C104,14 122,8 150,16 C176,24 196,10 226,18 C262,30 300,22 330,34 C346,38 354,40 360,42 V60 Z' fill='${FARTHER}'/>` +
    `<path d='M150,16 V2 M147,7 H153' stroke='${FARTHER}' stroke-width='1.2' fill='none'/>` +
    `<g stroke='${mixHex(FARTHER, WHITE, 0.3)}' stroke-width='.6' fill='none'>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d='M${40 + i * 9},${44 - i * 0.6} L${58 + i * 9},${34 - i * 0.8}'/>`).join('')}${[0, 1, 2, 3, 4, 5].map((i) => `<path d='M${236 + i * 9},${42 - i * 0.4} L${252 + i * 9},${33 - i * 0.2}'/>`).join('')}</g>`,
  360,
  60,
);
/** The city beyond the board: roofs, domes, a pair of spires, a gasholder and a tall slim tower with a pod on it. */
const SKYLINE = svgUrl(
  `<g fill='${FAR}'><path d='M0,60 V46 H16 V41 H30 V46 H42 V60 Z'/>` +
    `<path d='M42,60 V42 H50 V32 C50,22 70,22 70,32 V42 H78 V60 Z M58,24 H62 V17 H58 Z'/>` +
    `<path d='M78,60 V45 H92 V40 H104 V46 H116 V60 Z'/>` +
    // a pair of plain pointed spires
    `<path d='M116,60 V40 H121 L125,10 L129,40 H135 L139,10 L143,40 H148 V60 Z'/>` +
    `<path d='M148,60 V46 H164 V42 H178 V47 H190 V60 Z'/>` +
    // the gasholder: a brick drum under a low dome
    `<path d='M190,60 V30 C190,24 222,24 222,30 V60 Z'/>` +
    `<path d='M222,60 V45 H236 V40 H250 V46 H262 V60 Z'/>` +
    // the slim tower with a pod
    `<path d='M262,60 V44 H270 L272,22 H269 V17 H272 L273,2 L274,17 H277 V22 H274 L276,44 H284 V60 Z'/>` +
    `<path d='M284,60 V46 H300 V41 H316 V47 H332 V43 H346 V60 Z'/><path d='M346,60 V47 H360 V60 Z'/></g>`,
  360,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(245,240,226,0))`;
/** A crow: two shallow dark strokes. */
const CROW = svgUrl(`<path d='M2,10 C8,3 14,4 18,9 C22,4 28,3 34,10' fill='none' stroke='${mixHex(SOOT, def.palette.sky[0]!, 0.35)}' stroke-width='2.2' stroke-linecap='round'/>`, 36, 14);
/** A drift of chestnut leaves: a few small lozenges, tiling. */
const LEAVES = svgUrl(
  [[8, 6, 20], [34, 22, -30], [58, 10, 50], [80, 30, 10], [22, 36, 70], [66, 40, -50]]
    .map(([x, y, a], i) => `<path d='M0,-1 L.7,0 L0,1 L-.7,0 Z' transform='translate(${x},${y}) rotate(${a})' fill='${i % 2 ? mixHex(KAISER, MOCHA, 0.3) : mixHex(KAISER, TRAM, 0.35)}'/>`)
    .join(''),
  96,
  48,
);

// ───────────────────────────── live decoration ─────────────────────────────

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const mat = flatMaterial();

  // ── the giant wheel ──
  // The rim, the spokes and the hub are one mesh that turns about the axle; the cabins are drawn twelve times and
  // set upright every frame, as cabins hung from a wheel are.
  const w = def.map.scenery.find((s) => s.type === 'wheel')!;
  const wy = ctx.groundY(Math.round(w.x), Math.round(w.z));
  const wheel = new THREE.Group();
  wheel.position.set(w.x, wy + WHEEL.axle, w.z);
  wheel.rotation.y = WHEEL.turn;
  wheel.name = 'giantWheel';
  group.add(wheel);
  const rg = new Geo();
  const seg = 24;
  for (const s of [-0.12, 0.12])
    for (let i = 0; i < seg; i++) {
      const a = ((i + 0.5) / seg) * Math.PI * 2;
      rg.push().at(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, s).rotZ(a + Math.PI / 2).box(0, -0.02, 0, (Math.PI * 2 * WHEEL.r) / seg + 0.02, 0.04, 0.035, SOOT, true).pop();
      if (i % 2 === 0) rg.push().at(0, 0, s).rotZ(a - Math.PI / 2).box(0, 0, 0, 0.014, WHEEL.r, 0.014, shiftHex(SOOT, 0.14), true).pop();
    }
  for (let i = 0; i < WHEEL.cabins; i++) {
    const a = (i / WHEEL.cabins) * Math.PI * 2;
    rg.push().at(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0).box(0, -0.015, 0, 0.03, 0.03, 0.28, SOOT, true).pop();
  }
  rg.push().rotX(Math.PI / 2).cyl(0, -0.15, 0, 0.12, 0.12, 0.3, SOOT, 8, shiftHex(SOOT, 0.12)).pop();
  const rim = new THREE.Mesh(rg.build(), mat);
  wheel.add(rim);
  const cg = new Geo();
  cg.box(0, -0.25, 0, 0.26, 0.17, 0.2, TRAM, true).box(0, -0.08, 0, 0.3, 0.03, 0.24, WHITE).box(0, -0.19, 0.101, 0.2, 0.07, 0.004, PANE).box(0.131, -0.19, 0, 0.004, 0.07, 0.14, PANE);
  for (const s of [-0.1, 0.1]) cg.box(s, -0.05, 0, 0.012, 0.05, 0.012, SOOT);
  const cabins = new THREE.InstancedMesh(cg.build(), mat, WHEEL.cabins);
  cabins.frustumCulled = false;
  cabins.name = 'cabins';
  wheel.add(cabins);
  const hang = (turn: number): void => {
    rim.rotation.z = turn;
    for (let i = 0; i < WHEEL.cabins; i++) {
      const a = turn + (i / WHEEL.cabins) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cabins.setMatrixAt(i, dummy.matrix);
    }
    cabins.instanceMatrix.needsUpdate = true;
  };
  hang(0.13);

  // ── the tram ──
  const tg = new Geo();
  tramCar(tg);
  const tram = new THREE.Mesh(tg.build(), mat);
  tram.name = 'tram';
  const tramY = ctx.groundY(Math.round(TRAM_LINE.from + 1), TRAM_LINE.z) + 0.01;
  tram.position.set((TRAM_LINE.from + TRAM_LINE.to) / 2, tramY, TRAM_LINE.z);
  group.add(tram);

  // ── the dance floor ──
  // While the band tunes and plays, a ring of light lies at the edge of earshot and three smaller ones go round it
  // in time: a shape on the ground, so the floor is never told by colour alone. A second set follows a Dancing
  // Master who has called a waltz of his own.
  const floorY = ctx.groundY(WALTZ.pavilion.x, WALTZ.pavilion.z) + 0.02;
  const ringGeo = (r: number): THREE.BufferGeometry => {
    const g = new Geo();
    g.disc(0, 0, 0, r, WHITE, 48, r - 0.07);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.push().at(Math.cos(a) * (r - 0.2), 0.002, Math.sin(a) * (r - 0.2)).rotY(-a).box(0, 0, 0, 0.16, 0.004, 0.05, GILT, false, GILT).pop();
    }
    return g.build();
  };
  const ringMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo(WALTZ.earshot + 0.42), ringMat);
  ring.position.set(WALTZ.pavilion.x, floorY, WALTZ.pavilion.z);
  ring.visible = false;
  ring.name = 'danceFloor';
  group.add(ring);
  const masterMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const master = new THREE.Mesh(ringGeo(1), masterMat);
  master.visible = false;
  master.name = 'mastersFloor';
  group.add(master);
  // The notes: eight of them, rising from the pavilion one after another while the band plays.
  const ng = new Geo();
  ng.sphere(0, 0, 0, 0.055, SOOT, 6).box(0.045, 0, 0, 0.014, 0.2, 0.014, SOOT).box(0.085, 0.16, 0, 0.08, 0.04, 0.014, SOOT);
  const NOTES = 8;
  const notes = new THREE.InstancedMesh(ng.build(), mat, NOTES);
  notes.frustumCulled = false;
  notes.name = 'notes';
  group.add(notes);

  let level = 0,
    turn = 0.13,
    run = 0,
    mLevel = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the wheel ── one turn in four minutes.
    if (!calm) {
      turn += dt * ((Math.PI * 2) / 240);
      hang(turn);
    }

    // ── the tram ── to the quay and back, easing at each end, with a wait at the stop.
    if (!calm) run += dt / 46;
    const u = (run % 1) * 2,
      there = u <= 1,
      k = ease(Math.min(1, Math.max(0, ((there ? u : 2 - u) - 0.08) / 0.84)));
    tram.position.x = TRAM_LINE.from + 0.5 + k * (TRAM_LINE.to - TRAM_LINE.from - 1);

    // ── the band ──
    const state = waltzState(sim);
    level += (state.level - level) * (calm ? 1 : Math.min(1, dt * 4));
    if (Math.abs(state.level - level) < 0.004) level = state.level;
    ring.visible = level > 0.01;
    // The ring swells a little on the first beat of every bar.
    const down = state.beat >= 0 && state.beat < 1 ? 1 - state.beat : 0;
    ringMat.opacity = level * (0.5 + 0.3 * (calm ? 0 : down));
    if (!calm && state.beat >= 0) ring.rotation.y = -Math.floor(state.beat) * (Math.PI / 12) - time * 0.05;
    const dancers = state.beat >= 0 ? sim.enemies.some((e) => !e.dead && onTheFloor(e)) : false;
    for (let i = 0; i < NOTES; i++) {
      const p = calm ? (i + 0.5) / NOTES : (((time * 0.22 + i / NOTES) % 1) + 1) % 1,
        a = i * 2.4 + (calm ? 0 : time * 0.3);
      dummy.position.set(WALTZ.pavilion.x + Math.cos(a) * (0.25 + p * 0.7), floorY + 0.9 + p * 1.5, WALTZ.pavilion.z + Math.sin(a) * (0.25 + p * 0.7));
      dummy.rotation.set(0, -ctx.view().yaw, calm ? 0 : Math.sin(time * 2 + i) * 0.25);
      dummy.scale.setScalar(state.beat >= 0 ? level * Math.sin(p * Math.PI) * (dancers ? 1.25 : 0.9) : 0);
      dummy.updateMatrix();
      notes.setMatrixAt(i, dummy.matrix);
    }
    notes.instanceMatrix.needsUpdate = true;

    // ── the Dancing Master's own floor ──
    const m = mastersWaltz(sim);
    const want = m.beat >= 0 ? 1 : 0;
    mLevel += (want - mLevel) * (calm ? 1 : Math.min(1, dt * 5));
    if (Math.abs(want - mLevel) < 0.004) mLevel = want;
    master.visible = mLevel > 0.01;
    if (m.beat >= 0) {
      master.position.set(m.x, ctx.groundY(Math.round(m.x), Math.round(m.z)) + 0.03, m.z);
      master.scale.set(m.earshot, 1, m.earshot);
      if (!calm) master.rotation.y = -Math.floor(m.beat) * (Math.PI / 12);
    }
    masterMat.opacity = mLevel * (0.55 + (calm || m.beat < 0 || m.beat >= 1 ? 0 : 0.3 * (1 - m.beat)));
    void map;
  };
}

// The band tunes up: rings go out from the pavilion to the edge of earshot.
registerFx('stageEventWarn:theWaltz', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.05, e.z, 0.4, e.x2 || WALTZ.earshot, 1.3, i % 2 ? WHITE : GILT, 0.55, i * 0.9);
  fx.rise(e.x, y + 0.7, e.z, 8, SOOT, 0.4, 1.4, 1.6);
});
registerFx('stageEvent:theWaltz', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.05, e.z, (e.x2 || WALTZ.earshot) * 0.6, e.x2 || WALTZ.earshot, 0.9, GILT, 0.7);
  fx.burst(e.x, y + 0.9, e.z, 14, KAISER, 1.6, 0.9, 0.8, K.petal, 0.5);
});
// The downbeat: one ring from the pavilion, every bar.
registerFx('waltzBar', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.05, e.z, 0.5, 1.6, 0.7, WHITE, 0.4);
});
// A dancer mends: a mote or two of gold at its feet.
registerFx('waltzMend', (fx, _ctx, e, y) => {
  fx.rise(e.x, y + 0.15, e.z, 2, GILT, 0.18, 0.6, 0.7);
});
// "Alles Walzer!": his stick comes down and the floor is his.
registerFx('allesWalzer', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, e.x2 || 3.5, 0.8, GILT, 0.7);
  fx.ring(e.x, y, e.z, 0.3, (e.x2 || 3.5) * 0.6, 1.0, WHITE, 0.5, 0.2);
  fx.rise(e.x, y + 1.2, e.z, 10, SOOT, 0.5, 1.2, 1.4);
  ctx.kick(0.02);
});
// Change partners: a ring where he was, a ring where he is, and a line of motes between.
registerFx('changePartners', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.7, 0.2, 0.6, WHITE, 0.6);
  const y2 = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x2, y2, e.z2, 0.2, 0.9, 0.7, GILT, 0.7);
  for (let i = 1; i < 6; i++) fx.rise(e.x + ((e.x2 - e.x) * i) / 6, y + 0.3 + ((y2 - y) * i) / 6, e.z + ((e.z2 - e.z) * i) / 6, 2, GILT, 0.12, 0.5, 0.6);
});
registerFx('noPartner', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.6, 0.3, 0.6, WHITE, 0.4);
});
// The gaze: a pale ring from his eyes, and stone dust on whatever looked.
registerFx('gaze', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.9, e.z, 0.3, 4.5, 0.9, shiftHex(KAISER, 0.15, 0.6), 0.6);
  fx.ring(e.x, y, e.z, 0.5, 3, 1.1, STONE_GREY, 0.45, 0.15);
  ctx.kick(0.03);
});
registerFx('gazeStone', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.2, 0.5, 0.8, STONE_GREY, 0.7);
  fx.burst(e.x, y + 0.5, e.z, 10, STONE_GREY, 1.4, 0.7, 0.8, K.chunk, 1.4);
  // The stone lets go again as the time runs out.
  fx.ring(e.x, y, e.z, 0.4, 0.9, 0.8, WHITE, 0.5, Math.max(0, e.v - 0.8));
});
// The mirror: a flash at the prism, and a bolt of his own gaze going back to him.
registerFx('gazeBack', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.8, e.z, 0.2, 1.1, 0.6, WHITE, 0.9);
  fx.bolt(e.x, y + 0.9, e.z, e.x2, ctx.groundY(e.x2, e.z2) + 0.9, e.z2, 0.09, 0.5, shiftHex(KAISER, 0.15, 0.6));
  fx.ring(e.x2, ctx.groundY(e.x2, e.z2), e.z2, 1.4, 0.5, e.v, STONE_GREY, 0.6);
});

export const vienna: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Piccolo: the youngest waiter in the house, black with a long white apron and a napkin over the arm.
    runner: { body: '#34363D', trim: WHITE, prop: '#D3D7DA', head: -1, features: ['eyes', 'scarf'], pale: WHITE },
    // Chimney Sweep: black from hat to boot, a flat-topped hat and a ladder.
    soldier: { body: '#26282D', trim: '#3C3F47', prop: MOCHA, head: 2, features: ['eyes'], pale: WHITE },
    // Head Waiter: tails, a white front, and a silver tray held before him.
    shieldbearer: { body: '#2C2E36', trim: WHITE, prop: '#D5D9DC', head: -1, features: ['eyes'], pale: WHITE },
    // Winter Crow: black with a grey nape, a pale bill.
    flyer: { body: '#2B2D36', trim: '#6A7180', prop: '#1F2026', head: 0, features: ['beak', 'tail'], pale: KAISER },
    // Doorway Atlas: grey stone, a bowed head, a lintel's worth of shoulders.
    brute: { body: '#A9A294', trim: STONE_DARK, prop: LIMESTONE, head: -1, features: ['eyes', 'bands'], pale: SOOT },
  },
  eggs: {
    // A slice of chocolate cake on a small white plate, with a fork.
    'vienna.torte': (g) => {
      g.cyl(0, 0, 0, 0.1, 0.1, 0.012, WHITE, 10, WHITE);
      g.push().at(0, 0.012, 0).rotY(0.5);
      g.box(0, 0, 0, 0.13, 0.07, 0.08, '#4A2F27', false, '#33211C').box(0, 0.03, 0, 0.132, 0.01, 0.082, mixHex(TRAM, KAISER, 0.5));
      g.pop();
      g.box(0.06, 0.012, 0.06, 0.012, 0.006, 0.09, '#C9CED3');
      g.sphere(-0.05, 0.035, -0.04, 0.03, WHITE, 6);
    },
    // A glass of water on a small silver tray, with the spoon laid across the top.
    'vienna.water': (g) => {
      g.box(0, 0, 0, 0.2, 0.012, 0.14, '#C9CED3', false, '#DADFE2');
      g.cyl(0, 0.012, 0, 0.04, 0.045, 0.11, GLASS, 8, mixHex(def.palette.water, WHITE, 0.75));
      g.box(0, 0.124, 0, 0.13, 0.008, 0.018, '#C9CED3');
    },
    // A white horse, standing square, with a gilt bridle: the only one in the rank that is not pulling anything.
    'vienna.horse': (g) => {
      g.push().rotY(-0.5);
      horse(g, '#F4F1EA', 0.95, '#D8D3C8');
      g.box(0.21, 0.31, 0, 0.02, 0.07, 0.066, GILT);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a low pale sun, and the wooded hills west of the city.
    { depth: 0, name: 'sun', css: `left:20%;top:10%;width:20vmin;height:20vmin;border-radius:50%;background:radial-gradient(${WHITE} 28%,rgba(245,240,226,0) 70%);opacity:.75` },
    { depth: 0, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - 1vmin);width:116%;height:17vmin;background:${HILLS} 0 100%/100% 100% no-repeat;opacity:.5` },
    { depth: 0, name: 'haze', css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY, LEAF, 0.16)},${mixHex(SKY, LEAF, 0.3)});opacity:.6` },
    // Mid: the city beyond the board, and long flat clouds going over.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:11vmin;background:${SKYLINE} 0 100%/66vmin 11vmin repeat-x;opacity:.34` },
    { depth: 1, css: `left:52%;top:13%;width:50vmin;height:7vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 500 } },
    { depth: 1, css: `left:4%;top:28%;width:38vmin;height:6vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 620 } },
    { depth: 1, css: `left:76%;top:34%;width:44vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 720 } },
    // Near: the morning mist off the canal, and crows.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 4vmin);width:120%;height:10vmin;background:linear-gradient(rgba(244,230,204,0),rgba(244,230,204,.55),rgba(244,230,204,0))`,
      motion: { kind: 'breathe', period: 18, amount: 0.35 },
    },
    { depth: 2, css: `left:14%;top:22%;width:4.4vmin;height:1.7vmin;background:${CROW} 0 0/100% 100% no-repeat;opacity:.6`, motion: [{ kind: 'cross', period: 230 }, { kind: 'bob', period: 6, y: 1.1 }] },
    { depth: 2, css: `left:18%;top:25%;width:3.2vmin;height:1.3vmin;background:${CROW} 0 0/100% 100% no-repeat;opacity:.5`, motion: [{ kind: 'cross', period: 236 }, { kind: 'bob', period: 7, y: 0.9 }] },
    { depth: 2, css: `left:70%;top:30%;width:3.6vmin;height:1.4vmin;background:${CROW} 0 0/100% 100% no-repeat;opacity:.5`, motion: [{ kind: 'cross', period: 280, x: -1 }, { kind: 'bob', period: 7, y: 0.9 }] },
    // Front: chestnut leaves, a few, drifting down.
    {
      depth: 3,
      css: `left:0;top:-48vmin;width:100%;height:calc(100% + 48vmin);background:${LEAVES} 0 0/96vmin 48vmin repeat;opacity:.22`,
      motion: { kind: 'slide', period: 90, y: 48 },
    },
  ],
  /** The Champion as a cab driver: a long dark coat, checked trousers, a bowler hat and the whip. */
  champion(g) {
    g.box(-0.1, 0, 0, 0.13, 0.44, 0.15, MOCHA).box(0.1, 0, 0, 0.13, 0.44, 0.15, MOCHA);
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0.02, 0.14, 0.1, 0.2, SOOT);
    g.box(0, 0.36, 0, 0.48, 0.6, 0.3, SOOT);
    g.box(0, 0.6, 0.152, 0.1, 0.34, 0.01, WHITE).box(0, 0.86, 0.156, 0.12, 0.06, 0.012, TRAM);
    for (let i = 0; i < 3; i++) g.box(0.1, 0.5 + i * 0.13, 0.156, 0.035, 0.035, 0.012, GILT);
    g.box(-0.3, 0.5, 0, 0.12, 0.44, 0.14, SOOT).box(0.3, 0.5, 0, 0.12, 0.44, 0.14, SOOT);
    g.sphere(0, 1.08, 0, 0.15, WHITE, 6);
    g.cyl(0, 1.16, 0, 0.24, 0.24, 0.025, SOOT, 10).cyl(0, 1.18, 0, 0.15, 0.13, 0.16, SOOT, 10);
    g.cyl(0, 1.185, 0, 0.155, 0.155, 0.03, MOCHA, 10);
    g.box(0.36, 0.3, 0.1, 0.03, 1.2, 0.03, TIMBER);
    g.push().at(0.36, 1.5, 0.1).rotZ(-0.9).box(0, 0, 0, 0.014, 0.4, 0.014, TIMBER).pop();
  },
  animate,
};
