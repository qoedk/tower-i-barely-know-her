import * as THREE from 'three';
import { CHAIN, rhodes as def } from '../../data/bonus/rhodes';
import type { Palette } from '../../data/types';
import { chainClock, chainLevel } from '../../sim/events/rhodes';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { helepolis } from '../bosses/helepolis';
import { telchine } from '../bosses/telchine';
import { mixHex, shiftHex } from '../color';
import { K, registerFx } from '../fx/effects';
import { FX } from '../fx/shapes';
import { svgUrl } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('telchine', telchine);
registerBoss('helepolis', helepolis);

/**
 * Rhodes on a bright morning, seen from the sea: honey-coloured stone and white plaster under red tiles, dark
 * cypresses, a blue harbour full of hulls, and in front of it all the bronze. What stands up is at the back (the
 * acropolis, the houses, the sea wall's towers) or is Her; the quays and the moles are kept low so that the road
 * is never out of sight. Everything is a tint of the world's six hues, the light of a flame aside.
 */
const C = def.palette.colors;
const BRONZE = C.bronze!,
  HARBOUR = C.harbour!,
  HONEY = C.honey!,
  ROSE = C.rose!,
  SAIL = C.sail!,
  CYPRESS = C.cypress!;
const GILT = mixHex(BRONZE, '#F7D56E', 0.62);
const BRONZE_LIGHT = shiftHex(BRONZE, 0.07);
const BRONZE_DARK = shiftHex(BRONZE, -0.09);
const BRONZE_DEEP = mixHex(BRONZE, '#3E2E22', 0.55);
const STONE = mixHex(HONEY, SAIL, 0.2);
const STONE_DARK = shiftHex(HONEY, -0.09);
const STONE_DEEP = shiftHex(HONEY, -0.17);
const MARBLE = mixHex(SAIL, HONEY, 0.2);
const MARBLE_SHADE = mixHex(SAIL, HONEY, 0.55);
const PLASTER = mixHex(SAIL, HONEY, 0.35);
const TILE = mixHex(ROSE, BRONZE, 0.5);
const TILE_DARK = shiftHex(TILE, -0.08);
const WOOD = mixHex(BRONZE, '#6B4A2E', 0.7);
const WOOD_DARK = shiftHex(WOOD, -0.1);
const PITCH = mixHex(HARBOUR, '#20242C', 0.78);
const DOOR = mixHex(HARBOUR, '#2C4658', 0.35);
const OLIVE = mixHex(CYPRESS, '#B5BF98', 0.5);
const BARK = mixHex(CYPRESS, WOOD, 0.6);
const ROPE = mixHex(HONEY, WOOD, 0.3);
const JAR = mixHex(TILE, HONEY, 0.3);
const FOAM = mixHex(SAIL, HARBOUR, 0.15);
const DARK = '#2A2A30';
/** The light of a flame, on Her bowl and in a brazier. */
const LIGHT = '#FFD98A';

const MAP = new GameMap(def.map);
/** The water's surface: the stage draws it this far below a water tile's own level. */
const WATER_Y = -0.12;
/** The fairway, from the open sea to the sea stair: the first reefs of the map, in order. */
const FAIRWAY = def.map.reefs!.slice(0, 8);

/** Repeatable scatter: the town must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isWater = (t: Tile | undefined): boolean => !!t && t.type === 'WATER';
const isLand = (t: Tile | undefined): boolean => !!t && t.type !== 'WATER' && t.type !== 'VOID';

// ───────────────────────────── small parts ─────────────────────────────

/** A flat rectangle painted on a wall. `px` true: the wall faces +x (at x = `at`); false: it faces +z (at z = `at`). `u` is its centre along the wall. */
function pane(g: Geo, px: boolean, at: number, u: number, y: number, w: number, h: number, hex: string, lift = 0.006): void {
  const e = at + lift,
    a = u - w / 2,
    b = u + w / 2;
  if (px) g.quad([e, y, b], [e, y, a], [e, y + h, a], [e, y + h, b], hex, true);
  else g.quad([a, y, e], [b, y, e], [b, y + h, e], [a, y + h, e], hex, true);
}

/** A flat rectangle laid on the ground at height `y`. */
function laid(g: Geo, y: number, hex: string, x0: number, z0: number, x1: number, z1: number): void {
  g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], hex, true);
}

/** A wine jar standing on its foot: a pointed body, a shoulder, a neck and two handles. */
function jar(g: Geo, x: number, y: number, z: number, k = 1, hex = JAR): void {
  g.cyl(x, y, z, 0.02 * k, 0.07 * k, 0.12 * k, hex, 6);
  g.cyl(x, y + 0.12 * k, z, 0.07 * k, 0.03 * k, 0.06 * k, hex, 6);
  g.cyl(x, y + 0.18 * k, z, 0.025 * k, 0.03 * k, 0.05 * k, shiftHex(hex, -0.05), 6);
  g.box(x, y + 0.15 * k, z, 0.13 * k, 0.02 * k, 0.02 * k, shiftHex(hex, -0.05));
}

/** A cypress: a dark flame of a tree on a short trunk. */
function cypress(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.04 * k, 0.035 * k, 0.14 * k, BARK, 5);
  g.cyl(x, y + 0.12 * k, z, 0.15 * k, 0.12 * k, 0.4 * k, CYPRESS, 7);
  g.cone(x, y + 0.52 * k, z, 0.12 * k, 0.62 * k, shiftHex(CYPRESS, 0.03), 7);
}

/** An olive: a twisted little trunk under a silver-green crown. */
function olive(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.05 * k, 0.04 * k, 0.24 * k, BARK, 5);
  g.sphere(x - 0.04 * k, y + 0.36 * k, z, 0.22 * k, OLIVE, 7);
  g.sphere(x + 0.12 * k, y + 0.42 * k, z + 0.05 * k, 0.16 * k, shiftHex(OLIVE, -0.05), 6);
}

/** A slim marble column with a plain capital. */
function column(g: Geo, x: number, y: number, z: number, h: number, r = 0.045): void {
  g.cyl(x, y, z, r * 1.25, r, h - 0.04, MARBLE, 7);
  g.box(x, y + h - 0.04, z, r * 3, 0.04, r * 3, MARBLE);
}

/** A house of the town: plaster or honey stone, a flat roof or a tiled one, a blue door and a window or two. */
function house(g: Geo, x: number, y: number, z: number, v: number): void {
  const wall = [PLASTER, STONE, MARBLE, STONE, PLASTER][v % 5]!,
    shade = shiftHex(wall, -0.05),
    w = [0.78, 0.74, 0.8, 0.7, 0.76][v % 5]!,
    d = [0.74, 0.78, 0.7, 0.76, 0.72][v % 5]!,
    h = [0.42, 0.46, 0.4, 0.62, 0.44][v % 5]!;
  g.box(x, y, z, w, h, d, wall, false, shade);
  if (v % 5 === 0) {
    // A flat roof with a low parapet, and a stair hut in its corner.
    g.box(x, y + h, z, w + 0.04, 0.04, d + 0.04, shade, false, wall);
    g.box(x - 0.18, y + h + 0.04, z - 0.16, 0.3, 0.2, 0.3, wall, false, shade);
  } else if (v % 5 === 1) g.pyramid(x, y + h, z, w + 0.08, 0.24, d + 0.08, TILE);
  else if (v % 5 === 2) g.roof(x, y + h, z, w + 0.06, 0.22, d + 0.08, TILE);
  else if (v % 5 === 3) {
    // Two storeys and a little loggia on top.
    g.box(x, y + h, z, w + 0.04, 0.03, d + 0.04, shade, false, wall);
    for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) g.box(x + dx, y + h + 0.03, z + dz, 0.04, 0.18, 0.04, WOOD);
    g.box(x, y + h + 0.21, z, 0.52, 0.03, 0.52, TILE);
  } else g.push().at(x, y + h, z).rotY(Math.PI / 2).roof(0, 0, 0, d + 0.08, 0.22, w + 0.06, TILE).pop();
  // The door and windows on the two walls the camera sees.
  pane(g, false, z + d / 2, x - 0.14, y, 0.13, 0.22, DOOR);
  pane(g, false, z + d / 2, x + 0.18, y + 0.2, 0.1, 0.1, DARK);
  pane(g, true, x + w / 2, z - 0.1, y + 0.2, 0.1, 0.1, DARK);
  pane(g, true, x + w / 2, z + 0.16, y + 0.2, 0.1, 0.1, v % 2 ? DOOR : DARK);
  if (v % 5 === 3) {
    pane(g, false, z + d / 2, x, y + 0.42, 0.1, 0.1, DARK);
    pane(g, true, x + w / 2, z, y + 0.42, 0.1, 0.1, DARK);
  }
}

/**
 * A ship in local space along x, bow at +x: a hull that narrows to both ends, a deck, and a stern post curling up.
 * `ram` gives a galley its bronze beak.
 */
