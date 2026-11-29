import * as THREE from 'three';
import { FOG, STACKS, faroe as def } from '../../data/worlds/faroe';
import type { Palette } from '../../data/types';
import { fogLevel, standsLow } from '../../sim/events/faroe';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { nykur } from '../bosses/nykur';
import { stackGiant } from '../bosses/stackGiant';
import { mixHex, shiftHex } from '../color';
import { swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('nykur', nykur);
registerBoss('stackGiant', stackGiant);

/**
 * The Faroe Islands: two sheer green islands in a grey-blue sea under a bright, wet sky. Turf on everything that
 * is not basalt, black tarred timber with white frames, pale gravel roads, and one touch of puffin orange on the
 * lighthouse. Everything here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const TURF = C.turf!,
  BASALT = C.basalt!,
  TAR = C.tar!,
  SEA = C.sea!,
  WOOL = C.wool!,
  PUFFIN = C.puffin!;
/** The black shore: wet shingle, light enough for a tower to read against and nothing like the turf. */
const SHINGLE = mixHex(BASALT, WOOL, 0.42);
const PEBBLE = shiftHex(BASALT, -0.03);
/** Dry-stone: basalt weathered pale. */
const STONE = mixHex(BASALT, WOOL, 0.3);
const STONE_DARK = shiftHex(BASALT, 0.02);
const TURF_DARK = shiftHex(TURF, -0.09);
const TURF_PALE = mixHex(TURF, '#E9E28A', 0.35);
const WEED = mixHex(TURF, '#5A4A22', 0.55);
const TIMBER = mixHex(TAR, '#7A5A3C', 0.5);
const FOAM = '#F4F7F2';
const GLOW = '#FFF3C4';
const DARK = '#23262B';

const MAP = new GameMap(def.map);
/** Where the stage draws the sea, below a water tile's own height. */
const WATER_DROP = 0.12;
/** Her is drawn larger than life; the height of the lamp is shared with the animator. */
const HER = 1.14,
  LAMP_Y = 2.52;

/** Repeatable scatter: the islands must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !t || t.type === 'WATER' || t.type === 'VOID';
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const isLow = (t: Tile | undefined): boolean => !!t && t.type !== 'VOID' && t.y < FOG.ceiling;
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;

/** A tuft of long grass leaning the way the wind blows (towards +x). */
function tuft(g: Geo, x: number, y: number, z: number, k: number, hex = TURF_DARK): void {
  for (let i = 0; i < 3; i++) g.push().at(x + (i - 1) * 0.05 * k, y, z + (i % 2) * 0.04 * k).rotZ(-0.35 - i * 0.12).cone(0, 0, 0, 0.035 * k, (0.13 + i * 0.03) * k, i === 1 ? TURF_PALE : hex, 4).pop();
}

/** A sheep: a woolly block on four dark legs, head towards local +z. */
function sheep(g: Geo, x: number, y: number, z: number, turn: number, wool = WOOL): void {
  g.push().at(x, y, z).rotY(turn);
  for (const [dx, dz] of [[-0.05, -0.07], [0.05, -0.07], [-0.05, 0.07], [0.05, 0.07]] as const) g.box(dx, 0, dz, 0.03, 0.07, 0.03, DARK);
  g.box(0, 0.06, 0, 0.16, 0.13, 0.24, wool).box(0, 0.12, 0.15, 0.09, 0.1, 0.1, DARK);
  g.pop();
}

/** A turf roof over a box `w` by `d`: two green slopes with a pale bark edge and a few tufts on the ridge. */
function turfRoof(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, seed: number): void {
  g.roof(x, y, z, w + 0.1, h, d + 0.12, TURF);
  g.box(x, y - 0.02, z + d / 2 + 0.05, w + 0.1, 0.035, 0.03, WOOL).box(x, y - 0.02, z - d / 2 - 0.05, w + 0.1, 0.035, 0.03, WOOL);
  for (let i = 0; i < 3; i++) tuft(g, x - w * 0.3 + i * w * 0.3 + (rnd(seed + i) - 0.5) * 0.08, y + h - 0.03, z, 0.7);
}

/**
 * A village house: black tarred boards on a footing of grey stone, white window frames, a turf roof with its ridge
 * along x, a stone chimney. `door` colours the door: the one thing each household chose for itself.
 */
function house(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, door: string, seed: number): void {
  g.box(x, y, z, w + 0.04, 0.08, d + 0.04, STONE);
  g.box(x, y + 0.08, z, w, h, d, TAR);
  // Board lines on the front, so the wall reads as timber.
  for (let i = 1; i < 5; i++) g.box(x - w / 2 + (i * w) / 5, y + 0.08, z + d / 2 + 0.004, 0.012, h, 0.008, shiftHex(TAR, 0.07));
  turfRoof(g, x, y + 0.08 + h, z, w, d * 0.42, d, seed);
  // The gable end the camera sees, closed with boards up to the ridge.
  g.pyramid(x + w / 2 - 0.005, y + 0.08 + h, z, 0.012, d * 0.4, d, TAR);
  const f = z + d / 2 + 0.01;
  g.box(x - w * 0.22, y + 0.08, f, 0.12, h * 0.72, 0.012, WOOL).box(x - w * 0.22, y + 0.09, f + 0.004, 0.085, h * 0.66, 0.012, door);
  g.box(x + w * 0.2, y + 0.08 + h * 0.34, f, 0.15, 0.14, 0.012, WOOL).box(x + w * 0.2, y + 0.1 + h * 0.34, f + 0.004, 0.11, 0.1, 0.012, DARK);
  g.box(x + w * 0.2, y + 0.1 + h * 0.34, f + 0.008, 0.012, 0.1, 0.008, WOOL);
  g.box(x + w / 2 + 0.008, y + 0.08 + h * 0.3, z, 0.012, 0.14, 0.13, WOOL).box(x + w / 2 + 0.012, y + 0.1 + h * 0.3, z, 0.012, 0.1, 0.09, DARK);
  g.box(x - w * 0.28, y + 0.08 + h + d * 0.16, z - d * 0.1, 0.1, d * 0.34, 0.1, STONE, false, DARK);
}

/** A Faroese rowing boat, bow along +x: a slim open hull with a raised stem at each end. No mast, no sail. */
function boat(g: Geo, len: number): void {
  const wood = TIMBER,
    trim = WOOL;
  g.box(0, 0, 0, len * 0.62, 0.13, 0.3, wood, true);
  for (const s of [-1, 1]) {
    g.box(s * len * 0.37, 0.02, 0, len * 0.14, 0.12, 0.2, wood, true);
    g.push().at(s * len * 0.46, 0.04, 0).rotZ(-s * 0.5).box(0, 0, 0, 0.05, 0.22, 0.07, wood, true).pop();
  }
  g.box(0, 0.13, 0.145, len * 0.66, 0.025, 0.025, trim).box(0, 0.13, -0.145, len * 0.66, 0.025, 0.025, trim);
  for (const u of [-0.16, 0.1]) g.box(u * len, 0.08, 0, 0.06, 0.03, 0.28, trim);
}

/** A heap of basalt blocks with weed on the wet side. */
function boulders(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.push().at(x, y, z).rotY(rnd(seed) * 3);
  g.box(-0.1 * k, -0.02, 0, 0.34 * k, 0.2 * k, 0.3 * k, BASALT, false, shiftHex(BASALT, 0.06));
  g.box(0.16 * k, -0.02, 0.1 * k, 0.24 * k, 0.13 * k, 0.24 * k, STONE_DARK, false, WEED);
  g.box(-0.02, -0.02, -0.2 * k, 0.2 * k, 0.1 * k, 0.16 * k, STONE, false, shiftHex(STONE, 0.05));
  g.pop();
}

const scenery: WorldArt['scenery'] = {
  /**
   * The black shore. Every tile the fog will lie on wears shingle and a scatter of pebbles, so fog ground is told
   * from the turf above it by its pattern as well as its colour; the shore road keeps the road's own tone and gets
   * a line of driftwood kerb down each edge.
   */
  shore(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      if (!isLow(t) || isWater(t)) continue;
      const y = t.y + 0.006,
        seed = t.x * 31 + t.z * 17;
      if (isPath(t)) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (isPath(MAP.tile(t.x + dx, t.z + dz))) continue;
          for (const s of [-0.3, 0, 0.3])
            g.box(t.x + dx * 0.45 + (dx ? 0 : s), y - 0.004, t.z + dz * 0.45 + (dz ? 0 : s), dx ? 0.05 : 0.22, 0.01, dz ? 0.05 : 0.22, shiftHex(pal.path, -0.1));
        }
        continue;
      }
      g.quad([t.x - 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], (t.x + t.z) % 2 ? SHINGLE : shiftHex(SHINGLE, -0.025), true);
      // The shade of the cliff where it stands behind this tile (the wash would otherwise hide the stage's own).
      if ((MAP.tile(t.x, t.z - 1)?.y ?? 0) - t.y >= 0.45)
        g.quad([t.x - 0.5, y + 0.002, t.z - 0.32], [t.x + 0.5, y + 0.002, t.z - 0.32], [t.x + 0.5, y + 0.002, t.z - 0.5], [t.x - 0.5, y + 0.002, t.z - 0.5], shiftHex(SHINGLE, -0.09), true);
      if ((MAP.tile(t.x - 1, t.z)?.y ?? 0) - t.y >= 0.45)
        g.quad([t.x - 0.5, y + 0.002, t.z + 0.5], [t.x - 0.32, y + 0.002, t.z + 0.5], [t.x - 0.32, y + 0.002, t.z - 0.5], [t.x - 0.5, y + 0.002, t.z - 0.5], shiftHex(SHINGLE, -0.09), true);
      // Pebbles: four dark and one pale, flat enough to build on.
      for (let i = 0; i < 5; i++) {
        const r = 0.035 + rnd(seed + i) * 0.03;
        g.disc(t.x - 0.34 + rnd(seed + i * 3) * 0.68, y + 0.003, t.z - 0.34 + rnd(seed + i * 7) * 0.68, r, i === 4 ? shiftHex(SHINGLE, 0.09) : PEBBLE, 6);
      }
    }
  },

  /**
   * The cliffs, dressed on the faces the camera sees: basalt columns in two tones, a ledge half-way up the tall
   * ones where the sea birds sit, a lip of turf hanging over the top, and a band of weed where the rock stands in
   * the sea. Nothing is put on a face that a stair climbs.
   */
  cliffs(g) {
    for (const t of MAP.tiles) {
      if (t.type === 'VOID' || t.type === 'WATER' || t.y < 0.9) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz),
          sea = isWater(nb),
          lo = sea ? (nb?.y ?? 0) - WATER_DROP : nb!.y,
          h = t.y - lo;
        if (h < 0.9 || (isPath(t) && isPath(nb))) continue;
        const side = dx === 1,
          fx = t.x + dx * 0.5,
          fz = t.z + dz * 0.5,
          seed = t.x * 13 + t.z * 29 + dx;
        const slab = (u: number, y: number, w: number, hh: number, out: number, hex: string): void => {
          if (side) g.box(fx + out / 2, y, fz + u, out, hh, w, hex);
          else g.box(fx + u, y, fz + out / 2, w, hh, out, hex);
        };
        // Columns: five to a tile, each a little prouder or shyer than its neighbour and broken at its own height.
        for (let i = 0; i < 5; i++) {
          const u = -0.4 + i * 0.2,
            top = h * (0.55 + rnd(seed + i * 3) * 0.36);
          slab(u, lo, 0.17, top, 0.02 + rnd(seed + i) * 0.035, i % 2 ? shiftHex(BASALT, 0.035) : shiftHex(BASALT, -0.03));
        }
        // The turf lip.
        slab(0, t.y - 0.09, 1, 0.1, 0.05, TURF_DARK);
        if (rnd(seed + 9) > 0.4) slab((rnd(seed + 5) - 0.5) * 0.6, t.y - 0.2, 0.16, 0.12, 0.04, TURF_DARK);
        if (h > 1.6) {
          // The bird ledge: a pale streak under it and a bird or two on it.
          slab(0, lo + h * 0.5, 0.86, 0.035, 0.075, shiftHex(BASALT, 0.09));
          for (let i = 0; i < 2; i++) {
            const u = -0.3 + rnd(seed + i * 11) * 0.6;
            slab(u, lo + h * 0.5 - 0.22, 0.05, 0.22, 0.066, shiftHex(WOOL, -0.06));
            if (rnd(seed + i * 13) > 0.35) {
              slab(u, lo + h * 0.5 + 0.035, 0.06, 0.09, 0.07, i ? WOOL : DARK);
              slab(u, lo + h * 0.5 + 0.035, 0.03, 0.05, 0.085, WOOL);
            }
          }
        }
        if (sea) slab(0, lo, 1, 0.16, 0.014, WEED);
      }
    }
  },

  /** A low skerry on every reef tile but the two great stacks, which are the animator's until wave 10. */
  skerries(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      if ((x === STACKS.giant[0] && z === STACKS.giant[1]) || (x === STACKS.witch[0] && z === STACKS.witch[1])) continue;
      const seed = x * 7 + z * 11;
      g.push().at(x, -WATER_DROP, z).rotY(rnd(seed) * 3);
      g.box(-0.06, -0.05, 0, 0.5, 0.3 + rnd(seed + 1) * 0.12, 0.42, BASALT, false, TURF_DARK);
      g.box(0.22, -0.05, 0.12, 0.3, 0.2, 0.28, STONE_DARK, false, shiftHex(BASALT, 0.08));
      g.box(-0.2, -0.05, 0.18, 0.26, 0.12, 0.2, BASALT, false, WEED);
      g.disc(0, 0.012, 0, 0.5, FOAM, 12, 0.42);
      g.pop();
    }
  },

  // A dry-stone wall, `n` tiles long, along x or (turned a quarter) along z: uneven grey stones with gaps the
  // wind goes through, and turf at its foot.
  wall(g, it, y) {
    const n = it.n ?? 3,
      along = Math.abs(it.rot) < 0.1;
    for (let i = 0; i < n * 5; i++) {
      const u = -n / 2 + 0.1 + i * 0.2,
        seed = i * 5 + it.x * 3 + it.z * 7,
        h = 0.15 + rnd(seed) * 0.09,
        px = along ? it.x + u : it.x - 0.18,
        pz = along ? it.z - 0.18 : it.z + u,
        gy = groundAt(along ? px : it.x, along ? it.z : pz) || y;
      if (rnd(seed + 2) < 0.08) continue;
      g.box(px, gy, pz, along ? 0.19 : 0.13, h, along ? 0.13 : 0.19, i % 3 ? STONE : STONE_DARK, false, shiftHex(STONE, 0.05));
      if (i % 4 === 1) tuft(g, px + (along ? 0 : 0.16), gy, pz + (along ? 0.16 : 0), 0.8);
    }
  },

  // A cairn: flat stones stacked to a point, a waymark on the high ground.
  cairn(g, it, y) {
    const k = it.scale;
    for (let i = 0; i < 5; i++) {
      const w = (0.36 - i * 0.06) * k;
      g.push().at(it.x, y + i * 0.085 * k, it.z).rotY(i * 0.7).box(0, 0, 0, w, 0.085 * k, w * 0.86, i % 2 ? STONE : STONE_DARK, false, shiftHex(STONE, 0.05)).pop();
    }
    tuft(g, it.x + 0.26 * k, y, it.z + 0.2 * k, 0.9);
    tuft(g, it.x - 0.28 * k, y, it.z + 0.12 * k, 0.7);
  },

  // The keeper's house beside Her: one long low house under one turf roof, with a peat stack at its end.
  keeper(g, it, y) {
    house(g, it.x, y, it.z - 0.06, 1.3, 0.3, 0.56, PUFFIN, 3);
    for (let i = 0; i < 3; i++) g.box(it.x + 0.84, y + i * 0.07, it.z + 0.1, 0.22 - i * 0.04, 0.07, 0.3 - i * 0.05, mixHex(TAR, WEED, 0.5));
  },

  // The pole of the wind sock; the sock itself is the animator's.
  windsock(g, it, y) {
    g.cyl(it.x, y, it.z, 0.09, 0.07, 0.06, STONE, 6);
    g.box(it.x, y + 0.06, it.z, 0.035, 1.05, 0.035, WOOL);
    for (const dy of [0.3, 0.62]) g.box(it.x, y + dy, it.z, 0.04, 0.1, 0.04, PUFFIN);
    tuft(g, it.x - 0.26, y, it.z + 0.2, 0.9);
    tuft(g, it.x + 0.24, y, it.z - 0.16, 0.8);
  },

  // The weather station in front of Her: a white louvred box on four legs, a rain gauge and a flagged path.
  gauge(g, it, y) {
    for (const [dx, dz] of [[-0.11, -0.09], [0.11, -0.09], [-0.11, 0.09], [0.11, 0.09]] as const) g.box(it.x - 0.2 + dx, y, it.z - 0.12 + dz, 0.025, 0.24, 0.025, WOOL);
    g.box(it.x - 0.2, y + 0.24, it.z - 0.12, 0.3, 0.2, 0.26, WOOL);
    for (let i = 0; i < 3; i++) g.box(it.x - 0.2, y + 0.27 + i * 0.055, it.z + 0.014, 0.26, 0.018, 0.012, shiftHex(WOOL, -0.14));
    g.pyramid(it.x - 0.2, y + 0.44, it.z - 0.12, 0.34, 0.07, 0.3, WOOL);
    g.cyl(it.x + 0.22, y, it.z + 0.2, 0.05, 0.065, 0.16, STONE, 7, SEA);
    for (let i = 0; i < 3; i++) g.box(it.x + 0.02 + i * 0.02, y + 0.004, it.z - 0.3 + i * 0.3, 0.26, 0.012, 0.2, i % 2 ? STONE : shiftHex(STONE, 0.05));
  },

  // Sheep on the turf: a white one, a dark one and a brown one, none of them facing the same way.
  flock(g, it, y) {
    const k = it.scale;
    sheep(g, it.x - 0.24 * k, y, it.z - 0.16 * k, it.rot + 0.8);
    sheep(g, it.x + 0.2 * k, y, it.z - 0.26 * k, it.rot - 0.5, mixHex(TAR, '#6A5648', 0.6));
    sheep(g, it.x + 0.06 * k, y, it.z + 0.24 * k, it.rot + 2.4, mixHex(WOOL, '#8A6A4C', 0.55));
    tuft(g, it.x - 0.3 * k, y, it.z + 0.3 * k, 1);
    tuft(g, it.x + 0.34 * k, y, it.z + 0.08 * k, 0.8);
  },

  tufts(g, it, y) {
    for (let i = 0; i < 6; i++) tuft(g, it.x - 0.34 + rnd(i + it.x) * 0.68, y, it.z - 0.34 + rnd(i * 3 + it.z) * 0.68, 0.8 + rnd(i * 5) * 0.5);
    g.box(it.x + 0.1, y, it.z - 0.1, 0.22, 0.1, 0.18, STONE, false, shiftHex(STONE, 0.05));
  },

  // The rock either side of the lake's lip: low mossy blocks that hold the water in, and tufts in the spray.
  lip(g, it, y) {
    g.box(it.x - 0.12, y, it.z + 0.1, 0.5, 0.2, 0.6, BASALT, false, TURF);
    g.box(it.x + 0.2, y, it.z - 0.2, 0.36, 0.32, 0.4, STONE_DARK, false, TURF_DARK);
    g.box(it.x - 0.26, y, it.z - 0.3, 0.3, 0.12, 0.26, BASALT, false, TURF);
    tuft(g, it.x - 0.3, y + 0.2, it.z + 0.2, 1);
    tuft(g, it.x + 0.14, y + 0.32, it.z - 0.2, 0.9);
  },

  // The foot of the falls: rings of foam on the sea and a black rock that splits the water. The falling water is
  // the stage's own (the lake lies two units above the sea in front of it); the spray is the animator's.
  falls(g, it) {
    const y = -WATER_DROP + 0.012;
    g.disc(it.x, y, it.z - 0.42, 0.9, FOAM, 16, 0.62);
    g.disc(it.x, y + 0.002, it.z - 0.5, 0.56, FOAM, 14, 0.2);
    g.disc(it.x, y + 0.004, it.z - 0.2, 1.3, shiftHex(SEA, 0.16), 18, 1.18);
    g.box(it.x, y, it.z - 0.62, 1.7, 0.1, 0.14, FOAM);
    g.box(it.x + 0.72, y - 0.06, it.z - 0.3, 0.3, 0.26, 0.3, BASALT, false, WEED);
    g.box(it.x - 0.8, y - 0.06, it.z - 0.4, 0.24, 0.16, 0.24, STONE_DARK, false, WEED);
  },

  rocks(g, it, y) {
    boulders(g, it.x, y, it.z, 1.2 * it.scale, it.x * 3 + it.z);
    boulders(g, it.x + 0.24, y, it.z + 0.26, 0.7 * it.scale, it.x + it.z * 5);
  },

  // Weed left by the tide: dark tangles lying flat, with the odd float.
  kelp(g, it, y) {
    for (let i = 0; i < 6; i++) {
      const len = 0.24 + rnd(i + it.x) * 0.3;
      g.push().at(it.x - 0.3 + rnd(i * 3 + it.z) * 0.6, y + 0.008, it.z - 0.3 + rnd(i * 7 + it.x) * 0.6).rotY(rnd(i * 11) * 3).box(0, 0, 0, len, 0.012, 0.05, i % 2 ? WEED : shiftHex(WEED, -0.06)).pop();
    }
    g.sphere(it.x + 0.12, y + 0.05, it.z + 0.2, 0.05, PUFFIN, 6);
    g.box(it.x - 0.2, y, it.z - 0.16, 0.2, 0.09, 0.16, BASALT, false, WEED);
  },

  // A boathouse of the cove: stone walls, a turf roof, an open mouth to the sea with a prow looking out of it.
  boathouse(g, it, y) {
    const k = it.scale,
      w = 0.62 * k,
      d = 0.74 * k,
      h = 0.26 * k;
    g.box(it.x - w / 2 + 0.05, y, it.z, 0.1, h, d, STONE).box(it.x + w / 2 - 0.05, y, it.z, 0.1, h, d, STONE_DARK).box(it.x, y, it.z - d / 2 + 0.05, w, h, 0.1, STONE);
    g.push().at(it.x, y + h, it.z).rotY(Math.PI / 2);
    g.roof(0, 0, 0, d + 0.08, 0.24 * k, w + 0.1, TURF);
    g.pop();
    g.box(it.x, y + h - 0.02, it.z + d / 2 + 0.03, w + 0.1, 0.035, 0.03, WOOL);
    g.box(it.x, y, it.z + d / 2 - 0.02, w - 0.2, h, 0.012, DARK);
    g.push().at(it.x, y + 0.02, it.z + d / 2 + 0.02).rotY(-Math.PI / 2).scale(0.5 * k);
    boat(g, 1.1);
    g.pop();
    tuft(g, it.x - 0.1, y + h + 0.2 * k, it.z, 0.7);
  },

  // A boat drawn up above the weed, on two rollers.
  hauled(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot);
    g.box(-0.22, 0, 0, 0.05, 0.04, 0.42, TIMBER).box(0.22, 0, 0, 0.05, 0.04, 0.42, TIMBER);
    g.at(0, 0.04, 0).rotX(0.12).scale(0.62 * it.scale);
    boat(g, 1.4);
    g.box(0, 0.14, 0.02, 1.0, 0.025, 0.03, WOOL);
    g.pop();
  },

  // A rowing boat riding to its stone, two oars shipped.
  rowboat(g, it) {
    g.push().at(it.x, -WATER_DROP - 0.03, it.z).rotY(it.rot).scale(it.scale * 0.8);
    boat(g, 1.4);
    g.box(0.05, 0.15, 0.06, 0.8, 0.02, 0.03, WOOL).box(-0.05, 0.15, -0.06, 0.8, 0.02, 0.03, WOOL);
    g.pop();
  },

  // The slip: a ramp of dressed stone running down into the sound, with a bollard and a coil of rope.
  slip(g, it, y) {
    for (let i = 0; i < 4; i++) g.box(it.x + 0.12 - i * 0.2, y - 0.02, it.z, 0.2, 0.1 - i * 0.022, 1.7, i % 2 ? STONE : shiftHex(STONE, -0.04));
    g.cyl(it.x + 0.22, y + 0.08, it.z - 0.5, 0.06, 0.05, 0.16, TAR, 7, STONE);
    g.cyl(it.x + 0.2, y + 0.08, it.z + 0.4, 0.1, 0.1, 0.04, mixHex(WOOL, '#9A8456', 0.6), 8);
    g.cyl(it.x + 0.2, y + 0.12, it.z + 0.4, 0.07, 0.07, 0.03, mixHex(WOOL, '#9A8456', 0.5), 8);
  },

  // A fish rack on the shore: two trestles and a rail with the catch hung in pairs.
  rack(g, it, y) {
    for (const s of [-0.34, 0.34]) {
      g.push().at(it.x + s, y, it.z).rotX(0.28).box(0, 0, 0, 0.035, 0.58, 0.035, TIMBER).pop();
      g.push().at(it.x + s, y, it.z).rotX(-0.28).box(0, 0, 0, 0.035, 0.58, 0.035, TIMBER).pop();
    }
    g.box(it.x, y + 0.53, it.z, 0.84, 0.03, 0.03, TIMBER);
    for (let i = 0; i < 6; i++) g.box(it.x - 0.3 + i * 0.12, y + 0.3 + (i % 2) * 0.03, it.z, 0.035, 0.22 - (i % 2) * 0.03, 0.02, i % 3 ? shiftHex(WOOL, -0.1) : mixHex(WOOL, PUFFIN, 0.25));
    g.box(it.x + 0.2, y, it.z + 0.3, 0.22, 0.12, 0.18, TIMBER, false, shiftHex(TIMBER, 0.08));
  },

  // A turf-roofed village house. `n` picks the size and the door.
  house(g, it, y) {
    const n = it.n ?? 1;
    if (n === 1) house(g, it.x, y, it.z - 0.08, 0.72, 0.3, 0.52, PUFFIN, 11);
    else if (n === 2) {
      house(g, it.x, y, it.z - 0.1, 0.82, 0.34, 0.54, WOOL, 12);
      // A bench under the window and a churn at the door.
      g.box(it.x + 0.18, y, it.z + 0.3, 0.3, 0.07, 0.08, TIMBER);
      g.cyl(it.x - 0.34, y, it.z + 0.3, 0.05, 0.04, 0.14, STONE, 7, WOOL);
    } else {
      house(g, it.x, y, it.z - 0.08, 0.7, 0.28, 0.5, SEA, 13);
      // Washing on a line, standing straight out in the wind.
      g.box(it.x - 0.3, y, it.z + 0.34, 0.03, 0.32, 0.03, TIMBER).box(it.x + 0.3, y, it.z + 0.34, 0.03, 0.32, 0.03, TIMBER);
      g.box(it.x, y + 0.3, it.z + 0.34, 0.6, 0.012, 0.012, DARK);
      for (const [dx, hex] of [[-0.16, WOOL], [0, SEA], [0.16, WOOL]] as const) g.push().at(it.x + dx, y + 0.3, it.z + 0.34).rotZ(1.0).box(0.06, -0.05, 0, 0.12, 0.09, 0.012, hex).pop();
    }
  },

  // The drying shed: slatted walls the wind blows through, fish and mutton hung inside, a turf roof.
  dryshed(g, it, y) {
    const w = 0.6,
      d = 0.46,
      h = 0.34;
    g.box(it.x, y, it.z - 0.08, w + 0.04, 0.07, d + 0.04, STONE);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.box(it.x + (dx * w) / 2, y + 0.07, it.z - 0.08 + (dz * d) / 2, 0.045, h, 0.045, TAR);
    for (let i = 0; i < 7; i++) g.box(it.x - w / 2 + 0.06 + i * 0.08, y + 0.07, it.z - 0.08 + d / 2, 0.035, h, 0.02, TAR);
    for (let i = 0; i < 5; i++) g.box(it.x + w / 2, y + 0.07, it.z - 0.08 - d / 2 + 0.07 + i * 0.08, 0.02, h, 0.035, TAR);
    g.box(it.x, y + 0.07, it.z - 0.08, w - 0.08, h - 0.06, d - 0.08, shiftHex(TAR, -0.02));
    for (let i = 0; i < 4; i++) g.box(it.x - 0.2 + i * 0.13, y + 0.16, it.z - 0.08 + d / 2 - 0.03, 0.04, 0.17, 0.012, shiftHex(WOOL, -0.08));
    turfRoof(g, it.x, y + 0.07 + h, it.z - 0.08, w, 0.2, d, 21);
  },

  // The village well: a ring of stone with a wooden lid and a bucket.
  well(g, it, y) {
    g.cyl(it.x, y, it.z, 0.2, 0.19, 0.16, STONE, 8, DARK);
    g.push().at(it.x, y + 0.16, it.z).rotZ(0.1).box(0, 0, 0.02, 0.36, 0.025, 0.3, TIMBER).pop();
    g.cyl(it.x + 0.3, y, it.z + 0.22, 0.05, 0.06, 0.1, TIMBER, 7, SEA);
    tuft(g, it.x - 0.3, y, it.z + 0.26, 0.9);
  },

  // A potato patch inside its own little wall: rows of earth and green tops.
  patch(g, it, y) {
    g.box(it.x, y, it.z, 0.78, 0.03, 0.74, mixHex(TAR, '#6A4A32', 0.6));
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) g.dome(it.x - 0.27 + i * 0.18, y + 0.03, it.z - 0.24 + j * 0.16, 0.045, j % 2 ? TURF : TURF_DARK, 5, 2, 0.9);
    for (let i = 0; i < 4; i++) {
      g.box(it.x - 0.33 + i * 0.22, y, it.z - 0.42, 0.2, 0.12 + rnd(i) * 0.05, 0.1, i % 2 ? STONE : STONE_DARK);
      g.box(it.x - 0.44, y, it.z - 0.3 + i * 0.2, 0.1, 0.11 + rnd(i + 4) * 0.05, 0.18, i % 2 ? STONE_DARK : STONE);
    }
  },

  // Hay drying on a rack: a low fence with the hay hung over it, combed by the wind.
  hayrack(g, it, y) {
    for (const s of [-0.32, 0, 0.32]) g.box(it.x + s, y, it.z, 0.035, 0.3, 0.035, TIMBER);
    for (const dy of [0.12, 0.26]) g.box(it.x, y + dy, it.z, 0.7, 0.02, 0.02, TIMBER);
    g.box(it.x, y + 0.1, it.z, 0.62, 0.2, 0.1, TURF_PALE, false, shiftHex(TURF_PALE, 0.06));
    for (let i = 0; i < 4; i++) g.push().at(it.x - 0.24 + i * 0.16, y + 0.06, it.z + 0.06).rotZ(-0.5).box(0, 0, 0, 0.03, 0.12, 0.02, TURF_PALE).pop();
    tuft(g, it.x + 0.3, y, it.z + 0.3, 0.9);
  },
};

