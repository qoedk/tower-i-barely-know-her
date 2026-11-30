import * as THREE from 'three';
import { APRON_AT, RUSH, copenhagen as def } from '../../data/worlds/copenhagen';
import type { Palette } from '../../data/types';
import { lampsOut } from '../../sim/abilities/copenhagen';
import { rushLevel, rushRides } from '../../sim/events/copenhagen';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { nightWatchman } from '../bosses/nightWatchman';
import { tinderboxDog } from '../bosses/tinderboxDog';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl, swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('nightWatchman', nightWatchman);
registerBoss('tinderboxDog', tinderboxDog);

/**
 * Copenhagen: pale stone and granite quays, red tile and green copper over them, and painted plaster wherever a
 * merchant could afford paint. The city is flat; what stands up is kept to the two back edges of the board (the
 * King's Garden along the north, the far bank of the Lakes along the west) and the rest is a storey or two, so
 * the road and the water are never behind a wall. Everything here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const SANDSTONE = C.sandstone!,
  VERDIGRIS = C.verdigris!,
  BRICK = C.brick!,
  OCHRE = C.ochre!,
  HARBOUR = C.harbour!,
  TAR = C.tar!;
const WHITE = shiftHex(SANDSTONE, 0.06, 0.5);
const STONE_DARK = shiftHex(SANDSTONE, -0.1);
const GRANITE = def.palette.cliff;
const TILE = shiftHex(BRICK, 0.02);
const TILE_DARK = shiftHex(BRICK, -0.07);
const WALL_BRICK = mixHex(BRICK, OCHRE, 0.3);
const TOWER_BRICK = mixHex(OCHRE, BRICK, 0.34);
const COPPER_PALE = mixHex(VERDIGRIS, WHITE, 0.3);
const COPPER_DARK = shiftHex(VERDIGRIS, -0.08);
const LEAF = shiftHex(mixHex(VERDIGRIS, OCHRE, 0.3), -0.04);
const LEAF_DARK = shiftHex(LEAF, -0.07);
const TIMBER = mixHex(TAR, BRICK, 0.4);
const TIMBER_PALE = mixHex(TIMBER, OCHRE, 0.45);
const GLASS = mixHex(HARBOUR, WHITE, 0.62);
const PANE = mixHex(TAR, HARBOUR, 0.35);
const ASPHALT = mixHex(def.palette.ground, TAR, 0.24);
const LANE_BLUE = mixHex(HARBOUR, WHITE, 0.28);
const GILT = shiftHex(OCHRE, 0.06);
const LAMP_GLOW = '#FFE7A6';
const NIGHT = '#1E2A44';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her is drawn larger than life; the pennant's place is shared with the animator. */
const HER = 1.12,
  POLE_TOP = 3.42;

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

/** A flat convex shape painted on the ground at height `y`, from its corners as [x, z] in either order: it always faces up. */
function laid(g: Geo, y: number, hex: string, ...pts: [number, number][]): void {
  const [a, b, c] = pts as [[number, number], [number, number], [number, number]];
  const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
  const p = up ? pts : [...pts].reverse();
  for (let i = 1; i + 1 < p.length; i++) g.tri(p[0]![0], y, p[0]![1], p[i]![0], y, p[i]![1], p[i + 1]![0], y, p[i + 1]![1], hex, true);
}

/** A sash window: a white frame with a dark pane in it. */
function sash(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, frame = WHITE): void {
  pane(g, px, at, u, y, w, h, frame);
  pane(g, px, at, u, y + 0.014, w - 0.03, h - 0.028, PANE, 0.009);
}

/** A round-headed opening painted on a wall (a door, a church window). */
function arched(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string): void {
  pane(g, px, at, u, y, w, h, hex);
  const e = at + 0.006,
    top = y + h;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI,
      a1 = ((i + 1) / 4) * Math.PI,
      r = w / 2;
    const p0 = [u + Math.cos(a0) * r, top + Math.sin(a0) * r],
      p1 = [u + Math.cos(a1) * r, top + Math.sin(a1) * r];
    if (px) g.tri(e, top, u, e, p0[1]!, p0[0]!, e, p1[1]!, p1[0]!, hex, true);
    else g.tri(u, top, e, p0[0]!, p0[1]!, e, p1[0]!, p1[1]!, e, hex, true);
  }
}

/** A lime tree, clipped round as the city keeps them. */
function lime(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.cyl(x, y, z, 0.045 * k, 0.035 * k, 0.4 * k, TIMBER, 6);
  g.sphere(x, y + 0.66 * k, z, 0.3 * k, seed % 2 ? LEAF : LEAF_DARK, 7);
  g.sphere(x + 0.15 * k, y + 0.56 * k, z + 0.1 * k, 0.2 * k, shiftHex(LEAF, 0.04), 6);
  g.sphere(x - 0.14 * k, y + 0.6 * k, z - 0.06 * k, 0.19 * k, LEAF_DARK, 6);
}

/** A copper spire gone green: a square foot, a lantern and a long point with a gilt ball. */
function spire(g: Geo, x: number, y: number, z: number, w: number, h: number): void {
  g.pyramid(x, y, z, w, h * 0.34, w, VERDIGRIS);
  g.box(x, y + h * 0.2, z, w * 0.42, h * 0.16, w * 0.42, COPPER_PALE);
  g.pyramid(x, y + h * 0.36, z, w * 0.56, h * 0.6, w * 0.56, VERDIGRIS);
  g.sphere(x, y + h * 0.97, z, w * 0.07, GILT, 5);
}

/**
 * A bicycle in local space, along x with the front wheel at +x: two wheels, a frame, handlebars and a saddle.
 * It is everywhere in this city, so it is drawn with as few faces as will still read as one.
 */
function bicycle(g: Geo, frame: string, k = 1): void {
  for (const wx of [-0.15, 0.15])
    g.push().at(wx * k, 0.1 * k, 0).rotX(Math.PI / 2).cyl(0, -0.008 * k, 0, 0.1 * k, 0.1 * k, 0.016 * k, TAR, 8, TAR).pop();
  g.box(0, 0.11 * k, 0, 0.26 * k, 0.022 * k, 0.02 * k, frame);
  g.push().at(-0.04 * k, 0.11 * k, 0).rotZ(-0.5).box(0, 0, 0, 0.022 * k, 0.17 * k, 0.02 * k, frame).pop();
  g.push().at(0.13 * k, 0.1 * k, 0).rotZ(0.3).box(0, 0, 0, 0.02 * k, 0.2 * k, 0.02 * k, frame).pop();
  g.box(0.08 * k, 0.28 * k, 0, 0.03 * k, 0.02 * k, 0.16 * k, TAR);
  g.box(-0.1 * k, 0.25 * k, 0, 0.09 * k, 0.025 * k, 0.05 * k, TAR);
}

/** Somebody on a bicycle, in local space along x: the bicycle, a coat, a head, and a scarf that is always out behind. */
function cyclist(g: Geo, coat: string, frame: string): void {
  bicycle(g, frame, 1.25);
  g.push().at(-0.08, 0.34, 0).rotZ(-0.35).box(0, 0, 0, 0.13, 0.26, 0.15, coat).pop();
  g.box(-0.02, 0.2, 0.05, 0.06, 0.16, 0.05, TAR).box(-0.02, 0.2, -0.05, 0.06, 0.16, 0.05, TAR);
  g.box(0.06, 0.44, 0, 0.16, 0.035, 0.17, coat);
  g.sphere(0.04, 0.63, 0, 0.065, WHITE, 6);
  g.box(-0.1, 0.56, 0, 0.16, 0.035, 0.05, OCHRE);
}

/** A guard of the palace: dark tunic, pale blue trousers, white cross-belts and the tall bearskin. */
function guard(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.box(x - 0.035 * k, y, z, 0.05 * k, 0.17 * k, 0.06 * k, LANE_BLUE).box(x + 0.035 * k, y, z, 0.05 * k, 0.17 * k, 0.06 * k, LANE_BLUE);
  g.box(x, y + 0.17 * k, z, 0.15 * k, 0.19 * k, 0.1 * k, shiftHex(HARBOUR, -0.2));
  g.box(x, y + 0.24 * k, z + 0.052 * k, 0.15 * k, 0.03 * k, 0.01 * k, WHITE);
  g.sphere(x, y + 0.41 * k, z, 0.05 * k, WHITE, 5);
  g.cyl(x, y + 0.42 * k, z, 0.06 * k, 0.055 * k, 0.16 * k, TAR, 7);
  g.box(x + 0.09 * k, y + 0.12 * k, z, 0.018 * k, 0.4 * k, 0.018 * k, TAR);
}

/** A street lamp of the old kind: a dark post and a four-sided lantern. Its light is the animator's. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.06, 0.04, 0.07, TAR, 6).cyl(x, y + 0.07, z, 0.02, 0.018, 0.5, TAR, 5);
  g.box(x, y + 0.57, z, 0.1, 0.02, 0.1, TAR).box(x, y + 0.59, z, 0.075, 0.1, 0.075, shiftHex(OCHRE, 0.14, 0.6)).pyramid(x, y + 0.69, z, 0.12, 0.06, 0.12, TAR);
}
/** How high a street lamp's light hangs above its foot. */
const LAMP_Y = 0.64;

/** Three swans: white hulls, an S of neck, a brick-red bill. They keep to their corner of the lake. */
function swan(g: Geo, x: number, y: number, z: number, turn: number, k = 1, hex = WHITE): void {
  g.push().at(x, y, z).rotY(turn).scale(k);
  g.box(0, -0.02, 0, 0.2, 0.09, 0.13, hex, true).box(-0.09, 0.02, 0, 0.1, 0.08, 0.1, hex).box(-0.15, 0.06, 0, 0.05, 0.06, 0.06, hex);
  g.box(0.09, 0.05, 0, 0.035, 0.15, 0.035, hex).box(0.12, 0.18, 0, 0.07, 0.04, 0.04, hex).box(0.165, 0.175, 0, 0.04, 0.025, 0.03, hex === WHITE ? BRICK : TAR);
  g.pop();
}

