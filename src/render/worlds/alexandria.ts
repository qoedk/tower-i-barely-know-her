import * as THREE from 'three';
import '../bosses/aeolipile';
import { proteusShape } from '../bosses/proteus';
import { LAMP, alexandria as def } from '../../data/bonus/alexandria';
import type { Palette } from '../../data/types';
import { beamOn, lampBearing, lampLevel, lampLit } from '../../sim/events/alexandria';
import { GameMap, type Tile } from '../../sim/map';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { lin } from '../fx/pool';
import { SOFT } from '../fx/shapes';
import { svgUrl, swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * The Lighthouse of Alexandria (decision 56): the Pharos on its island at the end of a long afternoon, the harbour
 * between it and the city, and the lamp lit early. Everything is a tint of the world's six hues: pale limestone for
 * whatever is built, sea teal, terracotta for roofs and jars, bronze for whatever is cast, the gold of the lamp, and
 * the green of a date palm. Nothing is written anywhere: the marks on the gates and the paving are a disc, a ring
 * and a star.
 */
const C = def.palette.colors;
const LIME = C.limestone!, TEAL = C.teal!, TERRA = C.terracotta!, BRONZE = C.bronze!, GOLD = C.lampGold!, PALM = C.palm!;
/** Dressed stone, a tone under the paving, and the same in shade. */
const STONE = shiftHex(LIME, -0.05);
const STONE_D = shiftHex(LIME, -0.13);
/** Marble: columns, statue plinths and the houses' limewash. */
const WHITE = shiftHex(LIME, 0.07);
/** The needle's granite: limestone warmed towards the roofs. */
const ROSE = mixHex(LIME, TERRA, 0.34);
const ROOF = TERRA;
const ROOF_D = shiftHex(TERRA, -0.08);
const BRONZE_L = shiftHex(BRONZE, 0.1);
const WOOD = mixHex(BRONZE, '#3A2E26', 0.42);
const WOOD_L = mixHex(BRONZE, LIME, 0.3);
const HULL = mixHex(WOOD, TERRA, 0.2);
const SAIL = shiftHex(LIME, 0.05);
const REED = mixHex(PALM, LIME, 0.5);
const PALM_D = shiftHex(PALM, -0.09);
const TRUNK = mixHex(BRONZE, LIME, 0.2);
const WEED = mixHex(TEAL, '#2B3A3A', 0.5);
const FOAM = '#F4F6EF';
const DARK = '#33394A';
const GLOW = '#FFF1C2';

const MAP = new GameMap(def.map);
/** Where the stage draws the sea. */
const WATER_Y = -0.1;

/** Her proportions, shared with the lamp, the mirror and the beam in `animate`. */
const HER = { plinth: 0.16, t1: 1.62, t2: 0.92, t3: 0.42, lantern: 0.34 } as const;
/** She is drawn larger than life, and broader than she is tall by a little: the board is a wide one. */
const HER_W = 1.7, HER_H = 1.25;
/** She is built out over the bare rock behind her own tile, so that the road ends at her door (see `LAMP.at`). */
const HER_X = LAMP.at.x, HER_Z = LAMP.at.z;
const T1_TOP = HER.plinth + HER.t1 + 0.1;
const T2_TOP = T1_TOP + HER.t2 + 0.08;
const T3_TOP = T2_TOP + HER.t3 + 0.06;
/** The middle of the lamp chamber, above Her foot. */
const LAMP_Y = T3_TOP + HER.lantern * 0.5;

/** Repeatable scatter: the harbour must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const isWater = (t: Tile | undefined): boolean => !t || t.type === 'WATER' || t.type === 'VOID';
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
/** The top of whatever is at a tile as the stage draws it: a deck, the ground or the sea. */
function surfaceAt(x: number, z: number): number {
  const deck = MAP.deckY(x, z);
  if (!Number.isNaN(deck)) return deck;
  const t = MAP.tile(x, z);
  return !t || isWater(t) ? WATER_Y : t.y;
}

// ───────────────────────────── small things used more than once ─────────────────────────────

/** A plain column: a square base, a round shaft that narrows a little, a square cap. */
function column(g: Geo, x: number, y: number, z: number, h: number, r: number, hex = WHITE): void {
  g.box(x, y, z, r * 2.8, 0.05, r * 2.8, hex);
  g.cyl(x, y + 0.05, z, r, r * 0.86, h - 0.11, hex, 7);
  g.box(x, y + h - 0.06, z, r * 2.9, 0.06, r * 2.9, hex);
}

/** A date palm: a ringed trunk with a lean to it, seven fronds that rise and then hang, and the dates. */
function palm(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  const lean = ((n % 3) - 1) * 0.11;
  g.push().at(x, y, z).scale(k).rotY(n * 1.3 + 0.4);
  let px = 0, py = 0;
  for (let i = 0; i < 4; i++) {
    const a = lean * (i + 1);
    g.push().at(px, py, 0).rotZ(-a).cyl(0, 0, 0, 0.075 - i * 0.008, 0.066 - i * 0.008, 0.3, i % 2 ? TRUNK : shiftHex(TRUNK, -0.07), 6).pop();
    px += Math.sin(a) * 0.29;
    py += Math.cos(a) * 0.29;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.push().at(px, py, 0).rotY(a);
    g.push().rotZ(0.34).box(0.2, 0, 0, 0.42, 0.028, 0.13, i % 2 ? PALM : PALM_D).pop();
    g.push().at(0.38, 0.13, 0).rotZ(-0.62).box(0.15, 0, 0, 0.32, 0.024, 0.1, i % 2 ? PALM_D : PALM).pop();
    g.pop();
  }
  g.dome(px, py, 0, 0.09, PALM_D, 6, 2).sphere(px + 0.07, py - 0.07, 0.03, 0.055, TERRA, 5).sphere(px - 0.05, py - 0.08, -0.05, 0.045, GOLD, 5);
  g.pop();
}

/** An amphora standing in a stand of nothing: a pointed foot, a belly, a neck and two handles. */
function amphora(g: Geo, x: number, y: number, z: number, k: number, hex = TERRA): void {
  g.push().at(x, y, z).scale(k);
  g.push().at(0, 0.1, 0).rotX(Math.PI).cone(0, 0, 0, 0.075, 0.1, hex, 7).pop();
  g.cyl(0, 0.1, 0, 0.075, 0.09, 0.1, hex, 7).cyl(0, 0.2, 0, 0.09, 0.04, 0.07, hex, 7).cyl(0, 0.27, 0, 0.035, 0.045, 0.07, shiftHex(hex, -0.06), 6);
  for (const s of [-1, 1]) g.box(s * 0.07, 0.22, 0, 0.02, 0.1, 0.03, shiftHex(hex, -0.06));
  g.pop();
}

/** A heap of limestone boulders, sea-worn. */
function rocks(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  g.push().at(x, y, z).rotY(n * 1.1 + 0.3);
  g.cyl(0, 0, 0, 0.34 * k, 0.24 * k, 0.22 * k, STONE_D, 6, STONE);
  g.cyl(0.06 * k, 0.2 * k, -0.04 * k, 0.22 * k, 0.12 * k, 0.2 * k, STONE, 5, LIME);
  g.cyl(-0.3 * k, 0, 0.18 * k, 0.16 * k, 0.09 * k, 0.14 * k, STONE, 5, LIME);
  g.cyl(0.26 * k, 0, 0.22 * k, 0.11 * k, 0.07 * k, 0.09 * k, STONE_D, 5, STONE);
  g.pop();
}

/** Nets hung to dry between two posts, with their floats. */
function nets(g: Geo, x: number, y: number, z: number): void {
  g.box(x - 0.34, y, z, 0.035, 0.36, 0.035, WOOD).box(x + 0.3, y, z + 0.1, 0.035, 0.36, 0.035, WOOD);
  g.push().at(x - 0.02, y + 0.08, z + 0.05).rotY(-0.15);
  for (let i = 0; i < 5; i++) g.box(-0.26 + i * 0.13, 0, 0, 0.012, 0.26, 0.012, REED);
  for (let j = 0; j < 3; j++) g.box(0, 0.04 + j * 0.1, 0, 0.62, 0.012, 0.012, REED);
  for (let i = 0; i < 4; i++) g.box(-0.2 + i * 0.13, 0.26, 0, 0.045, 0.045, 0.045, i % 2 ? TERRA : GOLD);
  g.pop();
}

/** A round ship, bow along +x: a deep hull with a goose-necked sternpost, one mast, a square sail set or furled. */
function roundShip(g: Geo, n: number): void {
  g.box(0, -0.08, 0, 1.0, 0.24, 0.46, HULL, true);
  g.box(0.58, -0.04, 0, 0.24, 0.22, 0.36, HULL, true).box(0.76, 0.02, 0, 0.16, 0.22, 0.2, HULL, true);
  g.box(-0.6, -0.04, 0, 0.26, 0.26, 0.38, HULL, true).box(-0.78, 0.04, 0, 0.14, 0.32, 0.22, HULL, true);
  g.box(-0.84, 0.34, 0, 0.06, 0.28, 0.06, HULL).box(-0.77, 0.6, 0, 0.16, 0.06, 0.07, TERRA);
  g.box(0.84, 0.2, 0, 0.06, 0.2, 0.06, HULL);
  // The wale, the deck and what is stowed on it.
  g.box(0, 0.12, 0.235, 1.04, 0.035, 0.012, TERRA).box(0.5, 0.12, 0.236, 0.035, 0.012, 0.47, TERRA);
  g.box(0, 0.14, 0, 0.96, 0.02, 0.4, WOOD_L);
  amphora(g, -0.26, 0.16, 0.08, 0.7);
  amphora(g, -0.36, 0.16, -0.08, 0.7);
  g.box(0.36, 0.16, 0, 0.18, 0.1, 0.2, mixHex(LIME, BRONZE, 0.25));
  // An eye on the bow, so that she can see where she is going: a pale ring and a dark dot.
  g.box(0.62, 0.06, 0.186, 0.09, 0.07, 0.012, FOAM).box(0.63, 0.075, 0.192, 0.035, 0.035, 0.012, DARK);
  // Steering oars either side of the stern.
  for (const s of [-1, 1]) g.push().at(-0.66, 0.2, s * 0.22).rotZ(0.45).box(0, -0.34, 0, 0.03, 0.5, 0.07, WOOD).pop();
  g.box(0.06, 0.14, 0, 0.05, 1.02, 0.05, WOOD);
  g.box(0.06, 1.04, 0, 0.045, 0.04, 0.92, WOOD);
  if (n % 3 === 0) {
    // Set: a pale square with two terracotta bands.
    g.box(0.085, 0.44, 0, 0.02, 0.6, 0.84, SAIL);
    for (const yy of [0.56, 0.82]) g.box(0.092, yy, 0, 0.02, 0.07, 0.84, n % 2 ? TEAL : TERRA);
  } else g.box(0.06, 0.94, 0, 0.1, 0.09, 0.86, SAIL).box(0.06, 0.94, 0.3, 0.11, 0.1, 0.03, WOOD).box(0.06, 0.94, -0.3, 0.11, 0.1, 0.03, WOOD);
  g.box(0.06, 1.16, 0, 0.012, 0.012, 0.012, WOOD).box(0.15, 1.12, 0, 0.18, 0.06, 0.012, n % 2 ? TERRA : GOLD);
}

/** A war galley, bow along +x: long, low, a bronze ram, a bank of oars a side and shields along the rail. */
function galley(g: Geo, n: number): void {
  g.box(0, -0.06, 0, 1.5, 0.18, 0.34, HULL, true);
  g.box(0.86, -0.04, 0, 0.24, 0.16, 0.24, HULL, true).box(-0.86, -0.02, 0, 0.24, 0.22, 0.26, HULL, true);
  g.push().at(1.0, -0.02, 0).rotZ(-Math.PI / 2).cone(0, 0, 0, 0.07, 0.26, BRONZE_L, 4).pop();
  // The stern curls up and over; the bow carries a post and an eye.
  g.box(-1.0, 0.1, 0, 0.07, 0.4, 0.1, HULL).box(-0.93, 0.5, 0, 0.2, 0.06, 0.1, TERRA).box(-0.84, 0.44, 0, 0.06, 0.08, 0.08, TERRA);
  g.box(0.96, 0.1, 0, 0.06, 0.24, 0.07, HULL);
  g.box(0.84, 0.04, 0.126, 0.09, 0.07, 0.012, FOAM).box(0.85, 0.055, 0.132, 0.035, 0.035, 0.012, DARK);
  g.box(0, 0.12, 0, 1.46, 0.02, 0.3, WOOD_L);
  for (let i = 0; i < 9; i++) {
    const x = -0.62 + i * 0.155;
    for (const s of [-1, 1]) g.push().at(x, 0.08, s * 0.17).rotX(s * 0.95).box(0, -0.02, 0, 0.022, 0.022, 0.44, WOOD_L).pop();
    g.box(x, 0.12, 0.176, 0.1, 0.1, 0.014, i % 2 ? BRONZE_L : n % 2 ? TEAL : TERRA);
  }
  g.box(0.1, 0.14, 0, 0.04, 0.66, 0.04, WOOD).box(0.1, 0.72, 0, 0.08, 0.07, 0.6, SAIL);
  g.box(0.1, 0.82, 0, 0.012, 0.012, 0.012, WOOD).box(0.18, 0.8, 0, 0.16, 0.05, 0.012, GOLD);
}

/** A harbour skiff: two thwarts, a pair of shipped oars and a lantern on a pole in the stern. */
function skiff(g: Geo): void {
  g.box(0, -0.05, 0, 0.52, 0.14, 0.26, HULL, true).box(0.3, -0.03, 0, 0.14, 0.12, 0.18, HULL, true).box(-0.3, -0.03, 0, 0.12, 0.13, 0.2, HULL, true);
  g.box(0, 0.09, 0.135, 0.56, 0.025, 0.012, SAIL);
  g.box(0.06, 0.04, 0, 0.05, 0.03, 0.24, WOOD_L).box(-0.14, 0.04, 0, 0.05, 0.03, 0.24, WOOD_L);
  g.push().at(0, 0.1, 0.02).rotY(0.25).box(0, 0, 0, 0.5, 0.02, 0.03, WOOD_L).pop();
  g.box(-0.3, 0.08, 0, 0.022, 0.3, 0.022, WOOD).box(-0.3, 0.36, 0, 0.06, 0.07, 0.06, GOLD);
}

const scenery: WorldArt['scenery'] = {
  /**
   * Every wall the camera sees, dressed: a pale coping along the top, courses on the tall faces of the island's
   * rock, weed at the waterline, a mooring ring here and there on the quays, and three marble steps up to the
   * skyline behind the back street. Nothing is put on a face that the road climbs.
   */
  seawalls(g) {
    for (const t of MAP.tiles) {
      if (isWater(t)) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz), sea = isWater(nb), lo = sea ? WATER_Y : nb!.y, h = t.y - lo;
        if (h < 0.4 || (isPath(t) && isPath(nb))) continue;
        const side = dx === 1, fx = t.x + dx * 0.5, fz = t.z + dz * 0.5, seed = t.x * 13 + t.z * 29 + dx;
        const band = (y: number, hh: number, out: number, hex: string, len = 1, at = 0): void => {
          if (side) g.box(fx + out / 2, y, fz + at, out, hh, len, hex);
          else g.box(fx + at, y, fz + out / 2, len, hh, out, hex);
        };
        if (t.z === 0 && !side) {
          // The steps of the long colonnade: they keep to the back edge of the street.
          band(lo, 0.34, 0.06, WHITE);
          band(lo, 0.17, 0.12, STONE);
          continue;
        }
        band(t.y - 0.07, 0.07, 0.03, shiftHex(LIME, 0.04));
        if (sea) band(lo, 0.16, 0.014, WEED);
        for (let yy = lo + (sea ? 0.5 : 0.42); yy < t.y - 0.2; yy += 0.42) band(yy, 0.028, 0.012, STONE_D);
        // A bronze ring to tie up to, on the low quays only.
        if (sea && t.y < 0.6 && rnd(seed) > 0.55) band(lo + 0.3, 0.1, 0.03, BRONZE, 0.1, (rnd(seed + 1) - 0.5) * 0.5);
        // Blocks let into the tall faces, so the rock reads as built on.
        if (h >= 0.9 && rnd(seed + 2) > 0.4) band(lo + 0.5 + rnd(seed + 3) * (h - 0.8), 0.16, 0.02, STONE, 0.3, (rnd(seed + 4) - 0.5) * 0.5);
      }
    }
  },

  /**
   * The road's own stone: a kerb along every open edge, a joint or two across each slab, a bronze star let into the
   * crossroads where the road meets itself, and a gold sun at the gate it comes in by. All of it lies flat.
   */
  paving(g, _it, _y, pal) {
    const kerb = shiftHex(pal.path, 0.07), joint = shiftHex(pal.path, -0.06);
    for (const t of MAP.tiles) {
      if (!isPath(t) || t.type === 'MONUMENT') continue;
      const y = t.y + 0.004, seed = t.x * 31 + t.z * 17;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (isPath(MAP.tile(t.x + dx, t.z + dz)) || MAP.bridgeOver(t.x + dx, t.z + dz)) continue;
        g.box(t.x + dx * 0.455, y - 0.004, t.z + dz * 0.455, dx ? 0.07 : 1, 0.012, dz ? 0.07 : 1, kerb);
      }
      const along = isPath(MAP.tile(t.x + 1, t.z)) || isPath(MAP.tile(t.x - 1, t.z));
      const off = (rnd(seed) - 0.5) * 0.4;
      if (along) g.box(t.x + off, y - 0.004, t.z, 0.022, 0.009, 0.78, joint);
      else g.box(t.x, y - 0.004, t.z + off, 0.78, 0.009, 0.022, joint);
    }
    // The crossroads: a ring and a four-pointed star.
    const cy = groundAt(20, 3) + 0.012;
    g.disc(20, cy, 3, 0.36, BRONZE_L, 16, 0.29);
    for (let i = 0; i < 4; i++) g.push().at(20, cy, 3).rotY((i * Math.PI) / 2).tri(0, 0.002, 0.08, 0.27, 0.002, 0, 0, 0.002, -0.08, i % 2 ? BRONZE : BRONZE_L, true).pop();
    // The Gate of the Sun: a gold disc with eight short rays, set in the road just inside it.
    const sy = groundAt(22, 3) + 0.012;
    g.disc(22, sy, 3, 0.15, GOLD, 12);
    for (let i = 0; i < 8; i++) g.push().at(22, sy, 3).rotY((i * Math.PI) / 4).box(0.25, 0, 0, 0.1, 0.003, 0.04, GOLD).pop();
  },

  /** A limestone skerry on every reef tile, green where the sea leaves it, in a ring of foam. */
  skerries(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      const seed = x * 7 + z * 11;
      g.push().at(x, WATER_Y, z).rotY(rnd(seed) * 3);
      g.disc(0, 0.012, 0, 0.5, FOAM, 12, 0.41);
      g.cyl(-0.06, -0.05, 0, 0.3, 0.16, 0.3 + rnd(seed + 1) * 0.14, STONE_D, 6, STONE);
      g.cyl(0.2, -0.05, 0.12, 0.18, 0.09, 0.2, STONE, 5, LIME);
      g.box(-0.16, -0.05, 0.18, 0.26, 0.11, 0.2, STONE_D, false, WEED);
      g.pop();
    }
  },

  // The long colonnade behind the back street: a stoa, open to the street, under one tiled roof.
  colonnade(g, it, y) {
    const n = it.n ?? 6, x0 = it.x - n / 2 + 0.08, x1 = it.x + n / 2 - 0.08, w = x1 - x0;
    g.box(it.x, y, it.z + 0.02, w, 0.06, 0.86, WHITE);
    g.box(it.x, y + 0.06, it.z - 0.3, w, 1.08, 0.18, STONE);
    const cols = n * 2;
    for (let i = 0; i < cols; i++) column(g, x0 + 0.14 + (i * (w - 0.28)) / (cols - 1), y + 0.06, it.z + 0.34, 0.86, 0.055);
    g.box(it.x, y + 0.92, it.z + 0.34, w, 0.11, 0.17, WHITE);
    g.box(it.x, y + 0.955, it.z + 0.43, w, 0.03, 0.012, BRONZE_L);
    // The roof leans from the back wall down to the columns; a darker tile course every half tile.
    g.quad([x0 - 0.03, y + 1.03, it.z + 0.47], [x1 + 0.03, y + 1.03, it.z + 0.47], [x1 + 0.03, y + 1.26, it.z - 0.42], [x0 - 0.03, y + 1.26, it.z - 0.42], ROOF);
    g.tri(x1 + 0.03, y + 1.03, it.z + 0.47, x1 + 0.03, y + 1.03, it.z - 0.42, x1 + 0.03, y + 1.26, it.z - 0.42, ROOF_D);
    for (let i = 1; i < n * 2; i++) {
      const x = x0 + (i * w) / (n * 2);
      g.quad([x - 0.02, y + 1.034, it.z + 0.47], [x + 0.02, y + 1.034, it.z + 0.47], [x + 0.02, y + 1.264, it.z - 0.42], [x - 0.02, y + 1.264, it.z - 0.42], ROOF_D);
    }
    // Doors in the back wall, seen between the columns.
    for (let i = 0; i < n; i++) g.box(x0 + (i + 0.5) * (w / n), y + 0.06, it.z - 0.205, 0.2, 0.46, 0.012, i % 2 ? DARK : BRONZE);
  },

  // The Library: a hall on a podium with six columns across the front and a pediment, and rows of niches for the
  // scrolls down the side that the camera sees.
  library(g, it, y) {
    const w = 1.74, d = 0.78, x = it.x, z = it.z;
    g.box(x, y, z, w + 0.12, 0.1, d + 0.16, STONE_D).box(x, y + 0.1, z, w + 0.04, 0.08, d + 0.08, WHITE);
    g.box(x, y + 0.18, z - 0.07, w - 0.16, 0.92, d - 0.22, STONE);
    for (let i = 0; i < 6; i++) column(g, x - w / 2 + 0.12 + (i * (w - 0.24)) / 5, y + 0.18, z + d / 2 - 0.07, 0.92, 0.06);
    g.box(x, y + 1.1, z, w, 0.12, d + 0.02, WHITE);
    g.box(x, y + 1.14, z + d / 2 + 0.014, w, 0.035, 0.012, BRONZE_L);
    g.push().at(x, y + 1.22, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.06, 0.36, w + 0.06, ROOF).pop();
    // The tympanum: a pale field with one gold disc; gold on the three points of the roof.
    g.tri(x - w / 2 + 0.12, y + 1.24, z + d / 2 + 0.034, x + w / 2 - 0.12, y + 1.24, z + d / 2 + 0.034, x, y + 1.52, z + d / 2 + 0.034, WHITE);
    g.push().at(x, y + 1.33, z + d / 2 + 0.04).rotX(Math.PI / 2).cyl(0, 0, 0, 0.075, 0.075, 0.012, GOLD, 10).pop();
    g.pyramid(x, y + 1.58, z + d / 2, 0.1, 0.14, 0.1, GOLD);
    for (const s of [-1, 1]) g.pyramid(x + s * (w / 2), y + 1.22, z + d / 2, 0.09, 0.1, 0.09, GOLD);
    g.box(x, y + 0.18, z + d / 2 - 0.19, 0.3, 0.62, 0.012, BRONZE);
    const fx = x + (w - 0.16) / 2 + 0.007;
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) g.box(fx, y + 0.34 + r * 0.22, z - 0.28 + i * 0.11, 0.012, 0.11, 0.07, (r + i) % 3 ? DARK : WHITE);
  },

  // One of the two needles: a plain shaft of rose granite on a block, banded in bronze, with a gilt point. Nothing
  // is cut into it.
  needle(g, it, y) {
    g.box(it.x, y, it.z, 0.34, 0.14, 0.34, STONE_D).box(it.x, y + 0.14, it.z, 0.26, 0.06, 0.26, STONE);
    g.push().at(it.x, y + 0.2, it.z).rotY(Math.PI / 4);
    g.cyl(0, 0, 0, 0.13, 0.085, 1.44, ROSE, 4);
    g.cyl(0, 0.34, 0, 0.126, 0.122, 0.04, BRONZE_L, 4).cyl(0, 0.9, 0, 0.108, 0.104, 0.04, BRONZE_L, 4);
    g.cone(0, 1.44, 0, 0.085, 0.2, GOLD, 4);
    g.pop();
  },

  palm(g, it, y) {
    palm(g, it.x, y, it.z, it.scale, it.n ?? 0);
  },

  // The Gate of the Moon, closing the west end of the long street: one arch with the harbour showing through it,
  // and a pale disc standing on its top.
  moonGate(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(Math.PI / 2).arch(0, 0, 0, 0.94, 1.12, 0.34, STONE, 0.2).pop();
    g.box(it.x, y + 1.12, it.z, 0.4, 0.07, 1.0, WHITE);
    g.box(it.x + 0.176, y + 0.62, it.z, 0.012, 0.035, 0.94, BRONZE_L);
    for (const s of [-1, 1]) g.box(it.x, y + 1.19, it.z + s * 0.4, 0.2, 0.16, 0.14, STONE).pyramid(it.x, y + 1.35, it.z + s * 0.4, 0.2, 0.12, 0.14, STONE_D);
    g.push().at(it.x - 0.03, y + 1.5, it.z).rotZ(-Math.PI / 2).cyl(0, 0, 0, 0.21, 0.21, 0.06, shiftHex(LIME, 0.1), 14).pop();
    g.box(it.x, y + 1.19, it.z, 0.1, 0.1, 0.16, WHITE);
  },

  // The fountain in the middle of the block: a round basin, a stem and a small bowl running over. Low enough to
  // hide nobody on the street behind it.
  fountain(g, it, y) {
    g.cyl(it.x, y, it.z, 0.36, 0.34, 0.12, STONE, 10, TEAL);
    g.cyl(it.x, y + 0.12, it.z, 0.3, 0.3, 0.012, TEAL, 10);
    g.cyl(it.x, y, it.z, 0.07, 0.05, 0.3, WHITE, 6).cyl(it.x, y + 0.3, it.z, 0.08, 0.15, 0.05, WHITE, 8, TEAL);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.5;
      g.box(it.x + Math.cos(a) * 0.14, y + 0.14, it.z + Math.sin(a) * 0.14, 0.02, 0.18, 0.02, shiftHex(TEAL, 0.14));
    }
  },

  // A lion in stone, lying down with its paws out, on a block. It faces the long street.
  lion(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(Math.PI);
    g.box(0, 0, 0, 0.3, 0.14, 0.6, STONE_D).box(0, 0.14, -0.04, 0.2, 0.15, 0.4, STONE);
    g.box(-0.07, 0.14, 0.22, 0.06, 0.06, 0.16, STONE).box(0.07, 0.14, 0.22, 0.06, 0.06, 0.16, STONE);
    g.box(0, 0.2, 0.12, 0.22, 0.2, 0.14, STONE_D).box(0, 0.25, 0.2, 0.14, 0.14, 0.1, STONE);
    g.box(0, 0.2, -0.26, 0.04, 0.04, 0.14, STONE);
    g.pop();
  },

  // A market stall: four posts, a striped awning and what is for sale under it.
  stall(g, it, y) {
    const n = it.n ?? 0, stripe = n % 2 ? TEAL : TERRA;
    for (const [dx, dz] of [[-0.3, -0.22], [0.3, -0.22], [-0.3, 0.22], [0.3, 0.22]] as const) g.box(it.x + dx, y, it.z + dz, 0.03, dz < 0 ? 0.4 : 0.32, 0.03, WOOD);
    for (let i = 0; i < 5; i++) {
      const x0 = it.x - 0.35 + i * 0.14;
      g.quad([x0, y + 0.32, it.z + 0.27], [x0 + 0.14, y + 0.32, it.z + 0.27], [x0 + 0.14, y + 0.4, it.z - 0.27], [x0, y + 0.4, it.z - 0.27], i % 2 ? SAIL : stripe);
    }
    g.box(it.x, y, it.z - 0.04, 0.5, 0.14, 0.24, WOOD_L);
    if (n % 2) for (let i = 0; i < 4; i++) g.sphere(it.x - 0.16 + i * 0.11, y + 0.17, it.z - 0.04, 0.04, i % 2 ? GOLD : PALM, 5);
    else for (let i = 0; i < 3; i++) amphora(g, it.x - 0.14 + i * 0.14, y + 0.14, it.z - 0.04, 0.5, i === 1 ? ROSE : TERRA);
  },

  // Houses of the quarter by the gate: limewashed blocks under low tiled roofs, a yard wall, a vine on a frame.
  houses(g, it, y) {
    const n = it.n ?? 0, tall = 0.42 + (n % 3) * 0.07;
    g.box(it.x - 0.14, y, it.z - 0.12, 0.56, tall, 0.6, WHITE);
    g.roof(it.x - 0.14, y + tall, it.z - 0.12, 0.62, 0.15, 0.68, n % 2 ? ROOF_D : ROOF);
    g.box(it.x + 0.28, y, it.z + 0.2, 0.36, 0.3, 0.44, shiftHex(LIME, 0.03)).box(it.x + 0.28, y + 0.3, it.z + 0.2, 0.4, 0.035, 0.48, STONE);
    g.box(it.x - 0.2, y, it.z + 0.186, 0.11, 0.22, 0.012, n % 2 ? mixHex(TEAL, DARK, 0.3) : BRONZE).box(it.x - 0.02, y + tall * 0.55, it.z + 0.186, 0.08, 0.09, 0.012, DARK);
    g.box(it.x + 0.466, y + 0.12, it.z + 0.2, 0.012, 0.09, 0.09, DARK).box(it.x + 0.146, y + tall * 0.5, it.z - 0.2, 0.012, 0.09, 0.09, DARK);
    // The vine: a frame on the low roof with green on it, and a jar by the door.
    for (const dx of [0.14, 0.42]) g.box(it.x + dx, y + 0.335, it.z + 0.38, 0.02, 0.16, 0.02, WOOD);
    g.box(it.x + 0.28, y + 0.49, it.z + 0.3, 0.34, 0.03, 0.22, n % 2 ? PALM : PALM_D);
    amphora(g, it.x - 0.36, y, it.z + 0.3, 0.7, n % 2 ? ROSE : TERRA);
  },

  // Jars waiting for a ship: four standing against each other and one that has given up.
  jars(g, it, y) {
    const k = it.scale;
    for (const [dx, dz, s] of [[-0.14, -0.1, 1], [0.06, -0.14, 1.1], [0.2, 0.02, 0.9], [-0.04, 0.08, 1]] as const) amphora(g, it.x + dx * k, y, it.z + dz * k, s * k, s > 1 ? ROSE : TERRA);
    g.push().at(it.x - 0.2 * k, y + 0.07 * k, it.z + 0.26 * k).rotY(0.6).rotZ(Math.PI / 2);
    amphora(g, 0, 0, 0, 0.9 * k);
    g.pop();
  },

  // A shade sail on two posts at the east end of the quay lane, a bench under it.
  awning(g, it, y) {
    g.box(it.x - 0.26, y, it.z - 0.2, 0.03, 0.4, 0.03, WOOD).box(it.x + 0.26, y, it.z - 0.2, 0.03, 0.4, 0.03, WOOD);
    g.quad([it.x - 0.3, y + 0.24, it.z + 0.26], [it.x + 0.3, y + 0.24, it.z + 0.26], [it.x + 0.3, y + 0.4, it.z - 0.22], [it.x - 0.3, y + 0.4, it.z - 0.22], SAIL);
    g.quad([it.x - 0.1, y + 0.244, it.z + 0.26], [it.x + 0.1, y + 0.244, it.z + 0.26], [it.x + 0.1, y + 0.404, it.z - 0.22], [it.x - 0.1, y + 0.404, it.z - 0.22], GOLD);
    g.box(it.x, y, it.z, 0.4, 0.08, 0.12, WOOD_L);
    amphora(g, it.x + 0.3, y, it.z + 0.24, 0.8);
  },

  // Three bollards along the quay's edge and the rope that is on them.
  bollards(g, it, y) {
    for (const s of [-0.3, 0, 0.3]) g.cyl(it.x + s, y, it.z + 0.34, 0.06, 0.05, 0.18, STONE_D, 6).cyl(it.x + s, y + 0.18, it.z + 0.34, 0.075, 0.075, 0.04, STONE, 6);
    g.box(it.x - 0.15, y + 0.1, it.z + 0.34, 0.3, 0.025, 0.025, REED);
    g.cyl(it.x + 0.1, y, it.z - 0.06, 0.16, 0.16, 0.04, REED, 8).cyl(it.x + 0.1, y + 0.04, it.z - 0.06, 0.12, 0.12, 0.04, shiftHex(REED, -0.06), 8);
  },

  // Grain in sacks, stacked for the next ship: Egypt's whole trade, in a heap.
  sacks(g, it, y) {
    const sack = mixHex(LIME, BRONZE, 0.3);
    for (const [dx, dy, dz, r] of [[-0.18, 0, -0.1, 0.2], [0.08, 0, -0.14, -0.1], [-0.04, 0, 0.12, 0.5], [0.24, 0, 0.1, 0.1], [-0.06, 0.13, -0.06, 0.3], [0.14, 0.13, 0, -0.3], [0.03, 0.26, -0.03, 0.1]] as const) {
      g.push().at(it.x + dx, y + dy, it.z + dz).rotY(r);
      g.box(0, 0, 0, 0.26, 0.13, 0.18, dy > 0.2 ? shiftHex(sack, 0.05) : sack).box(0.13, 0.05, 0, 0.04, 0.05, 0.06, REED);
      g.pop();
    }
  },

  // The treadwheel crane: two legs leaning out over the water, the wheel a man walks in at their foot, and a bale
  // on the hook above the ship it is loading.
  crane(g, it, y) {
    g.box(it.x, y, it.z - 0.1, 0.7, 0.05, 0.5, WOOD_L);
    for (const s of [-1, 1]) g.push().at(it.x + s * 0.3, y + 0.05, it.z - 0.2).rotZ(s * 0.2).rotX(0.42).box(0, 0, 0, 0.055, 1.42, 0.055, WOOD).pop();
    g.box(it.x, y + 1.27, it.z + 0.36, 0.2, 0.06, 0.1, WOOD);
    g.push().at(it.x, y + 0.38, it.z - 0.16).rotZ(Math.PI / 2);
    g.cyl(0, -0.09, 0, 0.32, 0.32, 0.03, WOOD_L, 10).cyl(0, 0.06, 0, 0.32, 0.32, 0.03, WOOD_L, 10).cyl(0, -0.11, 0, 0.05, 0.05, 0.22, WOOD, 6);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.box(Math.cos(a) * 0.3, -0.07, Math.sin(a) * 0.3, 0.035, 0.14, 0.035, WOOD);
    }
    g.pop();
    g.box(it.x, y + 0.5, it.z + 0.39, 0.014, 0.78, 0.014, REED);
    g.box(it.x, y + 0.3, it.z + 0.39, 0.22, 0.2, 0.2, mixHex(LIME, BRONZE, 0.3)).box(it.x, y + 0.38, it.z + 0.39, 0.23, 0.03, 0.21, REED);
  },

  // The warehouse at the east end of the quay: long, low, three doors, one tiled roof.
  warehouse(g, it, y) {
    const w = 1.76;
    g.box(it.x, y, it.z - 0.06, w, 0.4, 0.6, STONE);
    g.roof(it.x, y + 0.4, it.z - 0.06, w + 0.06, 0.24, 0.7, ROOF);
    for (let i = 0; i < 3; i++) {
      const x = it.x - 0.56 + i * 0.56;
      g.box(x, y, it.z + 0.246, 0.24, 0.24, 0.012, DARK).pyramid(x, y + 0.24, it.z + 0.246, 0.24, 0.08, 0.012, DARK);
    }
    g.box(it.x + w / 2 + 0.007, y + 0.14, it.z - 0.06, 0.012, 0.14, 0.14, DARK);
    amphora(g, it.x - 0.28, y, it.z + 0.36, 0.7);
    amphora(g, it.x + 0.3, y, it.z + 0.38, 0.7, ROSE);
  },

  // The sea god in bronze at the head of the mole, on a stepped block: a trident in one hand, the other held out
  // over the western harbour. An ancient god, as a statue (decision 24).
  seaGod(g, it, y) {
    g.box(it.x, y, it.z, 0.5, 0.12, 0.5, STONE_D).box(it.x, y + 0.12, it.z, 0.38, 0.22, 0.38, WHITE).box(it.x, y + 0.34, it.z, 0.44, 0.05, 0.44, STONE);
    g.push().at(it.x, y + 0.39, it.z).rotY(Math.PI / 4);
    g.box(-0.055, 0, 0, 0.07, 0.3, 0.08, BRONZE).box(0.055, 0, 0.03, 0.07, 0.3, 0.08, BRONZE);
    g.box(0, 0.28, 0.01, 0.22, 0.12, 0.13, BRONZE_L).box(0, 0.4, 0.01, 0.24, 0.22, 0.13, BRONZE);
    g.sphere(0, 0.71, 0.01, 0.07, BRONZE, 6).box(0, 0.6, 0.07, 0.09, 0.09, 0.05, BRONZE_L).box(0, 0.76, 0.01, 0.13, 0.03, 0.13, GOLD);
    g.push().at(0.15, 0.58, 0.01).rotZ(-0.5).box(0, -0.02, 0, 0.06, 0.24, 0.07, BRONZE).pop();
    g.push().at(-0.15, 0.58, 0.01).rotX(-1.2).box(0, -0.02, 0, 0.06, 0.24, 0.07, BRONZE).pop();
    g.box(0.25, 0.04, 0.01, 0.022, 0.98, 0.022, BRONZE_L).box(0.25, 1.0, 0.01, 0.2, 0.022, 0.022, BRONZE_L);
    for (const s of [-0.09, 0, 0.09]) g.pyramid(0.25 + s, 1.02, 0.01, 0.035, 0.13, 0.035, GOLD);
    g.pop();
  },

  // A coil of rope and a stone anchor with its wooden stock, at the foot of the mole.
  coil(g, it, y) {
    g.cyl(it.x - 0.14, y, it.z - 0.1, 0.2, 0.2, 0.045, REED, 9).cyl(it.x - 0.14, y + 0.045, it.z - 0.1, 0.15, 0.15, 0.045, shiftHex(REED, -0.06), 9).cyl(it.x - 0.14, y + 0.09, it.z - 0.1, 0.1, 0.1, 0.04, REED, 9);
    g.push().at(it.x + 0.2, y, it.z + 0.16).rotY(0.5);
    g.box(0, 0, 0, 0.14, 0.07, 0.34, STONE_D).box(0, 0.07, 0.1, 0.34, 0.035, 0.05, WOOD);
    g.pop();
  },

  // The keeper's house on the rock: limewashed, flat-roofed, a stair up the outside and a line of washing.
  keeper(g, it, y) {
    g.box(it.x, y, it.z, 0.6, 0.42, 0.56, WHITE);
    g.box(it.x, y + 0.42, it.z, 0.66, 0.05, 0.62, STONE).box(it.x, y + 0.47, it.z, 0.54, 0.012, 0.5, shiftHex(LIME, -0.02));
    g.box(it.x + 0.306, y, it.z + 0.1, 0.012, 0.26, 0.13, mixHex(TEAL, DARK, 0.3)).box(it.x + 0.306, y + 0.24, it.z - 0.14, 0.012, 0.09, 0.09, DARK);
    g.box(it.x - 0.1, y + 0.2, it.z + 0.286, 0.1, 0.1, 0.012, DARK);
    g.push().at(it.x + 0.02, y, it.z + 0.34).stairs(-0.3, 0, 0, 0.48, 0.4, 0.12, 4, STONE).pop();
    g.box(it.x + 0.26, y + 0.47, it.z - 0.26, 0.025, 0.24, 0.025, WOOD).box(it.x - 0.26, y + 0.47, it.z - 0.26, 0.025, 0.24, 0.025, WOOD);
    g.box(it.x, y + 0.69, it.z - 0.26, 0.52, 0.012, 0.012, DARK);
    g.box(it.x - 0.12, y + 0.57, it.z - 0.26, 0.11, 0.12, 0.012, TEAL).box(it.x + 0.08, y + 0.59, it.z - 0.26, 0.09, 0.1, 0.012, SAIL);
  },

  // What the lamp burns, and what carries it up: a stack of cut wood, three jars of oil, and the donkey, loaded.
  fuel(g, it, y) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) g.box(it.x - 0.3 + r * 0.06 + i * 0.12, y + r * 0.1, it.z - 0.12, 0.1, 0.1, 0.4, (i + r) % 2 ? WOOD : WOOD_L);
    for (let i = 0; i < 3; i++) amphora(g, it.x - 0.26 + i * 0.13, y, it.z + 0.24, 0.75, i === 1 ? ROSE : TERRA);
    const grey = mixHex(STONE_D, DARK, 0.35);
    g.push().at(it.x + 0.28, y, it.z + 0.12).rotY(0.5);
    for (const [dx, dz] of [[-0.05, -0.1], [0.05, -0.1], [-0.05, 0.1], [0.05, 0.1]] as const) g.box(dx, 0, dz, 0.035, 0.14, 0.035, grey);
    g.box(0, 0.13, 0, 0.15, 0.14, 0.32, grey).box(0, 0.2, 0.2, 0.1, 0.12, 0.14, grey).box(0, 0.21, 0.29, 0.07, 0.06, 0.08, WHITE);
    for (const s of [-1, 1]) g.box(s * 0.035, 0.32, 0.17, 0.03, 0.11, 0.03, grey).box(s * 0.11, 0.14, 0, 0.07, 0.12, 0.16, TERRA);
    g.box(0, 0.27, 0, 0.17, 0.02, 0.2, GOLD);
    g.pop();
  },

  rocks(g, it, y) {
    rocks(g, it.x, y, it.z, it.scale, it.n ?? 0);
  },

  // A fisherman's hut of reed on the island's low corner, with the catch drying on a rack.
  hut(g, it, y) {
    g.box(it.x - 0.08, y, it.z - 0.08, 0.5, 0.26, 0.44, REED);
    g.roof(it.x - 0.08, y + 0.26, it.z - 0.08, 0.58, 0.2, 0.54, mixHex(BRONZE, LIME, 0.45));
    g.box(it.x - 0.14, y, it.z + 0.146, 0.13, 0.2, 0.012, DARK);
    g.box(it.x + 0.24, y, it.z + 0.3, 0.025, 0.26, 0.025, WOOD).box(it.x + 0.42, y, it.z + 0.3, 0.025, 0.26, 0.025, WOOD).box(it.x + 0.33, y + 0.26, it.z + 0.3, 0.22, 0.02, 0.02, WOOD);
    for (let i = 0; i < 3; i++) g.box(it.x + 0.27 + i * 0.06, y + 0.14, it.z + 0.3, 0.03, 0.11, 0.012, i % 2 ? TEAL : STONE_D);
  },

  nets(g, it, y) {
    nets(g, it.x, y, it.z);
  },

  // The yard's cistern: a low stone ring, its wooden lid pushed half off, a bucket beside it.
  cistern(g, it, y) {
    g.cyl(it.x, y, it.z, 0.26, 0.26, 0.16, STONE, 9, DARK);
    g.push().at(it.x + 0.08, y + 0.16, it.z - 0.06).rotZ(0.12).cyl(0, 0, 0, 0.24, 0.24, 0.03, WOOD_L, 9).pop();
    g.cyl(it.x - 0.32, y, it.z + 0.26, 0.06, 0.075, 0.11, WOOD, 6, TEAL);
  },

  // A boat drawn up on the shore, heeled over on her bilge.
  beached(g, it, y) {
    g.push().at(it.x, y + 0.07, it.z).rotY(it.rot).rotX(0.34);
    skiff(g);
    g.pop();
  },

  // The island's landing: a short plank jetty out over the water on four posts.
  jetty(g, it, y) {
    const top = y - 0.14;
    g.box(it.x + 0.86, top, it.z + 0.1, 1.2, 0.045, 0.36, WOOD_L);
    for (let i = 0; i < 6; i++) g.box(it.x + 0.36 + i * 0.2, top + 0.045, it.z + 0.1, 0.012, 0.004, 0.36, WOOD);
    for (const dx of [0.5, 1.36]) for (const dz of [-0.06, 0.26]) g.box(it.x + dx, WATER_Y - 0.1, it.z + dz, 0.06, top - WATER_Y + 0.2, 0.06, WOOD);
    g.box(it.x + 1.36, top + 0.045, it.z + 0.26, 0.05, 0.05, 0.05, REED);
  },

  // The pavilion on the islet: a ring of eight columns under a pointed roof, with nobody home.
  pavilion(g, it, y) {
    g.cyl(it.x, y, it.z, 0.48, 0.48, 0.07, STONE_D, 12).cyl(it.x, y + 0.07, it.z, 0.42, 0.42, 0.06, WHITE, 12);
    g.cyl(it.x, y + 0.13, it.z, 0.18, 0.18, 0.56, STONE, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      column(g, it.x + Math.cos(a) * 0.34, y + 0.13, it.z + Math.sin(a) * 0.34, 0.56, 0.04);
    }
    g.cyl(it.x, y + 0.69, it.z, 0.42, 0.42, 0.08, WHITE, 12);
    g.cone(it.x, y + 0.77, it.z, 0.46, 0.34, ROOF, 12);
    g.sphere(it.x, y + 1.13, it.z, 0.045, GOLD, 6);
  },

  ship(g, it) {
    g.push().at(it.x, WATER_Y - 0.02, it.z).rotY(it.rot).scale(it.scale * 0.82);
    roundShip(g, it.n ?? 0);
    g.pop();
  },

  galley(g, it) {
    g.push().at(it.x, WATER_Y - 0.02, it.z).rotY(it.rot).scale(it.scale * 0.8);
    galley(g, it.n ?? 0);
    g.pop();
  },

  skiff(g, it) {
    g.push().at(it.x, WATER_Y - 0.01, it.z).rotY(it.rot).scale(it.scale);
    skiff(g);
    g.pop();
  },
};