// The one bridge: a tarred timber stair from the village shelf up to the headland. The walking surface is a ramp
// of road-coloured boards with a tread line at every third of a tile, carried on two black stringers with nothing
// between them and the sound; no rail, so nobody on it is hidden.
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const n = span.tiles.length,
    first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  if (span.along !== 'x' || n < 1) {
    for (const t of span.tiles) g.box(t.x, t.y - 0.1, t.z, 1, 0.1, 1, TAR, true, pal.path);
    return;
  }
  const dir = last.x >= first.x ? 1 : -1,
    step = n > 1 ? (last.y - first.y) / (n - 1) : 0,
    z = first.z;
  /** Height of the ramp at world x: a straight line through the tile centres, which is the line the walkers take. */
  const yAt = (x: number): number => first.y + (x - first.x) * dir * step;
  const xa = first.x - dir * 0.5,
    xb = last.x + dir * 0.5;
  const x0 = Math.min(xa, xb),
    x1 = Math.max(xa, xb);
  const z0 = z - 0.5,
    z1 = z + 0.5,
    T = 0.09;
  g.quad([x0, yAt(x0), z1], [x1, yAt(x1), z1], [x1, yAt(x1), z0], [x0, yAt(x0), z0], pal.path);
  g.quad([x0, yAt(x0) - T, z1], [x1, yAt(x1) - T, z1], [x1, yAt(x1), z1], [x0, yAt(x0), z1], TAR);
  g.quad([x0, yAt(x0) - T, z0], [x1, yAt(x1) - T, z0], [x1, yAt(x1) - T, z1], [x0, yAt(x0) - T, z1], shiftHex(TAR, -0.03));
  // Tread lines across the boards.
  const treads = n * 3;
  for (let i = 1; i < treads; i++) {
    const x = x0 + ((x1 - x0) * i) / treads;
    g.quad([x - 0.02, yAt(x - 0.02) + 0.004, z1], [x + 0.02, yAt(x + 0.02) + 0.004, z1], [x + 0.02, yAt(x + 0.02) + 0.004, z0], [x - 0.02, yAt(x - 0.02) + 0.004, z0], shiftHex(pal.path, -0.12));
  }
  // The stringers, a hand's depth below each edge, and a cross-bearer under every tile join.
  for (const sz of [z0 + 0.06, z1 - 0.06]) {
    g.quad([x0, yAt(x0) - T - 0.14, sz + 0.05], [x1, yAt(x1) - T - 0.14, sz + 0.05], [x1, yAt(x1) - T, sz + 0.05], [x0, yAt(x0) - T, sz + 0.05], shiftHex(TAR, 0.05));
    g.quad([x0, yAt(x0) - T - 0.14, sz - 0.05], [x1, yAt(x1) - T - 0.14, sz - 0.05], [x1, yAt(x1) - T - 0.14, sz + 0.05], [x0, yAt(x0) - T - 0.14, sz + 0.05], TAR);
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + i;
    g.box(x, yAt(x) - T - 0.2, z, 0.07, 0.08, 1.06, TIMBER);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the lighthouse on the headland. A ring of dry-stone, an eight-sided footing, a tall whitewashed tower that
 * narrows as it climbs with one broad band of puffin orange, a black gallery on brackets, the lantern, and over
 * it a roof of living turf with a weather arrow. The lamp and the beam are the animator's.
 */
function monument(g: Geo, pal: Palette): void {
  g.push().scale(HER);
  // The footing and the ring of stones round it.
  g.cyl(0, 0, 0, 0.56, 0.52, 0.12, STONE_DARK, 8, STONE);
  g.cyl(0, 0.12, 0, 0.44, 0.42, 0.1, STONE, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    g.box(Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5, 0.11, 0.06 + (i % 3) * 0.02, 0.1, i % 2 ? STONE : STONE_DARK);
  }
  // The tower in three drums: tarred at the foot, white, the orange band, white again.
  g.cyl(0, 0.22, 0, 0.4, 0.38, 0.22, TAR, 12);
  g.cyl(0, 0.44, 0, 0.38, 0.33, 0.72, WOOL, 12);
  g.cyl(0, 1.16, 0, 0.33, 0.305, 0.34, PUFFIN, 12);
  g.cyl(0, 1.5, 0, 0.305, 0.26, 0.72, WOOL, 12);
  // A thin dark course between the drums.
  for (const [y, r] of [[0.44, 0.39], [1.16, 0.335], [1.5, 0.31]] as const) g.cyl(0, y - 0.015, 0, r, r, 0.03, shiftHex(TAR, 0.06), 12);
  // The door with its white frame and a porch of turf, on the face the camera sees; small deep windows climbing round.
  g.box(0.12, 0.22, 0.385, 0.26, 0.46, 0.03, WOOL).box(0.12, 0.22, 0.4, 0.17, 0.4, 0.03, PUFFIN);
  g.box(0.12, 0.68, 0.42, 0.34, 0.035, 0.12, WOOL).pyramid(0.12, 0.715, 0.42, 0.36, 0.1, 0.14, TURF);
  for (const [a, y, r] of [[0.9, 0.86, 0.352], [0.2, 1.62, 0.3], [1.3, 1.92, 0.283], [0.55, 1.3, 0.324]] as const) {
    g.push().rotY(a - Math.PI / 4);
    g.box(0, y, r, 0.1, 0.16, 0.02, WOOL).box(0, y + 0.02, r + 0.008, 0.06, 0.12, 0.02, DARK);
    g.pop();
  }
  // The gallery: eight brackets, a black deck, a rail of posts and one ring.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.push().rotY(a).box(0, 2.1, 0.3, 0.05, 0.12, 0.12, TAR).pop();
  }
  g.cyl(0, 2.22, 0, 0.44, 0.44, 0.05, TAR, 12, shiftHex(TAR, 0.08));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.box(Math.cos(a) * 0.41, 2.27, Math.sin(a) * 0.41, 0.02, 0.13, 0.02, TAR);
  }
  g.cyl(0, 2.4, 0, 0.425, 0.425, 0.02, WOOL, 12);
  // The lantern: a pale lit drum behind eight black glazing bars, on a white kerb.
  g.cyl(0, 2.27, 0, 0.26, 0.26, 0.07, WOOL, 10);
  g.cyl(0, 2.34, 0, 0.2, 0.2, 0.38, GLOW, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    g.box(Math.cos(a) * 0.21, 2.34, Math.sin(a) * 0.21, 0.022, 0.38, 0.022, TAR);
  }
  g.cyl(0, 2.72, 0, 0.3, 0.3, 0.04, WOOL, 10);
  // The roof of turf, shaggy at the eaves, and the weather arrow on its rod.
  g.cone(0, 2.76, 0, 0.34, 0.36, TURF, 10);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g.push().at(Math.cos(a) * 0.3, 2.76, Math.sin(a) * 0.3).rotZ(-0.5).cone(0, 0, 0, 0.03, 0.12, i % 2 ? TURF_PALE : TURF_DARK, 4).pop();
  }
  g.cone(0, 2.98, 0, 0.14, 0.16, TURF_DARK, 8);
  g.box(0, 3.1, 0, 0.022, 0.3, 0.022, TAR);
  g.sphere(0, 3.3, 0, 0.04, pal.accent, 6);
  g.push().at(0, 3.4, 0).rotY(Math.PI / 4);
  g.box(0, 0, 0, 0.3, 0.025, 0.02, TAR);
  g.push().at(0.15, 0.012, 0).rotZ(-Math.PI / 2).pyramid(0, 0, 0, 0.09, 0.09, 0.02, pal.accent).pop();
  g.box(-0.14, -0.035, 0, 0.07, 0.1, 0.02, pal.accent);
  g.pop();
  g.pop();
}

