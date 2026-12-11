import * as THREE from 'three';
import { HOISTS, halicarnassus as def } from '../../data/bonus/halicarnassus';
import type { Palette, SceneryItem } from '../../data/types';
import { hoistAtWork } from '../../sim/events/halicarnassus';
import { GameMap, type Tile } from '../../sim/map';
import { roofLion } from '../bosses/eavesLion';
import { marbleHorse } from '../bosses/looseTeam';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { lin } from '../fx/pool';
import { SOFT } from '../fx/shapes';
import { swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

/**
 * The Mausoleum at Halicarnassus: a hillside town above a round bay, in the clear light of a summer morning. The
 * hill is dry olive green and honey-coloured stone; the houses are whitewashed under terracotta; the bay is blue;
 * and the tomb on its terrace is the one thing made of new marble, so it is the whitest thing on the board as
 * well as the tallest. Gilt is kept for the chariot and a few small fittings. Wine is the colour the sculpture was
 * painted, so it belongs to whatever has come down off the tomb. Everything here is a tint of those six hues.
 *
 * The four horses on the roof are live (`animate`), because they are the boss: while the Loose Team is in the
 * street the chariot on the top stands empty of them. The three hoists' blocks are live too, since the stage
 * event moves them.
 */
const P = def.palette;
const C = P.colors;
const MARBLE = C.marble!, BAY = C.bay!, OLIVE = C.olive!, TERRACOTTA = C.terracotta!, GILT = C.gilt!, WINE = C.wine!;
const STONE = P.cliff, STONE_L = shiftHex(STONE, 0.06), STONE_D = shiftHex(STONE, -0.07);
/** Marble in shade, and the deep shade inside a colonnade. */
const MARBLE_D = mixHex(MARBLE, STONE, 0.3), CELLA = mixHex(MARBLE, WINE, 0.42);
/** Whitewash: warmer and a little duller than the tomb, so the houses never compete with it. */
const WASH = mixHex(MARBLE, STONE, 0.22), WASH_D = shiftHex(WASH, -0.06);
const LEAF = mixHex(OLIVE, MARBLE, 0.22), CYPRESS = shiftHex(mixHex(OLIVE, BAY, 0.3), -0.1), VINE = shiftHex(OLIVE, -0.03);
const WOOD = mixHex(TERRACOTTA, WINE, 0.5), TRUNK = mixHex(OLIVE, WINE, 0.5), ROPE = mixHex(STONE, WOOD, 0.45);
const DARK = mixHex(WINE, '#1E1A22', 0.6), FOAM = shiftHex(MARBLE, 0.02), DUST = mixHex(MARBLE, STONE, 0.4);
const CHALK = mixHex(TERRACOTTA, WINE, 0.25);

const MAP = new GameMap(def.map);
/** Where the stage draws the sea. */
const WATER_Y = -0.12;
/** Her: where the pedestal on the top of the roof stands, shared with the animator that puts the horses on it; she is drawn a little over life size. */
const ROOF_TOP = 3.455, TEAM = 0.5, HER = 1.15;
/** The theatre: the middle of its orchestra, the floor of its pit and the terrace its top row meets. */
const STAGE = { x: 17, z: 7.02, floor: 1.5, top: 2.5, orchestra: 0.72, rows: 8, row: 0.21 };
/** How high a hoist's block hangs over the road when it is at rest, and how tall each jib stands above its own ground. */
const HANG = 1.95, JIB = [1.95, 2.75, 2.75], BLOCK = 0.36;

type Builder = (g: Geo, item: SceneryItem, y: number, pal: Palette) => void;

/** Repeatable scatter: the town must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isSea = (t: Tile | undefined): boolean => !t || t.type === 'WATER' || t.type === 'VOID';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;

/** A mesh the animator may move every frame (static scenery never updates its matrix). */
function mover(g: Geo, material: THREE.Material = flatMaterial()): THREE.Mesh {
  return new THREE.Mesh(g.build(), material);
}

function olive(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.07 * k, 0.045 * k, 0.4 * k, TRUNK, 6);
  g.box(x + 0.06 * k, y + 0.22 * k, z, 0.045 * k, 0.2 * k, 0.045 * k, TRUNK);
  g.sphere(x, y + 0.6 * k, z, 0.28 * k, LEAF, 7);
  g.sphere(x + 0.2 * k, y + 0.5 * k, z + 0.1 * k, 0.18 * k, shiftHex(LEAF, -0.04), 6);
  g.sphere(x - 0.18 * k, y + 0.52 * k, z - 0.1 * k, 0.16 * k, LEAF, 6);
}

function cypress(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.04 * k, 0.04 * k, 0.16 * k, TRUNK, 5);
  g.cone(x, y + 0.12 * k, z, 0.17 * k, 0.7 * k, CYPRESS, 7);
  g.cone(x, y + 0.5 * k, z, 0.12 * k, 0.62 * k, shiftHex(CYPRESS, 0.03), 7);
}

function jar(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.cyl(x, y, z, 0.04 * k, 0.07 * k, 0.1 * k, TERRACOTTA, 6).cyl(x, y + 0.1 * k, z, 0.07 * k, 0.04 * k, 0.09 * k, TERRACOTTA, 6);
  g.cyl(x, y + 0.19 * k, z, 0.05 * k, 0.05 * k, 0.025 * k, shiftHex(TERRACOTTA, -0.08), 6);
}

/** A slender Ionic column: a square base, a shaft and a cap wider than both. */
function column(g: Geo, x: number, y: number, z: number, h: number, r: number, hex = MARBLE): void {
  g.box(x, y, z, r * 2.8, h * 0.05, r * 2.8, hex);
  g.cyl(x, y + h * 0.05, z, r, r * 0.84, h * 0.87, hex, 7);
  g.box(x, y + h * 0.92, z, r * 3.1, h * 0.08, r * 2.4, hex);
}

/** A block of quarried marble, square and unweathered, with a chalked setting-out line. */
function block(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0): void {
  g.push().at(x, y, z).rotY(turn);
  g.box(0, 0, 0, w, h, d, MARBLE_D, false, MARBLE).box(0, h, 0, w * 0.7, 0.006, 0.03, CHALK);
  g.pop();
}

/**
 * A whitewashed house of the town, never taller than the terrace wall behind it. 0: one room under a terracotta
 * gable; 1: flat-roofed, with an upper room, an awning and jars drying on the roof; 2: two rooms round a yard
 * with a vine over it.
 */
