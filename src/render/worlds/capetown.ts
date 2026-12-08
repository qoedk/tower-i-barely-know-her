import * as THREE from 'three';
import { CABLE, capetown as def } from '../../data/worlds/capetown';
import type { Palette } from '../../data/types';
import { windLevel } from '../../sim/events/capetown';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { adamastor } from '../bosses/adamastor';
import { dutchman } from '../bosses/dutchman';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('dutchman', dutchman);
registerBoss('adamastor', adamastor);

/**
 * Cape Town on a clear summer morning, seen from a ship in the bay: the grey sandstone cliffs of the mountain across
 * the back with its cloth of white cloud, the green scrub of its slopes, the painted houses of the Bo-Kaap, the
 * yellow walls of the Castle, the red clock tower on the waterfront, white sand and the Atlantic. What stands up is
 * kept to the back of the board (the mountain and the two peaks) and to its right-hand edge (the Bo-Kaap, the
 * lighthouse), and everything in the city between the streets is kept low, so that the road is never out of sight.
 * Everything is a tint of the world's six hues, a few warm accents aside.
 */
const C = def.palette.colors;
const STONE = C.sandstone!,
  FYNBOS = C.fynbos!,
  PINK = C.pink!,
  LIME = C.lime!,
  SEA = C.atlantic!,
  CLOUD = C.cloud!;
const STONE_DARK = shiftHex(STONE, -0.1);
const STONE_LIGHT = mixHex(STONE, CLOUD, 0.3);
const CLIFF_TOP = mixHex(STONE, FYNBOS, 0.25);
const SCRUB = shiftHex(FYNBOS, -0.05);
const SCRUB_LIGHT = mixHex(FYNBOS, LIME, 0.35);
const IRON = '#2E3138';
const BARK = mixHex(IRON, '#8A6A48', 0.55);
const SAND = mixHex(CLOUD, '#E9D9AE', 0.7);
const FOAM = mixHex(CLOUD, SEA, 0.12);
const SKY_BLUE = mixHex(SEA, CLOUD, 0.45);
const YELLOW = mixHex('#E9C255', CLOUD, 0.15);
/** The Castle's walls: the old yellow ochre they are known by. */
const OCHRE = mixHex('#D9A94A', STONE, 0.15);
const CLOCK_RED = shiftHex(mixHex(PINK, '#A8382E', 0.75), -0.04);
const GLASS = mixHex(SEA, '#1E2A3A', 0.45);
const WHITE = shiftHex(CLOUD, 0.02, 0.4);
/** The Bo-Kaap's colours: pink, lime, blue, yellow, and a deeper rose. */
const PAINT = [PINK, LIME, mixHex(SEA, CLOUD, 0.35), YELLOW, mixHex(PINK, '#B8467A', 0.5)];
const ROOF_TRIM = mixHex(CLOUD, STONE, 0.2);

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her: how high the table stands above her tile. */
const TOP = 3.0;
/** Where the cable meets each station, above that station's ground. */
const CABLE_LOW = 0.48,
  CABLE_HIGH = TOP + 0.28;

/** Repeatable scatter: the city must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';
const isRoad = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
/** The beach: the scenery ground in the bottom right-hand corner. */
const BEACH = (t: Tile): boolean => t.type === 'SCENERY' && t.x >= 20 && t.z >= 9;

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

/** A thin straight rod from a to b (a cable, a stay, a line of rigging). */
function rod(g: Geo, a: [number, number, number], b: [number, number, number], r: number, hex: string): void {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    flat = Math.hypot(dx, dz),
    len = Math.hypot(flat, dy);
  g.push().at(a[0], a[1], a[2]).rotY(Math.atan2(-dz, dx)).rotZ(Math.atan2(dy, flat));
  g.box(len / 2, -r / 2, 0, len, r, r, hex);
  g.pop();
}

/** A low tuft of scrub: two or three rounded clumps, one with a flower on it. */
function tuft(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  for (let i = 0; i < 3; i++) {
    const a = rnd(seed * 5 + i) * Math.PI * 2,
      r = 0.08 * k;
    g.dome(x + Math.cos(a) * r, y, z - Math.sin(a) * r, (0.08 + rnd(seed + i) * 0.04) * k, i % 2 ? SCRUB : SCRUB_LIGHT, 6, 2, 0.8);
  }
  if (rnd(seed * 3) > 0.6) g.sphere(x, y + 0.09 * k, z, 0.03 * k, rnd(seed) > 0.5 ? PINK : YELLOW, 5);
}

/** An umbrella pine: a tall bare trunk with a flat, dark, spreading crown. */
function stonePine(g: Geo, x: number, y: number, z: number, k: number): void {
  g.push().at(x, y, z).rotZ(0.08);
  g.cyl(0, 0, 0, 0.05 * k, 0.035 * k, 0.62 * k, BARK, 6);
  g.pop();
  g.dome(x + 0.05 * k, y + 0.58 * k, z, 0.36 * k, SCRUB, 9, 2, 0.45).dome(x - 0.08 * k, y + 0.64 * k, z + 0.06 * k, 0.22 * k, mixHex(SCRUB, SCRUB_LIGHT, 0.4), 8, 2, 0.5);
}

/** A palm on the waterfront: a slim trunk and a crown of drooping fronds. */
function palm(g: Geo, x: number, y: number, z: number, k: number, seed: number): void {
  g.cyl(x, y, z, 0.045 * k, 0.03 * k, 0.8 * k, BARK, 6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd(seed) * 0.6;
    g.push().at(x, y + 0.8 * k, z).rotY(a).rotZ(-0.55);
    g.box(0.16 * k, -0.02, 0, 0.34 * k, 0.025, 0.08 * k, i % 2 ? SCRUB : SCRUB_LIGHT);
    g.pop();
  }
  g.sphere(x, y + 0.8 * k, z, 0.05 * k, BARK, 5);
}