function hull(g: Geo, len: number, beam: number, h: number, hex: string, deck: string, ram: boolean): void {
  const y = -0.06;
  g.box(0, y, 0, len * 0.56, h, beam, hex, true, deck);
  g.box(len * 0.36, y, 0, len * 0.18, h, beam * 0.78, hex, true, deck);
  g.box(len * 0.47, y + 0.01, 0, len * 0.08, h, beam * 0.5, hex, true, deck);
  g.box(-len * 0.36, y, 0, len * 0.18, h + 0.02, beam * 0.8, hex, true, deck);
  g.box(-len * 0.47, y + 0.02, 0, len * 0.07, h + 0.06, beam * 0.5, hex, true);
  // The stern post, curling up and forward.
  g.box(-len * 0.5, y + h + 0.06, 0, len * 0.035, 0.16, beam * 0.18, hex);
  g.box(-len * 0.47, y + h + 0.2, 0, len * 0.07, 0.04, beam * 0.18, hex);
  if (ram) {
    g.box(len * 0.54, y - 0.01, 0, len * 0.1, 0.06, beam * 0.2, BRONZE, true);
    // The painted eye at the bow, a plain ring.
    for (const s of [-1, 1]) g.box(len * 0.4, y + h * 0.55, s * (beam * 0.39 + 0.004), 0.05, 0.04, 0.004, SAIL);
  } else g.box(len * 0.5, y + h, 0, len * 0.035, 0.12, beam * 0.18, hex);
}

/** A mast with its yard and a square sail, set or furled, striped in `stripe`. */
function rig(g: Geo, x: number, y: number, h: number, w: number, set: boolean, stripe: string): void {
  g.cyl(x, y, 0, 0.018, 0.012, h, WOOD_DARK, 4);
  g.box(x, y + h * 0.9, 0, 0.022, 0.022, w, WOOD_DARK);
  if (!set) {
    g.box(x, y + h * 0.9 - 0.05, 0, 0.05, 0.05, w * 0.9, SAIL);
    return;
  }
  const top = y + h * 0.9,
    foot = y + h * 0.32,
    bands = 5;
  for (let i = 0; i < bands; i++) {
    const z0 = -w * 0.46 + (i * w * 0.92) / bands,
      z1 = z0 + (w * 0.92) / bands,
      hex = i % 2 ? stripe : SAIL;
    // Bellied a little forward, and seen from both sides.
    g.quad([x + 0.01, foot, z0], [x + 0.01, foot, z1], [x + 0.01, top, z1], [x + 0.01, top, z0], hex);
    g.quad([x + 0.01, foot, z1], [x + 0.01, foot, z0], [x + 0.01, top, z0], [x + 0.01, top, z1], hex);
  }
}

/** A war galley: long, low and dark, a bronze ram, a deck down the middle and a bank of oars each side. */
function galley(g: Geo, hex: string, band: string, oars: 'out' | 'shipped' | 'none', sail: 'set' | 'furled' | 'none'): void {
  hull(g, 1.5, 0.3, 0.14, hex, WOOD, true);
  for (const s of [-1, 1]) g.box(0, 0.02, s * 0.152, 1.1, 0.03, 0.004, band);
  g.box(-0.05, 0.08, 0, 0.9, 0.025, 0.1, WOOD_DARK);
  if (oars !== 'none')
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const x = -0.42 + i * 0.13;
        if (oars === 'out') g.push().at(x, 0.05, s * 0.15).rotX(s * 1.15).box(0, 0, 0, 0.018, 0.34, 0.018, ROPE, true).pop();
        else g.box(x, 0.085, s * 0.11, 0.1, 0.014, 0.014, ROPE);
      }
  if (sail !== 'none') rig(g, 0.08, 0.08, 0.78, 0.62, sail === 'set', ROSE);
  else g.push().at(0.1, 0.11, 0).rotZ(-Math.PI / 2 + 0.06).cyl(0, -0.4, 0, 0.016, 0.012, 0.8, WOOD_DARK, 4).pop();
}

/** A merchantman: short, round and deep, a cabin aft, one mast. */
function merchant(g: Geo, hex: string, sail: 'set' | 'furled', stripe: string): void {
  hull(g, 1.1, 0.42, 0.22, hex, WOOD, false);
  g.box(-0.3, 0.16, 0, 0.26, 0.12, 0.3, WOOD, false, WOOD_DARK);
  for (let i = 0; i < 3; i++) jar(g, 0.02 + i * 0.12, 0.16, i % 2 ? 0.06 : -0.06, 0.8);
  rig(g, 0.1, 0.16, 0.86, 0.66, sail === 'set', stripe);
  for (const s of [-1, 1]) g.box(0, 0.06, s * 0.212, 0.74, 0.03, 0.004, shiftHex(hex, 0.12));
}

/** A fishing skiff with a scrap of sail. */
function skiff(g: Geo, hex: string, stripe: string): void {
  hull(g, 0.52, 0.2, 0.09, hex, WOOD, false);
  g.cyl(0.04, 0.03, 0, 0.012, 0.009, 0.42, WOOD_DARK, 4);
  g.tri(0.05, 0.1, 0, 0.05, 0.44, 0, 0.26, 0.1, 0, stripe).tri(0.05, 0.1, 0, 0.26, 0.1, 0, 0.05, 0.44, 0, stripe);
  g.box(-0.1, 0.03, 0, 0.1, 0.04, 0.14, ROPE);
}

/** Turn a prop built along x to its heading and set it down. */
function afloat(g: Geo, x: number, z: number, rot: number, scale: number, draw: () => void): void {
  g.push().at(x, WATER_Y, z).rotY(rot).scale(scale);
  draw();
  g.pop();
}

/** A bronze on a marble plinth. `v` picks which: a figure with one arm up, a lion, a tripod, a dolphin on a column. */
function statue(g: Geo, x: number, y: number, z: number, v: number): void {
  g.box(x, y, z, 0.3, 0.06, 0.3, MARBLE_SHADE).box(x, y + 0.06, z, 0.22, 0.24, 0.22, MARBLE, false, MARBLE_SHADE);
  const b = y + 0.3;
  if (v % 4 === 0) {
    g.box(x - 0.035, b, z, 0.05, 0.16, 0.06, BRONZE).box(x + 0.035, b, z, 0.05, 0.16, 0.06, BRONZE);
    g.box(x, b + 0.16, z, 0.15, 0.17, 0.09, BRONZE, false, BRONZE_LIGHT).sphere(x, b + 0.39, z, 0.05, BRONZE, 6);
    g.push().at(x + 0.09, b + 0.3, z).rotZ(-0.5).box(0, 0, 0, 0.04, 0.2, 0.04, BRONZE).pop();
  } else if (v % 4 === 1) {
    g.box(x, b, z, 0.14, 0.12, 0.26, BRONZE, false, BRONZE_LIGHT).box(x, b + 0.08, z + 0.12, 0.13, 0.15, 0.12, BRONZE);
    g.sphere(x, b + 0.25, z + 0.14, 0.075, BRONZE_DARK, 6);
  } else if (v % 4 === 2) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      g.push().at(x + Math.cos(a) * 0.08, b, z + Math.sin(a) * 0.08).box(0, 0, 0, 0.02, 0.24, 0.02, BRONZE_DARK).pop();
    }
    g.cyl(x, b + 0.22, z, 0.06, 0.11, 0.07, BRONZE, 8, BRONZE_DEEP);
  } else {
    column(g, x, b, z, 0.3, 0.035);
    g.box(x, b + 0.32, z, 0.08, 0.07, 0.18, BRONZE, false, BRONZE_LIGHT).box(x, b + 0.36, z - 0.11, 0.04, 0.12, 0.04, BRONZE_DARK);
  }
}

// ───────────────────────────── the landmarks ─────────────────────────────

/**
 * The temple on the acropolis: a stepped platform, a colonnade along the front and round the end the camera sees,
 * a tiled roof with a pediment, and bronze ornaments on the ridge. A building, with nothing inside it.
 */
function temple(g: Geo, x: number, y: number, z: number): void {
  const len = 2.5,
    dep = 1.3,
    ch = 0.62;
  for (let i = 0; i < 3; i++) g.box(x, y + i * 0.06, z, len + 0.3 - i * 0.1, 0.06, dep + 0.3 - i * 0.1, i % 2 ? MARBLE_SHADE : MARBLE);
  const b = y + 0.18,
    x1 = x + len / 2 - 0.08,
    z1 = z + dep / 2 - 0.08;
  // The cella, set back behind the columns.
  g.box(x - 0.1, b, z - 0.1, len - 0.5, ch, dep - 0.45, STONE, false, STONE_DARK);
  pane(g, true, x - 0.1 + (len - 0.5) / 2, z - 0.1, b, 0.2, 0.42, DARK);
  for (let i = 0; i < 8; i++) column(g, x - len / 2 + 0.08 + (i * (len - 0.16)) / 7, b, z1, ch);
  for (let i = 0; i < 4; i++) column(g, x1, b, z1 - ((i + 1) * (dep - 0.16)) / 4, ch);
  // The entablature, with its frieze a band of rose and blue blocks, and the roof.
  g.box(x, b + ch, z, len + 0.04, 0.1, dep + 0.04, MARBLE, false, MARBLE_SHADE);
  for (let i = 0; i < 12; i++) pane(g, false, z + dep / 2 + 0.02, x - len / 2 + 0.12 + i * ((len - 0.2) / 11), b + ch + 0.025, 0.07, 0.05, i % 2 ? HARBOUR : ROSE);
  for (let i = 0; i < 6; i++) pane(g, true, x + len / 2 + 0.02, z - dep / 2 + 0.12 + i * ((dep - 0.2) / 5), b + ch + 0.025, 0.07, 0.05, i % 2 ? ROSE : HARBOUR);
  g.roof(x, b + ch + 0.1, z, len + 0.1, 0.3, dep + 0.1, TILE);
  // The pediment the camera sees, a pale triangle with a bronze disc in it.
  const px = x + len / 2 + 0.056;
  g.tri(px, b + ch + 0.1, z + dep / 2, px, b + ch + 0.1, z - dep / 2, px, b + ch + 0.37, z, MARBLE, true);
  g.push().at(px + 0.004, b + ch + 0.2, z).rotZ(-Math.PI / 2).cyl(0, 0, 0, 0.06, 0.06, 0.008, GILT, 10, GILT).pop();
  g.box(x + len / 2, b + ch + 0.4, z, 0.06, 0.12, 0.06, GILT).box(x - len / 2, b + ch + 0.4, z, 0.06, 0.12, 0.06, GILT);
}

