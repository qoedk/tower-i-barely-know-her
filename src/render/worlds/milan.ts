import * as THREE from 'three';
import { CROSS, TRAM_LINE, milan as def } from '../../data/worlds/milan';
import type { Palette } from '../../data/types';
import { tasting } from '../../sim/abilities/milan';
import { runwayLevel } from '../../sim/events/milan';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { oldSerpent } from '../bosses/oldSerpent';
import { runawayTram } from '../bosses/runawayTram';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('runawayTram', runawayTram);
registerBoss('oldSerpent', oldSerpent);

/**
 * Milan: white marble and grey paving, red brick, orange trams, green canal water and plane trees. The city is
 * flat; what stands up is kept to the back of the board (the stadium on its podium in the north-west corner, the
 * castle and the park along the north, the tower block on the skyline) and to Her, whose nave lies behind her
 * front where nothing is built. The arcade is drawn as its iron and its glass, so the road under it is never out
 * of sight. Everything here is a tint of the world's six hues.
 */
const C = def.palette.colors;
const MARBLE = C.marble!,
  BRICK = C.brick!,
  TRAM = C.tram!,
  CANAL = C.canal!,
  LEAF = C.leaf!,
  IRON = C.iron!;
const WHITE = shiftHex(MARBLE, 0.04, 0.6);
const ROSE = mixHex(MARBLE, BRICK, 0.1);
const MARBLE_DARK = shiftHex(mixHex(MARBLE, IRON, 0.12), -0.02);
const STONE = mixHex(def.palette.cliff, MARBLE, 0.35);
const STONE_DARK = shiftHex(def.palette.cliff, -0.06);
const CONCRETE = mixHex(def.palette.cliff, MARBLE, 0.6);
const BRICK_DARK = shiftHex(BRICK, -0.07);
const TILE = mixHex(BRICK, TRAM, 0.3);
const GIRDER = shiftHex(mixHex(BRICK, '#D0282A', 0.6), 0, 1.15);
const PLASTER = mixHex(MARBLE, TRAM, 0.34);
const PLASTER_PINK = mixHex(MARBLE, BRICK, 0.36);
const CREAM = mixHex(MARBLE, TRAM, 0.14);
const LEAF_DARK = shiftHex(LEAF, -0.07);
const LEAF_PALE = shiftHex(mixHex(LEAF, TRAM, 0.12), 0.06);
const PITCH = shiftHex(mixHex(LEAF, '#58A858', 0.5), 0.04);
const BARK = mixHex(IRON, BRICK, 0.4);
const BARK_PALE = mixHex(BARK, MARBLE, 0.5);
const PANE = mixHex(IRON, CANAL, 0.3);
const GLASS = mixHex(CANAL, WHITE, 0.66);
/** The arcade's roof glass, seen from below against a pale sky: a stronger tint, drawn thin. */
const ROOF_GLASS = mixHex(CANAL, WHITE, 0.3);
const IRON_GREEN = mixHex(IRON, CANAL, 0.42);
/** The arcade's iron, seen against the sky through its own glass: paler than iron at street level. */
const VAULT = mixHex(IRON_GREEN, MARBLE, 0.3);
const GILT = shiftHex(mixHex(TRAM, '#E8C24A', 0.6), 0.06);
const LIGHT = '#FFF1C4';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** Her is drawn a little larger than life. */
const HER = 1.18;
/** The arcade: where its two vaults cross, how high the iron springs and how high it rises. */
const ARC = { x: 15, z: 6, spring: 0.72, rise: 0.7, arm: 1.5, dome: 0.64 };
/** The stadium: its middle, its half-width and half-depth, and how high its towers stand over the podium. */
const STAD = { x: 2.5, z: 3.5, hx: 1.85, hz: 2.5, top: 1.4 };

/** The stage on the pitch: how far off the middle it stands, and how long its runway is. */
const STAGE_DX = -0.3,
  RUNWAY = 1.55;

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

/** A pointed opening painted on a wall: a tall pane and a triangle over it. */
function lancet(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string): void {
  pane(g, px, at, u, y, w, h, hex);
  const e = at + 0.006,
    top = y + h,
    tip = top + w * 0.9;
  if (px) g.tri(e, top, u + w / 2, e, top, u - w / 2, e, tip, u, hex, true);
  else g.tri(u - w / 2, top, e, u + w / 2, top, e, u, tip, e, hex, true);
}

/** A round-headed opening painted on a wall. */
function arched(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string): void {
  pane(g, px, at, u, y, w, h, hex);
  const e = at + 0.006,
    top = y + h,
    r = w / 2;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI,
      a1 = ((i + 1) / 4) * Math.PI;
    const p0 = [u + Math.cos(a0) * r, top + Math.sin(a0) * r],
      p1 = [u + Math.cos(a1) * r, top + Math.sin(a1) * r];
    if (px) g.tri(e, top, u, e, p1[1]!, p1[0]!, e, p0[1]!, p0[0]!, hex, true);
    else g.tri(u, top, e, p0[0]!, p0[1]!, e, p1[0]!, p1[1]!, e, hex, true);
  }
}

/** A flat convex shape painted on the ground at height `y`, from its corners as [x, z] in either order: it always faces up. */
function laid(g: Geo, y: number, hex: string, ...pts: [number, number][]): void {
  const [a, b, c] = pts as [[number, number], [number, number], [number, number]];
  const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
  const p = up ? pts : [...pts].reverse();
  for (let i = 1; i + 1 < p.length; i++) g.tri(p[0]![0], y, p[0]![1], p[i]![0], y, p[i]![1], p[i + 1]![0], y, p[i + 1]![1], hex, true);
}

/** A plane tree: a pale mottled trunk and a broad, loose crown. */
function plane(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.44 * k, seed % 2 ? BARK_PALE : mixHex(BARK_PALE, BARK, 0.3), 6);
  g.sphere(x, y + 0.7 * k, z, 0.3 * k, seed % 3 ? LEAF : LEAF_DARK, 7);
  g.sphere(x + 0.17 * k, y + 0.58 * k, z + 0.1 * k, 0.21 * k, LEAF_PALE, 6);
  g.sphere(x - 0.15 * k, y + 0.62 * k, z - 0.08 * k, 0.2 * k, LEAF_DARK, 6);
  g.sphere(x + 0.02 * k, y + 0.9 * k, z - 0.04 * k, 0.17 * k, LEAF, 6);
}

/** One of Her spires: a square foot, a collar and a long point. */
function spire(g: Geo, x: number, y: number, z: number, h: number, w = 0.07, hex = WHITE): void {
  g.box(x, y, z, w * 1.5, h * 0.22, w * 1.5, MARBLE_DARK);
  g.box(x, y + h * 0.22, z, w * 1.9, h * 0.04, w * 1.9, WHITE);
  g.pyramid(x, y + h * 0.26, z, w * 1.2, h * 0.74, w * 1.2, hex);
}

/** A street lamp: a dark iron post and a pale globe. */
function streetLamp(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.05, 0.035, 0.06, IRON, 6).cyl(x, y + 0.06, z, 0.018, 0.015, 0.5, IRON, 5);
  g.box(x, y + 0.55, z, 0.2, 0.018, 0.018, IRON);
  for (const s of [-0.09, 0.09]) g.sphere(x + s, y + 0.6, z, 0.045, shiftHex(MARBLE, 0.04), 6);
}

/** A scooter in local space, along x with the front wheel at +x: two small wheels, a leg shield, a seat. */
function scooter(g: Geo, body: string): void {
  for (const wx of [-0.13, 0.13]) g.push().at(wx, 0.06, 0).rotX(Math.PI / 2).cyl(0, -0.02, 0, 0.06, 0.06, 0.04, IRON, 8, IRON).pop();
  g.box(-0.05, 0.07, 0, 0.22, 0.09, 0.09, body).box(-0.08, 0.16, 0, 0.16, 0.03, 0.1, IRON);
  g.push().at(0.11, 0.07, 0).rotZ(0.25).box(0, 0, 0, 0.03, 0.2, 0.11, body).pop();
  g.box(0.14, 0.27, 0, 0.02, 0.02, 0.16, IRON);
}

/** A tram in local space, along z with its front at +z, wheels on y = 0: orange below, cream above, a bow on the roof. */
function tramCar(g: Geo, len = 0.9): void {
  g.box(0, 0.03, 0, 0.26, 0.06, len * 0.86, IRON);
  g.box(0, 0.08, 0, 0.34, 0.17, len, TRAM).box(0, 0.25, 0, 0.33, 0.13, len - 0.02, CREAM).box(0, 0.38, 0, 0.3, 0.035, len - 0.06, shiftHex(TRAM, -0.05));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) g.box(s * 0.166, 0.27, -len / 2 + 0.16 + i * ((len - 0.32) / 3), 0.006, 0.08, 0.13, PANE);
    g.box(0, 0.27, s * (len / 2 + 0.001), 0.2, 0.08, 0.006, PANE);
    g.sphere(0, 0.14, s * (len / 2), 0.03, LIGHT, 5);
  }
  g.box(0, 0.415, 0, 0.012, 0.11, 0.012, IRON).box(0, 0.52, 0, 0.2, 0.012, 0.012, IRON);
}

