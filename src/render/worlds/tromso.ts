import * as THREE from 'three';
import { AURORA, CABLE, tromso as def } from '../../data/worlds/tromso';
import type { Palette } from '../../data/types';
import { lightsLevel } from '../../sim/events/tromso';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { expedition } from '../bosses/expedition';
import { iceBear } from '../bosses/iceBear';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('expedition', expedition);
registerBoss('iceBear', iceBear);

/**
 * Tromsø in the polar night: blue at noon and never black, snow on everything, wooden houses in falu red, ochre and
 * white with every window lit, the strait dark between the island and the mainland, and the northern lights over
 * all of it. What stands up is kept to the back of the board (the ridge's houses, the mountain, Her) and to the
 * shore (the coastal ship, Polaria), and kept low there, so that the road is never out of sight. Everything is a tint
 * of the world's six hues.
 */
const C = def.palette.colors;
const SNOW = C.snow!,
  NIGHT = C.night!,
  AURORA_GREEN = C.aurora!,
  VIOLET = C.violet!,
  LAMP = C.lamp!,
  RED = C.red!;
const WHITE = shiftHex(SNOW, 0.03, 0.6);
const IRON = mixHex(NIGHT, '#1A1D26', 0.6);
const GRANITE = mixHex(def.palette.cliff, SNOW, 0.25);
const GRANITE_DARK = shiftHex(def.palette.cliff, -0.08);
const ROCK = mixHex(def.palette.cliff, NIGHT, 0.35);
const SLATE = mixHex(IRON, NIGHT, 0.4);
const OCHRE = mixHex(LAMP, RED, 0.35);
const PALE_BLUE = mixHex(NIGHT, SNOW, 0.62);
const PALE_GREEN = mixHex(AURORA_GREEN, SNOW, 0.55);
/** The wooden houses' paint: falu red, ochre, white and a pale green. */
const PAINT = [RED, OCHRE, mixHex(SNOW, LAMP, 0.15), mixHex(PALE_GREEN, NIGHT, 0.15)];
const GLASS = mixHex(NIGHT, '#141B2C', 0.3);
const ICE = mixHex(PALE_BLUE, SNOW, 0.45);
const BARK = mixHex(IRON, OCHRE, 0.3);
const BIRCH = mixHex(SNOW, IRON, 0.12);
const PINE = mixHex(AURORA_GREEN, '#1F3A30', 0.72);
const PINE_DARK = shiftHex(PINE, -0.06);
const WOOD = mixHex(RED, BARK, 0.45);
const FISH = mixHex(OCHRE, GRANITE, 0.45);
/** The warm light of a lit window in the polar night. */
const LIGHT = LAMP;

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her is drawn a little larger than life. */
const HER = 1.1;
/** How far forward of her tile's centre she stands, so that her back keeps to the board. */
const HER_FORWARD = 0.75;

/** Repeatable scatter: the city must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle painted on a wall. `px` true: the wall faces +x (at x = `at`); false: it faces +z (at z = `at`). `u` is its centre along the wall. */
function pane(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, lift = 0.006): void {
  const e = at + lift,
    a = u - w / 2,
    b = u + w / 2;
  if (px) g.quad([e, y, b], [e, y, a], [e, y + h, a], [e, y + h, b], hex, true);
  else g.quad([a, y, e], [b, y, e], [b, y + h, e], [a, y + h, e], hex, true);
}

/** A thin square rod from point `a` to point `b` (a cable, a pole, a rail). */
function rod(g: Geo, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, r: number, hex: string): void {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    len = Math.hypot(dx, dy, dz);
  g.push().at((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2).rotY(Math.atan2(-dz, dx)).rotZ(Math.asin(dy / len));
  g.box(0, -r / 2, 0, len, r, r, hex);
  g.pop();
}

/** A spruce in the snow: three dark tiers, each with snow lying on it. */
function spruce(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.16 * k, BARK, 5);
  for (let i = 0; i < 3; i++) {
    const r = (0.36 - i * 0.09) * k,
      ty = y + (0.12 + i * 0.26) * k;
    g.cone(x, ty, z, r, 0.42 * k, i % 2 ? PINE : PINE_DARK, 7);
    g.cone(x, ty + 0.2 * k, z, r * 0.55, 0.22 * k, WHITE, 7);
  }
}

/** A birch in the polar night: a white trunk with dark marks, bare branches with snow along them. */
function birch(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.045 * k, 0.03 * k, 0.9 * k, BIRCH, 6);
  for (let i = 0; i < 4; i++) g.box(x + 0.02 * k, y + (0.15 + i * 0.18) * k, z + 0.035 * k, 0.04 * k, 0.025 * k, 0.012, IRON);
  for (let i = 0; i < 5; i++) {
    const a = rnd(seed * 7 + i) * Math.PI * 2,
      h = (0.45 + i * 0.1) * k;
    g.push().at(x, y + h, z).rotY(a).rotZ(0.75);
    g.box(0, 0, 0, 0.018 * k, 0.32 * k, 0.018 * k, BARK).box(0.01 * k, 0.04 * k, 0, 0.022 * k, 0.24 * k, 0.026 * k, WHITE);
    g.pop();
  }
}

/** A street lamp: a dark post, a short arm and a lantern lit warm. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.05, 0.035, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.018, 0.015, 0.56, IRON, 5);
  g.box(x + 0.05, y + 0.6, z, 0.12, 0.016, 0.016, IRON);
  g.box(x + 0.1, y + 0.5, z, 0.07, 0.09, 0.07, LIGHT).pyramid(x + 0.1, y + 0.59, z, 0.09, 0.05, 0.09, IRON);
  g.box(x + 0.1, y + 0.63, z, 0.05, 0.015, 0.05, WHITE);
}

/** A lump of snow, low and soft. */
function drift(g: Geo, x: number, y: number, z: number, r: number): void {
  g.dome(x, y, z, r, WHITE, 7, 2, 0.35);
}