// ───────────────────────────── Nyhavn ─────────────────────────────

/** The painted fronts of the sunny side: [plaster, wall height, the gable it wears]. */
const FRONTS: [string, number, number][] = [
  [OCHRE, 0.98, 1],
  [shiftHex(BRICK, 0.05, 1.1), 0.86, 0],
  [mixHex(HARBOUR, WHITE, 0.2), 1.04, 2],
  [shiftHex(OCHRE, 0.1, 0.8), 0.9, 0],
  [mixHex(BRICK, WHITE, 0.55), 1.0, 1],
];

/**
 * One house of Nyhavn: tall, narrow and no two the same height. A dark plinth, a painted front with white sash
 * windows in rows, a red tile roof whose eaves face the quay, and on some a gable or a dormer breaking it. The
 * whole is kept under a unit and a half so the stair behind it is never out of sight.
 */
function gable(g: Geo, x: number, y: number, z: number, v: number): void {
  const [wall, h, kind] = FRONTS[v % FRONTS.length]!,
    w = 0.94,
    d = 0.62,
    fz = z + d / 2;
  g.box(x, y, z, w, h, d, wall);
  g.box(x, y, z, w + 0.012, 0.09, d + 0.012, shiftHex(TAR, 0.12));
  g.box(x, y + h - 0.035, z, w + 0.03, 0.035, d + 0.03, WHITE);
  g.roof(x, y + h, z, w, 0.3, d + 0.08, v % 2 ? TILE_DARK : TILE);
  // Windows: three to a floor, and the door at one side under a white lintel.
  const floors = h > 0.95 ? 3 : 2;
  for (let f = 0; f < floors; f++) {
    const wy = y + 0.36 + f * ((h - 0.46) / floors) * 1.02;
    for (const u of [-0.29, 0, 0.29]) sash(g, false, fz, x + u, wy, 0.13, 0.17);
  }
  for (const u of [0, 0.29]) sash(g, false, fz, x + u, y + 0.12, 0.13, 0.17);
  pane(g, false, fz, x - 0.29, y + 0.09, 0.13, 0.22, v % 2 ? VERDIGRIS : shiftHex(TAR, 0.1));
  pane(g, false, fz, x - 0.29, y + 0.31, 0.17, 0.025, WHITE);
  if (kind === 1) {
    // A gabled dormer the width of one window, with its own little roof.
    g.box(x, y + h, z + d / 2 - 0.07, 0.3, 0.2, 0.14, wall);
    g.push().at(x, y + h + 0.2, z + d / 2 - 0.07).rotY(Math.PI / 2).roof(0, 0, 0, 0.16, 0.13, 0.34, TILE_DARK).pop();
    sash(g, false, fz, x, y + h + 0.04, 0.12, 0.13);
  } else if (kind === 2) {
    // A stepped front gable standing up through the eaves.
    for (let i = 0; i < 3; i++) g.box(x, y + h + i * 0.11, z + d / 2 - 0.04, 0.5 - i * 0.16, 0.11, 0.08, wall);
    pane(g, false, fz, x, y + h + 0.03, 0.09, 0.1, PANE);
  } else g.box(x + 0.2, y + h + 0.12, z - 0.1, 0.11, 0.22, 0.11, WALL_BRICK);
  // The side that shows on the last house of the row.
  for (let f = 0; f < 2; f++) sash(g, true, x + w / 2, z, y + 0.3 + f * 0.3, 0.12, 0.16);
}

/** A wooden ship of the canal in local space along x, bow at +x, afloat on y = 0: tarred hull, a pale deck, a mast and a furled sail. */
function hull(g: Geo, len: number, stripe: string, mast: number): void {
  g.box(0, -0.06, 0, len * 0.6, 0.2, 0.36, TAR, true, TIMBER_PALE);
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++) g.box(s * len * (0.3 + 0.035 + i * 0.07), -0.06 + i * 0.03, 0, len * 0.075, 0.2, 0.36 - (i + 1) * 0.09, TAR, true, TIMBER_PALE);
  for (const sd of [-0.185, 0.185]) g.box(0, 0.07, sd, len * 0.6, 0.03, 0.012, stripe);
  g.box(-len * 0.12, 0.14, 0, len * 0.2, 0.1, 0.2, TIMBER_PALE).box(-len * 0.12, 0.24, 0, len * 0.22, 0.02, 0.22, WHITE);
  if (mast > 0) {
    g.cyl(len * 0.1, 0.12, 0, 0.022, 0.014, mast, TIMBER, 5);
    g.box(len * 0.1 - len * 0.16, 0.12 + mast * 0.36, 0, len * 0.4, 0.035, 0.035, TIMBER);
    g.box(len * 0.1 - len * 0.16, 0.12 + mast * 0.36 + 0.03, 0, len * 0.34, 0.05, 0.06, WHITE);
    g.push().at(len * 0.1, 0.12 + mast, 0).box(0.06, -0.06, 0, 0.12, 0.05, 0.008, BRICK).pop();
  }
  // The bowsprit.
  g.push().at(len * 0.46, 0.1, 0).rotZ(-1.25).box(0, 0, 0, 0.02, len * 0.22, 0.02, TIMBER).pop();
}

// ───────────────────────────── scenery ─────────────────────────────

/** The octagon: the square's middle and how far its eight sides lie from it. */
const OCT = { x: 18, z: 3, r: 2.5, cut: 1.05 };