/** A stoa: a back wall, a row of columns before it and a tiled lean-to roof. `v` 0 faces the agora (east), 1 faces the sea (south). */
function stoa(g: Geo, x: number, y: number, z: number, v: number): void {
  g.push().at(x, y, z).rotY(v ? 0 : Math.PI / 2);
  // Built facing +z, then turned.
  g.box(0, 0, 0, 0.84, 0.05, 0.8, MARBLE_SHADE);
  g.box(0, 0.05, -0.28, 0.8, 0.5, 0.16, STONE, false, STONE_DARK);
  for (let i = 0; i < 5; i++) column(g, -0.34 + i * 0.17, 0.05, 0.3, 0.42, 0.03);
  g.box(0, 0.47, 0.3, 0.8, 0.05, 0.1, MARBLE);
  g.quad([-0.42, 0.52, 0.38], [0.42, 0.52, 0.38], [0.42, 0.66, -0.36], [-0.42, 0.66, -0.36], TILE);
  g.tri(0.42, 0.52, 0.38, 0.42, 0.52, -0.36, 0.42, 0.66, -0.36, TILE_DARK);
  g.pop();
}

/** A tower of the sea wall: square, a little higher than the wall walk, battlemented, with a slit towards the harbour. */
function wallTower(g: Geo, x: number, y: number, z: number, h = 0.56): void {
  g.box(x, y, z, 0.86, h, 0.86, STONE, false, STONE_DARK);
  g.box(x, y + h, z, 0.92, 0.05, 0.92, STONE_DARK, false, STONE);
  for (const [dx, dz] of [[-0.36, -0.36], [0, -0.36], [0.36, -0.36], [-0.36, 0], [0.36, 0], [-0.36, 0.36], [0, 0.36], [0.36, 0.36]] as const) g.box(x + dx, y + h + 0.05, z + dz, 0.16, 0.1, 0.16, STONE);
  pane(g, false, z + 0.43, x, y + 0.14, 0.05, 0.24, DARK);
  pane(g, true, x + 0.43, z, y + 0.14, 0.05, 0.24, DARK);
}

/**
 * The land gate: a tower either side of the road where it comes in, and a stone arch between them high enough to
 * walk a siege engine under. Its doors stand open.
 */
function landGate(g: Geo, y: number): void {
  wallTower(g, 19, y, 0, 0.95);
  wallTower(g, 21, y, 0, 0.95);
  g.box(20, y + 0.78, -0.1, 1.14, 0.3, 0.5, STONE, true, STONE_DARK);
  for (const dx of [-0.36, 0, 0.36]) g.box(20 + dx, y + 1.08, -0.1, 0.16, 0.09, 0.5, STONE);
  // The underside of the arch, cut round, and a bronze boss over the keystone.
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI,
      a1 = ((i + 1) / 6) * Math.PI;
    const lo = Math.min(Math.sin(a0), Math.sin(a1)) * 0.2;
    pane(g, false, 0.15, 20 + (Math.cos(a0) + Math.cos(a1)) * 0.25, y + 0.58 + lo, Math.abs(Math.cos(a0) - Math.cos(a1)) * 0.5 + 0.004, 0.2 - lo + 0.004, DARK, 0.004);
  }
  g.box(20, y + 0.86, 0.16, 0.1, 0.1, 0.02, GILT);
  for (const s of [-1, 1]) g.box(20 + s * 0.46, y, 0.2, 0.06, 0.52, 0.3, WOOD_DARK);
}

/** The fountain in the agora: a round marble basin with a bronze dolphin spouting in the middle. */
function fountain(g: Geo, x: number, y: number, z: number): void {
  g.cyl(x, y, z, 0.36, 0.34, 0.12, MARBLE, 12, MARBLE_SHADE);
  g.cyl(x, y + 0.1, z, 0.29, 0.29, 0.03, mixHex(HARBOUR, SAIL, 0.35), 12);
  g.cyl(x, y + 0.1, z, 0.05, 0.04, 0.2, MARBLE, 6);
  g.box(x, y + 0.3, z, 0.07, 0.07, 0.2, BRONZE, false, BRONZE_LIGHT).box(x, y + 0.36, z - 0.1, 0.04, 0.1, 0.04, BRONZE_DARK);
}

/** A warehouse on the market quay. `v` 0 is the long one with three doors, 1 a square store with an awning. */
function warehouse(g: Geo, x: number, y: number, z: number, v: number): void {
  if (v === 0) {
    g.box(x, y, z, 1.76, 0.4, 0.7, STONE, false, STONE_DARK);
    g.roof(x, y + 0.4, z, 1.84, 0.22, 0.78, TILE);
    for (let i = 0; i < 3; i++) {
      pane(g, false, z + 0.35, x - 0.56 + i * 0.56, y, 0.24, 0.26, WOOD_DARK);
      pane(g, false, z + 0.35, x - 0.56 + i * 0.56, y + 0.26, 0.28, 0.03, STONE_DEEP);
    }
    pane(g, true, x + 0.88, z, y + 0.16, 0.14, 0.12, DARK);
    return;
  }
  g.box(x, y, z, 0.76, 0.46, 0.7, PLASTER, false, shiftHex(PLASTER, -0.05));
  g.box(x, y + 0.46, z, 0.8, 0.04, 0.74, STONE_DARK, false, STONE);
  pane(g, false, z + 0.35, x, y, 0.3, 0.28, WOOD_DARK);
  for (let i = 0; i < 5; i++) g.push().at(x - 0.3 + i * 0.15, y + 0.34, z + 0.36).rotX(0.5).box(0, 0, 0.1, 0.15, 0.015, 0.22, i % 2 ? SAIL : ROSE, true).pop();
}

/** A timber crane: two legs and a jib, a rope and its block, and the windlass at its foot. */
function crane(g: Geo, x: number, y: number, z: number): void {
  for (const s of [-1, 1]) g.push().at(x + s * 0.16, y, z - 0.18).rotZ(s * 0.24).box(0, 0, 0, 0.04, 0.7, 0.04, WOOD_DARK).pop();
  g.push().at(x, y + 0.6, z - 0.18).rotX(0.75).box(0, 0, 0, 0.04, 0.62, 0.04, WOOD).pop();
  g.box(x, y + 0.5, z + 0.24, 0.012, 0.56, 0.012, ROPE).box(x, y + 0.42, z + 0.24, 0.07, 0.07, 0.05, WOOD_DARK);
  g.push().at(x, y + 0.1, z - 0.26).rotZ(Math.PI / 2).cyl(0, -0.12, 0, 0.07, 0.07, 0.24, WOOD, 8).pop();
  jar(g, x - 0.22, y, z + 0.22, 1.1);
}

/** Nets hung out on poles to dry, with their cork floats. */
function nets(g: Geo, x: number, y: number, z: number): void {
  const net = mixHex(HARBOUR, SAIL, 0.6);
  for (const dx of [-0.3, 0, 0.3]) g.cyl(x + dx, y, z, 0.016, 0.014, 0.4, WOOD_DARK, 4);
  for (const s of [-1, 1]) {
    const a = x + (s < 0 ? -0.3 : 0),
      b = a + 0.3;
    g.quad([a, y + 0.38, z], [b, y + 0.38, z], [b - 0.04, y + 0.12, z + 0.06], [a + 0.04, y + 0.12, z + 0.06], net);
    g.quad([b, y + 0.38, z], [a, y + 0.38, z], [a + 0.04, y + 0.12, z + 0.06], [b - 0.04, y + 0.12, z + 0.06], net);
  }
  for (let i = 0; i < 5; i++) g.box(x - 0.26 + i * 0.13, y + 0.1, z + 0.065, 0.03, 0.03, 0.02, WOOD);
}