// ───────────────────────────── the stadium ─────────────────────────────

/** A ramp tower: a concrete drum with the ramp wound round it as a dark band, and a cap for the girder to sit on. */
function drum(g: Geo, x: number, y: number, z: number, r: number, h: number, turns: number): void {
  g.cyl(x, y, z, r, r, h, CONCRETE, 14, STONE);
  const n = Math.round(turns * 14);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    g.push().at(x, y + 0.08 + u * (h - 0.22), z).rotY(u * Math.PI * 2 * turns + 0.4);
    g.box(0, 0, r + 0.012, r * 0.5, 0.06, 0.03, STONE_DARK);
    g.pop();
  }
  g.cyl(x, y + h, z, r + 0.05, r + 0.05, 0.07, STONE, 14, CONCRETE);
}

/**
 * The stadium on its podium: stands rising at the back and the far side, low walls on the two sides that face
 * the camera so that the pitch is seen, a ramp tower at each corner and the great red girders lying across their
 * tops. On the pitch somebody has left a stage up, with a long runway out to a point in the middle of the grass.
 */
function stadium(g: Geo, y: number): void {
  const { x: cx, z: cz, hx, hz, top } = STAD;
  g.box(cx, y, cz, hx * 2, 0.03, hz * 2, CONCRETE);
  // The pitch, mown in bands.
  const px0 = cx - hx + 0.78,
    px1 = cx + hx - 0.2,
    pz0 = cz - hz + 0.78,
    pz1 = cz + hz - 0.2;
  for (let i = 0; i < 8; i++) {
    const a = pz0 + ((pz1 - pz0) * i) / 8,
      b = pz0 + ((pz1 - pz0) * (i + 1)) / 8;
    laid(g, y + 0.034, i % 2 ? PITCH : shiftHex(PITCH, -0.035), [px0, a], [px1, a], [px1, b], [px0, b]);
  }
  // The stands at the back (west) and the far side (north): three steps each, seats in bands of colour.
  const seats = [mixHex(GIRDER, WHITE, 0.25), mixHex(CANAL, WHITE, 0.2), mixHex(TRAM, WHITE, 0.15)];
  for (let s = 0; s < 3; s++) {
    const h = top * (0.86 - s * 0.26),
      o = 0.13 + s * 0.24;
    g.box(cx - hx + o, y, cz, 0.24, h, hz * 2 - 0.1, CONCRETE, false, seats[s]!);
    g.box(cx + 0.3, y, cz - hz + o, hx * 2 - 0.7, h, 0.24, CONCRETE, false, seats[s]!);
  }
  // The two sides that face the camera: a low wall and one row of seats.
  g.box(cx + hx - 0.08, y, cz + 0.2, 0.16, 0.26, hz * 2 - 0.5, CONCRETE, false, seats[1]!);
  g.box(cx + 0.2, y, cz + hz - 0.08, hx * 2 - 0.5, 0.26, 0.16, CONCRETE, false, seats[0]!);
  for (let i = 0; i < 6; i++) {
    pane(g, true, cx + hx, cz - hz + 0.9 + i * 0.72, y + 0.04, 0.3, 0.14, STONE_DARK);
    if (i < 4) pane(g, false, cz + hz, cx - hx + 1 + i * 0.72, y + 0.04, 0.3, 0.14, STONE_DARK);
  }
  // The four corner towers and the girders across them.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) drum(g, cx + sx * (hx - 0.12), y, cz + sz * (hz - 0.12), 0.3, top, 2);
  const gy = y + top + 0.07;
  for (const s of [-1, 1]) {
    // They end flush with one another, so that each corner is a plain square joint and nothing overhangs it.
    g.box(cx + s * (hx - 0.12), gy, cz, 0.14, 0.2, hz * 2 - 0.1, GIRDER, true);
    g.box(cx, gy, cz + s * (hz - 0.12), hx * 2 - 0.1, 0.2, 0.14, GIRDER, true);
  }
  // Lighter trusses over the back two stands, where the roof would hang.
  for (let i = 1; i < 5; i++) g.box(cx - hx + 0.5, gy + 0.03, cz - hz + (i * hz * 2) / 5, 0.8, 0.07, 0.06, GIRDER, true);
  for (let i = 1; i < 4; i++) g.box(cx - hx + 0.5 + (i * hx * 2) / 4, gy + 0.03, cz - hz + 0.5, 0.06, 0.07, 0.8, GIRDER, true);

  // The stage at the far end of the pitch: a dark deck, a blank wall of lamps behind it, two lighting towers. It
  // stands a little off the middle, so that neither it nor its runway lies under a girder as the camera sees them.
  const mx = cx + STAGE_DX,
    sy = y + 0.034,
    sz = pz0 + 0.3,
    deck = shiftHex(IRON, 0.06);
  g.box(mx, sy, sz, 1.36, 0.14, 0.5, deck, false, shiftHex(IRON, 0.14));
  g.box(mx, sy + 0.14, sz - 0.2, 1.1, 0.5, 0.06, IRON);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) pane(g, false, sz - 0.17, mx - 0.4 + i * 0.2, sy + 0.24 + j * 0.18, 0.12, 0.1, mixHex(LIGHT, IRON, 0.35));
  for (const s of [-1, 1]) g.box(mx + s * 0.64, sy + 0.14, sz - 0.16, 0.07, 0.62, 0.07, shiftHex(IRON, 0.1)).box(mx + s * 0.64, sy + 0.76, sz - 0.12, 0.16, 0.06, 0.14, LIGHT);
  // The runway: long, narrow, straight down the pitch, ending in a diamond.
  const rz0 = sz + 0.25,
    rz1 = sz + RUNWAY,
    rx = mx;
  g.box(rx, sy, (rz0 + rz1) / 2, 0.2, 0.1, rz1 - rz0, deck, false, shiftHex(IRON, 0.14));
  g.push().at(rx, sy, rz1 + 0.16).rotY(Math.PI / 4).box(0, 0, 0, 0.36, 0.1, 0.36, deck, false, shiftHex(IRON, 0.14)).pop();
  // Thirteen footlights: six down each side and one at the point.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(rx + s * 0.085, sy + 0.1, rz0 + 0.14 + i * ((rz1 - rz0 - 0.2) / 5), 0.03, 0.015, 0.03, LIGHT);
  g.box(rx, sy + 0.1, rz1 + 0.36, 0.035, 0.015, 0.035, LIGHT);
  // The microphone, on its stand at the point of the runway. It glitters (see `animate`).
  g.cyl(rx, sy + 0.1, rz1 + 0.16, 0.035, 0.03, 0.012, IRON, 6).box(rx, sy + 0.11, rz1 + 0.16, 0.012, 0.22, 0.012, shiftHex(MARBLE, -0.2));
  g.sphere(rx, sy + 0.355, rz1 + 0.16, 0.034, GILT, 6);
}
/** Where the microphone's head is, for its glitter. */
const MIC = { x: STAD.x + STAGE_DX, y: 1.5 + 0.034 + 0.355, z: STAD.z - STAD.hz + 0.78 + 0.3 + RUNWAY + 0.16 };

// ───────────────────────────── the arcade ─────────────────────────────

/** One rib of a barrel vault across an arm of the arcade, as short straight pieces. `alongX`: the arm runs along x. */
function rib(g: Geo, alongX: boolean, at: number, y: number, hex: string, thick = 0.028): void {
  const seg = 8;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI,
      a1 = ((i + 1) / seg) * Math.PI;
    const u0 = Math.cos(a0) * 0.5,
      u1 = Math.cos(a1) * 0.5,
      v0 = Math.sin(a0) * ARC.rise,
      v1 = Math.sin(a1) * ARC.rise;
    const um = (u0 + u1) / 2,
      vm = y + Math.min(v0, v1),
      len = Math.abs(u1 - u0) + 0.01,
      hh = Math.abs(v1 - v0) + thick;
    if (alongX) g.box(at, vm, ARC.z + um, thick, hh, len, hex);
    else g.box(ARC.x + um, vm, at, len, hh, thick, hex);
  }
}

/** The iron of the arcade's roof: ribs over the four arms, a ridge along each, and the ribs of the dome. */
function arcadeIron(g: Geo): void {
  const y = ARC.spring;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const d = s * (0.52 + i * ((ARC.arm - 0.52) / 3));
      rib(g, true, ARC.x + d, y, VAULT);
      rib(g, false, ARC.z + d, y, VAULT);
    }
    const mid = s * (0.5 + (ARC.arm - 0.5) / 2),
      len = ARC.arm - 0.5;
    g.box(ARC.x + mid, y + ARC.rise, ARC.z, len, 0.03, 0.03, VAULT).box(ARC.x, y + ARC.rise, ARC.z + mid, 0.03, 0.03, len, VAULT);
    // The springing line along both sides of each arm.
    for (const t of [-0.5, 0.5]) g.box(ARC.x + mid, y - 0.02, ARC.z + t, len, 0.03, 0.03, VAULT).box(ARC.x + t, y - 0.02, ARC.z + mid, 0.03, 0.03, len, VAULT);
  }
  // The dome: a ring where the vaults meet, eight ribs to a small lantern.
  const r = ARC.dome,
    base = y + ARC.rise - 0.06;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.push().at(ARC.x, base, ARC.z).rotY(a);
    g.box(0, 0, r, r * 0.83, 0.035, 0.035, VAULT);
    for (let k = 0; k < 5; k++) {
      const t0 = (k / 5) * (Math.PI / 2),
        t1 = ((k + 1) / 5) * (Math.PI / 2);
      const z0 = Math.cos(t0) * r,
        z1 = Math.cos(t1) * r,
        y0 = Math.sin(t0) * r * 0.9,
        y1 = Math.sin(t1) * r * 0.9;
      g.box(0, y0, (z0 + z1) / 2, 0.028, y1 - y0 + 0.02, z0 - z1 + 0.02, VAULT);
    }
    g.pop();
  }
  g.cyl(ARC.x, base + r * 0.9, ARC.z, 0.07, 0.05, 0.1, VAULT, 8).cone(ARC.x, base + r * 0.9 + 0.1, ARC.z, 0.07, 0.1, GILT, 8);
}

