import * as THREE from 'three';
import { CURRENT, atlantis as def } from '../../data/worlds/atlantis';
import type { Palette } from '../../data/types';
import { currentState } from '../../sim/events/atlantis';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { drownedColossus } from '../bosses/drownedColossus';
import { lanternjaw } from '../bosses/lanternjaw';
import { mixHex, shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { svgUrl, swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('lanternjaw', lanternjaw);
registerBoss('drownedColossus', drownedColossus);

/**
 * Atlantis: a drowned city on the sea bed. The board is pale sand and marble under green-blue water, the road
 * is the one warm thing on it (old terracotta paving), and wherever a tile is `~` the sea bed is simply not there:
 * open deep water, dark, with a paler shelf round its lip. Everything here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const MARBLE = C.marble!,
  SAND = C.sand!,
  KELP = C.kelp!,
  CORAL = C.coral!,
  ABYSS = C.abyss!,
  BRONZE = C.bronze!;
/** Marble that has been under the sea a long while: cooler and a little greener than the cut stone. */
const STONE = mixHex(MARBLE, ABYSS, 0.14);
const STONE_DARK = mixHex(MARBLE, ABYSS, 0.3);
const VERDIGRIS = mixHex(mixHex(KELP, MARBLE, 0.45), ABYSS, 0.12);
const KELP_PALE = mixHex(KELP, SAND, 0.4);
const KELP_DARK = mixHex(KELP, ABYSS, 0.4);
const CORAL_PALE = mixHex(CORAL, MARBLE, 0.5);
const CORAL_DEEP = mixHex(CORAL, ABYSS, 0.25);
const SAND_DARK = mixHex(SAND, ABYSS, 0.16);
const DARK = '#1B2E48';
const FOAM = '#F2FAFB';
const GLOW = '#FFF1C7';

const MAP = new GameMap(def.map);
/** Where the stage draws open water: a little under the level of the tile. */
const WATER_Y = -0.1;
/** Her is drawn larger than life; the lantern's height is shared with the animator. */
const HER = 1.34,
  LAMP_Y = 2.6;
/** The temple front's standing columns: well short of Her. */
const TEMPLE = 1.7;

/** Repeatable scatter: the sea bed must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/**
 * The Colonnade, tile by tile in the order the march walks it: where each tile is, how high its walking surface
 * is (the arch's deck included), which way the road leaves it, and whether it is on the arch.
 */
const ROAD = MAP.groundRoutes[0]!;
const STREET = ROAD.points.slice(CURRENT.from, CURRENT.to + 1).map((p, k) => {
  const i = CURRENT.from + k,
    a = ROAD.points[Math.min(i, CURRENT.to - 1)]!,
    b = ROAD.points[Math.min(i, CURRENT.to - 1) + 1]!;
  return { x: p.x, y: p.y, z: p.z, dx: Math.sign(b.x - a.x), dz: Math.sign(b.z - a.z), deck: ROAD.deck[i]! };
});
/** The turn about the upright axis that points a thing made facing +x down the road. */
const heading = (dx: number, dz: number): number => Math.atan2(-dz, dx);

/** A fluted column: plinth, shaft and a plain cushion capital. `h` is the whole height; a broken one has no capital. */
function column(g: Geo, x: number, y: number, z: number, h: number, whole = true, r = 0.15, hex = STONE): void {
  g.box(x, y, z, r * 2.5, 0.07, r * 2.5, STONE_DARK);
  g.cyl(x, y + 0.07, z, r, r * 0.86, h - (whole ? 0.2 : 0.07), hex, 8, whole ? hex : STONE_DARK);
  if (whole) g.cyl(x, y + h - 0.13, z, r * 0.9, r * 1.25, 0.06, hex, 8).box(x, y + h - 0.07, z, r * 2.7, 0.07, r * 2.7, MARBLE);
  // Flutes: three dark hairlines on the faces the camera sees.
  for (const a of [0.35, 0.95, 1.55]) g.box(x + Math.cos(a) * r * 0.93, y + 0.14, z + Math.sin(a) * r * 0.93, 0.02, h * 0.62, 0.02, STONE_DARK);
}

/** A column drum lying on its side along x. */
function drum(g: Geo, x: number, y: number, z: number, r: number, len: number, turn: number): void {
  g.push().at(x, y + r, z).rotY(turn).rotZ(Math.PI / 2).cyl(0, -len / 2, 0, r, r, len, STONE, 8, STONE_DARK).pop();
}

/** Branching coral: a short trunk and a few fingers, each a little paler than the last. */
function branch(g: Geo, x: number, y: number, z: number, k: number, seed: number, hex = CORAL): void {
  g.push().at(x, y, z).rotY(rnd(seed) * 6);
  g.cyl(0, 0, 0, 0.07 * k, 0.05 * k, 0.16 * k, CORAL_DEEP, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd(seed + i) * 0.8,
      lean = 0.35 + rnd(seed + i * 3) * 0.35,
      len = (0.2 + rnd(seed + i * 7) * 0.2) * k;
    g.push().at(0, 0.13 * k, 0).rotY(a).rotZ(-lean);
    g.box(0, 0, 0, 0.055 * k, len, 0.055 * k, hex).box(0, len, 0, 0.07 * k, 0.05 * k, 0.07 * k, CORAL_PALE);
    g.push().at(0, len * 0.55, 0).rotZ(0.9).box(0, 0, 0, 0.04 * k, len * 0.5, 0.04 * k, hex).pop();
    g.pop();
  }
  g.pop();
}

/** A tuft of sea grass: a few thin blades leaning apart. */
function tuft(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  for (let i = 0; i < 4; i++) {
    const a = rnd(seed + i) * 6.3;
    g.push().at(x + Math.cos(a) * 0.05 * k, y, z + Math.sin(a) * 0.05 * k).rotY(a).rotZ(0.25 + rnd(seed + i * 5) * 0.3);
    g.box(0, 0, 0, 0.035 * k, (0.16 + rnd(seed + i * 9) * 0.16) * k, 0.02 * k, i % 2 ? KELP : KELP_PALE);
    g.pop();
  }
}

/** An amphora standing upright, foot at `y`. */
function amphora(g: Geo, x: number, y: number, z: number, k: number, hex = CORAL_DEEP): void {
  g.cyl(x, y, z, 0.03 * k, 0.11 * k, 0.16 * k, hex, 7).cyl(x, y + 0.16 * k, z, 0.11 * k, 0.05 * k, 0.12 * k, hex, 7);
  g.cyl(x, y + 0.28 * k, z, 0.04 * k, 0.06 * k, 0.07 * k, hex, 7, DARK);
  g.box(x + 0.09 * k, y + 0.2 * k, z, 0.025 * k, 0.12 * k, 0.03 * k, hex).box(x - 0.09 * k, y + 0.2 * k, z, 0.025 * k, 0.12 * k, 0.03 * k, hex);
}

const scenery: WorldArt['scenery'] = {
  /**
   * The floor of the city, tile by tile. Building ground is clean rippled sand; a HIGH tile is a framed marble
   * slab; scenery ground is rougher (stones, weed, a wash of darker sand), so that where a tower may stand is
   * told by pattern as well as by the checker. The road gets a row of small paler stones down each open edge.
   */
  seabed(g, _it, _y, pal) {
    for (const t of MAP.tiles) {
      const y = t.y + 0.005,
        seed = t.x * 31 + t.z * 17;
      if (isPath(t)) {
        if (MAP.bridgeOver(t.x, t.z)) continue;
        for (const [dx, dz] of SIDES) {
          const nb = MAP.tile(t.x + dx, t.z + dz);
          if (isPath(nb) || (nb && nb.y > t.y)) continue;
          for (const s of [-0.34, -0.11, 0.12, 0.35])
            g.box(t.x + dx * 0.45 + (dx ? 0 : s), y - 0.004, t.z + dz * 0.45 + (dz ? 0 : s), dx ? 0.06 : 0.17, 0.008, dz ? 0.06 : 0.17, (Math.round(s * 9) + t.x + t.z) % 3 ? shiftHex(pal.path, -0.09) : MARBLE);
        }
      } else if (t.type === 'HIGH') {
        // A marble slab with a border and four bronze studs: the best seats in the city.
        const edge = shiftHex(pal.high, -0.09);
        g.box(t.x, y - 0.004, t.z + 0.4, 0.86, 0.008, 0.05, edge).box(t.x, y - 0.004, t.z - 0.4, 0.86, 0.008, 0.05, edge);
        g.box(t.x + 0.4, y - 0.004, t.z, 0.05, 0.008, 0.86, edge).box(t.x - 0.4, y - 0.004, t.z, 0.05, 0.008, 0.86, edge);
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.box(t.x + sx * 0.4, y - 0.002, t.z + sz * 0.4, 0.07, 0.008, 0.07, BRONZE);
      } else if (t.type === 'BUILD') {
        // Two ripple marks, all lying the way the water runs.
        for (let i = 0; i < 2; i++) {
          const len = 0.24 + rnd(seed + i) * 0.2;
          g.push().at(t.x - 0.2 + rnd(seed + i * 5) * 0.4, y, t.z - 0.2 + i * 0.4).rotY(0.2 + (rnd(seed + i * 9) - 0.5) * 0.3);
          g.box(0, -0.003, 0, len, 0.006, 0.03, shiftHex(pal.ground, -0.045)).box(len * 0.15, -0.003, 0.06, len * 0.5, 0.006, 0.022, shiftHex(pal.ground, 0.035));
          g.pop();
        }
      } else if (t.type === 'SCENERY') {
        g.quad([t.x - 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z + 0.5], [t.x + 0.5, y, t.z - 0.5], [t.x - 0.5, y, t.z - 0.5], mixHex(pal.ground, SAND_DARK, 0.55), true);
        g.disc(t.x + (rnd(seed) - 0.5) * 0.3, y + 0.002, t.z + (rnd(seed + 1) - 0.5) * 0.3, 0.3 + rnd(seed + 2) * 0.12, SAND_DARK, 7);
        for (let i = 0; i < 3; i++) {
          const px = t.x - 0.36 + rnd(seed + i * 3) * 0.72,
            pz = t.z - 0.36 + rnd(seed + i * 4) * 0.72;
          if (rnd(seed + i * 11) > 0.5) g.dome(px, y, pz, 0.05 + rnd(seed + i) * 0.04, i % 2 ? STONE_DARK : STONE, 5, 2, 0.6);
          else tuft(g, px, y, pz, 0.7, seed + i * 13);
        }
      }
    }
  },

  /**
   * Open deep water. The stage draws each `~` tile as a pond: a moving surface with a foam line where it meets
   * the land. Under the sea that is the wrong picture, so every such tile is floored over here, a hair above the
   * stage's own water, with what the camera would see looking down into a hole from its near side: the two far
   * walls going down in three courses that darken, and below them the deep, darker again towards the middle.
   * The motes that rise out of it are the animator's. The canal under the island's wall and behind the arch is filled with coral heads.
   */
  deeps(g, _it, _y, pal) {
    const courses = [
      [0.43, 0.14, mixHex(pal.cliff, SAND, 0.25)],
      [0.29, 0.16, shiftHex(pal.cliff, -0.1)],
      [0.16, 0.12, mixHex(pal.cliff, pal.waterDeep, 0.65)],
    ] as const;
    const core = mixHex(pal.waterDeep, DARK, 0.55);
    for (const t of MAP.tiles) {
      if (!isWater(t)) continue;
      const y = t.y + WATER_Y + 0.004;
      g.box(t.x, y - 0.004, t.z, 1, 0.004, 1, pal.waterDeep);
      // The darkest water keeps clear of every bank: further from a far wall, which leans in, than from a near lip.
      const inset = (dx: number, dz: number): number => (isLand(MAP.tile(t.x + dx, t.z + dz)) ? (dx > 0 || dz > 0 ? 0.24 : 0.5) : 0);
      const x0 = t.x - 0.5 + inset(-1, 0),
        x1 = t.x + 0.5 - inset(1, 0),
        z0 = t.z - 0.5 + inset(0, -1),
        z1 = t.z + 0.5 - inset(0, 1);
      if (x1 > x0 && z1 > z0) g.quad([x0, y + 0.001, z1], [x1, y + 0.001, z1], [x1, y + 0.001, z0], [x0, y + 0.001, z0], core, true);
      for (const [dx, dz] of SIDES) {
        if (dx > 0 || dz > 0 || !isLand(MAP.tile(t.x + dx, t.z + dz))) continue;
        courses.forEach(([off, wide, hex], i) => g.box(t.x + dx * off, y - 0.004 + (3 - i) * 0.001, t.z + dz * off, dx ? wide : 1, 0.004, dz ? wide : 1, hex));
      }
    }
    for (const [x, z] of def.map.reefs ?? []) {
      const y = groundAt(x, z) + WATER_Y,
        seed = x * 7 + z * 11;
      g.dome(x - 0.12, y - 0.05, z + 0.1, 0.3, CORAL_PALE, 7, 3, 0.8).dome(x + 0.2, y - 0.05, z - 0.14, 0.22, mixHex(CORAL, MARBLE, 0.25), 6, 3, 0.9);
      branch(g, x + 0.22, y + 0.02, z + 0.24, 1.0, seed);
      branch(g, x - 0.26, y + 0.1, z - 0.22, 0.8, seed + 3, CORAL_PALE);
      tuft(g, x - 0.3, y, z + 0.34, 1.1, seed + 5);
    }
  },

  /**
   * The two terrace walls, dressed on the faces the camera sees: a marble string course under the lip, a flat
   * pilaster on every bay, and weed and the odd coral head along the foot. Nothing is put on a face a stair climbs.
   */
  ledges(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t) || t.y < 0.9) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'VOID') continue;
        const lo = nb.type === 'WATER' ? nb.y + WATER_Y : nb.y,
          h = t.y - lo;
        if (h < 0.9 || (isPath(t) && isPath(nb))) continue;
        const side = dx === 1,
          fx = t.x + dx * 0.5,
          fz = t.z + dz * 0.5,
          seed = t.x * 13 + t.z * 29 + dx;
        const put = (along: number, y: number, out: number, w: number, hh: number, hex: string): void => {
          if (side) g.box(fx + out / 2, y, fz + along, out, hh, w, hex);
          else g.box(fx + along, y, fz + out / 2, w, hh, out, hex);
        };
        put(0, t.y - 0.17, 0.035, 1, 0.06, STONE);
        put(-0.5, lo, 0.03, 0.09, h - 0.17, mixHex(def.palette.cliff, STONE, 0.45));
        if (nb.type === 'WATER') continue;
        // What grows along the foot.
        const at = (rnd(seed) - 0.5) * 0.6;
        if (rnd(seed + 1) > 0.55) tuft(g, fx + (side ? 0.08 : at), lo, fz + (side ? at : 0.08), 1, seed);
        else if (rnd(seed + 2) > 0.7 && !isPath(nb)) g.dome(fx + (side ? 0.1 : at), lo, fz + (side ? at : 0.1), 0.09, CORAL_PALE, 6, 2, 0.8);
      }
    }
  },

  /**
   * The Colonnade's own paving: a line of marble lozenges down the middle of the street, end to end and round its
   * corners. It is there in still water too, so the stretch the current runs along can always be told from the
   * rest of the road.
   */
  race(g, _it, _y, pal) {
    STREET.forEach((t, i) => {
      if (t.deck) return;
      for (const s of [-0.25, 0.25]) g.push().at(t.x + t.dx * s, t.y + 0.004, t.z + t.dz * s).rotY(Math.PI / 4).box(0, -0.003, 0, 0.11, 0.007, 0.11, i % 2 ? MARBLE : shiftHex(pal.path, 0.07)).pop();
    });
  },

  // What is left of the temple front along the very back: tall columns, some whole and some broken, a length
  // of architrave still up on four of them, and rubble where the rest came down. Nothing stands behind Her.
  templeFront(g, it) {
    const n = it.n ?? 14,
      x0 = it.x - (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i,
        y = groundAt(x, it.z),
        seed = i * 5 + 3;
      g.box(x, y, it.z - 0.12, 1, 0.14, 0.66, STONE_DARK, false, STONE);
      if (Math.abs(x - MAP.monument.x) <= 1) {
        drum(g, x + 0.1, y + 0.14, it.z + 0.1, 0.14, 0.4, rnd(seed) * 2);
        continue;
      }
      const whole = i >= 7 && i <= 10,
        h = whole ? TEMPLE : 0.4 + rnd(seed) * 0.9;
      column(g, x, y + 0.14, it.z - 0.12, h, whole, 0.17);
      if (!whole && rnd(seed + 1) > 0.5) drum(g, x + 0.3, y + 0.14, it.z + 0.3, 0.13, 0.3, rnd(seed + 2) * 3);
    }
    const y = groundAt(x0 + 8, it.z) + 0.14 + TEMPLE;
    g.box(x0 + 8.5, y, it.z - 0.12, 4.0, 0.2, 0.46, MARBLE).box(x0 + 8.5, y + 0.2, it.z - 0.12, 4.1, 0.07, 0.52, STONE);
    for (let i = 0; i < 8; i++) g.box(x0 + 6.75 + i * 0.5, y + 0.05, it.z + 0.115, 0.16, 0.1, 0.012, STONE_DARK);
    // Half a pediment still sits on it: one flat triangle (a quad with its last corner folded onto its first).
    g.quad([x0 + 6.6, y + 0.27, it.z + 0.1], [x0 + 9.4, y + 0.27, it.z + 0.1], [x0 + 8.5, y + 0.72, it.z + 0.1], [x0 + 6.6, y + 0.27, it.z + 0.1], STONE);
    g.box(x0 + 8.0, y + 0.27, it.z - 0.12, 2.8, 0.05, 0.4, STONE_DARK);
  },

  // The colossus's head, where it came to rest beside Her: on its ear, eyes shut, a band across the brow, and
  // coral growing where the neck broke.
  head(g, it) {
    const y = groundAt(it.x, it.z);
    // Lying on its ear and half turned to the camera, so the face is seen across the diagonal.
    g.push().at(it.x - 0.05, y + 0.36, it.z + 0.05).rotY(Math.PI / 4).rotZ(1.25);
    g.push().scale(0.8, 1, 0.86).sphere(0, 0, 0, 0.46, MARBLE, 9).pop();
    g.box(0, -0.56, -0.02, 0.36, 0.2, 0.36, STONE_DARK, true);
    // The face looks along +z: a brow ridge, a long straight nose, shut eyes, a mouth, the jaw.
    g.box(0, 0.08, 0.36, 0.56, 0.07, 0.1, STONE).box(0, -0.2, 0.39, 0.1, 0.3, 0.12, MARBLE);
    for (const s of [-1, 1]) g.box(s * 0.17, -0.02, 0.385, 0.16, 0.035, 0.03, DARK).box(s * 0.38, -0.12, 0, 0.05, 0.22, 0.16, STONE);
    g.box(0, -0.3, 0.38, 0.22, 0.035, 0.03, DARK).box(0, -0.42, 0.3, 0.3, 0.1, 0.14, STONE);
    // A bronze band across the brow, and hair in a row of curls above it.
    g.box(0, 0.16, 0.02, 0.78, 0.07, 0.84, BRONZE);
    for (let i = 0; i < 5; i++) g.sphere(-0.24 + i * 0.12, 0.25, 0.3, 0.07, STONE, 5);
    g.pop();
    branch(g, it.x - 0.4, y, it.z + 0.44, 0.9, 41);
    g.dome(it.x + 0.36, y, it.z + 0.42, 0.1, CORAL_PALE, 6, 2, 0.8);
    tuft(g, it.x + 0.42, y, it.z - 0.3, 1, 7);
  },

  // His hand, palm up on the sand at the front of the island, fingers curled. Low: it hides nothing.
  hand(g, it) {
    const y = groundAt(it.x, it.z);
    g.push().at(it.x, y, it.z).rotY(-0.25);
    g.box(0, 0, 0, 0.9, 0.2, 0.7, MARBLE, false, STONE);
    for (let i = 0; i < 4; i++) {
      const z = -0.27 + i * 0.18;
      g.box(0.62, 0, z, 0.36, 0.17, 0.15, MARBLE).box(0.84, 0.05, z, 0.14, 0.3 - (i % 3) * 0.04, 0.15, MARBLE).box(0.72, 0.3 - (i % 3) * 0.04, z, 0.3, 0.12, 0.15, STONE);
    }
    g.push().at(0.1, 0, 0.44).rotY(-0.5).box(0.2, 0, 0, 0.5, 0.17, 0.17, MARBLE).pop();
    g.box(-0.62, 0, 0, 0.36, 0.16, 0.5, STONE_DARK);
    g.pop();
    branch(g, it.x - 0.2, y + 0.2, it.z - 0.1, 0.6, 5, CORAL_PALE);
  },

  // A coral garden. `n` only varies the scatter.
  coral(g, it) {
    const y = groundAt(it.x, it.z),
      k = it.scale,
      seed = (it.n ?? 0) * 17 + 2;
    g.dome(it.x - 0.14 * k, y, it.z - 0.1 * k, 0.2 * k, CORAL_PALE, 7, 3, 0.75);
    branch(g, it.x + 0.2 * k, y, it.z - 0.16 * k, 1.25 * k, seed);
    branch(g, it.x - 0.24 * k, y, it.z + 0.24 * k, 0.9 * k, seed + 4, mixHex(CORAL, BRONZE, 0.35));
    // A sea fan: a flat lattice, thin enough to see through.
    g.push().at(it.x + 0.14 * k, y, it.z + 0.26 * k).rotY(0.6 + rnd(seed) * 0.6);
    for (let i = -2; i <= 2; i++) g.push().rotZ(i * 0.32).box(0, 0, 0, 0.03 * k, (0.42 - Math.abs(i) * 0.05) * k, 0.02 * k, CORAL_DEEP).pop();
    g.box(0, 0.2 * k, 0, 0.3 * k, 0.025 * k, 0.02 * k, CORAL_DEEP);
    g.pop();
    tuft(g, it.x + 0.36 * k, y, it.z + 0.02, 1, seed + 9);
  },

  // Storage jars: two upright and one on its side with sand in its mouth.
  urns(g, it) {
    const y = groundAt(it.x, it.z),
      k = it.scale;
    amphora(g, it.x - 0.2, y, it.z - 0.1, 1.15 * k);
    amphora(g, it.x + 0.12, y, it.z - 0.22, 0.95 * k, mixHex(CORAL_DEEP, SAND, 0.3));
    g.push().at(it.x + 0.2, y + 0.11 * k, it.z + 0.24).rotY(0.7).rotZ(Math.PI / 2);
    amphora(g, 0, -0.16 * k, 0, k);
    g.pop();
    tuft(g, it.x - 0.3, y, it.z + 0.3, 0.9, 3);
  },

  // A vent in the sea bed: a small dark chimney with a pale crust round its mouth. Its bubbles are the animator's.
  vent(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.26, 0.16, 0.14, STONE_DARK, 7).cyl(it.x, y + 0.14, it.z, 0.16, 0.1, 0.18, mixHex(STONE_DARK, DARK, 0.4), 7, DARK);
    g.disc(it.x, y + 0.006, it.z, 0.4, mixHex(SAND, MARBLE, 0.5), 9, 0.26);
    for (let i = 0; i < 4; i++) g.dome(it.x + Math.cos(i * 1.7) * 0.3, y, it.z + Math.sin(i * 1.7) * 0.3, 0.05, CORAL_PALE, 5, 2, 0.7);
  },

  // A bed of sea grass, knee high.
  seagrass(g, it) {
    const y = groundAt(it.x, it.z);
    for (let i = 0; i < 9; i++) tuft(g, it.x - 0.32 + rnd(i + it.x) * 0.64, y, it.z - 0.32 + rnd(i * 3 + it.z) * 0.64, (1.1 + rnd(i * 7) * 0.9) * it.scale, i * 5 + it.x);
  },

  // One bay of the Colonnade behind the street: a column, whole or broken, and what has fallen from it.
  columns(g, it) {
    const y = groundAt(it.x, it.z),
      v = it.n ?? 0,
      z = it.z - 0.16;
    g.box(it.x, y, z, 0.9, 0.05, 0.5, STONE_DARK, false, STONE);
    if (v === 2) {
      // One has come down: a stump, and its drums on the floor in front.
      column(g, it.x - 0.26, y + 0.05, z, 1.3, true, 0.12);
      column(g, it.x + 0.26, y + 0.05, z, 0.5, false, 0.12);
      drum(g, it.x + 0.22, y, it.z + 0.3, 0.12, 0.3, 0.5);
      branch(g, it.x - 0.3, y, it.z + 0.3, 0.55, 9, CORAL_PALE);
    } else {
      for (const s of [-1, 1]) column(g, it.x + s * 0.26, y + 0.05, z, 1.3, true, 0.12);
      // The two still carry their piece of the architrave.
      if (v !== 1) g.box(it.x, y + 1.35, z, 0.92, 0.13, 0.34, MARBLE).box(it.x, y + 1.48, z, 0.98, 0.05, 0.4, STONE);
      g.box(it.x + 0.26, y + 0.6, z, 0.28, 0.07, 0.28, KELP_DARK);
      tuft(g, it.x + 0.32, y, it.z + 0.32, 0.9, v + 2);
    }
  },

  // A mosaic floor, half under sand: a border of dark and pale squares round an empty roundel.
  mosaic(g, it, _y, pal) {
    const y = groundAt(it.x, it.z) + 0.008,
      v = it.n ?? 0;
    g.box(it.x, y - 0.006, it.z, 0.84, 0.008, 0.84, MARBLE);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        if (i > 0 && i < 5 && j > 0 && j < 5) continue;
        // The sand has drifted over one corner.
        if (v ? i + j > 8 : i + (5 - j) < 2) continue;
        g.box(it.x - 0.35 + i * 0.14, y - 0.002, it.z - 0.35 + j * 0.14, 0.12, 0.006, 0.12, (i + j) % 2 ? ABYSS : (i * j) % 3 ? MARBLE : CORAL_PALE);
      }
    g.disc(it.x, y + 0.004, it.z, 0.26, mixHex(ABYSS, MARBLE, 0.25), 16, 0.21);
    g.disc(it.x, y + 0.004, it.z, 0.2, mixHex(pal.water, MARBLE, 0.55), 14);
    for (let i = 0; i < 8; i++) g.box(it.x + Math.cos(i * 0.785) * 0.31, y, it.z + Math.sin(i * 0.785) * 0.31, 0.04, 0.006, 0.04, BRONZE);
  },

  // A statue on its plinth at the west end of the Colonnade. It has lost its head as well; nobody is looking for that one.
  statue(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.5, 0.2, 0.5, STONE_DARK, false, STONE).box(it.x, y + 0.2, it.z, 0.38, 0.06, 0.38, MARBLE);
    g.box(it.x, y + 0.26, it.z, 0.24, 0.34, 0.2, MARBLE).box(it.x, y + 0.6, it.z, 0.3, 0.26, 0.2, MARBLE);
    g.box(it.x - 0.19, y + 0.5, it.z, 0.08, 0.34, 0.12, STONE).push().at(it.x + 0.2, y + 0.76, it.z).rotZ(-0.9).box(0, 0, 0, 0.08, 0.3, 0.1, STONE).pop();
    g.cyl(it.x, y + 0.86, it.z, 0.06, 0.05, 0.04, STONE_DARK, 6);
    g.dome(it.x + 0.02, y + 0.9, it.z, 0.06, CORAL, 5, 2, 0.8);
    tuft(g, it.x + 0.3, y, it.z + 0.3, 0.9, 2);
  },

  // Fallen column drums, two side by side and one end up.
  drums(g, it) {
    const y = groundAt(it.x, it.z);
    drum(g, it.x - 0.1, y, it.z - 0.18, 0.15, 0.4, it.rot);
    drum(g, it.x + 0.12, y, it.z + 0.2, 0.15, 0.36, it.rot + 0.5);
    g.cyl(it.x - 0.28, y, it.z + 0.22, 0.15, 0.15, 0.2, STONE, 8, STONE_DARK);
    tuft(g, it.x + 0.34, y, it.z - 0.26, 0.9, 11);
  },

  // The sea gate over the way in: two square piers on the sand either side of the road and a lintel across it,
  // high enough for a Brute to pass with room to spare. Half its cornice has gone, and coral has had the rest.
  gate(g, pier) {
    // Anchored on the north pier; everything is laid out from the road tile between the two.
    const it = { x: pier.x, z: pier.z + 1 },
      y = groundAt(it.x, it.z),
      top = 1.9;
    for (const s of [-1, 1]) {
      g.box(it.x, y, it.z + s, 0.5, 0.16, 0.5, STONE_DARK).box(it.x, y + 0.16, it.z + s, 0.36, top - 0.3, 0.36, STONE).box(it.x, y + top - 0.14, it.z + s, 0.46, 0.14, 0.46, MARBLE);
      g.box(it.x, y + 0.7, it.z + s, 0.4, 0.08, 0.4, KELP_DARK);
    }
    g.box(it.x, y + top, it.z, 0.4, 0.26, 2.5, MARBLE).box(it.x, y + top + 0.26, it.z + 0.3, 0.5, 0.08, 1.9, STONE);
    for (let i = 0; i < 5; i++) g.box(it.x + 0.204, y + top + 0.06, it.z - 0.8 + i * 0.4, 0.012, 0.13, 0.13, i % 2 ? BRONZE : STONE_DARK);
    branch(g, it.x, y + top + 0.26, it.z - 0.9, 0.8, 13);
    g.dome(it.x, y + top + 0.26, it.z - 0.5, 0.11, CORAL_PALE, 6, 2, 0.8);
    tuft(g, it.x + 0.3, y, it.z + 1.3, 1.2, 4);
  },

  // A bronze tripod from the sanctuary: three legs, a ring and a wide bowl, all gone green. Nothing burns in it now.
  tripod(g, it) {
    const y = groundAt(it.x, it.z);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      g.push().at(it.x + Math.cos(a) * 0.16, y, it.z + Math.sin(a) * 0.16).rotY(-a).rotZ(0.16).box(0, 0, 0, 0.035, 0.5, 0.035, VERDIGRIS).pop();
    }
    g.cyl(it.x, y + 0.28, it.z, 0.13, 0.13, 0.03, mixHex(VERDIGRIS, BRONZE, 0.4), 8);
    g.cyl(it.x, y + 0.48, it.z, 0.12, 0.24, 0.1, VERDIGRIS, 9).cyl(it.x, y + 0.58, it.z, 0.25, 0.25, 0.025, BRONZE, 9, mixHex(VERDIGRIS, SAND, 0.4));
    g.dome(it.x + 0.3, y, it.z + 0.26, 0.07, CORAL_PALE, 5, 2, 0.8);
  },

  // The ribs of a ship that came down on the city long after it sank: a keel and five pairs of frames, low.
  wreck(g, it) {
    const y = groundAt(it.x, it.z),
      wood = mixHex(DARK, CORAL_DEEP, 0.35);
    g.push().at(it.x, y, it.z).rotY(0.12);
    g.box(0, 0, 0, 3.1, 0.09, 0.14, wood);
    for (let i = 0; i < 6; i++) {
      const x = -1.3 + i * 0.52,
        h = 0.34 + Math.sin((i / 5) * Math.PI) * 0.2;
      for (const s of [-1, 1]) g.push().at(x, 0.04, s * 0.06).rotX(s * 0.55).box(0, 0, 0, 0.07, h, 0.07, i % 2 ? wood : shiftHex(wood, 0.06)).pop();
    }
    g.push().at(1.6, 0, 0).rotZ(0.6).box(0, 0, 0, 0.1, 0.5, 0.12, wood).pop();
    g.pop();
    amphora(g, it.x - 0.5, y, it.z + 0.3, 0.8);
    branch(g, it.x + 0.9, y, it.z + 0.26, 0.7, 21, CORAL_PALE);
  },
};