// The causeway's two openings: a bare strip of road on a pair of low arch ribs, thin at the crown, springing from
// the stone at either end, with a row of corbels under each edge. Nothing stands in the water.
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x', n = span.tiles.length;
  const first = span.tiles[0]!, last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z, u1 = ax ? last.x : last.z, dir = u1 >= u0 ? 1 : -1, c = ax ? first.z : first.x;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.09, 0, 1, 0.09, 1, STONE, pal.path);
  const start = u0 - dir * 0.5, rise = Math.min(0.4, first.y - WATER_Y - 0.14), seg = 6 * n;
  for (const sd of [-0.43, 0.43]) {
    for (let k = 0; k < seg; k++) {
      const f = (k + 0.5) / seg, drop = rise * (2 * f - 1) ** 2;
      put(start + dir * f * n, first.y - 0.19 - drop, sd, n / seg + 0.012, 0.1, 0.14, k % 2 ? STONE_D : STONE);
    }
    put(start + dir * n * 0.5, first.y - 0.23, sd, 0.12, 0.14, 0.16, WHITE);
    for (let j = 0; j < 2 * n; j++) put(start + dir * (j + 0.5) * 0.5, first.y - 0.14, sd * 1.13, 0.1, 0.05, 0.06, STONE_D);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the Pharos. Three tiers, as every account has it: a tall square one, narrowing as it climbs, with rows of
 * small windows and the door half-way up a ramp; an eight-sided one; a round one. On top of that the open lamp
 * chamber, a bronze roof, and a small figure in bronze holding a staff. The fire and the mirror behind it are the
 * animator's. The tallest thing on the board by a long way.
 */
function monument(g: Geo): void {
  const P = HER.plinth;
  g.push().at(HER_X, 0, HER_Z).scale(HER_W, HER_H, HER_W);
  g.box(0, 0, 0, 0.98, P * 0.5, 0.98, STONE_D).box(0, P * 0.5, 0, 0.9, P * 0.5, 0.9, STONE);
  // Three steps down from the door to the end of the road, on the face the camera sees on the right.
  for (let i = 0; i < 3; i++) g.box(0.47 + i * 0.035, 0, 0, 0.07, P - i * 0.05, 0.34 - i * 0.02, i % 2 ? STONE : WHITE);
  // The square tier.
  const r0 = 0.39 * Math.SQRT2, r1 = 0.32 * Math.SQRT2;
  g.push().at(0, P, 0).rotY(Math.PI / 4).cyl(0, 0, 0, r0, r1, HER.t1, LIME, 4).pop();
  const half = (y: number): number => 0.39 - (0.07 * (y - P)) / HER.t1;
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    if (face) {
      // The door, in bronze, under a pale lintel.
      g.box(0, P, half(P + 0.15) + 0.006, 0.2, 0.3, 0.012, BRONZE).box(0, P, half(P + 0.15) + 0.012, 0.012, 0.3, 0.008, DARK);
      g.box(0, P + 0.3, half(P + 0.32) + 0.004, 0.28, 0.045, 0.03, WHITE);
    }
    for (let row = 0; row < 4; row++) {
      const y = P + 0.5 + row * 0.3;
      for (const dx of [-0.18, 0, 0.18]) g.box(dx * (1 - row * 0.04), y, half(y + 0.05) + 0.004, 0.05, 0.1, 0.012, DARK);
    }
    for (const y of [P + 0.42, P + 1.06]) g.box(0, y, half(y) - 0.004, half(y) * 2 + 0.02, 0.035, 0.03, STONE);
    g.pop();
  }
  // Its cornice, the gallery, and a bronze horn-blower on each corner.
  g.box(0, P + HER.t1, 0, 0.74, 0.06, 0.74, WHITE).box(0, P + HER.t1 + 0.06, 0, 0.68, 0.04, 0.68, STONE);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    g.box(sx * 0.31, T1_TOP, sz * 0.31, 0.07, 0.05, 0.07, STONE_D).box(sx * 0.31, T1_TOP + 0.05, sz * 0.31, 0.045, 0.13, 0.045, BRONZE);
    g.sphere(sx * 0.31, T1_TOP + 0.21, sz * 0.31, 0.03, BRONZE_L, 5).box(sx * 0.345, T1_TOP + 0.2, sz * 0.345, 0.05, 0.02, 0.05, GOLD);
  }
  for (const face of [0, Math.PI / 2]) for (const s of [-0.16, 0, 0.16]) g.push().rotY(face).box(s, T1_TOP, 0.325, 0.05, 0.06, 0.03, STONE).pop();
  // The eight-sided tier.
  g.push().at(0, T1_TOP, 0).rotY(Math.PI / 8);
  g.cyl(0, 0, 0, 0.3, 0.3, 0.06, STONE, 8).cyl(0, 0.06, 0, 0.27, 0.225, HER.t2 - 0.06, LIME, 8);
  g.cyl(0, HER.t2 * 0.52, 0, 0.255, 0.25, 0.035, TERRA, 8);
  g.cyl(0, HER.t2, 0, 0.275, 0.275, 0.05, WHITE, 8).cyl(0, HER.t2 + 0.05, 0, 0.25, 0.25, 0.03, STONE, 8);
  g.pop();
  for (const face of [0, Math.PI / 2, Math.PI / 4]) g.push().rotY(face).box(0, T1_TOP + 0.2, 0.248, 0.05, 0.12, 0.012, DARK).box(0, T1_TOP + 0.62, 0.226, 0.045, 0.1, 0.012, DARK).pop();
  // The round tier.
  g.cyl(0, T2_TOP, 0, 0.19, 0.19, 0.04, STONE, 12).cyl(0, T2_TOP + 0.04, 0, 0.17, 0.15, HER.t3 - 0.04, LIME, 12);
  g.cyl(0, T2_TOP + HER.t3, 0, 0.22, 0.22, 0.04, WHITE, 12).cyl(0, T2_TOP + HER.t3 + 0.04, 0, 0.2, 0.2, 0.02, BRONZE_L, 12);
  for (const face of [0.4, 1.2]) g.push().rotY(face).box(0, T2_TOP + 0.16, 0.166, 0.04, 0.09, 0.012, DARK).pop();
  // The lamp chamber: six bronze posts round an open floor, the brazier in the middle, a bronze roof.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    g.box(Math.cos(a) * 0.17, T3_TOP, Math.sin(a) * 0.17, 0.03, HER.lantern, 0.03, BRONZE);
  }
  g.cyl(0, T3_TOP, 0, 0.08, 0.1, 0.07, BRONZE, 8, GOLD);
  g.dome(0, T3_TOP + 0.07, 0, 0.085, GOLD, 7, 2, 1.3);
  const top = T3_TOP + HER.lantern;
  g.cyl(0, top, 0, 0.23, 0.23, 0.035, BRONZE_L, 12).cone(0, top + 0.035, 0, 0.21, 0.2, BRONZE, 12);
  // The finial: a small bronze figure on a drum, one arm out, a staff in the other hand.
  const f = top + 0.235;
  g.cyl(0, f - 0.02, 0, 0.05, 0.04, 0.04, BRONZE_L, 6);
  g.box(0, f + 0.02, 0, 0.07, 0.16, 0.05, BRONZE).sphere(0, f + 0.21, 0, 0.032, BRONZE_L, 5);
  g.box(0.06, f + 0.12, 0, 0.07, 0.025, 0.025, BRONZE).box(-0.055, f + 0.02, 0.02, 0.014, 0.3, 0.014, GOLD);
  g.pop();
}