/** The three ship sheds of the yards: long tiled roofs side by side, open to the basin, a ram showing in each door. */
function sheds(g: Geo, x: number, y: number, z: number): void {
  for (let i = -1; i <= 1; i++) {
    const zc = z + i * 0.96,
      x0 = x - 0.9,
      x1 = x + 0.94;
    // Low side walls, piers along them, and the roof.
    g.box((x0 + x1) / 2, y, zc - 0.44, x1 - x0, 0.3, 0.08, STONE, false, STONE_DARK);
    g.box((x0 + x1) / 2, y, zc + 0.44, x1 - x0, 0.3, 0.08, STONE, false, STONE_DARK);
    g.box(x0 + 0.04, y, zc, 0.08, 0.42, 0.9, STONE, false, STONE_DARK);
    g.roof((x0 + x1) / 2, y + 0.3, zc, x1 - x0 + 0.06, 0.26, 0.98, i ? TILE : TILE_DARK);
    // The open end: the dark of the shed, the gable above it, and the bow of the galley inside.
    pane(g, true, x1, zc, y, 0.76, 0.3, DARK, 0.002);
    g.box(x1 + 0.1, y + 0.02, zc, 0.36, 0.14, 0.2, PITCH, false, WOOD).box(x1 + 0.3, y + 0.04, zc, 0.12, 0.05, 0.06, BRONZE);
    // The slip: two timber rails running down into the water.
    for (const s of [-1, 1]) g.push().at(x1, y - 0.02, zc + s * 0.2).rotZ(-0.42).box(0.42, 0, 0, 0.84, 0.04, 0.05, WOOD_DARK, true).pop();
  }
}

/** The galley dock under the sea wall: a timber slip at its head and a hull drawn up on it, stern to the wall. */
function dock(g: Geo, x: number, z: number): void {
  g.box(x, WATER_Y, z - 0.3, 1.5, 0.1, 0.36, WOOD_DARK, false, WOOD);
  afloat(g, x, z + 0.22, -Math.PI / 2, 0.9, () => galley(g, PITCH, ROSE, 'shipped', 'none'));
}

/** A boat hauled out and propped on its side for the caulkers. */
function boatUp(g: Geo, x: number, y: number, z: number, v: number): void {
  g.push().at(x, y + 0.1, z).rotY(v ? 0.5 : -0.4).rotX(0.5);
  hull(g, 0.56, 0.22, 0.1, v ? PITCH : mixHex(HARBOUR, SAIL, 0.3), WOOD, false);
  g.pop();
  g.box(x - 0.14, y, z + 0.14, 0.03, 0.12, 0.03, WOOD_DARK).box(x + 0.14, y, z + 0.14, 0.03, 0.12, 0.03, WOOD_DARK);
}

// ───────────────────────────── scenery ─────────────────────────────

const scenery: WorldArt['scenery'] = {
  /** The quays: a course of dressed stone along every edge of land at the water, a dark wet line at its foot, and bronze mooring rings. */
  quays(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t)) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!isWater(n)) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        pane(g, px, at, u, t.y - 0.07, 1, 0.07, MARBLE_SHADE, 0.004);
        pane(g, px, at, u, n!.y + WATER_Y, 1, 0.05, shiftHex(def.palette.waterDeep, -0.08), 0.004);
        if (t.y < 1 && (t.x * 3 + t.z) % 3 === 0) pane(g, px, at, u, t.y - 0.22, 0.07, 0.07, BRONZE_DARK, 0.008);
      }
    }
  },

  /**
   * The sea wall's face: a string course under the wall walk, the shadow of the battlements along its top, and a
   * slit to every tile. The sea gate over the stair: two piers against the road's edges and a round arch.
   */
  walls(g) {
    for (const t of MAP.tiles) {
      if (!isLand(t) || t.y !== 1.5) continue;
      for (const px of [true, false]) {
        const n = MAP.tile(t.x + (px ? 1 : 0), t.z + (px ? 0 : 1));
        if (!n || n.type === 'VOID' || n.y > 0.5) continue;
        const at = (px ? t.x : t.z) + 0.5,
          u = px ? t.z : t.x;
        pane(g, px, at, u, 1.24, 1, 0.045, STONE_DEEP, 0.004);
        for (const k of [-0.25, 0.25]) pane(g, px, at, u + k, 1.4, 0.3, 0.1, mixHex(def.palette.cliff, SAIL, 0.35), 0.005);
        pane(g, px, at, u, 0.82, 0.05, 0.22, DARK, 0.005);
      }
    }
    const stair = MAP.tile(5, 6)!;
    g.arch(5, stair.y, 6.4, 1, 1.2, 0.2, STONE, 0.12);
    g.box(5, stair.y + 1.2, 6.4, 1.08, 0.06, 0.26, STONE_DARK, false, STONE);
    for (const dx of [-0.4, 0, 0.4]) g.box(5 + dx, stair.y + 1.26, 6.4, 0.18, 0.1, 0.24, STONE);
    g.box(5, stair.y + 0.98, 6.51, 0.1, 0.1, 0.02, GILT);
  },

  /** The fairway's buoys: a cask either side of the channel with a staff and a bronze disc on it, from the open sea to the sea stair. */
  buoys(g) {
    FAIRWAY.forEach(([x, z], i) => {
      // None in the mouth itself (the chain hangs there) and none where the galley lies alongside.
      if (z === MAP.monument.z || i === FAIRWAY.length - 1) return;
      for (const s of [-1, 1]) {
        const bx = x + s * 0.43,
          bz = z + (i % 2 ? 0.2 : -0.2);
        g.cyl(bx, WATER_Y - 0.03, bz, 0.055, 0.055, 0.1, i % 2 ? ROSE : SAIL, 7, WOOD);
        g.cyl(bx, WATER_Y + 0.07, bz, 0.008, 0.008, 0.2, WOOD_DARK, 4);
        g.box(bx, WATER_Y + 0.25, bz, 0.05, 0.05, 0.012, BRONZE);
      }
    });
  },

  temple(g, it, y) {
    temple(g, it.x, y, it.z);
  },
  stoa(g, it, y) {
    stoa(g, it.x, y, it.z, it.n ?? 0);
  },
  cypress(g, it, y) {
    cypress(g, it.x, y, it.z, it.scale);
  },
  olive(g, it, y) {
    olive(g, it.x, y, it.z, it.scale);
  },
  statue(g, it, y) {
    statue(g, it.x, y, it.z, it.n ?? 0);
  },
  house(g, it, y) {
    house(g, it.x, y, it.z, it.n ?? 0);
  },
  gate(g, _it, y) {
    landGate(g, y);
  },
  tower(g, it, y) {
    wallTower(g, it.x, y, it.z);
  },
  fountain(g, it, y) {
    fountain(g, it.x, y, it.z);
  },
  dock(g, it) {
    dock(g, it.x, it.z);
  },
  nets(g, it, y) {
    nets(g, it.x, y, it.z);
  },
  boatUp(g, it, y) {
    boatUp(g, it.x, y, it.z, it.n ?? 0);
  },
  warehouse(g, it, y) {
    warehouse(g, it.x, y, it.z, it.n ?? 0);
  },
  crane(g, it, y) {
    crane(g, it.x, y, it.z);
  },
  sheds(g, it, y) {
    sheds(g, it.x, y, it.z);
  },

  /** Wine jars by the dozen, stood in rows against each other, one of them stamped. */
  amphorae(g, it, y) {
    const v = it.n ?? 0;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < (v === 1 ? 3 : 2); j++) jar(g, it.x - 0.2 + i * 0.17 + (j % 2) * 0.04, y, it.z - 0.22 + j * 0.16, 1, (i + j + v) % 4 === 0 ? TILE_DARK : JAR);
    g.box(it.x - 0.03, y + 0.07, it.z - 0.22 + 0.07, 0.035, 0.035, 0.006, GILT);
    // A crate of them packed in straw beside the rows.
    g.box(it.x + 0.2, y, it.z + 0.2, 0.26, 0.16, 0.24, WOOD, false, ROPE);
  },

  /** A low bed of herbs behind a stone kerb. */
  bed(g, it, y) {
    g.box(it.x, y, it.z - 0.24, 0.8, 0.07, 0.3, STONE_DARK, false, mixHex(CYPRESS, OLIVE, 0.5));
    for (let i = 0; i < 4; i++) g.sphere(it.x - 0.28 + i * 0.19, y + 0.09, it.z - 0.26, 0.06, i % 2 ? OLIVE : CYPRESS, 5);
  },

  /** A mooring stone and a coil of rope, kept to the back of the tile. */
  mooring(g, it, y) {
    g.cyl(it.x - 0.28, y, it.z - 0.3, 0.07, 0.055, 0.16, STONE_DARK, 7, STONE).cyl(it.x - 0.28, y + 0.16, it.z - 0.3, 0.085, 0.085, 0.03, STONE_DARK, 7, STONE);
    for (let i = 0; i < 3; i++) g.cyl(it.x + 0.22, y + i * 0.025, it.z - 0.3, 0.1 - i * 0.015, 0.1 - i * 0.015, 0.025, ROPE, 8, shiftHex(ROPE, -0.05));
  },

  /** A brazier on a short pillar at the end of the mole fort. */
  beacon(g, it, y) {
    g.box(it.x, y, it.z, 0.34, 0.08, 0.34, STONE_DARK).cyl(it.x, y + 0.08, it.z, 0.1, 0.08, 0.46, STONE, 7);
    g.cyl(it.x, y + 0.54, it.z, 0.07, 0.13, 0.08, BRONZE_DEEP, 8, DARK).cone(it.x, y + 0.6, it.z, 0.08, 0.2, LIGHT, 6);
  },

  /**
   * The windlass house on the west mole: a stone bed, two timber frames for the drum's axle, and the signal mast with
   * its yard. The drum and the ball are live (see `animate`).
   */
  windlass(g, it, y) {
    const { x, z } = it;
    g.box(x, y, z + 0.08, 0.7, 0.1, 0.56, STONE_DARK, false, STONE);
    for (const s of [-1, 1]) {
      g.push().at(x + 0.08, y + 0.1, z + 0.08 + s * 0.22);
      g.box(-0.1, 0, 0, 0.05, 0.3, 0.05, WOOD_DARK).box(0.1, 0, 0, 0.05, 0.3, 0.05, WOOD_DARK).box(0, 0.26, 0, 0.3, 0.05, 0.05, WOOD);
      g.pop();
    }
    // The mast: tall enough to be read from the whole harbour, shorter than the plinth beside it.
    g.cyl(x + MAST.dx, y, z + MAST.dz, 0.03, 0.02, MAST.h, WOOD_DARK, 5);
    g.box(x + MAST.dx, y + MAST.h - 0.06, z + MAST.dz, 0.3, 0.025, 0.025, WOOD_DARK).box(x + MAST.dx, y + MAST.h, z + MAST.dz, 0.05, 0.05, 0.05, GILT);
    g.box(x + MAST.dx, y, z + MAST.dz, 0.14, 0.05, 0.14, STONE_DARK);
  },

  /** Her far plinth: a marble cap on the stone, a ring for the chain, and a panel of the sun's rays on its face. */
  plinth(g, it, y) {
    plinthDress(g, it.x, y, it.z, false);
  },

  galley(g, it) {
    const v = it.n ?? 0;
    afloat(g, it.x, it.z, it.rot, it.scale, () => galley(g, v === 1 ? mixHex(WOOD_DARK, PITCH, 0.4) : PITCH, v === 1 ? GILT : ROSE, v === 2 ? 'out' : 'shipped', v === 2 ? 'set' : 'none'));
  },
  merchant(g, it) {
    const v = it.n ?? 0;
    afloat(g, it.x, it.z, it.rot, it.scale, () => merchant(g, [WOOD_DARK, mixHex(WOOD, PITCH, 0.3), WOOD][v % 3]!, v === 2 ? 'set' : 'furled', [ROSE, HARBOUR, BRONZE][v % 3]!));
  },
  skiff(g, it) {
    const v = it.n ?? 0;
    afloat(g, it.x, it.z, it.rot, it.scale, () => skiff(g, [mixHex(HARBOUR, SAIL, 0.35), ROSE, WOOD][v % 3]!, [SAIL, SAIL, mixHex(SAIL, ROSE, 0.4)][v % 3]!));
  },

  /** Rocks awash off the shore, each in a ring of foam. */
  rocks(g, it) {
    const k = it.scale;
    for (const [dx, dz, r] of [[0, 0, 0.26], [0.3, 0.16, 0.16], [-0.24, 0.22, 0.12]] as const) {
      g.disc(it.x + dx * k, WATER_Y + 0.006, it.z + dz * k, (r + 0.1) * k, FOAM, 10);
      g.dome(it.x + dx * k, WATER_Y, it.z + dz * k, r * k, shiftHex(def.palette.cliff, -0.06), 6, 2, 0.75);
    }
  },
};