const scenery: WorldArt['scenery'] = {
  /**
   * What is laid on the ground: the octagon's border and the star of paving round the rider, the ring at Kongens
   * Nytorv, a kerb along Nyhavn's quay, and the witch's apron on the road at the Round Tower's door.
   */
  paving(g, _it, _y, pal) {
    const y = groundAt(OCT.x, OCT.z) + 0.006;
    const band = mixHex(pal.ground, GRANITE, 0.55),
      { x: cx, z: cz, r, cut } = OCT;
    // The eight sides, as a strip of darker setts just inside the square's edge.
    const corners: [number, number][] = [
      [cx - r + cut, cz - r], [cx + r - cut, cz - r], [cx + r, cz - r + cut], [cx + r, cz + r - cut],
      [cx + r - cut, cz + r], [cx - r + cut, cz + r], [cx - r, cz + r - cut], [cx - r, cz - r + cut],
    ];
    const inset = 0.86;
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 8]!;
      const ai = [cx + (a[0] - cx) * inset, cz + (a[1] - cz) * inset],
        bi = [cx + (b[0] - cx) * inset, cz + (b[1] - cz) * inset];
      laid(g, y, band, a, [ai[0]!, ai[1]!], [bi[0]!, bi[1]!], b);
    });
    // Rays of paler setts from the rider to each corner.
    for (const c of corners) {
      const dx = c[0] - cx,
        dz = c[1] - cz,
        len = Math.hypot(dx, dz),
        nx = (-dz / len) * 0.035,
        nz = (dx / len) * 0.035;
      const a = 0.24,
        b = inset;
      laid(g, y, shiftHex(pal.ground, -0.05), [cx + dx * a - nx, cz + dz * a - nz], [cx + dx * a + nx, cz + dz * a + nz], [cx + dx * b + nx, cz + dz * b + nz], [cx + dx * b - nx, cz + dz * b - nz]);
    }
    g.disc(cx, y + 0.002, cz, 0.62, band, 16, 0.52);
    // Kongens Nytorv: a ring of setts round the garden.
    const k = def.map.scenery.find((s) => s.type === 'krinsen')!;
    g.disc(k.x, groundAt(k.x, k.z) + 0.006, k.z, 0.49, band, 16, 0.43);
    // The witch's apron: blue and white checks, laid square on the road.
    const road = MAP.groundRoutes[0]!.points[APRON_AT]!;
    const ay = road.y + 0.008,
      n = 5,
      s = 0.62 / n;
    g.box(road.x, road.y, road.z, 0.7, 0.006, 0.7, WHITE, false, WHITE);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if ((i + j) % 2) continue;
        const x0 = road.x - 0.31 + i * s,
          z0 = road.z - 0.31 + j * s;
        g.quad([x0, ay, z0 + s], [x0 + s, ay, z0 + s], [x0 + s, ay, z0], [x0, ay, z0], LANE_BLUE, true);
      }
    // Its two strings, untied.
    g.box(road.x - 0.4, road.y + 0.004, road.z - 0.33, 0.16, 0.006, 0.03, WHITE).box(road.x + 0.4, road.y + 0.004, road.z - 0.33, 0.16, 0.006, 0.03, WHITE);
  },

  /**
   * The cycle lane down the east bank of the Lakes: a strip of asphalt with white edges, painted blue where it
   * crosses the road, and on the road before each crossing the row of white teeth that means give way.
   */
  lane(g) {
    const { x, from, to } = RUSH.lane;
    const road = MAP.groundRoutes[0]!.points;
    for (let z = from; z <= to; z++) {
      const t = MAP.tile(x, z);
      if (!t || !isLand(t)) continue;
      const y = t.y + 0.005,
        crossing = t.type === 'PATH';
      g.quad([x - 0.27, y, z + 0.5], [x + 0.27, y, z + 0.5], [x + 0.27, y, z - 0.5], [x - 0.27, y, z - 0.5], crossing ? LANE_BLUE : ASPHALT, true);
      for (const s of [-0.27, 0.27]) g.quad([x + s - 0.02, y + 0.002, z + 0.5], [x + s + 0.02, y + 0.002, z + 0.5], [x + s + 0.02, y + 0.002, z - 0.5], [x + s - 0.02, y + 0.002, z - 0.5], WHITE, true);
      // The middle line, dashed.
      if (!crossing) for (const dz of [-0.25, 0.25]) g.quad([x - 0.012, y + 0.002, z + dz + 0.12], [x + 0.012, y + 0.002, z + dz + 0.12], [x + 0.012, y + 0.002, z + dz - 0.12], [x - 0.012, y + 0.002, z + dz - 0.12], WHITE, true);
    }
    // The teeth: on the last of the road before the lane, pointing at whoever is coming.
    for (const at of RUSH.crossings) {
      const here = road[at]!,
        before = road[at - 1]!,
        dx = Math.sign(here.x - before.x),
        y = before.y + 0.007,
        tip = before.x + dx * 0.2,
        foot = before.x + dx * 0.44;
      for (let i = 0; i < 4; i++) {
        const c = before.z - 0.36 + i * 0.24;
        laid(g, y, WHITE, [tip, c], [foot, c - 0.09], [foot, c + 0.09]);
      }
    }
  },

  /**
   * The harbour's walls: a granite kerb along the top, a dark line of weed at the water, and timber fenders
   * standing against the quays of Nyhavn. The Lakes have a green edge of their own.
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
          // A lake's bank: grass down to the water.
          pane(g, px, at, u, water, 1, t.y - water, LEAF, 0.004);
          continue;
        }
        pane(g, px, at, u, t.y - 0.07, 1, 0.07, WHITE, 0.004);
        pane(g, px, at, u, water, 1, 0.05, shiftHex(def.palette.waterDeep, -0.08), 0.004);
        if (t.y - water > 0.6) continue;
        for (const o of [-0.3, 0.3]) {
          const fx = px ? at + 0.03 : u + o,
            fz = px ? u + o : at + 0.03;
          g.box(fx, water - 0.04, fz, 0.05, t.y - water + 0.02, 0.05, TIMBER);
        }
      }
    }
  },

  /** The swans, three to each corner they keep. The grey one, when it is there, is the curiosity. */
  swans(g) {
    for (const [x, z] of def.map.reefs ?? []) {
      const t = MAP.tile(x, z)!;
      if (t.y < 1) continue;
      const y = t.y + WATER_Y + 0.02;
      swan(g, x - 0.2, y, z - 0.2, 0.5 + x);
      swan(g, x + 0.18, y, z - 0.08, 2.2 + z, 0.9);
      swan(g, x - 0.1, y, z + 0.26, -0.8 + x * z, 0.95);
      g.disc(x, y - 0.012, z, 0.46, mixHex(def.palette.water, WHITE, 0.5), 12, 0.4);
    }
  },

  gable(g, it, y) {
    gable(g, it.x, y, it.z, it.n ?? 0);
  },

  /** A wooden ship at its mooring in the canal. */
  boat(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(it.n ? Math.PI : 0);
    hull(g, 1.25, it.n ? OCHRE : VERDIGRIS, 0.86);
    g.pop();
    // Mooring posts at the quay.
    for (const dx of [-0.42, 0.42]) g.cyl(it.x + dx, WATER_Y - 0.05, it.z + 0.42, 0.035, 0.03, 0.36, TIMBER, 5, WHITE);
  },

  /** The ship the march came on, lying along the quay at the canal's mouth: two masts and a dark hull. */
  ship(g, it) {
    g.push().at(it.x, WATER_Y, it.z).rotY(Math.PI / 2);
    g.scale(1.25);
    hull(g, 1.5, BRICK, 1.15);
    g.cyl(-0.42, 0.12, 0, 0.02, 0.012, 0.8, TIMBER, 5).box(-0.42, 0.52, 0, 0.3, 0.03, 0.03, TIMBER).box(-0.42, 0.55, 0, 0.26, 0.045, 0.05, WHITE);
    g.pop();
  },

  /** The landing: a plank ashore, two bollards and a coil of rope. */
  gangway(g, it, y) {
    g.push().at(it.x + 0.42, y + 0.04, it.z).rotZ(-0.12).box(0, 0, 0, 0.6, 0.03, 0.26, TIMBER_PALE).pop();
    for (const dz of [-0.3, 0.3]) g.cyl(it.x + 0.1, y, it.z + dz, 0.06, 0.07, 0.16, TAR, 7, shiftHex(TAR, 0.12));
    g.cyl(it.x - 0.16, y, it.z - 0.28, 0.11, 0.11, 0.05, TIMBER_PALE, 8, TIMBER);
  },

  /**
   * The Round Tower: a stout drum of yellow and red brick with a band of small windows winding round it, the way
   * the ramp inside does; a railed platform on top, and the little observatory under its green dome.
   */
  roundTower(g, it, y) {
    const { x, z } = it,
      r = 0.43,
      h = 1.82;
    g.cyl(x, y, z, r + 0.05, r + 0.04, 0.1, STONE_DARK, 14);
    g.cyl(x, y + 0.1, z, r, r, h, TOWER_BRICK, 14, STONE_DARK);
    // The winding band, and the windows that climb with it: one turn and a half up the drum.
    const steps = 30;
    for (let i = 0; i < steps; i++) {
      const u = i / steps,
        a = u * Math.PI * 3 - Math.PI * 0.95,
        wy = y + 0.28 + u * (h - 0.5);
      g.push().at(x, wy, z).rotY(a);
      g.box(0, 0, r + 0.004, 0.14, 0.035, 0.012, shiftHex(TOWER_BRICK, 0.1, 0.8));
      if (i % 3 === 1) g.box(0, 0.07, r + 0.004, 0.07, 0.13, 0.012, PANE).box(0, 0.2, r + 0.004, 0.09, 0.02, 0.014, WHITE);
      g.pop();
    }
    // The door, facing the road.
    g.push().at(x, y, z).rotY(0.12);
    g.box(0, 0.1, r + 0.002, 0.2, 0.3, 0.014, TAR).box(0, 0.4, r + 0.002, 0.26, 0.03, 0.016, WHITE);
    g.pop();
    // The platform: a cornice, an iron rail, and the observatory.
    g.cyl(x, y + 0.1 + h, z, r + 0.07, r + 0.07, 0.06, WHITE, 14);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.box(x + Math.cos(a) * (r + 0.03), y + h + 0.16, z + Math.sin(a) * (r + 0.03), 0.014, 0.12, 0.014, TAR);
    }
    g.cyl(x, y + h + 0.16, z, r + 0.02, r + 0.02, 0.012, shiftHex(SANDSTONE, -0.04), 14);
    g.cyl(x, y + h + 0.16, z, 0.17, 0.17, 0.2, WHITE, 10).dome(x, y + h + 0.36, z, 0.18, VERDIGRIS, 10, 3, 0.9);
    g.sphere(x, y + h + 0.55, z, 0.022, GILT, 5);
  },

  /** The church the Round Tower belongs to: a long brick body under a steep roof, tall round-headed windows. A building, and drawn as one. */
  nave(g, it, y) {
    const { x, z } = it,
      w = 1.56,
      d = 0.66,
      h = 0.66;
    g.box(x + 0.06, y, z, w, h, d, WALL_BRICK);
    g.box(x + 0.06, y, z, w + 0.02, 0.07, d + 0.02, STONE_DARK);
    g.roof(x + 0.06, y + h, z, w + 0.04, 0.42, d + 0.08, COPPER_DARK);
    for (let i = 0; i < 4; i++) {
      const u = x + 0.06 - w / 2 + (i + 0.5) * (w / 4);
      arched(g, false, z + d / 2, u, y + 0.16, 0.11, 0.3, PANE);
      g.box(u + w / 8, y, z + d / 2 + 0.03, 0.07, h * 0.8, 0.06, WALL_BRICK);
    }
    arched(g, true, x + 0.06 + w / 2, z, y + 0.16, 0.16, 0.32, PANE);
  },

  /**
   * The rider in the middle of the octagon: a horse and a man in a laurel wreath, green bronze, on a tall plinth
   * with an iron rail round it.
   */
  rider(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(Math.PI / 4);
    g.box(0, 0, 0, 0.74, 0.07, 0.5, WHITE).box(0, 0.07, 0, 0.56, 0.42, 0.32, SANDSTONE).box(0, 0.49, 0, 0.62, 0.05, 0.38, WHITE);
    g.box(0, 0.2, 0.161, 0.3, 0.16, 0.004, STONE_DARK);
    for (const [dx, dz] of [[-0.42, -0.3], [0.42, -0.3], [-0.42, 0.3], [0.42, 0.3]] as const) g.box(dx, 0, dz, 0.03, 0.14, 0.03, TAR);
    // The horse: at a walk, one forefoot raised.
    const b = COPPER_DARK,
      top = 0.54;
    for (const [dx, lift] of [[-0.19, 0], [-0.13, 0], [0.15, 0], [0.21, 0.06]] as const) g.box(dx, top + lift, dx > 0 ? 0.05 : -0.05, 0.045, 0.2 - lift, 0.045, b);
    g.box(0, top + 0.2, 0, 0.5, 0.17, 0.15, VERDIGRIS);
    g.push().at(0.24, top + 0.32, 0).rotZ(-0.6).box(0, 0, 0, 0.1, 0.24, 0.1, VERDIGRIS).pop();
    g.box(0.37, top + 0.48, 0, 0.17, 0.08, 0.08, VERDIGRIS);
    g.push().at(-0.25, top + 0.34, 0).rotZ(0.5).box(0, -0.2, 0, 0.035, 0.2, 0.035, b).pop();
    // The man: upright, a baton in his hand.
    g.box(0, top + 0.36, 0, 0.11, 0.22, 0.13, VERDIGRIS).sphere(0, top + 0.64, 0, 0.055, VERDIGRIS, 6);
    g.box(0, top + 0.67, 0, 0.13, 0.02, 0.13, b);
    g.box(0.1, top + 0.46, 0.07, 0.14, 0.03, 0.03, b);
    g.pop();
  },

  /**
   * One of the other palaces of the octagon, much reduced so that the square behind it is seen: the same pale
   * front and green roof as Her, a middle pavilion between two short wings. Like Her it is turned an eighth, so
   * that its front is what the camera sees. `n` 0 stands at the north-east corner, 1 at the south-west.
   */
  wing(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(Math.PI / 4);
    g.box(0, 0, 0, 1.3, 0.04, 0.56, WHITE);
    for (const s of [-1, 1]) {
      g.push().at(s * 0.44, 0.04, -0.03);
      palaceBlock(g, 0.36, 0.5, 0.4, 2);
      g.pop();
    }
    g.push().at(0, 0.04, 0);
    palaceBlock(g, 0.54, 0.74, 0.48, 3, true);
    g.pop();
    g.pop();
  },

  /**
   * The Colonnade: two pairs of columns either side of the road and a gallery across them, with a rail of small
   * urns. It joins two of the palaces, and the road goes under it.
   */
  colonnade(g, it, y) {
    const mid = it.x + 1,
      z = it.z;
    for (const s of [-1, 1])
      for (const o of [0.8, 1.08]) {
        const x = mid + s * o;
        g.box(x, y, z, 0.15, 0.07, 0.15, WHITE).cyl(x, y + 0.07, z, 0.055, 0.045, 0.72, WHITE, 8).box(x, y + 0.79, z, 0.14, 0.05, 0.14, WHITE);
      }
    g.box(mid, y + 0.84, z, 2.4, 0.09, 0.24, SANDSTONE, true, WHITE);
    g.box(mid, y + 0.93, z, 2.46, 0.03, 0.28, WHITE);
    for (let i = 0; i < 9; i++) g.box(mid - 1.12 + i * 0.28, y + 0.96, z, 0.03, 0.07, 0.03, WHITE);
    g.box(mid, y + 1.03, z, 2.4, 0.02, 0.05, WHITE);
    for (const s of [-1, 1]) g.box(mid + s * 1.14, y + 0.96, z, 0.09, 0.1, 0.09, WHITE).sphere(mid + s * 1.14, y + 1.1, z, 0.045, VERDIGRIS, 6);
    guard(g, mid - 0.8, y, z + 0.32);
  },

  /** The east end of the Colonnade: its columns are the item before this one's; here stands the other guard. */
  pier(g, it, y) {
    guard(g, it.x - 0.26, y, it.z + 0.32);
    g.box(it.x + 0.22, y, it.z - 0.1, 0.3, 0.16, 0.3, LEAF_DARK, false, LEAF);
  },

  /** A sentry box: red, with a pointed roof and a white heart of a window. A guard stands beside it. */
  sentry(g, it, y) {
    const { x, z } = it;
    g.box(x + 0.12, y, z + 0.14, 0.26, 0.5, 0.26, BRICK).pyramid(x + 0.12, y + 0.5, z + 0.14, 0.32, 0.16, 0.32, TILE_DARK);
    pane(g, false, z + 0.27, x + 0.12, y + 0.02, 0.15, 0.4, TAR);
    pane(g, true, x + 0.25, z + 0.14, y + 0.3, 0.07, 0.07, WHITE);
    guard(g, x + 0.36, y, z + 0.36);
  },

  /**
   * The Marble Church behind the palace: a square foot with a porch of columns, a round drum of tall windows and
   * the great copper dome, green these hundred years, with a lantern and a gilt ball. Architecture only.
   */
  dome(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 1.36, 0.1, 1.2, WHITE).box(x, y + 0.1, z, 1.2, 0.62, 1.04, SANDSTONE).box(x, y + 0.72, z, 1.28, 0.07, 1.12, WHITE);
    for (const u of [-0.42, -0.14, 0.14, 0.42]) g.cyl(x + u, y + 0.1, z + 0.56, 0.05, 0.045, 0.54, WHITE, 7);
    g.box(x, y + 0.64, z + 0.56, 1.02, 0.08, 0.14, WHITE);
    g.push().at(x, y + 0.72, z + 0.56).roof(0, 0, 0, 1.02, 0.18, 0.16, WHITE).pop();
    arched(g, false, z + 0.52, x, y + 0.1, 0.16, 0.3, PANE);
    for (const u of [-0.3, 0.3]) arched(g, true, x + 0.6, z + u, y + 0.24, 0.12, 0.24, PANE);
    // The drum and the dome.
    g.cyl(x, y + 0.79, z, 0.5, 0.5, 0.5, SANDSTONE, 14, WHITE);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      g.push().at(x, y + 0.86, z).rotY(a);
      if (i % 2) g.box(0, 0, 0.5, 0.1, 0.32, 0.012, PANE);
      else g.box(0, -0.04, 0.5, 0.06, 0.44, 0.03, WHITE);
      g.pop();
    }
    g.cyl(x, y + 1.29, z, 0.55, 0.55, 0.06, WHITE, 14);
    g.dome(x, y + 1.35, z, 0.52, VERDIGRIS, 14, 5, 1.05);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      g.push().at(x, y + 1.35, z).rotY(a).rotX(-0.02).box(0, 0.02, 0.5, 0.035, 0.26, 0.02, COPPER_PALE).pop();
    }
    g.cyl(x, y + 1.87, z, 0.1, 0.1, 0.16, COPPER_PALE, 8).dome(x, y + 2.03, z, 0.11, VERDIGRIS, 8, 3).cyl(x, y + 2.13, z, 0.012, 0.01, 0.1, GILT, 4).sphere(x, y + 2.25, z, 0.04, GILT, 6);
  },

  /**
   * Rosenborg, the little castle in the King's Garden: red brick banded with pale stone, a green roof, and three
   * towers of unequal height, each under a copper spire.
   */
  castle(g, it, y) {
    const { x, z } = it,
      w = 1.5,
      d = 0.6,
      h = 0.74;
    g.box(x, y, z, w, h, d, BRICK);
    for (const by of [0.22, 0.46]) g.box(x, y + by, z, w + 0.012, 0.03, d + 0.012, SANDSTONE);
    g.box(x, y + h, z, w + 0.04, 0.04, d + 0.04, SANDSTONE);
    g.roof(x, y + h + 0.04, z, w, 0.3, d + 0.04, COPPER_DARK);
    for (let i = 0; i < 5; i++) for (const wy of [0.08, 0.3, 0.54]) sash(g, false, z + d / 2, x - 0.52 + i * 0.26, y + wy, 0.08, 0.12, SANDSTONE);
    // The great tower in the middle of the front, and a slimmer one at each end.
    g.box(x, y, z + 0.34, 0.34, 1.22, 0.3, BRICK);
    for (const by of [0.22, 0.46, 0.74, 1.0]) g.box(x, y + by, z + 0.34, 0.352, 0.03, 0.312, SANDSTONE);
    arched(g, false, z + 0.49, x, y, 0.12, 0.18, PANE);
    sash(g, false, z + 0.49, x, y + 0.84, 0.1, 0.12, SANDSTONE);
    g.box(x, y + 1.22, z + 0.34, 0.4, 0.04, 0.36, SANDSTONE);
    spire(g, x, y + 1.26, z + 0.34, 0.36, 0.95);
    for (const s of [-1, 1]) {
      g.box(x + s * 0.72, y, z - 0.1, 0.22, 0.98, 0.22, BRICK).box(x + s * 0.72, y + 0.98, z - 0.1, 0.26, 0.04, 0.26, SANDSTONE);
      spire(g, x + s * 0.72, y + 1.02, z - 0.1, 0.24, 0.62 + (s > 0 ? 0.12 : 0));
    }
  },

  /** The palm house of the botanical garden: white iron and glass, a round dome between two low wings. */
  glasshouse(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.9, 0.05, 0.5, WHITE).box(x, y + 0.05, z, 0.84, 0.18, 0.4, GLASS);
    g.roof(x, y + 0.23, z, 0.84, 0.1, 0.42, shiftHex(GLASS, 0.05));
    g.cyl(x, y + 0.05, z, 0.24, 0.24, 0.3, GLASS, 10).dome(x, y + 0.35, z, 0.24, shiftHex(GLASS, 0.05), 10, 3, 0.9);
    g.cyl(x, y + 0.35, z, 0.25, 0.25, 0.02, WHITE, 10).sphere(x, y + 0.6, z, 0.025, WHITE, 5);
    for (const u of [-0.3, -0.1, 0.1, 0.3]) pane(g, false, z + 0.2, x + u, y + 0.05, 0.015, 0.18, WHITE);
  },

  /**
   * A block on the far bank of the Lakes: five storeys of pale plaster facing the water, a mansard of slate or
   * tile, and on some a corner turret under a copper cap. They are the back of the picture.
   */
  block(g, it, y) {
    const v = it.n ?? 0,
      { x, z } = it,
      wall = [WHITE, shiftHex(OCHRE, 0.12, 0.45), SANDSTONE, mixHex(BRICK, WHITE, 0.72), WHITE, shiftHex(OCHRE, 0.1, 0.6)][v % 6]!,
      h = 1.12 + (v % 3) * 0.1,
      slate = v % 2 ? TILE_DARK : mixHex(TAR, HARBOUR, 0.4);
    g.box(x - 0.06, y, z, 0.72, h, 0.98, wall);
    g.box(x - 0.06, y, z, 0.735, 0.16, 0.99, shiftHex(wall, -0.07));
    g.box(x - 0.06, y + h, z, 0.76, 0.03, 1.0, WHITE);
    g.box(x - 0.06, y + h + 0.03, z, 0.66, 0.16, 0.98, slate).box(x - 0.06, y + h + 0.19, z, 0.5, 0.03, 0.98, shiftHex(slate, -0.05));
    for (let f = 0; f < 4; f++) for (const u of [-0.32, -0.11, 0.11, 0.32]) pane(g, true, x + 0.3, z + u, y + 0.22 + f * 0.22, 0.09, 0.13, PANE);
    for (const u of [-0.2, 0.2]) pane(g, true, x + 0.27, z + u, y + h + 0.06, 0.08, 0.09, WHITE, 0.012);
    if (v % 3 === 1) {
      g.cyl(x + 0.22, y + h * 0.5, z + 0.42, 0.13, 0.13, h * 0.5 + 0.1, wall, 8);
      g.cone(x + 0.22, y + h + 0.1, z + 0.42, 0.16, 0.36, VERDIGRIS, 8).sphere(x + 0.22, y + h + 0.47, z + 0.42, 0.02, GILT, 5);
    }
    if (v % 3 === 0) g.box(x - 0.1, y + h + 0.19, z - 0.3, 0.1, 0.16, 0.1, WALL_BRICK);
  },

  tree(g, it, y) {
    lime(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z));
  },

  /** A clipped box hedge round a bed of something in flower. */
  hedge(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.74, 0.14, 0.74, LEAF_DARK, false, LEAF);
    g.box(x, y + 0.14, z, 0.5, 0.012, 0.5, mixHex(def.palette.ground, TIMBER, 0.4), false);
    for (let i = 0; i < 7; i++) g.sphere(x - 0.18 + rnd(i + x) * 0.36, y + 0.19, z - 0.18 + rnd(i * 3 + z) * 0.36, 0.045, i % 3 ? mixHex(BRICK, WHITE, 0.35) : OCHRE, 5);
  },

  /** The garden's fountain: a round basin and a small bronze in the middle of it. */
  fountain(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.36, 0.36, 0.1, WHITE, 12, def.palette.water);
    g.cyl(x, y + 0.1, z, 0.06, 0.05, 0.22, STONE_DARK, 7).cyl(x, y + 0.32, z, 0.14, 0.05, 0.04, VERDIGRIS, 8, def.palette.water);
    g.sphere(x, y + 0.4, z, 0.04, VERDIGRIS, 5);
  },

  bench(g, it, y) {
    const { x, z } = it;
    for (const s of [-0.22, 0.22]) g.box(x + s, y, z, 0.03, 0.12, 0.2, TAR);
    g.box(x, y + 0.12, z + 0.03, 0.54, 0.025, 0.16, LEAF_DARK).box(x, y + 0.16, z - 0.07, 0.54, 0.14, 0.025, LEAF_DARK);
    lime(g, x + 0.28, y, z - 0.3, 0.55, 1);
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  /** A rack of bicycles: more of them than the rack was made for, and one lying down. */
  bikes(g, it, y) {
    const { x, z } = it,
      paint = [BRICK, VERDIGRIS, TAR, HARBOUR, OCHRE];
    g.box(x, y + 0.14, z - 0.1, 0.72, 0.02, 0.02, STONE_DARK);
    for (const s of [-0.36, 0.36]) g.box(x + s, y, z - 0.1, 0.02, 0.15, 0.02, STONE_DARK);
    for (let i = 0; i < 5; i++) {
      g.push().at(x - 0.28 + i * 0.14, y, z + 0.02).rotY(Math.PI / 2 + (rnd(i + x * 3 + z) - 0.5) * 0.3);
      bicycle(g, paint[(i + Math.round(x + z)) % paint.length]!);
      g.pop();
    }
    g.push().at(x + 0.16, y + 0.03, z + 0.33).rotX(Math.PI / 2 - 0.12).rotZ(0.6);
    bicycle(g, paint[Math.round(x) % paint.length]!);
    g.pop();
  },

  /** A back yard of Nyhavn: a shed, a line of washing, and of course a bicycle. */
  yard(g, it, y) {
    const { x, z } = it;
    g.box(x - 0.2, y, z - 0.16, 0.36, 0.3, 0.3, TIMBER).roof(x - 0.2, y + 0.3, z - 0.16, 0.4, 0.1, 0.34, TAR);
    g.push().at(x + 0.2, y, z + 0.1).rotY(0.4);
    bicycle(g, VERDIGRIS);
    g.pop();
  },

  /** A kiosk: a small round hut with a copper cap, of the kind that sells the paper. */
  kiosk(g, it, y) {
    const { x, z } = it;
    g.cyl(x - 0.1, y, z - 0.1, 0.24, 0.24, 0.42, LEAF_DARK, 8).cyl(x - 0.1, y + 0.42, z - 0.1, 0.3, 0.3, 0.04, WHITE, 8);
    g.cone(x - 0.1, y + 0.46, z - 0.1, 0.27, 0.24, VERDIGRIS, 8).sphere(x - 0.1, y + 0.72, z - 0.1, 0.03, GILT, 5);
    g.push().at(x - 0.1, y + 0.2, z - 0.1).rotY(-Math.PI / 4).box(0, 0, 0.24, 0.2, 0.14, 0.012, PANE).pop();
  },

  /** A sausage wagon: a white cart on two wheels under a striped awning. */
  wagon(g, it, y) {
    const { x, z } = it;
    g.box(x, y + 0.1, z, 0.5, 0.26, 0.3, WHITE).box(x, y + 0.1, z, 0.51, 0.06, 0.31, BRICK);
    for (const s of [-0.16, 0.16]) g.push().at(x + s, y + 0.09, z + 0.16).rotX(Math.PI / 2).cyl(0, 0, 0, 0.09, 0.09, 0.02, TAR, 8, STONE_DARK).pop();
    for (const [dx, dz] of [[-0.23, -0.13], [0.23, -0.13], [-0.23, 0.13], [0.23, 0.13]] as const) g.box(x + dx, y + 0.36, z + dz, 0.02, 0.2, 0.02, WHITE);
    for (let i = 0; i < 5; i++) g.box(x - 0.22 + i * 0.11, y + 0.56, z, 0.11, 0.025, 0.4, i % 2 ? WHITE : BRICK);
    g.box(x + 0.34, y, z - 0.05, 0.03, 0.34, 0.03, TAR).cyl(x + 0.34, y + 0.34, z - 0.05, 0.09, 0.09, 0.015, WHITE, 8);
  },

  crates(g, it, y) {
    g.push().at(it.x, y, it.z).rotY(it.rot).scale(it.scale);
    g.box(-0.16, 0, -0.08, 0.28, 0.24, 0.28, TIMBER_PALE).box(-0.16, 0.24, -0.08, 0.2, 0.16, 0.2, shiftHex(TIMBER_PALE, 0.06));
    g.box(0.2, 0, -0.14, 0.22, 0.2, 0.22, TIMBER);
    g.cyl(0.18, 0, 0.2, 0.1, 0.1, 0.22, TIMBER, 8, TIMBER_PALE);
    g.cyl(-0.2, 0, 0.26, 0.11, 0.11, 0.05, TIMBER_PALE, 8, TIMBER);
    g.pop();
  },

  bollards(g, it, y) {
    for (const [dx, dz] of [[-0.24, 0.3], [0.2, 0.32], [0.3, -0.16]] as const) g.cyl(it.x + dx, y, it.z + dz, 0.06, 0.07, 0.16, TAR, 7, shiftHex(TAR, 0.12));
    g.cyl(it.x - 0.12, y, it.z - 0.1, 0.13, 0.13, 0.05, TIMBER_PALE, 8, TIMBER);
  },

  /** The great anchor at the head of the canal, laid on a granite block. */
  anchor(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.62, 0.1, 0.5, GRANITE, false, shiftHex(GRANITE, 0.06));
    g.push().at(x, y + 0.14, z).rotY(Math.PI / 4).rotX(Math.PI / 2 - 0.3);
    g.box(0, -0.24, 0, 0.045, 0.52, 0.045, TAR).box(0, 0.2, 0, 0.3, 0.04, 0.04, TAR);
    g.box(0, -0.26, 0, 0.36, 0.045, 0.045, TAR);
    for (const s of [-1, 1]) g.push().at(s * 0.18, -0.24, 0).rotZ(s * 0.7).box(0, 0, 0, 0.045, 0.14, 0.045, TAR).pop();
    g.pop();
  },

  /** Kongens Nytorv: a ring of small clipped limes round a second, smaller rider. */
  krinsen(g, it, y) {
    const { x, z } = it;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      lime(g, x + Math.cos(a) * 0.37, y, z + Math.sin(a) * 0.37, 0.32, i);
    }
    g.box(x, y, z, 0.26, 0.2, 0.18, SANDSTONE).box(x, y + 0.24, z, 0.22, 0.09, 0.08, COPPER_DARK).box(x + 0.02, y + 0.33, z, 0.05, 0.12, 0.06, COPPER_DARK).box(x + 0.12, y + 0.3, z, 0.07, 0.07, 0.05, COPPER_DARK);
  },

  /** Twenty mattresses and twenty eiderdowns, out to air in the garden. What is under them is the curiosity. */
  mattresses(g, it, y) {
    const { x, z } = it,
      cloth = [WHITE, mixHex(BRICK, WHITE, 0.6), GLASS, shiftHex(OCHRE, 0.12, 0.6), WHITE, COPPER_PALE];
    for (let i = 0; i < 9; i++) g.box(x - 0.1 + (rnd(i) - 0.5) * 0.04, y + 0.06 + i * 0.062, z - 0.12 + (rnd(i * 3) - 0.5) * 0.04, 0.46, 0.062, 0.34, cloth[i % cloth.length]!);
    for (const [dx, dz] of [[-0.31, -0.27], [0.11, -0.27], [-0.31, 0.03], [0.11, 0.03]] as const) g.box(x + dx, y, z + dz, 0.035, 0.06, 0.035, TIMBER);
    // The ladder up.
    g.push().at(x + 0.2, y, z - 0.12).rotZ(-0.2);
    for (const s of [-0.07, 0.07]) g.box(0, 0, s, 0.02, 0.62, 0.02, TIMBER_PALE);
    for (let i = 0; i < 5; i++) g.box(0, 0.08 + i * 0.12, 0, 0.02, 0.02, 0.14, TIMBER_PALE);
    g.pop();
  },

  /**
   * The old exchange on the inner harbour: a long low house of red brick with a row of gables, a green roof, and
   * the spire for which it is known, four tails twisted together to a point. It is in front of things, so the
   * house is one storey and only the spire stands up.
   */
  exchange(g, it, y) {
    const { x, z } = it,
      len = 3.3,
      w = 0.62,
      h = 0.34;
    g.box(x, y, z, w, h, len, BRICK);
    g.box(x, y, z, w + 0.012, 0.05, len + 0.012, SANDSTONE).box(x, y + h, z, w + 0.03, 0.03, len + 0.03, SANDSTONE);
    g.push().at(x, y + h + 0.03, z).rotY(Math.PI / 2).roof(0, 0, 0, len, 0.2, w + 0.04, COPPER_DARK).pop();
    // Gables along the side that faces the water and the camera.
    for (let i = 0; i < 6; i++) {
      const u = z - len / 2 + 0.3 + i * 0.54;
      for (let k = 0; k < 3; k++) g.box(x + w / 2 - 0.03, y + h + k * 0.07, u, 0.06, 0.07, 0.3 - k * 0.1, BRICK);
      sash(g, true, x + w / 2, u, y + 0.1, 0.12, 0.16, SANDSTONE);
    }
    // The spire: a square foot, then four tails wound round one another.
    g.box(x, y + h + 0.1, z, 0.3, 0.24, 0.3, BRICK).box(x, y + h + 0.34, z, 0.34, 0.03, 0.34, SANDSTONE);
    g.pyramid(x, y + h + 0.37, z, 0.3, 0.16, 0.3, VERDIGRIS);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        r = 0.1 * (1 - u) + 0.012;
      g.push().at(x, y + h + 0.45 + u * 0.95, z).rotY(u * Math.PI * 2.5);
      g.box(0, 0, 0, r * 2, 0.95 / n + 0.004, r * 1.1, i % 2 ? VERDIGRIS : COPPER_PALE);
      g.pop();
    }
    g.sphere(x, y + h + 1.44, z, 0.025, GILT, 5);
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The high bridge: a thin granite deck, bare and a full tile wide like the road, on green iron ribs. Nothing
 * stands between the ribs, so the ramp is seen under it; two slim piers stand on the tiles that are not road.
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
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.09, 0, 1, 0.09, 1, shiftHex(GRANITE, 0.05), pal.path);
  const under = first.y - 0.09,
    start = u0 - dir * 0.5,
    segs = 8 * n;
  // One flat arch of iron under each edge, from abutment to abutment.
  for (const sd of [-0.45, 0.45])
    for (let k = 0; k < segs; k++) {
      const v = (k + 0.5) / segs,
        sag = 0.34 * (1 - (2 * v - 1) ** 2);
      put(start + dir * v * n, under - 0.07 - (0.34 - sag), sd, n / segs + 0.01, 0.07, 0.06, VERDIGRIS);
      if (k % 4 === 2) put(start + dir * v * n, under - (0.34 - sag), sd, 0.03, 0.34 - sag, 0.04, COPPER_DARK);
    }
  for (const t of span.tiles) {
    if (t.under === 'PATH' || t.under === 'ENTRANCE' || t.under === 'WATER' || t.under === 'VOID') continue;
    const u = ax ? t.x : t.z;
    // A pier at the tile's far edge from the road beneath, so the opening over the road is as wide as can be.
    for (const sd of [-0.42, 0.42]) put(u, t.ground, sd, 0.14, under - t.ground - 0.3, 0.14, GRANITE);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * One front of the palace in local space, facing +z, its foot at the origin: a rusticated ground floor, two
 * floors of tall windows between pilasters, a cornice with a rail of urns, and a green copper roof. `w` wide,
 * `h` to the cornice, `d` deep; `bays` windows across.
 */
function palaceBlock(g: Geo, w: number, h: number, d: number, bays: number, pilasters = false): void {
  const base = h * 0.3,
    fz = d / 2;
  g.box(0, 0, 0, w, h, d, SANDSTONE);
  g.box(0, 0, 0, w + 0.02, base, d + 0.02, STONE_DARK).box(0, base, 0, w + 0.04, 0.03, d + 0.04, WHITE);
  for (let i = 1; i < 3; i++) pane(g, false, fz + 0.01, 0, (base * i) / 3, w, 0.008, shiftHex(STONE_DARK, -0.05));
  g.box(0, h, 0, w + 0.08, 0.05, d + 0.08, WHITE);
  // The roof: a mansard, steep below and flat on top.
  g.box(0, h + 0.05, 0, w - 0.04, 0.02, d - 0.04, COPPER_DARK);
  const rw = w - 0.06,
    rd = d - 0.06,
    rh = Math.min(0.3, h * 0.24);
  g.quad([-rw / 2, h + 0.07, rd / 2], [rw / 2, h + 0.07, rd / 2], [rw / 2 - 0.1, h + 0.07 + rh, rd / 2 - 0.12], [-rw / 2 + 0.1, h + 0.07 + rh, rd / 2 - 0.12], VERDIGRIS);
  g.quad([rw / 2, h + 0.07, -rd / 2], [-rw / 2, h + 0.07, -rd / 2], [-rw / 2 + 0.1, h + 0.07 + rh, -rd / 2 + 0.12], [rw / 2 - 0.1, h + 0.07 + rh, -rd / 2 + 0.12], VERDIGRIS);
  g.quad([rw / 2, h + 0.07, rd / 2], [rw / 2, h + 0.07, -rd / 2], [rw / 2 - 0.1, h + 0.07 + rh, -rd / 2 + 0.12], [rw / 2 - 0.1, h + 0.07 + rh, rd / 2 - 0.12], COPPER_DARK);
  g.quad([-rw / 2, h + 0.07, -rd / 2], [-rw / 2, h + 0.07, rd / 2], [-rw / 2 + 0.1, h + 0.07 + rh, rd / 2 - 0.12], [-rw / 2 + 0.1, h + 0.07 + rh, -rd / 2 + 0.12], COPPER_DARK);
  g.quad([-rw / 2 + 0.1, h + 0.07 + rh, rd / 2 - 0.12], [rw / 2 - 0.1, h + 0.07 + rh, rd / 2 - 0.12], [rw / 2 - 0.1, h + 0.07 + rh, -rd / 2 + 0.12], [-rw / 2 + 0.1, h + 0.07 + rh, -rd / 2 + 0.12], COPPER_PALE);
  // Windows: a low row in the ground floor, a tall row on the main floor, a square row above it.
  const upper = h - base,
    tall = upper * 0.46,
    small = upper * 0.22;
  for (let i = 0; i < bays; i++) {
    const u = -w / 2 + ((i + 0.5) / bays) * w,
      ww = Math.min(0.11, (w / bays) * 0.5);
    pane(g, false, fz + 0.01, u, base * 0.3, ww, base * 0.5, PANE);
    sash(g, false, fz, u, base + upper * 0.1, ww, tall);
    sash(g, false, fz, u, base + upper * 0.68, ww, small);
    if (pilasters && i > 0) g.box(u - w / bays / 2, base + 0.03, fz, 0.045, upper - 0.03, 0.05, WHITE);
  }
  if (pilasters) for (const s of [-1, 1]) g.box(s * (w / 2 - 0.03), base + 0.03, fz, 0.055, upper - 0.03, 0.05, WHITE);
  // The sides, which the camera sees end on.
  const side = Math.max(1, Math.round(d / 0.26));
  for (const s of [-1, 1])
    for (let i = 0; i < side; i++) {
      const u = -d / 2 + ((i + 0.5) / side) * d;
      g.push().rotY((s * Math.PI) / 2);
      sash(g, false, w / 2, -s * u, base + upper * 0.1, 0.09, tall);
      sash(g, false, w / 2, -s * u, base + upper * 0.68, 0.09, small);
      g.pop();
    }
}

/**
 * Her: Amalienborg, one of the four palaces of the octagon, standing on its north-west side and facing the rider.
 * A tall middle pavilion with six pilasters, a rail of urns and a clock-less attic, between two lower wings; green
 * copper over all of it, four chimneys, and a staff with a long red pennant. She is turned an eighth to face the
 * square, which is also to face the camera.
 */
function monument(g: Geo): void {
  g.push().rotY(Math.PI / 4).scale(HER);
  // The step she stands on.
  g.box(0, 0, 0.02, 2.62, 0.06, 1.12, WHITE);
  // The wings.
  for (const s of [-1, 1]) {
    g.push().at(s * 0.92, 0.06, -0.06);
    palaceBlock(g, 0.74, 1.3, 0.8, 3);
    g.box(s * 0.2, 1.72, -0.2, 0.1, 0.2, 0.1, SANDSTONE).box(s * 0.2, 1.92, -0.2, 0.13, 0.03, 0.13, WHITE);
    g.pop();
  }
  // The middle pavilion, a step forward of the wings.
  g.push().at(0, 0.06, 0.02);
  palaceBlock(g, 1.2, 2.02, 0.98, 5, true);
  // The door: three round-headed openings in the ground floor, the middle one the tallest.
  for (const [u, hgt] of [[-0.24, 0.3], [0, 0.36], [0.24, 0.3]] as const) arched(g, false, 0.502, u, 0, 0.13, hgt, TAR);
  // A balcony over it on four brackets.
  g.box(0, 0.62, 0.53, 0.74, 0.035, 0.1, WHITE);
  for (let i = 0; i < 7; i++) g.box(-0.33 + i * 0.11, 0.655, 0.57, 0.02, 0.07, 0.02, WHITE);
  g.box(0, 0.725, 0.57, 0.74, 0.02, 0.03, WHITE);
  // The rail of urns along the cornice, and the cartouche in the middle of it: a plain shield of stone.
  for (let i = 0; i < 6; i++) {
    const u = -0.55 + i * 0.22;
    g.box(u, 2.07, 0.47, 0.07, 0.08, 0.07, WHITE).sphere(u, 2.2, 0.47, 0.045, i % 5 === 0 ? VERDIGRIS : WHITE, 6);
  }
  g.box(0, 2.07, 0.47, 1.16, 0.035, 0.03, WHITE);
  g.box(0, 2.07, 0.48, 0.34, 0.26, 0.06, SANDSTONE).pyramid(0, 2.33, 0.48, 0.38, 0.1, 0.07, WHITE);
  g.push().at(0, 2.2, 0.512).rotX(Math.PI / 2).cyl(0, 0, 0, 0.085, 0.085, 0.012, GILT, 10, GILT).pop();
  // Chimneys.
  for (const s of [-1, 1]) g.box(s * 0.34, 2.36, -0.1, 0.12, 0.22, 0.12, SANDSTONE).box(s * 0.34, 2.58, -0.1, 0.15, 0.03, 0.15, WHITE);
  // The lantern on the roof and the staff.
  g.box(0, 2.38, 0, 0.3, 0.14, 0.3, COPPER_PALE).pyramid(0, 2.52, 0, 0.36, 0.14, 0.36, VERDIGRIS);
  g.cyl(0, 2.62, 0, 0.018, 0.012, POLE_TOP - 2.62 - 0.06, WHITE, 5).sphere(0, POLE_TOP - 0.06, 0, 0.035, GILT, 6);
  g.pop();
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 10vmin)`;
const FAR = mixHex(def.palette.sky[1]!, HARBOUR, 0.3);
const FARTHER = mixHex(def.palette.sky[1]!, HARBOUR, 0.16);
/**
 * The skyline across the water, one flat tone: low roofs, and standing out of them the spires this city is known
 * by from the sea. A tower with a pointed cap, a dome, a spire with a stair wound round the outside of it, a
 * twisted one, and a row of cranes.
 */
const SKYLINE = svgUrl(
  `<g fill='${FAR}'><path d='M0,60 V46 H18 V42 H30 V47 H44 V40 H58 V46 H70 V60 Z'/>` +
    // the tall square tower with a pointed cap
    `<path d='M70,60 V44 H78 V20 H76 V17 H79 L82,4 L85,17 H88 V20 H86 V44 H98 V60 Z'/>` +
    `<path d='M98,60 V45 H112 V41 H128 V46 H140 V60 Z'/>` +
    // the dome
    `<path d='M140,60 V40 H146 V32 C146,20 170,20 170,32 V40 H176 V60 Z M156,22 H160 V14 H156 Z'/>` +
    `<path d='M176,60 V46 H190 V42 H204 V47 H214 V60 Z'/>` +
    // the spire with the stair outside it
    `<path d='M214,60 V40 H220 V30 H218 V27 H221 L224,21 L222,20 L225,15 L223,14 L226,9 L225,8 L227,1 L229,8 L228,9 L231,14 L229,15 L232,20 L230,21 L233,27 H236 V30 H234 V40 H240 V60 Z'/>` +
    `<path d='M240,60 V45 H256 V41 H270 V47 H284 V60 Z'/>` +
    // cranes
    `<path d='M284,60 V44 H290 V24 H288 V22 H306 V24 H292 V44 H300 V60 Z M312,60 V30 H310 V28 H326 V30 H314 V60 Z'/><path d='M326,60 V47 H344 V43 H360 V60 Z'/></g>`,
  360,
  60,
);
/** Wind turbines standing in the Sound, a long way out: a row of them, all at rest. */
const TURBINES = svgUrl(
  `<g stroke='${FARTHER}' fill='none' stroke-width='1.3' stroke-linecap='round'>${[14, 50, 86, 122, 158]
    .map((x, i) => `<path d='M${x},40 V14 M${x},14 L${x - 9 + (i % 3) * 2},${6 + (i % 2) * 3} M${x},14 L${x + 10},${10 + (i % 3) * 2} M${x},14 L${x - 2 + (i % 2) * 3},25'/>`)
    .join('')}</g>`,
  180,
  40,
);
/** The long bridge over the Sound: two pairs of pylons, their stays, and the deck running out of the picture. */
const SOUND_BRIDGE = svgUrl(
  `<g stroke='${FARTHER}' fill='none' stroke-width='1.2'><path d='M0,30 H200'/><path d='M70,30 V6 M76,30 V6 M124,30 V6 M130,30 V6'/><path d='M73,7 L40,30 M73,7 L52,30 M73,7 L94,30 M127,7 L106,30 M127,7 L148,30 M127,7 L160,30'/>${[10, 26, 42, 158, 174, 190].map((x) => `<path d='M${x},30 V36'/>`).join('')}</g>`,
  200,
  38,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(245,241,230,0))`;
/** A gull: two shallow strokes. */
const GULL = svgUrl(`<path d='M2,10 C8,2 14,3 18,9 C22,3 28,2 34,10' fill='none' stroke='${mixHex(TAR, def.palette.sky[0]!, 0.45)}' stroke-width='2' stroke-linecap='round'/>`, 36, 14);

// ───────────────────────────── live decoration ─────────────────────────────

/** Riders on the lane at the height of the rush. Odd ones ride north, on the lake side. */
const RIDERS = 12;
const LAMPS = def.map.scenery.filter((s) => s.type === 'lamp');

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const mat = flatMaterial();

  // The cyclists: one mesh, drawn up to a dozen times. All of them lean into the same wind.
  const cg = new Geo();
  cyclist(cg, HARBOUR, TAR);
  const riders = new THREE.InstancedMesh(cg.build(), mat, RIDERS);
  riders.frustumCulled = false;
  riders.name = 'cyclists';
  group.add(riders);
  const coats = [HARBOUR, BRICK, TAR, VERDIGRIS, OCHRE, shiftHex(SANDSTONE, -0.2)];
  for (let i = 0; i < RIDERS; i++) riders.setColorAt(i, new THREE.Color(mixHex(coats[i % coats.length]!, WHITE, 0.55)));
  const laneY = groundAt(RUSH.lane.x, RUSH.lane.from);
  const z0 = RUSH.lane.from - 0.45,
    z1 = RUSH.lane.to + 0.45;

  // The stop bars: one across the road at each give-way line, which shows while nobody may cross. A shape, laid
  // where the walkers wait, so the wait is never told by colour alone.
  const road = map.groundRoutes[0]!.points;
  const bg = new Geo();
  for (const at of RUSH.crossings) {
    const here = road[at]!,
      before = road[at - 1]!,
      dx = Math.sign(here.x - before.x),
      x = before.x + dx * 0.47;
    bg.box(x, before.y + 0.012, before.z, 0.07, 0.012, 0.92, WHITE, false, WHITE);
    // And a bell on a post beside it, as at any level crossing.
    bg.box(x, before.y, before.z - 0.6, 0.03, 0.42, 0.03, TAR).cyl(x, before.y + 0.42, before.z - 0.6, 0.07, 0.03, 0.07, GILT, 8);
  }
  const barMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const bars = new THREE.Mesh(bg.build(), barMat);
  bars.name = 'stopBars';
  bars.visible = false;
  group.add(bars);

  // The lamps: a warm light in every lantern, which the Night Watchman puts out.
  const glowMat = new THREE.MeshBasicMaterial({ color: LAMP_GLOW, transparent: true, opacity: 0.7, depthWrite: false });
  const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), glowMat, Math.max(1, LAMPS.length));
  glows.frustumCulled = false;
  LAMPS.forEach((l, i) => {
    dummy.position.set(l.x, groundAt(l.x, l.z) + LAMP_Y, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    glows.setMatrixAt(i, dummy.matrix);
  });
  group.add(glows);
  // And the dark itself: a veil between the camera and everything, never more than a dusk.
  const veilMat = new THREE.MeshBasicMaterial({ color: NIGHT, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), veilMat);
  veil.rotation.x = -Math.PI / 2;
  veil.position.set(map.width / 2, 6, map.depth / 2);
  veil.renderOrder = 50;
  veil.visible = false;
  veil.name = 'dusk';
  group.add(veil);

  // Her pennant: long, red, and never still in this wind.
  const mon = map.monument;
  const pg = new Geo();
  for (let i = 0; i < 5; i++) pg.box(0.07 + i * 0.13, -0.05 - i * 0.004, 0, 0.13, 0.1 - i * 0.016, 0.012, i % 2 ? TILE_DARK : BRICK, true);
  const pennant = new THREE.Mesh(pg.build(), mat);
  pennant.position.set(mon.x, mon.y + (POLE_TOP - 0.02) * HER, mon.z);
  pennant.rotation.y = Math.PI / 4;
  group.add(pennant);

  let level = 0,
    dark = 0,
    ride = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    const want = rushLevel(sim);
    level += (want - level) * (calm ? 1 : Math.min(1, dt * 3));
    if (Math.abs(want - level) < 0.004) level = want;
    if (!calm) ride += dt * (0.05 + 0.1 * level);

    // ── the lane ──
    // One rider is always somewhere on it; the rest join as the rush gathers and leave as it thins.
    const out = 1 + Math.round(level * (RIDERS - 1));
    for (let i = 0; i < RIDERS; i++) {
      const north = i % 2 === 1,
        u = calm ? (i + 0.5) / RIDERS : (((ride * (0.8 + (i % 3) * 0.15) + i * 0.618) % 1) + 1) % 1,
        z = north ? z1 - u * (z1 - z0) : z0 + u * (z1 - z0),
        edge = Math.min(1, Math.min(u, 1 - u) * 12);
      dummy.position.set(RUSH.lane.x + (north ? -0.13 : 0.13), laneY + 0.01, z);
      dummy.rotation.set(0, north ? Math.PI / 2 : -Math.PI / 2, calm ? 0 : Math.sin(time * 5 + i * 1.7) * 0.03);
      dummy.scale.setScalar(i < out ? 0.78 * edge : 0);
      dummy.updateMatrix();
      riders.setMatrixAt(i, dummy.matrix);
    }
    riders.instanceMatrix.needsUpdate = true;
    const stop = rushRides(sim) ? 1 : level * 0.6;
    bars.visible = stop > 0.01;
    barMat.opacity = Math.min(1, stop) * 0.95;

    // ── the lamps ──
    const night = lampsOut(sim) ? 1 : 0;
    dark += (night - dark) * (calm ? 1 : Math.min(1, dt * 2.5));
    if (Math.abs(night - dark) < 0.004) dark = night;
    glowMat.opacity = 0.7 * (1 - dark) * (calm ? 1 : 0.9 + 0.1 * Math.sin(time * 1.3));
    veil.visible = dark > 0.01;
    veilMat.opacity = 0.34 * ease(dark);

    // ── the pennant ──
    pennant.rotation.y = Math.PI / 4 + (calm ? 0 : Math.sin(time * 1.1) * 0.22 + Math.sin(time * 2.7) * 0.06);
  };
}