function house(g: Geo, x: number, y: number, z: number, k: number, n: number): void {
  const door = (dx: number, w = 0.13, h = 0.26): void => void g.box(x + dx * k, y, z + 0.331 * k, w * k, h * k, 0.012, BAY);
  if (n === 0) {
    g.box(x, y, z, 0.78 * k, 0.46 * k, 0.66 * k, WASH);
    g.roof(x, y + 0.46 * k, z, 0.86 * k, 0.2 * k, 0.74 * k, TERRACOTTA);
    door(0.16);
    g.box(x - 0.2 * k, y + 0.22 * k, z + 0.331 * k, 0.1 * k, 0.1 * k, 0.012, DARK);
    g.box(x + 0.391 * k, y + 0.22 * k, z, 0.012, 0.1 * k, 0.12 * k, DARK);
  } else if (n === 1) {
    g.box(x, y, z, 0.82 * k, 0.5 * k, 0.68 * k, WASH, false, WASH_D);
    for (const s of [-1, 1]) g.box(x, y + 0.5 * k, z + s * 0.32 * k, 0.82 * k, 0.05 * k, 0.04 * k, WASH);
    g.box(x + 0.39 * k, y + 0.5 * k, z, 0.04 * k, 0.05 * k, 0.68 * k, WASH);
    g.box(x - 0.2 * k, y + 0.5 * k, z - 0.12 * k, 0.38 * k, 0.3 * k, 0.36 * k, WASH, false, TERRACOTTA);
    door(-0.18);
    // The awning over the door, on two poles.
    g.quad([x - 0.36 * k, y + 0.3 * k, z + 0.56 * k], [x, y + 0.3 * k, z + 0.56 * k], [x, y + 0.4 * k, z + 0.34 * k], [x - 0.36 * k, y + 0.4 * k, z + 0.34 * k], WINE);
    for (const dx of [-0.35, -0.01]) g.box(x + dx * k, y, z + 0.55 * k, 0.02 * k, 0.3 * k, 0.02 * k, WOOD);
    jar(g, x + 0.2 * k, y + 0.5 * k, z + 0.08 * k, k);
    jar(g, x + 0.28 * k, y + 0.5 * k, z - 0.14 * k, 0.8 * k);
    g.box(x + 0.411 * k, y + 0.24 * k, z - 0.1 * k, 0.012, 0.1 * k, 0.12 * k, DARK);
  } else {
    g.box(x - 0.18 * k, y, z - 0.04 * k, 0.46 * k, 0.56 * k, 0.6 * k, WASH, false, WASH_D);
    g.box(x - 0.18 * k, y + 0.56 * k, z - 0.04 * k, 0.5 * k, 0.04 * k, 0.64 * k, TERRACOTTA);
    g.box(x + 0.24 * k, y, z - 0.16 * k, 0.4 * k, 0.34 * k, 0.36 * k, WASH, false, WASH_D);
    // The yard wall and the vine over it.
    g.box(x + 0.24 * k, y, z + 0.24 * k, 0.4 * k, 0.16 * k, 0.05 * k, WASH_D);
    for (const dx of [0.06, 0.42]) g.box(x + dx * k, y, z + 0.22 * k, 0.025 * k, 0.4 * k, 0.025 * k, WOOD);
    g.box(x + 0.24 * k, y + 0.4 * k, z + 0.06 * k, 0.44 * k, 0.05 * k, 0.4 * k, VINE);
    g.box(x - 0.1 * k, y, z + 0.261 * k, 0.12 * k, 0.26 * k, 0.012, BAY);
    g.box(x - 0.24 * k, y + 0.34 * k, z + 0.261 * k, 0.09 * k, 0.09 * k, 0.012, DARK);
  }
}

/** A small open boat, bow along +x. */
function skiff(g: Geo, k: number, sail: boolean): void {
  g.box(0, 0, 0, 0.62 * k, 0.13 * k, 0.28 * k, WOOD, true, mixHex(WOOD, STONE, 0.4));
  g.box(0.38 * k, 0.02 * k, 0, 0.18 * k, 0.12 * k, 0.2 * k, WOOD, true).box(0.5 * k, 0.05 * k, 0, 0.1 * k, 0.12 * k, 0.1 * k, WOOD, true);
  g.box(-0.36 * k, 0.02 * k, 0, 0.12 * k, 0.12 * k, 0.22 * k, WOOD, true);
  g.box(0, 0.13 * k, 0, 0.66 * k, 0.025 * k, 0.3 * k, BAY, false, mixHex(WOOD, STONE, 0.4));
  if (sail) {
    g.box(0.04 * k, 0.13 * k, 0, 0.03 * k, 0.62 * k, 0.03 * k, WOOD);
    g.quad([0.06 * k, 0.72 * k, 0], [0.06 * k, 0.26 * k, 0], [0.4 * k, 0.26 * k, 0], [0.34 * k, 0.72 * k, 0], MARBLE);
    g.quad([0.06 * k, 0.72 * k, 0], [0.34 * k, 0.72 * k, 0], [0.4 * k, 0.26 * k, 0], [0.06 * k, 0.26 * k, 0], MARBLE);
  }
}