// ───────────────────────────── the bridge ─────────────────────────────

/**
 * The dock bridge: a deck a full tile wide in the road's own colour, thin and open, on low stone arches that spring
 * from slim piers standing in the dock's mouth. No parapet.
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
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.08, 0, 1, 0.08, 1, STONE_DARK, pal.path);
  const under = Math.min(first.y, last.y) - 0.08,
    start = u0 - dir * 0.5,
    foot = first.ground + WATER_Y - 0.05;
  for (const sd of [-0.44, 0.44])
    for (let i = 0; i < n; i++) {
      const segs = 6;
      for (let k = 0; k < segs; k++) {
        const v = (k + 0.5) / segs,
          drop = 0.22 * (2 * v - 1) ** 2;
        put(start + dir * (i + v), under - 0.04 - drop, sd, 1 / segs + 0.01, 0.04 + drop, 0.12, STONE);
      }
    }
  for (let i = 0; i <= n; i++) put(start + dir * i, foot, 0, 0.14, under - foot, 0.96, STONE_DARK);
}

// ───────────────────────────── Her ─────────────────────────────

/** How far apart Her feet are: the east plinth is Her tile, the west one two tiles off, the harbour mouth between. */
const STANCE = 2;
/** How far each leg leans in from the upright, in radians, and how long it is from the sole to the hip. */
const LEAN = 0.4;
const LEG = 1.84;
/** Where the bowl of fire is, in Her own space (for the live flame). */
const BOWL = { x: -0.1, y: 3.62, z: 0.12 };
/** The signal mast on the windlass house, from the house's own spot, and its height. */
const MAST = { dx: -0.3, dz: -0.3, h: 1.5 };

/** The top of a plinth: a marble cap with a moulding under it, a bronze ring for the chain on the side facing the mouth, and the sun's rays on its seaward face. */
function plinthDress(g: Geo, x: number, y: number, z: number, east: boolean): void {
  g.box(x, y - 0.16, z, 1.06, 0.06, 1.06, MARBLE_SHADE).box(x, y - 0.1, z, 1.12, 0.1, 1.12, MARBLE, false, MARBLE);
  // A panel on the seaward face: a half sun and seven rays. A mark, not writing.
  const py = y - 1.2;
  pane(g, false, z + 0.5, x, py, 0.62, 0.62, mixHex(def.palette.cliff, SAIL, 0.3), 0.004);
  pane(g, false, z + 0.5, x, py + 0.06, 0.3, 0.1, GILT, 0.008);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI,
      r0 = 0.2,
      r1 = 0.29;
    const cx = x + Math.cos(a) * ((r0 + r1) / 2),
      cy = py + 0.1 + Math.sin(a) * ((r0 + r1) / 2);
    pane(g, false, z + 0.5, cx, cy, 0.05, 0.05, GILT, 0.008);
  }
  // The chain's ring, on the face towards the mouth.
  const fx = x + (east ? -0.5 : 0.5);
  g.box(fx + (east ? -0.02 : 0.02), CHAIN_Y - 0.08, z, 0.04, 0.16, 0.16, BRONZE_DEEP);
}
/** The height at which the chain is made fast to each plinth. */
const CHAIN_Y = 0.36;

/**
 * Her: the Colossus. The sun god in bronze, astride the harbour mouth with a foot on either plinth, facing out to
 * sea: sandalled feet, greaved shins, a short kilt and a belt, a broad chest with a baldric across it, a crown of
 * gilded rays, a spear grounded on the west plinth and the east arm raised with a bowl of fire for the ships. The
 * origin is the top of the east plinth; everything is the island's tallest and most worked thing.
 */