// ───────────────────────────── boss and stage event pictures ─────────────────────────────

/**
 * Steam at a point, or following whoever it wraps: a few small pale puffs that swell and thin. Kept thin and small on
 * purpose: steam hides things from the Lamp, never from the player. `spread` is how wide it lies, `size` each puff.
 */
function steam(seconds: number, id: number, x: number, z: number, spread: number, n: number, size: number, alpha: number): Parameters<typeof registerFx>[1] {
  return (fx) => {
    fx.during(seconds, id, x, z, (f, c, px, gy, pz, u) => {
      const d = f.scratch, env = Math.min(1, u * 6, (1 - u) * 3);
      for (let i = 0; i < n; i++) {
        const a = i * 2.1 + (c.settings.reducedMotion ? 0 : u * 1.4);
        d.position.set(px + Math.cos(a) * spread * (0.3 + (i % 3) * 0.3), gy + 0.75 + (i % 2) * 0.3, pz + Math.sin(a) * spread * (0.3 + (i % 3) * 0.3));
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(size * (0.8 + (i % 3) * 0.2) * c.dyn);
        d.updateMatrix();
        c.soft.put(SOFT.glow, d.matrix, lin(FOAM), alpha * env);
      }
    });
  };
}
// The Aeolipile vents: a ring out to the edge of the cloud, a burst of white, and the cloud itself for a moment.
registerFx('steamVent', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, e.x2, 0.7, FOAM, 0.7);
  fx.ring(e.x, y + 0.04, e.z, 0.2, e.x2 * 0.7, 0.9, shiftHex(TEAL, 0.2), 0.4, 0.15, SOFT.ringThin);
  if (!ctx.settings.reducedMotion) fx.rise(e.x, y + 0.6, e.z, 14, FOAM, e.x2 * 0.6, 1.6, 1.1);
  steam(1.4, -1, e.x, e.z, e.x2 * 0.8, 5, 0.6, 0.3)(fx, ctx, e, y);
});
// Whoever it wrapped carries a wisp of it for as long as the steam lasts: a shape, not only a paler colour.
registerFx('steamed', (fx, ctx, e, y) => {
  steam(e.v, e.id, e.x, e.z, 0.28, 2, 0.34, 0.34)(fx, ctx, e, y);
});
// Proteus arrives in a shape and changes it: the model is told which, and a change is a ring of water closing in
// and a spout of drops going up as the new shape steps out of it.
registerFx('proteusForm', (fx, ctx, e, y) => {
  proteusShape.form = e.v;
  if (e.v <= 0) return;
  fx.ring(e.x, y + 0.04, e.z, 2.2, 0.4, 0.5, TEAL, 0.7);
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.9, 0.8, FOAM, 0.6, 0.2, SOFT.ringThin);
  fx.burst(e.x, y + 0.8, e.z, 18, shiftHex(TEAL, 0.15), 2.4, 0.8, 0.9, K.drop, 1.1);
  if (!ctx.settings.reducedMotion) fx.rise(e.x, y + 0.2, e.z, 10, FOAM, 0.8, 1.8, 1);
});
// The flock hauls out behind him: three splashes in a row.
registerFx('sealHerd', (fx, _ctx, e, y) => {
  for (let i = 0; i < Math.min(4, e.v); i++) fx.ring(e.x, y + 0.04, e.z, 0.2, 0.9 + i * 0.35, 0.5, FOAM, 0.6, i * 0.12, SOFT.ringThin);
  fx.burst(e.x, y + 0.3, e.z, 10, shiftHex(TEAL, 0.15), 1.8, 0.6, 0.8, K.drop, 0.8);
});
// The Lamp: rings climbing off Her foot while the wick is trimmed, and one wide ring as the beam comes out.
registerFx('stageEventWarn:lamp', (fx, ctx, e) => {
  const y = ctx.map.monument.y;
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.05, e.z, 0.5, 1.3, Math.max(0.8, e.v / 3), GOLD, 0.6, (i * e.v) / 3, SOFT.ringThin);
});
registerFx('stageEvent:lamp', (fx, ctx, e) => {
  fx.ring(e.x || ctx.map.monument.x, ctx.map.monument.y + 0.05, e.z || ctx.map.monument.z, 0.6, 2.6, 1, GLOW, 0.6);
});