/** A wooden house: weatherboards in a Tromsø colour, a dark roof under snow, lit windows. `n` picks which; `k` scales it. */
function house(g: Geo, x: number, y: number, z: number, v: number, k: number): void {
  const h = [0.5, 0.42, 0.58, 0.46][v % 4]! * k,
    w = 0.84 * k,
    wall = PAINT[v % 4]!;
  g.box(x, y, z, w, h, w, wall, false, shiftHex(wall, -0.05)).box(x, y, z, w + 0.02, 0.06, w + 0.02, GRANITE);
  // The trim at the corners, white, as the old houses have it.
  for (const [dx, dz] of [[w / 2, w / 2], [w / 2, -w / 2], [-w / 2, w / 2]] as const) g.box(x + dx, y, z + dz, 0.035, h, 0.035, WHITE);
  g.roof(x, y + h, z, w + 0.06, 0.26 * k, w + 0.08, SLATE);
  g.roof(x, y + h + 0.06 * k, z, w + 0.04, 0.2 * k, w * 0.78, WHITE);
  for (const u of [-0.22, 0.22]) {
    const lit = rnd(x * 13 + z * 7 + u * 10) > 0.35;
    pane(g, false, z + w / 2, x + u * k, y + 0.16 * k, 0.12 * k, 0.15 * k, lit ? LIGHT : GLASS);
    pane(g, true, x + w / 2, z + u * k, y + 0.16 * k, 0.12 * k, 0.15 * k, !lit ? LIGHT : GLASS);
  }
}

/**
 * One of the narrow wooden houses in rows between the streets: two storeys, its gable end to the strait (+x), a
 * steep snowy roof, white trim and windows lit in both storeys. It fits between two streets a tile apart.
 */
function rowHouse(g: Geo, x: number, y: number, z: number, v: number): void {
  const w = 0.52,
    d = 0.82,
    h = 0.6 + (v % 2) * 0.08,
    wall = PAINT[v % 4]!;
  g.box(x, y, z, w + 0.02, 0.06, d + 0.02, GRANITE);
  g.box(x, y, z, w, h, d, wall, false, shiftHex(wall, -0.05));
  for (const [dx, dz] of [[w / 2, d / 2], [w / 2, -d / 2], [-w / 2, d / 2]] as const) g.box(x + dx, y, z + dz, 0.03, h, 0.03, WHITE);
  // The roof, ridge across the street so that the gable faces the strait.
  g.roof(x, y + h, z, w + 0.06, 0.3, d + 0.08, SLATE).roof(x, y + h + 0.06, z, w + 0.04, 0.24, d * 0.8, WHITE);
  // The gable's own window, and two storeys of windows on each face that shows.
  pane(g, true, x + w / 2, z, y + h + 0.04, 0.1, 0.1, LIGHT);
  for (let f = 0; f < 2; f++)
    for (const u of [-0.22, 0.22]) {
      const lit = rnd(x * 5 + z * 11 + f * 3 + u * 7) > 0.3;
      pane(g, false, z + d / 2, x + u * 0.8, y + 0.1 + f * 0.26, 0.11, 0.15, lit ? LIGHT : GLASS);
      pane(g, true, x + w / 2, z + u * 1.4, y + 0.1 + f * 0.26, 0.11, 0.15, !lit || f ? LIGHT : GLASS);
    }
  // A door with a step on the street side.
  pane(g, true, x + w / 2, z - 0.05, y + 0.06, 0.1, 0.18, mixHex(WOOD, IRON, 0.4), 0.008);
}

/** A drying rack for cod: two A-frames of poles, rails across, and rows of fish hung on them. */
function rack(g: Geo, x: number, y: number, z: number): void {
  for (const dz of [-0.3, 0.3]) {
    for (const s of [-1, 1]) {
      g.push().at(x + s * 0.12, y, z + dz).rotZ(s * 0.3).box(0, 0, 0, 0.03, 0.62, 0.03, BARK).pop();
    }
  }
  for (const [dx, h] of [[0, 0.58], [-0.12, 0.4], [0.12, 0.4]] as const) g.box(x + dx, y + h, z, 0.025, 0.025, 0.74, BARK);
  for (let i = 0; i < 6; i++) {
    const u = -0.27 + i * 0.108;
    for (const dx of [-0.12, 0.12]) g.box(x + dx, y + 0.22, z + u, 0.02, 0.18, 0.05, i % 2 ? FISH : shiftHex(FISH, -0.05));
  }
  g.box(x, y + 0.6, z, 0.06, 0.02, 0.76, WHITE);
}

// ───────────────────────────── the landmarks ─────────────────────────────

/**
 * Polaria: the aquarium on the shore, built as a row of great slabs of ice that have toppled against one another
 * towards the sea, the tallest at the back. Pale, with bands of blue glass along their faces.
 */
function polaria(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 1.9, 0.08, 1.6, GRANITE);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const h = 0.95 - i * 0.12,
      px = x - 0.78 + i * 0.4;
    g.push().at(px, y + 0.06, z).rotZ(-0.38);
    g.box(0, 0, 0, 0.22, h, 1.36 - i * 0.04, i % 2 ? ICE : WHITE, false, WHITE);
    pane(g, false, (1.36 - i * 0.04) / 2, 0, 0.18, 0.14, h * 0.55, mixHex(GLASS, PALE_BLUE, 0.35));
    g.box(0.112, h * 0.25, 0, 0.004, h * 0.12, 1.2 - i * 0.04, mixHex(GLASS, PALE_BLUE, 0.4));
    g.pop();
  }
  // The low glass hall they lean on, lit.
  g.box(x + 0.3, y + 0.06, z + 0.55, 1.2, 0.18, 0.3, mixHex(GLASS, PALE_BLUE, 0.3));
  for (let i = 0; i < 5; i++) pane(g, false, z + 0.7, x - 0.15 + i * 0.22, y + 0.09, 0.14, 0.11, LIGHT);
}