// The Watchman calls the hour: a ring of dusk goes out from his lantern, and every tower's sight draws in.
registerFx('lightsOut', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, 7, 1.4, NIGHT, 0.5);
  fx.ring(e.x, y + 1.6, e.z, 0.5, 0.1, 0.8, LAMP_GLOW, 0.7);
  for (const t of ctx.sim.towers) fx.ring(t.cx, ctx.groundY(t.cx, t.cz), t.cz, 1.5, 0.7, 1.0, NIGHT, 0.45, 0.2);
});
// The dog throws a tower: dust where it stood, and where it will come down again.
registerFx('dogToss', (fx, ctx, e) => {
  const y = ctx.groundY(e.x, e.z);
  fx.burst(e.x, y + 0.3, e.z, 12, SANDSTONE, 2.2, 0.6, 0.9, K.chunk, 1.3);
  fx.ring(e.x, y, e.z, 0.2, 0.9, 0.7, WHITE, 0.6);
  fx.ring(e.x, y, e.z, 0.9, 0.3, 0.9, WHITE, 0.5, Math.max(0, e.v - 0.9));
});
registerFx('toss', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.5, e.x2 || 4.5, 0.7, GILT, 0.45);
  ctx.kick(0.03);
});
// Fetch: a line of dust behind him as he goes.
registerFx('fetch', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 16, SANDSTONE, 2.4, 0.6, 0.9, K.mote, 0.6);
  fx.ring(e.x, y, e.z, 0.3, 1.6, 0.6, GILT, 0.5);
});
// He sits on the apron: a ring the colour of its checks, and the dust settling.
registerFx('apron', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.5, 0.5, 1.0, LANE_BLUE, 0.6);
  fx.ring(e.x, y, e.z, 0.5, 1.1, e.v, WHITE, 0.4, 0.3);
  fx.rise(e.x, y + 0.2, e.z, 10, WHITE, 0.6, 1.0, 1.2);
});
// Rush hour: bells at both crossings as it gathers, and dust at the heels of those who waited when it clears.
registerFx('stageEventWarn:rushHour', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  RUSH.crossings.forEach((at, i) => {
    const p = road[at]!;
    fx.ring(p.x, p.y, p.z, 0.2, 1.2, 1.4, LANE_BLUE, 0.6, i * 0.5);
    fx.ring(p.x, p.y, p.z, 0.2, 0.8, 1.4, WHITE, 0.5, 0.7 + i * 0.5);
  });
});
registerFx('stageEvent:rushHour', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (const at of RUSH.crossings) {
    const p = road[at]!;
    fx.ring(p.x, p.y, p.z, 1.2, 0.5, 0.9, WHITE, 0.6);
  }
});
registerFx('laneClear', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, 1.4, 0.8, WHITE, 0.5);
  fx.burst(e.x, y + 0.2, e.z, Math.min(18, 6 + e.v), SANDSTONE, 2, 0.6, 0.8, K.mote, 0.5);
});

