import * as THREE from 'three';
import { DRIFT, india as def } from '../../data/worlds/india';
import type { Palette } from '../../data/types';
import { cloudsOf, gathering, type Cloud } from '../../sim/events/india';
import { GameMap, type Tile } from '../../sim/map';
import { registerBoss } from '../bosses';
import { brassTusker } from '../bosses/brassTusker';
import { jewelledPeacock } from '../bosses/jewelledPeacock';
import { mixHex, shiftHex } from '../color';
import { K as KIND, registerFx } from '../fx/effects';
import { Geo, flatMaterial } from '../geo';
import type { AnimateCtx, Animator, BridgeSpan, WorldArt } from './types';

registerBoss('jewelledPeacock', jewelledPeacock);
registerBoss('brassTusker', brassTusker);

/**
 * Maharaja India: a palace court at dusk. The ground and the walls are rose sandstone, the road and everything
 * fine is white marble, the domes are marigold, the water and the birds are peacock, and the sky behind is
 * indigo. With a palette this rich the rule is that colour is spent on small things: the big surfaces are rose
 * and white, so the road stays the palest ribbon on the island.
 */
const C = def.palette.colors;
const MARIGOLD = C.marigold!,
  PEACOCK = C.peacock!,
  SAND = C.sandstone!,
  MARBLE = C.marble!,
  INDIGO = C.indigo!,
  LEAF = C.leaf!;
const SAND_DARK = shiftHex(SAND, -0.1);
const SAND_DEEP = shiftHex(SAND, -0.2);
const STEP = shiftHex(SAND, 0.05);
const MARBLE_SHADE = shiftHex(MARBLE, -0.07);
const GILT = shiftHex(MARIGOLD, 0.04);
const BRASS = mixHex(MARIGOLD, '#7A5A22', 0.4);
const DARK = '#22234A';
const WOOD = '#6A4630';
const GLOW = '#FFE9B0';
/** The festival's powders: marigold, the rose of the walls pushed towards pink, and peacock made bright enough to stay a colour when it lies over rose stone. */
const PINK = '#E0689A';
const POWDER = [MARIGOLD, PINK, '#3FC4CC'];

const MAP = new GameMap(def.map);
/** Her is drawn larger than life; the lantern's height is shared with the animator. */
const HER = 1.22,
  LAMP_Y = 2.45;

/** Repeatable scatter: the court must not change between visits. */
const rnd = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const isPath = (t: Tile | undefined): boolean => !!t && (t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT');
const groundAt = (x: number, z: number): number => MAP.tile(Math.round(x), Math.round(z))?.y ?? 0;
/** The stepwell: its landing and its floor (the rim, with the road along its north side, is court). */
const inWell = (t: Tile | undefined): boolean => !!t && t.x >= 12 && t.x <= 19 && t.z >= 7 && t.z <= 11;

/**
 * A scalloped arch as a shallow dark recess on a face that looks along local +z, its foot at the origin: a tall
 * opening, a lobe on each shoulder, a taller one between them and a point. The outline is the ornament.
 */
function scallop(g: Geo, w: number, h: number, hex: string): void {
  const d = 0.014,
    z = d / 2;
  g.box(0, 0, z, w, h * 0.62, d, hex);
  g.box(-w * 0.3, h * 0.62, z, w * 0.36, h * 0.13, d, hex).box(w * 0.3, h * 0.62, z, w * 0.36, h * 0.13, d, hex);
  g.box(0, h * 0.62, z, w * 0.5, h * 0.25, d, hex).pyramid(0, h * 0.87, z, w * 0.28, h * 0.13, d, hex);
}

/** A pierced screen on a face that looks along local +z: a marble panel with a lattice of small diamond openings. */
function jali(g: Geo, w: number, h: number): void {
  g.box(0, 0, 0.008, w, h, 0.016, MARBLE);
  const nx = Math.max(2, Math.round(w / 0.11)),
    ny = Math.max(2, Math.round(h / 0.11));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      g.push()
        .at(-w / 2 + ((i + 0.5) * w) / nx, ((j + 0.5) * h) / ny, 0.018)
        .rotZ(Math.PI / 4)
        .box(0, -0.022, 0, 0.044, 0.044, 0.006, (i + j) % 2 ? DARK : INDIGO)
        .pop();
}

/** Run `draw` on a face that looks along +z (or along +x when `side` is set), with local +z pointing out of it. */
function onFace(g: Geo, x: number, y: number, z: number, side: boolean, draw: () => void): void {
  g.push().at(x, y, z);
  if (side) g.rotY(Math.PI / 2);
  draw();
  g.pop();
}

/** An onion dome on a short drum with a finial: `r` is the drum's radius. It stands about 2.1 r tall with its finial. */
function onion(g: Geo, x: number, y: number, z: number, r: number, hex = MARIGOLD): void {
  g.cyl(x, y, z, r * 0.92, r * 0.92, r * 0.2, MARBLE, 10);
  g.cyl(x, y + r * 0.2, z, r * 0.92, r * 1.06, r * 0.3, hex, 10);
  g.dome(x, y + r * 0.5, z, r * 1.06, hex, 10, 4, 1.05);
  g.cyl(x, y + r * 1.58, z, r * 0.12, r * 0.08, r * 0.14, GILT, 6).sphere(x, y + r * 1.8, z, r * 0.11, GILT, 6);
  g.box(x, y + r * 1.86, z, r * 0.05, r * 0.3, r * 0.05, GILT);
}

/** A chhatri: an open pavilion of four slender posts under a deep eave and a dome. About 1.1 k tall. */
function chhatri(g: Geo, x: number, y: number, z: number, k: number, hex = MARIGOLD): void {
  g.box(x, y, z, 0.64 * k, 0.06 * k, 0.64 * k, MARBLE);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.box(x + sx * 0.25 * k, y + 0.06 * k, z + sz * 0.25 * k, 0.05 * k, 0.4 * k, 0.05 * k, MARBLE);
  g.box(x, y + 0.46 * k, z, 0.84 * k, 0.04 * k, 0.84 * k, MARBLE_SHADE, true).box(x, y + 0.5 * k, z, 0.6 * k, 0.04 * k, 0.6 * k, MARBLE);
  onion(g, x, y + 0.54 * k, z, 0.24 * k, hex);
}

/** A heap of marigolds: a few small blooms, the middle one tallest. */
function blooms(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.dome(x, y, z, 0.07 * k, MARIGOLD, 6, 2).dome(x + 0.08 * k, y, z + 0.03 * k, 0.05 * k, GILT, 5, 2).dome(x - 0.06 * k, y, z + 0.06 * k, 0.05 * k, MARIGOLD, 5, 2);
}

/** A peacock at rest, facing local +z: a small blue body, a long neck with a crest, and the train laid out behind. */
function peacock(g: Geo, k: number): void {
  g.box(-0.03 * k, 0, 0, 0.012 * k, 0.1 * k, 0.012 * k, BRASS).box(0.03 * k, 0, 0, 0.012 * k, 0.1 * k, 0.012 * k, BRASS);
  g.push().at(0, 0.15 * k, 0).scale(1, 0.85, 1.5).sphere(0, 0, 0, 0.075 * k, PEACOCK, 7).pop();
  g.push().at(0, 0.18 * k, 0.09 * k).rotX(0.25).box(0, 0, 0, 0.03 * k, 0.17 * k, 0.03 * k, PEACOCK).pop();
  g.sphere(0, 0.37 * k, 0.14 * k, 0.035 * k, PEACOCK, 6).box(0, 0.36 * k, 0.19 * k, 0.014 * k, 0.014 * k, 0.04 * k, GILT);
  for (const dx of [-0.02, 0, 0.02]) g.box(dx * k, 0.4 * k, 0.13 * k, 0.006 * k, 0.05 * k, 0.006 * k, GILT);
  // The train: a long tapering fan on the ground with three rows of eyes.
  g.push().at(0, 0.13 * k, -0.08 * k).rotX(-0.22);
  g.box(0, -0.01 * k, -0.2 * k, 0.1 * k, 0.02 * k, 0.4 * k, LEAF).box(0, -0.012 * k, -0.36 * k, 0.17 * k, 0.02 * k, 0.24 * k, shiftHex(LEAF, 0.04));
  for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) g.box(j * 0.045 * k, 0.012 * k, (-0.2 - i * 0.1) * k, 0.024 * k, 0.008 * k, 0.024 * k, (i + j) % 2 ? MARIGOLD : PEACOCK);
  g.pop();
}

