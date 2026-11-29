import * as THREE from 'three';
import { saintmichel as def } from '../../data/worlds/saintmichel';
import type { Palette } from '../../data/types';
import { tideLevel } from '../../sim/events/saintmichel';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { quickmire } from '../bosses/quickmire';
import { tideWarden } from '../bosses/tideWarden';
import { mixHex, shiftHex } from '../color';
import { swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('quickmire', quickmire);
registerBoss('tideWarden', tideWarden);

/**
 * Mont-Saint-Michel: a granite mount in a bay of pale sand under a wide pearl sky. The mount is cool grey stone
 * and slate; the sands are warm; one touch of gilt stands at the very top of the spire. Everything here is a tint
 * of the world's six hues.
 */
const C = def.palette.colors;
const GRANITE = C.granite!,
  SLATE = C.slate!,
  SAND = C.sand!,
  SEA = C.seaGrey!,
  MOSS = C.moss!,
  GILT = C.gilt!;
/** Dressed stone of the buildings, a tone warmer and paler than the living rock. */
const WALL = mixHex(GRANITE, SAND, 0.42);
const WALL_DARK = shiftHex(WALL, -0.07);
const PLASTER = shiftHex(SAND, 0.07);
const TIMBER = mixHex(SLATE, '#3A2E26', 0.45);
const DARK = '#2C3A44';
const WET = shiftHex(SAND, -0.06);
const FOAM = '#F2F5EE';
const WOOL = '#F1ECDD';
const GLOW = '#FFF1C7';

const MAP = new GameMap(def.map);
/** Where the stage draws the sea, and the top of a tile as the stage draws it. */
const WATER_Y = -0.12;
/** Her is drawn larger than life; the tip of the spire is shared with the animator. */
const HER = 1.16,
  TIP_Y = 3.36;

/** Repeatable scatter: the bay must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !t || t.type === 'WATER' || t.type === 'VOID';
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;

/** A tall pointed window on a face that looks along +z (or along +x when `side` is set). */
function lancet(g: Geo, x: number, y: number, z: number, k = 1, side = false, hex = DARK): void {
  const w = 0.09 * k,
    h = 0.24 * k;
  if (side) g.box(x, y, z, 0.014, h, w, hex).pyramid(x, y + h, z, 0.014, w * 0.9, w, hex);
  else g.box(x, y, z, w, h, 0.014, hex).pyramid(x, y + h, z, w, w * 0.9, 0.014, hex);
}

/** A buttress against a face that looks along +z (or +x): a stepped pier with a sloped head. */
function buttress(g: Geo, x: number, y: number, z: number, h: number, side = false, hex = WALL_DARK): void {
  const w = 0.2,
    d = 0.13;
  if (side) {
    g.box(x + d / 2, y, z, d, h * 0.6, w, hex).box(x + d * 0.35, y + h * 0.6, z, d * 0.7, h * 0.3, w * 0.85, hex);
    g.pyramid(x + d * 0.3, y + h * 0.9, z, d * 0.6, h * 0.1, w * 0.85, hex);
  } else {
    g.box(x, y, z + d / 2, w, h * 0.6, d, hex).box(x, y + h * 0.6, z + d * 0.35, w * 0.85, h * 0.3, d * 0.7, hex);
    g.pyramid(x, y + h * 0.9, z + d * 0.3, w * 0.85, h * 0.1, d * 0.6, hex);
  }
}

/** A small slender pinnacle: a square shaft with a steep cap. */
function pinnacle(g: Geo, x: number, y: number, z: number, k: number, cap = SLATE): void {
  g.box(x, y, z, 0.09 * k, 0.2 * k, 0.09 * k, WALL).pyramid(x, y + 0.2 * k, z, 0.11 * k, 0.24 * k, 0.11 * k, cap);
}

/** A narrow gabled house of the village street, its gable to the camera's left, `w` wide and `h` to the eaves. */
function house(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, timbered: boolean): void {
  g.box(x, y, z, w, h, d, timbered ? PLASTER : WALL);
  // The roof ridge runs back from the street, so the gable end faces +z.
  g.push().at(x, y + h, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.06, w * 0.62, w + 0.08, SLATE).pop();
  const f = z + d / 2 + 0.008;
  if (timbered) {
    g.box(x, y + h * 0.5, f, w, 0.035, 0.012, TIMBER);
    for (const dx of [-w / 2 + 0.02, 0, w / 2 - 0.02]) g.box(dx + x, y, f, 0.035, h, 0.012, TIMBER);
  }
  g.box(x - w * 0.2, y, f + 0.004, 0.11, 0.22, 0.012, DARK);
  g.box(x + w * 0.2, y + h * 0.58, f + 0.004, 0.09, 0.11, 0.012, DARK);
  g.box(x + w / 2 + 0.008, y + h * 0.5, z, 0.012, 0.11, 0.09, DARK);
  // A chimney on the side the camera sees.
  g.box(x + w * 0.28, y + h + w * 0.2, z - d * 0.2, 0.09, w * 0.42, 0.09, WALL_DARK);
}

/** A sheep of the salt meadows: a woolly block on four dark legs. */
function sheep(g: Geo, x: number, y: number, z: number, turn: number): void {
  g.push().at(x, y, z).rotY(turn);
  for (const [dx, dz] of [[-0.05, -0.07], [0.05, -0.07], [-0.05, 0.07], [0.05, 0.07]] as const) g.box(dx, 0, dz, 0.03, 0.07, 0.03, DARK);
  g.box(0, 0.06, 0, 0.16, 0.13, 0.24, WOOL).box(0, 0.13, 0.15, 0.09, 0.1, 0.1, DARK);
  g.pop();
}

/** A clinker fishing boat, bow along +x: used afloat with a mast and, tipped on its bilge, on the sands. */
function hull(g: Geo, len: number): void {
  const wood = mixHex(SLATE, SAND, 0.25),
    trim = PLASTER;
  g.box(0, 0, 0, len * 0.7, 0.16, 0.36, wood, true);
  g.box(len * 0.42, 0.03, 0, len * 0.18, 0.14, 0.26, wood, true).box(len * 0.52, 0.07, 0, len * 0.1, 0.12, 0.14, wood, true);
  g.box(-len * 0.4, 0.02, 0, len * 0.12, 0.15, 0.3, wood, true);
  g.box(0, 0.16, 0.17, len * 0.72, 0.03, 0.03, trim).box(0, 0.16, -0.17, len * 0.72, 0.03, 0.03, trim);
  g.box(-0.05, 0.1, 0, 0.06, 0.05, 0.34, trim);
}

const scenery: WorldArt['scenery'] = {
  /**
   * The sands. Every tile the tide reaches wears a damp wash and ripple marks, so flood ground is told from dry
   * ground by its pattern as well as its colour; the low causeway keeps the road's own tone and gets a row of
   * setts down each edge.
   */
  flats(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      if (!t.tide) continue;
      const y = t.y + 0.006,
        seed = t.x * 31 + t.z * 17;
      if (isPath(t)) {
        // Worn setts showing through the sand along the causeway's edges, short of the corners.
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (isPath(MAP.tile(t.x + dx, t.z + dz))) continue;
          for (const s of [-0.3, 0, 0.3])
            g.box(t.x + dx * 0.44 + (dx ? 0 : s), y - 0.004, t.z + dz * 0.44 + (dz ? 0 : s), dx ? 0.07 : 0.2, 0.008, dz ? 0.07 : 0.2, shiftHex(pal.path, -0.07));
        }
        continue;
      }
      g.quad([t.x - 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], (t.x + t.z) % 2 ? SAND : shiftHex(SAND, -0.022), true);
      // The shade of the mount's wall where it stands behind this tile (the wash would otherwise hide the stage's own).
      if ((MAP.tile(t.x, t.z - 1)?.y ?? 0) - t.y >= 0.45)
        g.quad([t.x - 0.5, y + 0.002, t.z - 0.34], [t.x + 0.5, y + 0.002, t.z - 0.34], [t.x + 0.5, y + 0.002, t.z - 0.5], [t.x - 0.5, y + 0.002, t.z - 0.5], shiftHex(SAND, -0.08), true);
      if ((MAP.tile(t.x - 1, t.z)?.y ?? 0) - t.y >= 0.45)
        g.quad([t.x - 0.5, y + 0.002, t.z + 0.5], [t.x - 0.34, y + 0.002, t.z + 0.5], [t.x - 0.34, y + 0.002, t.z - 0.5], [t.x - 0.5, y + 0.002, t.z - 0.5], shiftHex(SAND, -0.08), true);
      // Ripple marks: three short bars across the tile, all lying the way the ebb runs.
      for (let i = 0; i < 3; i++) {
        const len = 0.26 + rnd(seed + i) * 0.22;
        g.push()
          .at(t.x - 0.22 + rnd(seed + i * 5) * 0.44, y + 0.003, t.z - 0.3 + i * 0.3)
          .rotY(0.5 + (rnd(seed + i * 9) - 0.5) * 0.3)
          .box(0, 0, 0, len, 0.004, 0.035, WET)
          .box(len * 0.2, 0, 0.07, len * 0.5, 0.004, 0.025, shiftHex(SAND, 0.045))
          .pop();
      }
    }
  },

  /**
   * The mount's two walls, dressed on the faces the camera sees: the rampart with a string course, corbels and
   * arrow loops, the abbey terrace with a buttress on every bay, and a dark band of weed where either stands in
   * the sea. Nothing is put on a face that a stair climbs.
   */
  ramparts(g) {
    for (const t of MAP.tiles) {
      if (isWater(t) || t.y < 0.9) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz),
          sea = isWater(nb),
          lo = sea ? WATER_Y : nb!.y,
          h = t.y - lo;
        if (h < 0.9 || (isPath(t) && isPath(nb))) continue;
        const side = dx === 1,
          fx = t.x + dx * 0.5,
          fz = t.z + dz * 0.5,
          seed = t.x * 13 + t.z * 29 + dx;
        const band = (y: number, hh: number, out: number, hex: string): void => {
          if (side) g.box(fx + out / 2, y, fz, out, hh, 1, hex);
          else g.box(fx, y, fz + out / 2, 1, hh, out, hex);
        };
        band(t.y - 0.2, 0.05, 0.035, shiftHex(WALL, 0.03));
        if (sea) band(lo, 0.2, 0.012, mixHex(GRANITE, MOSS, 0.55));
        if (t.y > 1.5) {
          // The terrace: tall buttresses, and a lancet between them where there is room.
          if (side) buttress(g, fx, lo, fz, h - 0.24, true);
          else buttress(g, fx, lo, fz, h - 0.24);
          if (rnd(seed) > 0.45) {
            if (side) lancet(g, fx + 0.008, lo + h * 0.4, fz + 0.32, 0.8, true);
            else lancet(g, fx + 0.32, lo + h * 0.4, fz + 0.008, 0.8);
          }
        } else {
          // The rampart: three corbels under the walk and an arrow loop.
          for (const s of [-0.32, 0, 0.32]) {
            if (side) g.box(fx + 0.03, t.y - 0.13, fz + s, 0.06, 0.09, 0.1, WALL_DARK);
            else g.box(fx + s, t.y - 0.13, fz + 0.03, 0.1, 0.09, 0.06, WALL_DARK);
          }
          if (side) g.box(fx + 0.006, lo + h * 0.42, fz + (rnd(seed) - 0.5) * 0.4, 0.012, 0.2, 0.04, DARK);
          else g.box(fx + (rnd(seed) - 0.5) * 0.4, lo + h * 0.42, fz + 0.006, 0.04, 0.2, 0.012, DARK);
        }
      }
    }
  },

  /** A granite skerry on every reef tile: a few leaning slabs, green where the tide leaves them. */
  skerries(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      const seed = x * 7 + z * 11;
      g.push().at(x, WATER_Y, z).rotY(rnd(seed) * 3);
      g.pyramid(-0.08, -0.05, 0, 0.56, 0.4 + rnd(seed + 1) * 0.16, 0.44, GRANITE);
      g.pyramid(0.2, -0.05, 0.12, 0.34, 0.26, 0.3, shiftHex(GRANITE, -0.05));
      g.box(-0.16, -0.05, 0.16, 0.3, 0.14, 0.24, GRANITE, false, MOSS);
      g.disc(0, 0.012, 0, 0.5, FOAM, 12, 0.42);
      g.pop();
    }
  },

  // The abbey's north range along the very back: a long hall on tall buttresses under one slate roof, with a
  // stair turret at its west end.
  range(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 8,
      x0 = it.x - n / 2 + 0.06,
      x1 = it.x + n / 2 - 0.06;
    g.box(it.x, y, it.z, x1 - x0, 1.0, 0.8, WALL);
    g.roof(it.x, y + 1.0, it.z, x1 - x0 + 0.1, 0.42, 0.9, SLATE);
    g.box(it.x, y + 0.94, it.z + 0.4, x1 - x0, 0.06, 0.05, shiftHex(WALL, 0.04));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      buttress(g, x0 + (i * (x1 - x0)) / n + 0.1, y, it.z + 0.4, 0.9);
      lancet(g, x, y + 0.42, it.z + 0.408, 1.25);
    }
    buttress(g, x1, y + 0.05, it.z, 0.9, true);
    lancet(g, x1 + 0.008, y + 0.5, it.z, 1.2, true);
    // The turret. Its cap is where a weathervane may stand.
    g.cyl(x0 + 0.1, y, it.z, 0.2, 0.18, 1.15, WALL_DARK, 8);
    g.cone(x0 + 0.1, y + 1.15, it.z, 0.26, 0.38, SLATE, 8);
  },

  // The church west of Her: a nave under a steep roof, buttressed, with a plain gabled west front.
  nave(g, it) {
    const y = groundAt(it.x, it.z),
      x0 = it.x - 1.42,
      x1 = it.x + 1.46,
      cx = (x0 + x1) / 2,
      z = 2.42;
    g.box(cx, y, z, x1 - x0, 0.92, 1.2, WALL);
    g.roof(cx, y + 0.92, z, x1 - x0 + 0.04, 0.5, 1.3, SLATE);
    // A lean-to aisle along the side the camera sees.
    g.box(cx, y, z + 0.76, x1 - x0, 0.5, 0.32, WALL);
    g.quad([x0, y + 0.5, z + 0.92], [x1, y + 0.5, z + 0.92], [x1, y + 0.7, z + 0.6], [x0, y + 0.7, z + 0.6], SLATE);
    for (let i = 0; i < 4; i++) {
      const x = x0 + 0.34 + i * 0.72;
      buttress(g, x - 0.36 + 0.1, y, z + 0.92, 0.5);
      lancet(g, x, y + 0.16, z + 0.928, 0.85);
      lancet(g, x, y + 0.62, z + 0.608, 0.7);
    }
  },

  // East of Her: the choir, taller and lighter than the nave, ringed with pinnacles, ending in a round apse.
  choir(g, it) {
    const y = groundAt(it.x, it.z),
      z = 2.42;
    // The transept arm behind Her joins the two.
    g.box(8, y, 2.1, 0.96, 1.0, 0.9, WALL);
    g.push().at(8, y + 1.0, 2.1).rotY(Math.PI / 2).roof(0, 0, 0, 0.94, 0.42, 1.0, SLATE).pop();
    g.box(9.2, y, z, 1.3, 1.04, 1.1, WALL);
    g.roof(9.2, y + 1.04, z, 1.34, 0.46, 1.2, SLATE);
    g.cyl(9.92, y, z, 0.5, 0.5, 1.04, WALL, 10);
    g.cone(9.92, y + 1.04, z, 0.56, 0.64, SLATE, 10);
    for (let i = 0; i < 3; i++) {
      const x = 8.72 + i * 0.44;
      lancet(g, x, y + 0.34, z + 0.558, 1.5);
      // Flying buttresses: a pier standing clear of the wall and a sloped strut back to it.
      g.box(x + 0.22, y, z + 0.82, 0.1, 0.72, 0.12, WALL_DARK);
      pinnacle(g, x + 0.22, y + 0.72, z + 0.82, 0.8);
      g.push().at(x + 0.22, y + 0.74, z + 0.68).rotX(-0.6).box(0, 0, 0, 0.06, 0.05, 0.3, WALL_DARK).pop();
    }
    for (let i = 0; i < 4; i++) {
      const a = -0.5 + i * 0.5;
      pinnacle(g, 9.92 + Math.cos(a) * 0.52, y + 1.0, z + Math.sin(a) * 0.52, 0.7);
    }
  },

  // The cloister garth: a square of grass inside a low arcade of slender paired shafts.
  cloister(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.9, 0.04, 0.9, WALL, false, MOSS);
    for (let i = 0; i < 4; i++) {
      const u = -0.36 + i * 0.24;
      for (const [x, z] of [[it.x + u, it.z + 0.42], [it.x + 0.42, it.z + u]] as const) g.box(x, y + 0.04, z, 0.04, 0.26, 0.04, shiftHex(WALL, 0.05));
    }
    g.box(it.x, y + 0.3, it.z + 0.42, 0.92, 0.06, 0.1, WALL).box(it.x + 0.42, y + 0.3, it.z, 0.1, 0.06, 0.92, WALL);
    g.quad([it.x - 0.46, y + 0.36, it.z + 0.48], [it.x + 0.48, y + 0.36, it.z + 0.48], [it.x + 0.48, y + 0.46, it.z + 0.3], [it.x - 0.46, y + 0.46, it.z + 0.3], SLATE);
    g.quad([it.x + 0.48, y + 0.36, it.z + 0.48], [it.x + 0.48, y + 0.36, it.z - 0.46], [it.x + 0.3, y + 0.46, it.z - 0.46], [it.x + 0.3, y + 0.46, it.z + 0.3], SLATE);
  },

  // The terrace well: a stone ring under a little slate roof on two posts.
  well(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.2, 0.2, 0.18, WALL, 8, DARK);
    g.box(it.x - 0.2, y, it.z, 0.04, 0.5, 0.04, TIMBER).box(it.x + 0.2, y, it.z, 0.04, 0.5, 0.04, TIMBER);
    g.roof(it.x, y + 0.5, it.z, 0.56, 0.16, 0.34, SLATE);
    g.box(it.x, y + 0.4, it.z, 0.4, 0.03, 0.03, TIMBER).box(it.x + 0.04, y + 0.24, it.z, 0.012, 0.16, 0.012, DARK);
    // Pots of herbs beside it.
    g.cyl(it.x + 0.32, y, it.z + 0.3, 0.06, 0.08, 0.1, WALL_DARK, 6, MOSS).cyl(it.x - 0.3, y, it.z + 0.34, 0.05, 0.07, 0.09, WALL_DARK, 6, MOSS);
  },

  // The west tower of the ramparts: a round drum on corbels under a witch's-hat roof.
  tower(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.36, 0.34, 0.56, WALL, 10);
    g.cyl(it.x, y + 0.56, it.z, 0.34, 0.42, 0.1, WALL_DARK, 10);
    g.cyl(it.x, y + 0.66, it.z, 0.42, 0.42, 0.1, WALL, 10);
    g.cone(it.x, y + 0.76, it.z, 0.46, 0.74, SLATE, 10);
    for (const a of [0.2, 1.3]) g.push().at(it.x, y, it.z).rotY(a).box(0, 0.26, 0.352, 0.04, 0.18, 0.012, DARK).pop();
    // A door onto the rampart walk and a barrel beside it.
    g.box(it.x + 0.16, y, it.z + 0.325, 0.16, 0.3, 0.012, DARK);
    g.cyl(it.x - 0.3, y, it.z + 0.36, 0.08, 0.08, 0.16, TIMBER, 7, shiftHex(TIMBER, 0.08));
  },

  // Village houses under the terrace wall, none as tall as the wall behind them.
  houses(g, it) {
    const y = groundAt(it.x, it.z);
    if ((it.n ?? 1) === 1) {
      house(g, it.x - 0.26, y, it.z - 0.12, 0.42, 0.5, 0.56, true);
      house(g, it.x + 0.22, y, it.z - 0.16, 0.4, 0.38, 0.5, false);
      // A bench and a tub of flowers at the door.
      g.box(it.x - 0.1, y, it.z + 0.36, 0.3, 0.07, 0.08, TIMBER);
      g.cyl(it.x + 0.34, y, it.z + 0.3, 0.07, 0.09, 0.1, WALL_DARK, 6, MOSS);
    } else {
      house(g, it.x - 0.24, y, it.z - 0.16, 0.4, 0.4, 0.5, false);
      house(g, it.x + 0.24, y, it.z - 0.12, 0.42, 0.54, 0.56, true);
      // The inn's sign is over on the other street; here, washing on a line.
      g.box(it.x - 0.36, y, it.z + 0.34, 0.03, 0.34, 0.03, TIMBER).box(it.x + 0.1, y, it.z + 0.34, 0.03, 0.34, 0.03, TIMBER);
      g.box(it.x - 0.13, y + 0.32, it.z + 0.34, 0.46, 0.012, 0.012, DARK);
      g.box(it.x - 0.24, y + 0.2, it.z + 0.34, 0.1, 0.12, 0.012, FOAM).box(it.x - 0.06, y + 0.17, it.z + 0.34, 0.09, 0.15, 0.012, SEA);
    }
  },

  // A walled kitchen garden beside the street: rows of greens, a bean frame, one espaliered pear. All low.
  garden(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.84, 0.03, 0.84, shiftHex(SAND, -0.12), false, mixHex(MOSS, SAND, 0.5));
    g.box(it.x, y, it.z - 0.42, 0.9, 0.2, 0.07, WALL).box(it.x - 0.42, y, it.z, 0.07, 0.2, 0.9, WALL);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) g.dome(it.x - 0.2 + i * 0.22, y + 0.03, it.z - 0.22 + j * 0.17, 0.05, j % 2 ? MOSS : shiftHex(MOSS, 0.08), 5, 2, 0.9);
    for (const dx of [-0.08, 0.1, 0.28]) g.box(it.x + dx, y, it.z - 0.36, 0.02, 0.36, 0.02, TIMBER);
    g.box(it.x + 0.1, y + 0.2, it.z - 0.355, 0.42, 0.02, 0.02, TIMBER).box(it.x + 0.1, y + 0.32, it.z - 0.355, 0.42, 0.02, 0.02, TIMBER);
    for (const [dx, dy] of [[-0.04, 0.24], [0.16, 0.3], [0.26, 0.2], [0.02, 0.12]] as const) g.box(it.x + dx, y + dy, it.z - 0.34, 0.07, 0.06, 0.02, MOSS);
  },

  // The inn on the rampart street: a low timbered house with a hanging sign. Its ridge is where a vane may stand.
  inn(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z - 0.06, 0.7, 0.42, 0.56, PLASTER);
    g.roof(it.x, y + 0.42, it.z - 0.06, 0.78, 0.38, 0.66, SLATE);
    const f = it.z + 0.228;
    g.box(it.x, y + 0.2, f, 0.7, 0.035, 0.012, TIMBER);
    for (const dx of [-0.33, -0.11, 0.11, 0.33]) g.box(it.x + dx, y, f, 0.035, 0.42, 0.012, TIMBER);
    g.box(it.x - 0.22, y, f + 0.004, 0.12, 0.2, 0.012, DARK).box(it.x + 0.2, y + 0.24, f + 0.004, 0.12, 0.1, 0.012, DARK);
    // The sign: a plain board with a gilt scallop, on an iron bracket.
    g.box(it.x + 0.4, y + 0.4, it.z + 0.1, 0.012, 0.012, 0.3, DARK);
    g.box(it.x + 0.4, y + 0.26, it.z + 0.2, 0.012, 0.13, 0.13, SLATE).box(it.x + 0.408, y + 0.3, it.z + 0.2, 0.012, 0.05, 0.06, GILT);
    g.box(it.x + 0.2, y + 0.6, it.z - 0.2, 0.09, 0.3, 0.09, WALL_DARK);
    // Two barrels and a bench.
    g.cyl(it.x - 0.36, y, it.z + 0.36, 0.07, 0.07, 0.15, TIMBER, 7, shiftHex(TIMBER, 0.08));
    g.box(it.x + 0.1, y, it.z + 0.36, 0.3, 0.07, 0.08, TIMBER);
  },

  // A tide gauge: a tall post banded in three, with a cross-board at the height the sea will reach. The float
  // that climbs it is the animator's.
  gauge(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.1, 0.07, 0.05, GRANITE, 6);
    for (let i = 0; i < 6; i++) g.box(it.x, y + 0.05 + i * 0.15, it.z, 0.05, 0.15, 0.05, i % 2 ? FOAM : SLATE);
    g.box(it.x, y + 0.42, it.z, 0.3, 0.035, 0.03, SLATE);
    g.pyramid(it.x, y + 0.95, it.z, 0.09, 0.1, 0.09, GILT);
  },

  // A boat left on the sands by the ebb, heeled over on its bilge, with its anchor laid out.
  beached(g, it) {
    const y = groundAt(it.x, it.z);
    g.push().at(it.x, y + 0.03, it.z).rotY(it.rot).rotX(0.32).scale(it.scale * 0.62);
    hull(g, 1.3);
    g.pop();
    g.push().at(it.x, y, it.z).rotY(it.rot);
    g.box(0.36, 0.006, 0.34, 0.03, 0.012, 0.3, DARK).box(0.36, 0.006, 0.5, 0.14, 0.02, 0.03, DARK);
    g.pop();
  },

  // Salt meadow: tufts of sea grass with two sheep on it. (A third, in some bays, has been reading about divers.)
  meadow(g, it) {
    const y = groundAt(it.x, it.z),
      k = it.scale;
    g.push().at(it.x, y + 0.008, it.z);
    g.disc(0, 0, 0, 0.44 * k, mixHex(MOSS, SAND, 0.35), 9);
    g.disc(0.12, 0.002, -0.1, 0.26 * k, MOSS, 8);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + it.x,
        r = (0.14 + rnd(i + it.x * 3) * 0.26) * k;
      g.cone(Math.cos(a) * r, 0, Math.sin(a) * r, 0.035, 0.09 + rnd(i * 5) * 0.06, shiftHex(MOSS, rnd(i) * 0.1 - 0.03), 4);
    }
    g.pop();
    sheep(g, it.x - 0.3 * k, y, it.z - 0.28 * k, 0.9);
    sheep(g, it.x + 0.1 * k, y, it.z - 0.3 * k, -0.4);
  },

  // Mussel stakes: two rows of short dark posts, a few wearing a collar of shells.
  stakes(g, it) {
    const y = groundAt(it.x, it.z);
    g.push().at(it.x, y, it.z).rotY(it.rot);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 6; i++) {
        const h = (0.2 + rnd(i + r * 9 + it.x) * 0.1) * it.scale;
        g.box(-0.36 + i * 0.145, 0, -0.1 + r * 0.22, 0.045, h, 0.045, TIMBER);
        if ((i + r) % 2) g.box(-0.36 + i * 0.145, h * 0.35, -0.1 + r * 0.22, 0.065, h * 0.3, 0.065, DARK);
      }
    g.pop();
  },

  // A fishing boat riding at anchor in the bay: one mast, one tan lugsail furled to its yard.
  boat(g, it) {
    g.push().at(it.x, WATER_Y - 0.02, it.z).rotY(it.rot).scale(it.scale * 0.8);
    hull(g, 1.5);
    g.box(0.1, 0.1, 0, 0.045, 0.95, 0.045, TIMBER);
    g.push().at(0.1, 0.86, 0).rotZ(0.16).box(0, 0, 0, 0.9, 0.035, 0.035, TIMBER).box(0, -0.07, 0, 0.8, 0.08, 0.07, shiftHex(SAND, -0.05)).pop();
    g.box(0.1, 1.05, 0, 0.012, 0.012, 0.012, DARK).box(0.19, 1.0, 0, 0.16, 0.07, 0.01, GILT);
    g.pop();
  },
};