/**
 * The coastal ship at the quay, bound north: a long dark hull with a red band at the waterline, white decks stepping
 * up to the bridge, two rows of lit windows and a red funnel. No name and no mark on her. Kept low, because the
 * harbour street runs behind her.
 */
function ship(g: Geo, x: number, z: number): void {
  const y = WATER_Y,
    len = 3.3,
    beam = 0.62;
  g.push().at(x, y, z);
  g.box(0, -0.08, 0.1, beam, 0.32, len - 0.4, NIGHT, true, SLATE);
  // The bow, coming to a point to the north.
  g.quad([-beam / 2, -0.08, -len / 2 + 0.3], [beam / 2, -0.08, -len / 2 + 0.3], [beam / 2, 0.24, -len / 2 + 0.3], [-beam / 2, 0.24, -len / 2 + 0.3], NIGHT);
  g.tri(beam / 2, -0.08, -len / 2 + 0.3, 0, -0.08, -len / 2 - 0.1, 0, 0.26, -len / 2 - 0.15, NIGHT);
  g.tri(beam / 2, -0.08, -len / 2 + 0.3, 0, 0.26, -len / 2 - 0.15, beam / 2, 0.24, -len / 2 + 0.3, NIGHT);
  g.tri(-beam / 2, 0.24, -len / 2 + 0.3, beam / 2, 0.24, -len / 2 + 0.3, 0, 0.26, -len / 2 - 0.15, SLATE);
  g.box(0, 0.02, 0.1, beam + 0.01, 0.04, len - 0.42, RED);
  // The white decks: a long one, a shorter one, and the bridge at the front.
  g.box(0, 0.24, 0.25, beam - 0.08, 0.16, len - 1.0, WHITE);
  g.box(0, 0.4, 0.1, beam - 0.14, 0.12, len - 1.5, WHITE);
  g.box(0, 0.52, -0.55, beam - 0.18, 0.1, 0.36, WHITE);
  pane(g, false, -0.55 - 0.18, 0, 0.55, beam - 0.24, 0.05, GLASS, -0.362);
  for (let i = 0; i < 12; i++) {
    const u = -0.85 + i * 0.18;
    pane(g, true, (beam - 0.08) / 2, u, 0.29, 0.1, 0.06, i % 4 === 3 ? GLASS : LIGHT);
    if (i > 1 && i < 10) pane(g, true, (beam - 0.14) / 2, u, 0.44, 0.08, 0.05, i % 3 ? LIGHT : GLASS);
  }
  for (let i = 0; i < 3; i++) pane(g, false, 0.25 + (len - 1.0) / 2, -0.15 + i * 0.15, 0.29, 0.09, 0.06, LIGHT);
  // The funnel, red with a dark top, and a mast forward.
  g.cyl(0, 0.52, 0.45, 0.09, 0.08, 0.2, RED, 8, IRON).cyl(0, 0.72, 0.45, 0.082, 0.08, 0.04, IRON, 8);
  g.cyl(0, 0.62, -0.55, 0.012, 0.01, 0.34, IRON, 4);
  g.sphere(0, 0.97, -0.55, 0.02, LIGHT, 4);
  g.pop();
}

/** A fishing boat: a short hull in red or white, a wheelhouse with a lit window, and a mast. */
function boat(g: Geo, x: number, z: number, v: number): void {
  const hull = v % 2 ? RED : WHITE;
  g.push().at(x, WATER_Y, z).rotY(v * 0.9);
  g.box(0, -0.06, 0, 0.62, 0.16, 0.26, hull, true, mixHex(WOOD, SNOW, 0.4)).box(0, 0.04, 0, 0.63, 0.03, 0.27, IRON);
  g.box(-0.12, 0.1, 0, 0.18, 0.14, 0.18, WHITE).box(-0.12, 0.24, 0, 0.21, 0.02, 0.21, SLATE);
  pane(g, true, -0.03, 0, 0.15, 0.1, 0.05, LIGHT);
  g.cyl(0.12, 0.1, 0, 0.01, 0.008, 0.36, IRON, 4);
  g.pop();
}

/**
 * The mountain on the mainland, behind Her: rock under snow in a few broad faces, a sharper peak behind, and on the
 * shoulder at the top of the cable car the viewpoint's station. Lower than Her; the high ranges are in the sky.
 */
function mountain(g: Geo, x: number, y: number, z: number): void {
  const peak = (px: number, pz: number, w: number, h: number, d: number): void => {
    g.pyramid(px, y, pz, w, h, d, ROCK);
    const k = 0.42;
    g.pyramid(px, y + h * (1 - k) - 0.004, pz, w * k * 1.04, h * k + 0.01, d * k * 1.04, WHITE);
  };
  peak(x + 1.0, z - 1.1, 1.6, 1.7, 1.3);
  peak(x + 0.15, z - 0.1, 2.4, 1.28, 2.2);
  peak(x - 0.85, z - 0.55, 1.1, 0.7, 1.1);
  // Snow lying in the folds, low down.
  for (let i = 0; i < 6; i++) drift(g, x - 0.9 + rnd(i * 3) * 2.2, y, z + 0.6 + rnd(i * 5) * 0.4, 0.14 + rnd(i) * 0.08);
  // The viewpoint's station on the top, where the cable comes in, and its lit window looking at the town.
  const top = CABLE.to;
  g.box(top.x + 0.05, top.y - 0.4, top.z - 0.08, 0.42, 0.36, 0.36, mixHex(WHITE, GRANITE, 0.3), false, WHITE);
  pane(g, false, top.z + 0.1, top.x + 0.05, top.y - 0.3, 0.3, 0.12, LIGHT);
  pane(g, true, top.x + 0.26, top.z - 0.08, top.y - 0.3, 0.26, 0.12, LIGHT);
  g.box(top.x + 0.05, top.y - 0.04, top.z - 0.08, 0.46, 0.04, 0.4, IRON);
}