// The arch: the Colonnade carried up from the island to the citadel on one marble span, over the ring canal and
// over the road in the cut. The deck is a bare strip of road that climbs as it goes. What makes it a bridge is
// under and beside it: two thin ribs springing from the bank at either end, a keystone, and a row of bronze studs
// along each edge. Nothing stands between the ribs and what passes beneath.
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x',
    n = span.tiles.length;
  const first = span.tiles[0]!,
    last = span.tiles[n - 1]!;
  const u0 = ax ? first.x : first.z,
    u1 = ax ? last.x : last.z,
    dir = u1 >= u0 ? 1 : -1,
    c = ax ? first.z : first.x;
  // The walking surface is a straight line through the deck tiles' centres, from one bank to the other.
  const slope = n > 1 ? (last.y - first.y) / (n - 1) : 0,
    yAt = (u: number): number => first.y + slope * (u - u0) * dir;
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  const start = u0 - dir * 0.5,
    low = Math.min(first.y, last.y),
    rise = Math.min(0.6, low - (first.ground + WATER_Y) - 0.25),
    K = 7 * n;
  for (let k = 0; k < K; k++) {
    const u = start + dir * ((k + 0.5) / K) * n;
    put(u, yAt(u) - 0.1, 0, n / K + 0.004, 0.1, 1, MARBLE, pal.path);
  }
  for (const sd of [-0.44, 0.44]) {
    for (let k = 0; k < K; k++) {
      const f = (k + 0.5) / K,
        u = start + dir * f * n,
        drop = rise * (2 * f - 1) ** 2;
      put(u, yAt(u) - 0.2 - drop, sd, n / K + 0.012, 0.1, 0.12, k % 2 ? STONE : MARBLE);
    }
    const mid = start + dir * n * 0.5;
    put(mid, yAt(mid) - 0.25, sd, 0.14, 0.16, 0.14, MARBLE);
    for (let j = 0; j < 2 * n; j++) {
      const u = start + dir * (j + 0.5) * 0.5;
      put(u, yAt(u) - 0.07, sd * 1.14, 0.06, 0.05, 0.05, BRONZE);
    }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the last standing tower of the city, and the only one still lit. A round stepped base, a ring of slender
 * columns round a closed drum, a bronze band, a second drum of lit windows, a dome gone green, and on top of it
 * an open lantern whose light the animator keeps. The tallest thing on the sea bed by a long way.
 */
function monument(g: Geo, pal: Palette): void {
  g.push().scale(HER);
  for (const [y, r] of [[0, 0.5], [0.08, 0.46], [0.16, 0.42]] as const) g.cyl(0, y, 0, r, r, 0.08, y ? MARBLE : STONE, 14);
  // The cella and its ring of ten columns.
  g.cyl(0, 0.24, 0, 0.26, 0.25, 0.96, STONE, 12);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    g.cyl(Math.cos(a) * 0.38, 0.24, Math.sin(a) * 0.38, 0.045, 0.038, 0.96, MARBLE, 6);
    g.box(Math.cos(a) * 0.38, 1.16, Math.sin(a) * 0.38, 0.11, 0.04, 0.11, MARBLE);
  }
  // A tall doorway facing the road, lit from inside.
  for (const face of [0, Math.PI / 2]) g.push().rotY(face).box(0, 0.24, 0.252, 0.16, 0.5, 0.012, DARK).box(0, 0.26, 0.256, 0.1, 0.42, 0.012, GLOW).pop();
  // The entablature, with a bronze band and a toothed cornice.
  g.cyl(0, 1.2, 0, 0.45, 0.45, 0.1, MARBLE, 14).cyl(0, 1.3, 0, 0.46, 0.46, 0.05, BRONZE, 14).cyl(0, 1.35, 0, 0.5, 0.5, 0.05, MARBLE, 14);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.box(Math.cos(a) * 0.47, 1.25, Math.sin(a) * 0.47, 0.05, 0.05, 0.05, STONE_DARK);
  }
  // The upper drum: eight tall lit windows.
  g.cyl(0, 1.4, 0, 0.33, 0.31, 0.6, MARBLE, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    g.push().rotY(-a + Math.PI / 2).box(0, 1.5, 0.318, 0.09, 0.34, 0.012, GLOW).box(0, 1.84, 0.318, 0.13, 0.03, 0.016, STONE_DARK).pop();
  }
  g.cyl(0, 2.0, 0, 0.38, 0.38, 0.06, MARBLE, 12).cyl(0, 2.06, 0, 0.35, 0.35, 0.04, BRONZE, 12);
  // The dome, ribbed, gone the green of old bronze.
  g.dome(0, 2.1, 0, 0.34, VERDIGRIS, 12, 4, 1.0);
  for (let i = 0; i < 6; i++) g.push().rotY((i / 6) * Math.PI * 2).box(0.2, 2.1, 0, 0.03, 0.3, 0.03, mixHex(VERDIGRIS, MARBLE, 0.35)).pop();
  // The lantern: four posts round the light, a small cap and a bronze point.
  g.cyl(0, 2.42, 0, 0.15, 0.15, 0.05, MARBLE, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.box(Math.cos(a) * 0.11, 2.47, Math.sin(a) * 0.11, 0.035, 0.26, 0.035, MARBLE);
  }
  g.sphere(0, 2.6, 0, 0.075, GLOW, 8);
  g.cyl(0, 2.73, 0, 0.17, 0.17, 0.04, MARBLE, 8).cone(0, 2.77, 0, 0.16, 0.22, pal.accent, 8);
  g.sphere(0, 3.02, 0, 0.04, pal.accent, 6).box(0, 3.04, 0, 0.016, 0.2, 0.016, pal.accent);
  g.pop();
  // The sea has not left Her alone either: coral at the foot of the steps.
  branch(g, 0.52, 0, 0.42, 0.7, 31);
  g.dome(-0.5, 0, 0.44, 0.11, CORAL_PALE, 6, 2, 0.8);
}