// The one stone bridge: the rampart walk carried over the harbour mouth. The deck is a bare strip of road. What
// makes it a bridge is under and beside it: two arch ribs springing from the walls at either end, thin at the
// crown, with nothing between them and the water, and a row of corbels along each edge.
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length;
  const first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    dir = u1 >= u0 ? 1 : -1,
    c = ax ? first.z : first.x;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.1, 0, 1, 0.1, 1, WALL, pal.path);
  const yAt = (f: number): number => first.y + (last.y - first.y) * Math.min(1, Math.max(0, (f * n - 0.5) / Math.max(1, n - 1)));
  const start = u0 - dir * 0.5,
    rise = Math.min(0.72, first.y - WATER_Y - 0.25),
    K = 7 * n;
  for (const sd of [-0.43, 0.43]) {
    for (let k = 0; k < K; k++) {
      const f = (k + 0.5) / K,
        drop = rise * (2 * f - 1) ** 2;
      put(start + dir * f * n, yAt(f) - 0.22 - drop, sd, n / K + 0.012, 0.12, 0.14, k % 2 ? WALL_DARK : WALL);
    }
    // The keystone and the corbels under the deck's edge.
    put(start + dir * n * 0.5, yAt(0.5) - 0.26, sd, 0.12, 0.16, 0.16, shiftHex(WALL, 0.04));
    for (let j = 0; j < 2 * n; j++) put(start + dir * (j + 0.5) * 0.5, yAt((j + 0.5) / (2 * n)) - 0.16, sd * 1.14, 0.1, 0.06, 0.06, WALL_DARK);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the abbey's crossing tower and its spire. A buttressed square tower with tall lancets, a belfry stage with
 * louvred openings and a pinnacle at every corner, then the long slate spire with its lucarnes and bands, and a
 * gilt finial at the tip that the animator keeps alight. The tallest thing in the bay by a long way.
 */
function monument(g: Geo, pal: Palette): void {
  g.push().scale(HER);
  // A stepped plinth.
  g.box(0, 0, 0, 0.98, 0.1, 0.98, WALL_DARK).box(0, 0.1, 0, 0.9, 0.06, 0.9, WALL);
  // The tower: two tall lancets a face, with a buttress on every corner.
  g.box(0, 0.16, 0, 0.78, 1.0, 0.78, WALL);
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    for (const dx of [-0.16, 0.16]) {
      lancet(g, dx, 0.42, 0.392, 2.2);
      g.box(dx, 0.4, 0.396, 0.24, 0.025, 0.012, shiftHex(WALL, 0.05));
    }
    g.box(0, 0.24, 0.392, 0.16, 0.2, 0.012, DARK).pyramid(0, 0.44, 0.392, 0.16, 0.1, 0.012, DARK);
    for (const s of [-1, 1]) {
      g.box(s * 0.37, 0.16, 0.42, 0.16, 0.7, 0.12, WALL_DARK).box(s * 0.37, 0.86, 0.4, 0.13, 0.22, 0.08, WALL_DARK);
      g.pyramid(s * 0.37, 1.08, 0.4, 0.13, 0.1, 0.08, WALL_DARK);
    }
    // String course and a row of small blind arches under it.
    g.box(0, 1.1, 0.39, 0.82, 0.05, 0.03, shiftHex(WALL, 0.05));
    for (let i = 0; i < 5; i++) g.box(-0.28 + i * 0.14, 0.98, 0.394, 0.07, 0.09, 0.012, WALL_DARK);
    g.pop();
  }
  g.box(0, 1.16, 0, 0.86, 0.06, 0.86, shiftHex(WALL, 0.05));
  // The belfry: paired louvred openings under a gilt band.
  g.box(0, 1.22, 0, 0.64, 0.62, 0.64, WALL);
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    for (const dx of [-0.14, 0.14]) {
      lancet(g, dx, 1.3, 0.322, 1.6);
      for (let i = 0; i < 4; i++) g.box(dx, 1.33 + i * 0.085, 0.33, 0.13, 0.02, 0.014, SLATE);
    }
    g.box(0, 1.76, 0.322, 0.66, 0.035, 0.014, GILT);
    g.pop();
  }
  // The parapet, a tall pinnacle on each corner and a gablet between them.
  g.box(0, 1.84, 0, 0.74, 0.07, 0.74, shiftHex(WALL, 0.05));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    g.box(sx * 0.32, 1.91, sz * 0.32, 0.11, 0.26, 0.11, WALL);
    g.pyramid(sx * 0.32, 2.17, sz * 0.32, 0.13, 0.34, 0.13, SLATE);
    g.box(sx * 0.32, 2.5, sz * 0.32, 0.02, 0.06, 0.02, GILT);
  }
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    g.box(0, 1.91, 0.34, 0.2, 0.1, 0.05, WALL).pyramid(0, 2.01, 0.34, 0.2, 0.16, 0.05, WALL);
    g.pop();
  }
  // The spire: eight-sided, banded twice, with a lucarne low on each face the camera sees.
  g.push().at(0, 1.91, 0).rotY(Math.PI / 8);
  g.cyl(0, 0, 0, 0.33, 0.33, 0.05, SLATE, 8);
  g.cyl(0, 0.05, 0, 0.31, 0.025, 1.3, SLATE, 8, pal.accent);
  g.pop();
  for (const [y, r] of [[2.34, 0.225], [2.76, 0.135]] as const) g.push().at(0, y, 0).rotY(Math.PI / 8).cyl(0, 0, 0, r, r - 0.01, 0.03, shiftHex(SLATE, 0.1), 8).pop();
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    g.box(0, 2.02, 0.26, 0.1, 0.12, 0.08, WALL).pyramid(0, 2.14, 0.26, 0.13, 0.13, 0.1, SLATE);
    g.box(0, 2.04, 0.302, 0.045, 0.08, 0.008, DARK);
    g.pop();
  }
  // The finial: a gilt collar, a ball and a long point. Nothing stands on it.
  g.cyl(0, 3.2, 0, 0.05, 0.035, 0.04, GILT, 8);
  g.sphere(0, 3.29, 0, 0.055, GILT, 8);
  g.box(0, 3.33, 0, 0.018, 0.2, 0.018, GILT);
  g.pop();
}