export const copenhagen: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Harbour Nisse: small and grey, in the red pointed cap.
    runner: { body: '#8C8A92', trim: BRICK, prop: WHITE, head: 1, features: ['eyes', 'scarf'], pale: WHITE },
    // Tin Soldier: red coat, blue trousers, a tall dark hat and a musket at the shoulder.
    soldier: { body: '#B6483C', trim: shiftHex(HARBOUR, -0.1), prop: TAR, head: 2, features: ['eyes', 'topknot'] },
    // Plate Bearer: a porter behind a dinner plate of the good blue-and-white.
    shieldbearer: { body: '#3D5878', trim: HARBOUR, prop: WHITE, head: -1, features: ['eyes'] },
    // Wild Swan: white, with the gold crown each of the eleven brothers wore.
    flyer: { body: '#F3F0E8', trim: GILT, prop: '#D9D5CB', head: 0, features: ['beak', 'plumeTail'], pale: TAR },
    // Bridge Troll: mossy stone, small eyes, two tusks.
    brute: { body: '#6C7A68', trim: TAR, prop: STONE_DARK, head: -1, features: ['tusks', 'ears', 'eyes'], pale: WHITE },
  },
  eggs: {
    // The ugly duckling: a grey cygnet, smaller than the swans it keeps near.
    'copenhagen.cygnet': (g) => {
      swan(g, 0, 0.02, 0, Math.PI / 4, 0.8, '#8E8B88');
    },
    // A single pea, on a scrap of white linen so that it can be seen at all.
    'copenhagen.pea': (g) => {
      g.box(0, 0, 0, 0.2, 0.012, 0.16, WHITE).sphere(0, 0.06, 0, 0.055, '#7FB24A', 7).sphere(0.015, 0.085, 0.02, 0.016, '#C9E69A', 5);
    },
    // A bicycle that went into the water: the back wheel and one end of the handlebars still show.
    'copenhagen.bike': (g) => {
      g.push().rotY(Math.PI / 4).rotZ(0.5);
      g.push().at(0, 0.1, 0).rotX(Math.PI / 2).cyl(0, -0.01, 0, 0.13, 0.13, 0.02, TAR, 10, TAR).cyl(0, -0.012, 0, 0.09, 0.09, 0.024, GLASS, 10, GLASS).pop();
      g.box(0.14, 0.06, 0, 0.2, 0.022, 0.022, BRICK).box(0.24, 0.12, 0, 0.022, 0.16, 0.022, BRICK).box(0.24, 0.27, 0, 0.03, 0.022, 0.16, TAR);
      g.pop();
      g.disc(0.06, 0.005, 0.02, 0.26, WHITE, 12, 0.2);
    },
  },
  skyShapes: [
    // Far: a low white sun in the haze, the Sound to the horizon, and on it the long bridge and the turbines.
    { depth: 0, name: 'sun', css: `left:66%;top:9%;width:20vmin;height:20vmin;border-radius:50%;background:radial-gradient(${WHITE} 28%,rgba(245,241,230,0) 70%);opacity:.8` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(HARBOUR, def.palette.sky[1]!, 0.72)},${mixHex(HARBOUR, def.palette.sky[1]!, 0.45)} 14vmin,${mixHex(HARBOUR, def.palette.sky[1]!, 0.25)});opacity:.6`,
    },
    { depth: 0, name: 'soundBridge', css: `left:4%;bottom:calc(${HORIZON} - 1.4vmin);width:44vmin;height:8.4vmin;background:${SOUND_BRIDGE} 0 100%/100% 100% no-repeat;opacity:.5` },
    { depth: 0, name: 'turbines', css: `left:58%;bottom:calc(${HORIZON} - .6vmin);width:34vmin;height:7.6vmin;background:${TURBINES} 0 100%/100% 100% no-repeat;opacity:.55` },
    // Mid: the skyline of spires on the far shore, and long flat clouds going over.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:11vmin;background:${SKYLINE} 0 100%/66vmin 11vmin repeat-x;opacity:.36` },
    { depth: 1, css: `left:48%;top:14%;width:52vmin;height:7vmin;${CLOUD};opacity:.7`, motion: { kind: 'cross', period: 480 } },
    { depth: 1, css: `left:6%;top:26%;width:38vmin;height:6vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 600 } },
    { depth: 1, css: `left:78%;top:36%;width:44vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 700 } },
    // Near: sea mist lying on the water, a gull or two, the first swell.
    {
      depth: 2,
      css: `left:-10%;bottom:calc(${HORIZON} - 4vmin);width:120%;height:10vmin;background:linear-gradient(rgba(242,233,219,0),rgba(242,233,219,.6),rgba(242,233,219,0))`,
      motion: { kind: 'breathe', period: 16, amount: 0.35 },
    },
    { depth: 2, css: `left:16%;top:20%;width:4.4vmin;height:1.7vmin;background:${GULL} 0 0/100% 100% no-repeat;opacity:.6`, motion: [{ kind: 'cross', period: 210 }, { kind: 'bob', period: 6, y: 1.1 }] },
    { depth: 2, css: `left:71%;top:31%;width:3.2vmin;height:1.3vmin;background:${GULL} 0 0/100% 100% no-repeat;opacity:.5`, motion: [{ kind: 'cross', period: 260, x: -1 }, { kind: 'bob', period: 7, y: 0.9 }] },
    {
      depth: 2,
      css: `left:-36vmin;bottom:calc(${FOOT} + 3vmin);width:calc(100% + 72vmin);height:2.4vmin;background:${swell(mixHex(HARBOUR, WHITE, 0.5))} 0 0/36vmin 2.4vmin repeat-x;opacity:.5`,
      motion: [{ kind: 'slide', period: 64, x: 36 }, { kind: 'bob', period: 9, y: 0.35 }],
    },
    // Front: the near swell.
    {
      depth: 3,
      css: `left:-44vmin;bottom:calc(${FOOT} - 1vmin);width:calc(100% + 88vmin);height:3vmin;background:${swell(mixHex(HARBOUR, WHITE, 0.3), 1.6)} 0 0/44vmin 3vmin repeat-x;opacity:.55`,
      motion: [{ kind: 'slide', period: 52, x: -44 }, { kind: 'bob', period: 7, y: 0.45 }],
    },
  ],
  /** The Champion as a guard of the palace: dark tunic, pale blue trousers, white cross-belts, the bearskin and a sabre. */
  champion(g) {
    g.box(-0.1, 0, 0, 0.13, 0.44, 0.15, LANE_BLUE).box(0.1, 0, 0, 0.13, 0.44, 0.15, LANE_BLUE);
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0.02, 0.14, 0.1, 0.2, TAR);
    g.box(0, 0.44, 0, 0.46, 0.5, 0.28, shiftHex(HARBOUR, -0.2));
    g.push().at(0, 0.69, 0.145).rotZ(0.6).box(0, -0.28, 0, 0.06, 0.56, 0.012, WHITE).pop();
    g.push().at(0, 0.69, 0.145).rotZ(-0.6).box(0, -0.28, 0, 0.06, 0.56, 0.012, WHITE).pop();
    g.box(0, 0.46, 0, 0.48, 0.06, 0.3, WHITE);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, shiftHex(HARBOUR, -0.2)).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, shiftHex(HARBOUR, -0.2));
    g.sphere(0, 1.08, 0, 0.15, WHITE, 6);
    g.cyl(0, 1.1, 0, 0.18, 0.16, 0.42, TAR, 9).box(0, 1.04, 0.13, 0.2, 0.03, 0.03, GILT);
    g.box(0.36, 0.3, 0.1, 0.04, 1.1, 0.04, WHITE).box(0.36, 0.44, 0.1, 0.12, 0.04, 0.08, GILT);
  },
  animate,
};