/**
 * The glass over the arcade, for the live layer: the dome, and of each vault the half that is away from the camera.
 * The near half is left as bare iron, so that whoever walks under the roof is seen against the glass and not through it.
 */
function arcadeGlass(g: Geo): void {
  const y = ARC.spring,
    seg = 6;
  for (const s of [-1, 1])
    for (let i = seg / 2; i < seg; i++) {
      const a0 = (i / seg) * Math.PI,
        a1 = ((i + 1) / seg) * Math.PI;
      const u0 = Math.cos(a0) * 0.5,
        u1 = Math.cos(a1) * 0.5,
        v0 = y + Math.sin(a0) * ARC.rise,
        v1 = y + Math.sin(a1) * ARC.rise;
      const d0 = s * 0.52,
        d1 = s * ARC.arm;
      const hex = i % 2 ? ROOF_GLASS : shiftHex(ROOF_GLASS, 0.06);
      g.quad([ARC.x + d0, v0, ARC.z + u0], [ARC.x + d1, v0, ARC.z + u0], [ARC.x + d1, v1, ARC.z + u1], [ARC.x + d0, v1, ARC.z + u1], hex, true);
      g.quad([ARC.x + d1, v0, ARC.z + u0], [ARC.x + d0, v0, ARC.z + u0], [ARC.x + d0, v1, ARC.z + u1], [ARC.x + d1, v1, ARC.z + u1], hex, true);
      g.quad([ARC.x + u0, v0, ARC.z + d1], [ARC.x + u0, v0, ARC.z + d0], [ARC.x + u1, v1, ARC.z + d0], [ARC.x + u1, v1, ARC.z + d1], hex, true);
      g.quad([ARC.x + u0, v0, ARC.z + d0], [ARC.x + u0, v0, ARC.z + d1], [ARC.x + u1, v1, ARC.z + d1], [ARC.x + u1, v1, ARC.z + d0], hex, true);
    }
  g.dome(ARC.x, y + ARC.rise - 0.06, ARC.z, ARC.dome - 0.02, ROOF_GLASS, 8, 4, 0.9);
}