const scenery: WorldArt['scenery'] = {
  /**
   * The terrace wall, dressed on the faces the camera sees: a blind scalloped arch to every bay, a marble string
   * course and a marigold garland looped under it. Nothing is put on a face that a stair climbs.
   */
  walls(g) {
    for (const t of MAP.tiles) {
      if (t.type === 'VOID' || t.type === 'WATER') continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'VOID' || t.y - nb.y < 0.9 || (isPath(t) && isPath(nb))) continue;
        const side = dx === 1,
          h = t.y - nb.y;
        onFace(g, t.x + dx * 0.5, nb.y, t.z + dz * 0.5, side, () => {
          scallop(g, 0.56, h * 0.74, SAND_DEEP);
          g.box(0, h - 0.17, 0.02, 1, 0.05, 0.04, MARBLE);
          for (const s of [-0.36, -0.12, 0.12, 0.36]) g.box(s, h - 0.25 - (Math.abs(s) < 0.2 ? 0.035 : 0), 0.012, 0.07, 0.05, 0.024, MARIGOLD);
          g.box(-0.5, 0, 0.02, 0.07, h - 0.17, 0.04, SAND_DARK);
        });
      }
    }
  },

  /**
   * The stepwell. Each side of the landing gets a half step against the court above it, so the well goes down in
   * four treads; and every low wall the camera faces carries the mark of a stepwell, a little pyramid of steps in
   * relief. Shape tells the well from the court, not colour: both are the same stone.
   */
  stepwell(g) {
    for (const t of MAP.tiles) {
      if (!inWell(t)) continue;
      // The upper tread, on landing tiles that are not road or building ground.
      if (t.y === 0.5 && t.type === 'SCENERY')
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const out = MAP.tile(t.x + dx, t.z + dz);
          if (!out || inWell(out) || out.y < 1) continue;
          g.box(t.x + dx * 0.25, t.y, t.z + dz * 0.25, dx ? 0.5 : 1, 0.25, dz ? 0.5 : 1, STEP);
        }
    }
    // Water shut in between two banks is drawn by the stage as all foam. Give such tiles their colour back, with
    // the foam left as a rim and two ripple marks, so the pool and the cross channel read as water.
    const land = (x: number, z: number): boolean => {
      const n = MAP.tile(x, z);
      return !!n && n.type !== 'VOID' && n.type !== 'WATER';
    };
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER') continue;
      const xm = land(t.x - 1, t.z), xp = land(t.x + 1, t.z), zm = land(t.x, t.z - 1), zp = land(t.x, t.z + 1);
      if (!((xm || zp) && (xp || zp) && (xp || zm) && (xm || zm))) continue;
      const y = t.y - 0.094,
        x0 = t.x - (xm ? 0.4 : 0.5), x1 = t.x + (xp ? 0.4 : 0.5), z0 = t.z - (zm ? 0.4 : 0.5), z1 = t.z + (zp ? 0.4 : 0.5);
      g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], PEACOCK, true);
      g.box(t.x - 0.1, y, t.z - 0.14, 0.34, 0.003, 0.03, shiftHex(PEACOCK, 0.12)).box(t.x + 0.12, y, t.z + 0.18, 0.26, 0.003, 0.03, shiftHex(PEACOCK, 0.12));
    }
    // The relief, on every half-unit wall of the well that looks at the camera.
    for (const t of MAP.tiles) {
      if (t.type === 'VOID' || t.type === 'WATER') continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || !inWell(nb) || Math.abs(t.y - nb.y - 0.5) > 0.01 || (isPath(t) && isPath(nb))) continue;
        onFace(g, t.x + dx * 0.5, nb.y, t.z + dz * 0.5, dx === 1, () => {
          for (let i = 0; i < 5; i++) g.box(-0.32 + i * 0.16, 0, 0.02, 0.16, 0.1 + (2 - Math.abs(i - 2)) * 0.1, 0.04, i % 2 ? MARBLE : MARBLE_SHADE);
        });
      }
    }
  },

  /**
   * The garden: clipped beds of marigold in the one quarter nothing is built on, and a marble kerb along both
   * banks of every channel, flat to the ground.
   */
  gardens(g) {
    for (const [x, z] of [[3, 6], [2, 7], [3, 9], [2, 10]] as const) {
      const y = groundAt(x, z);
      g.box(x, y, z, 0.86, 0.07, 0.86, LEAF, false, shiftHex(LEAF, -0.03));
      g.box(x, y, z, 0.66, 0.085, 0.66, shiftHex(LEAF, 0.05));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.dome(x - 0.2 + i * 0.2, y + 0.085, z - 0.2 + j * 0.2, 0.055, (i + j) % 2 ? MARIGOLD : PINK, 5, 2);
    }
    for (const t of MAP.tiles) {
      if (t.type !== 'WATER') continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nb = MAP.tile(t.x + dx, t.z + dz);
        if (!nb || nb.type === 'WATER' || nb.type === 'VOID' || nb.y <= t.y || isPath(nb)) continue;
        g.box(t.x + dx * 0.55, nb.y, t.z + dz * 0.55, dx ? 0.1 : 1, 0.014, dz ? 0.1 : 1, MARBLE);
      }
    }
  },

  // The palace's back range: one long hall of rose stone, a scalloped window to every bay under a deep eave,
  // a parapet of small points, and four marble domes along the roof.
  range(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 18,
      w = n - 0.12,
      z = it.z - 0.02,
      d = 0.94,
      h = 0.86,
      f = z + d / 2;
    g.box(it.x, y, z, w, h, d, SAND);
    g.box(it.x, y, f + 0.02, w, 0.12, 0.05, SAND_DARK);
    for (let i = 0; i < n; i++) {
      const x = it.x - w / 2 + ((i + 0.5) * w) / n;
      onFace(g, x, y + 0.2, f, false, () => {
        scallop(g, 0.5, 0.48, DARK);
        if (i % 3 === 1) g.box(0, 0.02, 0.02, 0.3, 0.3, 0.012, GLOW);
        g.box(0, -0.06, 0.05, 0.62, 0.05, 0.1, MARBLE);
      });
      g.box(x - w / n / 2, y, f + 0.015, 0.07, h, 0.03, SAND_DARK);
    }
    // The east end, which the camera also sees.
    onFace(g, it.x + w / 2, y + 0.2, z, true, () => scallop(g, 0.5, 0.48, DARK));
    g.box(it.x, y + h - 0.2, f + 0.09, w + 0.1, 0.05, 0.2, MARBLE).box(it.x, y + h, z, w + 0.06, 0.07, d + 0.06, MARBLE_SHADE, false, SAND_DARK);
    for (let i = 0; i < n * 2; i++) g.pyramid(it.x - w / 2 + ((i + 0.5) * w) / (n * 2), y + h + 0.07, f, 0.2, 0.13, 0.06, MARBLE);
    // The roof's domes are marble: the one marigold dome on the skyline is Hers.
    for (const dx of [-6.1, -3.1, 2.9, 6.9]) onion(g, it.x + dx, y + h + 0.07, z - 0.08, 0.3, MARBLE);
    chhatri(g, it.x - w / 2 + 0.5, y + h + 0.07, z, 0.8, MARBLE);
    chhatri(g, it.x + w / 2 - 0.5, y + h + 0.07, z, 0.8, MARBLE);
  },

  // The east wing: a lower hall behind pierced screens, a flat roof with a pavilion at each end of it.
  wing(g, it) {
    const y = groundAt(it.x, it.z),
      n = it.n ?? 8,
      w = n * 0.975,
      z = 2.42,
      d = 1.9,
      h = 0.8,
      f = z + d / 2;
    g.box(it.x, y, z, w, h, d, SAND);
    for (let i = 0; i < n; i++) {
      const x = it.x - w / 2 + ((i + 0.5) * w) / n;
      onFace(g, x, y + 0.16, f, false, () => jali(g, 0.62, 0.42));
      g.box(x - w / n / 2, y, f + 0.02, 0.09, h, 0.04, SAND_DARK);
    }
    for (const dz of [-0.45, 0.45]) onFace(g, it.x + w / 2, y + 0.16, z + dz, true, () => jali(g, 0.62, 0.42));
    g.box(it.x, y + h - 0.12, f + 0.08, w + 0.08, 0.04, 0.18, MARBLE).box(it.x, y + h, z, w + 0.04, 0.06, d + 0.04, MARBLE_SHADE, false, SAND_DARK);
    chhatri(g, it.x - w / 2 + 0.5, y + h + 0.06, z + 0.5, 0.62, PEACOCK);
    chhatri(g, it.x + w / 2 - 0.5, y + h + 0.06, z + 0.5, 0.62, PEACOCK);
    onion(g, it.x, y + h + 0.06, z - 0.2, 0.3, PEACOCK);
  },

  chhatri(g, it) {
    chhatri(g, it.x, groundAt(it.x, it.z), it.z, it.scale);
  },

  // A small garden pavilion on the west terrace: a chhatri on a stepped base with a bench of cushions inside.
  kiosk(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.8, 0.07, 0.8, MARBLE_SHADE);
    chhatri(g, it.x, y + 0.07, it.z, 0.9, PEACOCK);
    g.box(it.x, y + 0.13, it.z, 0.3, 0.08, 0.3, PINK, false, MARIGOLD);
  },

  // Two brass urns heaped with marigolds.
  urns(g, it) {
    const y = groundAt(it.x, it.z);
    for (const [dx, dz, k] of [[-0.22, 0.2, 1], [0.2, 0.26, 0.8]] as const) {
      g.cyl(it.x + dx, y, it.z + dz, 0.07 * k, 0.12 * k, 0.16 * k, BRASS, 7).cyl(it.x + dx, y + 0.16 * k, it.z + dz, 0.12 * k, 0.09 * k, 0.05 * k, GILT, 7);
      blooms(g, it.x + dx, y + 0.2 * k, it.z + dz, k);
    }
  },

  // Behind Her: a low marble balustrade with a lamp pillar at each end, so the tower stands in its own little yard.
  plinth(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z - 0.3, 2.6, 0.2, 0.08, MARBLE);
    for (let i = 0; i < 9; i++) g.box(it.x - 1.2 + i * 0.3, y + 0.2, it.z - 0.3, 0.07, 0.07, 0.07, MARBLE_SHADE);
    for (const s of [-1.3, 1.3]) g.box(it.x + s, y, it.z - 0.3, 0.14, 0.5, 0.14, MARBLE).pyramid(it.x + s, y + 0.5, it.z - 0.3, 0.18, 0.12, 0.18, MARIGOLD);
  },

  // The grand stair below Her, for show: four marble treads the width of three tiles, a garlanded newel each side.
  grandStair(g, it) {
    const y = groundAt(it.x, it.z);
    for (let i = 0; i < 4; i++) g.box(it.x, y, it.z - 0.5 + 0.11 + i * 0.2, 2.5 - i * 0.12, 1 - i * 0.25, 0.2, i % 2 ? MARBLE_SHADE : MARBLE);
    for (const s of [-1.36, 1.36]) {
      g.box(it.x + s, y, it.z - 0.1, 0.16, 0.62, 0.16, SAND_DARK).box(it.x + s, y + 0.62, it.z - 0.1, 0.22, 0.05, 0.22, MARBLE);
      g.cyl(it.x + s, y + 0.67, it.z - 0.1, 0.05, 0.08, 0.1, BRASS, 6);
      blooms(g, it.x + s, y + 0.77, it.z - 0.1, 0.8);
    }
    // A runner of marigold down the middle: three lozenges to a tread.
    for (let i = 0; i < 4; i++) g.box(it.x, y + 1 - i * 0.25 + 0.002, it.z - 0.5 + 0.11 + i * 0.2, 0.5, 0.006, 0.12, MARIGOLD);
  },

  // A festival awning: a peacock cloth with a marigold fringe on four poles, cushions and two drums under it.
  awning(g, it) {
    const y = groundAt(it.x, it.z);
    for (const [dx, dz] of [[-0.8, -0.3], [0.8, -0.3], [-0.8, 0.32], [0.8, 0.32]] as const) g.box(it.x + dx, y, it.z + dz, 0.04, dz < 0 ? 0.74 : 0.6, 0.04, WOOD);
    g.quad([it.x - 0.88, y + 0.6, it.z + 0.38], [it.x + 0.88, y + 0.6, it.z + 0.38], [it.x + 0.88, y + 0.74, it.z - 0.36], [it.x - 0.88, y + 0.74, it.z - 0.36], PEACOCK);
    for (let i = 0; i < 9; i++) g.box(it.x - 0.8 + i * 0.2, y + 0.52, it.z + 0.38, 0.1, 0.08, 0.02, i % 2 ? MARIGOLD : MARBLE);
    g.box(it.x - 0.3, y, it.z, 0.5, 0.06, 0.36, PINK, false, MARIGOLD).box(it.x - 0.44, y + 0.06, it.z - 0.08, 0.16, 0.07, 0.16, MARBLE);
    g.cyl(it.x + 0.3, y, it.z + 0.04, 0.07, 0.09, 0.14, WOOD, 7, MARBLE).cyl(it.x + 0.5, y, it.z - 0.02, 0.09, 0.11, 0.11, BRASS, 7, MARBLE);
  },

  // The gate: a tower either side of the way in, banded in marble, each under a small dome. No lintel: the road
  // stays open to the sky, and nothing hangs where a tall walker's head would be.
  gate(g, it) {
    for (const z of [it.z, it.z + 2]) {
      const y = groundAt(it.x, z),
        zz = z + (z === it.z ? 0.1 : -0.1);
      g.box(it.x, y, zz, 0.62, 1.1, 0.62, SAND);
      g.box(it.x, y, zz, 0.68, 0.12, 0.68, SAND_DARK).box(it.x, y + 0.72, zz, 0.66, 0.05, 0.66, MARBLE);
      onFace(g, it.x, y + 0.2, zz + 0.31, false, () => scallop(g, 0.3, 0.44, DARK));
      onFace(g, it.x + 0.31, y + 0.2, zz, true, () => scallop(g, 0.3, 0.44, DARK));
      g.box(it.x, y + 1.1, zz, 0.76, 0.05, 0.76, MARBLE);
      onion(g, it.x, y + 1.15, zz, 0.26);
    }
  },

  // A parade elephant waiting by the gate: grey, in a marigold cloth with a peacock border. An animal, standing.
  elephant(g, it) {
    const y = groundAt(it.x, it.z),
      hide = '#8F8A92',
      k = it.scale * 0.62;
    g.push().at(it.x, y, it.z).rotY(it.rot).scale(k);
    for (const [x, z] of [[-0.24, 0.36], [0.24, 0.36], [-0.24, -0.36], [0.24, -0.36]] as const) g.cyl(x, 0, z, 0.15, 0.14, 0.6, hide, 7);
    g.box(0, 0.55, 0, 0.74, 0.56, 1.1, hide);
    g.push().at(0, 1.1, 0).scale(1, 0.4, 1.4).dome(0, 0, 0, 0.37, hide, 8, 3).pop();
    g.box(0, 0.6, 0, 0.78, 0.56, 0.62, MARIGOLD).box(0, 0.6, 0, 0.8, 0.08, 0.66, PEACOCK).box(0, 1.16, 0, 0.5, 0.06, 0.5, PINK);
    // Head, ears, trunk and tusks.
    g.box(0, 0.7, 0.72, 0.5, 0.52, 0.4, hide);
    for (const s of [-1, 1]) {
      g.push().at(s * 0.27, 0.9, 0.62).rotY(s * 0.5).box(s * 0.16, -0.3, 0, 0.34, 0.46, 0.04, shiftHex(hide, -0.05)).pop();
      g.push().at(s * 0.15, 0.74, 0.9).rotX(1.9).cyl(0, 0, 0, 0.045, 0.02, 0.3, MARBLE, 5).pop();
    }
    for (let i = 0; i < 5; i++) g.box(0, 0.62 - i * 0.14, 0.96 + (i > 3 ? 0.06 : 0), 0.18 - i * 0.02, 0.14, 0.18 - i * 0.02, hide);
    g.box(0, 1.02, 0.925, 0.2, 0.2, 0.012, GILT);
    g.pop();
  },

  // Three festival pennants on poles: each a different shape as well as a different colour.
  banners(g, it) {
    const y = groundAt(it.x, it.z);
    [
      [-0.26, 0.86, MARIGOLD],
      [0, 0.74, PEACOCK],
      [0.26, 0.8, PINK],
    ].forEach(([dx, h, hex], i) => {
      const x = it.x + (dx as number),
        top = y + (h as number);
      g.box(x, y, it.z, 0.03, h as number, 0.03, WOOD);
      if (i === 0) g.tri(x, top, it.z, x, top - 0.22, it.z, x + 0.3, top - 0.11, it.z, hex as string, true).tri(x, top, it.z, x + 0.3, top - 0.11, it.z, x, top - 0.22, it.z, hex as string, true);
      else if (i === 1) g.box(x + 0.13, top - 0.2, it.z, 0.24, 0.2, 0.012, hex as string);
      else g.box(x + 0.1, top - 0.14, it.z, 0.18, 0.14, 0.012, hex as string).box(x + 0.24, top - 0.14, it.z, 0.1, 0.05, 0.012, hex as string).box(x + 0.24, top - 0.05, it.z, 0.1, 0.05, 0.012, hex as string);
    });
  },

  // Brass water jars, and a basket of marigolds.
  jars(g, it) {
    const y = groundAt(it.x, it.z);
    for (const [dx, dz, k] of [[-0.2, -0.1, 1], [0.12, -0.2, 0.8], [0.2, 0.14, 0.9]] as const) {
      g.cyl(it.x + dx, y, it.z + dz, 0.07 * k, 0.11 * k, 0.12 * k, BRASS, 7);
      g.cyl(it.x + dx, y + 0.12 * k, it.z + dz, 0.11 * k, 0.05 * k, 0.1 * k, BRASS, 7).cyl(it.x + dx, y + 0.22 * k, it.z + dz, 0.05 * k, 0.07 * k, 0.04 * k, GILT, 7);
    }
    g.cyl(it.x - 0.12, y, it.z + 0.24, 0.09, 0.12, 0.08, WOOD, 7);
    blooms(g, it.x - 0.12, y + 0.08, it.z + 0.24, 0.9);
  },

  // A lantern post: a marble pillar with a pierced brass lantern. The light in it is the animator's.
  lantern(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.16, 0.08, 0.16, MARBLE_SHADE).box(it.x, y + 0.08, it.z, 0.07, 0.5, 0.07, MARBLE);
    g.box(it.x, y + 0.58, it.z, 0.16, 0.03, 0.16, BRASS).box(it.x, y + 0.61, it.z, 0.11, 0.14, 0.11, GLOW).pyramid(it.x, y + 0.75, it.z, 0.17, 0.09, 0.17, BRASS);
    for (const s of [-1, 1]) g.box(it.x + s * 0.055, y + 0.61, it.z + 0.056, 0.016, 0.14, 0.012, BRASS);
  },

  // The fountain at the head of the cross channel: a marble basin, a stem and a single quiet jet.
  fountain(g, it) {
    const y = groundAt(it.x, it.z);
    g.cyl(it.x, y, it.z, 0.34, 0.3, 0.12, MARBLE, 10, PEACOCK).cyl(it.x, y + 0.06, it.z, 0.07, 0.05, 0.22, MARBLE, 6);
    g.cyl(it.x, y + 0.28, it.z, 0.13, 0.06, 0.04, MARBLE, 8, PEACOCK).box(it.x, y + 0.32, it.z, 0.025, 0.16, 0.025, shiftHex(PEACOCK, 0.2));
  },

  // A marble planter with a clipped shrub and a ring of marigolds.
  planter(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.4, 0.16, 0.4, MARBLE, false, LEAF).dome(it.x, y + 0.16, it.z, 0.16, LEAF, 7, 3, 1.2);
    for (const [dx, dz] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14]] as const) g.dome(it.x + dx, y + 0.16, it.z + dz, 0.045, MARIGOLD, 5, 2);
  },

  // The music stand: a low carpeted dais with the instruments left on it. Nobody is playing just now.
  bandstand(g, it) {
    const y = groundAt(it.x, it.z);
    g.box(it.x, y, it.z, 0.84, 0.07, 0.6, WOOD, false, PEACOCK).box(it.x, y + 0.07, it.z, 0.6, 0.006, 0.4, PINK);
    g.cyl(it.x - 0.2, y + 0.07, it.z, 0.08, 0.1, 0.14, WOOD, 7, MARBLE).cyl(it.x - 0.02, y + 0.07, it.z + 0.06, 0.1, 0.12, 0.11, BRASS, 7, MARBLE);
    // A long-necked lute laid on its side.
    g.push().at(it.x + 0.22, y + 0.076, it.z - 0.06).rotY(0.5);
    g.dome(0, 0, 0, 0.09, WOOD, 7, 2, 0.7).box(0.18, 0, 0, 0.3, 0.03, 0.035, shiftHex(WOOD, 0.08)).box(0.34, 0, 0, 0.05, 0.04, 0.07, BRASS);
    g.pop();
  },

  // A mango tree: a short trunk under three rounds of dark leaf, a few fruit showing.
  tree(g, it) {
    const y = groundAt(it.x, it.z),
      k = it.scale;
    g.cyl(it.x, y, it.z, 0.07 * k, 0.05 * k, 0.4 * k, WOOD, 6);
    g.dome(it.x, y + 0.34 * k, it.z, 0.36 * k, LEAF, 8, 3, 1.1).dome(it.x + 0.2 * k, y + 0.3 * k, it.z + 0.14 * k, 0.26 * k, shiftHex(LEAF, 0.04), 7, 3, 1.1);
    g.dome(it.x - 0.18 * k, y + 0.34 * k, it.z + 0.12 * k, 0.24 * k, shiftHex(LEAF, -0.04), 7, 3, 1.1);
    for (let i = 0; i < 4; i++) g.sphere(it.x + (rnd(i + it.z) - 0.5) * 0.5 * k, y + (0.4 + rnd(i * 3 + it.x) * 0.2) * k, it.z + 0.3 * k * rnd(i * 7 + it.x), 0.035 * k, MARIGOLD, 5);
  },

  peacock(g, it) {
    g.push().at(it.x, groundAt(it.x, it.z), it.z).rotY(it.rot);
    peacock(g, 1.25 * it.scale);
    g.pop();
  },
};