const scenery: Record<string, Builder> = {
  /**
   * The walls of the three terraces, the great terrace's marble facing and paving, the quay's waterline and the
   * three chalked landings, dressed from the map itself on the faces the camera sees. Nothing is put on a face
   * that a stair climbs.
   */
  terraces(g) {
    for (const t of MAP.tiles) {
      if (isSea(t)) continue;
      const great = t.y >= 3.4;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'VOID') continue;
        const sea = nb.type === 'WATER', lo = sea ? WATER_Y : nb.y, h = t.y - lo;
        if (h < 0.45 || (isRoad(t) && isRoad(nb))) continue;
        const side = dx === 1, fx = t.x + dx * 0.5, fz = t.z + dz * 0.5, seed = t.x * 13 + t.z * 29 + dx;
        const band = (y: number, hh: number, out: number, hex: string, along = 1, off = 0): void => {
          if (side) g.box(fx + out / 2, y, fz + off, out, hh, along, hex);
          else g.box(fx + off, y, fz + out / 2, along, hh, out, hex);
        };
        if (sea) {
          // The quay: a pale coping, and a band of weed where the harbour laps the stone.
          band(t.y - 0.07, 0.07, 0.03, STONE_L);
          band(lo, 0.14, 0.012, mixHex(STONE, OLIVE, 0.6));
          continue;
        }
        if (h < 0.9) continue;
        if (great) {
          // The great terrace is faced in marble between a plinth and a coping, with a blue fillet under the coping.
          band(lo + 0.14, h - 0.26, 0.02, MARBLE_D);
          band(lo, 0.14, 0.05, STONE_L);
          band(t.y - 0.12, 0.12, 0.05, MARBLE);
          band(t.y - 0.17, 0.035, 0.03, BAY);
          band(lo + 0.14, h - 0.31, 0.045, MARBLE, 0.12, -0.44);
        } else {
          // A town wall: a coping, a buttress at every joint, and here and there something growing over the edge.
          band(t.y - 0.07, 0.07, 0.035, STONE_L);
          band(lo, h - 0.07, 0.05, STONE_D, 0.14, -0.43);
          if (rnd(seed) > 0.66) band(t.y - 0.3 - rnd(seed + 1) * 0.12, 0.3 + rnd(seed + 1) * 0.12, 0.03, VINE, 0.3 + rnd(seed + 2) * 0.2, (rnd(seed + 3) - 0.5) * 0.3);
          else if (rnd(seed) < 0.16) band(lo, 0.3, 0.014, DARK, 0.16, 0.12);
        }
      }
      // Paving: marble round the tomb, stone on the mole. Build ground and the road keep the stage's own colours.
      if (t.type !== 'SCENERY') continue;
      const m = MAP.monument, y = t.y + 0.006;
      const pave = Math.max(Math.abs(t.x - m.x), Math.abs(t.z - m.z)) <= 1 ? MARBLE_D : t.y < 0.6 && t.x >= 21 ? STONE_L : null;
      if (!pave) continue;
      g.quad([t.x - 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], (t.x + t.z) % 2 ? pave : shiftHex(pave, -0.025), true);
    }
    // Where each hoist sets its block down: a square and a cross in the masons' red chalk, so the three landings
    // are known by a mark and not by a colour alone.
    for (const [x, z] of HOISTS.landings) {
      const y = groundAt(x, z) + 0.008;
      for (const s of [-1, 1]) g.box(x + s * 0.33, y, z, 0.04, 0.004, 0.7, CHALK).box(x, y, z + s * 0.33, 0.7, 0.004, 0.04, CHALK);
      for (const a of [-1, 1]) g.push().at(x, y, z).rotY((a * Math.PI) / 4).box(0, 0, 0, 0.74, 0.004, 0.035, CHALK).pop();
    }
  },

  /** The edge of the bay: a line of foam where the water meets stone, and the rubble at the feet of the mole and the point. */
  shore(g) {
    const y = WATER_Y + 0.008;
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER') continue;
      if (!isSea(MAP.tile(t.x, t.z - 1))) g.quad([t.x - 0.5, y, t.z - 0.42], [t.x + 0.5, y, t.z - 0.42], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], FOAM, true);
      if (!isSea(MAP.tile(t.x - 1, t.z))) g.quad([t.x - 0.5, y, t.z + 0.5], [t.x - 0.42, y, t.z + 0.5], [t.x - 0.42, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], FOAM, true);
    }
    for (const [i, [x, z]] of ([[20.5, 13.2], [20.62, 13.9], [21.3, 14.2], [4.7, 13.15], [4.3, 14.1], [5.1, 13.8], [18.7, 13.2]] as const).entries()) {
      g.push().at(x, WATER_Y - 0.04, z).rotY(rnd(i) * 3);
      g.box(0, 0, 0, 0.32 + rnd(i + 5) * 0.14, 0.2 + rnd(i + 9) * 0.12, 0.26, STONE_D, false, STONE).box(0.2, 0, 0.14, 0.2, 0.14, 0.18, STONE_D, false, STONE);
      g.disc(0, 0.05, 0, 0.4, FOAM, 10, 0.33);
      g.pop();
    }
  },

  /**
   * The theatre, cut into the slope: eight rows of marble seats in a little more than a half circle round the
   * orchestra, rising from the lower town to the terrace behind, with five stairways between the blocks of seats.
   * It opens to the south, over the road and the bay. Nothing here stands above the terrace at its back, so the
   * street behind the top row is never hidden.
   */
  theatre(g) {
    const { x: cx, z: cz, floor, top, orchestra, rows, row } = STAGE;
    const rise = (top - floor) / rows, outer = orchestra + 0.08 + rows * row;
    // The terrace's own ground carried round behind the top row, so the pit's square corners are filled.
    for (let ix = 0; ix < 20; ix++)
      for (let iz = 0; iz < 12; iz++) {
        const x = 14.5 + (ix + 0.5) * 0.25, z = 4.5 + (iz + 0.5) * 0.25, r = Math.hypot(x - cx, z - cz);
        if (r > outer - 0.06 && z < cz + 0.26 * r) g.box(x, floor, z, 0.25, top - floor, 0.25, STONE, false, (ix + iz) % 2 ? P.ground : shiftHex(P.ground, -0.02));
      }
    // The seats: each row a ring of short straight benches, a step higher than the one in front.
    const from = -0.26, to = Math.PI + 0.26;
    for (let i = 0; i < rows; i++) {
      const r = orchestra + 0.08 + (i + 0.5) * row, n = 9 + i * 2, h = rise * (i + 1);
      for (let s = 0; s < n; s++) {
        const a = from + ((s + 0.5) / n) * (to - from), len = (r + row / 2) * ((to - from) / n) + 0.02;
        g.push().at(cx + Math.cos(a) * r, floor, cz - Math.sin(a) * r).rotY(a);
        g.box(0, 0, 0, row + 0.01, h, len, MARBLE_D, false, i % 2 ? MARBLE : shiftHex(MARBLE, -0.03));
        g.pop();
      }
      // The stairways: a darker tread on every row, in line from the orchestra to the top.
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.1 + k * 0.2);
        g.push().at(cx + Math.cos(a) * r, floor + h, cz - Math.sin(a) * r).rotY(a).box(0, 0, 0, row + 0.012, 0.012, 0.1, STONE_D).pop();
      }
    }
    // The orchestra: beaten earth inside a marble kerb, and a round stone in the middle of it.
    g.disc(cx, floor + 0.008, cz, orchestra + 0.07, MARBLE, 20, orchestra - 0.02);
    g.disc(cx, floor + 0.007, cz, orchestra - 0.02, mixHex(P.path, STONE, 0.3), 20);
    g.cyl(cx, floor, cz, 0.12, 0.11, 0.07, MARBLE_D, 8, MARBLE);
    // The ends of the seats: a low marble pier each side, where the stage building would begin.
    for (const s of [-1, 1]) g.box(cx + s * (outer + 0.02), floor, cz + 0.3, 0.2, 0.34, 0.24, MARBLE_D, false, MARBLE);
  },

  /** The city wall along the ridge: `n` tiles of it, crenellated, in the hill's own stone. */
  wall(g, it, y) {
    const n = it.n ?? 12, z = it.z - 0.12;
    g.box(it.x, y, z, n, 0.62, 0.34, STONE, false, STONE_L);
    g.box(it.x, y + 0.5, z + 0.18, n, 0.05, 0.03, STONE_L);
    for (let i = 0; i < n * 2; i++) g.box(it.x - n / 2 + 0.25 + i * 0.5, y + 0.62, z + 0.1, 0.26, 0.14, 0.14, STONE);
    for (let i = 0; i < n; i += 2) g.box(it.x - n / 2 + 0.75 + i, y + 0.24, z + 0.171, 0.04, 0.16, 0.012, DARK);
  },
  /** A square tower of the wall. 1: the gate tower, with an arched gate. */
  wallTower(g, it, y) {
    const gate = it.n === 1, w = gate ? 0.9 : 0.72, h = gate ? 1.2 : 1.05, z = it.z - 0.06;
    g.box(it.x, y, z, w, h, 0.62, STONE, false, STONE_L);
    g.box(it.x, y + h - 0.16, z, w + 0.08, 0.05, 0.7, STONE_L);
    for (const sx of [-1, 0, 1]) g.box(it.x + sx * (w / 2 - 0.1), y + h, z + 0.24, 0.18, 0.13, 0.14, STONE);
    for (const sz of [-1, 0]) g.box(it.x + w / 2 - 0.07, y + h, z + sz * 0.2, 0.14, 0.13, 0.18, STONE);
    if (gate) {
      g.box(it.x, y, z + 0.311, 0.34, 0.4, 0.012, DARK).cyl(it.x, y + 0.4, z + 0.3, 0.17, 0.17, 0.02, DARK, 8);
      g.box(it.x, y + 0.76, z + 0.311, 0.05, 0.16, 0.012, DARK);
    } else g.box(it.x, y + 0.5, z + 0.311, 0.05, 0.2, 0.012, DARK);
    g.box(it.x + w / 2 + 0.001, y + 0.56, z, 0.012, 0.18, 0.05, DARK);
  },

  cypress(g, it, y) {
    cypress(g, it.x, y, it.z, it.scale);
  },
  olive(g, it, y) {
    olive(g, it.x, y, it.z, it.scale);
  },
  house(g, it, y) {
    house(g, it.x, y, it.z, it.scale, it.n ?? 0);
  },
  jars(g, it, y) {
    for (let i = 0; i < (it.n ?? 2); i++) jar(g, it.x + i * 0.2 - 0.1, y, it.z + (i % 2) * 0.12, 0.9 + (i % 2) * 0.2);
  },
  crates(g, it, y) {
    g.box(it.x - 0.14, y, it.z, 0.26, 0.2, 0.24, WOOD, false, shiftHex(WOOD, 0.08)).box(it.x + 0.16, y, it.z + 0.06, 0.22, 0.16, 0.2, WOOD, false, shiftHex(WOOD, 0.08));
    g.box(it.x - 0.1, y + 0.2, it.z - 0.02, 0.2, 0.16, 0.18, shiftHex(WOOD, 0.05));
    jar(g, it.x + 0.12, y, it.z - 0.22);
  },
  /** Fishing nets hung to dry between three poles, with cork floats along the top. */
  nets(g, it, y) {
    for (const dz of [-0.34, 0, 0.34]) g.box(it.x, y, it.z + dz, 0.03, 0.46, 0.03, WOOD);
    g.box(it.x, y + 0.14, it.z, 0.012, 0.28, 0.68, mixHex(STONE, BAY, 0.35));
    for (let i = 0; i < 5; i++) g.box(it.x, y + 0.42, it.z - 0.28 + i * 0.14, 0.04, 0.04, 0.05, TERRACOTTA);
  },
  /** A pergola with a vine over it and a bench beneath. */
  vines(g, it, y) {
    for (const [dx, dz] of [[-0.28, -0.24], [0.28, -0.24], [-0.28, 0.24], [0.28, 0.24]] as const) g.box(it.x + dx, y, it.z + dz, 0.03, 0.44, 0.03, WOOD);
    g.box(it.x, y + 0.44, it.z, 0.7, 0.06, 0.6, VINE).box(it.x + 0.1, y + 0.5, it.z - 0.06, 0.4, 0.04, 0.3, shiftHex(VINE, 0.05));
    g.box(it.x, y, it.z - 0.1, 0.36, 0.08, 0.1, STONE_L);
  },
  /** The upper market's fountain: a round basin with a marble post and a spout. */
  fountain(g, it, y) {
    g.cyl(it.x, y, it.z, 0.3, 0.28, 0.14, MARBLE_D, 10, BAY);
    g.cyl(it.x, y + 0.14, it.z, 0.3, 0.3, 0.02, MARBLE, 10, BAY);
    g.box(it.x, y, it.z, 0.1, 0.36, 0.1, MARBLE).pyramid(it.x, y + 0.36, it.z, 0.14, 0.08, 0.14, MARBLE_D);
    jar(g, it.x + 0.36, y, it.z + 0.26);
  },
  /** The stoa of the upper market: a back wall, a row of columns and a tiled roof sloping to the front. */
  stoa(g, it, y) {
    const n = it.n ?? 6, x0 = it.x - n / 2 + 0.06, x1 = it.x + n / 2 - 0.06, w = x1 - x0;
    g.box(it.x, y, it.z + 0.06, w, 0.05, 0.86, STONE_L);
    g.box(it.x, y + 0.05, it.z - 0.26, w, 0.72, 0.2, WASH);
    g.box(it.x, y + 0.05, it.z - 0.155, w - 0.1, 0.62, 0.012, CELLA);
    for (let i = 0; i <= n * 2; i++) column(g, x0 + 0.08 + (i * (w - 0.16)) / (n * 2), y + 0.05, it.z + 0.36, 0.56, 0.04);
    g.box(it.x, y + 0.61, it.z + 0.36, w, 0.07, 0.14, MARBLE);
    g.quad([x0, y + 0.68, it.z + 0.48], [x1, y + 0.68, it.z + 0.48], [x1, y + 0.84, it.z - 0.38], [x0, y + 0.84, it.z - 0.38], TERRACOTTA);
    g.quad([x1, y + 0.68, it.z + 0.48], [x1, y + 0.68, it.z - 0.38], [x1, y + 0.84, it.z - 0.38], [x1, y + 0.68, it.z + 0.48], WASH_D);
    g.box(x1 - 0.01, y + 0.05, it.z + 0.05, 0.02, 0.63, 0.62, WASH_D);
  },

  /**
   * Sculpture waiting its turn beside the tomb. 0: a plinth with nothing on it yet; 1: a lion; 2: a standing
   * figure, plain as a chess piece; 3: a great marble jar.
   */
  plinth(g, it, y) {
    const k = it.scale;
    g.box(it.x, y, it.z, 0.4 * k, 0.07 * k, 0.4 * k, MARBLE_D).box(it.x, y + 0.07 * k, it.z, 0.32 * k, 0.3 * k, 0.32 * k, MARBLE);
    g.box(it.x, y + 0.37 * k, it.z, 0.38 * k, 0.05 * k, 0.38 * k, MARBLE_D, false, MARBLE);
    const top = y + 0.42 * k;
    if (it.n === 1) {
      g.push().at(it.x, top, it.z).rotY(Math.PI / 4).scale(0.42 * k);
      roofLion(g, 1);
      g.pop();
    } else if (it.n === 2) {
      g.cyl(it.x, top, it.z, 0.1 * k, 0.065 * k, 0.42 * k, MARBLE, 6).box(it.x, top + 0.26 * k, it.z, 0.19 * k, 0.04 * k, 0.19 * k, BAY);
      g.sphere(it.x, top + 0.5 * k, it.z, 0.075 * k, MARBLE, 6);
    } else if (it.n === 3) {
      g.cyl(it.x, top, it.z, 0.07 * k, 0.15 * k, 0.16 * k, MARBLE, 8).cyl(it.x, top + 0.16 * k, it.z, 0.15 * k, 0.07 * k, 0.14 * k, MARBLE, 8);
      g.cyl(it.x, top + 0.3 * k, it.z, 0.09 * k, 0.09 * k, 0.03 * k, MARBLE_D, 8);
    } else g.box(it.x + 0.24 * k, y, it.z + 0.18 * k, 0.12 * k, 0.07 * k, 0.1 * k, MARBLE_D).box(it.x + 0.3 * k, y, it.z - 0.02, 0.07 * k, 0.05 * k, 0.08 * k, MARBLE);
  },
  /** One of the two lions of the propylon stair, on a tall plinth, each looking in towards the steps. */
  guardLion(g, it, y) {
    const turn = it.n ? -1 : 1;
    g.box(it.x - turn * 0.12, y, it.z + 0.1, 0.44, 0.08, 0.62, STONE_L).box(it.x - turn * 0.12, y + 0.08, it.z + 0.1, 0.36, 0.46, 0.54, MARBLE, false, MARBLE_D);
    g.box(it.x - turn * 0.12, y + 0.54, it.z + 0.1, 0.42, 0.05, 0.6, MARBLE);
    g.push().at(it.x - turn * 0.12, y + 0.59, it.z + 0.1).scale(0.52);
    roofLion(g, turn);
    g.pop();
  },
  /** Quarried blocks, stacked as they came up the hill. */
  blocks(g, it, y) {
    block(g, it.x - 0.16, y, it.z - 0.08, 0.44, 0.3, 0.36, 0.1);
    block(g, it.x + 0.24, y, it.z + 0.16, 0.34, 0.24, 0.3, -0.3);
    if ((it.n ?? 2) > 2) block(g, it.x - 0.1, y + 0.3, it.z - 0.06, 0.32, 0.22, 0.28, 0.5);
    g.box(it.x + 0.3, y, it.z - 0.24, 0.1, 0.04, 0.08, MARBLE_D).box(it.x - 0.36, y, it.z + 0.26, 0.07, 0.03, 0.06, MARBLE);
  },
  /** Column drums lying about, one standing. */
  drums(g, it, y) {
    g.cyl(it.x - 0.2, y, it.z, 0.16, 0.16, 0.24, MARBLE_D, 8, MARBLE);
    g.cyl(it.x - 0.2, y + 0.24, it.z, 0.15, 0.15, 0.22, MARBLE_D, 8, MARBLE);
    for (let i = 1; i < (it.n ?? 2); i++)
      g.push().at(it.x + 0.12 + (i - 1) * 0.3, y + 0.15, it.z + 0.14 + (i % 2) * 0.16).rotZ(Math.PI / 2).cyl(0, -0.12, 0, 0.15, 0.15, 0.24, MARBLE_D, 8, MARBLE).pop();
  },
  /** A lion half out of its block: the front is a lion, the back is still marble. */
  halfLion(g, it, y) {
    block(g, it.x, y, it.z, 0.5, 0.4, 0.44, 0);
    g.push().at(it.x, y, it.z + 0.3).scale(0.5);
    g.box(0, 0.26, 0.2, 0.42, 0.44, 0.26, MARBLE).box(0, 0.62, 0.3, 0.3, 0.3, 0.28, MARBLE).box(0, 0.66, 0.5, 0.18, 0.14, 0.12, MARBLE_D);
    for (const s of [-1, 1]) g.box(s * 0.13, 0, 0.34, 0.11, 0.34, 0.13, MARBLE);
    g.pop();
    g.box(it.x + 0.34, y, it.z + 0.2, 0.1, 0.04, 0.08, MARBLE_D).box(it.x - 0.3, y, it.z + 0.34, 0.06, 0.03, 0.06, MARBLE);
  },

  /**
   * A mason's hoist: two legs and a jib that leans out over the road, stayed back to a post, with a windlass at
   * its foot. `n` says which of the three it is; the block and its rope are live (see `animate`).
   */
  hoist(g, it, y) {
    const tip = JIB[it.n ?? 0]!;
    for (const s of [-1, 1]) {
      // Each leg runs from a foot at the side up to the head of the jib.
      const len = Math.hypot(0.3, tip, 0.9);
      g.push().at(it.x + s * 0.3, y, it.z + 0.1).rotY(Math.atan2(-s * 0.3, 0.9)).rotX(Math.atan2(Math.hypot(0.3, 0.9), tip));
      g.box(0, 0, 0, 0.055, len, 0.055, WOOD);
      g.pop();
      g.box(it.x + s * 0.3, y, it.z + 0.1, 0.12, 0.05, 0.12, STONE_D);
    }
    // The stay, back from the head to a post behind, and the windlass with its four spokes.
    const back = Math.hypot(tip - 0.3, 1.3);
    g.push().at(it.x, y + 0.3, it.z - 0.3).rotX(Math.atan2(1.3, tip - 0.3)).box(0, 0, 0, 0.022, back, 0.022, ROPE).pop();
    g.box(it.x, y, it.z - 0.3, 0.08, 0.34, 0.08, WOOD);
    g.push().at(it.x, y + 0.16, it.z + 0.1).rotZ(Math.PI / 2).cyl(0, -0.2, 0, 0.07, 0.07, 0.4, shiftHex(WOOD, 0.06), 6).pop();
    for (const a of [0, Math.PI / 2]) g.push().at(it.x + 0.24, y + 0.16, it.z + 0.1).rotX(a).box(0, -0.15, 0, 0.02, 0.3, 0.02, WOOD).pop();
    // The pulley at the head of the jib.
    g.box(it.x, y + tip - 0.04, it.z + 1, 0.1, 0.1, 0.1, shiftHex(WOOD, -0.06));
  },

  /**
   * The palace on its point: a small one. A hall under a hipped terracotta roof with a porch of four columns
   * towards the bay, a square tower at its back corner, and a low wall round the lot.
   */
  palace(g, it, y) {
    const x = it.x, z = it.z;
    g.box(x, y, z, 2.1, 0.07, 1.5, STONE_L);
    g.box(x - 0.1, y + 0.07, z - 0.16, 1.5, 0.56, 0.86, WASH);
    g.box(x - 0.1, y + 0.63, z - 0.16, 1.58, 0.05, 0.94, MARBLE);
    g.pyramid(x - 0.1, y + 0.68, z - 0.16, 1.62, 0.3, 0.98, TERRACOTTA);
    // The porch: four columns, a lintel and a lean-to roof.
    for (let i = 0; i < 4; i++) column(g, x - 0.62 + i * 0.35, y + 0.07, z + 0.46, 0.42, 0.04);
    g.box(x - 0.1, y + 0.49, z + 0.46, 1.26, 0.06, 0.14, MARBLE);
    g.quad([x - 0.74, y + 0.55, z + 0.56], [x + 0.54, y + 0.55, z + 0.56], [x + 0.54, y + 0.63, z + 0.27], [x - 0.74, y + 0.63, z + 0.27], TERRACOTTA);
    g.box(x - 0.1, y + 0.07, z + 0.271, 0.2, 0.34, 0.012, BAY);
    for (const dx of [-0.5, 0.3]) g.box(x + dx, y + 0.3, z + 0.271, 0.1, 0.12, 0.012, DARK);
    for (const dz of [-0.36, 0]) g.box(x + 0.651, y + 0.3, z + dz, 0.012, 0.12, 0.1, DARK);
    // The tower, with a gilt finial: the only gilt in the town below the tomb.
    g.box(x - 0.66, y + 0.07, z - 0.46, 0.5, 1.1, 0.5, WASH, false, WASH_D);
    g.box(x - 0.66, y + 1.17, z - 0.46, 0.58, 0.05, 0.58, MARBLE);
    g.pyramid(x - 0.66, y + 1.22, z - 0.46, 0.6, 0.26, 0.6, TERRACOTTA);
    g.box(x - 0.66, y + 1.46, z - 0.46, 0.03, 0.12, 0.03, GILT);
    g.box(x - 0.66, y + 0.8, z - 0.209, 0.1, 0.16, 0.012, DARK).box(x - 0.409, y + 0.8, z - 0.46, 0.012, 0.16, 0.1, DARK);
    // The wall round the forecourt, and two jars either side of the way down to the water.
    g.box(x + 0.98, y + 0.07, z + 0.1, 0.07, 0.16, 1.2, WASH_D).box(x + 0.3, y + 0.07, z + 0.71, 1.3, 0.16, 0.07, WASH_D);
    jar(g, x - 0.5, y + 0.07, z + 0.66, 1.2);
    jar(g, x - 0.86, y + 0.07, z + 0.3, 1.2);
  },
  /** The palace garden: two clipped beds and a pool. */
  garden(g, it, y) {
    g.box(it.x - 0.2, y, it.z - 0.16, 0.36, 0.08, 0.3, VINE, false, shiftHex(VINE, 0.05)).box(it.x + 0.24, y, it.z + 0.2, 0.3, 0.08, 0.3, VINE, false, shiftHex(VINE, 0.05));
    g.cyl(it.x + 0.22, y, it.z - 0.2, 0.16, 0.16, 0.05, MARBLE_D, 8, BAY);
    g.sphere(it.x - 0.24, y + 0.16, it.z + 0.24, 0.12, LEAF, 6);
  },

  /**
   * The galley that brought the marble: long and low, a ram at the bow and a curled stern, its sail furled on the
   * yard, oars shipped, and one last block still on deck. Bow along +x.
   */
  galley(g, it) {
    const y = WATER_Y - 0.02, plank = mixHex(WOOD, STONE, 0.45);
    g.push().at(it.x, y, it.z);
    g.box(0, 0, 0, 2.0, 0.2, 0.46, WOOD, true, plank);
    g.box(1.14, 0.02, 0, 0.3, 0.17, 0.34, WOOD, true, plank).box(1.36, 0.03, 0, 0.2, 0.1, 0.18, WOOD, true).box(1.52, 0.02, 0, 0.16, 0.06, 0.1, GILT, true);
    g.box(-1.1, 0.02, 0, 0.22, 0.2, 0.36, WOOD, true, plank).box(-1.22, 0.2, 0, 0.1, 0.3, 0.14, WOOD).box(-1.14, 0.48, 0, 0.2, 0.08, 0.12, WOOD);
    // A wine-dark strake along the side, the eye every ship here has at her bow, and eight oars drawn in.
    g.box(0, 0.12, 0.232, 2.0, 0.05, 0.012, WINE).box(1.0, 0.1, 0.236, 0.1, 0.07, 0.012, MARBLE).box(1.01, 0.115, 0.24, 0.04, 0.035, 0.012, DARK);
    for (let i = 0; i < 8; i++) g.box(-0.7 + i * 0.2, 0.2, 0.2, 0.03, 0.03, 0.16, plank);
    // Mast, yard and the furled sail.
    g.box(0.2, 0.2, 0, 0.045, 0.82, 0.045, WOOD);
    g.box(0.2, 0.9, 0, 0.04, 0.04, 0.9, WOOD).box(0.2, 0.83, 0, 0.09, 0.08, 0.8, MARBLE).box(0.2, 0.83, 0.2, 0.095, 0.085, 0.06, WINE).box(0.2, 0.83, -0.2, 0.095, 0.085, 0.06, WINE);
    block(g, -0.4, 0.2, 0, 0.36, 0.22, 0.3, 0);
    g.pop();
  },
  boat(g, it) {
    g.push().at(it.x, WATER_Y - 0.02, it.z).rotY(it.rot);
    skiff(g, it.scale, !!it.n);
    g.pop();
  },
  /** The beacon at the end of the mole: a stone post with a brazier. */
  beacon(g, it, y) {
    g.box(it.x, y, it.z, 0.36, 0.1, 0.36, STONE_L).cyl(it.x, y + 0.1, it.z, 0.12, 0.09, 0.56, STONE, 7);
    g.cyl(it.x, y + 0.66, it.z, 0.1, 0.16, 0.08, DARK, 7, GILT);
  },
};