/** The corners of the arcade: [height, plaster]. The one nearest the camera is only its ground floor, so the cross is seen. */
const CORNERS: [number, string][] = [
  [0.98, CREAM],
  [0.66, PLASTER],
  [0.66, PLASTER],
  [0.2, CREAM],
];

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /**
   * What is laid on the ground: the arcade's mosaic floor, with its medallion under the dome; the pattern of the
   * cathedral square; the stadium's own paving round the foot of the ramp.
   */
  paving(g, _it, _y, pal) {
    const road = MAP.groundRoutes[0]!.points[CROSS.first]!;
    const y = road.y + 0.007;
    const dark = mixHex(pal.path, IRON, 0.32),
      red = mixHex(pal.path, BRICK, 0.55),
      pale = mixHex(pal.path, WHITE, 0.6),
      blue = mixHex(pal.path, CANAL, 0.5);
    // The four arms: a border down each side and lozenges down the middle.
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      for (let k = 1; k <= 2; k++) {
        const cx = ARC.x + dx * k * (k === 2 ? 0.86 : 1),
          cz = ARC.z + dz * k * (k === 2 ? 0.86 : 1),
          half = k === 2 ? 0.36 : 0.5;
        for (const s of [-0.4, 0.4]) {
          const ax = dx ? half : 0.035,
            az = dz ? half : 0.035;
          laid(g, y, dark, [cx + (dz ? s : 0) - ax, cz + (dx ? s : 0) - az], [cx + (dz ? s : 0) + ax, cz + (dx ? s : 0) - az], [cx + (dz ? s : 0) + ax, cz + (dx ? s : 0) + az], [cx + (dz ? s : 0) - ax, cz + (dx ? s : 0) + az]);
        }
        for (const o of k === 2 ? [0] : [-0.25, 0.25]) {
          const lx = cx + dx * o,
            lz = cz + dz * o;
          laid(g, y, k % 2 ? red : blue, [lx - 0.16, lz], [lx, lz - 0.16], [lx + 0.16, lz], [lx, lz + 0.16]);
          laid(g, y + 0.001, pale, [lx - 0.07, lz], [lx, lz - 0.07], [lx + 0.07, lz], [lx, lz + 0.07]);
        }
      }
    // The medallion under the dome: an octagon in rings.
    g.disc(ARC.x, y, ARC.z, 0.47, dark, 8).disc(ARC.x, y + 0.001, ARC.z, 0.42, pale, 8).disc(ARC.x, y + 0.002, ARC.z, 0.33, blue, 8).disc(ARC.x, y + 0.003, ARC.z, 0.22, red, 8);
    g.disc(ARC.x, y + 0.004, ARC.z, 0.12, pale, 8);
    // The cathedral square: long pale bands across the grey, and darker ones the other way.
    const py = groundAt(18, 7) + 0.006,
      band = shiftHex(pal.ground, 0.045),
      line = shiftHex(pal.ground, -0.06);
    for (const z of [7, 8]) laid(g, py, band, [16.6, z - 0.04], [20.4, z - 0.04], [20.4, z + 0.04], [16.6, z + 0.04]);
    for (const x of [17.5, 18.5, 20.5]) laid(g, py, line, [x - 0.025, 6.6], [x + 0.025, 6.6], [x + 0.025, 8.4], [x - 0.025, 8.4]);
    // Her steps, down to the square.
    const hy = MAP.monument.y;
    for (let i = 0; i < 3; i++) g.box(19, hy - 0.5 + i * 0.16, 4.5 + (2 - i) * 0.07 + 0.035, 2.9, 0.17, 0.07, i % 2 ? WHITE : MARBLE);
  },

  /** The canal's walls: a stone kerb along the top, a dark line of weed at the water, and an iron rail. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x,
          water = n!.y + WATER_Y;
        pane(g, px, at, u, t.y - 0.05, 1, 0.05, WHITE, 0.004);
        pane(g, px, at, u, water, 1, 0.045, shiftHex(def.palette.waterDeep, -0.08), 0.004);
        if (t.type === 'PATH' || t.type === 'ENTRANCE') continue;
        for (const o of [-0.5, 0]) g.box(px ? at - 0.04 : u + o, t.y, px ? u + o : at - 0.04, 0.02, 0.12, 0.02, IRON);
        g.box(px ? at - 0.04 : u, t.y + 0.11, px ? u : at - 0.04, px ? 0.02 : 1, 0.015, px ? 1 : 0.02, IRON);
      }
    }
  },

  /** The tram's rails past the cathedral square, set flush in the paving, and the wire's poles. */
  rails(g) {
    const { x, from, to } = TRAM_LINE;
    const y = groundAt(x, from) + 0.006;
    for (const s of [-0.13, 0.13]) laid(g, y, STONE_DARK, [x + s - 0.02, from - 0.5], [x + s + 0.02, from - 0.5], [x + s + 0.02, to + 0.5], [x + s - 0.02, to + 0.5]);
    for (let z = from; z <= to; z++) for (const o of [-0.25, 0.25]) laid(g, y - 0.001, mixHex(def.palette.ground, IRON, 0.12), [x - 0.2, z + o - 0.03], [x + 0.2, z + o - 0.03], [x + 0.2, z + o + 0.03], [x - 0.2, z + o + 0.03]);
  },

  /** The barges moored in the canal: long, low and flat, with a tarpaulin over the hold. */
  barges(g) {
    (def.map.reefs ?? []).forEach(([x, z], i) => {
      g.push().at(x, WATER_Y, z);
      g.box(0, -0.05, 0, 0.92, 0.17, 0.4, IRON, true, BARK_PALE).box(0, 0.12, 0, 0.56, 0.07, 0.3, i % 2 ? mixHex(CANAL, IRON, 0.4) : mixHex(BRICK, IRON, 0.3));
      g.box(-0.38, 0.12, 0, 0.1, 0.12, 0.2, BARK_PALE).box(-0.38, 0.24, 0, 0.13, 0.02, 0.24, WHITE);
      g.pop();
      for (const dx of [-0.36, 0.36]) g.cyl(x + dx, WATER_Y - 0.05, z - 0.42, 0.03, 0.025, 0.3, BARK, 5, WHITE);
    });
  },

  stadium(g, _it, y) {
    stadium(g, y);
  },

  /**
   * The ramp tower the road winds round: the stadium's corner tower again, and taller, standing on the ground
   * with the road climbing three sides of it; a red girder runs from its cap back to the stadium's roof.
   */
  rampTower(g, it, y) {
    const top = 1.5 + STAD.top;
    drum(g, it.x, y, it.z, 0.4, top - y, 3);
    const sx = STAD.x + STAD.hx - 0.12,
      sz = STAD.z + STAD.hz - 0.12;
    g.box((sx + it.x) / 2, top + 0.07, (sz + it.z) / 2 - 0.05, 0.14, 0.2, it.z - sz + 0.3, GIRDER, true);
  },

  /** The gate to the stands: three turnstiles under a flat canopy. */
  turnstile(g, it, y) {
    const { x, z } = it;
    for (const dx of [-0.28, 0, 0.28]) {
      g.box(x + dx, y, z, 0.05, 0.24, 0.3, STONE_DARK);
      g.box(x + dx + 0.12, y + 0.14, z, 0.2, 0.02, 0.02, IRON);
    }
    for (const dx of [-0.4, 0.4]) g.box(x + dx, y, z - 0.1, 0.04, 0.46, 0.04, IRON);
    g.box(x, y + 0.46, z - 0.02, 0.96, 0.04, 0.5, GIRDER);
  },

  /** A floodlight mast: a lattice post and a rack of lamps tilted at the pitch. */
  floodlight(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.05, 0.03, 1.1, STONE_DARK, 5);
    g.push().at(x, y + 1.1, z).rotY(-Math.PI / 4).rotX(-0.35);
    g.box(0, 0, 0, 0.42, 0.24, 0.05, IRON);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.box(-0.13 + i * 0.13, 0.04 + j * 0.1, 0.03, 0.08, 0.07, 0.012, LIGHT);
    g.pop();
  },

  /** A kiosk by the stadium: scarves and a striped awning. */
  kiosk(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z, 0.5, 0.36, 0.4, IRON_GREEN).box(x, y + 0.36, z, 0.62, 0.04, 0.52, WHITE);
    for (let i = 0; i < 5; i++) g.box(x - 0.24 + i * 0.12, y + 0.4, z + 0.05, 0.12, 0.012, 0.6, i % 2 ? WHITE : GIRDER);
    pane(g, false, z + 0.2, x, y + 0.16, 0.36, 0.14, PANE);
    for (let i = 0; i < 4; i++) g.box(x - 0.15 + i * 0.1, y + 0.22, z + 0.215, 0.05, 0.1, 0.01, [GIRDER, CANAL, TRAM, WHITE][i]!);
  },

  plane(g, it, y) {
    plane(g, it.x, y, it.z, it.scale, Math.round(it.x * 3 + it.z * 7));
  },

  hedge(g, it, y) {
    g.box(it.x, y, it.z, 0.8, 0.2, 0.34, LEAF_DARK, false, LEAF);
    g.sphere(it.x - 0.24, y + 0.26, it.z, 0.13, LEAF, 6).sphere(it.x + 0.22, y + 0.26, it.z, 0.12, LEAF_PALE, 6);
  },

  /** Scooters parked in a row, as close together as they will go. */
  scooters(g, it, y) {
    const paint = [TRAM, WHITE, CANAL, BRICK];
    for (let i = 0; i < 4; i++) {
      g.push().at(it.x - 0.3 + i * 0.2, y, it.z + (rnd(i + it.x) - 0.5) * 0.06).rotY(Math.PI / 2 + 0.3 + (rnd(i * 3 + it.z) - 0.5) * 0.3);
      scooter(g, paint[(i + Math.round(it.x)) % paint.length]!);
      g.pop();
    }
  },

  /**
   * The castle: a square of red-brick curtain wall with forked battlements, a round tower of grey stone at each
   * of the two corners that face the town, and over the gate the tall tower in three tiers that the city knows it
   * by. The court inside is a lawn, with the old keep at the back.
   */
  castle(g, it, y) {
    const { x, z } = it,
      hw = 1.75,
      hd = 1.26,
      h = 0.72;
    g.box(x, y, z, hw * 2 - 0.3, 0.02, hd * 2 - 0.3, LEAF_PALE);
    // The keep at the back of the court.
    g.box(x - 0.5, y, z - 0.62, 1.5, 0.9, 0.7, BRICK).box(x - 0.5, y + 0.9, z - 0.62, 1.56, 0.04, 0.76, STONE);
    g.box(x - 1.1, y + 0.94, z - 0.62, 0.36, 0.34, 0.5, BRICK_DARK).pyramid(x - 1.1, y + 1.28, z - 0.62, 0.42, 0.18, 0.56, TILE);
    for (let i = 0; i < 5; i++) pane(g, false, z - 0.27, x - 1.05 + i * 0.28, y + 0.5, 0.08, 0.16, PANE);
    // The curtain walls, with their battlements.
    const wall = (wx: number, wz: number, w: number, d: number): void => {
      g.box(wx, y, wz, w, h, d, BRICK, false, BRICK_DARK);
      g.box(wx, y, wz, w + 0.02, 0.1, d + 0.02, STONE_DARK);
      const along = w > d,
        n = Math.round((along ? w : d) / 0.2);
      for (let i = 0; i < n; i++) {
        const u = -(along ? w : d) / 2 + (i + 0.5) * ((along ? w : d) / n);
        if (i % 2 === 0) g.box(wx + (along ? u : 0), y + h, wz + (along ? 0 : u), along ? 0.1 : w, 0.09, along ? d : 0.1, BRICK);
      }
    };
    wall(x, z - hd, hw * 2, 0.16);
    wall(x - hw, z, 0.16, hd * 2);
    wall(x + hw, z, 0.16, hd * 2);
    wall(x, z + hd, hw * 2, 0.16);
    for (let i = 0; i < 6; i++) {
      pane(g, true, x + hw + 0.08, z - 0.95 + i * 0.38, y + 0.34, 0.07, 0.15, PANE);
      if (i !== 2 && i !== 3) pane(g, false, z + hd + 0.08, x - 1.2 + i * 0.48, y + 0.34, 0.07, 0.15, PANE);
    }
    // The round towers: grey stone, cut in blocks, flat on top.
    for (const s of [-1, 1]) {
      const tx = x + s * hw,
        tz = z + hd;
      g.cyl(tx, y, tz, 0.36, 0.34, 1.22, STONE, 12, STONE_DARK);
      for (let k = 1; k < 5; k++) g.cyl(tx, y + k * 0.24, tz, 0.35, 0.35, 0.012, STONE_DARK, 12);
      g.cyl(tx, y + 1.22, tz, 0.38, 0.38, 0.08, STONE_DARK, 12, STONE);
    }
    // The gate tower: three tiers of brick, each smaller than the one below, and a little lantern with a point.
    const gx = x,
      gz = z + hd;
    g.box(gx, y, gz, 0.66, 1.24, 0.5, BRICK).box(gx, y + 1.24, gz, 0.76, 0.06, 0.6, STONE);
    for (let i = 0; i < 4; i++) g.box(gx - 0.3 + i * 0.2, y + 1.3, gz + 0.26, 0.1, 0.08, 0.06, BRICK);
    arched(g, false, gz + 0.25, gx, y, 0.26, 0.34, IRON);
    g.push().at(gx, y + 0.86, gz + 0.258).rotX(Math.PI / 2).cyl(0, 0, 0, 0.1, 0.1, 0.01, WHITE, 10, WHITE).pop();
    g.box(gx, y + 1.3, gz, 0.46, 0.5, 0.36, BRICK).box(gx, y + 1.8, gz, 0.54, 0.05, 0.44, STONE);
    pane(g, false, gz + 0.18, gx, y + 1.42, 0.12, 0.2, PANE);
    pane(g, true, gx + 0.23, gz, y + 1.42, 0.12, 0.2, PANE);
    g.box(gx, y + 1.85, gz, 0.3, 0.34, 0.26, BRICK).box(gx, y + 2.19, gz, 0.36, 0.04, 0.32, STONE);
    g.cyl(gx, y + 2.23, gz, 0.1, 0.1, 0.16, STONE, 8).cone(gx, y + 2.39, gz, 0.13, 0.26, IRON_GREEN, 8);
  },

  /** The fountain before the castle: a wide round basin and a low white jet. */
  fountain(g, it, y) {
    const { x, z } = it;
    g.cyl(x, y, z, 0.42, 0.4, 0.1, STONE, 14, STONE_DARK);
    g.cyl(x, y + 0.085, z, 0.35, 0.35, 0.02, def.palette.water, 14, shiftHex(def.palette.water, 0.08));
    g.cyl(x, y + 0.1, z, 0.1, 0.08, 0.1, WHITE, 8).cone(x, y + 0.2, z, 0.05, 0.22, shiftHex(GLASS, 0.06), 6);
  },

  /**
   * The tower block with trees on its balconies: a tall dark slab, white balconies sticking out of it at odd
   * places, and something green on every one. Its shorter twin stands beside it.
   */
  bosco(g, it, y) {
    const { x, z } = it,
      h = it.n ? 1.75 : 2.5,
      w = 0.56;
    g.box(x, y, z, w, h, w, mixHex(IRON, MARBLE, 0.32), false, STONE);
    const floors = Math.floor(h / 0.2);
    for (let f = 1; f < floors; f++) {
      const fy = y + f * 0.2;
      pane(g, true, x + w / 2, z, fy + 0.04, w - 0.06, 0.07, PANE);
      pane(g, false, z + w / 2, x, fy + 0.04, w - 0.06, 0.07, PANE);
      const a = (rnd(f * 3 + x) - 0.5) * 0.3,
        b = (rnd(f * 5 + x + 9) - 0.5) * 0.3;
      g.box(x + w / 2 + 0.07, fy, z + a, 0.14, 0.035, 0.26, WHITE);
      g.sphere(x + w / 2 + 0.08, fy + 0.1, z + a + (f % 2 ? 0.05 : -0.05), 0.075, f % 3 ? LEAF : LEAF_PALE, 5);
      g.box(x + b, fy, z + w / 2 + 0.07, 0.26, 0.035, 0.14, WHITE);
      g.sphere(x + b + (f % 2 ? -0.05 : 0.05), fy + 0.1, z + w / 2 + 0.08, 0.075, f % 3 === 1 ? LEAF_DARK : LEAF, 5);
    }
    g.sphere(x - 0.1, y + h + 0.06, z + 0.1, 0.1, LEAF, 5).sphere(x + 0.12, y + h + 0.05, z - 0.08, 0.08, LEAF_DARK, 5);
  },

  /** A town house of the centre: plaster, a stone ground floor, shutters and a tile roof. `n` picks which. */
  palazzo(g, it, y) {
    const { x, z } = it,
      v = it.n ?? 0,
      h = [0.5, 0.42, 0.56][v % 3]!,
      wall = [PLASTER, PLASTER_PINK, CREAM][v % 3]!;
    g.box(x, y, z, 0.84, h, 0.9, wall).box(x, y, z, 0.86, 0.14, 0.92, STONE);
    g.pyramid(x, y + h, z, 0.92, 0.14, 0.98, v % 2 ? TILE : shiftHex(TILE, -0.05));
    for (let i = 0; i < 3; i++) {
      pane(g, true, x + 0.42, z - 0.28 + i * 0.28, y + h - 0.22, 0.1, 0.14, i === 1 ? LEAF_DARK : PANE);
      pane(g, false, z + 0.45, x - 0.26 + i * 0.26, y + h - 0.22, 0.1, 0.14, i === 1 ? PANE : LEAF_DARK);
    }
  },

  lamp(g, it, y) {
    streetLamp(g, it.x, y, it.z);
  },

  /**
   * One corner of the arcade: a block of the palace it runs through, with tall round-headed shop fronts on the
   * two sides that face the vaults. The first of the four also carries the iron of the whole roof.
   */
  arcade(g, it, y) {
    const { x, z } = it,
      v = it.n ?? 0,
      [h, wall] = CORNERS[v]!,
      w = 0.86;
    g.box(x, y, z, w, h, w, wall).box(x, y, z, w + 0.012, 0.1, w + 0.012, STONE);
    g.box(x, y + h, z, w + 0.04, 0.035, w + 0.04, WHITE);
    const sx = Math.sign(ARC.x - x),
      sz = Math.sign(ARC.z - z);
    if (v < 3) {
      // Shop fronts on the faces the camera sees.
      for (const u of [-0.2, 0.2]) {
        arched(g, true, x + w / 2, z + u, y + 0.1, 0.2, Math.min(0.32, h - 0.3), PANE);
        arched(g, false, z + w / 2, x + u, y + 0.1, 0.2, Math.min(0.32, h - 0.3), PANE);
      }
      if (h > 0.8)
        for (const u of [-0.2, 0.2]) {
          pane(g, true, x + w / 2, z + u, y + 0.64, 0.1, 0.16, PANE);
          pane(g, false, z + w / 2, x + u, y + 0.64, 0.1, 0.16, PANE);
        }
    } else {
      // The corner nearest the camera: the shop floor only, and four slim iron columns up to the springing.
      for (const [dx, dz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36]] as const) g.cyl(x + dx, y + h, z + dz, 0.025, 0.02, ARC.spring - h, IRON_GREEN, 5);
      g.cyl(x + 0.1, y + h + 0.035, z + 0.1, 0.1, 0.1, 0.05, STONE, 8, LEAF_DARK).sphere(x + 0.1, y + h + 0.17, z + 0.1, 0.1, LEAF, 6);
    }
    // An iron post from each lower corner up to where the vault springs.
    if (v === 1 || v === 2) g.cyl(x + sx * 0.36, y + h, z + sz * 0.36, 0.025, 0.02, ARC.spring - h, IRON_GREEN, 5);
    if (v === 0) arcadeIron(g);
  },

  /** Café tables: round tops, two chairs each, and one umbrella. */
  tables(g, it, y) {
    const { x, z } = it;
    for (const [dx, dz] of [[-0.24, -0.16], [0.2, 0.2], [0.26, -0.26]] as const) {
      g.cyl(x + dx, y, z + dz, 0.015, 0.015, 0.15, IRON, 5).cyl(x + dx, y + 0.15, z + dz, 0.1, 0.1, 0.015, WHITE, 8);
      g.box(x + dx - 0.14, y, z + dz, 0.06, 0.1, 0.06, BRICK).box(x + dx + 0.03, y, z + dz + 0.14, 0.06, 0.1, 0.06, BRICK);
    }
    g.cyl(x - 0.24, y, z - 0.16, 0.012, 0.012, 0.42, IRON, 5).cone(x - 0.24, y + 0.36, z - 0.16, 0.26, 0.1, TRAM, 8);
  },

  /** Pigeons, where pigeons are: a dozen on the square, all facing different ways. */
  pigeons(g, it, y) {
    const grey = mixHex(IRON, MARBLE, 0.55);
    for (let i = 0; i < 11; i++) {
      const px = it.x + (rnd(i + 2) - 0.5) * 0.8,
        pz = it.z + (rnd(i * 5 + 1) - 0.5) * 0.8;
      g.push().at(px, y, pz).rotY(rnd(i * 9) * 6.3);
      g.box(0, 0.015, 0, 0.07, 0.04, 0.04, i % 4 ? grey : WHITE).box(0.04, 0.045, 0, 0.03, 0.03, 0.03, i % 4 ? shiftHex(grey, -0.08) : WHITE);
      g.pop();
    }
  },

  /** The tram stop: a glass shelter with a bench in it. */
  stop(g, it, y) {
    const { x, z } = it;
    for (const dz of [-0.3, 0.3]) g.box(x - 0.12, y, z + dz, 0.03, 0.4, 0.03, IRON);
    g.box(x - 0.12, y + 0.4, z, 0.3, 0.025, 0.74, IRON_GREEN).box(x - 0.24, y + 0.08, z, 0.012, 0.3, 0.6, GLASS);
    g.box(x - 0.14, y + 0.1, z, 0.1, 0.02, 0.44, BARK_PALE);
    g.box(x + 0.26, y, z - 0.3, 0.03, 0.46, 0.03, IRON).box(x + 0.26, y + 0.4, z - 0.3, 0.012, 0.12, 0.14, TRAM);
  },

  /**
   * A house of the canal side: plaster in a warm colour, green shutters, a tile roof, and along the whole front
   * the long iron balcony that every flat opens onto.
   */
  ringhiera(g, it, y) {
    const { x, z } = it,
      v = it.n ?? 0,
      h = [0.74, 0.62, 0.8, 0.66][v % 4]!,
      wall = [PLASTER, PLASTER_PINK, CREAM, mixHex(PLASTER, BRICK, 0.25)][v % 4]!,
      d = 0.6,
      fz = z + d / 2;
    g.box(x, y, z, 0.96, h, d, wall).box(x, y, z, 0.97, 0.08, d + 0.01, STONE_DARK);
    g.roof(x, y + h, z, 0.98, 0.2, d + 0.1, v % 2 ? TILE : shiftHex(TILE, -0.05));
    const floors = h > 0.7 ? 2 : 1;
    for (let f = 0; f <= floors; f++) {
      const fy = y + 0.1 + f * 0.27;
      if (fy + 0.16 > y + h) break;
      for (const u of [-0.3, 0, 0.3]) pane(g, false, fz, x + u, fy, 0.1, 0.16, f === 0 && u === 0 ? IRON : u ? LEAF_DARK : PANE);
      if (f > 0) g.box(x, fy - 0.03, fz + 0.05, 0.96, 0.015, 0.1, STONE).box(x, fy + 0.06, fz + 0.095, 0.96, 0.012, 0.012, IRON);
    }
    pane(g, true, x + 0.48, z, y + 0.36, 0.1, 0.16, LEAF_DARK);
  },

  crates(g, it, y) {
    g.push().at(it.x, y, it.z);
    g.box(-0.16, 0, -0.08, 0.28, 0.22, 0.28, BARK_PALE).box(-0.16, 0.22, -0.08, 0.2, 0.15, 0.2, shiftHex(BARK_PALE, 0.06));
    g.box(0.2, 0, -0.14, 0.22, 0.18, 0.22, BARK);
    g.cyl(0.18, 0, 0.2, 0.1, 0.1, 0.2, BARK, 8, BARK_PALE);
    g.pop();
  },
};