/** The cable car's station in the valley: a plain block with the wheel house on top, where the cable comes down. */
function station(g: Geo, x: number, y: number, z: number): void {
  const low = CABLE.from;
  g.box(x, y, z, 0.6, 0.42, 0.56, mixHex(SNOW, GRANITE, 0.4), false, WHITE);
  pane(g, false, z + 0.28, x, y + 0.12, 0.36, 0.18, LIGHT);
  pane(g, true, x + 0.3, z, y + 0.12, 0.3, 0.18, LIGHT);
  g.box(low.x, y + 0.42, low.z, 0.3, low.y - y - 0.42 + 0.04, 0.3, IRON).box(low.x, low.y + 0.02, low.z, 0.34, 0.03, 0.34, WHITE);
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /** Snow banked along the road wherever there is scenery ground beside it, and a few drifts in the town. */
  snowfield(g) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY') continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!isRoad(MAP.tile(t.x + dx, t.z + dz))) continue;
        for (let k = 0; k < 2; k++) {
          const u = (rnd(t.x * 31 + t.z * 17 + k + dx * 3) - 0.5) * 0.6;
          drift(g, t.x + dx * 0.3 + (dz ? u : 0), t.y, t.z + dz * 0.3 + (dx ? u : 0), 0.1 + rnd(t.x + t.z * 9 + k) * 0.05);
        }
      }
    }
  },

  /** The quays: a granite kerb along every edge of land at the water, and a dark line of wet stone at the water. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        pane(g, px, at, u, t.y - 0.06, 1, 0.06, GRANITE, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** The cable car's two ropes, from the valley station up to the viewpoint. */
  cable(g) {
    for (const s of [-0.05, 0.05]) rod(g, { ...CABLE.from, x: CABLE.from.x + s }, { ...CABLE.to, x: CABLE.to.x + s }, 0.014, IRON);
  },

  /** Fishing boats on the strait, where the map's reefs below the quay are. */
  boats(g) {
    (def.map.reefs ?? []).forEach(([x, z], i) => {
      if (z >= 9) boat(g, x, z, i);
    });
  },

  pine(g, it, y) {
    spruce(g, it.x, y, it.z, it.scale);
  },

  birch(g, it, y) {
    birch(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z * 7));
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0, it.scale);
  },

  row(g, it, y) {
    rowHouse(g, it.x, y, it.z, it.n ?? 0);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  rack(g, it, y) {
    rack(g, it.x, y, it.z);
  },

  polaria(g, it, y) {
    polaria(g, it.x, y, it.z);
  },

  ship(g, it) {
    ship(g, it.x, it.z);
  },

  mountain(g, it, y) {
    mountain(g, it.x, y, it.z);
  },

  station(g, it, y) {
    station(g, it.x, y, it.z);
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The Tromsø Bridge: a long thin concrete deck a full tile wide, high over the harbour street and the strait, with a
 * slim girder under it that deepens towards mid-span as the real one rises, and tall lamps along both edges. Open
 * underneath, so the street and the water show through.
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
  const put = (u: number, y: number, sd: number, lu: number, h: number, ls: number, hex: string, top = hex): void => {
    g.box(ax ? u : c + sd, y, ax ? c + sd : u, ax ? lu : ls, h, ax ? ls : lu, hex, true, top);
  };
  const concrete = mixHex(GRANITE, SNOW, 0.35);
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.07, 0, 1, 0.07, 1, concrete, pal.path);
  // The girder: shallow at the ends, where the harbour street passes under, and deepest in the middle.
  const start = u0 - dir * 0.5,
    segs = 10 * n,
    y = first.y - 0.07;
  for (let k = 0; k < segs; k++) {
    const v = (k + 0.5) / segs,
      depth = 0.1 + 0.24 * Math.sin(v * Math.PI) ** 2;
    put(start + dir * v * n, y - depth, 0, n / segs + 0.005, depth, 0.56, mixHex(concrete, NIGHT, 0.18));
  }
  // Tall lamps along both edges, lit warm.
  for (let i = 0; i <= n; i += 1) {
    const u = start + dir * i;
    for (const sd of [-0.47, 0.47]) {
      put(u, first.y, sd, 0.03, 0.5, 0.03, IRON);
      put(u, first.y + 0.47, sd, 0.08, 0.05, 0.08, LIGHT);
    }
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the Arctic Cathedral. A white church made of triangular panels standing one behind another along its length,
 * each a little taller and wider than the one behind it, with a strip of lit glass between each two, rising to one
 * tall sharp triangle at the front; in that front a great wall of glass from the ground to near the point, lit warm,
 * its panes between plain upright mullions; a low entrance before it. Architecture only: there is no cross and no
 * figure anywhere on her.
 */
function monument(g: Geo): void {
  // Her tile is on the board's back edge: she is set forward onto the snow before her, so that nothing hangs over the edge.
  g.push().at(0, 0, HER_FORWARD).scale(HER);
  // Her ground is half a unit above the mainland around her; `low` is that ground in her local units.
  const low = -0.5 / HER;
  const panels = 7,
    back = -0.98,
    step = 0.21,
    depth = 0.24;
  const white = WHITE,
    shade = mixHex(SNOW, NIGHT, 0.1),
    seam = mixHex(LIGHT, VIOLET, 0.2);
  // The plinth she stands on, down to the mainland's ground.
  g.box(0, low, -0.19, 1.42, -low + 0.06, 1.82, GRANITE_DARK, false, shade);
  let front = 0,
    tall = 0,
    half = 0;
  for (let k = 0; k < panels; k++) {
    const v = k / (panels - 1),
      h = 1.35 + v * 1.65,
      w = 0.38 + v * 0.2,
      z = back + k * step;
    // The lit seam between this panel and the one behind it, set in a little.
    if (k > 0) g.push().at(0, 0.06, z - depth / 2 + 0.02).rotY(Math.PI / 2).roof(0, 0, 0, 0.06, h - 0.1, 2 * w - 0.08, seam).pop();
    // The panel: two white slopes meeting at a sharp ridge.
    g.push().at(0, 0.06, z).rotY(Math.PI / 2).roof(0, 0, 0, depth, h, 2 * w, k % 2 ? white : shade).pop();
    front = z + depth / 2;
    tall = h;
    half = w;
  }
  // The great glass wall in the front triangle, lit from within, and its upright mullions.
  const f = front + 0.004,
    base = 0.14,
    gw = half - 0.1,
    gh = tall - 0.34;
  g.tri(-gw, base, f, gw, base, f, 0, base + gh, f, mixHex(LIGHT, GLASS, 0.25), true);
  for (let i = -3; i <= 3; i++) {
    const u = (i / 3.6) * gw,
      top = base + gh * (1 - Math.abs(u) / gw);
    g.quad([u - 0.012, base, f + 0.003], [u + 0.012, base, f + 0.003], [u + 0.012, top, f + 0.003], [u - 0.012, top, f + 0.003], white, true);
  }
  // Two bands of colour in the glass near its foot, as in the real one's windows: violet and green, laid edge to edge.
  for (const [k, hex] of [[0, VIOLET], [1, AURORA_GREEN]] as const) {
    const y0 = base + 0.12 + k * 0.16,
      y1 = y0 + 0.12,
      w0 = gw * (1 - (y0 - base) / gh),
      w1 = gw * (1 - (y1 - base) / gh);
    g.quad([-w0 + 0.02, y0, f + 0.002], [w0 - 0.02, y0, f + 0.002], [w1 - 0.02, y1, f + 0.002], [-w1 + 0.02, y1, f + 0.002], mixHex(hex, LIGHT, 0.35), true);
  }
  // The low entrance in front: a white block with its own small gable and a door, lit.
  const ez = front + 0.16;
  g.box(0, 0.06, ez, 0.62, 0.26, 0.3, white, false, shade);
  g.push().at(0, 0.32, ez).rotY(Math.PI / 2).roof(0, 0, 0, 0.32, 0.16, 0.66, shade).pop();
  pane(g, false, ez + 0.15, 0, 0.08, 0.16, 0.18, LIGHT);
  for (const s of [-1, 1]) pane(g, false, ez + 0.15, s * 0.2, 0.14, 0.08, 0.08, GLASS);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const RANGE = mixHex(SKY1, '#14203C', 0.55);
const RANGE_FAR = mixHex(SKY1, SKY2, 0.35);
const RANGE_SNOW = mixHex(SNOW, SKY2, 0.35);
const hexA = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
/** The far ranges all round, white under the blue: long ridges, and the sharp pyramid of the peak over the valley. */
const RANGES = svgUrl(
  `<path d='M0,60 V38 L18,30 L34,34 L52,22 L66,28 L80,24 L96,32 L116,30 L132,18 L150,26 L170,30 L190,24 L210,32 L232,28 L250,20 L270,30 L292,26 L312,32 L340,30 V60 Z' fill='${RANGE_FAR}'/>` +
    `<path d='M52,22 L58,27 L50,28 Z M132,18 L139,24 L127,25 Z M250,20 L257,26 L245,27 Z' fill='${RANGE_SNOW}'/>`,
  340,
  60,
);
const PEAKS = svgUrl(
  `<path d='M0,60 V46 L24,40 L44,44 L70,36 L92,42 L118,40 L150,14 L176,38 L200,42 L226,36 L250,44 L280,38 L306,44 L340,42 V60 Z' fill='${RANGE}'/>` +
    // the pyramid peak's snowfields, and snow along the ridges
    `<path d='M150,14 L162,26 L156,28 L150,24 L144,30 L139,26 Z' fill='${RANGE_SNOW}'/><path d='M70,36 L76,39 L64,40 Z M226,36 L232,39 L220,40 Z' fill='${RANGE_SNOW}'/>`,
  340,
  60,
);
/** One fold of a curtain of the lights: bright at its foot, fading to nothing as it rises. */
const curtain = (hex: string, hem: string, a: number): string =>
  `background:repeating-linear-gradient(90deg,${hexA(hex, 0)} 0 1.1vmin,${hexA(SNOW, a * 0.35)} 1.4vmin,${hexA(hex, 0)} 1.8vmin 3.2vmin),` +
  `linear-gradient(to top,${hexA(hem, 0)} 0%,${hexA(hem, a * 0.6)} 8%,${hexA(hex, a)} 22%,${hexA(hex, a * 0.4)} 55%,${hexA(hex, 0)} 100%);` +
  'mask-image:radial-gradient(ellipse 50% 100% at 50% 100%,#000 35%,transparent 100%);-webkit-mask-image:radial-gradient(ellipse 50% 100% at 50% 100%,#000 35%,transparent 100%);' +
  'filter:blur(1.5px)';
const STARS =
  `background-image:radial-gradient(${SNOW} .8px,transparent 1.3px),radial-gradient(${PALE_BLUE} .7px,transparent 1.2px),radial-gradient(${SNOW} .6px,transparent 1.1px);` +
  'background-size:31vmin 23vmin,19vmin 29vmin,13vmin 17vmin;background-position:4vmin 6vmin,12vmin 3vmin,7vmin 11vmin';
const MIST = `border-radius:50%;background:radial-gradient(closest-side,${hexA(mixHex(SKY2, SNOW, 0.3), 0.55)},${hexA(SKY2, 0)})`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the cable car to go up or down, and to wait at each end. */
const CABLE_TRIP = 18;
const CABLE_WAIT = 6;

/** The curtain of the lights over the back of the island: how many folds, where they run, how high. */
const FOLDS = 26;
const CURTAIN = { x0: -3, x1: 25, z: -3.2, foot: 3.4, top: 8.2 };

/** A glyph in the XY plane, facing +z, about 0.6 tall: Storm's bolt or Frost's six-armed star. */
function glyph(element: string): Geo {
  const g = new Geo();
  if (element === 'storm') {
    const pts: [number, number][] = [[0.06, 0.32], [-0.14, -0.02], [0.0, -0.02], [-0.08, -0.32], [0.16, 0.06], [0.02, 0.06], [0.12, 0.32]];
    // A zig-zag bolt as a fan of triangles from its middle, both faces.
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
      g.tri(0, 0, 0, a[0], a[1], 0, b[0], b[1], 0, WHITE, true).tri(0, 0, 0, b[0], b[1], 0, a[0], a[1], 0, WHITE, true);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      g.push().rotZ((i * Math.PI) / 3);
      g.box(0, 0, 0, 0.05, 0.3, 0.02, WHITE);
      g.push().at(0, 0.18, 0).rotZ(0.7).box(0, 0, 0, 0.035, 0.1, 0.02, WHITE).pop();
      g.push().at(0, 0.18, 0).rotZ(-0.7).box(0, 0, 0, 0.035, 0.1, 0.02, WHITE).pop();
      g.pop();
    }
  }
  return g;
}

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();

  // The cable car's cabin, red, hanging under its ropes.
  const cg = new Geo();
  cg.box(0, -0.06, 0, 0.012, 0.08, 0.012, IRON).box(0, -0.06, 0, 0.12, 0.012, 0.04, IRON);
  cg.box(0, -0.3, 0, 0.22, 0.22, 0.26, RED, true, WHITE);
  pane(cg, false, 0.13, 0, -0.22, 0.16, 0.08, LIGHT);
  pane(cg, true, 0.11, 0, -0.22, 0.18, 0.08, LIGHT);
  const cabin = new THREE.Mesh(cg.build(), mat);
  cabin.name = 'cableCar';
  group.add(cabin);

  // The lights: one long curtain of folds behind the island, white in its vertices and tinted by its material, so
  // that one mesh can glow green or violet; brighter at its foot and gone by its top.
  const pos: number[] = [],
    col: number[] = [];
  for (let i = 0; i <= FOLDS; i++) {
    const u = i / FOLDS;
    for (const [y, a] of [[CURTAIN.foot, 0], [CURTAIN.foot + 0.5, 0.95], [CURTAIN.foot + 2.2, 0.45], [CURTAIN.top, 0]] as const) {
      pos.push(CURTAIN.x0 + u * (CURTAIN.x1 - CURTAIN.x0), y, CURTAIN.z);
      col.push(1, 1, 1, a);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < FOLDS; i++)
    for (let k = 0; k < 3; k++) {
      const a = i * 4 + k, b = a + 4;
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cgeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  cgeo.setIndex(index);
  const curtainMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const lights = new THREE.Mesh(cgeo, curtainMat);
  lights.name = 'northernLights';
  lights.frustumCulled = false;
  group.add(lights);
  const at = cgeo.getAttribute('position') as THREE.BufferAttribute;

  // Over Her while the lights are up: the mark of what they make everything fear, so colour is not the only sign.
  const marks = AURORA.colours.map((c) => {
    const m = new THREE.Mesh(glyph(c.fears).build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
    m.name = `mark:${c.fears}`;
    m.visible = false;
    group.add(m);
    return m;
  });
  const her = ctx.map.monument;
  const markY = her.y + 3.3 * HER + 0.55;

  const tint = new THREE.Color();
  const quiet = new THREE.Color(AURORA_GREEN);
  const hues = AURORA.colours.map((c) => new THREE.Color(c.name === 'green' ? AURORA_GREEN : VIOLET));
  let level = 0,
    shown = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the cable car ──
    const leg = CABLE_TRIP + CABLE_WAIT,
      t = calm ? 0.35 : time % (2 * leg),
      up = t < leg,
      k = calm ? t : ease(Math.min(1, Math.max(0, ((up ? t : t - leg) - CABLE_WAIT / 2) / CABLE_TRIP))),
      s = up ? k : 1 - k;
    cabin.position.set(CABLE.from.x + (CABLE.to.x - CABLE.from.x) * s, CABLE.from.y + (CABLE.to.y - CABLE.from.y) * s, CABLE.from.z + (CABLE.to.z - CABLE.from.z) * s);

    // ── the lights ──
    const now = lightsLevel(sim);
    const want = now.level;
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 1.5));
    if (Math.abs(want - level) < 0.004) level = want;
    const turn = now.colour ? AURORA.colours.indexOf(now.colour) : -1;
    if (turn >= 0) shown = turn;
    tint.copy(quiet).lerp(hues[shown]!, Math.min(1, level * 2));
    curtainMat.color.copy(tint);
    // Always a faint curtain over the town; much brighter while the lights are up.
    curtainMat.opacity = 0.16 + 0.6 * level;
    // The folds sway, slowly.
    for (let i = 0; i <= FOLDS; i++) {
      const u = i / FOLDS,
        wave = calm ? 0 : Math.sin(time * 0.25 + u * 9) * 0.5 + Math.sin(time * 0.11 + u * 23) * 0.25;
      for (let r = 0; r < 4; r++) at.setZ(i * 4 + r, CURTAIN.z + wave * (0.4 + r * 0.25));
    }
    at.needsUpdate = true;

    // ── the mark over Her ──
    const view = ctx.view();
    marks.forEach((m, i) => {
      const on = i === shown ? level : 0;
      m.visible = on > 0.02;
      if (!m.visible) return;
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, on * 1.4);
      (m.material as THREE.MeshBasicMaterial).color.copy(hues[i]!).lerp(new THREE.Color(SNOW), 0.4);
      m.position.set(her.x, markY + (calm ? 0 : Math.sin(time * 0.8) * 0.06), her.z + HER_FORWARD + 0.3);
      m.rotation.set(-view.pitch, view.yaw, 0, 'YXZ');
      m.scale.setScalar(0.9 + 0.3 * Math.min(1, on));
    });
  };
}