// The humped bridge over the long channel: a bare strip of road on one marble arch. What makes it a bridge is
// under and beside it: two ribs springing from the banks, thin at the crown, and a row of brackets along each edge.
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
  for (const t of span.tiles) put(ax ? t.x : t.z, t.y - 0.1, 0, 1, 0.1, 1, MARBLE_SHADE, pal.path);
  const start = u0 - dir * 0.5,
    low = Math.min(...span.tiles.map((t) => t.ground)),
    rise = Math.min(0.6, first.y - low - 0.3),
    K = 7 * n;
  for (const sd of [-0.44, 0.44]) {
    for (let k = 0; k < K; k++) {
      const f = (k + 0.5) / K,
        drop = rise * (2 * f - 1) ** 2;
      put(start + dir * f * n, first.y - 0.2 - drop, sd, n / K + 0.012, 0.1, 0.12, k % 2 ? MARBLE : MARBLE_SHADE);
    }
    put(start + dir * n * 0.5, first.y - 0.24, sd, 0.12, 0.14, 0.14, MARIGOLD);
    for (let j = 0; j < 2 * n; j++) put(start + dir * (j + 0.5) * 0.5, first.y - 0.15, sd * 1.12, 0.1, 0.05, 0.06, SAND_DARK);
  }
}