// ───────────────────────────── the bridges ─────────────────────────────

/**
 * The stadium's high walk is a concrete deck on two red girders, with slim concrete legs on the tiles that are
 * not road; the footbridge over the canal is dark iron with a plank floor on a shallow arch. Both are bare and a
 * full tile wide, like the road, and open underneath.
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
  const iron = span.style === 'iron';
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.07, 0, 1, 0.07, 1, iron ? IRON_GREEN : CONCRETE, iron ? mixHex(pal.path, BARK_PALE, 0.4) : pal.path);
  const under = first.y - 0.07,
    start = u0 - dir * 0.5;
  if (iron) {
    // A shallow arch of iron under each edge, with thin hangers, and a rail no higher than a kerb.
    const segs = 8 * n;
    for (const sd of [-0.46, 0.46]) {
      for (let k = 0; k < segs; k++) {
        const v = (k + 0.5) / segs,
          drop = 0.26 * (2 * v - 1) ** 2;
        put(start + dir * v * n, under - 0.05 - drop, sd, n / segs + 0.01, 0.05, 0.05, IRON);
        if (k % 3 === 1 && drop > 0.03) put(start + dir * v * n, under - drop, sd, 0.025, drop, 0.03, IRON);
      }
      put((u0 + u1) / 2, first.y, sd + Math.sign(sd) * 0.02, n, 0.07, 0.025, IRON);
    }
    return;
  }
  for (const sd of [-0.4, 0.4]) put((u0 + u1) / 2, under - 0.16, sd, n + 0.1, 0.16, 0.1, GIRDER);
  for (const t of span.tiles) {
    if (t.under === 'PATH' || t.under === 'ENTRANCE' || t.under === 'WATER' || t.under === 'VOID') continue;
    for (const sd of [-0.36, 0.36]) put(ax ? t.x : t.z, t.ground, sd, 0.12, under - t.ground - 0.16, 0.12, CONCRETE);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/** How high the front's sloping edge stands at `u` across it: a wide low gable, highest in the middle. */
