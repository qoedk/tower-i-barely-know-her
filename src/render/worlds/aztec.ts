import * as THREE from 'three';
import type { Palette } from '../../data/types';
import '../bosses/eagleCaptain';
import '../bosses/jaguarColossus';
import { flatMaterial, Geo } from '../geo';
import type { BridgeSpan, WorldArt } from './types';

/** Tints of the six world hues used for stone, timber and blossom. */
const STONE = '#EAD9B0',
  STONE_DARK = '#C9B78C',
  TIMBER = '#8A4F2A',
  BLOSSOM = '#E58A9C',
  REED = '#5E8F4E',
  HUSK = '#E9C27A';
/** Marigold dulled for scenery, so it never competes with the reserved coin gold. */
const EMBER = '#D97B2E';
/** Water props sit on the lake surface, which lies a little below the tile height the builder is given. */
const LAKE = -0.1;
/** Her is drawn larger than life; the sun-stone's height above the summit is shared with the animator. */
const HER = 1.3,
  SUN_Y = 1.5,
  SUMMIT = 0.14 + 0.44 + 0.42 + 0.4 + 0.38 + 0.34 + 0.3 + 0.05;

/** Cheap repeatable scatter so every visit sees the same garden. */
const rnd = (i: number, k: number): number => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** One maize stalk with a cob. */
function stalk(g: Geo, x: number, y: number, z: number, h: number, leaf: string): void {
  g.cyl(x, y, z, 0.025, 0.015, h, REED, 5);
  g.push()
    .at(x, y + h * 0.55, z)
    .rotZ(0.7)
    .box(0.09, 0, 0, 0.2, 0.02, 0.05, leaf)
    .pop();
  g.push()
    .at(x, y + h * 0.4, z)
    .rotZ(-0.7)
    .box(-0.09, 0, 0, 0.2, 0.02, 0.05, leaf)
    .pop();
  g.box(x + 0.03, y + h * 0.6, z + 0.02, 0.05, 0.12, 0.05, HUSK);
}

/** A marigold: a short stem and a round head. */
function flower(g: Geo, x: number, y: number, z: number, k: number, hex: string): void {
  g.box(x, y, z, 0.02, 0.1 * k, 0.02, REED);
  g.sphere(x, y + 0.13 * k, z, 0.055 * k, hex, 6);
}

/** The middle ring of a calendar stone, drawn separately so the animator can turn it. */
function ringGeo(pal: Palette): Geo {
  const g = new Geo();
  g.disc(0, 0, 0, 0.21, pal.colors.cochineal!, 20, 0.13);
  g.box(0.12, 0, 0.12, 0.05, 0.012, 0.05, pal.accent);
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 4;
    g.box(Math.cos(a) * 0.17, 0, -Math.sin(a) * 0.17, 0.025, 0.008, 0.025, STONE);
  }
  return g;
}

/**
 * Puts the builder in a bridge's own frame: +x runs along the deck from its first tile (at x = 0) to its
 * last (at x = n - 1), z is across it. Returns the tile count and the rise per tile. Pop when done.
 */
function alongDeck(g: Geo, span: BridgeSpan): { n: number; rise: number } {
  const turn =
    span.along === 'x' ? (span.x1 >= span.x0 ? 0 : Math.PI) : span.z1 >= span.z0 ? -Math.PI / 2 : Math.PI / 2;
  g.push().at(span.x0, 0, span.z0).rotY(turn);
  const n = span.tiles.length;
  return { n, rise: n > 1 ? (span.y1 - span.y0) / (n - 1) : 0 };
}

/** A thin deck from u0 to u1 in the bridge frame, as wide as the road, its top following the slope. */
function deckSlab(g: Geo, u0: number, ya: number, u1: number, yb: number, thick: number, side: string, top: string): void {
  const z0 = -0.5,
    z1 = 0.5;
  g.quad([u0, ya, z1], [u1, yb, z1], [u1, yb, z0], [u0, ya, z0], top);
  g.quad([u0, ya - thick, z1], [u1, yb - thick, z1], [u1, yb, z1], [u0, ya, z1], side);
  g.quad([u1, yb - thick, z0], [u0, ya - thick, z0], [u0, ya, z0], [u1, yb, z0], side);
  g.quad([u0, ya - thick, z0], [u1, yb - thick, z0], [u1, yb - thick, z1], [u0, ya - thick, z1], side);
}

/** A rope from (ax, ay) to (bx, by) in the bridge frame at depth z, sagging by `sag` in the middle. */
function rope(g: Geo, ax: number, ay: number, bx: number, by: number, z: number, sag: number, hex: string): void {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n;
    const x0 = ax + (bx - ax) * t0,
      x1 = ax + (bx - ax) * t1;
    const y0 = ay + (by - ay) * t0 - Math.sin(t0 * Math.PI) * sag,
      y1 = ay + (by - ay) * t1 - Math.sin(t1 * Math.PI) * sag;
    g.push()
      .at((x0 + x1) / 2, (y0 + y1) / 2, z)
      .rotZ(Math.atan2(y1 - y0, x1 - x0))
      .box(0, -0.015, 0, Math.hypot(x1 - x0, y1 - y0) + 0.01, 0.03, 0.03, hex)
      .pop();
  }
}

