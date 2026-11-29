import * as THREE from 'three';
import '../bosses/draugrJarl';
import '../bosses/hrimkaldr';
import { swell } from '../fx/sky';
import { flatMaterial, Geo } from '../geo';
import type { BridgeSpan, WorldArt } from './types';

/** Tints of the six world hues: night-dark timber, weathered stave, pine, grey rock, dimmed aurora. */
const TIMBER = '#22364A',
  STAVE = '#3B5A72',
  PINE = '#1D5552',
  ROCK = '#3C5869',
  SNOW = '#F1F4F6',
  ICE = '#A9D6E5';
const VIOLET = '#7B2CBF',
  GREEN = '#2EC4B6',
  BEAK = '#C98A4B';
/** Blocked tiles are drawn a little proud of their height, and water a little below it. */
const ROCK_TOP = 0.35,
  SEA = -0.1;
/** Her is drawn larger than life; the lantern storey's height is shared with the animator. */
const HER = 1.18,
  LANTERN_Y = 4.2;

const rnd = (i: number, k: number): number => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A pine: three stacked cones, each wearing a cap of snow. */
function pine(g: Geo, x: number, y: number, z: number, k: number): void {
  g.cyl(x, y, z, 0.07 * k, 0.05 * k, 0.3 * k, TIMBER, 5);
  for (let i = 0; i < 3; i++) {
    const r = (0.42 - i * 0.1) * k,
      yy = y + (0.22 + i * 0.36) * k;
    g.cone(x, yy, z, r, 0.6 * k, PINE, 7);
    g.cone(x, yy + 0.27 * k, z, r * 0.6, 0.36 * k, SNOW, 7);
  }
}

/** A raven: a dark wedge with a beak, about a hand tall. */
function raven(g: Geo, x: number, y: number, z: number, turn: number): void {
  g.push().at(x, y, z).rotY(turn);
  g.box(0, 0, 0, 0.1, 0.13, 0.16, '#101B2B').box(0, 0.11, 0.07, 0.08, 0.08, 0.08, '#101B2B');
  g.box(0, 0.13, 0.13, 0.03, 0.03, 0.07, ROCK).box(0, 0.02, -0.12, 0.07, 0.03, 0.12, '#101B2B');
  g.pop();
}