// ───────────────────────────── the living sea ─────────────────────────────

/** Where the kelp stands: [x, z, height]. The forest is along the back; a few stand at the island's ends. */
const KELP_AT: [number, number, number][] = [
  [2.4, 1.2, 1.5], [3.3, 0.75, 1.9], [5.8, 0.7, 2.1], [6.6, 0.72, 1.6], [7.5, 0.7, 2.3], [8.5, 0.68, 1.8], [15.5, 0.7, 2.2], [16.4, 0.72, 1.7],
  [17.3, 0.8, 2.4], [18.2, 1.8, 1.5], [19.3, 2.2, 1.9], [2.2, 2.7, 1.6], [2.2, 5.2, 1.3],
  [2.2, 7.2, 1.2], [19.4, 3.4, 1.3], [6.2, 11.3, 1.1],
];
/** Where bubbles rise from: the vents, and they start at the chimney's mouth. */
const VENTS = def.map.scenery.filter((s) => s.type === 'vent');

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const instanced = (g: Geo, count: number, material: THREE.Material = flatMaterial()): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g.build(), material, Math.max(1, count));
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  // Kelp: one blade, drawn many times. Each plant is three blades of unequal height that lean together.
  const kg = new Geo();
  for (let i = 0; i < 6; i++) {
    const y = i / 6,
      w = 0.1 - i * 0.008;
    kg.box(Math.sin(i * 1.3) * 0.03, y, 0, w, 1 / 6 + 0.01, 0.03, i % 2 ? KELP : KELP_DARK);
    kg.push().at((i % 2 ? 1 : -1) * 0.05, y + 0.06, 0).rotZ((i % 2 ? -1 : 1) * 0.9).box(0, 0, 0, 0.05, 0.14, 0.02, KELP_PALE).pop();
  }
  kg.cone(0, 1, 0, 0.04, 0.1, KELP_PALE, 4);
  const blades = KELP_AT.flatMap(([x, z, h], i) => [0, 1, 2].map((j) => ({ x: x + (j - 1) * 0.14, z: z + (j % 2) * 0.1, h: h * (1 - j * 0.18), ph: i * 1.7 + j * 0.9 })));
  const kelp = instanced(kg, blades.length);

  // Bubbles: from each vent a short string of them, rising and thinning; and a few carried round the Colonnade
  // while the current runs.
  const bubbleMat = new THREE.MeshBasicMaterial({ color: FOAM, transparent: true, opacity: 0.62, depthWrite: false });
  const PER_VENT = 5,
    STREAKS = 10;
  // Specks of light that drift up out of the deep, one to every other tile of open water: the only thing that moves there.
  const deeps = map.tiles.filter((t) => t.type === 'WATER' && map.floatable(t.x, t.z, 1) && (t.x + t.z) % 2 === 0);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 5), bubbleMat, VENTS.length * PER_VENT + STREAKS + deeps.length);
  bubbles.frustumCulled = false;
  group.add(bubbles);

  // Fish: two small shoals, one wheeling round the kelp behind Her and one out over the drop at the front of the
  // island. Neither ever passes over ground a tower can stand on.
  const fg = new Geo();
  fg.box(0, 0, 0, 0.06, 0.07, 0.2, MARBLE, true, STONE).pyramid(0, 0.005, -0.16, 0.02, 0.06, 0.1, BRONZE);
  fg.push().at(0, 0.035, -0.1).rotX(-Math.PI / 2).pyramid(0, 0, 0, 0.02, 0.1, 0.1, BRONZE).pop();
  fg.box(0.032, 0.04, 0.06, 0.006, 0.02, 0.02, DARK).box(-0.032, 0.04, 0.06, 0.006, 0.02, 0.02, DARK);
  const mon = map.monument;
  const SHOALS = [
    { x: mon.x + 4.5, y: mon.y + 2.5, z: mon.z - 1.4, rx: 3.2, rz: 0.9, n: 9, speed: 0.11 },
    { x: 14, y: -0.9, z: 16.2, rx: 3.4, rz: 0.8, n: 8, speed: -0.09 },
  ];
  const fish = instanced(fg, SHOALS.reduce((n, s) => n + s.n, 0));

  // The current's arrows: one chevron on every tile of the Colonnade, pointing the way the water will run. They
  // lie hidden in still water, show and gather during the warning, and travel while it runs. A shape, so the
  // way it runs is never told by colour.
  const road = map.routeIndex(undefined, false);
  const at = { x: 0, y: 0, z: 0 };
  const cg = new Geo();
  for (const s of [-1, 1]) cg.push().at(0.06, 0, s * 0.13).rotY(s * 0.75).box(0, 0, 0, 0.36, 0.012, 0.09, FOAM, true).pop();
  const arrowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const arrows = new THREE.InstancedMesh(cg.build(), arrowMat, STREET.length * 2);
  arrows.frustumCulled = false;
  arrows.renderOrder = 2;
  arrows.count = 0;
  group.add(arrows);

  // Her lantern, and the false light that the Lanternjaw leaves on the road: the same warm glow, so the lie is
  // a good one. A ring on the ground under the false one marks it as a thing to look at twice.
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.4, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), glowMat);
  glow.position.set(mon.x, mon.y + LAMP_Y * HER, mon.z);
  group.add(glow);
  const lureMat = new THREE.MeshBasicMaterial({ color: '#FFD76A', transparent: true, opacity: 0.55, depthWrite: false });
  const lure = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), lureMat);
  lure.visible = false;
  group.add(lure);
  // The mark under it: a broken bronze ring that turns slowly. Her own light has none.
  const mg = new Geo();
  for (let i = 0; i < 8; i++) mg.push().rotY((i / 8) * Math.PI * 2).box(0.52, 0, 0, 0.07, 0.014, 0.26, BRONZE, true).pop();
  const mark = new THREE.Mesh(mg.build(), flatMaterial());
  mark.visible = false;
  group.add(mark);

  let level = 0,
    dir = 1,
    lean = 0,
    travel = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    const now = currentState(sim);
    if (now.dir) dir = now.dir;
    level += (now.level - level) * (calm ? 1 : Math.min(1, dt * 4));
    if (Math.abs(now.level - level) < 0.003) level = now.level;
    const want = now.running ? dir : 0;
    lean += (want - lean) * (calm ? 1 : Math.min(1, dt * 1.6));
    if (now.running && !calm) travel += dt * 1.1;

    // ── kelp ──
    blades.forEach((b, i) => {
      dummy.position.set(b.x, groundAt(b.x, b.z), b.z);
      dummy.rotation.set(0, b.ph, 0);
      dummy.rotation.z = (calm ? 0.05 : Math.sin(time * 0.5 + b.ph) * 0.09) + lean * 0.16;
      dummy.scale.set(1.2, Math.min(1.9, b.h), 1.2);
      dummy.updateMatrix();
      kelp.setMatrixAt(i, dummy.matrix);
    });
    kelp.instanceMatrix.needsUpdate = true;

    // ── bubbles ──
    dummy.rotation.set(0, 0, 0);
    let n = 0;
    VENTS.forEach((v, vi) => {
      const y0 = groundAt(v.x, v.z) + 0.3;
      for (let i = 0; i < PER_VENT; i++) {
        const u = calm ? (i + 0.5) / PER_VENT : (time * 0.14 + i / PER_VENT + vi * 0.31) % 1;
        dummy.position.set(v.x + Math.sin(u * 9 + i * 2 + vi) * 0.07, y0 + u * 2.3, v.z + Math.cos(u * 7 + i) * 0.07);
        dummy.scale.setScalar((0.5 + (i % 3) * 0.3) * (1 - u * 0.55));
        dummy.updateMatrix();
        bubbles.setMatrixAt(n++, dummy.matrix);
      }
    });
    const len = CURRENT.to - CURRENT.from;
    for (let i = 0; i < STREAKS; i++) {
      const u = (((travel * 0.16 * dir + i / STREAKS) % 1) + 1) % 1,
        d = CURRENT.from + u * len,
        t = STREET[Math.min(STREET.length - 1, Math.floor(u * len))]!,
        off = -0.36 + ((i * 7) % 5) * 0.18;
      map.posAt(road, d, at);
      // Across the street, whichever way it is running here.
      dummy.position.set(at.x + t.dz * off, at.y + 0.3 + (i % 4) * 0.16, at.z + t.dx * off);
      dummy.scale.setScalar(level > 0.02 && now.running ? 0.7 * Math.sin(u * Math.PI) : 0);
      dummy.updateMatrix();
      bubbles.setMatrixAt(n++, dummy.matrix);
    }
    deeps.forEach((t, i) => {
      const u = calm ? 0.5 : (time * 0.06 + i * 0.37) % 1;
      dummy.position.set(t.x + Math.sin(i * 2.3) * 0.25 + Math.sin(u * 5 + i) * 0.04, t.y - 0.08 + u * 0.5, t.z + Math.cos(i * 1.9) * 0.25);
      dummy.scale.setScalar(0.34 * Math.sin(u * Math.PI));
      dummy.updateMatrix();
      bubbles.setMatrixAt(n++, dummy.matrix);
    });
    bubbles.instanceMatrix.needsUpdate = true;

    // ── fish ──
    n = 0;
    for (const s of SHOALS)
      for (let i = 0; i < s.n; i++) {
        const a = (calm ? 0.6 : time * s.speed) + i * 0.21 + (i % 3) * 0.05,
          r = 1 - (i % 3) * 0.12;
        dummy.position.set(s.x + Math.cos(a) * s.rx * r, s.y + (i % 4) * 0.14 + (calm ? 0 : Math.sin(time * 0.6 + i) * 0.05), s.z + Math.sin(a) * s.rz * r);
        dummy.rotation.set(0, -a + (s.speed < 0 ? Math.PI : 0), 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fish.setMatrixAt(n++, dummy.matrix);
      }
    fish.instanceMatrix.needsUpdate = true;

    // ── the current ──
    if (level > 0.01) {
      n = 0;
      const slide = now.running && !calm ? (travel * 0.9) % 0.5 : 0;
      for (const t of STREET) {
        for (const half of [-0.25, 0.25]) {
          const k = half + slide * dir;
          dummy.position.set(t.x + t.dx * k, t.y + 0.02, t.z + t.dz * k);
          dummy.rotation.set(0, heading(t.dx, t.dz) + (dir > 0 ? 0 : Math.PI), 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          arrows.setMatrixAt(n++, dummy.matrix);
        }
      }
      arrows.count = n;
      arrows.instanceMatrix.needsUpdate = true;
      // Gathering: a slow swell of the arrows, never a flash. Running: steady.
      arrowMat.opacity = (now.running ? 0.9 : 0.55 + (calm ? 0 : 0.2 * Math.sin(time * 2.2))) * ease(level);
    } else if (arrows.count) arrows.count = 0;

    // ── the lights ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.8);
    glowMat.opacity = 0.26 + 0.16 * pulse;
    glow.scale.setScalar(0.9 + 0.16 * pulse);
    const light = sim.enemies.find((e) => !e.dead && (e.c.lure ?? 0) > 0);
    lure.visible = mark.visible = !!light;
    if (light) {
      lure.position.set(light.x, light.y + 0.62, light.z);
      lureMat.opacity = 0.5 + 0.14 * pulse;
      lure.scale.setScalar(0.95 + 0.1 * pulse);
      mark.position.set(light.x, light.y + 0.012, light.z);
      if (!calm) mark.rotation.y = time * 0.5;
    }
  };
}