// ───────────────────────────── the living bay ─────────────────────────────

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;

  // The flood: one sheet of shallow water per tide tile, lying in wait under the sand until the sea comes in.
  // Each tile knows how far it is from open water, and the tide reaches the nearest first.
  const tideTiles = map.tiles.filter((t) => t.tide);
  const reach = new Map<Tile, number>();
  let rim = tideTiles.filter((t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isWater(map.tile(t.x + dx!, t.z + dz!))));
  for (let d = 0; rim.length; d++) {
    const next: Tile[] = [];
    for (const t of rim) {
      if (reach.has(t)) continue;
      reach.set(t, d);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nb = map.tile(t.x + dx, t.z + dz);
        if (nb?.tide && !reach.has(nb)) next.push(nb);
      }
    }
    rim = next;
  }
  const far = Math.max(1, ...reach.values());
  // Two pale wavelets and a fleck of foam on every sheet: a shape, so that flooded ground is not told by colour
  // alone. Over the causeway the sheet is thinner, and the road goes on showing through the water.
  const lap = mixHex(SEA, FOAM, 0.62);
  const sheet = (road: boolean): THREE.InstancedMesh => {
    const fg = new Geo();
    fg.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], SEA, true);
    for (const [x, z, len] of [[-0.12, -0.22, 0.4], [0.12, 0.24, 0.32]] as const)
      fg.box(x, 0.003, z, len, 0.003, 0.03, lap).box(x - len * 0.34, 0.003, z + 0.05, len * 0.3, 0.003, 0.026, lap).box(x + len * 0.34, 0.003, z + 0.05, len * 0.3, 0.003, 0.026, lap);
    fg.disc(0.3, 0.004, -0.3, 0.04, FOAM, 6);
    const m = new THREE.InstancedMesh(
      fg.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: road ? 0.5 : 0.84, depthWrite: false }),
      Math.max(1, tideTiles.length),
    );
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = 2;
    group.add(m);
    return m;
  };
  const flood = sheet(false),
    ford = sheet(true);

  // The floats on the tide gauges: a gilt collar on each post that the sea lifts to the cross-board.
  const gauges = def.map.scenery.filter((s) => s.type === 'gauge');
  const cg = new Geo();
  cg.cyl(0, 0, 0, 0.11, 0.11, 0.07, GILT, 8).cyl(0, 0.07, 0, 0.08, 0.05, 0.03, shiftHex(GILT, -0.1), 8);
  const floats = new THREE.InstancedMesh(cg.build(), flatMaterial(), Math.max(1, gauges.length));
  floats.count = gauges.length;
  floats.frustumCulled = false;
  group.add(floats);

  // Her finial: a small warm glow that breathes, and brightens while the tide is on its way in.
  const mon = map.monument;
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.4, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glowMat);
  glow.position.set(mon.x, mon.y + TIP_Y * HER, mon.z);
  group.add(glow);

  // Gulls: three of them on one slow wheel round the spire, each with its wings set.
  const bg = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + i * 0.4,
      r = 1.5 + i * 0.5;
    bg.push().at(Math.cos(a) * r, i * 0.34, Math.sin(a) * r).rotY(-a);
    bg.box(0, 0, 0, 0.07, 0.05, 0.2, FOAM).box(0, 0.01, 0.12, 0.03, 0.025, 0.06, GILT);
    for (const s of [-1, 1]) {
      bg.push().rotZ(s * 0.25).box(s * 0.14, 0.02, 0, 0.26, 0.015, 0.1, FOAM).box(s * 0.3, 0.02, -0.01, 0.1, 0.015, 0.07, SLATE).pop();
    }
    bg.pop();
  }
  const gulls = new THREE.Mesh(bg.build(), flatMaterial());
  gulls.position.set(mon.x + 0.6, mon.y + 2.9, mon.z + 0.8);
  if (calm) gulls.rotation.y = 0.8;
  group.add(gulls);

  const dummy = new THREE.Object3D();
  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    // The view's own sea follows the simulation's, eased, so that a tide cut short by the end of a wave drains away
    // instead of vanishing.
    const want = tideLevel(sim);
    level += (want - level) * (calm ? 1 : Math.min(1, dt * 3.2));
    if (Math.abs(want - level) < 0.002) level = want;

    // ── the flood over the sands ──
    if (level > 0.004) {
      const front = level * (far + 2.2);
      let n = 0,
        r = 0;
      for (const t of tideTiles) {
        const k = ease(Math.min(1, Math.max(0, front - (reach.get(t) ?? far)) / 1.6));
        if (k <= 0.01) continue;
        const bob = calm ? 0 : Math.sin(time * 1.1 + t.x * 0.9 + t.z * 1.3) * 0.006;
        dummy.position.set(t.x, t.y + 0.02 + 0.05 * k + bob, t.z);
        dummy.rotation.set(0, ((t.x * 7 + t.z * 3) % 4) * (Math.PI / 2), 0);
        dummy.scale.set(0.35 + 0.65 * k, 1, 0.35 + 0.65 * k);
        dummy.updateMatrix();
        if (isPath(t)) ford.setMatrixAt(r++, dummy.matrix);
        else flood.setMatrixAt(n++, dummy.matrix);
      }
      flood.count = n;
      ford.count = r;
      flood.instanceMatrix.needsUpdate = true;
      ford.instanceMatrix.needsUpdate = true;
    } else if (flood.count || ford.count) flood.count = ford.count = 0;

    // ── the gauges ──
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    gauges.forEach((it, i) => {
      dummy.position.set(it.x, groundAt(it.x, it.z) + 0.06 + 0.3 * ease(level), it.z);
      dummy.updateMatrix();
      floats.setMatrixAt(i, dummy.matrix);
    });
    floats.instanceMatrix.needsUpdate = true;

    // ── Her finial ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.9);
    const rising = want > 0 && want < 1 ? 1 : 0;
    glowMat.opacity = 0.22 + 0.16 * pulse + 0.25 * rising * (calm ? 1 : 0.5 + 0.5 * Math.sin(time * 4));
    glow.scale.setScalar(0.9 + 0.14 * pulse + 0.3 * rising);

    // ── gulls ──
    if (!calm) {
      gulls.rotation.y = time * 0.11;
      gulls.position.y = mon.y + 2.9 + Math.sin(time * 0.4) * 0.12;
    }
  };
}

