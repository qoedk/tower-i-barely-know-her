import * as THREE from 'three';
import '../bosses/gashadokuro';
import '../bosses/ronin';
import { hexToLinear, mixHex, shiftHex } from '../color';
import { Geo, meshOf } from '../geo';
import { japan as japanDef } from '../../data/worlds/japan';
import type { BridgeSpan, WorldArt } from './types';

/**
 * Where a span runs and what it joins: the coordinate of its low-numbered edge along its axis, and the
 * heights of the ground at that end and at the far end. A span between banks of different heights is a ramp.
 */
function rampOf(span: BridgeSpan, elevation: string[]): { lo: number; yLo: number; yHi: number } {
  const alongX = span.along === 'x',
    a = alongX ? Math.min(span.x0, span.x1) : Math.min(span.z0, span.z1),
    b = alongX ? Math.max(span.x0, span.x1) : Math.max(span.z0, span.z1);
  const level = (u: number): number =>
    Number(alongX ? elevation[span.z0]![u] : elevation[u]![span.x0]) * 0.5;
  return { lo: a - 0.5, yLo: level(a - 1), yHi: level(b + 1) };
}

/** Cheap repeatable variation from an integer, 0..1. */
const rnd = (n: number): number => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

/** A square frustum with its sides parallel to the axes: `a` is the bottom side, `b` the top side. */
function slab(
  g: Geo,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
  hex: string,
  topHex = hex,
): void {
  g.push()
    .at(x, y, z)
    .rotY(Math.PI / 4)
    .cyl(0, 0, 0, a * Math.SQRT1_2, b * Math.SQRT1_2, h, hex, 4, topHex)
    .pop();
}

/** A castle roof: a pale eave line, a dark hipped skirt and four lifted corner tips. */
function castleRoof(
  g: Geo,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
  tile: string,
  edge: string,
  tip: string,
): void {
  slab(g, x, y, z, a, a, 0.035, edge);
  slab(g, x, y + 0.035, z, a, b, h, tile);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      g.pyramid(x + sx * (a / 2 - 0.03), y + 0.035, z + sz * (a / 2 - 0.03), 0.14, 0.16, 0.14, tip);
}

/** Her: the keep. Shared by the monument builder; every height here is mirrored by the live crown in `animate`. */
const KEEP = { top: 4.15, lamp: 3.46 };

/** The Castle of Falling Petals: a white keep at dusk, cherry trees, stone lanterns and a red bridge. */
/**
 * A far floating islet for the sky: a flat silhouette with a tree on its back and a root of rock tapering away
 * beneath, like the ones that hang about the island. `at` places it; `w` is its width in vmin.
 */
const islet = (at: string, w: number, colour: string, opacity: number): string =>
  `${at};width:${w}vmin;height:${(w * 1.05).toFixed(2)}vmin;opacity:${opacity};background:linear-gradient(${colour} 55%,${colour}00);` +
  'clip-path:polygon(0 42%,29% 39%,29% 29%,20% 23%,18% 10%,28% 1%,42% 0,51% 9%,50% 22%,39% 29%,39% 39%,100% 42%,88% 54%,72% 62%,63% 100%,48% 72%,26% 62%,9% 52%)';