/** A penguin standing up straight: black back, white front, a pale pink eye patch, a short dark beak. */
function penguin(g: Geo, x: number, y: number, z: number, k: number, turn: number): void {
  g.push().at(x, y, z).rotY(turn).scale(k);
  g.cyl(0, 0, 0, 0.055, 0.045, 0.16, IRON, 7);
  g.box(0, 0.015, 0.03, 0.065, 0.13, 0.04, WHITE);
  g.sphere(0, 0.19, 0, 0.042, IRON, 6);
  g.box(0, 0.19, 0.038, 0.05, 0.018, 0.012, WHITE).box(0, 0.18, 0.05, 0.018, 0.016, 0.03, IRON);
  g.box(0, 0, 0.02, 0.06, 0.012, 0.05, mixHex(IRON, PINK, 0.3));
  g.pop();
}

// ───────────────────────────── the landmarks ─────────────────────────────

/**
 * Devil's Peak at the east end of the table: a sharp grey summit with a long ridge falling back to the saddle under
 * the table's edge, scrub to half its height. Well below the table.
 */
function devilsPeak(g: Geo, x: number, y: number, z: number): void {
  // The scree and scrub of its lower slopes.
  g.cyl(x + 0.2, y, z + 0.1, 2.1, 1.5, 0.45, SCRUB, 9, SCRUB_LIGHT);
  // The rock: a sharp summit leaning towards the table, a lower crag on its far side and a shoulder on the near one.
  g.pyramid(x - 0.55, y + 0.35, z + 0.1, 1.3, 1.15, 1.1, STONE_DARK);
  g.pyramid(x + 0.35, y + 0.35, z, 2.0, 2.05, 1.5, STONE);
  g.pyramid(x + 1.05, y + 0.35, z + 0.15, 1.3, 1.3, 1.1, STONE_DARK);
  // A pale band of sandstone across its face, under the summit.
  g.box(x + 0.45, y + 1.05, z + 0.12, 0.5, 0.08, 0.5, STONE_LIGHT);
  // Its ridge back to the saddle under the table.
  g.push().at(x + 1.6, y + 0.4, z - 0.1).rotZ(0.3).box(0, 0, 0, 1.6, 0.45, 0.8, STONE_DARK, false, CLIFF_TOP).pop();
  for (let i = 0; i < 7; i++) tuft(g, x - 1.1 + i * 0.4, y + 0.45, z + 0.95 - (i % 2) * 0.2, 1, i + 40);
}

/**
 * Lion's Head across the Nek at the west end: a scrubby green cone with the bare rock dome of its summit, a little
 * hooked as it is from the city, and the old path winding up. Lower than the table by a long way.
 */
function lionsHead(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 1.45, 0.95, 0.55, SCRUB, 10, SCRUB_LIGHT);
  g.cyl(x + 0.05, y + 0.55, z, 0.95, 0.62, 0.45, mixHex(SCRUB, STONE, 0.3), 10, SCRUB);
  // The summit: a rounded block of rock, its face to the city, with the hook of the lion's brow at its top.
  g.cyl(x + 0.1, y + 1.0, z, 0.6, 0.45, 0.5, STONE, 9, STONE_LIGHT);
  g.dome(x + 0.12, y + 1.5, z, 0.45, STONE, 9, 3, 0.75);
  g.box(x + 0.32, y + 1.62, z + 0.05, 0.3, 0.14, 0.34, STONE_LIGHT);
  // A band of darker rock round it, and the path winding up.
  g.cyl(x + 0.1, y + 1.18, z, 0.61, 0.6, 0.05, STONE_DARK, 9);
  for (let i = 0; i < 8; i++) {
    const a = -0.6 + i * 0.7,
      r = 1.35 - i * 0.12,
      h = 0.08 + i * 0.13;
    g.box(x + Math.cos(a) * r, y + h, z - Math.sin(a) * r, 0.14, 0.03, 0.05, SAND);
  }
}

/**
 * The cable car's lower station on the road at the foot of the cliffs: a low stone house with a flat roof and the
 * big wheel the cable turns on, tilted up towards the mountain.
 */
function cableStation(g: Geo, x: number, y: number, z: number): void {
  g.box(x + 0.05, y, z + 0.05, 0.72, 0.32, 0.56, STONE_LIGHT, false, ROOF_TRIM);
  g.box(x + 0.05, y + 0.32, z + 0.05, 0.76, 0.04, 0.6, PINK);
  pane(g, false, z + 0.33, x - 0.05, y + 0.06, 0.24, 0.18, GLASS);
  pane(g, true, x + 0.41, z + 0.05, y + 0.1, 0.3, 0.12, GLASS);
  // The wheel house on the roof.
  g.box(x + 0.25, y + 0.36, z + 0.15, 0.3, 0.14, 0.3, IRON);
  g.push().at(CABLE.from.x, y + CABLE_LOW - 0.02, CABLE.from.z).rotX(Math.PI / 2).cyl(0, 0, 0, 0.12, 0.12, 0.02, IRON, 12).pop();
}

/** A Bo-Kaap house: one or two storeys of bright paint, a flat roof behind a little parapet, a door and two windows. */
function house(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = PAINT[v % PAINT.length]!,
    h = [0.42, 0.34, 0.5, 0.38][v % 4]!,
    w = 0.78,
    d = 0.74;
  g.box(x, y, z, w, h, d, wall, false, ROOF_TRIM);
  // The parapet round the flat roof, and a little stepped gable over the door.
  g.box(x, y + h, z + d / 2 - 0.03, w, 0.05, 0.06, ROOF_TRIM).box(x + w / 2 - 0.03, y + h, z, 0.06, 0.05, d, ROOF_TRIM);
  g.box(x - 0.12, y + h, z + d / 2 - 0.03, 0.18, 0.09, 0.06, wall);
  pane(g, false, z + d / 2, x - 0.12, y, 0.12, 0.22, mixHex(BARK, IRON, 0.3));
  for (const u of [0.1, 0.28]) pane(g, false, z + d / 2, x + u - 0.05, y + 0.12, 0.1, 0.12, GLASS);
  if (h > 0.4) for (const u of [-0.12, 0.18]) pane(g, false, z + d / 2, x + u, y + 0.3, 0.1, 0.1, GLASS);
  for (const u of [-0.15, 0.15]) pane(g, true, x + w / 2, z + u, y + 0.14, 0.1, 0.12, GLASS);
}