/** Marble dust, as the effects draw it. */
const haze = (seconds: number, spread: number, opacity: number): Parameters<typeof registerFx>[1] => (fx, _ctx, e, y) => {
  fx.during(seconds, -1, e.x, e.z, (f, c, px, _gy, pz, u) => {
    const d = f.scratch, env = Math.min(1, u * 6, (1 - u) * 3);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + (c.settings.reducedMotion ? 0 : u * 0.8), r = spread * (0.2 + (i % 3) * 0.3);
      d.position.set(px + Math.cos(a) * r, y + 0.5 + (i % 2) * 0.5, pz + Math.sin(a) * r);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar((1.2 + (i % 3) * 0.5) * c.dyn);
      d.updateMatrix();
      c.soft.put(SOFT.glow, d.matrix, lin(DUST), opacity * env);
    }
  });
};

// The Lion of the Eaves: it gathers itself (a ring drawing in), goes up in a spray of marble chips, and lands.
registerFx('telegraph:terraceBound', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 1.5, 0.4, Math.max(0.4, e.v), DUST, 0.7, 0, SOFT.ringThin);
  fx.ring(e.x, y + 0.04, e.z, 1.1, 0.3, Math.max(0.4, e.v), WINE, 0.4, 0.2, SOFT.ringThin);
});
registerFx('boundUp', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 10, DUST, 1.6, 0.6, 0.8, K.chunk, 0.8);
  fx.ring(e.x, y + 0.04, e.z, 0.2, 1.2, 0.5, DUST, 0.6);
  // Where it is going to come down, marked before it gets there: a ring closing on the spot.
  fx.ring(e.x2, ctx.groundY(e.x2, e.z2) + 0.04, e.z2, 1.2, 0.3, Math.max(0.3, e.v), WINE, 0.6, 0, SOFT.ringThin);
});
registerFx('boundDown', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.5, 0.6, DUST, 0.65);
  fx.burst(e.x, y + 0.15, e.z, 12, DUST, 1.8, 0.6, 0.8, K.chunk, 0.5);
  ctx.kick(0.05);
});
// The Loose Team: two rings as they rear; dust thrown up behind them for as long as they run.
registerFx('telegraph:teamBolt', (fx, _ctx, e, y) => {
  for (let i = 0; i < 2; i++) fx.ring(e.x, y + 0.04, e.z, 0.5, 1.8, Math.max(0.4, e.v / 2), GILT, 0.5, (i * e.v) / 2, SOFT.ringThin);
});
registerFx('teamBolt', (fx, ctx, e) => {
  fx.during(e.v, e.id, e.x, e.z, (f, c, px, gy, pz, u) => {
    if (c.settings.reducedMotion || Math.floor(u * e.v * 12) === Math.floor((u * e.v - 1 / 60) * 12)) return;
    f.burst(px, gy + 0.1, pz, 2, DUST, 0.9, 0.7, 0.9, K.mote, 0.5);
  });
  fx.ring(e.x, ctx.groundY(e.x, e.z) + 0.04, e.z, 0.3, 1.6, 0.5, DUST, 0.5);
});
// Marble dust: cracks of light first, then the cloud, which hangs where the zone is until it settles.
registerFx('telegraph:marbleDust', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.04, e.z, 0.3, 1.2, Math.max(0.4, e.v), MARBLE, 0.7, 0, SOFT.ringThin);
  fx.burst(e.x, y + 0.9, e.z, 6, MARBLE, 1.2, 0.5, 0.6, K.chunk, 0.6);
});
registerFx('marbleDust', (fx, ctx, e, y) => {
  const a = def.boss.abilities.find((b) => b.type === 'marbleDust')!.params;
  fx.ring(e.x, y + 0.04, e.z, 0.4, e.x2 || a.radius!, 0.9, DUST, 0.6);
  fx.burst(e.x, y + 0.8, e.z, 16, DUST, 2.2, 0.9, 1, K.chunk, 0.7);
  haze(a.duration!, (e.x2 || a.radius!) * 0.8, 0.5)(fx, ctx, e, y);
});
registerFx('dusted', (fx, ctx, e) => {
  const top = ctx.towerTop(e.id), y = Number.isNaN(top) ? ctx.groundY(e.x, e.z) + 1 : top;
  // Three thin rings settling on the tower for as long as it is blinded: a mark as well as a colour.
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.05, e.z, 0.9, 0.3, Math.max(0.6, e.v / 3), DUST, 0.7, (i * e.v) / 3, SOFT.ringThin);
});
// The hoists: a ring closing on the chalked landing while the block comes down, a puff of dust as it lands.
registerFx('stageEventWarn:theHoists', (fx, ctx, e) => {
  const y = ctx.groundY(e.x, e.z) + 0.05;
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 1.3, 0.45, Math.max(0.5, e.v / 3), CHALK, 0.75, (i * e.v) / 3, SOFT.ringThin);
});
registerFx('stageEvent:theHoists', (fx, ctx, e) => {
  const y = ctx.groundY(e.x, e.z);
  fx.ring(e.x, y + 0.05, e.z, 0.35, 1.4, 0.7, DUST, 0.7);
  fx.burst(e.x, y + 0.1, e.z, 10, DUST, 1.4, 0.7, 0.9, K.mote, 0.4);
  ctx.kick(0.04);
});
registerFx('hoistUp', (fx, ctx, e) => {
  fx.ring(e.x, ctx.groundY(e.x, e.z) + 0.05, e.z, 0.5, 0.9, 0.5, CHALK, 0.5, 0, SOFT.ringThin);
});