const frontAt = (u: number): number => 0.86 + (1 - Math.abs(u) / 1.35) * 1.08;

/**
 * Her: the cathedral. A long body of white marble in three steps (outer aisles, inner aisles, nave), tall pointed
 * windows between buttresses down its side, and at its west end the wide front: five doors, a low stepped gable
 * and six buttresses that run up through it and end in spires. Over the whole roof the forest: a spire on every
 * buttress and at every step, and over the crossing the octagon with the tallest of them all, ending in a gilt
 * point. Architecture only: there is no figure on any of it. Her front is turned to the square and the road.
 */
function monument(g: Geo): void {
  g.push().scale(HER);
  const zf = 0.4,
    zb = -3.1,
    len = zf - zb,
    zc = (zf + zb) / 2;
  g.box(0, 0, zc, 2.84, 0.07, len + 0.14, WHITE);
  // The body, in three steps.
  g.box(0, 0.07, zc, 2.6, 0.78, len, MARBLE, false, MARBLE_DARK);
  g.box(0, 0.85, zc, 1.78, 0.36, len - 0.06, MARBLE, false, MARBLE_DARK);
  g.box(0, 1.21, zc, 0.94, 0.3, len - 0.12, ROSE);
  g.push().at(0, 1.51, zc).rotY(Math.PI / 2).roof(0, 0, 0, len - 0.12, 0.2, 0.98, MARBLE_DARK).pop();
  // The east end, many-sided.
  g.cyl(0, 0.07, zb, 0.88, 0.88, 0.78, MARBLE, 8, MARBLE_DARK);
  // Down the side: tall pointed windows between buttresses, a band of small ones above, a parapet of points.
  const bays = 8;
  for (let i = 0; i < bays; i++) {
    const u = zb + 0.25 + ((i + 0.5) * (len - 0.5)) / bays;
    lancet(g, true, 1.3, u, 0.24, 0.13, 0.36, PANE);
    lancet(g, true, 0.89, u, 0.92, 0.09, 0.14, PANE);
    lancet(g, true, 0.47, u, 1.27, 0.07, 0.1, PANE);
  }
  for (let i = 0; i <= bays; i++) {
    const u = zb + 0.25 + (i * (len - 0.5)) / bays;
    for (const s of [-1, 1]) {
      g.box(s * 1.32, 0.07, u, 0.09, 0.82, 0.08, WHITE);
      spire(g, s * 1.3, 0.85, u, 0.52 + (i % 2) * 0.08);
      spire(g, s * 0.89, 1.21, u, 0.46 + ((i + 1) % 2) * 0.07, 0.06);
      if (i % 2 === 0) spire(g, s * 0.47, 1.51, u, 0.38, 0.05);
    }
    if (i % 2) spire(g, 0, 1.7, u, 0.34, 0.05);
  }
  // Round the east end.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i / 4) * Math.PI;
    spire(g, Math.cos(a) * 0.86, 0.85, zb + Math.sin(a) * 0.86, 0.5, 0.06);
  }
  // The octagon over the crossing and the great spire.
  const tz = zb + 0.95;
  g.cyl(0, 1.51, tz, 0.36, 0.34, 0.5, WHITE, 8, MARBLE_DARK);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    spire(g, Math.cos(a) * 0.36, 1.95, tz + Math.sin(a) * 0.36, 0.56, 0.05);
    g.push().at(0, 1.56, tz).rotY(a).box(0, 0, 0.35, 0.07, 0.2, 0.012, PANE).pop();
  }
  g.cyl(0, 2.01, tz, 0.3, 0.13, 0.5, MARBLE, 8).cyl(0, 2.51, tz, 0.15, 0.15, 0.04, WHITE, 8);
  g.cyl(0, 2.55, tz, 0.1, 0.035, 0.86, WHITE, 8);
  for (let k = 0; k < 3; k++) g.cyl(0, 2.7 + k * 0.22, tz, 0.11 - k * 0.022, 0.11 - k * 0.022, 0.025, MARBLE_DARK, 8);
  g.cone(0, 3.41, tz, 0.035, 0.2, GILT, 6).sphere(0, 3.62, tz, 0.03, GILT, 6);

  // The front: one wide gable, drawn on both faces so that it is solid from wherever it is seen.
  const zq = zf + 0.05;
  const outline: [number, number][] = [[-1.35, 0.07], [1.35, 0.07], [1.35, frontAt(1.35)], [0, frontAt(0)], [-1.35, frontAt(1.35)]];
  for (let i = 1; i + 1 < outline.length; i++) {
    const [a, b, c2] = [outline[0]!, outline[i]!, outline[i + 1]!];
    g.tri(a[0], a[1], zq, b[0], b[1], zq, c2[0], c2[1], zq, WHITE);
    g.tri(a[0], a[1], zf - 0.02, c2[0], c2[1], zf - 0.02, b[0], b[1], zf - 0.02, MARBLE_DARK);
  }
  // Six buttresses run up through it, each ending in a spire above the gable's edge.
  const posts = [-1.3, -0.78, -0.26, 0.26, 0.78, 1.3];
  for (const u of posts) {
    const top = frontAt(Math.abs(u)) + 0.06;
    g.box(u, 0.07, zq + 0.02, 0.1, top - 0.07, 0.1, MARBLE);
    spire(g, u, top, zq + 0.02, 0.42 + (1.3 - Math.abs(u)) * 0.14, 0.06);
  }
  // Five doors, with a window over each, and one tall window in the middle under the gable.
  for (let i = 0; i < 5; i++) {
    const u = -1.04 + i * 0.52,
      mid = i === 2;
    arched(g, false, zq, u, 0.07, mid ? 0.26 : 0.2, mid ? 0.36 : 0.26, mixHex(BARK, IRON, 0.5));
    pane(g, false, zq, u, mid ? 0.62 : 0.5, mid ? 0.3 : 0.24, 0.025, MARBLE_DARK);
    lancet(g, false, zq, u, mid ? 0.74 : 0.6, 0.11, mid ? 0.2 : 0.14, PANE);
  }
  lancet(g, false, zq, 0, 1.2, 0.16, 0.26, PANE);
  for (const s of [-1, 1]) lancet(g, false, zq, s * 0.52, 0.98, 0.1, 0.14, PANE);
  // Fine horizontal courses in the marble.
  for (const [yy, w] of [[0.46, 2.6], [0.9, 2.5]] as const) pane(g, false, zq, 0, yy, w, 0.012, MARBLE_DARK, 0.008);
  g.pop();
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 10vmin)`;
const SKY1 = def.palette.sky[1]!;
const HAZE = mixHex(SKY1, CANAL, 0.2);
const FAR = mixHex(SKY1, IRON, 0.24);
const FARTHER = mixHex(SKY1, IRON, 0.12);
/** The mountains north of the plain, seen on a clear day: one long toothed ridge with snow along its top. */
const ALPS = svgUrl(
  `<path d='M0,60 V44 L18,36 L30,41 L46,24 L58,33 L72,18 L84,30 L98,22 L112,35 L126,14 L140,29 L156,20 L170,34 L186,26 L200,38 L216,23 L230,34 L246,28 L262,40 L280,31 L300,42 L320,36 L340,44 V60 Z' fill='${FARTHER}'/>` +
    `<path d='M46,24 L52,29 L44,31 L40,30 Z M72,18 L79,26 L70,25 L66,26 Z M126,14 L134,24 L125,22 L119,24 Z M156,20 L162,27 L154,26 L150,27 Z M216,23 L222,29 L214,28 L210,30 Z M98,22 L104,28 L96,27 L93,28 Z' fill='${WHITE}'/>`,
  340,
  60,
);
/**
 * The city's own skyline, one flat tone: long roofs, a tall tower that widens at the top, a glass point, a pair of
 * slabs, chimneys and cranes.
 */
const SKYLINE = svgUrl(
  `<g fill='${FAR}'><path d='M0,60 V47 H16 V43 H30 V48 H44 V41 H56 V47 H66 V60 Z'/>` +
    // the tower that is wider at the top than at the foot
    `<path d='M66,60 V46 H74 V26 H71 V14 H89 V26 H86 V46 H96 V60 Z'/>` +
    `<path d='M96,60 V45 H110 V42 H126 V47 H138 V60 Z'/>` +
    // the glass point
    `<path d='M138,60 V44 H146 V16 L152,4 L158,16 V44 H166 V60 Z'/>` +
    `<path d='M166,60 V46 H182 V42 H196 V47 H206 V60 Z'/>` +
    // a pair of slabs
    `<path d='M206,60 V20 H218 V60 Z M222,60 V28 H232 V60 Z'/>` +
    `<path d='M232,60 V45 H248 V41 H262 V47 H276 V60 Z'/>` +
    // a crane and a chimney
    `<path d='M276,60 V44 H282 V22 H280 V20 H300 V22 H284 V44 H292 V60 Z M304,60 V30 H309 V60 Z'/><path d='M309,60 V47 H326 V43 H340 V60 Z'/></g>`,
  340,
  60,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,${WHITE},rgba(244,240,232,0))`;