/** The Company's Garden: a lawn with a gravel walk, a small round pond, and low oaks. Kept low, between the streets. */
function garden(g: Geo, x: number, y: number, z: number): void {
  laid(g, y + 0.004, SCRUB_LIGHT, [x - 0.95, z - 0.95], [x + 0.95, z - 0.95], [x + 0.95, z + 0.95], [x - 0.95, z + 0.95]);
  laid(g, y + 0.008, SAND, [x - 0.1, z - 0.95], [x + 0.1, z - 0.95], [x + 0.1, z + 0.95], [x - 0.1, z + 0.95]);
  g.cyl(x, y, z, 0.24, 0.24, 0.05, STONE_LIGHT, 12, SKY_BLUE);
  for (const [dx, dz, k] of [[-0.55, -0.5, 1], [0.55, -0.55, 0.9], [-0.6, 0.45, 0.8], [0.5, 0.5, 0.85]] as const) {
    g.cyl(x + dx, y, z + dz, 0.035, 0.03, 0.2 * k, BARK, 5);
    g.dome(x + dx, y + 0.16 * k, z + dz, 0.22 * k, SCRUB, 8, 2, 0.8);
  }
}

/**
 * The Castle of Good Hope: a low five-pointed star of yellow-ochre walls round a green court, a grey moat line at its
 * foot, the gate on the town side under its little bell tower, and a long low building across the court.
 */
function castle(g: Geo, x: number, y: number, z: number): void {
  const R = 1.08,
    r = 0.62,
    h = 0.26;
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2,
      rr = i % 2 ? r : R;
    pts.push([x + Math.cos(a) * rr, z - Math.sin(a) * rr]);
  }
  // The moat's edge, the walls as a ring of slabs from point to point, and the court inside.
  laid(g, y + 0.004, mixHex(SEA, STONE, 0.45), [x, z], ...pts.map(([px, pz]) => [x + (px - x) * 1.12, z + (pz - z) * 1.12] as [number, number]), [x + (pts[0]![0] - x) * 1.12, z + (pts[0]![1] - z) * 1.12]);
  for (let i = 0; i < 10; i++) {
    const [ax, az] = pts[i]!,
      [bx, bz] = pts[(i + 1) % 10]!;
    const len = Math.hypot(bx - ax, bz - az);
    g.push().at((ax + bx) / 2, y, (az + bz) / 2).rotY(Math.atan2(-(bz - az), bx - ax));
    g.box(0, 0, 0, len + 0.06, h, 0.14, OCHRE, false, mixHex(OCHRE, CLOUD, 0.35));
    g.pop();
  }
  for (let i = 1; i + 1 < pts.length + 1; i++) {
    const p = pts[i % 10]!,
      q = pts[(i + 1) % 10]!;
    g.tri(x, y + 0.02, z, p[0], y + 0.02, p[1], q[0], y + 0.02, q[1], SCRUB_LIGHT, true);
  }
  // The long building across the court.
  g.box(x - 0.05, y, z - 0.05, 0.9, 0.3, 0.32, mixHex(OCHRE, CLOUD, 0.25), false, mixHex(STONE, IRON, 0.35));
  for (let i = 0; i < 4; i++) pane(g, false, z + 0.11, x - 0.35 + i * 0.22, y + 0.1, 0.08, 0.12, GLASS);
  // The gate towards the town (at +x) with its little bell tower over it.
  const gx = x + R * 0.62,
    gz = z + 0.18;
  g.box(gx, y, gz, 0.22, 0.42, 0.3, OCHRE, false, CLOUD).box(gx, y + 0.42, gz, 0.14, 0.14, 0.18, CLOUD).pyramid(gx, y + 0.56, gz, 0.18, 0.12, 0.22, STONE_DARK);
  pane(g, true, gx + 0.11, gz, y, 0.12, 0.2, mixHex(BARK, IRON, 0.3));
}

/**
 * The clock tower on the waterfront, by the swing bridge: a slim tower of red with white trim, a white clock face with
 * nothing written on it, and a pointed slate roof.
 */
function clockTower(g: Geo, x: number, y: number, z: number): void {
  g.box(x, y, z, 0.62, 0.32, 0.62, CLOCK_RED, false, WHITE);
  g.box(x, y + 0.32, z, 0.42, 0.62, 0.42, CLOCK_RED, false, WHITE);
  for (const fy of [0.1, 0.42, 0.7]) g.box(x, y + fy, z, fy < 0.3 ? 0.64 : 0.44, 0.03, fy < 0.3 ? 0.64 : 0.44, WHITE);
  pane(g, false, z + 0.31, x, y + 0.06, 0.16, 0.2, mixHex(BARK, IRON, 0.3));
  // The clock faces, on the two sides the camera sees.
  g.push().at(x, y + 0.84, z + 0.215).rotX(Math.PI / 2).cyl(0, 0, 0, 0.12, 0.12, 0.012, WHITE, 12, WHITE).pop();
  g.push().at(x + 0.215, y + 0.84, z).rotZ(-Math.PI / 2).cyl(0, 0, 0, 0.12, 0.12, 0.012, WHITE, 12, WHITE).pop();
  g.box(x, y + 0.84, z + 0.228, 0.015, 0.08, 0.005, IRON).box(x + 0.228, y + 0.84, z, 0.005, 0.015, 0.07, IRON);
  g.box(x, y + 0.94, z, 0.48, 0.04, 0.48, WHITE);
  g.pyramid(x, y + 0.98, z, 0.46, 0.34, 0.46, mixHex(STONE_DARK, SEA, 0.25)).sphere(x, y + 1.33, z, 0.03, YELLOW, 5);
}