/** The four horses of the chariot, as they stand on the roof: in local space, the pedestal's top at y = 0. */
function teamOnRoof(): Geo {
  const g = new Geo();
  for (const [i, x] of [-0.24, -0.08, 0.08, 0.24].entries()) marbleHorse(g, x, 0.12 + (i % 2) * 0.02, TEAM, i === 0 ? -1 : i === 3 ? 1 : 0, MARBLE);
  // The yoke, so that the four read as one team.
  g.box(0, 0.98 * TEAM, 0.12 + 0.36 * TEAM, 0.62, 0.025, 0.035, GILT);
  return g;
}

/** The Mausoleum at Halicarnassus: the tomb, the theatre, the town on its terraces, the harbour and the hoists. */
export const halicarnassus: WorldArt = {
  scenery,
  // A low stone bridge over the mouth of the inner harbour: a thin slab exactly as wide as the road, flush and
  // unfenced, with a pale fascia and three corbels stepping out from each abutment. The water passes under it.
  bridge(g: Geo, span: BridgeSpan, pal) {
    const x = span.along === 'x', n = span.tiles.length;
    span.tiles.forEach((t, i) => {
      g.box(t.x, t.y - 0.12, t.z, 1, 0.12, 1, STONE_L, true, pal.path);
      for (const [end, dir] of [[0, -1], [n - 1, 1]] as const) {
        if (i !== end) continue;
        for (let k = 0; k < 3; k++) {
          const len = 0.42 - k * 0.12, off = dir * (0.5 - len / 2);
          g.box(t.x + (x ? off : 0), t.y - 0.1 - 0.1 * (k + 1), t.z + (x ? 0 : off), x ? len : 0.7, 0.1, x ? 0.7 : len, STONE, true);
        }
      }
    });
  },
  monument(g) {
    // Her: the Mausoleum. A stepped base, a tall plain podium with two ledges of sculpture and a blue frieze, a ring
    // of slender columns round the dark cella, a pyramid of steps with lions along its eaves, and on the very top
    // a pedestal and a chariot. The four horses are put on it by the animator.
    g.scale(HER);
    g.box(0, 0, 0, 1.92, 0.06, 1.92, STONE_L).box(0, 0.06, 0, 1.8, 0.06, 1.8, MARBLE_D).box(0, 0.12, 0, 1.68, 0.06, 1.68, MARBLE);
    g.box(0, 0.18, 0, 1.5, 1.32, 1.5, MARBLE);
    g.box(0, 0.18, 0, 1.57, 0.09, 1.57, MARBLE_D, false, MARBLE);
    for (const y of [0.62, 1.04]) g.box(0, y, 0, 1.56, 0.04, 1.56, MARBLE_D, false, MARBLE);
    // Sculpture on the ledges: plain standing figures below, lions and riders above, all too small to be anybody.
    for (let i = 0; i < 4; i++) {
      const u = -0.54 + i * 0.36;
      g.box(u, 0.66, 0.765, 0.07, 0.17, 0.035, MARBLE_D).box(0.765, 0.66, u, 0.035, 0.17, 0.07, MARBLE_D);
      g.box(u + 0.18, 1.08, 0.765, 0.13, 0.1, 0.035, MARBLE_D).box(0.765, 1.08, u + 0.18, 0.035, 0.1, 0.13, MARBLE_D);
    }
    // The frieze round the head of the podium: blue ground, pale figures, a wine fillet above and below.
    g.box(0, 1.32, 0, 1.53, 0.16, 1.53, BAY);
    g.box(0, 1.3, 0, 1.55, 0.025, 1.55, WINE).box(0, 1.475, 0, 1.55, 0.025, 1.55, WINE);
    for (let i = 0; i < 9; i++) {
      const u = -0.64 + i * 0.16, h = 0.07 + (i % 3) * 0.02;
      g.box(u, 1.34, 0.768, 0.06 + (i % 2) * 0.04, h, 0.012, MARBLE).box(0.768, 1.34, u, 0.012, h, 0.06 + ((i + 1) % 2) * 0.04, MARBLE);
    }
    // The door to the chamber is on the side the road comes in by, shut, with a gilt ring.
    g.box(0.752, 0.27, 0, 0.012, 0.3, 0.26, CELLA).box(0.756, 0.57, 0, 0.02, 0.04, 0.34, MARBLE_D).box(0.76, 0.4, 0, 0.012, 0.05, 0.05, GILT);
    // The colonnade: a stylobate, the cella, five columns to a side and the entablature.
    g.box(0, 1.5, 0, 1.64, 0.06, 1.64, MARBLE);
    g.box(0, 1.56, 0, 1.02, 0.86, 1.02, CELLA);
    for (let i = 0; i < 5; i++) {
      const u = -0.7 + i * 0.35;
      column(g, u, 1.56, 0.7, 0.86, 0.05);
      if (i < 4) column(g, 0.7, 1.56, u, 0.86, 0.05);
    }
    column(g, -0.7, 1.56, -0.7, 0.86, 0.05);
    g.box(0, 2.42, 0, 1.58, 0.08, 1.58, MARBLE).box(0, 2.5, 0, 1.6, 0.035, 1.6, BAY).box(0, 2.535, 0, 1.72, 0.06, 1.72, MARBLE, false, MARBLE_D);
    // Lions along the eaves, looking out. One place on the corner the camera sees best is empty.
    for (let i = 0; i < 4; i++) {
      const u = -0.63 + i * 0.42;
      if (i < 3) {
        g.push().at(u, 2.595, 0.78).scale(0.19);
        roofLion(g, i % 2 ? -1 : 1);
        g.pop();
      }
      g.push().at(0.78, 2.595, u).rotY(Math.PI / 2).scale(0.19);
      roofLion(g, i % 2 ? 1 : -1);
      g.pop();
    }
    g.box(0.63, 2.595, 0.78, 0.09, 0.02, 0.2, MARBLE_D);
    // The pyramid: six steps, the last of them broad enough to carry the chariot.
    for (let i = 0; i < 6; i++) g.box(0, 2.595 + i * 0.12, 0, 1.5 - i * 0.13, 0.12, 1.5 - i * 0.1, i % 2 ? MARBLE : shiftHex(MARBLE, -0.025), false, MARBLE);
    // The pedestal and the chariot: a car with two gilt wheels, its pole, and the driver's gilt whip upright in its
    // socket, as tall as the team. A knob, not a plate, tops it: a plate up there reads as a flag.
    g.box(0, 3.315, 0, 0.74, 0.14, 1.0, MARBLE, false, MARBLE_D);
    g.box(0, ROOF_TOP, -0.33, 0.3, 0.05, 0.24, WOOD).box(0, ROOF_TOP + 0.05, -0.43, 0.3, 0.22, 0.035, MARBLE);
    for (const s of [-1, 1]) {
      g.box(s * 0.145, ROOF_TOP + 0.05, -0.33, 0.025, 0.16, 0.22, MARBLE);
      g.push().at(s * 0.2, ROOF_TOP + 0.11, -0.33).rotZ(Math.PI / 2).cyl(0, -0.014, 0, 0.11, 0.11, 0.028, GILT, 8).pop();
    }
    g.box(0, ROOF_TOP + 0.08, -0.1, 0.03, 0.025, 0.3, WOOD);
    g.box(0, ROOF_TOP + 0.05, -0.43, 0.024, 0.66, 0.024, GILT).box(0, ROOF_TOP + 0.69, -0.43, 0.05, 0.05, 0.05, GILT);
  },
  skins: {
    runner: { body: mixHex(WINE, MARBLE, 0.12), trim: GILT, prop: MARBLE, head: -1, features: ['ears', 'snout', 'tail'] },
    soldier: { body: WINE, trim: GILT, prop: MARBLE_D, head: -1, features: ['crest', 'eyes'] },
    shieldbearer: { body: shiftHex(WINE, -0.05), trim: MARBLE, prop: GILT, head: -1, features: ['crest'] },
    flyer: { body: mixHex(WINE, BAY, 0.35), trim: GILT, prop: MARBLE, head: -1, features: ['beak', 'ears', 'plumeTail'] },
    brute: { body: mixHex(WINE, STONE, 0.25), trim: MARBLE, prop: MARBLE_D, head: -1, features: ['tusks', 'snout', 'ears'] },
  },
  eggs: {
    // A mallet of olive wood and the chisel it was driving.
    'halicarnassus.mallet'(g) {
      g.push().rotY(0.7);
      g.box(0, 0, 0, 0.16, 0.1, 0.1, TRUNK, true, shiftHex(TRUNK, 0.08)).push().at(0.14, 0.05, 0).rotZ(-Math.PI / 2).cyl(0, -0.02, 0, 0.022, 0.022, 0.18, WOOD, 6).pop();
      g.box(-0.02, 0, 0.14, 0.2, 0.025, 0.03, DARK).box(-0.13, 0, 0.14, 0.04, 0.03, 0.045, mixHex(STONE, DARK, 0.5));
      g.pop();
    },
    // A comic mask in painted linen: a wide mouth, two round eyes and a wreath of ivy.
    'halicarnassus.mask'(g) {
      g.push().rotY(Math.PI / 4).rotX(-0.35);
      g.box(0, 0, 0, 0.2, 0.24, 0.05, mixHex(TERRACOTTA, MARBLE, 0.55));
      for (const s of [-1, 1]) g.box(s * 0.05, 0.14, 0.026, 0.045, 0.045, 0.012, DARK).box(s * 0.05, 0.195, 0.026, 0.06, 0.012, 0.012, DARK);
      g.box(0, 0.035, 0.026, 0.13, 0.06, 0.012, DARK).box(0, 0.045, 0.03, 0.09, 0.02, 0.012, WINE);
      g.box(0, 0.24, 0, 0.24, 0.035, 0.07, VINE);
      g.pop();
    },
    // A scroll half unrolled, held open by a pebble.
    'halicarnassus.scroll'(g) {
      g.push().rotY(-0.5);
      g.box(0, 0, 0, 0.24, 0.012, 0.16, MARBLE);
      for (let i = 0; i < 3; i++) g.box(-0.02 + (i % 2) * 0.02, 0.013, -0.045 + i * 0.04, 0.14 - i * 0.02, 0.004, 0.012, DARK);
      for (const s of [-1, 1]) g.push().at(s * 0.13, 0.025, 0).rotX(Math.PI / 2).cyl(0, -0.09, 0, 0.025, 0.025, 0.18, MARBLE_D, 6).pop();
      g.sphere(0.06, 0.03, 0.05, 0.028, STONE_D, 5);
      g.pop();
    },
  },
  skyShapes: [
    // Far: the morning sun and the headlands across the gulf, low in the haze.
    { depth: 0, css: `right:16%;top:9%;width:17vmin;height:17vmin;border-radius:50%;background:${MARBLE};opacity:.6` },
    {
      depth: 0,
      css: `left:-9%;top:60%;width:52%;height:10%;background:${mixHex(BAY, OLIVE, 0.45)};opacity:.3;clip-path:polygon(0 100%,0 62%,10% 44%,22% 50%,33% 22%,45% 40%,58% 30%,70% 56%,84% 70%,100% 100%)`,
    },
    {
      depth: 0,
      css: `right:-9%;top:63%;width:40%;height:8%;background:${mixHex(BAY, OLIVE, 0.45)};opacity:.24;clip-path:polygon(0 100%,12% 70%,26% 58%,40% 30%,54% 46%,68% 24%,82% 52%,100% 66%,100% 100%)`,
    },
    // Mid: a nearer island, the sea haze along the horizon, a high thin cloud.
    {
      depth: 1,
      css: `left:46%;top:68%;width:26%;height:6%;background:${mixHex(BAY, OLIVE, 0.3)};opacity:.26;clip-path:polygon(0 100%,12% 66%,28% 48%,44% 58%,58% 16%,72% 50%,86% 70%,100% 100%)`,
    },
    {
      depth: 1,
      css: 'left:-10%;top:58%;width:120%;height:22%;background:linear-gradient(rgba(243,236,220,0),rgba(243,236,220,.75) 55%,rgba(243,236,220,0));opacity:.7',
      motion: { kind: 'breathe', period: 18, amount: 0.3 },
    },
    { depth: 1, css: `left:24%;top:16%;width:18vmin;height:2.2vmin;border-radius:2vmin;background:${MARBLE};opacity:.3`, motion: { kind: 'cross', period: 600 } },
    // Near: slab clouds passing.
    { depth: 2, css: `left:8%;top:32%;width:30vmin;height:3.6vmin;border-radius:2vmin;background:${MARBLE};opacity:.36`, motion: { kind: 'cross', period: 320 } },
    { depth: 2, css: `left:62%;top:44%;width:22vmin;height:3vmin;border-radius:2vmin;background:${MARBLE};opacity:.3`, motion: { kind: 'cross', period: 400 } },
    // Front: the bay under the island, with two lines of swell sliding against each other.
    { depth: 2, css: `left:-10%;bottom:-8%;width:120%;height:28%;background:linear-gradient(rgba(60,134,166,0),rgba(60,134,166,.3))` },
    {
      depth: 3,
      css: `left:-34vmin;bottom:17%;width:calc(100% + 68vmin);height:2vmin;background:${swell(BAY)} 0 0/30vmin 2vmin repeat-x;opacity:.4`,
      motion: [{ kind: 'slide', period: 48, x: 30 }, { kind: 'bob', period: 7, y: 0.5 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:2.4vmin;background:${swell(P.waterDeep, 1.5)} 0 0/38vmin 2.4vmin repeat-x;opacity:.3`,
      motion: [{ kind: 'slide', period: 40, x: -38 }, { kind: 'bob', period: 9, y: 0.6 }],
    },
  ],
  champion(g) {
    // A guard of the town: a linen corslet over a wine tunic, a crested helmet, a round shield with rings on it
    // and a long spear.
    g.box(-0.12, 0, 0, 0.14, 0.5, 0.16, MARBLE_D).box(0.12, 0, 0, 0.14, 0.5, 0.16, MARBLE_D);
    g.box(0, 0.4, 0, 0.52, 0.16, 0.32, WINE);
    g.box(0, 0.54, 0, 0.5, 0.46, 0.3, MARBLE).box(0, 0.54, 0, 0.52, 0.06, 0.32, GILT);
    g.sphere(0, 1.16, 0, 0.17, mixHex(TERRACOTTA, MARBLE, 0.55), 7);
    g.dome(0, 1.2, 0, 0.19, GILT, 7, 2);
    g.box(0, 1.34, -0.02, 0.06, 0.2, 0.38, WINE);
    g.box(0, 0.52, -0.18, 0.44, 0.48, 0.05, WINE);
    g.push().at(-0.3, 0.72, 0.12).rotX(Math.PI / 2);
    g.cyl(0, 0, 0, 0.3, 0.3, 0.06, MARBLE_D, 10, MARBLE).cyl(0, 0.06, 0, 0.2, 0.2, 0.012, WINE, 10, WINE).cyl(0, 0.072, 0, 0.1, 0.1, 0.012, GILT, 10, GILT);
    g.pop();
    g.box(0.34, 0.1, 0.06, 0.04, 1.45, 0.04, WOOD).pyramid(0.34, 1.55, 0.06, 0.1, 0.2, 0.1, MARBLE_D);
  },
  animate({ group, map, sim, groundY, reducedMotion }: AnimateCtx): Animator {
    // The team on the roof. It is the boss: while the Loose Team is in the street, the chariot stands without it.
    const her = map.monument;
    const team = mover(teamOnRoof());
    team.position.set(her.x, her.y + ROOF_TOP * HER, her.z);
    team.scale.setScalar(HER);
    team.name = 'halicarnassus-team';
    group.add(team);

    // The three blocks and their ropes, in one mesh: each frame only the heights are rewritten.
    const hoists = HOISTS.landings.map(([x, z], i) => {
      const [sx, sz] = HOISTS.stands[i]!;
      return { x, z, road: groundY(x, z), tip: groundY(sx, sz) + JIB[i]! - 0.04, from: 0, to: 0, y: 0 };
    });
    const rig = new Geo();
    for (const h of hoists) {
      h.from = rig.count;
      rig.box(h.x, 0, h.z, 0.5, BLOCK, 0.5, MARBLE_D, true, MARBLE);
      // The sling: two bands of rope round the block, and the rope itself, a unit long until it is stretched.
      rig.box(h.x, 0.001, h.z, 0.06, BLOCK + 0.006, 0.512, ROPE).box(h.x, 0.001, h.z, 0.512, BLOCK + 0.006, 0.06, ROPE);
      rig.box(h.x, BLOCK, h.z, 0.03, 1, 0.03, ROPE);
      h.to = rig.count;
      h.y = h.road + HANG;
    }
    const rigGeo = rig.build();
    const rigPos = rigGeo.getAttribute('position') as THREE.BufferAttribute;
    const rest = Float32Array.from(rigPos.array as ArrayLike<number>);
    const rigMesh = new THREE.Mesh(rigGeo, flatMaterial());
    rigMesh.frustumCulled = false;
    rigMesh.name = 'halicarnassus-hoists';
    group.add(rigMesh);

    // Two gulls wide over the bay. Nothing drifts on it: the water is somewhere a tower may float.
    const gull = new Geo();
    for (const s of [-1, 1]) gull.tri(0, 0, 0.05, s * 0.3, 0.06, 0, 0, 0, -0.06, MARBLE).tri(0, 0, -0.06, s * 0.3, 0.06, 0, 0, 0, 0.05, MARBLE);
    const gulls = [mover(gull), mover(gull)];
    gulls.forEach((m) => group.add(m));
    gulls[0]!.name = 'halicarnassus-gull';

    return (time) => {
      const t = reducedMotion ? 0 : time;
      team.visible = !sim.enemies.some((e) => !e.dead && e.boss?.id === def.boss.id);
      // The hoists follow the simulation, not the clock: they are what the stage event is doing.
      const work = hoistAtWork(sim);
      for (const [i, h] of hoists.entries()) {
        const level = work && work.hoist === i ? ease(work.level) : 0;
        const y = h.road + 0.02 + (HANG - 0.02) * (1 - level) + (level > 0 ? 0 : Math.sin(t * 0.6 + i * 2) * 0.015);
        for (let v = h.from; v < h.to; v++) {
          const base = rest[v * 3 + 1]!;
          rigPos.array[v * 3 + 1] = base > BLOCK + 0.5 ? h.tip : base + y;
        }
        h.y = y;
      }
      rigPos.needsUpdate = true;
      // How far each block hangs above its landing, for the tests: 0 is on the road.
      rigMesh.userData.above = hoists.map((h) => h.y - h.road);
      gulls.forEach((m, i) => {
        const a = t * 0.11 + i * 2.7;
        m.position.set(12 + Math.cos(a) * (8 + i * 2.5), 5.6 + i * 0.7 + Math.sin(t * 0.3 + i) * 0.2, 14.5 + Math.sin(a) * 3.5);
        m.rotation.y = -a;
        m.rotation.z = Math.sin(t * 1.1 + i) * 0.12;
      });
    };
  },
};