export const japan: WorldArt = {
  scenery: {
    turret(g, it, y, pal) {
      const k = it.scale,
        c = pal.colors,
        b = y + 0.35;
      slab(g, it.x, b, it.z, 0.98 * k, 0.8 * k, 0.5 * k, pal.cliff);
      g.box(it.x, b + 0.5 * k, it.z, 0.7 * k, 0.42 * k, 0.7 * k, c.plaster!);
      g.box(it.x + 0.351 * k, b + 0.64 * k, it.z, 0.01, 0.14 * k, 0.14 * k, c.indigo!).box(
        it.x,
        b + 0.64 * k,
        it.z + 0.351 * k,
        0.14 * k,
        0.14 * k,
        0.01,
        c.indigo!,
      );
      castleRoof(
        g,
        it.x,
        b + 0.92 * k,
        it.z,
        1.1 * k,
        0.56 * k,
        0.2 * k,
        c.charcoal!,
        c.plaster!,
        c.charcoal!,
      );
      g.box(it.x, b + 1.15 * k, it.z, 0.46 * k, 0.3 * k, 0.46 * k, c.plaster!);
      g.roof(it.x, b + 1.45 * k, it.z, 0.8 * k, 0.26 * k, 0.66 * k, c.charcoal!);
      g.box(it.x, b + 1.45 * k, it.z, 0.84 * k, 0.03, 0.7 * k, c.plaster!);
    },
    // A plaster curtain wall along x, `n` tiles long, with a tiled cap and loopholes.
    wall(g, it, y, pal) {
      const n = it.n ?? 3,
        c = pal.colors,
        cx = it.x + (n - 1) / 2;
      g.box(cx, y, it.z, n, 0.14, 0.2, pal.cliff).box(cx, y + 0.14, it.z, n, 0.42, 0.14, c.plaster!);
      g.roof(cx, y + 0.56, it.z, n + 0.06, 0.12, 0.3, c.charcoal!);
      for (let i = 0; i < n * 2; i++)
        g.box(
          it.x - 0.25 + i * 0.5,
          y + 0.3,
          it.z + 0.071,
          i % 2 ? 0.08 : 0.05,
          i % 2 ? 0.08 : 0.14,
          0.01,
          c.indigo!,
        );
    },
    teaHouse(g, it, y, pal) {
      const c = pal.colors;
      g.push().at(it.x, y, it.z);
      for (const sx of [-0.95, 0, 0.95])
        for (const sz of [-0.3, 0.42]) g.box(sx, 0, sz, 0.08, 0.14, 0.08, pal.cliff);
      g.box(0, 0.14, 0.06, 2.2, 0.06, 1.0, c.charcoal!);
      g.box(0, 0.2, -0.06, 1.9, 0.62, 0.66, c.plaster!);
      // Timber frame and a paper door standing half open.
      for (const sx of [-0.95, -0.32, 0.32, 0.95]) g.box(sx, 0.2, 0.275, 0.05, 0.62, 0.03, c.charcoal!);
      g.box(0, 0.76, 0.275, 1.95, 0.06, 0.03, c.charcoal!);
      g.box(-0.12, 0.2, 0.285, 0.34, 0.54, 0.02, c.peach!).box(0.2, 0.2, 0.285, 0.2, 0.54, 0.02, c.indigo!);
      for (let i = 0; i < 3; i++) g.box(-0.12, 0.3 + i * 0.16, 0.297, 0.34, 0.012, 0.01, c.charcoal!);
      g.box(0.63, 0.44, 0.285, 0.34, 0.26, 0.02, c.peach!).box(
        -0.63,
        0.44,
        0.285,
        0.34,
        0.26,
        0.02,
        c.peach!,
      );
      // A short indigo door curtain with an invented mark.
      g.box(0.2, 0.62, 0.3, 0.26, 0.14, 0.015, c.indigo!).box(0.2, 0.66, 0.31, 0.08, 0.05, 0.01, c.blossom!);
      g.roof(0, 0.82, 0, 2.5, 0.5, 1.36, c.charcoal!);
      g.box(0, 0.82, 0, 2.54, 0.03, 1.4, c.plaster!);
      g.box(0, 1.3, 0, 2.3, 0.05, 0.1, c.charcoal!);
      g.pop();
    },
    // Impossible architecture: a veranda walkway that climbs all the way round its little pavilion and
    // arrives back at its own first board, one storey up.
    veranda(g, it, y, pal) {
      const c = pal.colors,
        n = 5,
        r = 0.74;
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 0.8, 1.5, 0.8, c.plaster!);
      for (const s of [-1, 1]) g.box(s * 0.4, 0, 0.4, 0.06, 1.5, 0.06, c.charcoal!);
      g.box(0, 0.5, 0.401, 0.3, 0.4, 0.01, c.indigo!).box(0.401, 1.0, 0, 0.01, 0.3, 0.3, c.peach!);
      castleRoof(g, 0, 1.5, 0, 1.3, 0.3, 0.3, c.charcoal!, c.plaster!, c.charcoal!);
      for (let side = 0; side < 4; side++)
        for (let i = 0; i < n; i++) {
          const t = (side * n + i) / (4 * n),
            h = 0.3 + t * 0.75;
          g.push().rotY((-side * Math.PI) / 2);
          g.box(-r + (i + 0.5) * ((2 * r) / n), h, r - 0.12, (2 * r) / n + 0.01, 0.05, 0.3, c.peach!);
          if (i % 2 === 0) g.box(-r + (i + 0.5) * ((2 * r) / n), 0, r, 0.045, h + 0.32, 0.045, c.bridgeRed!);
          g.box(-r + (i + 0.5) * ((2 * r) / n), h + 0.26, r, (2 * r) / n + 0.01, 0.035, 0.035, c.bridgeRed!);
          g.pop();
        }
      g.pop();
    },
    // The outer gate the road enters by: two posts, a crossbeam and a small tiled roof.
    gate(g, it, y, pal) {
      const c = pal.colors;
      for (const s of [-1, 1])
        g.box(it.x + s * 0.56, y, it.z, 0.14, 1.15, 0.14, c.charcoal!).box(
          it.x + s * 0.56,
          y,
          it.z,
          0.2,
          0.1,
          0.2,
          pal.cliff,
        );
      g.box(it.x, y + 0.95, it.z, 1.4, 0.1, 0.1, c.charcoal!);
      g.roof(it.x, y + 1.15, it.z, 1.7, 0.22, 0.5, c.charcoal!);
      g.box(it.x, y + 1.15, it.z, 1.74, 0.03, 0.54, c.plaster!);
      g.box(it.x, y + 0.72, it.z + 0.06, 0.34, 0.2, 0.02, c.indigo!).box(
        it.x,
        y + 0.78,
        it.z + 0.075,
        0.1,
        0.08,
        0.01,
        c.blossom!,
      );
    },
    // The deep-red arched bridge: rails that rise and fall over the two road tiles above the koi pond.
    bridge(g, it, y, pal) {
      const red = pal.colors.bridgeRed!,
        cap = pal.colors.charcoal!;
      for (const s of [-1, 1]) {
        for (let i = 0; i <= 8; i++) {
          const t = i / 8,
            z = it.z - 1 + t * 2,
            lift = Math.sin(t * Math.PI) * 0.2;
          if (i % 2 === 0) {
            g.box(it.x + s * 0.47, y - 0.2, z, 0.07, 0.56 + lift, 0.07, red);
            g.pyramid(it.x + s * 0.47, y + 0.36 + lift, z, 0.1, 0.08, 0.1, cap);
          }
          if (i < 8) {
            const l2 = Math.sin(((i + 0.5) / 8) * Math.PI) * 0.2;
            g.box(it.x + s * 0.47, y + 0.24 + l2, z + 0.125, 0.045, 0.045, 0.27, red);
            g.box(it.x + s * 0.47, y + 0.08 + l2, z + 0.125, 0.035, 0.035, 0.27, red);
            g.box(it.x + s * 0.47, y - 0.12 + l2 * 0.6, z + 0.125, 0.06, 0.1, 0.27, red);
          }
        }
      }
    },
    basin(g, it, y, pal) {
      g.cyl(it.x, y, it.z, 0.2, 0.24, 0.2, pal.cliff, 7, pal.water);
      g.box(it.x - 0.3, y, it.z - 0.1, 0.03, 0.4, 0.03, pal.colors.moss!).box(
        it.x - 0.16,
        y + 0.36,
        it.z - 0.05,
        0.3,
        0.03,
        0.03,
        pal.colors.moss!,
      );
      g.cyl(it.x + 0.3, y, it.z + 0.2, 0.1, 0.07, 0.08, pal.cliff, 6);
    },
    cherry(g, it, y, pal) {
      const k = it.scale,
        c = pal.colors,
        v = it.x * 3 + it.z * 7,
        pale = mixHex(c.blossom!, c.peach!, 0.5);
      g.push().at(it.x, y, it.z);
      g.push()
        .rotZ((rnd(v) - 0.5) * 0.3)
        .cyl(0, 0, 0, 0.08 * k, 0.05 * k, 0.7 * k, c.charcoal!, 5)
        .pop();
      g.push()
        .at(0, 0.5 * k, 0)
        .rotZ(0.7)
        .cyl(0, 0, 0, 0.035 * k, 0.025 * k, 0.4 * k, c.charcoal!, 4)
        .pop();
      g.sphere(0, 0.95 * k, 0, 0.4 * k, c.blossom!, 7);
      g.sphere(0.3 * k, 0.8 * k, 0.16 * k, 0.27 * k, pale, 6);
      g.sphere(-0.28 * k, 0.86 * k, 0.12 * k, 0.26 * k, c.blossom!, 6);
      g.sphere(0.04 * k, 1.22 * k, -0.06 * k, 0.24 * k, pale, 6);
      // A few fallen petals round the foot.
      for (let i = 0; i < 4; i++)
        g.disc((rnd(v + i) - 0.5) * 0.9 * k, 0.012, (rnd(v + i + 9) - 0.5) * 0.9 * k, 0.04, c.blossom!, 5);
      g.pop();
    },
    // A crumb of the island adrift at dusk, with one tree or one lantern on it.
    islet(g, it, _y, pal) {
      const k = it.scale,
        v = it.n ?? 0,
        c = pal.colors;
      g.fadeBelow = -0.9;
      g.fadeDepth = 1.6;
      g.fadeTo = hexToLinear(pal.sky[pal.sky.length - 1]!);
      g.cyl(it.x, -2.4, it.z, 0.16 * k, 1.0 * k, 2.4, pal.cliff, 7, pal.ground);
      g.cyl(it.x, 0, it.z, 1.0 * k, 0.9 * k, 0.12, c.moss!, 7);
      g.push().at(it.x, 0.12, it.z);
      if (v % 3 === 2) {
        g.box(0, 0, 0, 0.3, 0.08, 0.3, pal.cliff)
          .cyl(0, 0.08, 0, 0.06, 0.05, 0.36, pal.cliff, 6)
          .box(0, 0.44, 0, 0.2, 0.14, 0.2, c.peach!);
        g.pyramid(0, 0.58, 0, 0.4, 0.16, 0.4, pal.cliff);
      } else {
        g.cyl(0, 0, 0, 0.09 * k, 0.05 * k, 0.8 * k, c.charcoal!, 5);
        g.sphere(0, 1.0 * k, 0, 0.44 * k, c.blossom!, 7)
          .sphere(0.3 * k, 0.84 * k, 0.2 * k, 0.28 * k, mixHex(c.blossom!, c.peach!, 0.5), 6)
          .sphere(-0.3 * k, 0.9 * k, 0, 0.26 * k, c.blossom!, 6);
      }
      g.cyl(0.5 * k, 0, 0.3 * k, 0.16 * k, 0.1 * k, 0.16 * k, pal.cliff, 5);
      g.pop();
    },
    stoneLantern(g, it, y, pal) {
      const k = it.scale;
      g.push().at(it.x, y, it.z).scale(k);
      g.cyl(0, 0, 0, 0.2, 0.16, 0.1, pal.cliff, 6).cyl(0, 0.1, 0, 0.07, 0.06, 0.34, pal.cliff, 6);
      g.cyl(0, 0.44, 0, 0.16, 0.18, 0.06, pal.cliff, 6).box(0, 0.5, 0, 0.2, 0.18, 0.2, pal.colors.peach!);
      for (const s of [-1, 1])
        g.box(s * 0.1, 0.5, 0.1, 0.03, 0.18, 0.03, pal.cliff).box(
          s * 0.1,
          0.5,
          -0.1,
          0.03,
          0.18,
          0.03,
          pal.cliff,
        );
      g.cyl(0, 0.68, 0, 0.3, 0.08, 0.16, pal.cliff, 6).sphere(0, 0.88, 0, 0.05, pal.cliff, 5);
      g.pop();
    },
    // A cloud-pruned garden pine: a leaning trunk carrying flat pads of needles.
    pine(g, it, y, pal) {
      const k = it.scale,
        moss = pal.colors.moss!,
        v = it.x + it.z * 3,
        lean = rnd(v) > 0.5 ? 1 : -1;
      g.push().at(it.x, y, it.z);
      g.push()
        .rotZ(lean * 0.25)
        .cyl(0, 0, 0, 0.07 * k, 0.05 * k, 0.8 * k, pal.colors.charcoal!, 5)
        .pop();
      g.dome(-lean * 0.2 * k, 0.76 * k, 0, 0.32 * k, moss, 7, 2, 0.45);
      g.dome(lean * 0.16 * k, 0.5 * k, 0.1 * k, 0.24 * k, shiftHex(moss, -0.05), 7, 2, 0.45);
      g.dome(-lean * 0.42 * k, 0.46 * k, -0.06 * k, 0.18 * k, moss, 6, 2, 0.45);
      g.pop();
    },
    // A tall war banner on a pole, with an invented mark. `n` picks the cloth.
    banner(g, it, y, pal) {
      const k = it.scale,
        c = pal.colors,
        cloth = it.n ? c.bridgeRed! : c.indigo!;
      g.box(it.x, y, it.z, 0.04, 1.5 * k, 0.04, c.charcoal!).box(
        it.x + 0.15,
        y + 1.46 * k,
        it.z,
        0.34,
        0.03,
        0.03,
        c.charcoal!,
      );
      g.box(it.x + 0.17, y + 0.56 * k, it.z, 0.26, 0.9 * k, 0.02, cloth);
      g.box(it.x + 0.17, y + 1.12 * k, it.z + 0.012, 0.14, 0.14, 0.01, c.plaster!).box(
        it.x + 0.17,
        y + 0.9 * k,
        it.z + 0.012,
        0.14,
        0.04,
        0.01,
        c.plaster!,
      );
    },
    // Raked gravel, `n` tiles along x: pale bed, combed lines, and ripples left for the rocks.
    raked(g, it, y, pal) {
      const n = it.n ?? 4,
        bed = pal.colors.plaster!,
        line = shiftHex(pal.colors.plaster!, -0.09);
      g.box(it.x, y, it.z, n, 0.03, 0.86, bed);
      for (let i = 0; i < 6; i++)
        g.box(it.x, y + 0.031, it.z - 0.36 + i * 0.145, n - 0.1, 0.004, 0.035, line);
      g.box(it.x, y, it.z - 0.44, n + 0.08, 0.07, 0.05, pal.colors.charcoal!).box(
        it.x,
        y,
        it.z + 0.44,
        n + 0.08,
        0.07,
        0.05,
        pal.colors.charcoal!,
      );
    },
    gardenRock(g, it, y, pal) {
      const k = it.scale,
        v = it.n ?? 0;
      g.disc(it.x, y + 0.036, it.z, 0.42 * k, shiftHex(pal.colors.plaster!, -0.09), 12, 0.36 * k);
      g.cyl(it.x, y, it.z, 0.24 * k, 0.12 * k, (0.3 + v * 0.1) * k, pal.cliff, 6);
      g.cyl(it.x + 0.2 * k, y, it.z + 0.12 * k, 0.13 * k, 0.07 * k, 0.16 * k, pal.cliff, 5);
      g.dome(it.x - 0.05 * k, y + (0.24 + v * 0.1) * k, it.z, 0.14 * k, pal.colors.moss!, 6, 2, 0.5);
    },
    fence(g, it, y, pal) {
      const n = it.n ?? 3,
        cx = it.x + (n - 1) / 2,
        wood = pal.colors.charcoal!;
      for (let i = 0; i <= n * 2; i++) g.box(it.x - 0.5 + i * 0.5, y, it.z, 0.045, 0.34, 0.045, wood);
      g.box(cx, y + 0.24, it.z, n, 0.03, 0.03, wood).box(cx, y + 0.12, it.z, n, 0.03, 0.03, wood);
    },
    pondRock(g, it, y, pal) {
      const k = it.scale;
      g.cyl(it.x - 0.2, y - 0.12, it.z + 0.2, 0.2 * k, 0.12 * k, 0.3 * k, pal.cliff, 6).cyl(
        it.x + 0.14,
        y - 0.12,
        it.z - 0.1,
        0.13 * k,
        0.08 * k,
        0.2 * k,
        pal.cliff,
        5,
      );
      g.dome(it.x - 0.2, y + 0.18 * k - 0.12 + 0.1 * k, it.z + 0.2, 0.1 * k, pal.colors.moss!, 5, 2, 0.5);
    },
    lily(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 2); i++) {
        const dx = (rnd(i + it.x * 3) - 0.5) * 0.6,
          dz = (rnd(i * 5 + it.z) - 0.5) * 0.6;
        g.disc(it.x + dx, y - 0.095, it.z + dz, 0.1 + rnd(i) * 0.05, pal.colors.moss!, 8);
        if (i === 0) g.cone(it.x + dx, y - 0.095, it.z + dz, 0.04, 0.07, pal.colors.blossom!, 5);
      }
    },
    reeds(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 3) * 2; i++)
        g.box(
          it.x + (rnd(i + it.z) - 0.5) * 0.3,
          y - 0.1,
          it.z + (rnd(i * 3 + it.x) - 0.5) * 0.6,
          0.02,
          0.26 + rnd(i) * 0.2,
          0.02,
          pal.colors.moss!,
        );
    },
  },

  // Arched red bridges. The deck is a full tile wide in the road's colour with a kerb no higher than a
  // sandal; the arch is two lacquered ribs under its edges, deep at the banks and a sliver at the crown, so
  // whoever walks or swims beneath stays in view. A span between banks of different heights climbs in treads.
  bridge(g, span, pal) {
    const red = pal.colors.bridgeRed!,
      dark = shiftHex(red, -0.08),
      alongX = span.along === 'x',
      n = span.tiles.length;
    const { lo, yLo, yHi } = rampOf(span, japanDef.map.elevation);
    const put = (u: number, s: number, y: number, len: number, wide: number, h: number, hex: string, top = hex): void => {
      g.box(alongX ? u : span.x0 + s, y, alongX ? span.z0 + s : u, alongX ? len : wide, h, alongX ? wide : len, hex, true, top);
    };
    const k = n * 4,
      depth = span.style === 'barbican' ? 0.24 : 0.4;
    for (let i = 0; i < k; i++) {
      const f = (i + 0.5) / k,
        u = lo + f * n,
        y = yLo === yHi ? yLo : yLo + ((yHi - yLo) * (i + 1)) / (k + 1),
        sag = depth * (1 - Math.sin(f * Math.PI)) + 0.05;
      put(u, 0, y - 0.1, 0.25, 1, 0.1, red, pal.path);
      for (const s of [-0.53, 0.53]) put(u, s, y - 0.1, 0.25, 0.06, 0.18, red);
      for (const s of [-0.42, 0.42]) put(u, s, y - 0.1 - sag, 0.25, 0.12, sag, dark);
    }
    // Capped posts at the four corners, on the banks rather than the deck.
    for (const [u, y] of [
      [lo - 0.06, yLo],
      [lo + n + 0.06, yHi],
    ] as const)
      for (const s of [-0.53, 0.53]) {
        put(u, s, y, 0.09, 0.09, 0.3, red);
        put(u, s, y + 0.3, 0.12, 0.12, 0.05, pal.colors.charcoal!);
      }
  },

  // Her: the keep itself. A battered stone base, four white storeys under sweeping charcoal roofs with
  // gabled dormers, a red-railed gallery and a great crested top roof. The lit top room is the live crown.
  monument(g, pal) {
    const c = pal.colors,
      plaster = c.plaster!,
      tile = c.charcoal!,
      red = c.bridgeRed!,
      stone = pal.cliff;
    // Stone base, down to the court one unit below the monument tile.
    slab(g, 0, -1.0, 0, 2.7, 2.2, 1.1, stone, shiftHex(stone, 0.05));
    for (let i = 0; i < 7; i++) {
      g.box(
        1.16 - (i % 3) * 0.05,
        -0.86 + (i % 4) * 0.22,
        -0.8 + i * 0.27,
        0.08,
        0.14,
        0.2,
        shiftHex(stone, i % 2 ? -0.06 : 0.05),
      );
      g.box(
        -0.8 + i * 0.27,
        -0.86 + ((i + 2) % 4) * 0.22,
        1.16 - (i % 3) * 0.05,
        0.2,
        0.14,
        0.08,
        shiftHex(stone, i % 2 ? 0.05 : -0.06),
      );
    }
    // The door the road ends at, on the south face.
    g.box(0, -1.0, 1.17, 0.5, 0.62, 0.1, c.indigo!)
      .box(-0.29, -1.0, 1.2, 0.08, 0.7, 0.1, tile)
      .box(0.29, -1.0, 1.2, 0.08, 0.7, 0.1, tile)
      .box(0, -0.34, 1.2, 0.72, 0.08, 0.12, tile);
    const tiers: [number, number, number, number][] = [
      [1.9, 0.85, 2.44, 1.5],
      [1.42, 0.75, 1.9, 1.1],
      [1.02, 0.68, 1.44, 0.78],
      [0.72, 0.6, 0, 0],
    ];
    let y = 0.1;
    tiers.forEach(([w, h, eave, top], i) => {
      g.box(0, y, 0, w, h, w, plaster);
      g.box(0, y, 0, w + 0.02, 0.07, w + 0.02, tile);
      // Windows: dark slots on the two faces the camera sees, lit peach on the upper floors.
      const nwin = 4 - i;
      for (let k = 0; k < nwin; k++) {
        const o = (k - (nwin - 1) / 2) * (w / (nwin + 0.6)),
          win = i >= 2 ? c.peach! : c.indigo!;
        g.box(o, y + h * 0.4, w / 2 + 0.006, 0.1, h * 0.32, 0.012, win).box(
          w / 2 + 0.006,
          y + h * 0.4,
          o,
          0.012,
          h * 0.32,
          0.1,
          win,
        );
      }
      y += h;
      if (i < 3) {
        castleRoof(g, 0, y, 0, eave, top, 0.24, tile, plaster, c.blossom!);
        // Triangular dormer gables break each roof on the two visible faces.
        const gw = w * 0.42;
        g.push()
          .at(0, y + 0.03, eave / 2 - 0.2)
          .roof(0, 0, 0, gw, 0.24, 0.3, tile)
          .pop();
        g.tri(
          -gw / 2 + 0.04,
          y + 0.04,
          eave / 2 - 0.045,
          gw / 2 - 0.04,
          y + 0.04,
          eave / 2 - 0.045,
          0,
          y + 0.24,
          eave / 2 - 0.045,
          plaster,
        );
        g.push()
          .at(eave / 2 - 0.2, y + 0.03, 0)
          .rotY(Math.PI / 2)
          .roof(0, 0, 0, gw, 0.24, 0.3, tile)
          .pop();
        g.tri(
          eave / 2 - 0.045,
          y + 0.04,
          gw / 2 - 0.04,
          eave / 2 - 0.045,
          y + 0.04,
          -gw / 2 + 0.04,
          eave / 2 - 0.045,
          y + 0.24,
          0,
          plaster,
        );
        y += 0.26;
      }
    });
    // The gallery round the top room.
    const gy = y - 0.6;
    g.box(0, gy, 0, 1.0, 0.04, 1.0, tile);
    for (const s of [-1, 1]) {
      g.box(s * 0.49, gy + 0.04, 0, 0.03, 0.14, 1.0, red).box(0, gy + 0.04, s * 0.49, 1.0, 0.14, 0.03, red);
      g.box(s * 0.49, gy + 0.04, s * 0.49, 0.05, 0.2, 0.05, red).box(
        s * 0.49,
        gy + 0.04,
        -s * 0.49,
        0.05,
        0.2,
        0.05,
        red,
      );
    }
    // The top roof: a wide gable with a pale edge, a ridge beam, and a pair of upswept tail finials.
    g.box(0, y, 0, 1.34, 0.035, 1.14, plaster);
    g.roof(0, y + 0.035, 0, 1.3, 0.44, 1.1, tile);
    g.tri(0.652, y + 0.06, 0.4, 0.652, y + 0.06, -0.4, 0.652, y + 0.4, 0, plaster);
    g.box(0, y + 0.45, 0, 1.36, 0.06, 0.1, tile);
    for (const s of [-1, 1]) {
      g.push()
        .at(s * 0.62, y + 0.5, 0)
        .rotZ(-s * 0.5);
      g.box(0, 0, 0, 0.12, 0.2, 0.1, c.blossom!).pyramid(0, 0.2, 0, 0.12, 0.26, 0.1, c.blossom!);
      g.pop();
    }
  },

  skins: {
    runner: { body: '#2B2D42', prop: '#353535', head: -1, features: ['scarf', 'eyes'], trim: '#9D0208' },
    soldier: { body: '#2B2D42', trim: '#9D0208', prop: '#353535', head: 1 },
    shieldbearer: { body: '#353535', trim: '#9D0208', prop: '#B89F8D', head: 1, slab: true },
    flyer: { body: '#353535', trim: '#9D0208', prop: '#353535', head: -1, features: ['beak', 'topknot'] },
    brute: { body: '#8A0A10', trim: '#353535', head: -1, features: ['horns', 'tusks', 'eyes'], prop: '#E5E5E5' },
  },

  eggs: {
    // A pot-bellied stone tanuki in a straw hat, turned to face the camera.
    'japan.tanuki'(g, pal) {
      const c = pal.colors;
      g.push().rotY(Math.PI / 4);
      g.sphere(0, 0.13, 0, 0.14, pal.cliff, 7).sphere(0, 0.14, 0.07, 0.1, c.plaster!, 6);
      g.sphere(0, 0.32, 0.02, 0.09, pal.cliff, 6);
      g.box(-0.04, 0.33, 0.1, 0.035, 0.03, 0.02, c.charcoal!).box(
        0.04,
        0.33,
        0.1,
        0.035,
        0.03,
        0.02,
        c.charcoal!,
      );
      g.cone(0, 0.36, 0.02, 0.17, 0.1, c.peach!, 8);
      g.cyl(0.14, 0.02, 0.05, 0.035, 0.03, 0.14, c.plaster!, 5);
      g.pop();
    },
    'japan.butterfly'(g, pal) {
      const blue = shiftHex(pal.colors.indigo!, 0.3, 2.2);
      g.push().rotY(Math.PI / 4);
      g.box(0, 0.02, 0, 0.02, 0.02, 0.12, pal.colors.charcoal!);
      for (const s of [-1, 1]) {
        g.tri(0, 0.03, 0.06, s * 0.16, 0.16, 0.08, 0, 0.03, -0.02, blue).tri(
          0,
          0.03,
          -0.02,
          s * 0.16,
          0.16,
          0.08,
          0,
          0.03,
          0.06,
          blue,
        );
        g.tri(0, 0.03, -0.01, s * 0.12, 0.12, -0.1, 0, 0.03, -0.07, blue).tri(
          0,
          0.03,
          -0.07,
          s * 0.12,
          0.12,
          -0.1,
          0,
          0.03,
          -0.01,
          blue,
        );
      }
      g.pop();
    },
    // One eye painted, one still blank. The second is added by `animate` once it has been clicked.
    'japan.daruma'(g, pal) {
      const c = pal.colors;
      g.push().rotY(Math.PI / 4);
      g.dome(0, 0.1, 0, 0.14, c.bridgeRed!, 8, 3, 1.1);
      g.push().at(0, 0.1, 0).rotX(Math.PI).dome(0, 0, 0, 0.14, c.bridgeRed!, 8, 2, 0.7).pop();
      g.box(0, 0.11, 0.115, 0.17, 0.11, 0.03, c.plaster!);
      g.box(-0.045, 0.15, 0.132, 0.04, 0.04, 0.01, c.charcoal!);
      g.box(0, 0.115, 0.132, 0.1, 0.012, 0.01, c.charcoal!);
      g.pop();
    },
  },

  skyShapes: [
    // Far: a low dusk sun and the far ridge.
    { depth: 0, css: 'left:14%;bottom:20%;width:30vmin;height:30vmin;border-radius:50%;background:#FFE5D9;opacity:.5' },
    {
      depth: 0,
      css: 'left:-9%;bottom:-6%;width:118%;height:32%;background:#6F5878;opacity:.3;clip-path:polygon(0 100%,0 50%,8% 62%,18% 30%,26% 56%,36% 40%,48% 66%,58% 34%,66% 58%,78% 26%,88% 60%,100% 44%,100% 100%)',
    },
    // Mid: nearer dusk hills, and far islets riding the air.
    {
      depth: 1,
      css: 'left:-9%;bottom:-8%;width:118%;height:22%;background:#5A4A68;opacity:.32;clip-path:polygon(0 100%,0 40%,10% 58%,22% 24%,34% 60%,46% 44%,56% 70%,70% 30%,82% 62%,92% 40%,100% 54%,100% 100%)',
    },
    { depth: 1, css: islet('left:7%;top:46%', 7, '#6F5878', 0.34), motion: { kind: 'bob', period: 9, y: 0.6 } },
    { depth: 1, css: islet('left:88%;top:22%', 5, '#6F5878', 0.3), motion: { kind: 'bob', period: 11, y: 0.5 } },
    { depth: 1, css: islet('left:71%;top:13%', 3.4, '#6F5878', 0.24), motion: { kind: 'bob', period: 13, y: 0.4 } },
    // Near: slabs of cloud catching the last pink, and one islet close by.
    {
      depth: 2,
      css: 'left:62%;top:16%;width:38vmin;height:4vmin;border-radius:2vmin;background:#F7CAD0;opacity:.34',
      motion: { kind: 'cross', period: 340 },
    },
    {
      depth: 2,
      css: 'left:6%;top:30%;width:28vmin;height:3vmin;border-radius:2vmin;background:#F7CAD0;opacity:.28',
      motion: { kind: 'cross', period: 450 },
    },
    {
      depth: 2,
      css: 'left:42%;top:44%;width:46vmin;height:4vmin;border-radius:2vmin;background:#FFE5D9;opacity:.22',
      motion: { kind: 'cross', period: 290 },
    },
    { depth: 2, css: islet('left:1%;top:14%', 10, '#4B4660', 0.4), motion: { kind: 'bob', period: 8, y: 0.8, x: 0.2 } },
    // Front: petals on the evening air and mist over the hills.
    {
      depth: 3,
      css:
        'left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:-16deg;opacity:.5;background-image:radial-gradient(ellipse .42vmin .22vmin,#F7CAD0 70%,transparent 78%),radial-gradient(ellipse .24vmin .36vmin,#FFE5D9 70%,transparent 78%),radial-gradient(ellipse .34vmin .2vmin,#F7CAD0 70%,transparent 78%);' +
        'background-size:41vmin 48vmin,53vmin 24vmin,67vmin 48vmin;background-position:6vmin 9vmin,21vmin 15vmin,11vmin 31vmin',
      motion: { kind: 'slide', period: 52, y: 48 },
    },
    {
      depth: 3,
      css: 'left:-10%;bottom:6%;width:120%;height:14%;background:linear-gradient(rgba(247,185,168,0),rgba(247,185,168,.45),rgba(247,185,168,0));opacity:.8',
      motion: { kind: 'breathe', period: 13, amount: 0.4 },
    },
  ],

  // The Champion as a castle guardian in a wide hat with a long spear.
  champion(g, pal) {
    const c = pal.colors;
    g.box(-0.1, 0, 0, 0.12, 0.38, 0.14, c.indigo!).box(0.1, 0, 0, 0.12, 0.38, 0.14, c.indigo!);
    g.cyl(0, 0.32, 0, 0.3, 0.2, 0.2, c.indigo!, 7);
    g.box(0, 0.5, 0, 0.42, 0.44, 0.26, c.plaster!).box(0, 0.5, 0, 0.44, 0.08, 0.28, c.bridgeRed!);
    g.box(-0.28, 0.82, 0, 0.16, 0.12, 0.3, c.bridgeRed!).box(0.28, 0.82, 0, 0.16, 0.12, 0.3, c.bridgeRed!);
    g.sphere(0, 1.1, 0, 0.14, c.peach!, 6);
    g.cone(0, 1.16, 0, 0.32, 0.16, c.charcoal!, 8);
    g.box(0.32, 0.05, 0.1, 0.04, 1.5, 0.04, c.charcoal!).pyramid(
      0.32,
      1.55,
      0.1,
      0.07,
      0.24,
      0.07,
      c.plaster!,
    );
    g.box(0.32, 1.44, 0.1, 0.12, 0.05, 0.03, c.blossom!);
  },

  animate(ctx) {
    const { group, pal, sim, reducedMotion } = ctx;
    const c = pal.colors,
      eggs = sim.world.eggs;
    const d = new THREE.Object3D();
    const basic = (): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

    // ── Falling petals over the whole island. ──
    const N = 90;
    const petalGeo = new Geo();
    petalGeo.quad([-0.05, 0, 0.03], [0.05, 0, 0.03], [0.05, 0, -0.03], [-0.05, 0, -0.03], c.blossom!, true);
    const petals = new THREE.InstancedMesh(petalGeo.build(), basic(), N);
    petals.frustumCulled = false;
    group.add(petals);

    // ── Koi in the pond by the bridge. ──
    const koiGeo = new Geo();
    koiGeo.box(0, 0, 0, 0.09, 0.05, 0.26, c.bridgeRed!).box(0, 0.03, 0.02, 0.07, 0.03, 0.1, c.plaster!);
    koiGeo
      .tri(0, 0.03, -0.12, 0.09, 0.03, -0.26, -0.09, 0.03, -0.26, c.bridgeRed!)
      .tri(0, 0.03, -0.12, -0.09, 0.03, -0.26, 0.09, 0.03, -0.26, c.bridgeRed!);
    const KOI = [
      [18.5, 8.4, 0.55, 0.2],
      [18.5, 5, 0.5, -0.27],
      [18.5, 12, 0.4, 0.3],
      [18.5, 2.4, 0.42, -0.16],
    ] as const;
    const koi = new THREE.InstancedMesh(koiGeo.build(), basic(), KOI.length);
    koi.frustumCulled = false;
    group.add(koi);
    const pondY = ctx.groundY(18, 8) - 0.13;

    // ── The blue butterfly, on the wing whenever it is not settled at its egg spot. ──
    const flyGeo = new Geo();
    const blue = shiftHex(c.indigo!, 0.3, 2.2);
    for (const s of [-1, 1])
      flyGeo
        .tri(0, 0, 0.06, s * 0.16, 0.08, 0.06, 0, 0, -0.08, blue)
        .tri(0, 0, -0.08, s * 0.16, 0.08, 0.06, 0, 0, 0.06, blue);
    const fly = new THREE.Mesh(flyGeo.build(), basic());
    group.add(fly);
    const perch = ctx.eggSpot(1);
    const [flyShow, flyHide] = eggs[1]!.cycle ?? [6, 9];

    // ── The daruma's second eye, painted when it is found. ──
    const eyeGeo = new Geo();
    const ds = ctx.eggSpot(2);
    eyeGeo
      .at(ds.x, ds.y, ds.z)
      .rotY(Math.PI / 4)
      .box(0.045, 0.15, 0.132, 0.04, 0.04, 0.012, c.charcoal!);
    const eye = meshOf(eyeGeo);
    eye.visible = false;
    group.add(eye);

    // ── The tanuki's hollow "pon": a ring that puffs out from its belly when it is clicked. ──
    const ts = ctx.eggSpot(0);
    const ponMat = new THREE.MeshBasicMaterial({
      color: c.plaster!,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pon = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2), ponMat);
    pon.position.set(ts.x, ts.y + 0.15, ts.z);
    group.add(pon);
    let ponAt = -10;

    // ── Her crown: the lit top room breathing like a lantern, and a slow wreath of petals round the roof. ──
    const mon = ctx.map.monument;
    const lampMat = new THREE.MeshBasicMaterial({
      color: c.peach!,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.34, 0.78), lampMat);
    lamp.position.set(mon.x, mon.y + KEEP.lamp, mon.z);
    group.add(lamp);
    const wreathGeo = new Geo();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2,
        r = 0.95 + rnd(i) * 0.25,
        y = (rnd(i + 20) - 0.5) * 0.5;
      wreathGeo
        .push()
        .at(Math.cos(a) * r, y, Math.sin(a) * r)
        .rotY(a)
        .rotX(rnd(i + 3) * 2)
        .quad(
          [-0.06, 0, 0.035],
          [0.06, 0, 0.035],
          [0.06, 0, -0.035],
          [-0.06, 0, -0.035],
          i % 3 ? c.blossom! : c.peach!,
          true,
        )
        .pop();
    }
    const wreath = new THREE.Mesh(wreathGeo.build(), basic());
    wreath.position.set(mon.x, mon.y + KEEP.top, mon.z);
    group.add(wreath);

    // ── The Ronin's parry: a pale ring while his guard is up. ──
    const guardMat = new THREE.MeshBasicMaterial({
      color: c.plaster!,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const guard = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.96, 40).rotateX(-Math.PI / 2), guardMat);
    guard.visible = false;
    group.add(guard);

    return (time, _dt, events) => {
      const t = reducedMotion ? 3 : time;
      for (let i = 0; i < N; i++) {
        const fall = 0.25 + rnd(i) * 0.25,
          f = (t * fall * 0.12 + rnd(i + 50)) % 1;
        d.position.set(
          -2 + rnd(i + 100) * 26 + Math.sin(t * 0.5 + i) * 0.5 - f * 2,
          7.5 - f * 7.5,
          -2 + rnd(i + 200) * 18 + Math.cos(t * 0.4 + i * 2) * 0.4,
        );
        d.rotation.set(t * 0.7 + i, i, Math.sin(t * 0.9 + i) * 1.2);
        d.scale.setScalar(0.8 + rnd(i + 7) * 0.6);
        d.updateMatrix();
        petals.setMatrixAt(i, d.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
      KOI.forEach(([cx, cz, r, sp], i) => {
        const a = t * sp + i * 1.9;
        d.position.set(cx + Math.cos(a) * r, pondY, cz + Math.sin(a) * r * 0.8);
        d.rotation.set(0, -a + (sp > 0 ? Math.PI : 0), 0);
        d.scale.setScalar(1);
        d.updateMatrix();
        koi.setMatrixAt(i, d.matrix);
      });
      koi.instanceMatrix.needsUpdate = true;

      // The butterfly's loop leaves from and returns to the perch, so settling and taking off are seamless.
      const u = (time + 2.3) % (flyShow + flyHide);
      const settled = u < flyShow && !sim.eggsFound[1];
      fly.visible = ctx.curiositiesActive() && !settled && !reducedMotion;
      if (fly.visible) {
        const f = sim.eggsFound[1] ? (time * 0.07) % 1 : (u - flyShow) / flyHide,
          a = f * Math.PI * 2,
          out = Math.sin(f * Math.PI);
        fly.position.set(
          perch.x + Math.sin(a) * 2.6 * out,
          perch.y + 0.1 + out * 1.3 + Math.sin(time * 3) * 0.08,
          perch.z + Math.sin(a * 2) * 1.6 * out,
        );
        fly.rotation.set(0, a + Math.PI / 2, 0);
        fly.scale.set(1, 0.3 + Math.abs(Math.sin(time * 9)) * 1.6, 1);
      }
      eye.visible = ctx.curiositiesActive() && !!sim.eggsFound[2];

      for (const ev of events) if (ev.type === 'egg' && ev.id === 0) ponAt = time;
      const pa = (time - ponAt) / 0.7;
      ponMat.opacity = ctx.curiositiesActive() && pa >= 0 && pa < 1 ? 0.7 * (1 - pa) : 0;
      pon.scale.setScalar(0.15 + Math.max(0, Math.min(1, pa)) * 0.5);

      lampMat.opacity = 0.42 + Math.sin(t * 0.9) * 0.16;
      wreath.rotation.y = t * 0.3;
      wreath.position.y = mon.y + KEEP.top + Math.sin(t * 0.6) * 0.06;

      const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
      guard.visible = !!boss && !boss.dead && sim.tick < boss.parryUntil;
      if (guard.visible && boss) {
        guard.position.set(boss.x, boss.y + 0.9, boss.z);
        guard.rotation.y = time * 2;
        guardMat.opacity = 0.5 + Math.sin(time * 8) * 0.15;
      }
    };
  },
};