function monument(g: Geo): void {
  plinthDress(g, 0, 0, 0, true);
  // The feet and legs. Each leg leans in to the hips over the water.
  for (const [fx, s] of [[0, 1], [-STANCE, -1]] as const) {
    g.box(fx, 0, 0, 0.62, 0.05, 0.78, BRONZE_DEEP, false, BRONZE_DARK);
    g.box(fx, 0.05, 0.1, 0.3, 0.11, 0.56, BRONZE, false, BRONZE_LIGHT);
    for (let i = 0; i < 3; i++) g.box(fx, 0.05, -0.06 + i * 0.16, 0.32, 0.12, 0.04, GILT);
    g.push().at(fx, 0.1, 0).rotZ(s * LEAN);
    g.cyl(0, 0, 0, 0.14, 0.19, 0.82, BRONZE, 8);
    // The greave: a gilded band at the ankle and the knee, and a ridge down the shin.
    g.cyl(0, 0.06, 0, 0.155, 0.165, 0.07, GILT, 8).cyl(0, 0.8, 0, 0.21, 0.21, 0.1, GILT, 8);
    g.box(0, 0.14, 0.17, 0.05, 0.62, 0.03, BRONZE_LIGHT);
    g.cyl(0, 0.9, 0, 0.2, 0.27, LEG - 0.9, BRONZE, 8, BRONZE_LIGHT);
    g.pop();
  }
  const hipY = 0.1 + LEG * Math.cos(LEAN),
    cx = -STANCE / 2;
  // The kilt: a band of leather strips over the hips, each tipped in gilt, and the belt above them.
  g.box(cx, hipY - 0.2, 0, 0.92, 0.36, 0.5, BRONZE_DARK, true, BRONZE);
  for (let i = 0; i < 6; i++) {
    const u = cx - 0.38 + i * 0.152;
    pane(g, false, 0.25, u, hipY - 0.18, 0.11, 0.3, i % 2 ? BRONZE : BRONZE_LIGHT, 0.004);
    pane(g, false, 0.25, u, hipY - 0.18, 0.11, 0.05, GILT, 0.008);
  }
  for (let i = 0; i < 3; i++) pane(g, true, cx + 0.46, -0.16 + i * 0.16, hipY - 0.18, 0.11, 0.3, i % 2 ? BRONZE_DARK : BRONZE, 0.004);
  g.box(cx, hipY + 0.16, 0, 0.84, 0.08, 0.5, GILT);
  // The body: a narrow waist, a broad chest, the line of the breast and a baldric from the shoulder to the hip.
  const waist = hipY + 0.24;
  g.box(cx, waist, 0, 0.66, 0.4, 0.4, BRONZE, false, BRONZE_LIGHT);
  g.box(cx, waist + 0.4, 0, 0.9, 0.52, 0.46, BRONZE, false, BRONZE_LIGHT);
  pane(g, false, 0.23, cx, waist + 0.4, 0.7, 0.03, BRONZE_DARK, 0.005);
  pane(g, false, 0.23, cx, waist + 0.58, 0.03, 0.3, BRONZE_DARK, 0.005);
  for (let i = 0; i < 6; i++) pane(g, false, 0.23, cx - 0.33 + i * 0.13, waist + 0.86 - i * 0.14, 0.14, 0.07, GILT, 0.009);
  const sh = waist + 0.86;
  for (const s of [-1, 1]) g.sphere(cx + s * 0.5, sh, 0, 0.17, BRONZE, 7);
  // The neck and head, looking out to sea: a brow, a nose, a cap of hair, and the crown of rays.
  const hy = sh + 0.36;
  g.cyl(cx, sh + 0.02, 0, 0.12, 0.1, 0.16, BRONZE, 7);
  g.sphere(cx, hy, 0.02, 0.21, BRONZE, 8);
  g.push().at(cx, hy + 0.02, -0.03).dome(0, 0, 0, 0.225, BRONZE_DARK, 8, 3, 1).pop();
  g.box(cx, hy - 0.06, 0.21, 0.05, 0.1, 0.05, BRONZE_LIGHT).box(cx, hy + 0.03, 0.19, 0.24, 0.035, 0.05, BRONZE_DARK);
  g.cyl(cx, hy + 0.06, 0, 0.225, 0.225, 0.05, GILT, 10);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    g.push().at(cx, hy + 0.08, 0).rotY(a).rotZ(-0.95).pyramid(0, 0.2, 0, 0.07, 0.42, 0.07, GILT).pop();
  }
  // The west arm hangs a little out from the body and holds a spear grounded on its plinth.
  const wx = cx - 0.52;
  g.push().at(wx, sh, 0).rotZ(-0.2).cyl(0, -0.62, 0, 0.095, 0.125, 0.62, BRONZE, 7).pop();
  g.box(wx - 0.13, sh - 0.72, 0.2, 0.17, 0.16, 0.5, BRONZE, false, BRONZE_LIGHT);
  g.cyl(wx - 0.13, sh - 0.7, 0.2, 0.105, 0.105, 0.07, GILT, 7);
  const spearX = wx - 0.13,
    spearZ = 0.4;
  g.cyl(spearX, 0.05, spearZ, 0.035, 0.03, sh + 0.46, BRONZE_DARK, 6);
  g.cyl(spearX, sh + 0.5, spearZ, 0.05, 0.05, 0.05, GILT, 6).pyramid(spearX, sh + 0.55, spearZ, 0.12, 0.34, 0.05, GILT);
  // The east arm goes up and a little forward, and holds the bowl.
  const ex = cx + 0.52;
  g.push().at(ex, sh, 0).rotZ(-0.62).rotX(0.12);
  g.cyl(0, 0, 0, 0.125, 0.1, 0.56, BRONZE, 7).cyl(0, 0.5, 0, 0.11, 0.11, 0.07, GILT, 7);
  g.pop();
  g.push().at(BOWL.x - 0.03, BOWL.y - 0.52, BOWL.z - 0.05).rotZ(0.06).rotX(0.1).cyl(0, 0, 0, 0.1, 0.085, 0.5, BRONZE, 7).pop();
  g.cyl(BOWL.x, BOWL.y - 0.04, BOWL.z, 0.05, 0.05, 0.06, BRONZE_DARK, 6);
  g.cyl(BOWL.x, BOWL.y, BOWL.z, 0.07, 0.2, 0.12, GILT, 10, BRONZE_DEEP);
  // A cloak over the west shoulder, falling behind: it gives the back of the figure some weight from the side.
  g.box(cx - 0.3, waist - 0.2, -0.26, 0.5, 1.06, 0.07, BRONZE_DARK, false, BRONZE);
}

// ───────────────────────────── the sky ─────────────────────────────

const FOOT = 'var(--foot, 90px)';
const HORIZON = `calc(${FOOT} + 8vmin)`;
const SKY0 = def.palette.sky[0]!,
  SKY1 = def.palette.sky[1]!,
  SKY2 = def.palette.sky[2]!;
const FAR = mixHex(SKY1, '#5E7FA6', 0.32);
const NEAR = mixHex(SKY1, '#4E7396', 0.5);
/** The mainland across the strait: long bare mountains, pale with distance. */
const COAST = svgUrl(
  `<path d='M0,60 V46 C20,44 34,30 52,28 C66,27 74,36 92,34 C112,32 124,16 146,14 C164,13 176,26 196,28 C214,30 226,22 244,20 C264,18 280,34 300,36 C318,38 330,44 340,46 V60 Z' fill='${FAR}'/>`,
  340,
  60,
);
/** Nearer islets, lower and darker. */
const ISLETS = svgUrl(
  `<g fill='${NEAR}'><path d='M10,60 C24,48 44,44 62,50 C72,54 80,58 88,60 Z'/><path d='M150,60 C160,52 176,50 190,54 C198,57 204,59 208,60 Z'/><path d='M262,60 C276,46 300,44 318,52 C326,56 332,59 336,60 Z'/></g>`,
  340,
  60,
);
/** Sails far out: a few pale triangles on the line of the sea. */
const SAILS = svgUrl(
  `<g fill='${mixHex(SAIL, SKY1, 0.25)}'><path d='M20,20 L26,4 L30,20 Z'/><path d='M96,20 L100,9 L103,20 Z'/><path d='M170,20 L177,2 L182,20 Z'/><path d='M250,20 L253,11 L256,20 Z'/></g>` +
    `<g fill='${NEAR}'><rect x='18' y='20' width='14' height='2'/><rect x='95' y='20' width='9' height='1.5'/><rect x='168' y='20' width='16' height='2'/><rect x='249' y='20' width='8' height='1.5'/></g>`,
  300,
  24,
);
const CLOUD = `border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.9),rgba(255,255,255,0))`;

// ───────────────────────────── live decoration ─────────────────────────────