// ───────────────────────────── the lamp, the beam and the gulls ─────────────────────────────

/** How far the beam's edges are drawn: past the far corner of the board from Her. */
const REACH = 26;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  // Everything of the lamp's is placed from where the lamp stands, not from the middle of Her tile.
  const mon = { x: map.monument.x + HER_X, y: map.monument.y, z: map.monument.z + HER_Z };
  const lampY = mon.y + LAMP_Y * HER_H;

  // The pool of light on the ground: one flat sheet a tile, warmed by how much of the beam lies on it. The sheets
  // multiply what is under them, so pale stone goes gold and the sea goes green-gold, and neither goes white.
  const tiles = map.tiles.filter((t) => t.type !== 'VOID');
  const sg = new Geo();
  sg.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], '#FFFFFF', true);
  const sheetMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const sheets = new THREE.InstancedMesh(sg.build(), sheetMat, tiles.length);
  sheets.count = 0;
  sheets.name = 'alexandria-pool';
  sheets.frustumCulled = false;
  sheets.renderOrder = 1;
  group.add(sheets);

  // The beam's two edges, as short bright dashes lying on whatever is under them: the bar of light can be told by
  // its outline wherever the ground is already pale.
  const DASH = 0.62, PER = Math.ceil((REACH - LAMP.near) / DASH);
  const dg = new Geo();
  dg.quad([-0.17, 0, 0.035], [0.17, 0, 0.035], [0.17, 0, -0.035], [-0.17, 0, -0.035], GLOW, true);
  const dashMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
  const dashes = new THREE.InstancedMesh(dg.build(), dashMat, PER * 2);
  dashes.count = 0;
  dashes.name = 'alexandria-edges';
  dashes.frustumCulled = false;
  dashes.renderOrder = 2;
  group.add(dashes);

  // The light in the air between the lamp and the ground it falls on: one thin upright sheet in the plane of the
  // beam, brightest at the lamp and gone before the far shore, so that the eye is led from Her to the pool.
  const lit = lin(GLOW), foot = mon.y - lampY, SHAFT = 15;
  const shaftGeo = new THREE.BufferGeometry();
  shaftGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, LAMP.near, foot, 0, SHAFT, 0.3 - lampY, 0], 3));
  shaftGeo.setAttribute('color', new THREE.Float32BufferAttribute([...lit, lit[0] * 0.45, lit[1] * 0.45, lit[2] * 0.45, 0, 0, 0], 3));
  const shaftMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.position.set(mon.x, lampY, mon.z);
  shaft.frustumCulled = false;
  shaft.renderOrder = 3;
  group.add(shaft);

  // The fire in the lamp chamber, and the polished mirror that stands behind it and turns with the beam.
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.3, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glowMat);
  glow.position.set(mon.x, lampY, mon.z);
  glow.scale.setScalar(HER_W);
  group.add(glow);
  const mg = new Geo();
  mg.push().at(-0.13, 0, 0).rotZ(Math.PI / 2).cyl(0, 0, 0, 0.13, 0.13, 0.02, BRONZE, 10, GLOW).pop();
  mg.box(-0.13, -0.16, 0, 0.03, 0.06, 0.03, BRONZE);
  const mirror = new THREE.Mesh(mg.build(), flatMaterial());
  mirror.position.set(mon.x, lampY, mon.z);
  mirror.scale.setScalar(HER_W);
  mirror.rotation.y = -LAMP.from * (Math.PI / 180);
  mirror.name = 'alexandria-mirror';
  group.add(mirror);

  // Gulls: three on one slow wheel over the harbour mouth, wings set.
  const gg = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + i * 0.4, r = 1.6 + i * 0.5;
    gg.push().at(Math.cos(a) * r, i * 0.3, Math.sin(a) * r).rotY(-a);
    gg.box(0, 0, 0, 0.07, 0.05, 0.2, FOAM).box(0, 0.01, 0.12, 0.03, 0.025, 0.06, GOLD);
    for (const s of [-1, 1]) gg.push().rotZ(s * 0.25).box(s * 0.14, 0.02, 0, 0.26, 0.015, 0.1, FOAM).box(s * 0.3, 0.02, -0.01, 0.1, 0.015, 0.07, STONE_D).pop();
    gg.pop();
  }
  const gulls = new THREE.Mesh(gg.build(), flatMaterial());
  gulls.position.set(11.5, 3.2, 11.5);
  gulls.name = 'alexandria-gulls';
  if (calm) gulls.rotation.y = 0.8;
  group.add(gulls);

  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  const warm = new THREE.Color('#FFE39A');
  let shown = 0, bearing = LAMP.from * (Math.PI / 180);
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    // The view's own lamp follows the simulation's, eased, so that a beam cut short by the end of a wave fades
    // where it stood instead of vanishing.
    const level = lampLevel(sim), out = lampLit(sim);
    if (level > 0) bearing = lampBearing(sim);
    // While the wick is trimmed the beam shows faintly where it will start: that is the warning.
    const want = out ? 1 : level * 0.4;
    shown += (want - shown) * (calm ? 1 : Math.min(1, dt * 2.6));
    if (Math.abs(want - shown) < 0.003) shown = want;

    // ── the pool of light ──
    let n = 0;
    if (shown > 0.01) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      for (const t of tiles) {
        const on = beamOn(sim, t.x, t.z, bearing) * shown;
        if (on <= 0.02) continue;
        dummy.position.set(t.x, surfaceAt(t.x, t.z) + 0.022, t.z);
        dummy.updateMatrix();
        sheets.setMatrixAt(n, dummy.matrix);
        sheets.setColorAt(n++, colour.setRGB(1, 1, 1).lerp(warm, on * 0.85));
      }
      sheets.instanceMatrix.needsUpdate = true;
      if (sheets.instanceColor) sheets.instanceColor.needsUpdate = true;
    }
    sheets.count = n;

    // ── its edges ──
    let d = 0;
    if (shown > 0.01) {
      const cs = Math.cos(bearing), sn = Math.sin(bearing);
      dummy.rotation.set(0, -bearing, 0);
      dummy.scale.set(1, 1, 1);
      for (let i = 0; i < PER; i++) {
        const along = LAMP.near + (i + 0.5) * DASH;
        for (const side of [-1, 1]) {
          const x = mon.x + cs * along - sn * side * LAMP.half, z = mon.z + sn * along + cs * side * LAMP.half;
          const t = map.tile(Math.round(x), Math.round(z));
          if (!t || t.type === 'VOID') continue;
          dummy.position.set(x, surfaceAt(t.x, t.z) + 0.03, z);
          dummy.updateMatrix();
          dashes.setMatrixAt(d++, dummy.matrix);
        }
      }
      dashes.instanceMatrix.needsUpdate = true;
    }
    dashes.count = d;
    dashMat.opacity = 0.9 * shown;

    // ── the shaft, the fire and the mirror ──
    shaft.rotation.y = -bearing;
    shaftMat.opacity = 0.34 * shown;
    shaft.visible = shown > 0.01;
    mirror.rotation.y = -bearing;
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.3);
    glowMat.opacity = 0.2 + 0.1 * pulse + 0.4 * shown;
    glow.scale.setScalar((0.85 + 0.1 * pulse + 0.55 * shown) * HER_W);

    // ── gulls ──
    if (!calm) {
      gulls.rotation.y = time * 0.1;
      gulls.position.y = 3.2 + Math.sin(time * 0.4) * 0.12;
    }
  };
}