/** A pigeon a long way off: two shallow strokes. */
const BIRD = svgUrl(`<path d='M2,10 C8,3 14,4 18,9 C22,4 28,3 34,10' fill='none' stroke='${mixHex(IRON, def.palette.sky[0]!, 0.5)}' stroke-width='2' stroke-linecap='round'/>`, 36, 14);

// ───────────────────────────── live decoration ─────────────────────────────

/** Seconds for the tram to go from one end of its line to the other, stops included. */
const TRAM_TRIP = 26;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const dummy = new THREE.Object3D();
  const mat = flatMaterial();

  // The glass over the arcade: thin enough that whoever walks under it is plainly seen.
  const gg = new Geo();
  arcadeGlass(gg);
  const glass = new THREE.Mesh(gg.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  glass.name = 'arcadeGlass';
  glass.renderOrder = 3;
  group.add(glass);

  // The orange tram, up and down its line past the square.
  const tg = new Geo();
  tramCar(tg);
  const tram = new THREE.Mesh(tg.build(), mat);
  tram.name = 'tram';
  const tramY = ctx.groundY(TRAM_LINE.x, TRAM_LINE.from);
  group.add(tram);

  // The runway lights: one at each edge of every tile of the road, lit while the show is on. A shape that is
  // there or is not, so the show is never told by colour alone.
  const road = map.groundRoutes[0]!;
  const spots: [number, number, number][] = [];
  road.points.forEach((p, i) => {
    const a = road.points[Math.max(0, i - 1)]!,
      b = road.points[Math.min(road.points.length - 1, i + 1)]!;
    const dx = Math.abs(b.x - a.x) >= Math.abs(b.z - a.z) ? 0 : 1,
      dz = 1 - dx;
    // On a corner the two lights sit on the diagonal.
    const turn = a.x !== b.x && a.z !== b.z;
    for (const s of [-0.44, 0.44]) spots.push([p.x + (turn ? s * 0.7 : dx * s), p.y + 0.02, p.z + (turn ? s * 0.7 * Math.sign((b.x - a.x) * (b.z - a.z)) : dz * s)]);
  });
  const lg = new Geo();
  lg.disc(0, 0.002, 0, 0.18, TRAM, 10, 0.12).box(0, 0, 0, 0.1, 0.07, 0.1, IRON, false, LIGHT);
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const lights = new THREE.InstancedMesh(lg.build(), lightMat, spots.length);
  lights.frustumCulled = false;
  lights.name = 'runwayLights';
  spots.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lights.setMatrixAt(i, dummy.matrix);
  });
  lights.visible = false;
  group.add(lights);

  // The microphone's glitter: a small star that turns slowly at the point of the runway.
  const sg = new Geo();
  for (let i = 0; i < 4; i++) sg.push().rotZ((i * Math.PI) / 4).box(0, -0.07, 0, 0.012, 0.14, 0.004, LIGHT, true).pop();
  const starMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const star = new THREE.Mesh(sg.build(), starMat);
  star.position.set(MIC.x, MIC.y, MIC.z);
  star.name = 'glitter';
  group.add(star);

  // The serpent's choice: two arrows on the floor of the cross while it tastes the air, one down each way it may go.
  const ag = new Geo();
  const cross = road.points[CROSS.first]!;
  laid(ag, cross.y + 0.02, WHITE, [cross.x - 0.12, cross.z - 0.62], [cross.x + 0.12, cross.z - 0.62], [cross.x, cross.z - 0.9]);
  laid(ag, cross.y + 0.02, WHITE, [cross.x + 0.62, cross.z - 0.12], [cross.x + 0.62, cross.z + 0.12], [cross.x + 0.9, cross.z]);
  const arrowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const arrows = new THREE.Mesh(ag.build(), arrowMat);
  arrows.name = 'crossArrows';
  arrows.visible = false;
  group.add(arrows);

  let level = 0,
    taste = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;

    // ── the tram ──
    // Out and back, with a wait at each end: eased away from a stop and into the next.
    const u = calm ? 0.62 : (time / TRAM_TRIP) % 2,
      leg = u > 1 ? 2 - u : u,
      t = ease(Math.min(1, Math.max(0, (leg - 0.12) / 0.76)));
    tram.position.set(TRAM_LINE.x, tramY + 0.005, TRAM_LINE.from - 0.05 + t * (TRAM_LINE.to - TRAM_LINE.from + 0.1));
    tram.rotation.y = u > 1 ? Math.PI : 0;

    // ── the runway lights ──
    const want = runwayLevel(sim);
    // With the clock stopped (a pause, a stepped frame) there is nothing to ease: the lights are simply as they are.
    level += (want - level) * (calm || dt === 0 ? 1 : Math.min(1, dt * 4));
    if (Math.abs(want - level) < 0.004) level = want;
    lights.visible = level > 0.01;
    lightMat.opacity = Math.min(1, level) * (calm ? 0.95 : 0.9 + 0.08 * Math.sin(time * 1.6));

    // ── the microphone ──
    star.rotation.set(0, ctx.view().yaw, calm ? 0.3 : time * 0.35);
    starMat.opacity = calm ? 0.7 : 0.55 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.1));

    // ── the cross ──
    const boss = sim.enemies.find((e) => !e.dead && e.boss && tasting(e));
    taste += ((boss ? 1 : 0) - taste) * (calm || dt === 0 ? 1 : Math.min(1, dt * 5));
    arrows.visible = taste > 0.02;
    arrowMat.opacity = taste * (calm ? 0.9 : 0.7 + 0.2 * Math.sin(time * 3));
  };
}

// The tram's bell: a ring the colour of its paint out to its doors' reach, and its lamp.
registerFx('allAboard', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, 2.2, 0.8, TRAM, 0.55);
  fx.ring(e.x, y + 0.5, e.z, 0.3, 0.6, 0.6, LIGHT, 0.7);
});
// Somebody gets on: a little dust where they stood.
registerFx('boarded', (fx, _ctx, e, y) => {
  fx.rise(e.x, y + 0.2, e.z, 6, CREAM, 0.25, 0.8, 0.7);
  fx.ring(e.x, y, e.z, 0.5, 0.15, 0.5, TRAM, 0.5);
});
// Everybody off.
registerFx('setDown', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, 1.6, 0.8, CREAM, 0.6);
  fx.burst(e.x, y + 0.3, e.z, Math.min(20, 6 + e.v * 2), TRAM, 2, 0.6, 0.8, K.chunk, 0.8);
  ctx.kick(0.02);
});
// The serpent swallows: a ring drawn in from the meal to its mouth, and green motes if anything was mended.
registerFx('swallow', (fx, _ctx, e, y) => {
  if (e.v <= 0) {
    fx.ring(e.x, y, e.z, 0.4, 0.9, 0.5, MARBLE_DARK, 0.4);
    return;
  }
  fx.ring(e.x2, y, e.z2, 0.7, 0.1, 0.5, CANAL, 0.6);
  fx.ring(e.x, y, e.z, 1.2, 0.4, 0.7, CANAL, 0.55);
  fx.rise(e.x, y + 0.4, e.z, 12, mixHex(CANAL, WHITE, 0.4), 0.5, 1.4, 1.1);
});
// It stops under the dome: slow rings on the mosaic for as long as it tastes.
registerFx('tasting', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.3, 1.5, 1.2, i % 2 ? WHITE : CANAL, 0.5, i * (e.x2 / 3));
});
// The long way: it shakes its head and goes on.
registerFx('longWay', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 1.2, e.z, 10, WHITE, 2, 0.5, 0.8, K.paper);
});
// The short way and the wrong turning: a ring where it left and a ring where it is now.
for (const [name, hex] of [['shortCut', GIRDER], ['wrongTurning', CANAL]] as const)
  registerFx(name, (fx, ctx, e, y) => {
    fx.ring(e.x, y, e.z, 1.4, 0.3, 0.7, hex, 0.6);
    fx.ring(e.x2, ctx.groundY(e.x2, e.z2), e.z2, 0.3, 1.8, 0.9, hex, 0.65);
    fx.rise(e.x2, ctx.groundY(e.x2, e.z2) + 0.3, e.z2, 14, WHITE, 0.6, 1.6, 1.1);
    ctx.kick(0.03);
  });