/** The Floating Gardens: causeways over a jade lake, garden rafts, canoes, a stepped temple precinct. */
export const aztec: WorldArt = {
  scenery: {
    // A parapet with stepped-fret merlons along the back of the temple rock.
    templeWall(g, it, y, pal) {
      const n = it.n ?? 7;
      for (let i = 0; i < n; i++) {
        const x = it.x - (n - 1) / 2 + i;
        const yy = y;
        g.box(x, yy, it.z - 0.2, 1, 0.5, 0.5, STONE_DARK);
        g.box(x, yy + 0.5, it.z - 0.2, 1, 0.08, 0.56, pal.colors.jade!);
        // Stepped-fret merlons.
        for (const dx of [-0.3, 0.2]) {
          g.box(x + dx, yy + 0.58, it.z - 0.2, 0.3, 0.14, 0.3, STONE);
          g.box(x + dx, yy + 0.72, it.z - 0.2, 0.14, 0.12, 0.3, pal.colors.cochineal!);
        }
        g.box(x, yy + 0.16, it.z + 0.051, 0.5, 0.16, 0.02, pal.colors.cochineal!);
        g.box(x, yy + 0.2, it.z + 0.056, 0.2, 0.08, 0.02, STONE);
      }
    },
    brazier(g, it, y, pal) {
      g.cyl(it.x, y, it.z, 0.1, 0.07, 0.3, STONE_DARK, 6);
      g.cyl(it.x, y + 0.3, it.z, 0.09, 0.17, 0.12, pal.colors.obsidian!, 8);
      // Embers stay duller than the reserved signal colours and never move.
      g.cone(it.x, y + 0.42, it.z, 0.1, 0.22, EMBER, 5);
    },
    // A carved slab of invented geometric glyphs.
    stela(g, it, y, pal) {
      const k = it.scale;
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 0.5 * k, 0.1 * k, 0.3 * k, STONE_DARK);
      g.box(0, 0.1 * k, 0, 0.38 * k, 0.95 * k, 0.16 * k, STONE);
      g.box(0, 1.05 * k, 0, 0.44 * k, 0.08 * k, 0.2 * k, pal.colors.jade!);
      const marks = [pal.colors.cochineal!, pal.colors.jade!, pal.colors.obsidian!];
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 2; c++) {
          const hex = marks[(r + c + Math.round(it.x)) % 3]!;
          const w = (0.06 + rnd(r * 2 + c, it.x) * 0.06) * k;
          g.box((c - 0.5) * 0.17 * k, (0.2 + r * 0.2) * k, 0.081 * k, w, 0.1 * k, 0.012, hex);
        }
      g.pop();
    },
    // A seated stone cat keeping an eye on the stair.
    jaguarStatue(g, it, y, pal) {
      g.push()
        .at(it.x, y, it.z)
        .rotY(Math.PI / 4);
      g.box(0, 0, 0, 0.5, 0.12, 0.5, STONE_DARK);
      g.box(0, 0.12, -0.04, 0.28, 0.34, 0.3, STONE).box(0, 0.12, 0.12, 0.22, 0.2, 0.1, STONE);
      g.box(0, 0.46, 0.04, 0.26, 0.22, 0.24, STONE);
      g.box(-0.09, 0.68, 0.02, 0.08, 0.08, 0.05, STONE).box(0.09, 0.68, 0.02, 0.08, 0.08, 0.05, STONE);
      g.box(-0.06, 0.56, 0.161, 0.05, 0.05, 0.01, pal.colors.jade!).box(
        0.06,
        0.56,
        0.161,
        0.05,
        0.05,
        0.01,
        pal.colors.jade!,
      );
      g.box(0, 0.47, 0.17, 0.12, 0.07, 0.03, STONE_DARK);
      g.pop();
    },
    // A carved disc of concentric rings on a plinth. The middle ring is live (see animate).
    calendarStone(g, it, y, pal) {
      const foot = it.n ? y + LAKE : y,
        top = y + 0.2;
      g.cyl(it.x, foot, it.z, 0.3, 0.34, top - foot, STONE_DARK, 10);
      g.cyl(it.x, top, it.z, 0.33, 0.33, 0.04, STONE, 16, STONE);
      g.disc(it.x, top + 0.046, it.z, 0.3, pal.colors.jade!, 20, 0.22);
      g.box(it.x + 0.184, top + 0.045, it.z + 0.184, 0.05, 0.012, 0.05, pal.accent);
      g.disc(it.x, top + 0.046, it.z, 0.12, pal.colors.obsidian!, 14);
      g.box(it.x + 0.06, top + 0.045, it.z + 0.06, 0.04, 0.012, 0.04, pal.accent);
    },
    maize(g, it, y, pal) {
      const n = it.n ?? 6;
      for (let i = 0; i < n; i++) {
        const x = it.x + (rnd(i, 1) - 0.5) * 0.9,
          z = it.z + (rnd(i, 2) - 0.5) * 0.6;
        stalk(g, x, y, z, 0.42 + rnd(i, 3) * 0.2, pal.ground);
      }
    },
    marigolds(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 4); i++)
        flower(
          g,
          it.x + (rnd(i, 4) - 0.5) * 0.7,
          y,
          it.z + (rnd(i, 5) - 0.5) * 0.5,
          0.8 + rnd(i, 6) * 0.5,
          i % 3 === 2 ? pal.colors.cochineal! : pal.accent,
        );
    },
    // Impossible architecture: a stone canal on stilts that runs downhill all the way round and so
    // pours back into its own source.
    loopCanal(g, it, y, pal) {
      const hw = 1.05,
        hd = 0.3,
        per = 12,
        y0 = y + LAKE;
      const pts: [number, number][] = [];
      for (let i = 0; i < per; i++) {
        const t = i / per;
        // Walk the rectangle clockwise from the front-right corner.
        const s = t * 4;
        const side = Math.floor(s),
          f = s - side;
        const p: [number, number] =
          side === 0
            ? [hw - f * 2 * hw, hd]
            : side === 1
              ? [-hw, hd - f * 2 * hd]
              : side === 2
                ? [-hw + f * 2 * hw, -hd]
                : [hw, -hd + f * 2 * hd];
        pts.push(p);
      }
      for (let i = 0; i < per; i++) {
        const [px, pz] = pts[i]!;
        const h = 0.5 + (i / (per - 1)) * 0.75;
        const long = Math.abs(pz) === hd && Math.abs(px) < hw;
        g.box(it.x + px, y0, it.z + pz, 0.07, h, 0.07, STONE_DARK);
        g.box(
          it.x + px,
          y0 + h,
          it.z + pz,
          long ? 0.74 : 0.26,
          0.12,
          long ? 0.26 : 0.36,
          STONE,
          false,
          pal.water,
        );
        g.box(
          it.x + px,
          y0 + h + 0.12,
          it.z + pz + (long ? 0.11 : 0),
          long ? 0.74 : 0.05,
          0.04,
          long ? 0.04 : 0.36,
          STONE,
        );
      }
      // The fall from the highest trough back into the lowest, with a jade lip.
      g.box(it.x + hw, y0 + 0.62, it.z + hd + 0.02, 0.2, 0.75, 0.05, '#CFE9DF');
      g.box(it.x + hw, y0 + 1.37, it.z + hd, 0.3, 0.05, 0.3, pal.colors.jade!);
    },
    // A sun-ring inlay where the causeways meet. Flat, so the path still reads.
    plaza(g, it, y, pal) {
      g.disc(it.x, y + 0.012, it.z, 0.42, pal.colors.cochineal!, 24, 0.34);
      g.disc(it.x, y + 0.012, it.z, 0.24, pal.colors.jade!, 16, 0.18);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.box(it.x + Math.cos(a) * 0.29, y + 0.006, it.z + Math.sin(a) * 0.29, 0.05, 0.012, 0.05, STONE_DARK);
      }
    },
    // Causeway gate: two pylons rising from the lake with a stepped lintel.
    gate(g, it, y, pal) {
      g.push().at(it.x, y, it.z).rotY(it.rot);
      for (const s of [-1, 1]) {
        g.box(s * 0.62, LAKE - 0.5, 0, 0.3, 0.5 - LAKE + 1.2, 0.36, STONE);
        g.box(s * 0.62, 1.2, 0, 0.36, 0.08, 0.42, pal.colors.jade!);
        g.box(s * 0.62, 1.28, 0, 0.22, 0.16, 0.3, pal.colors.cochineal!);
        g.box(s * 0.62, 0.5, 0.181, 0.12, 0.3, 0.012, pal.colors.cochineal!);
      }
      g.box(0, 1.44, 0, 1.6, 0.12, 0.28, STONE_DARK);
      g.box(0, 1.56, 0, 0.5, 0.12, 0.24, STONE);
      g.box(0, 1.68, 0, 0.2, 0.1, 0.2, EMBER);
      g.pop();
    },
    canoe(g, it, y, pal) {
      const k = it.scale;
      g.push()
        .at(it.x, y + LAKE, it.z)
        .rotY(it.rot);
      g.box(0, 0, 0, 0.8 * k, 0.1 * k, 0.24 * k, TIMBER, false, '#6E3E20');
      g.box(0.5 * k, 0.02, 0, 0.22 * k, 0.1 * k, 0.16 * k, TIMBER).box(
        -0.5 * k,
        0.02,
        0,
        0.22 * k,
        0.1 * k,
        0.16 * k,
        TIMBER,
      );
      g.box(0.64 * k, 0.06, 0, 0.1 * k, 0.12 * k, 0.08 * k, TIMBER).box(
        -0.64 * k,
        0.06,
        0,
        0.1 * k,
        0.12 * k,
        0.08 * k,
        TIMBER,
      );
      // Cargo: baskets of marigolds and maize.
      g.cyl(0.14 * k, 0.1 * k, 0, 0.07 * k, 0.09 * k, 0.1 * k, HUSK, 6, EMBER);
      g.cyl(-0.12 * k, 0.1 * k, 0.02, 0.07 * k, 0.09 * k, 0.1 * k, HUSK, 6, pal.ground);
      g.push()
        .at(-0.3 * k, 0.1 * k, 0)
        .rotZ(0.9)
        .box(0.2 * k, 0, 0, 0.5 * k, 0.025, 0.03, STONE_DARK)
        .pop();
      g.pop();
    },
    // A floating garden: a woven raft of lake mud, staked at the corners. n = 1 grows maize, 2 flowers.
    raft(g, it, y, pal) {
      const k = it.scale,
        w = 0.86 * k,
        d = 0.66 * k,
        y0 = y + LAKE;
      g.box(it.x, y0, it.z, w, 0.16, d, '#3F6B45', false, pal.ground);
      g.box(it.x, y0 + 0.16, it.z, w * 0.8, 0.03, d * 0.76, pal.high);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        g.box(it.x + (sx * w) / 2, y0, it.z + (sz * d) / 2, 0.05, 0.4, 0.05, TIMBER);
      if (it.n === 1)
        for (let i = 0; i < 5; i++)
          stalk(
            g,
            it.x + (rnd(i, it.x) - 0.5) * w * 0.7,
            y0 + 0.16,
            it.z + (rnd(i, it.z) - 0.5) * d * 0.6,
            0.36 + rnd(i, 9) * 0.16,
            pal.ground,
          );
      else
        for (let i = 0; i < 6; i++)
          flower(
            g,
            it.x + (rnd(i, it.x) - 0.5) * w * 0.7,
            y0 + 0.18,
            it.z + (rnd(i, it.z) - 0.5) * d * 0.6,
            0.8 + rnd(i, 7) * 0.4,
            i % 3 === 0 ? pal.colors.cochineal! : pal.accent,
          );
    },
    reeds(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 5); i++) {
        const x = it.x + (rnd(i, it.x + 1) - 0.5) * 0.6 * it.scale,
          z = it.z + (rnd(i, it.z + 2) - 0.5) * 0.5 * it.scale;
        const h = (0.35 + rnd(i, 3) * 0.4) * it.scale;
        g.cyl(x, y + LAKE, z, 0.02, 0.012, h, REED, 4);
        if (i % 2 === 0)
          g.box(x, y + LAKE + h, z, 0.04, 0.12, 0.04, i % 4 === 0 ? pal.colors.cochineal! : TIMBER);
      }
    },
    lilies(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 4); i++) {
        const x = it.x + (rnd(i, it.x + 3) - 0.5) * 0.9 * it.scale,
          z = it.z + (rnd(i, it.z + 4) - 0.5) * 0.7 * it.scale;
        const r = 0.09 + rnd(i, 5) * 0.07;
        g.disc(x, y + LAKE + 0.012, z, r, i % 2 ? pal.ground : pal.high, 8);
        if (i % 3 === 0) g.sphere(x, y + LAKE + 0.05, z, 0.04, BLOSSOM, 5);
      }
    },
    // Mooring posts with jade caps.
    posts(g, it, y, pal) {
      g.push()
        .at(it.x, y + LAKE, it.z)
        .rotY(it.rot);
      for (let i = 0; i < (it.n ?? 3); i++) {
        const h = 0.4 + (i % 2) * 0.14;
        g.cyl(i * 0.34, -0.3, 0, 0.05, 0.05, h + 0.3, TIMBER, 6).cyl(
          i * 0.34,
          h,
          0,
          0.065,
          0.05,
          0.06,
          pal.colors.jade!,
          6,
        );
      }
      g.pop();
    },
    steppingStones(g, it, y) {
      g.push()
        .at(it.x, y + LAKE, it.z)
        .rotY(it.rot);
      for (let i = 0; i < (it.n ?? 3); i++)
        g.cyl(i * 0.36, -0.1, (i % 2) * 0.12, 0.13, 0.11, 0.16, i % 2 ? STONE : STONE_DARK, 7);
      g.pop();
    },
  },

  // Two kinds of bridge, both a bare strip of road as wide and as pale as the causeway, so the route reads
  // as one ribbon. Stone ('causeway', 'arch'): a slab with a jade string course, sprung from stepped corbels
  // at each bank like a flat arch. Rope ('rope'): planks between carved posts, hand ropes that sag to the
  // deck at mid-span and a slung cable underneath. Nothing stands under a deck.
  bridge(g, span, pal) {
    const { n, rise } = alongDeck(g, span);
    const y = (u: number): number => span.y0 + rise * u;
    const u0 = -0.5,
      u1 = n - 0.5,
      mid = (u0 + u1) / 2;
    if (span.style === 'rope') {
      deckSlab(g, u0, y(u0), u1, y(u1), 0.07, TIMBER, pal.path);
      for (let u = u0 + 0.25; u < u1; u += 0.5) g.box(u, y(u) - 0.12, 0, 0.2, 0.05, 1.12, TIMBER);
      for (const sz of [-1, 1]) {
        const z = sz * 0.58;
        for (const u of [u0, u1]) {
          g.box(u, y(u) - 0.3, z, 0.11, 0.86, 0.11, TIMBER);
          g.box(u, y(u) + 0.56, z, 0.15, 0.06, 0.15, pal.colors.jade!);
          g.box(u, y(u) + 0.62, z, 0.09, 0.08, 0.09, pal.colors.cochineal!);
        }
        rope(g, u0, y(u0) + 0.54, mid, y(mid) + 0.1, z, 0.1, TIMBER);
        rope(g, mid, y(mid) + 0.1, u1, y(u1) + 0.54, z, 0.1, TIMBER);
        rope(g, u0, y(u0) - 0.12, u1, y(u1) - 0.12, sz * 0.4, 0.34, TIMBER);
      }
    } else {
      deckSlab(g, u0, y(u0), u1, y(u1), 0.1, STONE_DARK, pal.path);
      deckSlab(g, u0, y(u0) - 0.1, u1, y(u1) - 0.1, 0.05, pal.colors.jade!, pal.colors.jade!);
      // Corbels step out from each bank as far as there is air for them.
      const room = Math.min(...span.tiles.map((t) => (Number.isNaN(t.ground) ? 9 : t.y - t.ground))) - 0.2;
      const steps = Math.max(0, Math.min(n > 1 ? 4 : 2, Math.floor(room / 0.12)));
      for (const [u, dir] of [
        [u0, 1],
        [u1, -1],
      ] as const)
        for (let k = 0; k < steps; k++) {
          const len = (n > 1 ? 0.62 : 0.34) * (1 - k / steps);
          g.box(u + (dir * len) / 2, y(u) - 0.15 - 0.12 * (k + 1), 0, len, 0.12, 0.84, k % 2 ? STONE : STONE_DARK, true);
        }
      // A carved keystone block on each face at mid-span.
      for (const sz of [-1, 1]) g.box(mid, y(mid) - 0.2, sz * 0.5, 0.2, 0.2, 0.04, pal.colors.cochineal!);
    }
    g.pop();
  },

  monument(g, pal) {
    // Her: a stepped temple-tower. Six tiers banded in jade and cochineal, each face carved with a
    // stepped fret; a twin stair with a jade balustrade on both visible faces; ember bowls on the
    // corners; twin shrines under tall pierced roof combs; and between them a standing sun-stone,
    // whose glowing rings the animator turns.
    g.push().scale(HER);
    g.box(0, 0, 0, 1.12, 0.14, 1.12, STONE_DARK);
    const tiers: [number, number][] = [
      [1.0, 0.44],
      [0.88, 0.42],
      [0.76, 0.4],
      [0.64, 0.38],
      [0.54, 0.34],
      [0.46, 0.3],
    ];
    let y = 0.14;
    for (const [i, [w, h]] of tiers.entries()) {
      g.box(0, y, 0, w, h, w, i % 2 ? STONE : STONE_DARK);
      g.box(
        0,
        y + h - 0.07,
        0,
        w + 0.06,
        0.07,
        w + 0.06,
        i % 3 === 2 ? pal.colors.cochineal! : pal.colors.jade!,
      );
      for (const face of [0, Math.PI / 2]) {
        g.push().rotY(face);
        // Twin stairs with a balustrade between them.
        for (const dx of [-0.15, 0.15])
          for (let s = 0; s < 3; s++)
            g.box(dx, y, w / 2 + (2 - s) * 0.035 + 0.02, 0.16, (h * (s + 1)) / 3, 0.04, STONE);
        g.box(0, y, w / 2 + 0.03, 0.07, h + 0.03, 0.07, pal.colors.jade!);
        // Stepped frets either side of the stair, alternating colour by tier.
        if (w > 0.6)
          for (const s of [-1, 1]) {
            const fx = s * (w / 2 - 0.1),
              hex = i % 2 ? pal.colors.cochineal! : pal.colors.obsidian!;
            g.box(fx, y + h * 0.2, w / 2 + 0.006, 0.12, 0.05, 0.012, hex);
            g.box(fx + s * 0.035, y + h * 0.2 + 0.05, w / 2 + 0.006, 0.05, 0.08, 0.012, hex);
            g.box(fx, y + h * 0.2 + 0.13, w / 2 + 0.006, 0.12, 0.04, 0.012, hex);
          }
        g.pop();
      }
      // Ember bowls on the corners of the two lowest terraces.
      if (i < 2)
        for (const [sx, sz] of [
          [1, 1],
          [1, -1],
          [-1, 1],
        ] as const) {
          const c = w / 2 - 0.02;
          g.cyl(sx * c, y + h, sz * c, 0.05, 0.08, 0.08, pal.colors.obsidian!, 6);
          g.cone(sx * c, y + h + 0.08, sz * c, 0.055, 0.14, EMBER, 5);
        }
      y += h;
    }
    // The summit platform and twin shrines.
    g.box(0, y, 0, 0.52, 0.05, 0.52, pal.colors.jade!);
    y += 0.05;
    for (const dx of [-0.15, 0.15]) {
      g.box(dx, y, -0.02, 0.2, 0.34, 0.36, pal.colors.cochineal!);
      g.box(dx, y, 0.161, 0.09, 0.22, 0.012, pal.colors.obsidian!);
      g.box(dx + Math.sign(dx) * 0.101, y + 0.08, -0.02, 0.012, 0.16, 0.1, pal.colors.obsidian!);
      g.box(dx, y + 0.34, -0.02, 0.25, 0.06, 0.41, pal.colors.jade!);
      // Roof combs: tall, pierced, flaring to a stepped crest.
      g.box(dx, y + 0.4, -0.02, 0.15, 0.5, 0.22, STONE);
      for (let r = 0; r < 3; r++)
        g.box(
          dx,
          y + 0.46 + r * 0.14,
          0.092,
          0.06,
          0.07,
          0.012,
          r % 2 ? pal.colors.cochineal! : pal.colors.jade!,
        );
      g.box(dx, y + 0.9, -0.02, 0.21, 0.06, 0.28, pal.colors.cochineal!);
      g.box(dx, y + 0.96, -0.02, 0.15, 0.1, 0.2, STONE).box(
        dx,
        y + 1.06,
        -0.02,
        0.08,
        0.1,
        0.12,
        pal.colors.jade!,
      );
      // Feather banners streaming off each comb.
      g.box(dx + Math.sign(dx) * 0.13, y + 0.62, -0.02, 0.02, 0.3, 0.14, pal.ground).box(
        dx + Math.sign(dx) * 0.13,
        y + 0.52,
        -0.02,
        0.022,
        0.12,
        0.1,
        EMBER,
      );
    }
    // The sun-stone stands between the combs, turned to face the island.
    g.box(0, y, 0.02, 0.08, 1.2, 0.08, STONE_DARK).box(0, y + 1.1, 0.02, 0.2, 0.08, 0.14, pal.colors.jade!);
    g.push()
      .at(0, y + SUN_Y, 0.02)
      .rotY(Math.PI / 4)
      .rotX(Math.PI / 2);
    g.cyl(0, -0.03, 0, 0.3, 0.3, 0.06, STONE, 16, pal.colors.obsidian!);
    g.pop();
    g.pop();
  },

  skins: {
    // Axolotl Dart, Obsidian Blade, Feather Shield, Quetzal Wisp, Stone Jaguar.
    runner: { body: BLOSSOM, trim: '#B23A48', prop: '#B23A48', head: -1, features: ['gills', 'tail', 'eyes'], pale: '#2B2D42' },
    soldier: { body: '#B23A48', trim: '#2B2D42', prop: '#2B2D42', head: 2, features: ['crest'] },
    shieldbearer: { body: '#B23A48', trim: '#F28F3B', prop: '#A7C957', head: -1, features: ['crest'] },
    flyer: { body: '#1F7A6C', trim: '#A7C957', prop: '#B23A48', head: -1, features: ['beak', 'plumeTail', 'crest'] },
    brute: { body: STONE_DARK, trim: '#2B2D42', prop: '#1F7A6C', head: -1, features: ['ears', 'snout', 'tail', 'tusks'] },
  },

  eggs: {
    // A pink axolotl peeking out from under the garden: a head at the waterline with feathery gills.
    'aztec.axolotl'(g, pal) {
      g.box(0, 0, 0, 0.2, 0.11, 0.16, BLOSSOM);
      g.box(0, 0.02, 0.085, 0.14, 0.05, 0.03, '#F3B7C2');
      for (const s of [-1, 1]) {
        g.box(s * 0.06, 0.07, 0.081, 0.03, 0.03, 0.01, pal.colors.obsidian!);
        for (let i = 0; i < 3; i++)
          g.push()
            .at(s * 0.1, 0.05 + i * 0.03, -0.03)
            .rotZ(-s * (0.3 + i * 0.4))
            .box(s * 0.05, 0, 0, 0.09, 0.02, 0.03, pal.colors.cochineal!)
            .pop();
      }
    },
    // A ridged cacao pod where a maize cob ought to be.
    'aztec.cacao'(g) {
      g.push().at(0, 0.1, 0).rotZ(0.5).scale(0.6, 1, 0.6);
      g.sphere(0, 0, 0, 0.11, '#9C4A2E', 6);
      g.pop();
      g.box(0.03, 0.17, 0, 0.02, 0.07, 0.02, REED);
    },
    // The hub of the calendar stone; the wrong-way ring around it belongs to the animator.
    'aztec.disc'(g) {
      g.cyl(0, 0, 0, 0.035, 0.03, 0.03, EMBER, 8);
    },
  },

  skyShapes: [
    // Far: a hazy sun behind the mist and the far volcano with its thread of smoke.
    {
      depth: 0,
      css: 'left:14%;top:8%;width:22vmin;height:22vmin;border-radius:50%;background:#F2C48A;opacity:.28;filter:blur(2px)',
      motion: { kind: 'breathe', period: 14, amount: 0.2 },
    },
    {
      depth: 0,
      css: 'left:58%;bottom:25%;width:44vmin;height:32vmin;background:linear-gradient(#2F7F74,#145B57 60%);opacity:.5;clip-path:polygon(0 100%,37% 13%,43% 17%,49% 10%,56% 16%,62% 12%,100% 100%)',
    },
    {
      depth: 0,
      css: 'left:calc(58% + 15vmin);bottom:calc(25% + 28vmin);width:20vmin;height:6vmin;border-radius:50%;background:#DCEBD2;opacity:.3;filter:blur(6px)',
      motion: [
        { kind: 'sway', period: 22, x: 2, y: 0.6 },
        { kind: 'breathe', period: 9, amount: 0.4 },
      ],
    },
    // Mid: the far jungle ridge.
    {
      depth: 1,
      css: 'left:-9%;bottom:22%;width:64%;height:30%;background:#0B3C49;opacity:.35;clip-path:polygon(0 100%,8% 52%,20% 70%,34% 30%,47% 62%,60% 40%,74% 72%,88% 50%,100% 100%)',
    },
    {
      depth: 1,
      css: 'left:10%;top:44%;width:80vmin;height:7vmin;border-radius:50%;background:#DCEBD2;opacity:.14;filter:blur(10px)',
      motion: { kind: 'breathe', period: 13, amount: 0.4 },
    },
    // Near: the nearer ridge and slabs of mist passing in front of it.
    {
      depth: 2,
      css: 'right:-9%;bottom:18%;width:62%;height:26%;background:#145B57;opacity:.4;clip-path:polygon(0 100%,10% 60%,24% 78%,40% 36%,55% 66%,70% 44%,86% 70%,100% 48%,100% 100%)',
    },
    {
      depth: 2,
      css: 'left:4%;top:34%;width:44vmin;height:5vmin;border-radius:50%;background:#DCEBD2;opacity:.2;filter:blur(8px)',
      motion: { kind: 'cross', period: 320 },
    },
    {
      depth: 2,
      css: 'left:66%;top:22%;width:30vmin;height:4vmin;border-radius:50%;background:#DCEBD2;opacity:.16;filter:blur(8px)',
      motion: { kind: 'cross', period: 420 },
    },
    // Front: mist lying on the lake, breathing as it goes.
    {
      depth: 3,
      css: 'left:30%;bottom:10%;width:60vmin;height:7vmin;border-radius:50%;background:#DCEBD2;opacity:.25;filter:blur(10px)',
      motion: [
        { kind: 'cross', period: 230, x: -1 },
        { kind: 'breathe', period: 11, amount: 0.3 },
      ],
    },
    {
      depth: 3,
      css: 'left:-12%;bottom:20%;width:76vmin;height:8vmin;border-radius:50%;background:#DCEBD2;opacity:.2;filter:blur(12px)',
      motion: [
        { kind: 'cross', period: 280 },
        { kind: 'breathe', period: 15, amount: 0.35 },
      ],
    },
  ],

  champion(g, pal) {
    // Jade tunic, a feather back-fan, a round shield and a paddle-club.
    g.box(-0.1, 0, 0, 0.12, 0.42, 0.14, TIMBER).box(0.1, 0, 0, 0.12, 0.42, 0.14, TIMBER);
    g.box(0, 0.42, 0, 0.44, 0.52, 0.26, pal.colors.jade!);
    g.box(0, 0.42, 0, 0.48, 0.1, 0.3, EMBER);
    g.sphere(0, 1.1, 0, 0.15, TIMBER, 6);
    g.box(0, 1.2, 0, 0.34, 0.06, 0.34, pal.colors.cochineal!);
    for (let i = -2; i <= 2; i++)
      g.push()
        .at(0, 1.0, -0.16)
        .rotZ(i * 0.32)
        .box(0, 0.1, 0, 0.07, 0.5, 0.03, i % 2 ? pal.ground : pal.colors.cochineal!)
        .pop();
    g.push()
      .at(-0.3, 0.7, 0.14)
      .rotX(Math.PI / 2)
      .cyl(0, 0, 0, 0.24, 0.24, 0.05, pal.ground, 10, EMBER)
      .pop();
    g.box(0.32, 0.3, 0.1, 0.06, 0.9, 0.05, STONE_DARK).box(
      0.32,
      0.9,
      0.1,
      0.12,
      0.34,
      0.05,
      pal.colors.obsidian!,
    );
  },

  animate(ctx) {
    const { group, pal, sim } = ctx;
    const eggs = sim.world.eggs;
    // The turning rings of every calendar stone; only the one hiding the egg starts out of true.
    const discIndex = eggs.findIndex((e) => e.id === 'aztec.disc');
    const chosen = ctx.eggSpot(discIndex);
    const rings = eggs[discIndex]!.spots.map((s) => {
      const m = new THREE.Mesh(ringGeo(pal).build(), flatMaterial());
      m.position.set(s.x, s.y + 0.008, s.z);
      group.add(m);
      return { m, egg: s === chosen };
    });
    const WRONG = 2.3;
    let turn = sim.eggsFound[discIndex] ? 0 : WRONG;

    // The canal's fall: two pale ribbons sliding down the drop, one behind the other.
    const fall = sim.map.def.scenery.find((s) => s.type === 'loopCanal');
    const ribbons: THREE.Mesh[] = [];
    if (fall)
      for (let i = 0; i < 2; i++) {
        const g = new Geo();
        g.box(0, 0, 0, 0.12, 0.16, 0.012, '#F4FBF7');
        const m = new THREE.Mesh(g.build(), flatMaterial());
        group.add(m);
        ribbons.push(m);
      }

    // One canoe that crosses the open water in front of the island, very slowly.
    const cg = new Geo();
    aztec.scenery.canoe!(cg, { type: 'canoe', x: 0, z: 0, rot: 0, scale: 1 }, 0, pal);
    cg.box(0.3, 0, 0, 0.1, 0.34, 0.1, pal.colors.jade!).sphere(0.3, 0.4, 0, 0.07, TIMBER, 6);
    const canoe = new THREE.Mesh(cg.build(), flatMaterial());
    group.add(canoe);

    // A quetzal: long green tail streamers, crossing behind Her now and then.
    const bg = new Geo();
    bg.box(0, 0, 0, 0.26, 0.1, 0.1, pal.colors.jade!)
      .box(0.16, 0.03, 0, 0.1, 0.09, 0.09, pal.ground)
      .box(0.23, 0.05, 0, 0.06, 0.03, 0.03, HUSK);
    bg.box(0.04, 0, 0.05, 0.1, 0.06, 0.02, pal.colors.cochineal!);
    bg.box(-0.4, 0.03, 0.02, 0.6, 0.02, 0.03, pal.ground).box(
      -0.34,
      0.03,
      -0.02,
      0.48,
      0.02,
      0.03,
      pal.colors.jade!,
    );
    const bird = new THREE.Mesh(bg.build(), flatMaterial());
    const wings = new Geo();
    wings
      .tri(-0.06, 0.1, 0, 0.1, 0.1, 0, 0, 0.12, 0.34, pal.colors.jade!)
      .tri(0.1, 0.1, 0, -0.06, 0.1, 0, 0, 0.12, 0.34, pal.colors.jade!);
    wings
      .tri(0.1, 0.1, 0, -0.06, 0.1, 0, 0, 0.12, -0.34, pal.colors.jade!)
      .tri(-0.06, 0.1, 0, 0.1, 0.1, 0, 0, 0.12, -0.34, pal.colors.jade!);
    const wing = new THREE.Mesh(wings.build(), flatMaterial());
    bird.add(wing);
    group.add(bird);
    const mon = sim.map.monument;

    // Her crown: two glowing rings on the face of the sun-stone, counter-turning, and a slow pulse.
    const crown = new THREE.Group();
    crown.position.set(mon.x, mon.y + (SUMMIT + SUN_Y) * HER, mon.z + 0.02 * HER);
    crown.rotation.y = Math.PI / 4;
    const glow = new THREE.MeshBasicMaterial({ color: '#8FE8D0' });
    const mkRing = (r0: number, r1: number, teeth: number, hex: string, lift: number): THREE.Mesh => {
      const rg = new Geo();
      rg.push().rotX(Math.PI / 2);
      rg.disc(0, lift, 0, r1 * HER, hex, 24, r0 * HER);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        rg.push()
          .rotY(a)
          .box(r1 * HER, lift - 0.006, 0, 0.07 * HER, 0.012, 0.05 * HER, hex)
          .pop();
      }
      rg.pop();
      const m = new THREE.Mesh(rg.build(), flatMaterial());
      crown.add(m);
      return m;
    };
    const outer = mkRing(0.2, 0.27, 8, EMBER, 0.045 * HER);
    const inner = mkRing(0.09, 0.16, 4, pal.colors.jade!, 0.05 * HER);
    const eg = new Geo();
    eg.push()
      .rotX(Math.PI / 2)
      .disc(0, 0.055 * HER, 0, 0.07 * HER, '#FFFFFF', 12)
      .pop();
    const eye = new THREE.Mesh(eg.build(), glow);
    crown.add(eye);
    group.add(crown);
    const cool = new THREE.Color('#5FCDB4'),
      warm = new THREE.Color('#D8FFF2');

    return (time, rawDt, events) => {
      // The first frame can arrive without a usable delta; treat it as no time passing.
      const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
      if (!ctx.reducedMotion) {
        outer.rotation.z = time * 0.12;
        inner.rotation.z = -time * 0.2;
      }
      glow.color.copy(cool).lerp(warm, 0.5 + 0.5 * Math.sin(time * 0.9));

      for (const e of events) if (e.type === 'egg' && e.s === 'aztec.disc') turn = Math.min(turn, WRONG);
      if (sim.eggsFound[discIndex] && turn > 0)
        turn = ctx.reducedMotion ? 0 : Math.max(0, turn - dt * (0.4 + turn));
      for (const r of rings) r.m.rotation.y = r.egg && ctx.curiositiesActive() ? turn : 0;

      if (fall)
        ribbons.forEach((m, i) => {
          const f = ctx.reducedMotion ? 0.3 + i * 0.4 : (time * 0.22 + i * 0.5) % 1;
          m.position.set(fall.x + 1.05 + (i - 0.5) * 0.06, 1.17 - f * 0.7, fall.z + 0.352);
        });

      const lap = ctx.reducedMotion ? 0.3 : (time * 0.008) % 1;
      const sway = ctx.reducedMotion ? 0 : Math.sin(time * 0.9) * 0.012;
      canoe.position.set(3.8 + lap * 10.4, sway, 14.25);
      canoe.rotation.z = sway * 2;

      const f = (time * 0.02) % 1;
      bird.visible = !ctx.reducedMotion && f < 0.45;
      if (bird.visible) {
        const u = f / 0.45;
        bird.position.set(
          mon.x + 6 - u * 30,
          mon.y + 4.6 + Math.sin(u * Math.PI * 2) * 0.4,
          mon.z - 6 + u * 6,
        );
        bird.rotation.y = Math.PI * 0.94;
        wing.scale.z = 0.55 + 0.45 * Math.abs(Math.sin(time * 2.2));
      }
    };
  },
};