// ───────────────────────────── Her ─────────────────────────────

/**
 * Her: the Lantern Tower, the tallest thing in the palace. A rose shaft on a marble foot with a scalloped door and
 * a balcony to each face the camera sees; a deep eave with a pavilion on every corner; a marble storey behind
 * pierced screens; the open lantern, lit from inside; and over it the great marigold dome and its finial.
 */
function monument(g: Geo, pal: Palette): void {
  g.push().scale(HER);
  g.box(0, 0, 0, 1.12, 0.1, 1.12, MARBLE_SHADE).box(0, 0.1, 0, 1.0, 0.08, 1.0, MARBLE);
  // The shaft.
  g.box(0, 0.18, 0, 0.8, 1.1, 0.8, SAND);
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face);
    g.push().at(0, 0.18, 0.4);
    scallop(g, 0.32, 0.5, DARK);
    g.pop();
    // The balcony: a little box on brackets under its own half dome.
    g.box(0, 0.8, 0.46, 0.36, 0.05, 0.14, MARBLE).box(0, 0.85, 0.46, 0.32, 0.2, 0.1, MARBLE_SHADE);
    g.push().at(0, 0.88, 0.514);
    scallop(g, 0.17, 0.15, DARK);
    g.pop();
    g.box(0, 1.05, 0.46, 0.38, 0.03, 0.16, MARBLE).push().at(0, 1.08, 0.44).scale(1, 0.7, 0.6).dome(0, 0, 0, 0.15, pal.accent, 8, 3).pop();
    for (const s of [-1, 1]) g.box(s * 0.13, 0.72, 0.44, 0.04, 0.08, 0.1, SAND_DARK).box(s * 0.37, 0.18, 0.405, 0.06, 1.1, 0.03, SAND_DARK);
    // Two bands: marble, and a row of marigold lozenges under the eave.
    g.box(0, 0.68, 0.402, 0.8, 0.035, 0.012, MARBLE);
    for (let i = 0; i < 5; i++) g.push().at(-0.28 + i * 0.14, 1.2, 0.406).rotZ(Math.PI / 4).box(0, -0.03, 0, 0.06, 0.06, 0.012, pal.accent).pop();
    g.pop();
  }
  // The eave and its four corner pavilions.
  g.box(0, 1.28, 0, 1.12, 0.05, 1.12, MARBLE_SHADE, true).box(0, 1.33, 0, 0.94, 0.04, 0.94, MARBLE);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) chhatri(g, sx * 0.4, 1.37, sz * 0.4, 0.38);
  // The marble storey behind its screens.
  g.box(0, 1.37, 0, 0.56, 0.7, 0.56, MARBLE);
  for (const face of [0, Math.PI / 2]) {
    g.push().rotY(face).at(0, 1.46, 0.28);
    jali(g, 0.34, 0.44);
    g.pop();
    g.push().rotY(face).box(0, 1.98, 0.282, 0.56, 0.04, 0.012, PEACOCK).pop();
  }
  g.box(0, 2.07, 0, 0.88, 0.045, 0.88, MARBLE_SHADE, true).box(0, 2.115, 0, 0.7, 0.035, 0.7, MARBLE);
  // The lantern: eight slender posts round a lit core.
  g.cyl(0, 2.15, 0, 0.24, 0.24, 0.07, MARBLE, 8);
  g.cyl(0, 2.22, 0, 0.14, 0.14, 0.46, GLOW, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.box(Math.cos(a) * 0.23, 2.22, Math.sin(a) * 0.23, 0.045, 0.46, 0.045, MARBLE);
  }
  g.cyl(0, 2.68, 0, 0.4, 0.42, 0.04, MARBLE_SHADE, 10).cyl(0, 2.72, 0, 0.31, 0.31, 0.04, MARBLE, 10);
  // The dome, banded once in peacock, and the finial: three diminishing balls and a point.
  onion(g, 0, 2.76, 0, 0.33, pal.accent);
  g.cyl(0, 2.76 + 0.33 * 0.5, 0, 0.356, 0.356, 0.035, PEACOCK, 10);
  g.sphere(0, 3.52, 0, 0.055, GILT, 6).sphere(0, 3.62, 0, 0.04, GILT, 6).box(0, 3.64, 0, 0.018, 0.24, 0.018, GILT);
  g.pop();
}