// ───────────────────────────── the living islands ─────────────────────────────

/** A sea stack: a column of basalt that leans a little, banded, with turf on its head. */
function stack(g: Geo, h: number, w: number, lean: number, seed: number): void {
  g.push().rotZ(lean);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const r0 = w * (1 - i * 0.11),
      r1 = w * (1 - (i + 1) * 0.11);
    g.push().at((rnd(seed + i) - 0.5) * 0.08, (h * i) / n - 0.2, 0).rotY(i * 0.5 + seed);
    g.cyl(0, 0, 0, r0, r1, h / n + 0.2 / n, i % 2 ? shiftHex(BASALT, 0.035) : shiftHex(BASALT, -0.025), 6);
    g.pop();
  }
  g.cyl(0, h - 0.2, 0, w * 0.46, w * 0.3, 0.1, TURF_DARK, 6, TURF);
  tuft(g, 0, h - 0.1, 0, 1.2);
  g.pop();
}

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;

  // ── the sea fog ──
  // One bank of three pale lobes for every low tile near the islands. The bank comes in from the open sea at the
  // front, so each tile knows how far it is from there; the lobes stay under the cliff tops, so the high ground
  // is seen to be clear. Fog is a shape lying on the ground, not a tint.
  const near = (t: Tile): boolean => {
    if (!isWater(t)) return true;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!isWater(map.tile(t.x + dx, t.z + dz))) return true;
    return false;
  };
  const fogTiles = map.tiles.filter((t) => isLow(t) && near(t));
  const front = Math.max(...fogTiles.map((t) => t.z + t.x * 0.35));
  const span = Math.max(1, front - Math.min(...fogTiles.map((t) => t.z + t.x * 0.35)));
  const pg = new Geo();
  pg.dome(0, 0, 0, 0.44, FOAM, 8, 3, 0.3);
  pg.dome(0.3, 0.02, 0.2, 0.28, shiftHex(FOAM, -0.03), 7, 2, 0.36);
  pg.dome(-0.26, 0.01, -0.22, 0.24, FOAM, 7, 2, 0.36);
  const fog = new THREE.InstancedMesh(
    pg.build(),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false }),
    Math.max(1, fogTiles.length),
  );
  fog.count = 0;
  fog.frustumCulled = false;
  fog.renderOrder = 3;
  group.add(fog);

  // A mark at the foot of every tower the fog has shortened: a broken pale ring with three wisps, so that which
  // towers are in it never depends on reading the fog's colour.
  const sg = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    sg.push().rotY(a);
    for (let k = 0; k < 5; k++) sg.push().rotY(k * 0.3).box(0.5, 0, 0, 0.07, 0.05, 0.16, FOAM).pop();
    sg.push().at(0.5, 0.05, 0.1).rotZ(0.5).box(0, 0, 0, 0.2, 0.03, 0.05, FOAM).pop();
    sg.pop();
  }
  const skirts = new THREE.InstancedMesh(sg.build(), flatMaterial(), 96);
  skirts.count = 0;
  skirts.frustumCulled = false;
  group.add(skirts);

  // ── Her lamp and her beam ──
  const mon = map.monument;
  const lampY = mon.y + LAMP_Y * HER;
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.4, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), glowMat);
  glow.position.set(mon.x, lampY, mon.z);
  group.add(glow);
  // Two flat wedges of light, back to back, turning slowly. They are faint in clear air and strong in fog.
  const bg = new Geo();
  for (const s of [-1, 1]) {
    bg.quad([0, 0, 0], [s * 3.4, -0.1, -0.5], [s * 3.4, -0.1, 0.5], [0, 0, 0], GLOW, true);
    bg.quad([0, 0, 0], [s * 3.4, -0.1, 0.5], [s * 3.4, -0.1, -0.5], [0, 0, 0], GLOW, true);
    bg.quad([0, 0, 0], [s * 3.4, 0.22, 0], [s * 3.4, -0.4, 0], [0, 0, 0], GLOW, true);
    bg.quad([0, 0, 0], [s * 3.4, -0.4, 0], [s * 3.4, 0.22, 0], [0, 0, 0], GLOW, true);
  }
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false });
  const beam = new THREE.Mesh(bg.build(), beamMat);
  beam.position.set(mon.x, lampY, mon.z);
  beam.rotation.y = 0.6;
  beam.renderOrder = 4;
  group.add(beam);

  // ── the falls ──
  // Pale streaks that slide down the face of the fall and puffs of spray that rise from its foot, all one mesh.
  const lipTiles = map.tiles.filter((t) => t.type === 'WATER' && t.y >= FOG.ceiling && map.tile(t.x, t.z + 1)?.type === 'WATER' && map.tile(t.x, t.z + 1)!.y < t.y);
  const STREAKS = lipTiles.length * 5,
    PUFFS = lipTiles.length * 3;
  const fg = new Geo();
  fg.box(0, -0.5, 0, 1, 1, 1, FOAM, true);
  const falls = new THREE.InstancedMesh(fg.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }), Math.max(1, STREAKS + PUFFS));
  falls.count = lipTiles.length ? STREAKS + PUFFS : 0;
  falls.frustumCulled = false;
  falls.renderOrder = 2;
  group.add(falls);

  // ── the wind sock ──
  const sockAt = def.map.scenery.find((s) => s.type === 'windsock');
  const wg = new Geo();
  for (let i = 0; i < 4; i++) wg.push().at(0.07 + i * 0.13, 0, 0).rotZ(-Math.PI / 2).cyl(0, -0.065, 0, 0.085 - i * 0.014, 0.07 - i * 0.014, 0.13, i % 2 ? WOOL : PUFFIN, 7).pop();
  const sock = new THREE.Mesh(wg.build(), flatMaterial());
  if (sockAt) sock.position.set(sockAt.x, groundAt(sockAt.x, sockAt.z) + 1.06, sockAt.z);
  sock.rotation.set(0, 0.2, -0.18);
  sock.visible = !!sockAt;
  group.add(sock);

  // ── the giant and the witch, asleep ──
  // Two stacks at the back of the sound: his broad and leaning, hers thin with a gap at the foot. When wave 10
  // wakes them they sink out of the sea, and they are not there afterwards.
  const kg = new Geo();
  kg.push().at(STACKS.giant[0], -WATER_DROP, STACKS.giant[1]);
  stack(kg, 2.5, 0.46, 0.07, 3);
  kg.disc(0, 0.014, 0, 0.66, FOAM, 14, 0.56);
  kg.pop();
  kg.push().at(STACKS.witch[0], -WATER_DROP, STACKS.witch[1]);
  // Her two legs with the sea showing between them, then the thin body and the pointed head.
  kg.box(-0.14, -0.2, 0, 0.14, 0.9, 0.24, shiftHex(BASALT, -0.02)).box(0.14, -0.2, 0, 0.14, 0.9, 0.24, shiftHex(BASALT, 0.03));
  kg.push().at(0, 0.66, 0);
  stack(kg, 1.2, 0.26, -0.05, 8);
  kg.pop();
  kg.disc(0, 0.014, 0, 0.46, FOAM, 12, 0.38);
  kg.pop();
  const stacks = new THREE.Mesh(kg.build(), flatMaterial());
  group.add(stacks);
  const bossOut = (): boolean => sim.phase === 'victory' || sim.waveIndex >= 10 || sim.enemies.some((e) => e.kind === 'boss');
  let woken = bossOut(),
    sunk = woken ? 1 : 0;

  // ── sea birds ──
  // Three on one slow wheel over the sound, each with its wings set.
  const dg = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + i * 0.5,
      r = 1.4 + i * 0.5;
    dg.push().at(Math.cos(a) * r, i * 0.3, Math.sin(a) * r).rotY(-a);
    dg.box(0, 0, 0, 0.07, 0.05, 0.2, WOOL).box(0, 0.01, 0.12, 0.03, 0.025, 0.06, PUFFIN);
    for (const s of [-1, 1]) dg.push().rotZ(s * 0.25).box(s * 0.14, 0.02, 0, 0.26, 0.015, 0.1, WOOL).box(s * 0.3, 0.02, -0.01, 0.1, 0.015, 0.07, DARK).pop();
    dg.pop();
  }
  const birds = new THREE.Mesh(dg.build(), flatMaterial());
  birds.position.set(13, 4.4, 2.5);
  if (calm) birds.rotation.y = 0.8;
  group.add(birds);

  const dummy = new THREE.Object3D();
  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    // The view's own fog follows the simulation's, eased, so that a fog cut short by the end of a wave thins away
    // instead of vanishing.
    const want = fogLevel(sim);
    level += (want - level) * (calm ? 1 : Math.min(1, dt * 3));
    if (Math.abs(want - level) < 0.002) level = want;

    // ── the bank over the low ground ──
    if (level > 0.004) {
      let n = 0;
      for (const t of fogTiles) {
        // 0 at the open sea in front, 1 at the back of the sound: the bank arrives from the front.
        const far = (front - (t.z + t.x * 0.35)) / span;
        const k = ease(Math.min(1, Math.max(0, level * 1.9 - far) / 0.9));
        if (k <= 0.01) continue;
        const seed = t.x * 7 + t.z * 13;
        const drift = calm ? 0 : Math.sin(time * 0.23 + seed) * 0.12;
        const base = isWater(t) ? t.y - WATER_DROP : t.y;
        dummy.position.set(t.x + drift, base + 0.2 + (calm ? 0 : Math.sin(time * 0.4 + seed * 0.7) * 0.03), t.z + drift * 0.4);
        dummy.rotation.set(0, (seed % 6) * 1.05, 0);
        // Thin over the road, so that whoever walks it is still seen.
        const wide = isPath(t) ? 0.55 : 1;
        dummy.scale.set(wide * k, 0.5 + 0.5 * k, wide * k);
        dummy.updateMatrix();
        fog.setMatrixAt(n++, dummy.matrix);
      }
      fog.count = n;
      fog.instanceMatrix.needsUpdate = true;
    } else if (fog.count) fog.count = 0;

    // ── the mark on each tower in it ──
    let s = 0;
    if (want >= 1 || level > 0.85) {
      for (const t of sim.towers) {
        if (s >= 96 || !standsLow(sim, t)) continue;
        const tile = map.tile(t.x, t.z);
        dummy.position.set(t.cx, (tile?.y ?? 0) - (t.water ? WATER_DROP : 0) + 0.05, t.cz);
        dummy.rotation.set(0, calm ? 0 : time * 0.25 + t.id, 0);
        dummy.scale.setScalar(sim.towerDef(t).footprint > 1 ? 1.9 : 1);
        dummy.updateMatrix();
        skirts.setMatrixAt(s++, dummy.matrix);
      }
      skirts.instanceMatrix.needsUpdate = true;
    }
    skirts.count = s;

    // ── Her lamp ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.8);
    const rolling = want > 0 && want < 1 && level < want ? 1 : 0;
    glowMat.opacity = 0.22 + 0.14 * pulse + 0.3 * level + 0.2 * rolling * (calm ? 1 : 0.5 + 0.5 * Math.sin(time * 4));
    glow.scale.setScalar(0.9 + 0.12 * pulse + 0.35 * level);
    beamMat.opacity = 0.07 + 0.3 * level;
    if (!calm) beam.rotation.y = 0.6 + time * 0.35;

    // ── the falls ──
    if (lipTiles.length) {
      let i = 0;
      for (const t of lipTiles) {
        const top = t.y - WATER_DROP,
          foot = (map.tile(t.x, t.z + 1)?.y ?? 0) - WATER_DROP,
          drop = top - foot;
        for (let k = 0; k < 5; k++) {
          const u = calm ? (k * 0.2 + 0.1) % 1 : (time * (0.28 + k * 0.03) + k * 0.2 + t.x * 0.37) % 1;
          dummy.position.set(t.x - 0.38 + k * 0.19, top - drop * u * u, t.z + 0.515);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.1, 0.24 + 0.6 * u, 0.02);
          dummy.updateMatrix();
          falls.setMatrixAt(i++, dummy.matrix);
        }
        for (let k = 0; k < 3; k++) {
          const u = calm ? 0.4 : (time * 0.22 + k / 3 + t.x * 0.21) % 1;
          const r = 0.1 + 0.22 * u;
          dummy.position.set(t.x - 0.25 + k * 0.25, foot + 0.1 + u * 0.5, t.z + 0.7 + u * 0.3);
          dummy.rotation.set(0.6, k, 0.4);
          dummy.scale.setScalar(r * (1 - u * 0.5));
          dummy.updateMatrix();
          falls.setMatrixAt(i++, dummy.matrix);
        }
      }
      falls.instanceMatrix.needsUpdate = true;
    }

    // ── the wind sock: it stands out and shivers ──
    if (!calm && sockAt) {
      sock.rotation.z = -0.14 + Math.sin(time * 2.1) * 0.05 + Math.sin(time * 0.37) * 0.07;
      sock.rotation.y = 0.2 + Math.sin(time * 0.29) * 0.22;
    }

    // ── the stacks ──
    if (!woken && bossOut()) woken = true;
    if (woken && sunk < 1) sunk = calm ? 1 : Math.min(1, sunk + dt / 2.4);
    stacks.visible = sunk < 1;
    stacks.position.y = -3.4 * ease(sunk);

    // ── birds ──
    if (!calm) {
      birds.rotation.y = time * 0.13;
      birds.position.y = 4.4 + Math.sin(time * 0.4) * 0.14;
    }
  };
}