/** Green Point's lighthouse at the corner of the beach: a square tower in red and white stripes, a lantern on top. */
function lighthouse(g: Geo, x: number, y: number, z: number): void {
  for (let i = 0; i < 5; i++) g.box(x, y + i * 0.15, z, 0.34 - i * 0.02, 0.15, 0.34 - i * 0.02, i % 2 ? WHITE : CLOCK_RED);
  g.box(x, y + 0.75, z, 0.34, 0.03, 0.34, IRON);
  g.box(x, y + 0.78, z, 0.16, 0.14, 0.16, mixHex(YELLOW, CLOUD, 0.5)).pyramid(x, y + 0.92, z, 0.22, 0.1, 0.22, CLOCK_RED);
}

/** A beach umbrella: a pole and a cone of two colours. */
function umbrella(g: Geo, x: number, y: number, z: number, v: number): void {
  g.cyl(x, y, z, 0.012, 0.012, 0.42, IRON, 4);
  const [a, b] = v % 2 ? [LIME, WHITE] : [PINK, WHITE];
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2,
      a1 = ((i + 1) / 8) * Math.PI * 2;
    g.tri(x + Math.cos(a0) * 0.26, y + 0.36, z - Math.sin(a0) * 0.26, x + Math.cos(a1) * 0.26, y + 0.36, z - Math.sin(a1) * 0.26, x, y + 0.48, z, i % 2 ? a : b);
  }
  g.push().at(x + 0.12, y, z + 0.16).rotY(0.3).box(0, 0, 0, 0.36, 0.01, 0.16, v % 2 ? SKY_BLUE : YELLOW).pop();
}