/** The raiders' galley: where it waits off the mole, and the way in beneath Her to the sea stair, as [x, z]. */
const WAY: [number, number][] = [[15, 14.7], [15, 13], [15, 11.5], [14.35, 10.3], [14, 9.3], [14, 8.28]];
const WAY_LEN = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i]![0], p[1] - WAY[i]![1]));
const WAY_TOTAL = WAY_LEN.reduce((a, b) => a + b, 0);
/** A point `u` (0 to 1) along the way in, and the heading there as [dx, dz]. */
function along(u: number, out: { x: number; z: number; dx: number; dz: number }): void {
  let d = Math.min(1, Math.max(0, u)) * WAY_TOTAL;
  for (let i = 0; i < WAY_LEN.length; i++) {
    const len = WAY_LEN[i]!;
    if (d <= len || i === WAY_LEN.length - 1) {
      const a = WAY[i]!,
        b = WAY[i + 1]!,
        t = Math.min(1, d / len);
      out.x = a[0] + (b[0] - a[0]) * t;
      out.z = a[1] + (b[1] - a[1]) * t;
      out.dx = (b[0] - a[0]) / len;
      out.dz = (b[1] - a[1]) / len;
      return;
    }
    d -= len;
  }
}
/** How many links the chain has. */
const LINKS = 11;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;
  const mat = flatMaterial();
  const dummy = new THREE.Object3D();
  const tick = (s: number): number => Math.round(s * 60);
  const WARN = tick(CHAIN.warn),
    LAND = tick(CHAIN.warn + CHAIN.row),
    END = tick(CHAIN.warn + CHAIN.down);

  // ── The chain: heavy links from plinth to plinth, taut over the water or slack on the sea bed. ──
  const lg = new Geo();
  lg.box(0, -0.035, 0, 0.15, 0.07, 0.035, BRONZE_DEEP, true, BRONZE_DARK);
  const chain = new THREE.InstancedMesh(lg.build(), mat, LINKS);
  chain.name = 'rhodes-chain';
  chain.frustumCulled = false;
  group.add(chain);
  const mouth = { x: map.monument.x - STANCE / 2, z: map.monument.z };

  // ── The windlass drum and the signal ball on its mast. ──
  const wl = def.map.scenery.find((s) => s.type === 'windlass')!;
  const wy = ctx.groundY(wl.x, wl.z);
  const dg = new Geo();
  dg.push().rotX(Math.PI / 2).cyl(0, -0.2, 0, 0.13, 0.13, 0.4, WOOD, 8, WOOD_DARK).pop();
  for (let i = 0; i < 4; i++) dg.push().rotZ((i / 4) * Math.PI * 2).box(0.16, -0.02, 0.24, 0.2, 0.04, 0.04, WOOD_DARK, true).pop();
  for (let i = 0; i < 3; i++) dg.push().rotX(Math.PI / 2).cyl(0, -0.12 + i * 0.09, 0, 0.145, 0.145, 0.05, BRONZE_DEEP, 8).pop();
  const drum = new THREE.Mesh(dg.build(), mat);
  drum.name = 'rhodes-windlass';
  drum.position.set(wl.x + 0.08, wy + 0.36, wl.z + 0.08);
  group.add(drum);
  const bg = new Geo();
  bg.sphere(0, 0, 0, 0.12, ROSE, 8).cyl(0, -0.02, 0, 0.135, 0.135, 0.04, SAIL, 8);
  const ball = new THREE.Mesh(bg.build(), mat);
  ball.name = 'rhodes-signal';
  group.add(ball);

  // ── The raiders' galley, waiting off the mole. ──
  const gg = new Geo();
  galley(gg, mixHex(PITCH, '#141417', 0.4), SAIL, 'none', 'set');
  const raider = new THREE.Mesh(gg.build(), mat);
  raider.name = 'rhodes-raider';
  group.add(raider);
  // Its oars: one bank a side, each a mesh so that they can pull together.
  const og = new Geo();
  for (let i = 0; i < 7; i++) og.box(-0.42 + i * 0.13, -0.3, 0, 0.018, 0.32, 0.018, ROPE, true);
  const oars = [-1, 1].map((s) => {
    const o = new THREE.Mesh(og.build(), mat);
    o.position.set(0, 0.06, s * 0.15);
    raider.add(o);
    return o;
  });
  const seaY = ctx.groundY(mouth.x, mouth.z + 1) + WATER_Y;

  // ── The flame in Her bowl. ──
  const fg = new Geo();
  fg.cone(0, 0, 0, 0.13, 0.34, LIGHT, 7).cone(0.02, 0.02, 0.01, 0.07, 0.24, '#FFF1C4', 6);
  const flame = new THREE.Mesh(fg.build(), mat);
  flame.name = 'rhodes-flame';
  flame.position.set(map.monument.x + BOWL.x, map.monument.y + BOWL.y + 0.1, map.monument.z + BOWL.z);
  group.add(flame);

  const at = { x: 0, z: 0, dx: 0, dz: -1 };
  let u = 0,
    turn = 0,
    stroke = 0;
  return (time, rawDt) => {
    const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
    const clock = chainClock(sim),
      level = chainLevel(sim);

    // ── the chain ──
    const sag = 0.1 + (1 - ease(level)) * 0.86;
    for (let i = 0; i < LINKS; i++) {
      const v = (i + 0.5) / LINKS,
        y = CHAIN_Y - sag * 4 * v * (1 - v),
        slope = -sag * 4 * (1 - 2 * v);
      dummy.position.set(mouth.x - 0.52 + v * 1.04, y, mouth.z);
      dummy.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, Math.atan(slope));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      chain.setMatrixAt(i, dummy.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;

    // ── the ball and the drum: up is shut, down is open ──
    ball.position.set(wl.x + MAST.dx, wy + 0.36 + level * (MAST.h - 0.56), wl.z + MAST.dz + 0.045);
    const moving = level > 0.001 && level < 0.999;
    if (moving && !calm) turn += dt * (clock >= WARN ? -3 : 2);
    drum.rotation.z = turn;

    // ── the galley ──
    // How far in it should be: creeping up to the mouth through the warning, in to the stair by the landing,
    // alongside for a moment, and out again before the chain comes up.
    let want = 0;
    if (clock >= 0) {
      if (clock < WARN) want = 0.12 * (clock / WARN);
      else if (clock < LAND) want = 0.12 + 0.88 * ease((clock - WARN) / (LAND - WARN));
      else if (clock < LAND + 45) want = 1;
      else want = 1 - ease((clock - LAND - 45) / Math.max(1, END - 70 - LAND - 45));
    }
    // A wave that ends while it is on its way in sends it back out at its own pace, not in a jump.
    u = clock >= 0 || calm ? want : Math.max(0, u - dt / 3);
    along(u, at);
    const bob = calm ? 0 : Math.sin(time * 1.1) * 0.012;
    raider.position.set(at.x, seaY + bob, at.z);
    raider.rotation.y = Math.atan2(-at.dz, at.dx);
    raider.rotation.x = calm ? 0 : Math.sin(time * 0.8) * 0.03;
    // The oars pull while it moves and trail while it waits.
    const rowing = clock >= 0 && u > 0.001 && u < 0.999;
    if (rowing && !calm) stroke += dt * 4.2;
    const pull = rowing ? Math.sin(stroke) : 0;
    oars.forEach((o, i) => {
      const s = i ? 1 : -1;
      o.rotation.x = s * (-1.15 + (rowing ? Math.max(0, Math.cos(stroke)) * 0.25 : 0.1));
      o.rotation.y = s * pull * 0.3;
    });

    // ── the flame: it breathes, slowly ──
    const f = calm ? 1 : 1 + Math.sin(time * 1.7) * 0.08 + Math.sin(time * 2.9 + 1) * 0.04;
    flame.scale.set(1, f, 1);
  };
}

// ───────────────────────────── effects ─────────────────────────────

// The Telchine's hammer comes down: sparks off the anvil it is not carrying, and a ring out to the reach of it.
registerFx('temper', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.9, e.z, 14, LIGHT, 1.6, 0.5, 0.5, K.spark, 0.8);
  fx.ring(e.x, y + 0.02, e.z, 0.3, e.x2, 0.8, BRONZE, 0.5);
  fx.ring(e.x, y + 0.02, e.z, 0.2, e.x2 * 0.6, 0.6, GILT, 0.4, 0.15);
});
// Whoever it plated carries a bronze shield over their head until the temper wears off: a shape, not only a colour.
registerFx('tempered', (fx, _ctx, e) => {
  fx.during(e.v, e.id, e.x, e.z, (f, _c, x, gy, z, u) => {
    f.card(FX.shield, x, gy + 0.95 + Math.sin(u * Math.PI) * 0.05, z, 0.16, u > 0.85 ? BRONZE_DARK : GILT);
  });
});
// The Helepolis lets fly: a stone on an arc from a port to each tower it silences, and dust where it lands.
registerFx('shutterShot', (fx, ctx, e) => {
  const y0 = ctx.groundY(e.x, e.z) + 1.3,
    y1 = ctx.groundY(e.x2, e.z2) + 0.6;
  fx.during(0.45, -1, e.x, e.z, (f, _c, _px, _gy, _pz, u) => {
    f.card(FX.stone, e.x + (e.x2 - e.x) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 0.8, e.z + (e.z2 - e.z) * u, 0.14, STONE_DEEP);
  });
  fx.burst(e.x2, y1, e.z2, 8, STONE, 1.1, 0.6, 0.6, K.chunk, 0.6);
  fx.ring(e.x2, y1 - 0.55, e.z2, 0.2, 0.7, 0.7, STONE_DEEP, 0.5, 0.4);
});
registerFx('shutters', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.5, e.x2, 0.7, mixHex(HARBOUR, '#59626B', 0.7), 0.4);
});
// The drawbridge bangs down: dust off the road in front of it.
registerFx('sallyPort', (fx, _ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 12, STONE, 1.2, 0.7, 0.7, K.chunk, 0.5);
  fx.ring(e.x, y + 0.02, e.z, 0.3, 1.3, 0.8, WOOD, 0.45);
});
// Stripped for scrap: its plates come away and fall, turning.
registerFx('stripped', (fx, _ctx, e, y) => {
  const iron = mixHex(HARBOUR, '#59626B', 0.7);
  fx.burst(e.x, y + 1.4, e.z, 16, iron, 1.5, 1.1, 0.9, K.shield, 0.9);
  fx.burst(e.x, y + 0.8, e.z, 10, shiftHex(iron, 0.08), 1.2, 0.9, 0.8, K.chunk, 0.7);
  fx.ring(e.x, y + 0.02, e.z, 0.4, 1.6, 1, iron, 0.45);
});
// The chain: rings on the sea stair where the crew will come ashore while the ball comes down, a slow ring in the
// mouth as the chain goes under, and a splash and a ring at the stair when the keel touches.
registerFx('stageEventWarn:chain', (fx, ctx, e, y) => {
  for (let i = 0; i < 4; i++) fx.ring(e.x, y + 0.02, e.z, 0.2, 0.9, 1.2, i % 2 ? SAIL : ROSE, 0.55, i * 1.1);
  const m = ctx.map.monument;
  fx.ring(m.x - STANCE / 2, WATER_Y + 0.02, m.z, 0.2, 0.8, 1.4, SAIL, 0.5);
});
registerFx('stageEvent:chain', (fx, ctx) => {
  const m = ctx.map.monument;
  fx.ring(m.x - STANCE / 2, WATER_Y + 0.02, m.z, 0.3, 1.2, 1.2, FOAM, 0.5);
  fx.burst(m.x - STANCE / 2, WATER_Y + 0.1, m.z, 8, FOAM, 0.8, 0.6, 0.5, K.drop, 0.7);
});
registerFx('chainLanding', (fx, _ctx, e, y) => {
  fx.ring(e.x, y + 0.02, e.z, 0.2, 1, 0.8, ROSE, 0.55);
  fx.burst(e.x, WATER_Y + 0.1, e.z + 0.6, 10, FOAM, 0.9, 0.6, 0.5, K.drop, 0.7);
});
registerFx('chainUp', (fx, _ctx, e) => {
  fx.ring(e.x - STANCE / 2, WATER_Y + 0.02, e.z, 1, 0.3, 0.8, SAIL, 0.4);
});