// ───────────────────────────── the sky ─────────────────────────────

const HORIZON = 'calc(var(--foot, 90px) + 14vmin)';
/** Sails a long way off: three small lateen shapes on the horizon. */
const SAILS = svgUrl(
  [[14, 1], [50, 0.7], [82, 0.85]].map(([x, k]) => `<path d='M${x},${30 - 22 * k!} L${x! + 9 * k!},30 L${x! - 7 * k!},30 Z' fill='${SAIL}' opacity='.8'/><path d='M${x! - 9 * k!},30 h${20 * k!} l-3,4 h-${14 * k!} Z' fill='${mixHex(TEAL, DARK, 0.4)}' opacity='.7'/>`).join(''),
  100,
  36,
);

export const alexandria: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Seal Pup: one of the Old Man's flock, sleek and grey, quicker on land than it looks.
    runner: { body: '#6E8391', trim: '#4D5F6E', prop: FOAM, head: -1, features: ['snout', 'tail'] },
    // Harbour Marine: a foot soldier of the fleet in a crested bronze helmet and a sea-blue tunic.
    soldier: { body: def.palette.enemy, trim: BRONZE_L, prop: SAIL, head: 0, features: ['crest', 'eyes'] },
    // Grain Porter: he walks behind a sack of grain taller than he is.
    shieldbearer: { body: mixHex(TERRA, BRONZE, 0.4), trim: SAIL, prop: mixHex(LIME, BRONZE, 0.3), head: 2, features: ['eyes', 'bands'], slab: true },
    // Pelican: white, with a beak that holds more than its belly can.
    flyer: { body: FOAM, trim: GOLD, prop: STONE_D, head: -1, features: ['beak', 'tail'] },
    // Canal Hippo: came down the canal from the river and is not going back.
    brute: { body: '#7C6F86', trim: '#5B5068', prop: ROSE, head: -1, features: ['tusks', 'ears'], pale: FOAM },
  },
  eggs: {
    // A scroll, rolled on its two rods and tied with a terracotta ribbon, with the Library's tag still on it.
    'alexandria.scroll': (g) => {
      g.push().at(0, 0.05, 0).rotY(0.7).rotZ(Math.PI / 2);
      g.cyl(0, -0.13, 0, 0.05, 0.05, 0.26, SAIL, 8);
      g.cyl(0, -0.16, 0, 0.02, 0.02, 0.32, WOOD, 6).cyl(0, -0.165, 0, 0.032, 0.032, 0.02, GOLD, 6).cyl(0, 0.145, 0, 0.032, 0.032, 0.02, GOLD, 6);
      g.cyl(0, -0.03, 0, 0.054, 0.054, 0.05, TERRA, 8);
      g.pop();
      g.box(0.11, 0.002, 0.1, 0.07, 0.008, 0.05, GOLD);
    },
    // The harbour cat, curled up: sand-coloured, one ear up, the tail round its nose.
    'alexandria.cat': (g) => {
      const fur = mixHex(GOLD, BRONZE, 0.45), furD = shiftHex(fur, -0.1);
      g.push().rotY(Math.PI / 4);
      g.cyl(0, 0, 0, 0.13, 0.11, 0.09, fur, 8).cyl(0.02, 0.085, -0.01, 0.09, 0.05, 0.035, fur, 7);
      g.box(0.06, 0.02, 0.1, 0.1, 0.085, 0.09, fur);
      g.pyramid(0.03, 0.105, 0.1, 0.035, 0.05, 0.03, furD).pyramid(0.09, 0.105, 0.1, 0.035, 0.05, 0.03, furD);
      g.box(0.06, 0.05, 0.146, 0.05, 0.012, 0.008, DARK);
      g.box(-0.08, 0, 0.11, 0.14, 0.04, 0.04, furD).box(-0.015, 0, 0.14, 0.04, 0.04, 0.05, furD);
      for (const z of [-0.04, 0.03]) g.box(-0.02, 0.092, z, 0.14, 0.008, 0.022, furD);
      g.pop();
    },
    // An empty jar, corked, nodding in the swell with only its shoulders out of the water.
    'alexandria.jar': (g) => {
      g.disc(0, 0.062, 0, 0.2, FOAM, 10, 0.16);
      g.push().at(0, -0.06, 0).rotY(0.4).rotZ(0.32);
      g.cyl(0, 0, 0, 0.09, 0.105, 0.12, TERRA, 8).cyl(0, 0.12, 0, 0.105, 0.045, 0.08, TERRA, 8).cyl(0, 0.2, 0, 0.04, 0.05, 0.07, ROOF_D, 6);
      g.cyl(0, 0.27, 0, 0.035, 0.035, 0.03, WOOD_L, 6);
      for (const s of [-1, 1]) g.box(s * 0.08, 0.15, 0, 0.022, 0.1, 0.03, ROOF_D);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a low sun over the sea, the line of the open sea, and sails a long way out.
    { depth: 0, css: 'left:68%;top:20%;width:13vmin;height:13vmin;border-radius:50%;background:#FFF2CB;opacity:.9;box-shadow:0 0 10vmin 4vmin rgba(255,236,186,.5)' },
    { depth: 0, name: 'sea', css: `left:-9%;bottom:-8%;width:118%;height:calc(${HORIZON} + 8%);background:linear-gradient(rgba(58,152,160,.62),rgba(109,185,186,.5) 45%,rgba(160,212,206,.42))` },
    { depth: 0, css: `left:-9%;bottom:${HORIZON};width:118%;height:1px;background:rgba(35,111,126,.45)` },
    { depth: 1, css: `left:9%;bottom:calc(${HORIZON} - 0.4vmin);width:20vmin;height:4vmin;background:${SAILS} 0 0/100% 100% no-repeat;opacity:.7`, motion: { kind: 'sway', period: 90, x: 2 } },
    // Mid: the sun's road on the water, and long thin cloud.
    { depth: 1, css: `left:60%;bottom:calc(${HORIZON} - 8vmin);width:30vmin;height:8vmin;background:linear-gradient(rgba(255,242,203,.5),rgba(255,242,203,0));clip-path:polygon(38% 0,62% 0,100% 100%,0 100%)`, motion: { kind: 'breathe', period: 11, amount: 0.3 } },
    {
      depth: 1,
      css: 'left:4%;top:9%;width:54%;height:4.5vmin;border-radius:50%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.6) 35%,rgba(255,255,255,.4) 70%,transparent);filter:blur(4px)',
      motion: [{ kind: 'sway', period: 76, x: 3 }, { kind: 'breathe', period: 18, amount: 0.25 }],
    },
    {
      depth: 1,
      css: 'left:46%;top:36%;width:50%;height:3.5vmin;border-radius:50%;background:linear-gradient(90deg,transparent,rgba(255,244,214,.55) 45%,transparent);filter:blur(4px)',
      motion: { kind: 'sway', period: 88, x: 4 },
    },
    // Near: two banks of cloud crossing, one each way.
    {
      depth: 2,
      css: 'left:-30vw;top:16%;width:42vmin;height:8vmin;border-radius:5vmin;background:rgba(255,255,255,.6);box-shadow:9vmin 3vmin 0 -1.5vmin rgba(255,255,255,.48),-8vmin 2.5vmin 0 -2vmin rgba(255,255,255,.42)',
      motion: { kind: 'cross', period: 220 },
    },
    {
      depth: 2,
      css: 'left:64vw;top:30%;width:34vmin;height:6.5vmin;border-radius:4vmin;background:rgba(255,250,235,.5);box-shadow:7vmin 2.5vmin 0 -1.5vmin rgba(255,250,235,.4)',
      motion: { kind: 'cross', period: 270, x: -1 },
    },
    // Front: the swell coming into the harbour mouth, three lines at three speeds.
    {
      depth: 3,
      css: `left:-34vmin;bottom:calc(${HORIZON} - 12vmin);width:calc(100% + 68vmin);height:1.6vmin;background:${swell('#F4F6EF')} 0 0/30vmin 1.6vmin repeat-x;opacity:.3`,
      motion: [{ kind: 'slide', period: 58, x: 30 }, { kind: 'bob', period: 9, y: 0.35 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:1.8vmin;background:${swell('#F4F6EF')} 0 0/36vmin 1.8vmin repeat-x;opacity:.26`,
      motion: [{ kind: 'slide', period: 50, x: -36 }, { kind: 'bob', period: 11, y: 0.45 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:4%;width:calc(100% + 68vmin);height:2vmin;background:${swell('#236F7E')} 0 0/42vmin 2vmin repeat-x;opacity:.22`,
      motion: [{ kind: 'slide', period: 42, x: 42 }, { kind: 'bob', period: 8, y: 0.5 }],
    },
  ],
  /** The Champion as the keeper of the light: a crested bronze helmet, a white linen corslet, a sea-blue cloak, a round shield and a long torch. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, BRONZE).box(0.1, 0, 0, 0.13, 0.42, 0.15, BRONZE);
    g.box(0, 0.42, 0, 0.46, 0.52, 0.28, WHITE);
    g.box(0, 0.42, 0, 0.48, 0.14, 0.3, SAIL).box(0, 0.56, 0, 0.48, 0.05, 0.3, BRONZE_L);
    for (let i = 0; i < 4; i++) g.box(-0.165 + i * 0.11, 0.3, 0.14, 0.09, 0.14, 0.02, i % 2 ? SAIL : WHITE);
    g.box(0, 0.5, -0.17, 0.44, 0.56, 0.05, TEAL).box(0, 0.94, -0.12, 0.5, 0.06, 0.2, TEAL);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, pal.high).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, pal.high);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    g.dome(0, 1.1, 0, 0.17, BRONZE_L, 8, 2, 0.95).box(0, 1.04, 0.13, 0.05, 0.14, 0.04, BRONZE_L);
    g.box(0, 1.22, -0.02, 0.05, 0.14, 0.3, TERRA);
    // The shield: bronze, with a ring and a boss. Never a device.
    g.push().at(-0.38, 0.62, 0.14).rotX(Math.PI / 2).cyl(0, 0, 0, 0.26, 0.26, 0.04, BRONZE, 12, BRONZE_L).cyl(0, 0.04, 0, 0.18, 0.18, 0.012, GOLD, 12, BRONZE_L).cyl(0, 0.05, 0, 0.06, 0.03, 0.03, GOLD, 8).pop();
    // The torch: a long shaft with a bronze cup and a flame.
    g.box(0.36, 0.1, 0.1, 0.04, 1.36, 0.04, WOOD);
    g.cyl(0.36, 1.46, 0.1, 0.05, 0.085, 0.08, BRONZE_L, 6, GOLD).cone(0.36, 1.54, 0.1, 0.07, 0.2, GOLD, 6);
  },
  animate,
};