/** A ship at anchor: `v` 0 a red fishing boat with its wheelhouse forward, 1 a cargo ship with a deck of painted containers. */
function ship(g: Geo, v: number): void {
  if (v % 2 === 0) {
    g.box(0, -0.06, 0, 0.9, 0.2, 0.34, CLOCK_RED, true).box(0, 0.14, 0, 0.92, 0.03, 0.36, WHITE);
    g.box(0.18, 0.17, 0, 0.26, 0.22, 0.24, WHITE).box(0.18, 0.39, 0, 0.3, 0.025, 0.28, IRON);
    pane(g, true, 0.31, 0, 0.28, 0.18, 0.06, GLASS);
    g.cyl(-0.2, 0.17, 0, 0.015, 0.015, 0.45, IRON, 4);
    rod(g, [-0.2, 0.6, 0], [0.42, 0.17, 0], 0.01, IRON);
    return;
  }
  g.box(0, -0.08, 0, 1.6, 0.26, 0.46, mixHex(SEA, IRON, 0.55), true).box(0, 0.12, 0, 1.62, 0.04, 0.48, CLOCK_RED);
  g.box(-0.6, 0.16, 0, 0.3, 0.4, 0.4, WHITE).box(-0.6, 0.56, 0, 0.34, 0.03, 0.44, IRON);
  pane(g, true, -0.45, 0, 0.44, 0.3, 0.06, GLASS);
  g.cyl(-0.68, 0.59, 0.05, 0.05, 0.05, 0.16, IRON, 6);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) g.box(-0.28 + i * 0.22, 0.16 + j * 0.12, 0, 0.2, 0.12, 0.36, PAINT[(i + j * 2) % PAINT.length]!, false, shiftHex(PAINT[(i + j * 2) % PAINT.length]!, 0.05));
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /** Scrub on the mountain's slopes, and a few clumps beside the road wherever it runs past scenery ground. */
  fynbos(g) {
    for (const t of MAP.tiles) {
      if (t.type !== 'SCENERY' || BEACH(t)) continue;
      // The table's own tiles are under Her, and the Bo-Kaap's are under its houses.
      if (t.z <= 1 && t.x >= 6 && t.x <= 16) continue;
      if (t.x >= 20 && t.z >= 3 && t.z <= 7) continue;
      const slope = t.z <= 4;
      const n = slope ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const s = t.x * 31 + t.z * 17 + k;
        const dx = (rnd(s) - 0.5) * 0.6,
          dz = (rnd(s + 9) - 0.5) * 0.6;
        // Clear of the road's edge.
        const nx = MAP.tile(t.x + Math.sign(dx), t.z),
          nz = MAP.tile(t.x, t.z + Math.sign(dz));
        const cx = isRoad(nx) ? 0 : dx,
          cz = isRoad(nz) ? 0 : dz;
        tuft(g, t.x + cx, t.y, t.z + cz, slope ? 1.1 : 0.8, s);
      }
    }
  },

  /** The quays: a pale stone kerb along every edge of land at the water, and a dark line of wet stone at the water. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        const beach = BEACH(t);
        pane(g, px, at, u, t.y - 0.06, 1, 0.06, beach ? SAND : STONE_LIGHT, 0.004);
        pane(g, px, at, u, water, 1, 0.045, beach ? FOAM : shiftHex(def.palette.waterDeep, -0.08), 0.004);
      }
    }
  },

  /** The long white beach in the corner, and a line of foam where it meets the sea. */
  sand(g) {
    for (const t of MAP.tiles) {
      if (!BEACH(t)) continue;
      laid(g, t.y + 0.004, SAND, [t.x - 0.5, t.z - 0.5], [t.x + 0.5, t.z - 0.5], [t.x + 0.5, t.z + 0.5], [t.x - 0.5, t.z + 0.5]);
      const n = MAP.tile(t.x - 1, t.z);
      if (isWater(n)) laid(g, t.y + 0.008, FOAM, [t.x - 0.5, t.z - 0.5], [t.x - 0.38, t.z - 0.5], [t.x - 0.38, t.z + 0.5], [t.x - 0.5, t.z + 0.5]);
    }
  },

  devilsPeak(g, it, y) {
    devilsPeak(g, it.x, y, it.z);
  },

  lionsHead(g, it, y) {
    lionsHead(g, it.x, y, it.z);
  },

  stonePine(g, it, y) {
    stonePine(g, it.x, y, it.z, it.scale);
  },

  palm(g, it, y) {
    palm(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z * 7));
  },

  /** A protea bush on the slope: dark leaves and two big pink cups of flowers. */
  protea(g, it, y) {
    tuft(g, it.x, y, it.z, 1.2, 77);
    for (const [dx, dz] of [[0.05, 0.04], [-0.1, -0.06]] as const) {
      g.cyl(it.x + dx, y + 0.1, it.z + dz, 0.03, 0.07, 0.08, PINK, 8, mixHex(PINK, CLOUD, 0.5));
    }
  },

  cableStation(g, it, y) {
    cableStation(g, it.x, y, it.z);
  },

  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0);
  },

  garden(g, it, y) {
    garden(g, it.x, y, it.z);
  },

  castle(g, it, y) {
    castle(g, it.x, y, it.z);
  },

  clockTower(g, it, y) {
    clockTower(g, it.x, y, it.z);
  },

  /** The ships at anchor in the bay, one on each water tile the map keeps clear for them. */
  ships(g) {
    (def.map.reefs ?? []).forEach(([x, z], i) => {
      g.push().at(x, WATER_Y, z).rotY(i % 2 ? 0.25 : -0.3);
      ship(g, i);
      g.pop();
    });
  },

  lighthouse(g, it, y) {
    lighthouse(g, it.x, y, it.z);
  },

  umbrella(g, it, y) {
    umbrella(g, it.x, y, it.z, it.n ?? 0);
  },

  /** A few penguins standing about on the sand, a couple facing the sea. */
  penguins(g, it, y) {
    const n = 3 + ((it.n ?? 0) % 2);
    for (let i = 0; i < n; i++) {
      const a = rnd(i * 7 + (it.n ?? 0) * 13) * Math.PI * 2,
        r = 0.12 + rnd(i * 3 + 1) * 0.2;
      penguin(g, it.x + Math.cos(a) * r, y, it.z - Math.sin(a) * r, it.scale * (0.9 + rnd(i) * 0.25), rnd(i * 5) * Math.PI * 2);
    }
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The little swing bridge over the cut between the two basins: a thin steel deck a full tile wide, painted white
 * underneath with a blue edge girder, and open beneath, where the boats go through.
 */
function bridge(g: Geo, span: BridgeSpan, pal: Palette): void {
  const ax = span.along === 'x';
  const steel = mixHex(SEA, CLOUD, 0.3);
  for (const t of span.tiles) {
    g.box(t.x, t.y - 0.07, t.z, 1, 0.07, 1, WHITE, true, pal.path);
    for (const s of [-0.47, 0.47]) g.box(ax ? t.x : t.x + s, t.y - 0.16, ax ? t.z + s : t.z, ax ? 1 : 0.06, 0.09, ax ? 0.06 : 1, steel, true);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** Her front: the cliff's foot, in her local space. The table runs from `X0` to `X1` and back to `ZB`. */
const X0 = -6.6,
  X1 = 3.1,
  ZB = -2.0,
  ZF = 0.14;

/**
 * Her: Table Mountain. A long, dead-flat table of grey sandstone across the back of the island, sheer cliffs banded in
 * the rock's layers and cut by gullies, a skirt of green scrub at its foot, the cable car's upper station at its west
 * end with the cable running down to the station on the road, and over its front edge, always, a little of the white
 * tablecloth of cloud, which pours down the cliffs when the Cape Doctor blows.
 */
function monument(g: Geo): void {
  // The skirt of scrub and scree at the foot of the cliffs, sloping back from her tile's front edge.
  const skirt = 0.7,
    zs = 0.5;
  g.quad([X0, -0.5, zs], [X1, -0.5, zs], [X1, skirt, ZF], [X0, skirt, ZF], SCRUB);
  g.tri(X1, -0.5, zs, X1, -0.5, ZB, X1, skirt, ZF, SCRUB);
  g.tri(X1, -0.5, ZB, X1, skirt, ZB, X1, skirt, ZF, SCRUB);
  for (let i = 0; i < 26; i++) {
    const x = X0 + 0.2 + (i / 25) * (X1 - X0 - 0.4),
      v = rnd(i * 3 + 5);
    const zz = zs - 0.06 - v * (zs - ZF - 0.12),
      yy = -0.5 + ((zs - zz) / (zs - ZF)) * (skirt + 0.5);
    g.dome(x, yy, zz, 0.09 + rnd(i) * 0.05, i % 3 ? SCRUB_LIGHT : SCRUB, 6, 2, 0.7);
  }
  // The cliffs: buttresses of slightly different depth, so that the face is rugged and the top dead flat.
  const n = 11,
    w = (X1 - X0) / n;
  for (let i = 0; i < n; i++) {
    const x = X0 + (i + 0.5) * w,
      front = ZF - (i % 3 === 1 ? 0.12 : i % 3 === 2 ? 0.05 : 0),
      hex = i % 2 ? STONE : mixHex(STONE, STONE_DARK, 0.4);
    g.box(x, skirt - 0.05, (ZB + front) / 2, w + 0.01, TOP - skirt + 0.05, front - ZB, hex, false, CLIFF_TOP);
    // The rock's layers: darker bands across each face.
    for (const by of [1.25, 1.85, 2.45]) {
      pane(g, false, front, x, by, w + 0.01, 0.05, STONE_DARK, 0.004);
      if (i === n - 1) pane(g, true, X1, (ZB + front) / 2, by, front - ZB, 0.05, STONE_DARK, 0.004);
    }
  }
  // The gullies: dark clefts down the face, the widest (the gorge the path goes up) near the middle.
  for (const [x, gw, from] of [[-4.9, 0.1, 1.4], [-2.6, 0.22, 0.75], [-0.9, 0.08, 1.6], [1.4, 0.12, 1.1]] as const)
    pane(g, false, ZF - 0.12, x, from, gw, TOP - from - 0.05, mixHex(STONE_DARK, IRON, 0.35), 0.13);
  // The top: a little scrub laid flat, and a cairn at the highest point.
  for (let i = 0; i < 9; i++) {
    const x = X0 + 0.6 + i * 1.05,
      z = ZB + 0.5 + rnd(i * 11) * 1.2;
    laid(g, TOP + 0.004, mixHex(CLIFF_TOP, SCRUB, 0.5), [x - 0.3, z - 0.15], [x + 0.25, z - 0.2], [x + 0.32, z + 0.18], [x - 0.22, z + 0.2]);
  }
  g.cyl(-3.2, TOP, -1.0, 0.1, 0.05, 0.16, STONE_LIGHT, 6);
  // The upper cable station on the west end of the table: a low pale house with a viewing deck.
  g.box(2.2, TOP, -0.55, 0.62, 0.24, 0.5, STONE_LIGHT, false, ROOF_TRIM);
  g.box(2.2, TOP + 0.24, -0.55, 0.66, 0.03, 0.54, PINK);
  pane(g, false, -0.3, 2.2, TOP + 0.06, 0.4, 0.1, GLASS);
  // The cable, two lines from the upper station down to the lower.
  const low: [number, number, number] = [CABLE.from.x - 13, groundAt(CABLE.from.x, CABLE.from.z) + CABLE_LOW - groundAt(13, 1), CABLE.from.z - 1],
    high: [number, number, number] = [CABLE.to.x - 13, CABLE_HIGH, CABLE.to.z - 1];
  for (const s of [-0.04, 0.04]) rod(g, [high[0], high[1], high[2] + s], [low[0], low[1], low[2] + s], 0.014, IRON);
  // The tablecloth: soft white cloud lying along the front edge and spilling a little way down the cliffs.
  for (let i = 0; i < 22; i++) {
    const x = X0 + 0.25 + (i / 21) * (X1 - X0 - 0.5),
      r = 0.2 + rnd(i * 5) * 0.12;
    g.dome(x, TOP - 0.02, ZF - 0.22 + rnd(i * 7) * 0.12, r, i % 3 ? CLOUD : mixHex(CLOUD, SKY_BLUE, 0.2), 8, 2, 0.6);
  }
  for (let i = 0; i < 9; i++) {
    const x = X0 + 0.6 + i * 1.07 + (rnd(i * 13) - 0.5) * 0.3,
      len = 0.25 + rnd(i * 17) * 0.45,
      tw = 0.38 + rnd(i * 19) * 0.2;
    pane(g, false, ZF + 0.02, x, TOP - len, tw, len, CLOUD, 0.004);
    g.push().at(x, TOP - len, ZF + 0.03).scale(1, 0.55, 0.3).sphere(0, 0, 0, tw / 2, CLOUD, 8).pop();
  }
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 9vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const RANGE = mixHex(SKY1, '#4A6A86', 0.4);
const RANGE_FAR = mixHex(SKY1, '#4A6A86', 0.22);
/** The far mountains inland, blue with distance, in long jagged ridges. */
const MOUNTAINS = svgUrl(
  `<path d='M0,60 V38 L18,30 L30,34 L46,22 L60,28 L74,20 L90,30 L108,26 L126,34 L146,24 L160,30 L182,18 L198,28 L214,24 L232,32 L256,22 L272,30 L296,26 L320,34 L340,30 V60 Z' fill='${RANGE_FAR}'/>`,
  340,
  60,
);
/** Nearer, lower hills with the Twelve Apostles' run of buttresses along one of them. */
const HILLS = svgUrl(
  `<path d='M0,60 V46 L14,40 L22,44 L34,36 L44,42 L56,34 L66,42 L80,38 L100,46 L130,44 L160,40 L190,46 L220,42 L250,46 L280,40 L310,46 L340,44 V60 Z' fill='${RANGE}'/>`,
  340,
  60,
);
const CLOUD_CSS = `border-radius:50%;background:radial-gradient(closest-side,${CLOUD},rgba(245,247,248,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the cabin to ride from the lower station to the top, waiting at each end included. */
const CABLE_TRIP = 26;
/** Puffs of the tablecloth that pour down the cliffs while the Doctor blows. */
const PUFFS = 46;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();

  // The cable car's round cabin, riding the cable up and down the cliffs.
  const cg = new Geo();
  cg.box(0, 0.14, 0, 0.02, 0.16, 0.02, IRON);
  cg.cyl(0, -0.12, 0, 0.13, 0.13, 0.16, WHITE, 12, mixHex(STONE_LIGHT, CLOUD, 0.5)).cyl(0, -0.02, 0, 0.135, 0.135, 0.05, GLASS, 12);
  cg.box(0, -0.14, 0, 0.28, 0.025, 0.06, PINK);
  const cabin = new THREE.Mesh(cg.build(), mat);
  cabin.name = 'cableCar';
  group.add(cabin);
  const her = ctx.groundY(13, 1);
  const low = new THREE.Vector3(CABLE.from.x, ctx.groundY(CABLE.from.x, CABLE.from.z) + CABLE_LOW - 0.2, CABLE.from.z);
  const high = new THREE.Vector3(CABLE.to.x, her + CABLE_HIGH - 0.2, CABLE.to.z);

  // The tablecloth pouring over the cliffs: soft white puffs that slide down the face and thin away as they go.
  const pg = new Geo();
  pg.sphere(0, 0, 0, 0.22, CLOUD, 7);
  const puffMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const puffs = new THREE.InstancedMesh(pg.build(), puffMat, PUFFS);
  puffs.name = 'tablecloth';
  puffs.frustumCulled = false;
  puffs.visible = false;
  group.add(puffs);
  const seeds = Array.from({ length: PUFFS }, (_, i) => [13 + X0 + 0.3 + rnd(i * 3 + 1) * (X1 - X0 - 0.6), rnd(i * 7 + 2), 0.7 + rnd(i * 11) * 0.6] as const);

  let level = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the cable car ──
    const u = calm ? 0.35 : (time / CABLE_TRIP) % 2,
      leg = u > 1 ? 2 - u : u,
      t = ease(Math.min(1, Math.max(0, (leg - 0.1) / 0.8)));
    cabin.position.lerpVectors(low, high, t);
    cabin.position.y -= Math.sin(t * Math.PI) * 0.08;
    cabin.rotation.y = calm ? 0 : time * 0.2;

    // ── the tablecloth ──
    const want = windLevel(sim);
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 1.5));
    if (Math.abs(want - level) < 0.004) level = want;
    puffs.visible = level > 0.01;
    puffMat.opacity = Math.min(0.9, level * 0.9);
    if (puffs.visible) {
      seeds.forEach(([x, phase, speed], i) => {
        const fall = calm ? phase : (phase + time * speed * 0.07) % 1;
        const drop = fall * (TOP - 0.8) * Math.max(0.3, level);
        dummy.position.set(x + Math.sin(time * 0.3 + i) * (calm ? 0 : 0.05), her + TOP + 0.05 - drop, 1 + ZF + 0.1 + fall * 0.1);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.3 - fall * 0.6, (1 - fall * 0.5) * 0.8, 0.6);
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      });
      puffs.instanceMatrix.needsUpdate = true;
    }
  };
}

// The Dutchman goes thin: rings of fog round it, and pale motes rising for as long as it is faded.
registerFx('fade', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.1, 1.2, i % 2 ? CLOUD : SKY_BLUE, 0.45, i * 0.4);
  fx.rise(e.x, y + 0.2, e.z, 16, CLOUD, 0.5, 1.3, e.v);
});
// Sunk: it goes down into the fog where it was, and comes back further down the road.
registerFx('neverPort', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 14, CLOUD, 1.2, 0.9, 0.8, K.chunk, 0.6);
  fx.ring(e.x, y, e.z, 0.3, 1.4, 1.2, SKY_BLUE, 0.5);
  fx.ring(e.x2, y, e.z2, 1.4, 0.3, e.v, CLOUD, 0.5);
  fx.rise(e.x2, y + 0.1, e.z2, 18, CLOUD, 0.6, 1, e.v);
});
registerFx('neverPortDenied', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.3, e.z, 12, WHITE, 1.5, 0.6, 0.7, K.shard, 0.8);
});
// The squall: rain in rings out from him, grey and white.
registerFx('squall', (fx, ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.4, e.z, 0.5, e.x2, 1.1, i % 2 ? STONE_LIGHT : SKY_BLUE, 0.5, i * 0.2);
  fx.burst(e.x, y + 2.2, e.z, 22, SKY_BLUE, 1.4, 1, 0.5, K.drop, -0.4);
  ctx.kick(0.02);
});
// The boulder: a grey rock on a high arc from his hands to the tower it knocks out.
registerFx('boulder', (fx, ctx, e) => {
  if (!e.v) return;
  const y0 = ctx.groundY(e.x, e.z) + 2.2,
    y1 = ctx.groundY(e.x2, e.z2);
  fx.during(0.7, -1, e.x, e.z, (f, _c, _px, _gy, _pz, u) => {
    const x = e.x + (e.x2 - e.x) * u,
      z = e.z + (e.z2 - e.z) * u,
      yy = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 1.2;
    f.card(FX.orb, x, yy, z, 0.26, STONE_DARK);
  });
  fx.ring(e.x2, y1 + 0.02, e.z2, 0.2, 1, 0.7, STONE_DARK, 0.6, 0.65);
  fx.burst(e.x2, y1 + 0.4, e.z2, 10, STONE, 1.6, 0.6, 0.8, K.chunk, 0.8);
  ctx.kick(0.025);
});
// Half his health gone: the storm closes round him.
registerFx('capeOfStorms', (fx, _ctx, e, y) => {
  for (let i = 0; i < 4; i++) fx.ring(e.x, y + 0.3, e.z, e.x2 * 1.3, e.x2, 1.4, i % 2 ? STONE_LIGHT : CLOUD, 0.45, i * 0.25);
  fx.rise(e.x, y + 1.6, e.z, 20, CLOUD, 1.2, 1, 1.6);
});
// The Cape Doctor: the cloth gathers on the mountain over Her, then the wind goes down the road.
registerFx('stageEventWarn:capeDoctor', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y + 0.2, e.z, 0.4, 2.2, 1.3, i % 2 ? CLOUD : SKY_BLUE, 0.5, i * 0.6);
  fx.rise(e.x, y + TOP - 0.4, e.z, 18, CLOUD, 2, 0.6, 2);
});
registerFx('stageEvent:capeDoctor', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = road.length - 1, k = 0; i >= 0; i -= 6, k++) fx.ring(road[i]!.x, road[i]!.y, road[i]!.z, 0.2, 0.9, 0.9, CLOUD, 0.45, k * 0.12);
});
registerFx('doctorDrops', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.6, 0.3, 0.8, SKY_BLUE, 0.4);
});

export const capetown: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Dassie: a small round brown rock hyrax, ears and bright eyes, quick over the stones.
    runner: { body: '#7A5E44', trim: '#5B4532', prop: BARK, head: -1, features: ['eyes', 'ears'], pale: IRON },
    // Penguin: black back, white front, a short dark beak.
    soldier: { body: '#2B2F36', trim: WHITE, prop: STONE_DARK, head: -1, features: ['beak', 'eyes'], pale: WHITE },
    // Fur Seal: sleek and brown, shoving a lost bodyboard up the slipway in front of it.
    shieldbearer: { body: '#5E5046', trim: PINK, prop: LIME, head: -1, features: ['eyes', 'snout'], slab: true, pale: IRON },
    // Kelp Gull: white with dark grey wings and a yellow beak.
    flyer: { body: '#EEF1F3', trim: '#3D434B', prop: YELLOW, head: 0, features: ['beak', 'tail'], pale: IRON },
    // Baboon: a big grey-brown chacma off the mountain, long snout and a crooked tail, after somebody's lunch.
    brute: { body: '#7A7262', trim: '#5A5347', prop: BARK, head: -1, features: ['longSnout', 'ears', 'tail'], pale: mixHex(PINK, CLOUD, 0.4) },
  },
  eggs: {
    // A protea: a big pink cup of petals with a pale crown in the middle, on a short stem with two leaves.
    'capetown.protea': (g) => {
      g.cyl(0, 0, 0, 0.012, 0.012, 0.08, SCRUB, 4).box(0.04, 0.04, 0, 0.06, 0.01, 0.025, SCRUB).box(-0.04, 0.03, 0, 0.06, 0.01, 0.025, SCRUB);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.push().at(Math.cos(a) * 0.06, 0.08, -Math.sin(a) * 0.06).rotY(a).rotZ(-0.35).box(0, 0, 0, 0.03, 0.12, 0.05, i % 2 ? PINK : mixHex(PINK, CLOUD, 0.3)).pop();
      }
      g.dome(0, 0.1, 0, 0.06, mixHex(CLOUD, YELLOW, 0.4), 8, 2, 1.3);
    },
    // A koesister on a saucer: a plump golden-brown oval rolled in white coconut.
    'capetown.koesister': (g) => {
      g.cyl(0, 0, 0, 0.13, 0.15, 0.015, WHITE, 12).cyl(0, 0.015, 0, 0.11, 0.11, 0.004, SKY_BLUE, 12);
      g.push().at(0, 0.05, 0).scale(1.4, 0.75, 1).sphere(0, 0, 0, 0.06, mixHex('#B8743A', YELLOW, 0.2), 8).pop();
      for (let i = 0; i < 7; i++) g.box(-0.05 + rnd(i) * 0.1, 0.085, -0.03 + rnd(i + 5) * 0.06, 0.014, 0.008, 0.01, WHITE);
    },
    // A picnic basket on its side with the lid open, a checked cloth half out of it and one apple left.
    'capetown.picnic': (g) => {
      const wicker = mixHex('#B8874E', YELLOW, 0.25);
      g.box(0, 0, 0, 0.22, 0.12, 0.15, wicker).box(0, 0.12, 0, 0.23, 0.015, 0.16, shiftHex(wicker, -0.06));
      g.push().at(0, 0.16, -0.03).rotZ(0.5).box(0, 0, 0, 0.012, 0.1, 0.012, shiftHex(wicker, -0.1)).pop();
      laid(g, 0.003, PINK, [0.08, 0.05], [0.26, 0.04], [0.28, 0.2], [0.1, 0.22]);
      for (let i = 0; i < 4; i++) laid(g, 0.005, WHITE, [0.1 + i * 0.045, 0.05], [0.12 + i * 0.045, 0.05], [0.14 + i * 0.045, 0.21], [0.12 + i * 0.045, 0.21]);
      g.sphere(-0.15, 0.04, 0.08, 0.04, LIME, 6);
    },
  },
  skyShapes: [
    // Far: a high summer sun, the clear blue, and the mountains inland across the flats.
    { depth: 0, name: 'sun', css: `left:70%;top:8%;width:24vmin;height:24vmin;border-radius:50%;background:radial-gradient(#FFF8E2 22%,rgba(246,231,201,.6) 40%,rgba(246,231,201,0) 70%);opacity:.9` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(SKY2, SKY1, 0.5)},${mixHex(SEA, SKY1, 0.5)} 10vmin,${mixHex(SEA, SKY1, 0.35)});opacity:.75`,
    },
    { depth: 0, name: 'mountains', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:13vmin;background:${MOUNTAINS} 0 100%/90vmin 13vmin repeat-x;opacity:.6` },
    { depth: 1, name: 'hills', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:9vmin;background:${HILLS} 0 100%/70vmin 9vmin repeat-x;opacity:.5` },
    // Mid: fair-weather clouds drifting off the sea.
    { depth: 1, css: `left:12%;top:14%;width:34vmin;height:9vmin;${CLOUD_CSS};opacity:.8`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:58%;top:28%;width:26vmin;height:7vmin;${CLOUD_CSS};opacity:.7`, motion: { kind: 'cross', period: 610 } },
    // Near: the sea haze along the horizon, breathing.
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 3vmin);width:60vmin;height:5vmin;${CLOUD_CSS};opacity:.4`, motion: { kind: 'cross', period: 420 } },
    {
      depth: 2,
      name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:12vmin;background:linear-gradient(rgba(245,247,248,0),rgba(245,247,248,.5),rgba(245,247,248,0))`,
      motion: { kind: 'breathe', period: 22, amount: 0.3 },
    },
    // Front: spray off the surf, low along the foot of the sky, carried a little on the wind.
    {
      depth: 3,
      name: 'spray',
      css: `left:-10%;bottom:calc(${FOOT} - 2vmin);width:120%;height:8vmin;background:linear-gradient(rgba(245,247,248,0),rgba(245,247,248,.5),rgba(245,247,248,0))`,
      motion: [{ kind: 'breathe', period: 16, amount: 0.3 }, { kind: 'sway', period: 44, x: 3 }],
    },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:30%;background:linear-gradient(${SKY0},rgba(62,134,198,0));opacity:.55` },
  ],
  /** The Champion dressed for the surf on the False Bay side: a black wetsuit with a lime stripe and a pink board under one arm. */
  champion(g) {
    const suit = '#23262C';
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.13, 0.46, 0.15, suit).box(s, 0, 0.02, 0.14, 0.05, 0.18, suit);
    g.box(0, 0.46, 0, 0.44, 0.5, 0.26, suit);
    for (const s of [-1, 1]) g.box(s * 0.221, 0.46, 0, 0.004, 0.5, 0.06, LIME);
    g.box(-0.29, 0.52, 0, 0.11, 0.42, 0.13, suit).box(0.29, 0.52, 0, 0.11, 0.42, 0.13, suit);
    g.sphere(0, 1.08, 0, 0.15, mixHex(CLOUD, '#C98E5E', 0.45), 6);
    g.dome(0, 1.14, 0, 0.155, mixHex(YELLOW, BARK, 0.4), 8, 2, 0.7);
    // The board, long and pointed, tucked under the right arm.
    g.push().at(0.4, 0.62, 0).rotX(Math.PI / 2 - 0.15);
    g.box(0, -0.75, 0, 0.3, 1.5, 0.05, PINK).box(0, -0.75, 0.026, 0.03, 1.4, 0.004, WHITE);
    g.pop();
  },
  animate,
};