// The Lanternjaw's lure swings out: a thin line of light from the fish to the place, and a soft ring where the
// false soldier stands for as long as it lasts.
registerFx('falseLight', (fx, ctx, e, y) => {
  const gy = ctx.groundY(e.x2, e.z2);
  fx.bolt(e.x, y + 1.3, e.z, e.x2, gy + 0.8, e.z2, 0.05, 0.7, GLOW);
  fx.ring(e.x2, gy, e.z2, 0.2, 0.9, 0.9, BRONZE, 0.7);
  fx.rise(e.x2, gy + 0.2, e.z2, 10, GLOW, 0.3, 1.2, 1.2);
});
registerFx('lureOut', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.5, 0.1, 0.6, GLOW, 0.6);
  fx.burst(e.x, y + 0.6, e.z, 10, GLOW, 1.2, 0.6, 0.7, KIND.mote, 0.8);
});
// Coral closes over the Colossus's wounds; or does not, in fire.
registerFx('coralMend', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.4, 0.3, 1.0, CORAL, 0.6);
  fx.rise(e.x, y + 0.4, e.z, 18, CORAL_PALE, 0.7, 2.2, 1.4);
});
registerFx('mendDenied', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, 1.2, 0.7, STONE_DARK, 0.6);
  fx.burst(e.x, y + 1.2, e.z, 12, CORAL_DEEP, 1.6, 0.5, 0.8, KIND.chunk, 0.9);
});
// The water turns: a slow ring at each end of the Colonnade, the far one late, in the order the current will run.
for (const name of ['currentWith', 'currentAgainst']) {
  const ends = (with_: boolean) => (with_ ? [STREET[0]!, STREET[STREET.length - 1]!] : [STREET[STREET.length - 1]!, STREET[0]!]);
  registerFx(`stageEventWarn:${name}`, (fx, _ctx, e) => {
    const [from, to] = ends(e.x2 > 0);
    fx.ring(from!.x, from!.y, from!.z, 0.2, 1.3, 1.6, FOAM, 0.6);
    fx.ring(to!.x, to!.y, to!.z, 0.2, 1.3, 1.6, FOAM, 0.6, 1.2);
  });
  registerFx(`stageEvent:${name}`, (fx, _ctx, e) => {
    const [from] = ends(e.x2 > 0);
    fx.burst(from!.x, from!.y + 0.4, from!.z, 14, FOAM, 1.6, 0.4, 1.2, KIND.drop, 0.8);
  });
}