export const rhodes: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Sling Boy: a short sun-bleached tunic and the sling tied round his head.
    runner: { body: mixHex(HONEY, SAIL, 0.3), trim: ROSE, prop: ROPE, head: 2, features: ['eyes'], pale: DARK },
    // Sea Raider: sunburnt, in a leather cap, with a neckcloth.
    soldier: { body: mixHex(HARBOUR, '#2C3A48', 0.45), trim: WOOD, prop: BRONZE_DARK, head: 1, features: ['eyes', 'scarf'], pale: SAIL },
    // Mantlet Bearer: behind a wicker screen as wide as he is.
    shieldbearer: { body: CYPRESS, trim: BRONZE, prop: mixHex(ROPE, WOOD, 0.4), head: 0, features: ['eyes'], slab: true },
    // Flying Fish: silver and blue, all fin.
    flyer: { body: mixHex(SAIL, HARBOUR, 0.3), trim: HARBOUR, prop: mixHex(SAIL, HARBOUR, 0.55), head: -1, features: ['gills', 'tail', 'eye'], pale: DARK },
    // Ram Tortoise: a timber roof on wheels, and a bronze ram's head with its horns.
    brute: { body: WOOD, trim: BRONZE, prop: WOOD_DARK, head: -1, features: ['shell', 'bullHorns'], pale: GILT },
  },
  eggs: {
    // The rose: five petals round a gilt heart, on a stem with two leaves.
    'rhodes.rose': (g) => {
      g.cyl(0, 0, 0, 0.012, 0.012, 0.16, CYPRESS, 4);
      g.push().at(0.03, 0.07, 0).rotZ(-0.9).box(0, 0, 0, 0.03, 0.09, 0.012, CYPRESS).pop();
      g.push().at(-0.03, 0.1, 0).rotZ(0.9).box(0, 0, 0, 0.03, 0.09, 0.012, CYPRESS).pop();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.sphere(Math.cos(a) * 0.055, 0.19, Math.sin(a) * 0.055, 0.05, i % 2 ? ROSE : shiftHex(ROSE, 0.06), 5);
      }
      g.sphere(0, 0.21, 0, 0.035, GILT, 5);
    },
    // The spare thumb: bronze, lying on its side, as long as a man's arm.
    'rhodes.thumb': (g) => {
      g.push().at(0, 0.07, 0).rotY(0.5).rotZ(Math.PI / 2 - 0.12);
      g.cyl(0, -0.14, 0, 0.075, 0.065, 0.16, BRONZE, 7).cyl(0, 0.02, 0, 0.065, 0.058, 0.12, BRONZE_LIGHT, 7);
      g.sphere(0, 0.14, 0, 0.058, BRONZE, 6);
      g.box(0, 0.1, 0.05, 0.07, 0.07, 0.012, GILT);
      g.pop();
    },
    // The dolphin: its back and fin out of the water, and a ring where it broke the surface.
    'rhodes.dolphin': (g) => {
      const y = WATER_Y - 0.05,
        grey = mixHex(HARBOUR, '#8FA3B0', 0.6);
      g.disc(0, y + 0.008, 0, 0.24, FOAM, 12, 0.17);
      g.push().at(0, y, 0).rotY(-0.6).scale(1, 0.7, 0.55);
      g.dome(0, 0, 0, 0.17, grey, 8, 3, 1);
      g.pop();
      g.push().at(0, y + 0.08, 0).rotY(-0.6).rotZ(0.5).box(0, 0, 0, 0.05, 0.1, 0.02, shiftHex(grey, -0.06)).pop();
      g.push().at(0.13, y + 0.02, -0.09).rotY(-0.6).box(0, 0, 0, 0.1, 0.035, 0.05, grey).pop();
    },
  },
  skyShapes: [
    // Far: a white-gold morning sun, the sea to its edge, and the mainland across the strait.
    {
      depth: 0, name: 'sun', css: `left:14%;top:9%;width:24vmin;height:24vmin;border-radius:50%;background:radial-gradient(#FFFBEA 22%,rgba(255,240,196,.6) 44%,rgba(255,240,196,0) 70%)`,
      motion: { kind: 'breathe', period: 24, amount: 0.15 },
    },
    {
      depth: 0, name: 'horizon',
      css: `left:-8%;bottom:-8%;width:116%;height:calc(${HORIZON} + 8%);background:linear-gradient(${mixHex(HARBOUR, SKY1, 0.72)},${mixHex(HARBOUR, SKY1, 0.5)} 9vmin,${mixHex(HARBOUR, SKY1, 0.3)})`,
    },
    { depth: 0, name: 'coast', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:15vmin;background:${COAST} 0 100%/110vmin 15vmin repeat-x;opacity:.75` },
    // Mid: islets, sails far out, and small high clouds.
    { depth: 1, name: 'islets', css: `left:-8%;bottom:calc(${HORIZON} - .4vmin);width:116%;height:6vmin;background:${ISLETS} 0 100%/90vmin 6vmin repeat-x;opacity:.6` },
    { depth: 1, name: 'sails', css: `left:-8%;bottom:calc(${HORIZON} - 1.6vmin);width:116%;height:2.2vmin;background:${SAILS} 0 100%/120vmin 2.2vmin repeat-x;opacity:.7`, motion: { kind: 'sway', period: 40, x: 3 } },
    { depth: 1, css: `left:46%;top:12%;width:44vmin;height:9vmin;${CLOUD};opacity:.6`, motion: { kind: 'cross', period: 520 } },
    { depth: 1, css: `left:4%;top:30%;width:34vmin;height:7vmin;${CLOUD};opacity:.5`, motion: { kind: 'cross', period: 600 } },
    // Near: the glitter on the water under the sun, and a little haze along the line of the sea.
    {
      depth: 2, name: 'glitter',
      css: `left:6%;bottom:calc(${HORIZON} - 7vmin);width:40vmin;height:6vmin;background:repeating-linear-gradient(rgba(255,251,234,.35) 0 .25vmin,rgba(255,251,234,0) .25vmin 1.2vmin);border-radius:50%;opacity:.45`,
      motion: { kind: 'breathe', period: 9, amount: 0.3 },
    },
    {
      depth: 2, name: 'haze',
      css: `left:-10%;bottom:calc(${HORIZON} - 3vmin);width:120%;height:9vmin;background:linear-gradient(rgba(255,255,255,0),rgba(247,233,198,.55),rgba(255,255,255,0))`,
      motion: { kind: 'breathe', period: 20, amount: 0.25 },
    },
    { depth: 2, css: `left:68%;top:24%;width:30vmin;height:6vmin;${CLOUD};opacity:.45`, motion: { kind: 'cross', period: 460 } },
    { depth: 0, name: 'zenith', css: `left:-8%;top:-8%;width:116%;height:32%;background:linear-gradient(${SKY0},rgba(134,193,222,0));opacity:.6` },
    { depth: 0, name: 'glow', css: `left:-8%;bottom:calc(${HORIZON} + 6vmin);width:116%;height:16vmin;background:linear-gradient(rgba(247,233,198,0),${SKY2});opacity:.5` },
  ],
  /** The Champion as a marine of the island's fleet: a white linen corselet, a rose cloak and a bronze helmet with a crest. */
  champion(g) {
    for (const s of [-0.1, 0.1]) g.box(s, 0, 0, 0.13, 0.42, 0.15, mixHex(HONEY, BRONZE, 0.35)).box(s, 0, 0.02, 0.14, 0.2, 0.16, BRONZE);
    g.box(0, 0.38, 0, 0.5, 0.56, 0.3, SAIL, false, MARBLE_SHADE);
    for (let i = 0; i < 5; i++) g.box(-0.2 + i * 0.1, 0.38, 0.152, 0.08, 0.14, 0.004, i % 2 ? MARBLE_SHADE : SAIL);
    g.box(0, 0.6, 0.152, 0.5, 0.05, 0.004, BRONZE);
    g.box(-0.31, 0.5, 0, 0.13, 0.42, 0.15, mixHex(HONEY, BRONZE, 0.35)).box(0.31, 0.5, 0, 0.13, 0.42, 0.15, mixHex(HONEY, BRONZE, 0.35));
    g.box(0, 0.36, -0.17, 0.52, 0.6, 0.04, ROSE, false, shiftHex(ROSE, -0.06));
    g.sphere(0, 1.08, 0, 0.15, mixHex(HONEY, '#D9A87A', 0.5), 6);
    g.dome(0, 1.1, 0, 0.165, BRONZE, 8, 3, 1);
    g.box(0, 1.02, 0.14, 0.04, 0.12, 0.03, BRONZE);
    for (let i = 0; i < 5; i++) g.box(0, 1.26 + Math.sin((i / 4) * Math.PI) * 0.06, -0.14 + i * 0.07, 0.04, 0.1, 0.07, ROSE);
  },
  animate,
};