// The sledge runs: a spray of snow off its runners.
registerFx('mush', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.1, e.z, 14, WHITE, 1.6, 0.6, 0.7, K.chunk, 0.8);
  fx.ring(e.x, y, e.z, 0.3, 1.1, 0.6, RED, 0.45);
});
// The dogs come off the traces: a ring where the sledge is, and one where each dog lands ahead of it.
registerFx('unhitch', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, 1.3, 0.8, WHITE, 0.55);
});
registerFx('unhitched', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.15, 0.7, 0.5, PALE_BLUE, 0.5, e.v * 0.08);
  fx.burst(e.x, y + 0.1, e.z, 5, WHITE, 1.1, 0.4, 0.6, K.chunk, 0.6);
});
// The bear lies down white on white: slow rings of snow, and drifting crystals about it for as long as it lies there.
registerFx('whiteout', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.4, 1.5, 1.2, i % 2 ? WHITE : PALE_BLUE, 0.5, i * 0.3);
  fx.during(e.v, e.id, e.x, e.z, (f, _c, px, gy, pz, u) => {
    if (Math.floor(u * 40) % 3 === 0) f.card(FX.star, px + Math.sin(u * 37) * 0.6, gy + 0.3 + ((u * 7) % 1) * 0.8, pz + Math.cos(u * 29) * 0.6, 0.08, WHITE);
  });
});
// A fox trots up behind the bear.
registerFx('follower', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.15, 0.6, 0.5, WHITE, 0.45, e.v * 0.1);
});
// The lights gather over Her, in their colour; then, as they come up, rings in their colour run along the road.
for (const c of AURORA.colours) {
  const hex = c.name === 'green' ? AURORA_GREEN : VIOLET;
  registerFx(`stageEventWarn:${c.event}`, (fx, _ctx, e, y) => {
    for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 2, 1.4, i % 2 ? WHITE : hex, 0.5, i * 0.6);
  });
  registerFx(`stageEvent:${c.event}`, (fx, ctx) => {
    const road = ctx.map.groundRoutes[0]!.points;
    for (let i = 3; i < road.length; i += 7) fx.ring(road[i]!.x, road[i]!.y, road[i]!.z, 0.2, 0.9, 0.9, hex, 0.45, (i % 5) * 0.1);
  });
}
registerFx('lightsFade', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.4, 0.3, 0.8, PALE_BLUE, 0.35);
});