// ───────────────────────────── the water behind ─────────────────────────────

const DEEP = def.palette.sky[2]!,
  MID = def.palette.sky[1]!;
const FAR = mixHex(MID, DEEP, 0.45);
const NEAR = mixHex(MID, DEEP, 0.8);
const FOOT = 'var(--foot, 90px)';
/** Far things stand in the murk: their feet thin out to nothing before the sea bed. */
const FADE_FOOT = '-webkit-mask-image:linear-gradient(#000 50%,transparent 96%);mask-image:linear-gradient(#000 50%,transparent 96%)';

/** A shaft of light from the surface: a slanted beam, bright at the top and gone by the sea bed. */
const shaft = (left: number, width: number, opacity: number, slant = 16): string =>
  `left:${left}%;top:-6%;width:${width + slant}vmin;height:92%;background:linear-gradient(rgba(214,250,244,.9),rgba(214,250,244,.35) 45%,rgba(214,250,244,0));clip-path:polygon(${slant}vmin 0,100% 0,${width}vmin 100%,0 100%);opacity:${opacity}`;

/** A whale far off, heading left: back, belly, flukes and one flipper. */
const WHALE = svgUrl(
  `<path d='M6,36 C10,22 40,8 86,8 C118,8 146,18 164,26 C172,29 178,28 184,24 L198,10 L193,30 L199,48 L182,38 C160,44 130,52 92,52 C56,52 24,48 6,36 Z' fill='${FAR}'/><path d='M74,48 L92,66 L100,49 Z' fill='${FAR}'/><path d='M10,38 C30,45 60,47 84,46' fill='none' stroke='${mixHex(FAR, MID, 0.6)}' stroke-width='1.2'/>`,
  200,
  70,
);
/** The drowned city's skyline, far off: columns, a pediment still up on four of them, an arch, steps. One tile, repeated. */
const RUINS = svgUrl(
  `<g fill='${FAR}'><rect x='14' y='20' width='7' height='34'/><rect x='30' y='30' width='7' height='24'/><rect x='46' y='14' width='7' height='40'/>` +
    `<rect x='74' y='12' width='7' height='42'/><rect x='90' y='12' width='7' height='42'/><rect x='106' y='12' width='7' height='42'/><rect x='122' y='12' width='7' height='42'/><rect x='70' y='7' width='63' height='6'/><path d='M70,7 L101,-6 L133,7 Z'/>` +
    `<path d='M158,54 L158,26 A16,16 0 0 1 190,26 L190,54 L182,54 L182,28 A8,8 0 0 0 166,28 L166,54 Z'/><rect x='206' y='34' width='7' height='20'/><rect x='222' y='24' width='7' height='30'/>` +
    `<rect x='244' y='40' width='44' height='14'/><rect x='250' y='32' width='32' height='8'/><rect x='258' y='16' width='7' height='18'/></g>`,
  300,
  62,
);
/** Nearer and darker: two great columns and a length of wall, for the edges of the scene. */
const PILLARS = svgUrl(
  `<g fill='${NEAR}'><rect x='8' y='10' width='22' height='190'/><rect x='2' y='4' width='34' height='8'/><rect x='58' y='70' width='22' height='130'/><path d='M56,70 L64,58 L72,66 L82,60 L82,70 Z'/><rect x='0' y='176' width='120' height='24'/><rect x='92' y='150' width='28' height='28'/></g>`,
  120,
  200,
);
/** Kelp for the near edges: three long fronds. */
const FRONDS = svgUrl(
  `<g fill='none' stroke='${mixHex(KELP_DARK, DEEP, 0.55)}' stroke-linecap='round'><path d='M20,200 C4,150 36,120 18,70 C10,44 26,24 20,4' stroke-width='9'/><path d='M52,200 C66,160 38,130 54,90 C62,70 48,54 54,36' stroke-width='7'/><path d='M82,200 C72,170 94,150 84,118' stroke-width='6'/></g>`,
  100,
  200,
);
/** Bubbles: one tile of a loose column of rings, to slide upward for ever. */
const BUBBLES = svgUrl(
  `<g fill='none' stroke='rgba(235,255,252,.75)' stroke-width='1'><circle cx='12' cy='20' r='4'/><circle cx='30' cy='64' r='2.5'/><circle cx='18' cy='110' r='5'/><circle cx='40' cy='150' r='3'/><circle cx='9' cy='176' r='2'/></g>`,
  50,
  200,
);
/** A shoal a long way off: a handful of small dashes, all heading the same way. */
const SHOAL = svgUrl(
  `<g fill='${FAR}'>${[[10, 10], [30, 4], [34, 18], [54, 10], [60, 24], [78, 6], [84, 18], [22, 26], [48, 30], [100, 12]].map(([x, y]) => `<path d='M${x},${y! + 2} L${x! + 9},${y} L${x! + 12},${y! + 2} L${x! + 9},${y! + 4} Z M${x! + 12},${y! + 2} L${x! + 16},${y} L${x! + 16},${y! + 4} Z'/>`).join('')}</g>`,
  120,
  36,
);
/** A jellyfish: a bell and four trailing threads. */
const JELLY = svgUrl(
  `<path d='M4,22 C4,4 36,4 36,22 C30,26 10,26 4,22 Z' fill='rgba(240,250,255,.55)'/><g fill='none' stroke='rgba(240,250,255,.5)' stroke-width='1.4' stroke-linecap='round'><path d='M10,25 C6,36 14,44 10,56'/><path d='M17,26 C20,38 14,46 18,60'/><path d='M24,26 C28,36 22,46 26,54'/><path d='M31,25 C34,34 28,42 32,50'/></g>`,
  40,
  62,
);