/** A rope from a to b hanging from (or, here, arching over) its posts, as short straight pieces. */
function rope(
  g: Geo,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  z: number,
  sag: number,
  hex: string,
): void {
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

/** The Frostfjord: snow terraces over black water, a stave tower, a longship, rune stones and pines. */
export const norse: WorldArt = {
  scenery: {
    pine(g, it, y) {
      pine(g, it.x, y, it.z, it.scale);
    },
    pines(g, it, y) {
      for (let i = 0; i < (it.n ?? 3); i++)
        pine(
          g,
          it.x + i * 0.8 - 0.3 + rnd(i, it.x) * 0.3,
          y,
          it.z - 0.15 + rnd(i, 2) * 0.3,
          it.scale * (0.8 + rnd(i, 3) * 0.4),
        );
    },
    // A longhouse on the back ridge: steep snow roof, crossed gable beams, one lit door.
    hall(g, it, y) {
      g.push().at(it.x, y, it.z - 0.1);
      g.box(0, 0, 0, 3.0, 0.55, 0.8, TIMBER);
      for (let i = -3; i <= 3; i++) g.box(i * 0.44, 0, 0.401, 0.06, 0.55, 0.02, STAVE);
      g.roof(0, 0.55, 0, 3.2, 0.75, 1.0, SNOW);
      g.box(0, 0.55, 0.5, 3.2, 0.06, 0.06, TIMBER);
      for (const s of [-1, 1]) {
        g.push()
          .at(s * 1.6, 1.2, 0)
          .rotX(0.6)
          .box(0, 0, 0, 0.06, 0.5, 0.06, TIMBER)
          .pop();
        g.push()
          .at(s * 1.6, 1.2, 0)
          .rotX(-0.6)
          .box(0, 0, 0, 0.06, 0.5, 0.06, TIMBER)
          .pop();
      }
      g.box(0.5, 0, 0.405, 0.26, 0.4, 0.02, ICE).box(-0.9, 0.22, 0.405, 0.16, 0.14, 0.02, ICE);
      g.pop();
    },
    // A snow-capped outcrop on a blocked tile.
    crag(g, it, y) {
      const k = it.scale,
        y0 = y + ROCK_TOP;
      g.pyramid(it.x - 0.1, y0, it.z, 0.8 * k, 1.0 * k, 0.8 * k, ROCK);
      g.pyramid(it.x - 0.1, y0 + 0.62 * k, it.z, 0.31 * k, 0.4 * k, 0.31 * k, SNOW);
      g.pyramid(it.x + 0.26, y0, it.z + 0.2, 0.46 * k, 0.6 * k, 0.46 * k, ROCK);
      g.pyramid(it.x + 0.26, y0 + 0.36 * k, it.z + 0.2, 0.19 * k, 0.26 * k, 0.19 * k, SNOW);
      g.box(it.x - 0.24, y0, it.z + 0.3, 0.3 * k, 0.2 * k, 0.26 * k, ROCK, false, SNOW);
    },
    // A standing stone with invented runes; a bare band is left across the middle.
    runeStone(g, it, y) {
      const k = it.scale,
        v = it.n ?? 0;
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 0.56 * k, 0.86 * k, 0.16 * k, ROCK);
      g.pyramid(0, 0.86 * k, 0, 0.56 * k, 0.22 * k, 0.16 * k, ROCK);
      g.box(0, 0.86 * k, 0, 0.4 * k, 0.05 * k, 0.2 * k, SNOW);
      // Two rows of rune strokes above the band and one below.
      for (const [row, yy] of [
        [0, 0.68],
        [1, 0.14],
      ] as const)
        for (let c = 0; c < 4; c++) {
          const x = (c - 1.5) * 0.11 * k,
            lean = (rnd(c + row * 4, v + 1) - 0.5) * 1.2;
          g.box(x, yy * k, 0.081 * k, 0.02 * k, 0.13 * k, 0.012, ICE);
          if (rnd(c + row * 4, v + 7) > 0.35)
            g.push()
              .at(x, (yy + 0.07) * k, 0.081 * k)
              .rotZ(lean)
              .box(0.025 * k, 0, 0, 0.06 * k, 0.02 * k, 0.012, ICE)
              .pop();
        }
      g.pop();
    },
    // A boulder that happens to look like a hunched troll.
    trollStone(g, it, y) {
      const k = it.scale;
      g.push().at(it.x, y, it.z);
      g.dome(0, 0, 0, 0.42 * k, ROCK, 7, 3, 0.85);
      g.sphere(0, 0.42 * k, 0.14 * k, 0.2 * k, ROCK, 6);
      g.box(0, 0.36 * k, 0.33 * k, 0.07 * k, 0.1 * k, 0.07 * k, ROCK);
      g.box(-0.3 * k, 0, 0.2 * k, 0.2 * k, 0.16 * k, 0.2 * k, ROCK).box(
        0.3 * k,
        0,
        0.16 * k,
        0.18 * k,
        0.14 * k,
        0.2 * k,
        ROCK,
      );
      g.dome(0, 0.55 * k, 0.1 * k, 0.16 * k, SNOW, 6, 2, 0.5);
      g.dome(-0.12 * k, 0.3 * k, -0.1 * k, 0.2 * k, SNOW, 6, 2, 0.4);
      g.pop();
    },
    // A rail with ravens on it and room for one more.
    perch(g, it, y) {
      g.box(it.x - 0.55, y, it.z, 0.06, 0.6, 0.06, TIMBER).box(it.x + 0.6, y, it.z, 0.06, 0.6, 0.06, TIMBER);
      g.box(it.x + 0.02, y + 0.56, it.z, 1.3, 0.05, 0.05, STAVE, false, SNOW);
      raven(g, it.x - 0.36, y + 0.61, it.z, 0.4);
      raven(g, it.x - 0.1, y + 0.61, it.z, 0.9);
      raven(g, it.x + 0.47, y + 0.61, it.z, 0.2);
    },
    pier(g, it, y) {
      g.box(it.x + 0.4, y + 0.42, it.z, 1.9, 0.08, 0.8, STAVE);
      for (let i = 0; i < 6; i++) g.box(it.x - 0.4 + i * 0.32, y + 0.5, it.z, 0.03, 0.006, 0.8, TIMBER);
      for (const [dx, dz] of [
        [-0.4, 0.3],
        [0.5, 0.3],
        [1.25, 0.3],
        [1.25, -0.3],
      ] as const)
        g.box(it.x + dx, y - 0.6, it.z + dz, 0.09, 1.25, 0.09, TIMBER, false, SNOW);
    },
    // The longship at the landing: a striped sail, a shield rail and abstract spiral stem posts.
    longship(g, it, y) {
      g.push().at(it.x, y + SEA, it.z);
      g.box(0, 0, 0, 2.3, 0.22, 0.52, TIMBER, false, STAVE);
      g.box(0, 0.22, 0.24, 2.3, 0.07, 0.05, STAVE).box(0, 0.22, -0.24, 2.3, 0.07, 0.05, STAVE);
      for (const s of [-1, 1]) {
        g.box(s * 1.3, 0.04, 0, 0.36, 0.26, 0.38, TIMBER);
        g.box(s * 1.52, 0.2, 0, 0.2, 0.36, 0.22, TIMBER);
        g.box(s * 1.62, 0.5, 0, 0.12, 0.44, 0.14, TIMBER);
        // The stem curls back on itself in a square spiral.
        g.box(s * 1.54, 0.9, 0, 0.26, 0.1, 0.12, STAVE).box(s * 1.44, 0.74, 0, 0.08, 0.16, 0.12, STAVE);
      }
      for (let i = 0; i < 6; i++)
        g.push()
          .at(-0.9 + i * 0.36, 0.2, 0.275)
          .rotX(Math.PI / 2)
          .cyl(0, 0, 0, 0.13, 0.13, 0.03, [VIOLET, ICE, GREEN][i % 3]!, 8, SNOW)
          .pop();
      g.box(0, 0.2, 0, 0.07, 1.5, 0.07, STAVE);
      g.box(0, 1.5, 0, 1.3, 0.05, 0.05, STAVE);
      for (let i = 0; i < 5; i++) g.box(-0.5 + i * 0.25, 0.72, 0.02, 0.25, 0.78, 0.03, i % 2 ? SNOW : VIOLET);
      g.pop();
    },
    floes(g, it, y) {
      for (let i = 0; i < (it.n ?? 3); i++) {
        const w = (0.3 + rnd(i, it.x) * 0.4) * it.scale;
        g.push()
          .at(it.x + (rnd(i, 1) - 0.5) * 1.6, y + SEA, it.z + (rnd(i, 2) - 0.5) * 0.7)
          .rotY(rnd(i, 3) * 3)
          .box(0, -0.04, 0, w, 0.09, w * 0.7, ICE, false, SNOW)
          .pop();
      }
    },
    // Carved posts either side of the landing, with a beam and spiral finials.
    landingArch(g, it, y) {
      for (const s of [-1, 1]) {
        g.box(it.x, y - 0.6, it.z + s * 0.56, 0.14, 2.0, 0.14, TIMBER);
        g.box(it.x, y + 0.5, it.z + s * 0.56, 0.16, 0.06, 0.16, GREEN).box(
          it.x,
          y + 0.9,
          it.z + s * 0.56,
          0.16,
          0.06,
          0.16,
          VIOLET,
        );
        g.box(it.x, y + 1.5, it.z + s * 0.72, 0.1, 0.1, 0.3, STAVE).box(
          it.x,
          y + 1.6,
          it.z + s * 0.84,
          0.1,
          0.16,
          0.08,
          STAVE,
        );
      }
      g.box(it.x, y + 1.4, it.z, 0.12, 0.1, 1.3, STAVE, false, SNOW);
    },
    // The frozen tarn: plates of ice with cracks, drifted snow and one fishing hole.
    tarnIce(g, it, y) {
      const t = y + SEA + 0.012;
      g.box(it.x, t - 0.05, it.z, 2.86, 0.05, 2.86, ICE);
      g.box(it.x - 0.5, t, it.z - 0.4, 1.5, 0.012, 1.3, '#C4E3EE').box(
        it.x + 0.6,
        t,
        it.z + 0.7,
        1.2,
        0.012,
        0.9,
        '#C4E3EE',
      );
      for (const [dx, dz, w, d] of [
        [-0.9, 0.5, 0.9, 0.03],
        [-0.5, 0.75, 0.03, 0.5],
        [0.4, -0.6, 0.03, 1.1],
        [0.8, -0.2, 0.8, 0.03],
        [0.1, 0.2, 0.6, 0.03],
      ] as const)
        g.box(it.x + dx, t + 0.012, it.z + dz, w, 0.006, d, '#6FA8BF');
      g.dome(it.x - 1.0, t, it.z - 1.0, 0.4, SNOW, 7, 2, 0.35)
        .dome(it.x + 1.05, t, it.z - 0.9, 0.3, SNOW, 7, 2, 0.35)
        .dome(it.x + 0.9, t, it.z + 1.1, 0.26, SNOW, 6, 2, 0.4);
      g.disc(it.x + 0.2, t + 0.02, it.z + 0.7, 0.17, '#0D1B2A', 10);
      g.box(it.x + 0.44, t, it.z + 0.6, 0.03, 0.4, 0.03, TIMBER)
        .push()
        .at(it.x + 0.44, t + 0.4, it.z + 0.6)
        .rotZ(0.5)
        .box(-0.12, 0, 0, 0.3, 0.02, 0.02, TIMBER)
        .pop();
    },
    // Impossible architecture: a plank walk from the crag to a rock that floats beyond the ridge.
    skyBridge(g, it, y) {
      const y0 = y + ROCK_TOP + 0.9;
      const fx = it.x + 3.4,
        fz = it.z - 1.6,
        fy = y0 + 0.5;
      g.box(fx, fy - 0.5, fz, 0.9, 0.5, 0.9, ROCK, true, SNOW);
      g.push()
        .at(fx, fy - 0.5, fz)
        .rotX(Math.PI)
        .pyramid(0, 0, 0, 0.9, 0.8, 0.9, ROCK)
        .pop();
      pine(g, fx, fy, fz, 0.7);
      const n = 12;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        g.box(
          it.x + (fx - it.x) * t,
          y0 + (fy - y0) * t - Math.sin(t * Math.PI) * 0.25,
          it.z + (fz - it.z) * t,
          0.2,
          0.03,
          0.3,
          STAVE,
        );
      }
    },
    drift(g, it, y) {
      const k = it.scale;
      g.dome(it.x, y, it.z, 0.34 * k, SNOW, 7, 2, 0.45).dome(
        it.x + 0.26 * k,
        y,
        it.z + 0.12 * k,
        0.2 * k,
        SNOW,
        6,
        2,
        0.5,
      );
    },
    // Round shields hung on a rack.
    shields(g, it, y) {
      const n = it.n ?? 3;
      g.box(it.x + (n - 1) * 0.17, y + 0.4, it.z, n * 0.34 + 0.1, 0.05, 0.05, TIMBER, false, SNOW);
      g.box(it.x - 0.2, y, it.z, 0.05, 0.42, 0.05, TIMBER).box(
        it.x + (n - 1) * 0.34 + 0.2,
        y,
        it.z,
        0.05,
        0.42,
        0.05,
        TIMBER,
      );
      for (let i = 0; i < n; i++)
        g.push()
          .at(it.x + i * 0.34, y + 0.26, it.z + 0.04)
          .rotX(Math.PI / 2 - 0.2)
          .cyl(0, 0, 0, 0.15, 0.15, 0.03, [GREEN, VIOLET, ICE][i % 3]!, 8, SNOW)
          .pop();
    },
    // A cold beacon: aurora-green, never gold.
    torch(g, it, y) {
      g.box(it.x, y, it.z, 0.06, 0.7, 0.06, TIMBER);
      g.cyl(it.x, y + 0.7, it.z, 0.05, 0.1, 0.08, ROCK, 6);
      g.cone(it.x, y + 0.78, it.z, 0.08, 0.2, '#58D6CA', 5);
    },
  },

  // Rope and plank. The deck is a bare strip of road, as wide and as dark as the path, so the route reads as
  // one ribbon; what makes it a bridge hangs beside and below it: plank ends, corner posts with snow caps,
  // hand ropes that sag to the deck at mid-span, and a pair of slung cables underneath. Nothing stands
  // under the deck, so whoever walks beneath stays in view. The plank walk over the tarn has no ropes.
  bridge(g, span, pal) {
    const { n, rise } = alongDeck(g, span);
    const y = (u: number): number => span.y0 + rise * u;
    const u0 = -0.5,
      u1 = n - 0.5,
      mid = (u0 + u1) / 2;
    deckSlab(g, u0, y(u0), u1, y(u1), 0.07, TIMBER, pal.path);
    // Plank ends showing either side of the deck.
    for (let u = u0 + 0.25; u < u1; u += 0.5) g.box(u, y(u) - 0.12, 0, 0.2, 0.05, 1.12, STAVE);
    if (span.style === 'plank') {
      // A snow-capped mooring post at each corner.
      for (const sz of [-1, 1]) {
        for (const u of [u0, u1]) g.box(u, y(u) - 0.3, sz * 0.58, 0.1, 0.6, 0.1, TIMBER, false, SNOW);
      }
    } else {
      for (const sz of [-1, 1]) {
        const z = sz * 0.58;
        for (const [u, hex] of [
          [u0, GREEN],
          [u1, VIOLET],
        ] as const) {
          g.box(u, y(u) - 0.3, z, 0.1, 0.92, 0.1, TIMBER, false, SNOW);
          g.box(u, y(u) + 0.36, z + sz * 0.06, 0.12, 0.1, 0.03, hex);
        }
        // Hand rope: two straight halves meeting just above the deck, then the hangers.
        rope(g, u0, y(u0) + 0.58, mid, y(mid) + 0.1, z, 0.1, STAVE);
        rope(g, mid, y(mid) + 0.1, u1, y(u1) + 0.58, z, 0.1, STAVE);
        // The slung cable under the deck.
        rope(g, u0, y(u0) - 0.12, u1, y(u1) - 0.12, sz * 0.4, 0.34, STAVE);
      }
    }
    g.pop();
  },

  monument(g) {
    // Her: a timber stave tower. Four diminishing storeys on a stone footing, each under a skirt of
    // snow-laden roof with squared-spiral finials on every corner; a carved portal; a gallery hung with
    // round shields; long aurora banners; and above the spire a floating light that the animator
    // keeps alive, ringed by a slowly turning halo of ice.
    g.push().scale(HER);
    g.box(0, 0, 0, 0.98, 0.16, 0.98, ROCK, false, SNOW);
    g.box(0, 0.16, 0, 0.9, 0.08, 0.9, STAVE);
    const storeys: [number, number, number][] = [
      [0.8, 0.66, 0.24],
      [0.6, 0.56, 1.22],
      [0.44, 0.48, 2.06],
      [0.3, 0.3, 2.8],
    ];
    for (const [i, [w, h, y]] of storeys.entries()) {
      g.box(0, y, 0, w, h, w, TIMBER);
      // Staves and a lit window slot on both visible faces.
      const n = Math.max(2, 4 - i);
      for (const face of [0, Math.PI / 2]) {
        g.push().rotY(face);
        for (let s = 0; s <= n; s++) g.box(-w / 2 + (s / n) * w, y, w / 2 + 0.006, 0.05, h, 0.012, STAVE);
        if (i === 0) {
          // The portal: a dark door in a stepped violet frame.
          g.box(0, y, w / 2 + 0.014, 0.3, 0.46, 0.012, VIOLET).box(
            0,
            y + 0.46,
            w / 2 + 0.014,
            0.2,
            0.07,
            0.012,
            VIOLET,
          );
          g.box(0, y, w / 2 + 0.022, 0.18, 0.4, 0.012, '#0D1B2A').box(
            0,
            y + 0.3,
            w / 2 + 0.03,
            0.06,
            0.06,
            0.012,
            ICE,
          );
        } else if (i < 3) g.box(0, y + h * 0.36, w / 2 + 0.014, 0.1, h * 0.4, 0.012, ICE);
        else g.box(0, y + 0.06, w / 2 + 0.014, 0.16, 0.18, 0.012, GREEN);
        if (i === 1) {
          // The gallery: a rail on brackets, hung with three shields.
          g.box(0, y + 0.04, w / 2 + 0.1, w + 0.2, 0.04, 0.05, STAVE, false, SNOW);
          for (let b = -1; b <= 1; b++)
            g.push()
              .at(b * 0.2, y - 0.08, w / 2 + 0.13)
              .rotX(Math.PI / 2)
              .cyl(0, 0, 0, 0.085, 0.085, 0.025, [GREEN, VIOLET, ICE][b + 1]!, 8, SNOW)
              .pop();
        }
        if (i === 2)
          g.box(w / 2 - 0.05, y - 0.52, w / 2 + 0.02, 0.1, 0.5, 0.012, face ? GREEN : VIOLET).box(
            w / 2 - 0.05,
            y - 0.6,
            w / 2 + 0.02,
            0.05,
            0.1,
            0.012,
            face ? GREEN : VIOLET,
          );
        g.pop();
      }
      // The skirt roof: dark eaves under a thick lid of snow.
      const r0 = (w / 2 + 0.2) * Math.SQRT2,
        r1 = (w / 2 - 0.1) * Math.SQRT2;
      g.push()
        .at(0, y + h, 0)
        .rotY(Math.PI / 4);
      g.cyl(0, 0, 0, r0, r0, 0.05, TIMBER, 4).cyl(0, 0.05, 0, r0 * 0.96, r1, 0.27, SNOW, 4);
      g.pop();
      // Corner finials: a squared spiral lifting off each eave.
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const c = w / 2 + 0.2;
        g.box(sx * c, y + h + 0.03, sz * c, 0.06, 0.22, 0.06, VIOLET);
        g.box(sx * (c - 0.06), y + h + 0.22, sz * (c - 0.06), 0.16, 0.05, 0.16, VIOLET);
        g.box(sx * (c - 0.12), y + h + 0.15, sz * (c - 0.12), 0.05, 0.08, 0.05, GREEN);
      }
    }
    // Spire: a steep snow cap, a mast and four carved arms.
    g.pyramid(0, 3.42, 0, 0.36, 0.56, 0.36, SNOW);
    g.box(0, 3.9, 0, 0.035, 0.2, 0.035, STAVE);
    // Four carved arms cradle the light that floats above the mast.
    for (let i = 0; i < 4; i++)
      g.push()
        .at(0, 4.06, 0)
        .rotY((i * Math.PI) / 2 + Math.PI / 4)
        .box(0.11, 0, 0, 0.2, 0.035, 0.035, VIOLET)
        .box(0.2, 0, 0, 0.035, 0.16, 0.035, VIOLET)
        .pop();
    g.pop();
  },

  skins: {
    // Rime Wolf, Draugr Raider, Shieldwall Draugr, Raven Shade, Mountain Troll.
    runner: { body: ICE, trim: SNOW, prop: ROCK, head: -1, features: ['ears', 'snout', 'tail'] },
    soldier: { body: VIOLET, trim: ICE, prop: '#C4E3EE', head: 2, features: ['horns', 'eyes'], pale: '#2EC4B6' },
    shieldbearer: { body: '#5B2A96', trim: ICE, prop: GREEN, head: 2, features: ['horns'] },
    flyer: { body: '#24163F', trim: VIOLET, prop: ICE, head: -1, features: ['beak'] },
    brute: { body: '#6F8E9C', trim: SNOW, prop: ROCK, head: -1, features: ['ears', 'tusks', 'snout'] },
  },

  eggs: {
    // Two pale eyes that open in the troll-shaped boulder when the aurora brightens.
    'norse.troll'(g) {
      for (const s of [-1, 1]) {
        g.box(s * 0.075, 0.02, 0.02, 0.07, 0.06, 0.05, '#DFF3EE');
        g.box(s * 0.075, 0.03, 0.05, 0.03, 0.035, 0.012, '#0D1B2A');
      }
    },
    // A puffin among the ravens, quite unbothered.
    'norse.puffin'(g) {
      g.push().rotY(0.6);
      g.box(0, 0, 0, 0.11, 0.15, 0.14, '#101B2B').box(0, 0.01, 0.05, 0.09, 0.11, 0.06, SNOW);
      g.box(0, 0.13, 0.05, 0.1, 0.1, 0.1, '#101B2B').box(0, 0.14, 0.085, 0.08, 0.07, 0.04, SNOW);
      g.box(0, 0.14, 0.13, 0.04, 0.06, 0.07, BEAK).box(0, 0.14, 0.17, 0.035, 0.05, 0.02, ICE);
      g.box(-0.03, -0.01, 0.06, 0.03, 0.02, 0.06, BEAK).box(0.03, -0.01, 0.06, 0.03, 0.02, 0.06, BEAK);
      g.pop();
    },
    // In the bare band of the rune stone: two dots and a curve. The runes are smiling.
    'norse.rune'(g) {
      g.box(-0.07, 0.05, -0.014, 0.03, 0.05, 0.012, ICE).box(0.07, 0.05, -0.014, 0.03, 0.05, 0.012, ICE);
      g.box(0, -0.06, -0.014, 0.12, 0.022, 0.012, ICE);
      g.push().at(-0.075, -0.045, -0.014).rotZ(-0.7).box(0, 0, 0, 0.05, 0.022, 0.012, ICE).pop();
      g.push().at(0.075, -0.045, -0.014).rotZ(0.7).box(0, 0, 0, 0.05, 0.022, 0.012, ICE).pop();
    },
  },

  skyShapes: [
    // Far: stars, a low moon and a range of snow peaks catching its light.
    {
      depth: 0,
      css:
        'inset:-4%;opacity:.7;background-image:radial-gradient(#F1F4F6 1px,transparent 1.6px),radial-gradient(#A9D6E5 1px,transparent 1.4px),radial-gradient(#F1F4F6 .8px,transparent 1.2px);' +
        'background-size:173px 139px,241px 197px,97px 113px;background-position:20px 30px,90px 110px,50px 70px;mask-image:linear-gradient(#000 30%,transparent 75%);-webkit-mask-image:linear-gradient(#000 30%,transparent 75%)',
      motion: { kind: 'breathe', period: 11, amount: 0.3 },
    },
    {
      depth: 0,
      css: 'right:14%;top:9%;width:13vmin;height:13vmin;border-radius:50%;background:#DCE9F0;opacity:.5;box-shadow:0 0 6vmin 1vmin rgba(169,214,229,.25)',
    },
    {
      depth: 0,
      css: 'left:-9%;bottom:30%;width:118%;height:24%;background:linear-gradient(#A9D6E5,#1B3A4B 46%);opacity:.34;clip-path:polygon(0 100%,0 60%,6% 40%,11% 56%,19% 16%,26% 50%,33% 34%,41% 62%,50% 8%,58% 48%,66% 28%,73% 58%,82% 20%,90% 52%,96% 38%,100% 56%,100% 100%)',
    },
    // Mid: the glow where the aurora hangs, and two faint curtains swaying across it.
    {
      depth: 1,
      css: 'left:8%;top:6%;width:70%;height:34%;border-radius:50%;background:radial-gradient(ellipse at center,rgba(46,196,182,.22),rgba(123,44,191,.12) 55%,transparent 72%);filter:blur(10px)',
      motion: [
        { kind: 'sway', period: 90, x: 5 },
        { kind: 'breathe', period: 12, amount: 0.35 },
      ],
    },
    {
      depth: 1,
      css:
        'left:-6%;top:0;width:66%;height:46%;opacity:.5;filter:blur(7px);background:linear-gradient(90deg,transparent,rgba(46,196,182,.3) 16%,transparent 30%,rgba(123,44,191,.22) 48%,transparent 62%,rgba(46,196,182,.24) 80%,transparent);' +
        'mask-image:linear-gradient(transparent,#000 35%,transparent);-webkit-mask-image:linear-gradient(transparent,#000 35%,transparent)',
      motion: [
        { kind: 'sway', period: 40, x: 4 },
        { kind: 'breathe', period: 9, amount: 0.5 },
      ],
    },
    {
      depth: 1,
      css:
        'left:44%;top:2%;width:62%;height:40%;opacity:.42;filter:blur(8px);background:linear-gradient(90deg,transparent,rgba(123,44,191,.22) 20%,transparent 38%,rgba(46,196,182,.28) 58%,transparent 74%,rgba(123,44,191,.18) 90%,transparent);' +
        'mask-image:linear-gradient(transparent,#000 40%,transparent);-webkit-mask-image:linear-gradient(transparent,#000 40%,transparent)',
      motion: [
        { kind: 'sway', period: 52, x: 5 },
        { kind: 'breathe', period: 13, amount: 0.5 },
      ],
    },
    // Near: the dark mountains over the fjord, with a little light on their heads.
    {
      depth: 2,
      css: 'left:-9%;bottom:24%;width:67%;height:30%;background:linear-gradient(#24465A,#0D1B2A 34%);opacity:.75;clip-path:polygon(0 100%,7% 58%,15% 72%,28% 22%,37% 55%,48% 34%,60% 68%,72% 46%,86% 74%,100% 100%)',
    },
    {
      depth: 2,
      css: 'right:-9%;bottom:20%;width:64%;height:34%;background:linear-gradient(#2A5166,#12283A 30%);opacity:.8;clip-path:polygon(0 100%,10% 70%,22% 40%,33% 64%,46% 18%,58% 56%,70% 38%,84% 66%,100% 44%,100% 100%)',
    },
    {
      depth: 2,
      css: 'left:-10%;bottom:14%;width:120%;height:14%;background:linear-gradient(rgba(169,214,229,0),rgba(169,214,229,.2),rgba(169,214,229,0));opacity:.8',
      motion: { kind: 'breathe', period: 14, amount: 0.4 },
    },
    // Front: far snowfall and the swell on the fjord.
    {
      depth: 3,
      css:
        'left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:-10deg;opacity:.42;background-image:radial-gradient(#F1F4F6 1px,transparent 1.6px),radial-gradient(#A9D6E5 .9px,transparent 1.4px),radial-gradient(#F1F4F6 .7px,transparent 1.2px);' +
        'background-size:37vmin 48vmin,29vmin 24vmin,23vmin 16vmin;background-position:3vmin 5vmin,11vmin 17vmin,5vmin 9vmin',
      motion: { kind: 'slide', period: 36, y: 48 },
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:1.8vmin;background:${swell('#A9D6E5')} 0 0/32vmin 1.8vmin repeat-x;opacity:.22`,
      motion: [
        { kind: 'slide', period: 52, x: 32 },
        { kind: 'bob', period: 8, y: 0.4 },
      ],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:4%;width:calc(100% + 68vmin);height:2vmin;background:${swell('#A9D6E5')} 0 0/40vmin 2vmin repeat-x;opacity:.18`,
      motion: [
        { kind: 'slide', period: 44, x: -40 },
        { kind: 'bob', period: 10, y: 0.5 },
      ],
    },
  ],

  champion(g) {
    // A fur-mantled shield-bearer: plain cap, round shield, bearded axe.
    g.box(-0.1, 0, 0, 0.13, 0.42, 0.15, TIMBER).box(0.1, 0, 0, 0.13, 0.42, 0.15, TIMBER);
    g.box(0, 0.42, 0, 0.44, 0.52, 0.26, STAVE);
    g.box(0, 0.42, 0, 0.47, 0.08, 0.29, GREEN);
    g.box(0, 0.84, -0.04, 0.58, 0.2, 0.36, SNOW);
    g.box(0, 0.5, -0.17, 0.44, 0.4, 0.05, VIOLET);
    g.sphere(0, 1.14, 0, 0.15, '#C9D6DD', 6);
    g.dome(0, 1.17, 0, 0.17, ROCK, 6, 2, 0.8).box(0, 1.3, 0, 0.05, 0.08, 0.05, ICE);
    g.box(0, 0.96, 0.12, 0.16, 0.14, 0.06, SNOW);
    g.push()
      .at(-0.32, 0.7, 0.14)
      .rotX(Math.PI / 2)
      .cyl(0, 0, 0, 0.26, 0.26, 0.05, GREEN, 10, SNOW)
      .pop();
    g.box(0.33, 0.2, 0.1, 0.05, 1.1, 0.05, TIMBER).box(0.33, 1.08, 0.2, 0.04, 0.3, 0.22, ICE);
  },

  animate(ctx) {
    const { group, sim } = ctx;
    const mon = sim.map.monument;
    // The aurora: one curtain of light hung far behind the island, facing the camera.
    const uniforms = { t: { value: 0 }, bright: { value: 0.4 } };
    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 16, 1, 1),
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform float t; uniform float bright; varying vec2 u; void main(){' +
          ' float wave = sin(u.x * 9.0 + t * 0.11) * 0.08 + sin(u.x * 23.0 - t * 0.07) * 0.03;' +
          ' float y = u.y + wave; float band = smoothstep(0.1, 0.3, y) * (1.0 - smoothstep(0.34, 0.8, y));' +
          ' float folds = 0.45 + 0.55 * sin(u.x * 60.0 + sin(u.x * 7.0 + t * 0.05) * 4.0);' +
          ' float edge = smoothstep(0.0, 0.15, u.x) * (1.0 - smoothstep(0.85, 1.0, u.x));' +
          ' vec3 c = mix(vec3(0.18, 0.77, 0.71), vec3(0.48, 0.17, 0.75), smoothstep(0.2, 0.62, y));' +
          ' float a = min(0.6, band * folds * edge * bright * 0.8); gl_FragColor = vec4(c * a, a);\n#include <colorspace_fragment>\n}',
        premultipliedAlpha: true,
      }),
    );
    // The camera is orthographic, so "far behind" means back along the view direction (−1, −1, −1);
    // the other offset lifts the curtain up the screen without changing its depth order.
    const cx = sim.map.width / 2,
      cz = sim.map.depth / 2;
    curtain.position.set(cx - 2 - 30, 4 - 30, cz - 2 - 30);
    curtain.lookAt(cx - 2, 4, cz - 2);
    curtain.renderOrder = -2;
    group.add(curtain);

    // Slow snowfall over the island.
    const N = ctx.reducedMotion ? 0 : 90;
    const pos = new Float32Array(N * 3);
    const w = sim.map.width,
      d = sim.map.depth;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = rnd(i, 1) * (w + 4) - 2;
      pos[i * 3 + 1] = rnd(i, 2) * 7;
      pos[i * 3 + 2] = rnd(i, 3) * (d + 4) - 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const snow = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: '#F1F4F6',
        size: 2.2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    snow.frustumCulled = false;
    if (N) group.add(snow);

    // A raven that crosses the sky now and then.
    const rg = new Geo();
    raven(rg, 0, 0, 0, 0);
    rg.tri(0, 0.08, 0.04, 0.34, 0.12, -0.04, 0, 0.08, -0.1, '#101B2B').tri(
      0,
      0.08,
      -0.1,
      0.34,
      0.12,
      -0.04,
      0,
      0.08,
      0.04,
      '#101B2B',
    );
    rg.tri(0, 0.08, -0.1, -0.34, 0.12, -0.04, 0, 0.08, 0.04, '#101B2B').tri(
      0,
      0.08,
      0.04,
      -0.34,
      0.12,
      -0.04,
      0,
      0.08,
      -0.1,
      '#101B2B',
    );
    const bird = new THREE.Mesh(rg.build(), flatMaterial());
    group.add(bird);

    // Her crown: the lantern's light breathes, and a halo of six ice shards turns round the spire.
    const lamp = new THREE.MeshBasicMaterial({ color: '#2EC4B6' });
    const lg = new Geo();
    lg.pyramid(0, 0, 0, 0.2, 0.22, 0.2, '#FFFFFF')
      .push()
      .rotX(Math.PI)
      .pyramid(0, 0, 0, 0.2, 0.22, 0.2, '#FFFFFF')
      .pop();
    const lantern = new THREE.Mesh(lg.build(), lamp);
    lantern.position.set(mon.x, mon.y + LANTERN_Y * HER, mon.z);
    group.add(lantern);
    const hg = new Geo();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      hg.push().at(Math.cos(a) * 0.36 * HER, 0, Math.sin(a) * 0.36 * HER);
      hg.pyramid(0, 0, 0, 0.07, 0.2, 0.07, i % 2 ? '#D5ECF4' : ICE)
        .push()
        .rotX(Math.PI)
        .pyramid(0, 0, 0, 0.07, 0.12, 0.07, i % 2 ? '#D5ECF4' : ICE)
        .pop();
      hg.pop();
    }
    const halo = new THREE.Mesh(hg.build(), flatMaterial());
    halo.position.set(mon.x, mon.y + LANTERN_Y * HER, mon.z);
    group.add(halo);
    const dim = new THREE.Color('#1F9C92'),
      lit = new THREE.Color('#9FF5E6');

    const trollIndex = sim.world.eggs.findIndex((e) => e.id === 'norse.troll');
    const cycle = sim.world.eggs[trollIndex]?.cycle ?? [5, 9];

    return (time, rawDt) => {
      // The first frame can arrive without a usable delta; treat it as no time passing.
      const dt = rawDt > 0 && rawDt < 1 ? rawDt : 0;
      // Brightest exactly while the troll's eyes are open (the stage shows that egg on the same clock).
      const phase = (time + trollIndex * 2.3) % (cycle[0] + cycle[1]);
      const open = phase < cycle[0] ? Math.sin((phase / cycle[0]) * Math.PI) : 0;
      uniforms.bright.value = 0.45 + 0.55 * open;
      uniforms.t.value = ctx.reducedMotion ? 0 : time;
      lamp.color.copy(dim).lerp(lit, 0.35 + 0.35 * Math.sin(time * 0.8) + 0.3 * open);
      if (!ctx.reducedMotion) {
        halo.rotation.y = time * 0.15;
        halo.position.y = mon.y + LANTERN_Y * HER + Math.sin(time * 0.6) * 0.04;
        lantern.rotation.y = -time * 0.3;
        lantern.position.y = mon.y + LANTERN_Y * HER + Math.sin(time * 0.6 + 1) * 0.05;
      }

      for (let i = 0; i < N; i++) {
        let y = pos[i * 3 + 1]! - dt * (0.25 + rnd(i, 4) * 0.2);
        if (y < 0) y += 7;
        pos[i * 3 + 1] = y;
        pos[i * 3] = pos[i * 3]! + Math.sin(time * 0.3 + i) * dt * 0.05;
      }
      if (N) snowGeo.attributes.position!.needsUpdate = true;

      const f = (time * 0.017 + 0.2) % 1;
      bird.visible = !ctx.reducedMotion && f < 0.5;
      if (bird.visible) {
        const u = f / 0.5;
        bird.position.set(
          mon.x - 12 + u * 30,
          mon.y + 4.2 + Math.sin(u * Math.PI * 3) * 0.3,
          mon.z + 4 - u * 9,
        );
        bird.rotation.y = 1.9;
        bird.scale.set(1, 1 + Math.sin(time * 2.4) * 0.25, 1);
      }
    };
  },
};