// ───────────────────────────── the sky ─────────────────────────────

const HORIZON = 'calc(var(--foot, 90px) + 12vmin)';

export const faroe: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Skerry Hopper: a small sea-thing that goes on one leg at dusk, one eye, a wet tail.
    runner: { body: '#3F7F88', trim: DARK, prop: WOOL, head: -1, features: ['eye', 'tail'] },
    // Wrack Walker: a footman grown over with weed, heather-dark, a crest of bladderwrack.
    soldier: { body: '#6E4E7C', trim: '#3E5A3A', prop: WOOL, head: 1, features: ['crest', 'eyes'], pale: '#E4F2D6' },
    // Whalebone Warder: it carries a whale's shoulder blade for a shield.
    shieldbearer: { body: '#5A5070', trim: WOOL, prop: shiftHex(WOOL, -0.05), head: -1, features: ['tusks', 'eyes'], slab: true },
    // Storm Skua: a dark sea bird that would rather take your lunch than catch its own.
    flyer: { body: '#5B4A44', trim: WOOL, prop: PUFFIN, head: -1, features: ['beak', 'plumeTail'] },
    // Turf Troll: a hill that has got up, earth below and grass on its back.
    brute: { body: '#7B5E46', trim: TURF_DARK, prop: BASALT, head: -1, features: ['tusks', 'ears'], pale: '#F1E9C8' },
  },
  eggs: {
    // A puffin that feels the cold: black back, white front, the famous beak, and a jumper with one pale band.
    'faroe.puffin': (g) => {
      g.push().rotY(Math.PI / 4);
      g.box(-0.04, 0, 0, 0.03, 0.04, 0.05, PUFFIN).box(0.04, 0, 0, 0.03, 0.04, 0.05, PUFFIN);
      g.box(0, 0.04, 0, 0.15, 0.15, 0.13, SEA);
      g.box(0, 0.09, 0, 0.156, 0.03, 0.136, WOOL).box(0, 0.04, 0, 0.156, 0.02, 0.136, PUFFIN);
      g.box(0, 0.19, 0.01, 0.12, 0.1, 0.11, DARK).box(0, 0.19, 0.06, 0.09, 0.08, 0.02, WOOL);
      g.push().at(0, 0.21, 0.08).rotX(Math.PI / 2).pyramid(0, 0, 0, 0.05, 0.09, 0.07, PUFFIN).pop();
      g.box(-0.035, 0.25, 0.068, 0.02, 0.02, 0.01, DARK).box(0.035, 0.25, 0.068, 0.02, 0.02, 0.01, DARK);
      g.pop();
    },
    // A sheep that has found the best grass in the village, which is on the roof.
    'faroe.roofSheep': (g) => {
      g.push().rotY(Math.PI / 4);
      for (const [dx, dz] of [[-0.05, -0.07], [0.05, -0.07], [-0.05, 0.07], [0.05, 0.07]] as const) g.box(dx, 0, dz, 0.03, 0.08, 0.03, DARK);
      g.box(0, 0.07, 0, 0.17, 0.14, 0.25, WOOL);
      // Head down, grazing, with a tuft in its mouth.
      g.push().at(0, 0.1, 0.14).rotX(0.9).box(0, 0, 0, 0.09, 0.1, 0.1, DARK).pop();
      g.box(0, 0.0, 0.22, 0.03, 0.05, 0.02, TURF_PALE);
      g.pop();
    },
    // A letter box on a post, facing the sea, with its flag up: somebody is expecting an answer.
    'faroe.letterBox': (g, pal) => {
      g.push().rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.035, 0.2, 0.035, TIMBER);
      g.box(0, 0.2, 0, 0.14, 0.1, 0.2, pal.accent).roof(0, 0.3, 0, 0.14, 0.05, 0.2, pal.accent);
      g.box(0, 0.25, 0.102, 0.09, 0.016, 0.008, DARK);
      g.box(0.078, 0.24, -0.04, 0.012, 0.14, 0.02, WOOL).box(0.078, 0.33, -0.01, 0.012, 0.05, 0.07, WOOL);
      g.pop();
    },
  },
  skyShapes: [
    // Far: the sun behind high cloud, and two more islands on the horizon, each a green wedge with a sheer end.
    { depth: 0, css: 'right:22%;top:9%;width:11vmin;height:11vmin;border-radius:50%;background:radial-gradient(#FFFDF0 40%,rgba(255,253,240,.5) 70%,rgba(255,253,240,0));box-shadow:0 0 12vmin 5vmin rgba(255,253,240,.32)' },
    {
      depth: 0,
      name: 'isles',
      css: `left:-9%;bottom:${HORIZON};width:58%;height:11vmin;background:linear-gradient(#7FA48C,#8FAFA6 60%,#A5BDB8);opacity:.5;clip-path:polygon(0 100%,0 62%,12% 46%,26% 24%,40% 8%,46% 4%,48% 62%,50% 100%,60% 100%,62% 70%,64% 50%,76% 40%,88% 34%,90% 76%,91% 100%)`,
    },
    {
      depth: 0,
      css: `right:-9%;bottom:${HORIZON};width:44%;height:8vmin;background:linear-gradient(#86A894,#A5BDB8);opacity:.4;clip-path:polygon(0 100%,2% 60%,4% 16%,10% 6%,30% 30%,52% 48%,78% 66%,100% 74%,100% 100%)`,
    },
    // Mid: the far sea as a band of light, and one long shaft of sun coming down through a gap.
    { depth: 1, css: `left:-9%;bottom:calc(${HORIZON} - 7vmin);width:118%;height:7vmin;background:linear-gradient(rgba(61,135,152,.36),rgba(61,135,152,.1));` },
    {
      depth: 1,
      css: 'right:12%;top:-6%;width:26vmin;height:64%;background:linear-gradient(rgba(255,253,235,.2),rgba(255,253,235,0));clip-path:polygon(40% 0,60% 0,100% 100%,0 100%);filter:blur(9px)',
      motion: { kind: 'breathe', period: 18, amount: 0.4 },
    },
    {
      depth: 1,
      css: 'left:-4%;top:20%;width:52%;height:4vmin;border-radius:50%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5) 40%,transparent);filter:blur(4px)',
      motion: { kind: 'sway', period: 60, x: 5 },
    },
    // Near: banks of cloud that cross on the wind, quicker here than anywhere else in the campaign, and a far
    // shower hanging under one of them.
    {
      depth: 2,
      css: 'left:-30vw;top:10%;width:48vmin;height:9vmin;border-radius:5vmin;background:rgba(255,255,255,.66);box-shadow:10vmin 3vmin 0 -1.5vmin rgba(255,255,255,.52),-9vmin 2.5vmin 0 -2vmin rgba(255,255,255,.46)',
      motion: { kind: 'cross', period: 130 },
    },
    {
      depth: 2,
      css: 'left:-60vw;top:27%;width:38vmin;height:7vmin;border-radius:4vmin;background:rgba(238,244,240,.6);box-shadow:8vmin 2.5vmin 0 -1.5vmin rgba(238,244,240,.46)',
      motion: { kind: 'cross', period: 165 },
    },
    {
      depth: 2,
      css: 'left:8%;top:17%;width:22vmin;height:24vmin;background:repeating-linear-gradient(102deg,rgba(255,255,255,0) 0 1.1vmin,rgba(255,255,255,.2) 1.1vmin 1.3vmin);mask-image:linear-gradient(#000,transparent);-webkit-mask-image:linear-gradient(#000,transparent);opacity:.7',
      motion: [{ kind: 'sway', period: 80, x: 6 }, { kind: 'breathe', period: 14, amount: 0.4 }],
    },
    // Front: the Atlantic swell, three lines at three speeds.
    {
      depth: 3,
      css: `left:-34vmin;bottom:calc(${HORIZON} - 13vmin);width:calc(100% + 68vmin);height:1.6vmin;background:${swell('#F4F7F2')} 0 0/30vmin 1.6vmin repeat-x;opacity:.3`,
      motion: [{ kind: 'slide', period: 46, x: 30 }, { kind: 'bob', period: 8, y: 0.4 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:1.8vmin;background:${swell('#F4F7F2')} 0 0/36vmin 1.8vmin repeat-x;opacity:.26`,
      motion: [{ kind: 'slide', period: 40, x: 36 }, { kind: 'bob', period: 10, y: 0.5 }],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:4%;width:calc(100% + 68vmin);height:2vmin;background:${swell('#3D8798')} 0 0/42vmin 2vmin repeat-x;opacity:.22`,
      motion: [{ kind: 'slide', period: 34, x: 42 }, { kind: 'bob', period: 7, y: 0.55 }],
    },
  ],
  /** The Champion as a fowler of the bird cliffs: a knitted cap, a patterned jumper, and the long pole with its net. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, TAR).box(0.1, 0, 0, 0.13, 0.42, 0.15, TAR);
    g.box(-0.1, 0, 0.02, 0.15, 0.08, 0.2, mixHex(WOOL, '#8A6A4C', 0.5)).box(0.1, 0, 0.02, 0.15, 0.08, 0.2, mixHex(WOOL, '#8A6A4C', 0.5));
    g.box(0, 0.42, 0, 0.46, 0.52, 0.28, SEA);
    // The jumper's band: a row of pale squares, a plain geometric knit.
    g.box(0, 0.74, 0, 0.47, 0.1, 0.29, shiftHex(SEA, -0.1));
    for (let i = 0; i < 5; i++) g.box(-0.18 + i * 0.09, 0.765, 0.146, 0.045, 0.045, 0.008, WOOL);
    g.box(0, 0.42, 0, 0.47, 0.05, 0.29, WOOL);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, SEA).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, SEA);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    // The cap: knitted, striped, its point fallen over to one side.
    g.cyl(0, 1.14, 0, 0.17, 0.15, 0.1, pal.accent, 8).cyl(0, 1.24, 0, 0.15, 0.08, 0.1, TAR, 8);
    g.push().at(0.04, 1.33, 0).rotZ(-0.9).cyl(0, 0, 0, 0.08, 0.03, 0.14, pal.accent, 6).pop();
    // The fowling pole: a long shaft, a forked head and a triangle of net between the arms.
    g.box(0.36, 0.06, 0.1, 0.04, 1.3, 0.04, TIMBER);
    g.push().at(0.36, 1.36, 0.1).rotZ(0.35).box(0, 0, 0, 0.03, 0.5, 0.03, TIMBER).pop();
    g.push().at(0.36, 1.36, 0.1).rotZ(-0.35).box(0, 0, 0, 0.03, 0.5, 0.03, TIMBER).pop();
    g.quad([0.2, 1.82, 0.1], [0.52, 1.82, 0.1], [0.36, 1.4, 0.1], [0.2, 1.82, 0.1], WOOL, true);
    g.quad([0.52, 1.82, 0.1], [0.2, 1.82, 0.1], [0.36, 1.4, 0.1], [0.52, 1.82, 0.1], WOOL, true);
  },
  animate,
};