export const atlantis: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Silverdart: a small quick fish that has grown legs for the occasion.
    runner: { body: '#7FA8B8', trim: DARK, prop: BRONZE, head: -1, features: ['tail', 'gills'], pale: FOAM },
    // Drowned Hoplite: a foot soldier of the old city in a crested helmet gone green.
    soldier: { body: '#3D4C7E', trim: VERDIGRIS, prop: BRONZE, head: 1, features: ['crest', 'gills'], pale: '#CFF3EA' },
    // Scallop Guard: its shield is the shell it lives behind.
    shieldbearer: { body: '#4A5F8C', trim: CORAL_PALE, prop: CORAL, head: -1, features: ['shell', 'eyes'] },
    // Manta Glider: swims over everything on two broad wings.
    flyer: { body: '#2F4A6E', trim: MARBLE, prop: DARK, head: -1, features: ['tail', 'eyes'], pale: FOAM },
    // Barnacle Titan: a walking reef with a crab's claws.
    brute: { body: '#5B5F86', trim: DARK, prop: CORAL, head: -1, features: ['claws', 'shell'], pale: CORAL_PALE },
  },
  eggs: {
    // A hermit crab at home in a bronze helmet: crest up, two eyes on stalks under the brim, one claw out.
    'atlantis.crab': (g) => {
      g.push().rotY(Math.PI / 4);
      g.dome(0, 0.03, 0, 0.11, BRONZE, 8, 3, 1.05).box(0, 0.03, 0.06, 0.2, 0.025, 0.14, shiftHex(BRONZE, -0.1));
      g.box(0, 0.12, -0.01, 0.025, 0.07, 0.2, CORAL);
      for (const s of [-1, 1]) g.box(s * 0.035, 0.03, 0.12, 0.012, 0.05, 0.012, CORAL_PALE).sphere(s * 0.035, 0.09, 0.12, 0.016, DARK, 5);
      g.box(0.1, 0, 0.13, 0.07, 0.035, 0.05, CORAL).box(-0.08, 0, 0.11, 0.04, 0.02, 0.03, CORAL);
      g.pop();
    },
    // A starfish, five arms, lying flat where the floor has a hole in its pattern.
    'atlantis.star': (g) => {
      for (let i = 0; i < 5; i++) g.push().rotY((i / 5) * Math.PI * 2).box(0, 0, 0.075, 0.055, 0.03, 0.15, i % 2 ? CORAL : mixHex(CORAL, BRONZE, 0.3)).pop();
      g.cyl(0, 0, 0, 0.06, 0.045, 0.04, CORAL, 5).box(0, 0.04, 0, 0.02, 0.008, 0.02, CORAL_PALE);
    },
    // A sea-horse hitched by its tail to a bronze ring on a post, waiting for its rider.
    'atlantis.seahorse': (g) => {
      g.push().rotY(Math.PI / 4);
      g.box(-0.1, -0.28, 0, 0.04, 0.3, 0.04, STONE_DARK).cyl(-0.1, 0.02, 0, 0.035, 0.035, 0.012, BRONZE, 8);
      g.box(0.02, -0.12, 0, 0.05, 0.2, 0.045, BRONZE).box(0.02, 0.08, 0, 0.07, 0.07, 0.05, BRONZE).box(0.08, 0.08, 0, 0.07, 0.03, 0.03, BRONZE);
      g.box(0.02, 0.15, 0, 0.02, 0.04, 0.05, CORAL).box(-0.01, -0.02, 0, 0.03, 0.1, 0.012, CORAL);
      g.box(-0.03, -0.16, 0, 0.08, 0.03, 0.035, BRONZE).box(-0.08, -0.14, 0, 0.03, 0.06, 0.03, BRONZE);
      g.box(0.05, 0.1, 0.026, 0.014, 0.014, 0.006, DARK);
      g.pop();
    },
  },
  skyShapes: [
    // Far: the light coming down from the surface, the city's skyline on the sea bed, and a whale going by.
    { depth: 0, name: 'surface', css: 'left:-8%;top:-10%;width:116%;height:58%;background:radial-gradient(ellipse 60% 100% at 46% 0,rgba(226,255,250,.75),rgba(226,255,250,0) 72%)' },
    { depth: 0, name: 'floor', css: `left:-8%;bottom:-8%;width:116%;height:calc(${FOOT} + 30vmin + 8%);background:linear-gradient(rgba(18,50,80,0),${DEEP} 80%)` },
    { depth: 0, name: 'whale', css: `left:64%;top:9%;width:26vmin;height:9.1vmin;background:${WHALE} 0 0/100% 100% no-repeat;opacity:.42`, motion: [{ kind: 'cross', period: 520, x: -1 }, { kind: 'bob', period: 23, y: 1.2 }] },
    { depth: 0, name: 'ruins', css: `left:-8%;bottom:calc(${FOOT} + 7vmin);width:116%;height:17vmin;background:${RUINS} 0 100%/82vmin 17vmin repeat-x;opacity:.5;${FADE_FOOT}` },
    // Mid: shafts of light, a far shoal, the nearer pillars at either edge.
    { depth: 1, css: shaft(6, 9, 0.2), motion: { kind: 'breathe', period: 13, amount: 0.4 } },
    { depth: 1, css: shaft(24, 15, 0.16), motion: { kind: 'breathe', period: 17, amount: 0.35 } },
    { depth: 1, css: shaft(49, 7, 0.2), motion: { kind: 'breathe', period: 11, amount: 0.45 } },
    { depth: 1, css: shaft(66, 18, 0.14), motion: { kind: 'breathe', period: 19, amount: 0.35 } },
    { depth: 1, css: shaft(86, 8, 0.18), motion: { kind: 'breathe', period: 15, amount: 0.4 } },
    { depth: 1, css: `left:14%;top:40%;width:30vmin;height:9vmin;background:${SHOAL} 0 0/100% 100% no-repeat;opacity:.5`, motion: { kind: 'cross', period: 300 } },
    { depth: 1, css: `left:-3vmin;bottom:calc(${FOOT} - 2vmin);width:30vmin;height:50vmin;background:${PILLARS} 0 100%/100% 100% no-repeat;opacity:.45;${FADE_FOOT}` },
    { depth: 1, css: `right:-3vmin;bottom:calc(${FOOT} - 2vmin);width:27vmin;height:44vmin;background:${PILLARS} 0 100%/100% 100% no-repeat;opacity:.4;transform:scaleX(-1);${FADE_FOOT}` },
    // Near: the underside of the surface, kelp at the edges, two jellyfish, a slow column of bubbles each side.
    {
      depth: 2,
      css: `left:-44vmin;top:1.5%;width:calc(100% + 88vmin);height:3vmin;background:${swell('#F2FAFB', 1.6)} 0 0/44vmin 3vmin repeat-x;opacity:.4`,
      motion: [{ kind: 'slide', period: 46, x: 44 }, { kind: 'bob', period: 9, y: 0.4 }],
    },
    {
      depth: 2,
      css: `left:-36vmin;top:6%;width:calc(100% + 72vmin);height:2.4vmin;background:${swell('#F2FAFB')} 0 0/36vmin 2.4vmin repeat-x;opacity:.26`,
      motion: [{ kind: 'slide', period: 60, x: -36 }, { kind: 'bob', period: 11, y: 0.35 }],
    },
    { depth: 2, css: `left:2%;bottom:calc(${FOOT} - 6vmin);width:20vmin;height:44vmin;background:${FRONDS} 0 100%/100% 100% no-repeat;opacity:.75`, motion: { kind: 'bob', period: 8, x: 0.5, y: 0 } },
    { depth: 2, css: `left:88%;bottom:calc(${FOOT} - 8vmin);width:17vmin;height:36vmin;background:${FRONDS} 0 100%/100% 100% no-repeat;opacity:.7`, motion: { kind: 'bob', period: 10, x: 0.45, y: 0 } },
    { depth: 2, css: `left:13%;top:26%;width:5vmin;height:7.8vmin;background:${JELLY} 0 0/100% 100% no-repeat;opacity:.6`, motion: { kind: 'bob', period: 7, y: 1.4 } },
    { depth: 2, css: `left:91%;top:44%;width:3.6vmin;height:5.6vmin;background:${JELLY} 0 0/100% 100% no-repeat;opacity:.5`, motion: { kind: 'bob', period: 9, y: 1.1 } },
    // Front: bubbles going up, and the fine drift that hangs in all sea water going slowly down.
    { depth: 3, css: `left:7%;top:-50vmin;width:9vmin;height:calc(100% + 100vmin);background:${BUBBLES} 0 0/9vmin 50vmin repeat-y;opacity:.42`, motion: { kind: 'slide', period: 34, y: -50 } },
    { depth: 3, css: `left:83%;top:-64vmin;width:11vmin;height:calc(100% + 128vmin);background:${BUBBLES} 0 0/11vmin 64vmin repeat-y;opacity:.32`, motion: { kind: 'slide', period: 47, y: -64 } },
    {
      depth: 3,
      css: 'left:-30vmin;top:-30vmin;width:calc(100% + 60vmin);height:calc(100% + 60vmin);background:radial-gradient(circle,rgba(235,255,250,.5) 0 .16vmin,transparent .22vmin) 0 0/30vmin 30vmin,radial-gradient(circle,rgba(235,255,250,.4) 0 .12vmin,transparent .18vmin) 11vmin 17vmin/30vmin 30vmin;opacity:.5',
      motion: { kind: 'slide', period: 90, x: 30, y: 30 },
    },
  ],
  /** The Champion as a guard of the old city: bronze breastplate over sea-blue, a crested helmet, round shield, a long spear. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, STONE).box(0.1, 0, 0, 0.13, 0.42, 0.15, STONE);
    g.box(0, 0.42, 0, 0.46, 0.2, 0.28, ABYSS).box(0, 0.6, 0, 0.46, 0.34, 0.28, BRONZE);
    g.box(0, 0.42, 0, 0.48, 0.06, 0.3, MARBLE);
    for (const dx of [-0.14, 0, 0.14]) g.box(dx, 0.3, 0.15, 0.1, 0.14, 0.02, MARBLE);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, STONE).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, STONE);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    g.dome(0, 1.1, 0, 0.18, VERDIGRIS, 8, 3, 0.95).box(0, 1.0, 0.16, 0.05, 0.16, 0.03, VERDIGRIS);
    for (let i = 0; i < 5; i++) g.box(0, 1.24 + (i < 3 ? i * 0.02 : (4 - i) * 0.02), 0.12 - i * 0.07, 0.04, 0.12, 0.07, CORAL);
    // The round shield on the left arm: two wave lines and a boss, never a device.
    g.push().at(-0.36, 0.62, 0.17).rotX(Math.PI / 2).cyl(0, 0, 0, 0.26, 0.26, 0.04, BRONZE, 12, MARBLE).pop();
    g.box(-0.36, 0.66, 0.215, 0.3, 0.03, 0.012, ABYSS).box(-0.36, 0.56, 0.215, 0.3, 0.03, 0.012, ABYSS).sphere(-0.36, 0.62, 0.22, 0.04, BRONZE, 6);
    // The spear.
    g.box(0.36, 0.1, 0.1, 0.035, 1.5, 0.035, STONE_DARK).pyramid(0.36, 1.6, 0.1, 0.07, 0.24, 0.05, BRONZE);
  },
  animate,
};