// Fashion week: the lights warm up along the arcade, and come on.
registerFx('stageEventWarn:fashionWeek', (fx, _ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.2, 1.6, 1.3, i % 2 ? TRAM : LIGHT, 0.55, i * 0.6);
});
registerFx('stageEvent:fashionWeek', (fx, ctx) => {
  const road = ctx.map.groundRoutes[0]!.points;
  for (let i = 3; i < road.length; i += 8) fx.ring(road[i]!.x, road[i]!.y, road[i]!.z, 0.2, 0.9, 0.8, LIGHT, 0.6, (i % 5) * 0.08);
});
registerFx('lightsDown', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.4, 0.3, 0.7, MARBLE_DARK, 0.4);
});

export const milan: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Espresso Runner: small, in a white jacket, a tiny cup held out in front.
    runner: { body: '#EDE6DA', trim: IRON, prop: mixHex(BARK, BRICK, 0.4), head: 1, features: ['eyes'], pale: IRON },
    // Mannequin: smooth, pale and blank, in something black.
    soldier: { body: '#2F2B36', trim: MARBLE, prop: MARBLE_DARK, head: -1, features: [], pale: MARBLE },
    // Portfolio Bearer: all in black behind a black portfolio the size of a door.
    shieldbearer: { body: '#3A3642', trim: TRAM, prop: IRON, head: -1, features: ['eyes'], slab: true },
    // Piazza Pigeon: grey, with the green and violet at the neck.
    flyer: { body: '#8E929C', trim: mixHex(CANAL, '#7C5C9C', 0.5), prop: '#C9CBD1', head: 0, features: ['beak', 'tail'], pale: TRAM },
    // Lump of Fog: pale, wide and soft, two dim eyes.
    brute: { body: '#C9CDD0', trim: '#AEB4B9', prop: '#DCE0E2', head: -1, features: ['eyes'], pale: IRON },
  },
  eggs: {
    // A bracelet of thirteen beads on elastic.
    'milan.bracelet': (g) => {
      const beads = [GIRDER, WHITE, CANAL, GILT, mixHex(BRICK, WHITE, 0.55), mixHex(CANAL, '#7C5C9C', 0.6), TRAM];
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2;
        g.sphere(Math.cos(a) * 0.115, 0.035, Math.sin(a) * 0.115, 0.032, beads[i % beads.length]!, 6);
      }
      g.disc(0, 0.004, 0, 0.19, WHITE, 12, 0.165);
    },
    // A piece of the arcade's floor: the bull in his roundel, and the hollow worn by heels.
    'milan.heel': (g) => {
      g.cyl(0, 0, 0, 0.2, 0.2, 0.025, WHITE, 10, mixHex(CANAL, WHITE, 0.45)).disc(0, 0.027, 0, 0.2, IRON, 10, 0.17);
      g.box(0, 0.027, 0.01, 0.17, 0.012, 0.09, WHITE).box(0.1, 0.027, -0.03, 0.07, 0.014, 0.07, WHITE);
      for (const s of [-1, 1]) g.box(0.13, 0.027, -0.03 + s * 0.045, 0.02, 0.02, 0.03, GILT).box(-0.05 + s * 0.04, 0.027, 0.07, 0.025, 0.012, 0.05, WHITE);
      g.disc(-0.02, 0.041, 0.02, 0.035, BRICK_DARK, 8);
    },
    // A panettone in its box: a tall dome of a cake over the top of the wrapper, and a ribbon.
    'milan.panettone': (g) => {
      g.box(0, 0, 0, 0.2, 0.15, 0.2, mixHex(CANAL, WHITE, 0.25)).box(0, 0.06, 0, 0.21, 0.03, 0.21, GILT);
      g.cyl(0, 0.15, 0, 0.085, 0.085, 0.03, mixHex(BARK, TRAM, 0.5), 8).dome(0, 0.18, 0, 0.1, mixHex(BARK, TRAM, 0.35), 8, 3, 0.8);
      g.box(0, 0.15, 0.1, 0.07, 0.03, 0.012, GIRDER);
    },
  },
  skyShapes: [
    // Far: a white sun in the haze, the plain to the horizon, and on a day like this the mountains.
    { depth: 0, name: 'sun', css: `left:24%;top:10%;width:22vmin;height:22vmin;border-radius:50%;background:radial-gradient(${WHITE} 26%,rgba(244,240,232,0) 70%);opacity:.75` },
    {
      depth: 0,
      name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(HAZE, SKY1, 0.5)},${mixHex(LEAF, SKY1, 0.72)} 12vmin,${mixHex(LEAF, SKY1, 0.55)});opacity:.6`,
    },
    { depth: 0, name: 'alps', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:13vmin;background:${ALPS} 0 100%/74vmin 13vmin repeat-x;opacity:.5` },
    // Mid: the city's own skyline, and long flat clouds going over.
    { depth: 1, name: 'skyline', css: `left:-8%;bottom:calc(${HORIZON} - .3vmin);width:116%;height:10vmin;background:${SKYLINE} 0 100%/62vmin 10vmin repeat-x;opacity:.34` },
    { depth: 1, css: `left:52%;top:13%;width:50vmin;height:7vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:8%;top:27%;width:40vmin;height:6vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 640 } },
    // Near: the fog off the plain, lying along the foot of the sky, and a pigeon or two.
    {
      depth: 2,
      name: 'fog',
      css: `left:-10%;bottom:calc(${HORIZON} - 5vmin);width:120%;height:13vmin;background:linear-gradient(rgba(243,234,223,0),rgba(243,234,223,.7),rgba(243,234,223,0))`,
      motion: { kind: 'breathe', period: 18, amount: 0.35 },
    },
    { depth: 2, css: `left:-20%;bottom:calc(${HORIZON} + 3vmin);width:60vmin;height:5vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 380 } },
    { depth: 2, css: `left:18%;top:22%;width:4.2vmin;height:1.6vmin;background:${BIRD} 0 0/100% 100% no-repeat;opacity:.55`, motion: [{ kind: 'cross', period: 230 }, { kind: 'bob', period: 6, y: 1 }] },
    { depth: 2, css: `left:70%;top:33%;width:3vmin;height:1.2vmin;background:${BIRD} 0 0/100% 100% no-repeat;opacity:.45`, motion: [{ kind: 'cross', period: 280, x: -1 }, { kind: 'bob', period: 7, y: 0.8 }] },
    // Front: one more band of fog, nearer and thinner.
    {
      depth: 3,
      css: `left:-10%;bottom:calc(${FOOT} - 2vmin);width:120%;height:8vmin;background:linear-gradient(rgba(243,234,223,0),rgba(243,234,223,.5),rgba(243,234,223,0))`,
      motion: [{ kind: 'breathe', period: 14, amount: 0.3 }, { kind: 'sway', period: 40, x: 3 }],
    },
  ],
  /** The Champion as a guard of the castle: a steel cap, a doublet halved in red and white, and a halberd. */
  champion(g) {
    g.box(-0.1, 0, 0, 0.13, 0.44, 0.15, GIRDER).box(0.1, 0, 0, 0.13, 0.44, 0.15, WHITE);
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0.02, 0.14, 0.1, 0.2, IRON);
    g.box(-0.115, 0.44, 0, 0.23, 0.5, 0.28, WHITE).box(0.115, 0.44, 0, 0.23, 0.5, 0.28, GIRDER);
    g.box(0, 0.46, 0, 0.48, 0.06, 0.3, IRON);
    g.box(-0.3, 0.52, 0, 0.12, 0.4, 0.14, WHITE).box(0.3, 0.52, 0, 0.12, 0.4, 0.14, GIRDER);
    g.sphere(0, 1.08, 0, 0.15, MARBLE, 6);
    g.dome(0, 1.12, 0, 0.17, STONE_DARK, 8, 3, 0.9).cyl(0, 1.1, 0, 0.22, 0.2, 0.025, STONE_DARK, 9);
    g.box(0.36, 0, 0.1, 0.035, 1.5, 0.035, BARK).pyramid(0.36, 1.5, 0.1, 0.07, 0.22, 0.03, STONE);
    g.box(0.42, 1.36, 0.1, 0.14, 0.14, 0.02, STONE);
  },
  animate,
};