export const tromso: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Arctic Fox: small and white, big ears, a great plume of a tail.
    runner: { body: '#EEF2F7', trim: '#C5CFDC', prop: BARK, head: -1, features: ['ears', 'plumeTail', 'snout'], pale: IRON },
    // Trapper: furs from hat to boots, a broad fur hat, a scarf.
    soldier: { body: '#7A5C44', trim: mixHex(SNOW, OCHRE, 0.25), prop: WOOD, head: 2, features: ['eyes', 'scarf'], pale: WHITE },
    // Stockfish Porter: in oilskins behind a wooden rack of dried cod.
    shieldbearer: { body: '#3B4A66', trim: LAMP, prop: mixHex(WOOD, FISH, 0.4), head: 1, features: ['eyes'], slab: true },
    // Sea Eagle: broad brown wings, a white tail and a heavy yellow beak.
    flyer: { body: '#6B4E36', trim: '#F2EEE6', prop: '#E3B23C', head: 0, features: ['beak', 'tail'], pale: IRON },
    // Walrus: brown and wrinkled, two long tusks and a bristly snout.
    brute: { body: '#8C6B58', trim: '#6E5446', prop: BARK, head: -1, features: ['tusks', 'snout'], pale: '#F3EDDC' },
  },
  eggs: {
    // A sun bun: a round golden bun with yellow custard in its middle.
    'tromso.sunbun': (g) => {
      const bun = mixHex(OCHRE, LAMP, 0.4);
      g.dome(0, 0, 0, 0.14, bun, 10, 3, 0.45).disc(0, 0.06, 0, 0.07, '#F7D85A', 12);
      g.dome(0, 0.06, 0, 0.065, '#F7D85A', 10, 2, 0.25);
      for (let i = 0; i < 6; i++) g.box(Math.cos(i) * 0.1, 0.045, Math.sin(i) * 0.1, 0.012, 0.008, 0.012, WHITE);
    },
    // A sledge dog's bootie: a little fleece sock with a strap.
    'tromso.bootie': (g) => {
      g.box(0, 0, 0, 0.1, 0.16, 0.1, RED).box(0, 0, 0.06, 0.1, 0.06, 0.12, RED).box(0, 0.12, 0, 0.105, 0.025, 0.105, '#2E3138');
      g.box(0, 0.002, 0.05, 0.11, 0.008, 0.18, IRON);
    },
    // A dented flask of coffee and its cup.
    'tromso.flask': (g) => {
      g.push().rotZ(Math.PI / 2 - 0.15);
      g.cyl(0, -0.12, 0, 0.05, 0.05, 0.24, mixHex(SNOW, GRANITE, 0.45), 10).cyl(0, 0.12, 0, 0.052, 0.052, 0.04, RED, 10);
      g.pop();
      g.cyl(0.08, 0, 0.1, 0.04, 0.05, 0.07, RED, 10).disc(0.08, 0.06, 0.1, 0.035, '#5B3A22', 10);
    },
  },
  skyShapes: [
    // Far: the polar night's deep blue overhead, stars, the long blue dusk low in the south, and the ranges all round.
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:36%;background:linear-gradient(${SKY0},${hexA(SKY0, 0)});opacity:.7` },
    { depth: 0, name: 'stars', css: `left:-8%;top:-8%;width:116%;height:60%;${STARS};opacity:.55`, motion: { kind: 'breathe', period: 26, amount: 0.25 } },
    {
      depth: 0,
      name: 'dusk',
      css: `left:-8%;bottom:calc(${HORIZON} - 2vmin);width:116%;height:20vmin;background:linear-gradient(${hexA(SKY2, 0)},${hexA(mixHex(SKY2, '#E9B8C4', 0.35), 0.55)} 70%,${hexA(mixHex(SNOW, SKY2, 0.4), 0.7)})`,
      motion: { kind: 'breathe', period: 30, amount: 0.2 },
    },
    { depth: 0, name: 'ranges', css: `left:-8%;bottom:calc(${HORIZON} + 2vmin);width:116%;height:13vmin;background:${RANGES} 0 100%/90vmin 13vmin repeat-x;opacity:.8` },
    { depth: 0, name: 'horizon', css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SNOW, 0.2)},${mixHex(SKY2, SKY1, 0.45)} 10vmin,${mixHex(SKY1, SKY0, 0.4)});opacity:.85` },
    // Mid: the lights, the star of the sky: green curtains with a violet hem, swaying and breathing, and the near peaks.
    { depth: 1, name: 'aurora', css: `left:6%;top:6%;width:48vmin;height:34vmin;rotate:-14deg;${curtain(AURORA_GREEN, VIOLET, 0.55)}`, motion: [{ kind: 'sway', period: 34, x: 3, y: 1 }, { kind: 'breathe', period: 14, amount: 0.45 }] },
    { depth: 1, css: `left:36%;top:2%;width:62vmin;height:28vmin;rotate:8deg;${curtain(AURORA_GREEN, VIOLET, 0.45)}`, motion: [{ kind: 'sway', period: 41, x: 4, y: 1 }, { kind: 'breathe', period: 18, amount: 0.5 }] },
    { depth: 1, css: `left:66%;top:12%;width:40vmin;height:26vmin;rotate:18deg;${curtain(VIOLET, AURORA_GREEN, 0.3)}`, motion: [{ kind: 'sway', period: 37, x: 3, y: 1 }, { kind: 'breathe', period: 22, amount: 0.5 }] },
    { depth: 1, name: 'peaks', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:16vmin;background:${PEAKS} 0 100%/110vmin 16vmin repeat-x;opacity:.85` },
    // Near: mist lying on the strait.
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 2vmin);width:60vmin;height:5vmin;${MIST};opacity:.5`, motion: { kind: 'cross', period: 430 } },
    { depth: 2, css: `left:34%;bottom:calc(${HORIZON} + 8vmin);width:42vmin;height:4vmin;${MIST};opacity:.4`, motion: { kind: 'cross', period: 510 } },
    // Front: a little diamond dust, the cold's own glitter, drifting by.
    {
      depth: 3,
      css:
        `left:-40vmin;top:-60vmin;width:calc(100% + 80vmin);height:calc(100% + 100vmin);opacity:.45;background-image:radial-gradient(${SNOW} .9px,transparent 1.4px),radial-gradient(${PALE_GREEN} .7px,transparent 1.2px);` +
        'background-size:53vmin 41vmin,37vmin 47vmin;background-position:9vmin 13vmin,23vmin 5vmin',
      motion: { kind: 'slide', period: 90, x: 53, y: 41 },
    },
  ],
  /** The Champion dressed for the polar night: a red anorak with a fur-edged hood, snow trousers, and a camera tripod over one shoulder for the lights. */
  champion(g) {
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.14, 0.44, 0.16, NIGHT).box(s, 0, 0.02, 0.16, 0.1, 0.21, IRON);
    g.box(0, 0.44, 0, 0.48, 0.52, 0.3, RED);
    g.box(0, 0.44, 0, 0.5, 0.06, 0.32, WHITE);
    g.box(-0.3, 0.52, 0, 0.12, 0.42, 0.14, RED).box(0.3, 0.52, 0, 0.12, 0.42, 0.14, RED);
    g.sphere(0, 1.08, 0, 0.15, mixHex(SNOW, OCHRE, 0.28), 6);
    g.dome(0, 1.06, -0.02, 0.21, RED, 8, 3, 1).cyl(0, 1.02, 0.02, 0.2, 0.2, 0.08, WHITE, 9);
    g.push().at(0.18, 0.5, -0.16).rotZ(-0.35);
    for (const a of [-0.12, 0, 0.12]) g.push().rotX(a).box(0, 0, 0, 0.025, 1.3, 0.025, IRON).pop();
    g.box(0, 1.3, 0, 0.14, 0.1, 0.1, IRON);
    g.pop();
  },
  animate,
};