// ───────────────────────────── the living court ─────────────────────────────

/** Puffs to a cloud, dashes to its ring, and how many clouds the view can show at once. */
const PUFFS = 13,
  DASHES = 20,
  CLOUDS = 5;

function animate(ctx: AnimateCtx): Animator {
  const { group, sim, map } = ctx;
  const calm = ctx.reducedMotion;

  // The colour clouds: soft rounds of powder lying low over the ground they cover, each puff one of the three powders.
  const puffMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.36, depthWrite: false });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), puffMat, PUFFS * CLOUDS);
  puffs.count = 0;
  puffs.frustumCulled = false;
  puffs.renderOrder = 3;
  group.add(puffs);
  const tint = POWDER.map((h) => new THREE.Color(h));
  for (let i = 0; i < PUFFS * CLOUDS; i++) puffs.setColorAt(i, tint[i % tint.length]!);

  // The edge of each cloud, on the ground: a ring of pale lozenges, so what a cloud covers is told by a shape
  // drawn where it matters and not by the colour hanging above it.
  const dg = new Geo();
  dg.push().rotY(Math.PI / 4).box(0, 0, 0, 0.26, 0.02, 0.26, INDIGO, false, INDIGO).pop();
  dg.push().rotY(Math.PI / 4).box(0, 0.02, 0, 0.13, 0.006, 0.13, MARBLE, false, MARBLE).pop();
  const dashes = new THREE.InstancedMesh(dg.build(), flatMaterial(), DASHES * CLOUDS);
  dashes.count = 0;
  dashes.frustumCulled = false;
  group.add(dashes);

  // Lantern light: a warm round in every lantern post and a larger one in Her lantern, breathing slowly.
  const posts = def.map.scenery.filter((s) => s.type === 'lantern');
  const mon = map.monument;
  const glowMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.4, depthWrite: false });
  const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glowMat, posts.length + 1);
  glows.frustumCulled = false;
  group.add(glows);

  // Two paper kites over the palace, on one slow wheel: a diamond each, with a tail of bows.
  const kg = new Geo();
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + 0.4,
      r = 2.2 + i * 0.7,
      hex = i ? PEACOCK : PINK;
    kg.push().at(Math.cos(a) * r, i * 0.5, Math.sin(a) * r).rotY(-a + 0.6).rotX(-0.5);
    kg.tri(0, 0.26, 0, -0.18, 0, 0, 0.18, 0, 0, hex, true).tri(0, 0.26, 0, 0.18, 0, 0, -0.18, 0, 0, hex, true);
    kg.tri(0, -0.2, 0, 0.18, 0, 0, -0.18, 0, 0, MARIGOLD, true).tri(0, -0.2, 0, -0.18, 0, 0, 0.18, 0, 0, MARIGOLD, true);
    for (let j = 0; j < 3; j++) kg.box(0.03 * (j % 2 ? 1 : -1), -0.3 - j * 0.12, 0, 0.07, 0.03, 0.01, MARBLE);
    kg.pop();
  }
  const kites = new THREE.Mesh(kg.build(), flatMaterial());
  kites.position.set(mon.x + 1.5, mon.y + 4.6, mon.z - 0.6);
  if (calm) kites.rotation.y = 0.9;
  group.add(kites);

  const dummy = new THREE.Object3D();
  const clouds: Cloud[] = [];
  const gate: Cloud = { x: DRIFT.from, z: DRIFT.z, r: DRIFT.radius };
  return (time) => {
    // ── the clouds ──
    cloudsOf(sim, clouds);
    const forming = gathering(sim);
    let np = 0,
      nd = 0;
    const draw = (c: Cloud, k: number, slot: number): void => {
      for (let i = 0; i < PUFFS; i++) {
        const seed = slot * 31 + i,
          a = i * 2.4 + (calm ? 0 : time * 0.07 * (i % 2 ? 1 : -1)),
          rr = c.r * 0.74 * Math.sqrt((i + 0.5) / PUFFS);
        const bob = calm ? 0 : Math.sin(time * 0.5 + seed) * 0.08;
        const px = c.x + Math.cos(a) * rr,
          pz = c.z + Math.sin(a) * rr,
          under = map.tile(Math.round(px), Math.round(pz));
        dummy.position.set(px, (under && under.type !== 'VOID' ? under.y : 1) + 0.4 + rnd(seed) * 0.45 + bob, pz);
        dummy.rotation.set(0, seed, 0);
        const s = (0.44 + rnd(seed * 3) * 0.3) * (c.r / 2.4) * k;
        dummy.scale.set(s, s * 0.62, s);
        dummy.updateMatrix();
        puffs.setMatrixAt(np++, dummy.matrix);
      }
      for (let i = 0; i < DASHES; i++) {
        const a = (i / DASHES) * Math.PI * 2 + (calm ? 0 : time * 0.12),
          x = c.x + Math.cos(a) * c.r,
          z = c.z + Math.sin(a) * c.r;
        const t = map.tile(Math.round(x), Math.round(z));
        if (!t || t.type === 'VOID') continue;
        dummy.position.set(x, t.y + (t.type === 'WATER' ? -0.1 : 0.03), z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        dashes.setMatrixAt(nd++, dummy.matrix);
      }
    };
    let slot = 0;
    for (const c of clouds) if (slot < CLOUDS) draw(c, 1, slot++);
    // The next cloud gathering beyond the gate: it grows where it will set out from, and its ring is already down.
    if (forming > 0 && slot < CLOUDS) draw(gate, 0.35 + 0.65 * ease(forming), slot++);
    puffs.count = np;
    dashes.count = nd;
    puffs.instanceMatrix.needsUpdate = true;
    dashes.instanceMatrix.needsUpdate = true;

    // ── lantern light ──
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.8);
    dummy.rotation.set(0, 0, 0);
    posts.forEach((it, i) => {
      dummy.position.set(it.x, ctx.groundY(it.x, it.z) + 0.68, it.z);
      dummy.scale.setScalar(0.13 + 0.02 * (calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.8 + i * 1.7)));
      dummy.updateMatrix();
      glows.setMatrixAt(i, dummy.matrix);
    });
    dummy.position.set(mon.x, mon.y + LAMP_Y * HER, mon.z);
    dummy.scale.setScalar(0.34 + 0.05 * pulse + 0.1 * forming);
    dummy.updateMatrix();
    glows.setMatrixAt(posts.length, dummy.matrix);
    glows.instanceMatrix.needsUpdate = true;
    glowMat.opacity = 0.3 + 0.12 * pulse;

    // ── kites ──
    if (!calm) {
      kites.rotation.y = time * 0.09;
      kites.position.y = mon.y + 4.6 + Math.sin(time * 0.35) * 0.15;
    }
  };
}