// ───────────────────────────── the sky ─────────────────────────────

const HORIZON = 'calc(var(--foot, 90px) + 12vmin)';

export const saintmichel: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Sandhopper: a small sea-green leaper with stalk eyes.
    runner: { body: '#5E8C86', trim: DARK, prop: SAND, head: -1, features: ['stalks', 'tail'] },
    // Brine Man-at-Arms: a drowned foot soldier in a kettle hat, slate coat, gills at the collar.
    soldier: { body: SLATE, trim: GRANITE, prop: FOAM, head: 2, features: ['gills', 'eyes'], pale: '#CFF3EA' },
    // Pavise Limpet: its shell is a standing shield as tall as itself.
    shieldbearer: { body: '#4E6E78', trim: PLASTER, prop: GRANITE, head: -1, features: ['shell', 'eyes'], slab: true },
    // Spout Gargoyle: a granite rain-spout that has let go of the roof.
    flyer: { body: '#777C84', trim: MOSS, prop: DARK, head: -1, features: ['horns', 'snout'] },
    // Wrack Hulk: a walking heap of bladderwrack with a crab's claws somewhere inside it.
    brute: { body: '#4F6B43', trim: DARK, prop: SAND, head: -1, features: ['claws', 'eyes'], pale: '#E6DFA8' },
  },
  eggs: {
    // On one roof the weathervane is not a cock and not an arrow: it is a mackerel, facing the viewer side on.
    'saintmichel.vane': (g) => {
      g.box(0, -0.13, 0, 0.02, 0.15, 0.02, DARK);
      g.push().rotY(Math.PI / 4);
      g.box(0, 0.02, 0, 0.2, 0.08, 0.025, GILT).box(0.12, 0.035, 0, 0.06, 0.05, 0.025, GILT);
      g.push().at(-0.1, 0.06, 0).rotZ(Math.PI / 2).pyramid(0, 0, 0, 0.11, 0.08, 0.025, GILT).pop();
      g.box(0.1, 0.07, 0.014, 0.022, 0.022, 0.006, DARK).box(-0.02, 0.1, 0, 0.07, 0.03, 0.02, GILT);
      g.pop();
    },
    // A sheep that has heard about the tide and taken precautions: a brass diving helmet with one round window.
    'saintmichel.sheep': (g) => {
      g.push().rotY(Math.PI / 4);
      for (const [dx, dz] of [[-0.05, -0.07], [0.05, -0.07], [-0.05, 0.07], [0.05, 0.07]] as const) g.box(dx, 0, dz, 0.03, 0.07, 0.03, DARK);
      g.box(0, 0.06, 0, 0.16, 0.13, 0.24, WOOL);
      g.sphere(0, 0.2, 0.15, 0.085, GILT, 8);
      g.box(0, 0.165, 0.228, 0.07, 0.07, 0.012, DARK).box(0, 0.18, 0.232, 0.04, 0.04, 0.008, SEA);
      g.box(0, 0.28, 0.15, 0.03, 0.03, 0.03, GILT).box(0, 0.11, 0.15, 0.13, 0.03, 0.13, shiftHex(GILT, -0.1));
      g.pop();
    },
    // A bottle with a rolled note in it, corked, nodding against the rock.
    'saintmichel.bottle': (g) => {
      g.push().rotY(Math.PI / 4).rotZ(0.5);
      g.cyl(0, -0.02, 0, 0.055, 0.055, 0.17, MOSS, 7);
      g.cyl(0, 0.15, 0, 0.055, 0.025, 0.05, MOSS, 7).cyl(0, 0.2, 0, 0.025, 0.025, 0.05, MOSS, 7);
      g.cyl(0, 0.25, 0, 0.028, 0.028, 0.03, TIMBER, 6);
      g.box(0, 0.02, 0.05, 0.035, 0.11, 0.012, FOAM);
      g.pop();
    },
  },
  skyShapes: [
    // Far: a pale sun behind thin cloud, and the long low line of the mainland across the bay.
    { depth: 0, css: 'left:16%;top:11%;width:15vmin;height:15vmin;border-radius:50%;background:#FBF4E2;opacity:.75;box-shadow:0 0 9vmin 3vmin rgba(251,244,226,.45)' },
    {
      depth: 0,
      name: 'shore',
      css: `left:-9%;bottom:${HORIZON};width:118%;height:5vmin;background:linear-gradient(#9FB3B4,#B9C6BF);opacity:.5;clip-path:polygon(0 100%,0 62%,7% 50%,15% 58%,24% 34%,31% 48%,42% 40%,53% 60%,61% 44%,72% 52%,80% 30%,88% 50%,95% 42%,100% 56%,100% 100%)`,
    },
    // Mid: the far sea as a still band of light under the shore, and high streaks of cloud.
    { depth: 1, css: `left:-9%;bottom:calc(${HORIZON} - 7vmin);width:118%;height:7vmin;background:linear-gradient(rgba(111,156,164,.34),rgba(111,156,164,.1));` },
    {
      depth: 1,
      css: 'left:38%;top:7%;width:58%;height:5vmin;border-radius:50%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55) 30%,rgba(255,255,255,.4) 70%,transparent);filter:blur(4px)',
      motion: [{ kind: 'sway', period: 70, x: 3 }, { kind: 'breathe', period: 16, amount: 0.25 }],
    },
    {
      depth: 1,
      css: 'left:-4%;top:24%;width:46%;height:4vmin;border-radius:50%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45) 40%,transparent);filter:blur(4px)',
      motion: { kind: 'sway', period: 84, x: 4 },
    },
    // Near: two banks of cloud that cross the bay, one each way.
    {
      depth: 2,
      css: 'left:-30vw;top:15%;width:44vmin;height:9vmin;border-radius:5vmin;background:rgba(255,255,255,.62);box-shadow:9vmin 3vmin 0 -1.5vmin rgba(255,255,255,.5),-8vmin 2.5vmin 0 -2vmin rgba(255,255,255,.44)',
      motion: { kind: 'cross', period: 210 },
    },
    {
      depth: 2,
      css: 'left:60vw;top:33%;width:36vmin;height:7vmin;border-radius:4vmin;background:rgba(255,255,255,.5);box-shadow:7vmin 2.5vmin 0 -1.5vmin rgba(255,255,255,.4)',
      motion: { kind: 'cross', period: 260, x: -1 },
    },
    // Front: the swell coming in over the flats, three lines at three speeds.
    {
      depth: 3,
      css: `left:-34vmin;bottom:calc(${HORIZON} - 13vmin);width:calc(100% + 68vmin);height:1.6vmin;background:${swell('#F2F5EE')} 0 0/30vmin 1.6vmin repeat-x;opacity:.3`,
      motion: [{ kind: 'slide', period: 56, x: 30 }, { kind: 'bob', period: 9, y: 0.35 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:1.8vmin;background:${swell('#F2F5EE')} 0 0/36vmin 1.8vmin repeat-x;opacity:.26`,
      motion: [{ kind: 'slide', period: 48, x: -36 }, { kind: 'bob', period: 11, y: 0.45 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:4%;width:calc(100% + 68vmin);height:2vmin;background:${swell('#6F9CA4')} 0 0/42vmin 2vmin repeat-x;opacity:.22`,
      motion: [{ kind: 'slide', period: 40, x: 42 }, { kind: 'bob', period: 8, y: 0.5 }],
    },
  ],
  /** The Champion as a sergeant of the mount's garrison: kettle hat, slate surcoat, a tall pavise and a bill. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, GRANITE).box(0.1, 0, 0, 0.13, 0.42, 0.15, GRANITE);
    g.box(0, 0.42, 0, 0.46, 0.52, 0.28, SLATE);
    g.box(0, 0.42, 0, 0.48, 0.07, 0.3, GILT).box(0, 0.66, 0.146, 0.2, 0.025, 0.008, FOAM).box(0, 0.72, 0.146, 0.14, 0.025, 0.008, FOAM);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, GRANITE).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, GRANITE);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    g.cyl(0, 1.14, 0, 0.27, 0.2, 0.05, GRANITE, 10).dome(0, 1.18, 0, 0.17, GRANITE, 8, 2, 0.75);
    // The pavise on the left arm: a tall board with two wave lines, never a device.
    g.box(-0.36, 0.26, 0.16, 0.3, 0.7, 0.05, PLASTER).box(-0.36, 0.26, 0.19, 0.05, 0.7, 0.012, SLATE);
    g.box(-0.36, 0.7, 0.19, 0.22, 0.03, 0.012, SEA).box(-0.36, 0.62, 0.19, 0.22, 0.03, 0.012, SEA);
    // The bill: a long shaft, a hooked blade and a spike.
    g.box(0.36, 0.1, 0.1, 0.04, 1.5, 0.04, TIMBER);
    g.box(0.36, 1.36, 0.16, 0.03, 0.26, 0.14, FOAM).pyramid(0.36, 1.6, 0.1, 0.05, 0.2, 0.05, FOAM);
  },
  animate,
};