// A tower the cloud has just reached: a ring of powder settles round its foot.
registerFx('blinded', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.7, 0.25, 0.7, PINK, 0.6);
  fx.burst(e.x, y + 0.5, e.z, 5, MARIGOLD, 1, 0.7, 0.8, KIND.mote, 0.5);
});
// The colours are thrown at the gate: handfuls of each powder go up from between the gate towers.
registerFx('coloursGather', (fx, ctx) => {
  const gate = MAP.entrances[0]!,
    y = ctx.groundY(gate.x - 1, gate.z);
  POWDER.forEach((hex, i) => fx.burst(gate.x - 0.8, y + 0.6, gate.z + (i - 1) * 0.6, 8, hex, 2.6, 1.4, 1, KIND.mote, 1.6));
});

// ───────────────────────────── the sky ─────────────────────────────

const HORIZON = 'calc(var(--foot, 90px) + 12vmin)';
/** A scatter of small lights, repeated: stars high up, lanterns let go lower down. */
const dots = (hex: string, size: number): string =>
  `radial-gradient(circle at 20% 30%,${hex} 0 ${size}vmin,transparent ${size + 0.15}vmin),radial-gradient(circle at 70% 60%,${hex} 0 ${size * 0.7}vmin,transparent ${size * 0.7 + 0.15}vmin),radial-gradient(circle at 45% 85%,${hex} 0 ${size * 0.8}vmin,transparent ${size * 0.8 + 0.15}vmin)`;

export const india: WorldArt = {
  scenery,
  monument,
  bridge,
  skins: {
    // Mongoose Courier: quick, tawny, long in the nose and the tail.
    runner: { body: '#B98A5E', trim: DARK, prop: MARBLE, head: -1, features: ['ears', 'longSnout', 'tail'] },
    // Tin Lancer: a toy soldier from the nursery, indigo coat, spiked helmet, a marigold sash.
    soldier: { body: INDIGO, trim: MARIGOLD, prop: MARBLE, head: 1, features: ['scarf', 'eyes'], pale: MARBLE },
    // Parasol Guard: its round shield is a festival parasol held out in front.
    shieldbearer: { body: '#3F6E8C', trim: mixHex(PINK, SAND, 0.5), prop: MARIGOLD, head: 2, features: ['bands', 'eyes'], pale: MARBLE },
    // Fighting Kite: a paper kite that has cut its own string.
    flyer: { body: PINK, trim: MARIGOLD, prop: MARBLE, head: -1, features: ['fold', 'tail'] },
    // Wind-up Tiger: a court automaton, striped, with a key it cannot reach.
    brute: { body: '#D9822B', trim: DARK, prop: BRASS, head: -1, features: ['ears', 'bands', 'tail'], pale: MARBLE },
  },
  eggs: {
    // A paper kite caught by its string on a finial, hanging tail down.
    'india.kite': (g) => {
      g.push().rotY(Math.PI / 4).rotZ(0.35);
      g.tri(0, 0.3, 0, -0.16, 0.1, 0, 0.16, 0.1, 0, PINK, true).tri(0, 0.3, 0, 0.16, 0.1, 0, -0.16, 0.1, 0, PINK, true);
      g.tri(0, -0.12, 0, 0.16, 0.1, 0, -0.16, 0.1, 0, PEACOCK, true).tri(0, -0.12, 0, -0.16, 0.1, 0, 0.16, 0.1, 0, PEACOCK, true);
      g.box(0, -0.12, 0.004, 0.012, 0.42, 0.006, WOOD).box(0, 0.09, 0.004, 0.32, 0.012, 0.006, WOOD);
      for (let i = 0; i < 3; i++) g.box(i % 2 ? 0.03 : -0.03, -0.2 - i * 0.08, 0, 0.07, 0.03, 0.01, MARIGOLD);
      g.pop();
    },
    // A peacock standing very upright under a small fringed parasol it is holding with one foot.
    'india.parasol': (g) => {
      g.push().rotY(Math.PI / 4);
      peacock(g, 1.1);
      g.box(0.1, 0, 0.06, 0.014, 0.52, 0.014, WOOD);
      g.cone(0.1, 0.5, 0.06, 0.2, 0.09, PINK, 8).cyl(0.1, 0.47, 0.06, 0.2, 0.2, 0.03, MARIGOLD, 8).sphere(0.1, 0.6, 0.06, 0.02, GILT, 5);
      g.pop();
    },
    // Two curly-toed slippers side by side, embroidered, toes to the road.
    'india.slippers': (g) => {
      g.push().rotY(Math.PI / 4);
      for (const s of [-1, 1]) {
        g.box(s * 0.07, 0, 0, 0.09, 0.035, 0.2, PINK, false, MARIGOLD);
        g.box(s * 0.07, 0.035, -0.05, 0.09, 0.03, 0.1, PEACOCK);
        g.push().at(s * 0.07, 0.02, 0.1).rotX(-0.9).box(0, 0, 0, 0.05, 0.09, 0.03, PINK).pop();
        g.sphere(s * 0.07, 0.1, 0.13, 0.022, GILT, 5);
      }
      g.pop();
    },
  },
  skyShapes: [
    // Far: the last of the sun on the horizon, and the long dark line of the hills with one far fort on them.
    { depth: 0, css: `left:58%;bottom:calc(${HORIZON} - 5vmin);width:20vmin;height:20vmin;border-radius:50%;background:#FFD08A;opacity:.8;box-shadow:0 0 12vmin 5vmin rgba(255,190,120,.4)` },
    {
      depth: 0,
      name: 'hills',
      css: `left:-9%;bottom:${HORIZON};width:118%;height:8vmin;background:linear-gradient(#4A3F7A,#6B4E86);opacity:.7;clip-path:polygon(0 100%,0 60%,8% 44%,15% 52%,22% 30%,26% 30%,26% 20%,28% 20%,28% 26%,33% 26%,33% 18%,35% 18%,35% 30%,40% 34%,50% 56%,60% 42%,70% 54%,80% 36%,90% 50%,100% 40%,100% 100%)`,
    },
    // Mid: the first stars, high up, and a band of rose haze over the hills.
    { depth: 1, css: `left:-4%;top:3%;width:108%;height:26%;background:${dots('#FFF3D0', 0.28)};background-size:34vmin 22vmin;opacity:.7`, motion: { kind: 'breathe', period: 9, amount: 0.3 } },
    {
      depth: 1,
      css: `left:-9%;bottom:calc(${HORIZON} - 6vmin);width:118%;height:14vmin;background:linear-gradient(transparent,rgba(240,150,150,.3),transparent)`,
      motion: { kind: 'breathe', period: 14, amount: 0.3 },
    },
    // Near: two long evening clouds, lit from below, crossing one each way.
    {
      depth: 2,
      css: 'left:-30vw;top:20%;width:46vmin;height:6vmin;border-radius:4vmin;background:linear-gradient(rgba(142,95,146,.5),rgba(240,170,130,.55));box-shadow:9vmin 2.5vmin 0 -1.5vmin rgba(200,120,140,.35)',
      motion: { kind: 'cross', period: 230 },
    },
    {
      depth: 2,
      css: 'left:64vw;top:36%;width:38vmin;height:5vmin;border-radius:3vmin;background:linear-gradient(rgba(142,95,146,.4),rgba(240,170,130,.45));box-shadow:7vmin 2vmin 0 -1.2vmin rgba(200,120,140,.3)',
      motion: { kind: 'cross', period: 280, x: -1 },
    },
    {
      depth: 2,
      css: 'left:18%;top:9%;width:30vmin;height:3.5vmin;border-radius:2vmin;background:linear-gradient(90deg,transparent,rgba(240,170,150,.4) 35%,rgba(200,130,160,.35) 70%,transparent);filter:blur(3px)',
      motion: [{ kind: 'sway', period: 76, x: 3 }, { kind: 'breathe', period: 18, amount: 0.25 }],
    },
    // Front: paper lanterns let go from somewhere below, rising slowly out of sight, the nearer ones faster.
    {
      depth: 3,
      css: `left:0;top:-44vmin;width:100%;height:calc(100% + 44vmin);background:${dots('#FFC56B', 0.55)};background-size:46vmin 44vmin;opacity:.5`,
      motion: [{ kind: 'slide', period: 70, y: -44 }, { kind: 'breathe', period: 7, amount: 0.25 }],
    },
    {
      depth: 3,
      css: `left:0;top:-62vmin;width:100%;height:calc(100% + 62vmin);background:${dots('#FFD79A', 0.8)};background-size:71vmin 62vmin;opacity:.32`,
      motion: { kind: 'slide', period: 52, y: -62 },
    },
  ],
  /** The Champion as the captain of the palace guard: a spired helmet with a plume, a quilted coat, a round shield and a lance. */
  champion(g, pal) {
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, MARBLE).box(0.1, 0, 0, 0.13, 0.42, 0.15, MARBLE);
    g.box(0, 0.36, 0, 0.5, 0.58, 0.3, PEACOCK);
    g.box(0, 0.44, 0, 0.52, 0.07, 0.32, MARIGOLD).box(0, 0.36, 0, 0.52, 0.05, 0.32, MARIGOLD);
    for (let i = 0; i < 3; i++) g.push().at(-0.12 + i * 0.12, 0.72, 0.152).rotZ(Math.PI / 4).box(0, -0.03, 0, 0.06, 0.06, 0.01, MARIGOLD).pop();
    g.box(-0.31, 0.5, 0, 0.12, 0.42, 0.14, PEACOCK).box(0.31, 0.5, 0, 0.12, 0.42, 0.14, PEACOCK);
    g.sphere(0, 1.08, 0, 0.15, pal.high, 6);
    g.dome(0, 1.12, 0, 0.18, BRASS, 8, 3, 1).cyl(0, 1.1, 0, 0.19, 0.19, 0.04, GILT, 8).box(0, 1.3, 0, 0.03, 0.14, 0.03, GILT);
    g.box(0, 1.4, -0.02, 0.05, 0.14, 0.09, PINK);
    // The round shield: brass with four bosses and one in the middle.
    g.push().at(-0.38, 0.62, 0.14).rotX(Math.PI / 2);
    g.cyl(0, 0, 0, 0.24, 0.24, 0.04, BRASS, 10, GILT);
    g.pop();
    for (const [dx, dy] of [[0, 0], [0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]] as const) g.box(-0.38 + dx, 0.6 + dy, 0.185, 0.04, 0.04, 0.02, MARBLE);
    // The lance, with a swallow-tailed pennant.
    g.box(0.38, 0.1, 0.1, 0.035, 1.6, 0.035, WOOD).pyramid(0.38, 1.7, 0.1, 0.06, 0.18, 0.06, MARBLE);
    g.box(0.5, 1.5, 0.1, 0.2, 0.12, 0.012, MARIGOLD).box(0.64, 1.56, 0.1, 0.1, 0.06, 0.012, MARIGOLD).box(0.64, 1.5, 0.1, 0.1, 0.045, 0.012, MARIGOLD);
  },
  animate,
};
