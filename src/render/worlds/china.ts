import * as THREE from 'three';
import '../bosses/nian';
import '../bosses/terracottaGeneral';
import { hexToLinear, mixHex, shiftHex } from '../color';
import { Geo, meshOf } from '../geo';
import { china as chinaDef } from '../../data/worlds/china';
import type { BridgeSpan, WorldArt } from './types';

const chinaMap = chinaDef.map;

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
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A curved-eave roof: a wide thin slab, a hipped cap and four upturned corner tips. */
function eaveRoof(
  g: Geo,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  hex: string,
  tip: string,
): void {
  g.box(x, y, z, w + 0.34, 0.05, d + 0.34, hex);
  g.pyramid(x, y + 0.05, z, w + 0.1, h, d + 0.1, hex);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      g.box(x + sx * (w / 2 + 0.17), y + 0.03, z + sz * (d / 2 + 0.17), 0.09, 0.1, 0.09, tip);
}

/** A plaster wall along x with a round opening, built from vertical slices. `cy` and `r` place the circle. */
function moonWall(
  g: Geo,
  w: number,
  h: number,
  t: number,
  cy: number,
  r: number,
  wall: string,
  cap: string,
  rim: string,
): void {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + (i / n) * w,
      xc = x0 + w / n / 2,
      dx = Math.abs(xc);
    if (dx >= r) {
      g.box(xc, 0, 0, w / n + 0.002, h, t, wall);
      continue;
    }
    const half = Math.sqrt(r * r - dx * dx),
      lo = cy - half,
      hi = cy + half;
    if (lo > 0.01) g.box(xc, 0, 0, w / n + 0.002, lo, t, wall);
    g.box(xc, hi, 0, w / n + 0.002, h - hi, t, wall);
    // A dark rim just inside the opening makes the circle read.
    g.box(xc, hi, 0, w / n + 0.002, 0.04, t + 0.03, rim);
    if (lo > 0.01) g.box(xc, lo - 0.04, 0, w / n + 0.002, 0.04, t + 0.03, rim);
  }
  g.box(0, h, 0, w + 0.16, 0.06, t + 0.2, cap);
  g.roof(0, h + 0.06, 0, w + 0.1, 0.12, t + 0.14, cap);
}

/** Overall scale of Her, shared by the monument builder and the live crown. */
const PAGODA = 1.18;
const FWD = new THREE.Vector3(-1, -1, -1).normalize();
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const UP = new THREE.Vector3(-1, 2, -1).normalize();

/** The Mist Terraces: karst peaks, mirror paddies, a zigzag bridge, moon gates and a lacquered pavilion. */
/**
 * A stone pillar for the sky: a flat karst silhouette whose foot dissolves into the mist, like the island's
 * own underside. `at` places it; width and height are in vmin.
 */
const pillar = (at: string, w: number, h: number, colour: string, opacity: number): string =>
  `${at};width:${w}vmin;height:${h}vmin;opacity:${opacity};background:linear-gradient(${colour} 45%,${colour}00);` +
  'clip-path:polygon(20% 100%,13% 46%,19% 15%,33% 3%,52% 0,69% 7%,79% 25%,86% 58%,81% 100%)';

export const china: WorldArt = {
  scenery: {
    karst(g, it, y, pal) {
      const k = it.scale,
        v = it.n ?? 0,
        rock = pal.cliff,
        moss = pal.colors.pine!;
      g.cyl(it.x, y, it.z, 0.5 * k, 0.38 * k, 1.0 * k, rock, 7);
      g.cyl(
        it.x + 0.04 * k,
        y + 1.0 * k,
        it.z - 0.03 * k,
        0.38 * k,
        0.26 * k,
        (0.9 + rnd(v) * 0.5) * k,
        rock,
        7,
      );
      const top = y + (1.9 + rnd(v) * 0.5) * k;
      g.dome(it.x + 0.04 * k, top, it.z - 0.03 * k, 0.27 * k, moss, 7, 3, 0.8);
      // A shoulder spur with its own cap and a clinging pine.
      g.cyl(it.x + 0.36 * k, y, it.z + 0.26 * k, 0.26 * k, 0.16 * k, (0.8 + rnd(v + 5) * 0.4) * k, rock, 6);
      g.dome(it.x + 0.36 * k, y + (0.8 + rnd(v + 5) * 0.4) * k, it.z + 0.26 * k, 0.17 * k, moss, 6, 2, 0.8);
      g.cyl(it.x - 0.2 * k, y + 1.0 * k, it.z + 0.26 * k, 0.03 * k, 0.02 * k, 0.3 * k, pal.colors.ink!, 5);
      g.cone(it.x - 0.2 * k, y + 1.2 * k, it.z + 0.26 * k, 0.16 * k, 0.26 * k, moss, 6);
    },
    crag(g, it, y, pal) {
      const k = it.scale,
        v = it.n ?? 0;
      g.cyl(it.x, y + 0.35, it.z, 0.4 * k, 0.26 * k, 0.5 * k, pal.cliff, 6);
      g.cyl(it.x + 0.16 * k, y + 0.35, it.z + 0.18 * k, 0.2 * k, 0.12 * k, 0.3 * k, pal.cliff, 5);
      g.dome(it.x, y + 0.85, it.z, 0.27 * k, pal.colors.pine!, 6, 2, 0.6);
      g.cone(it.x - 0.1 * k, y + 0.95, it.z + (v ? 0.1 : -0.1), 0.14 * k, 0.3 * k, pal.colors.pine!, 6);
    },
    // Peaks standing off in the mist; their feet dissolve into the sky like the island's underside.
    farKarst(g, it, y, pal) {
      const k = it.scale,
        v = it.n ?? 0,
        h = (3.2 + rnd(v) * 2.2) * k;
      const rock = mixHex(pal.cliff, pal.colors.mist!, 0.42),
        moss = mixHex(pal.colors.pine!, pal.colors.mist!, 0.4);
      g.fadeBelow = -0.2;
      g.fadeDepth = 3;
      g.fadeTo = hexToLinear(pal.sky[pal.sky.length - 1]!);
      g.cyl(it.x, -3.4, it.z, 0.8 * k, 0.6 * k, 3.4 + h * 0.5, rock, 7);
      g.cyl(it.x + 0.08 * k, h * 0.5, it.z, 0.6 * k, 0.36 * k, h * 0.5, rock, 7);
      g.dome(it.x + 0.08 * k, h, it.z, 0.38 * k, moss, 7, 3, 0.8);
      g.cyl(it.x + 0.6 * k, -3.4, it.z + 0.5 * k, 0.45 * k, 0.25 * k, 3.4 + h * 0.45, rock, 6);
      g.dome(it.x + 0.6 * k, h * 0.45, it.z + 0.5 * k, 0.26 * k, moss, 6, 2, 0.8);
      if (v % 3 === 0) {
        // A thread of waterfall down the face.
        g.box(it.x + 0.3 * k, 0.2, it.z + 0.62 * k, 0.1 * k, h * 0.5, 0.03, pal.colors.mist!);
      }
    },
    pavilion(g, it, y, pal) {
      const red = pal.colors.lacquer!,
        ink = pal.colors.ink!,
        paper = pal.colors.paper!;
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 2.2, 0.14, 1.3, pal.cliff).box(0, 0.14, 0, 2.0, 0.06, 1.1, paper);
      g.stairs(-0.3, 0, 0.75, 0.6, 0.14, 0.2, 2, pal.cliff);
      for (const sx of [-0.85, -0.28, 0.28, 0.85])
        for (const sz of [-0.42, 0.42]) g.cyl(sx, 0.2, sz, 0.06, 0.06, 0.8, red, 6);
      // Low lattice rail between the front columns, and a back screen.
      for (const sx of [-0.56, 0.56])
        g.box(sx, 0.2, 0.42, 0.5, 0.05, 0.03, red).box(sx, 0.36, 0.42, 0.5, 0.04, 0.03, red);
      g.box(0, 0.2, -0.44, 1.7, 0.7, 0.04, paper);
      for (let i = -2; i <= 2; i++) g.box(i * 0.34, 0.2, -0.415, 0.03, 0.7, 0.02, red);
      g.box(0, 1.0, 0, 1.95, 0.08, 1.05, red);
      eaveRoof(g, 0, 1.08, 0, 2.0, 1.1, 0.5, ink, red);
      g.box(0, 1.5, 0, 0.9, 0.3, 0.5, red);
      eaveRoof(g, 0, 1.8, 0, 0.95, 0.55, 0.42, ink, red);
      g.sphere(0, 2.3, 0, 0.07, paper, 6);
      g.pop();
    },
    // The gate the road passes through: one tile wide so the build ground either side stays free.
    moonGate(g, it, y, pal) {
      g.push().at(it.x, y, it.z + 0.3);
      moonWall(g, 1.0, 1.3, 0.16, 0.42, 0.4, pal.colors.mist!, pal.colors.ink!, pal.colors.ink!);
      g.box(-0.46, 0, 0.1, 0.1, 0.5, 0.1, pal.colors.lacquer!).box(
        0.46,
        0,
        0.1,
        0.1,
        0.5,
        0.1,
        pal.colors.lacquer!,
      );
      g.pop();
    },
    // Garden gates on the back rim, with nothing but sky behind the opening.
    moonGateSmall(g, it, y, pal) {
      g.push().at(it.x, y, it.z).rotY(it.rot);
      moonWall(g, 1.3, 1.36, 0.14, 0.72, 0.46, pal.colors.mist!, pal.colors.ink!, pal.colors.lacquer!);
      g.pop();
    },
    gate(g, it, y, pal) {
      const red = pal.colors.lacquer!,
        ink = pal.colors.ink!;
      for (const s of [-1, 1]) {
        g.box(it.x, y, it.z + s * 0.52, 0.16, 0.12, 0.16, pal.cliff);
        g.cyl(it.x, y + 0.12, it.z + s * 0.52, 0.055, 0.055, 1.2, red, 6);
      }
      g.box(it.x, y + 1.05, it.z, 0.08, 0.07, 1.3, red);
      g.box(it.x, y + 1.3, it.z, 0.3, 0.05, 1.56, ink);
      g.push()
        .at(it.x, y + 1.35, it.z)
        .rotY(Math.PI / 2)
        .roof(0, 0, 0, 1.46, 0.14, 0.26, ink)
        .pop();
      g.box(it.x, y + 1.14, it.z, 0.04, 0.14, 0.36, pal.colors.paper!);
    },
    // Impossible architecture: a waterfall that feeds itself. The channel steps downhill all the way round
    // and still arrives at the top of the rock it left.
    endlessStream(g, it, y, pal) {
      const water = pal.water,
        foam = pal.colors.mist!,
        rock = pal.cliff,
        n = 6,
        len = 2.9;
      g.push().at(it.x, y, it.z);
      g.cyl(0, 0, -1.5, 0.42, 0.3, 1.25, rock, 6);
      g.dome(0, 1.25, -1.5, 0.3, pal.colors.pine!, 6, 2, 0.5);
      g.box(0.02, 0.2, -1.2, 0.5, 0.92, 0.06, foam);
      for (let side = 0; side < 2; side++)
        for (let i = 0; i < n; i++) {
          const t = (side * n + i) / (2 * n),
            h = 1.0 - t * 0.78;
          const z = side === 0 ? -1.2 + (i + 0.5) * (len / n) : -1.2 + len - (i + 0.5) * (len / n),
            x = side === 0 ? 0.26 : -0.26;
          g.box(x, h - 0.1, z, 0.3, 0.1, len / n + 0.01, rock, false, water);
          g.box(x + 0.13, h - 0.1, z, 0.04, 0.14, len / n + 0.01, rock).box(
            x - 0.13,
            h - 0.1,
            z,
            0.04,
            0.14,
            len / n + 0.01,
            rock,
          );
          g.box(x, h - 0.16, side === 0 ? z + len / n / 2 : z - len / n / 2, 0.22, 0.07, 0.03, foam);
          if (i % 2 === 1) g.box(x, 0, z, 0.06, h - 0.1, 0.06, pal.colors.ink!);
        }
      // The far turn.
      g.box(0, 0.5, -1.2 + len + 0.12, 0.82, 0.1, 0.26, rock, false, water);
      g.pop();
    },
    teaTable(g, it, y, pal) {
      g.cyl(it.x, y, it.z, 0.05, 0.05, 0.2, pal.colors.ink!, 6).cyl(
        it.x,
        y + 0.2,
        it.z,
        0.3,
        0.3,
        0.05,
        pal.colors.lacquer!,
        8,
      );
      g.cyl(it.x, y + 0.25, it.z, 0.06, 0.04, 0.08, pal.colors.paper!, 6);
      for (const [dx, dz] of [
        [-0.42, 0.1],
        [0.4, 0.16],
        [0.05, -0.42],
      ] as const)
        g.cyl(it.x + dx, y, it.z + dz, 0.1, 0.1, 0.14, pal.colors.celadon!, 6);
    },
    // A memorial slab with invented geometric marks, never real writing.
    stele(g, it, y, pal) {
      const k = it.scale;
      g.box(it.x, y, it.z, 0.5 * k, 0.12 * k, 0.34 * k, pal.cliff);
      g.box(it.x, y + 0.12 * k, it.z, 0.34 * k, 0.8 * k, 0.14 * k, pal.colors.mist!);
      g.roof(it.x, y + 0.92 * k, it.z, 0.42 * k, 0.1 * k, 0.22 * k, pal.colors.ink!);
      for (let i = 0; i < 4; i++)
        g.box(
          it.x + (i % 2 ? 0.05 : -0.05) * k,
          y + (0.24 + i * 0.16) * k,
          it.z + 0.071 * k,
          (i % 2 ? 0.1 : 0.16) * k,
          0.05 * k,
          0.01,
          pal.colors.ink!,
        );
    },
    wall(g, it, y, pal) {
      const n = it.n ?? 3;
      g.box(it.x + (n - 1) / 2, y, it.z - 0.4, n, 0.5, 0.12, pal.colors.mist!);
      g.box(it.x + (n - 1) / 2, y + 0.5, it.z - 0.4, n + 0.06, 0.05, 0.22, pal.colors.ink!);
      for (let i = 0; i < n; i++)
        g.box(it.x + i, y + 0.2, it.z - 0.335, 0.26, 0.14, 0.01, pal.colors.celadon!);
    },
    rail(g, it, y, pal) {
      const n = it.n ?? 1,
        side = it.rot,
        red = pal.colors.lacquer!;
      const alongX = side < 2,
        off = side === 0 || side === 2 ? -0.46 : 0.46;
      for (let i = 0; i <= n * 2; i++) {
        const t = -0.5 + i * 0.5;
        const px = alongX ? it.x + t : it.x + off,
          pz = alongX ? it.z + off : it.z + t;
        g.box(px, y, pz, 0.06, i % 2 === 0 ? 0.36 : 0.28, 0.06, red);
        if (i % 2 === 0) g.pyramid(px, y + 0.36, pz, 0.09, 0.06, 0.09, pal.colors.ink!);
      }
      const cx = alongX ? it.x + (n - 1) / 2 : it.x + off,
        cz = alongX ? it.z + off : it.z + (n - 1) / 2;
      g.box(cx, y + 0.24, cz, alongX ? n : 0.04, 0.04, alongX ? 0.04 : n, red);
      g.box(cx, y + 0.1, cz, alongX ? n : 0.03, 0.03, alongX ? 0.03 : n, red);
    },
    // A string of paper lanterns between two poles. Slot 2 is left empty: the egg or a live lantern fills it.
    lanterns(g, it, y, pal) {
      const n = it.n ?? 5,
        gap = 0.45,
        x1 = it.x + (n - 1) * gap + 0.22,
        x0 = it.x - 0.22;
      for (const x of [x0, x1])
        g.cyl(x, y, it.z, 0.035, 0.03, 1.12, pal.colors.ink!, 5).sphere(
          x,
          y + 1.14,
          it.z,
          0.05,
          pal.colors.lacquer!,
          5,
        );
      g.box((x0 + x1) / 2, y + 1.0, it.z, x1 - x0, 0.02, 0.02, pal.colors.ink!);
      for (let i = 0; i < n; i++) {
        if (i === 2) continue;
        lantern(g, it.x + i * gap, y + 0.74, it.z, pal.colors.lacquer!, pal.colors.ink!);
      }
    },
    stoneLantern(g, it, y, pal) {
      g.box(it.x, y, it.z, 0.3, 0.08, 0.3, pal.cliff).cyl(
        it.x,
        y + 0.08,
        it.z,
        0.07,
        0.06,
        0.3,
        pal.cliff,
        6,
      );
      g.box(it.x, y + 0.38, it.z, 0.24, 0.05, 0.24, pal.cliff).box(
        it.x,
        y + 0.43,
        it.z,
        0.16,
        0.14,
        0.16,
        pal.colors.paper!,
      );
      g.pyramid(it.x, y + 0.57, it.z, 0.34, 0.16, 0.34, pal.cliff);
    },
    pine(g, it, y, pal) {
      const k = it.scale,
        lean = (rnd(it.x * 7 + it.z) - 0.5) * 0.12;
      g.cyl(it.x, y, it.z, 0.06 * k, 0.04 * k, 0.5 * k, pal.colors.ink!, 5);
      for (let i = 0; i < 3; i++)
        g.cone(
          it.x + lean * i,
          y + (0.3 + i * 0.3) * k,
          it.z,
          (0.36 - i * 0.08) * k,
          0.5 * k,
          i === 1 ? shiftHex(pal.colors.pine!, 0.04) : pal.colors.pine!,
          7,
        );
    },
    bamboo(g, it, y, pal) {
      const n = it.n ?? 4,
        stem = mixHex(pal.colors.pine!, pal.colors.celadon!, 0.45);
      for (let i = 0; i < n; i++) {
        const a = rnd(it.x * 3 + it.z * 5 + i),
          dx = (a - 0.5) * 0.5,
          dz = (rnd(i + it.x) - 0.5) * 0.4,
          h = 0.9 + a * 0.7;
        g.cyl(it.x + dx, y, it.z + dz, 0.03, 0.025, h, stem, 5);
        g.box(it.x + dx, y + h * 0.5, it.z + dz, 0.075, 0.02, 0.075, pal.colors.pine!);
        g.cone(it.x + dx, y + h - 0.1, it.z + dz, 0.13, 0.34, pal.colors.pine!, 5);
      }
    },
    rocks(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 3); i++) {
        const r = (0.16 + rnd(i + it.x) * 0.12) * it.scale;
        g.cyl(it.x + i * 0.34 - 0.3, y, it.z + (i % 2) * 0.2 - 0.1, r, r * 0.6, r * 1.3, pal.cliff, 6);
      }
    },
    // Seedling rows on a paddy: `n` tiles along x, `scale` tiles along z. Water tiles only.
    sprouts(g, it, y, pal) {
      const nx = it.n ?? 1,
        nz = Math.round(it.scale),
        w = y - 0.1;
      const green = mixHex(pal.colors.pine!, pal.colors.celadon!, 0.55);
      for (let ix = 0; ix < nx * 3; ix++)
        for (let iz = 0; iz < nz * 2; iz++)
          g.cone(it.x - nx / 2 + 0.18 + ix * 0.33, w, it.z - nz / 2 + 0.25 + iz * 0.5, 0.03, 0.1, green, 4);
      // The dyke that holds the mirror.
      g.box(it.x, w - 0.02, it.z + nz / 2 - 0.03, nx, 0.09, 0.06, pal.cliff).box(
        it.x + nx / 2 - 0.03,
        w - 0.02,
        it.z,
        0.06,
        0.09,
        nz,
        pal.cliff,
      );
    },
    farmer(g, it, y, pal) {
      const w = y - 0.1;
      g.box(it.x, w, it.z, 0.12, 0.2, 0.1, pal.colors.ink!).sphere(
        it.x,
        w + 0.25,
        it.z + 0.03,
        0.05,
        pal.colors.paper!,
        5,
      );
      g.cone(it.x, w + 0.27, it.z + 0.03, 0.15, 0.09, pal.colors.paper!, 8);
    },
    lotus(g, it, y, pal) {
      const w = y - 0.095,
        pad = shiftHex(pal.colors.celadon!, 0.06);
      for (let i = 0; i < (it.n ?? 2); i++) {
        const dx = (rnd(i + it.x * 3) - 0.5) * 0.7,
          dz = (rnd(i * 5 + it.z) - 0.5) * 0.6,
          r = (0.11 + rnd(i) * 0.07) * it.scale;
        g.disc(it.x + dx, w, it.z + dz, r, pad, 8);
        if (i === 0) g.cone(it.x + dx, w, it.z + dz, 0.05, 0.08, pal.colors.paper!, 5);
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
          pal.colors.pine!,
        );
    },
    sampan(g, it, y, pal) {
      const w = y - 0.1;
      g.push().at(it.x, w, it.z).rotY(0.5);
      g.box(0, 0, 0, 0.8, 0.09, 0.26, pal.colors.ink!)
        .box(0.44, 0.03, 0, 0.14, 0.09, 0.18, pal.colors.ink!)
        .box(-0.44, 0.03, 0, 0.14, 0.09, 0.18, pal.colors.ink!);
      g.push()
        .rotY(Math.PI / 2)
        .roof(0, 0.09, -0.05, 0.24, 0.14, 0.36, pal.colors.paper!)
        .pop();
      g.box(-0.3, 0.09, 0, 0.02, 0.5, 0.02, pal.colors.ink!);
      g.pop();
    },
  },

  // Two kinds of span, both a full tile wide in the road's colour with lacquer-red sides and nothing solid
  // hanging beneath: the moon bridge, flat with a shallow arch springing
  // from its banks, and the flying stair, whose treads climb from the foot to the head on slim red posts.
  bridge(g, span, pal) {
    const red = pal.colors.lacquer!,
      ink = pal.colors.ink!,
      alongX = span.along === 'x',
      n = span.tiles.length;
    const { lo, yLo, yHi } = rampOf(span, chinaMap.elevation);
    const at = (u: number, y: number, len: number, wide: number, h: number, hex: string, top = hex): void => {
      g.box(alongX ? u : span.x0, y, alongX ? span.z0 : u, alongX ? len : wide, h, alongX ? wide : len, hex, true, top);
    };
    if (yLo === yHi) {
      at(lo + n / 2, yLo - 0.1, n, 1, 0.1, red, pal.path);
      at(lo + n / 2, yLo - 0.15, n, 0.8, 0.05, ink);
      if (span.style === 'moon') {
        // The arch: deep at the springing, a sliver at the crown, in slices so that it reads as a curve.
        const k = n * 6;
        for (let i = 0; i < k; i++) {
          const f = (i + 0.5) / k,
            sag = 0.42 * (1 - Math.sin(f * Math.PI)) + 0.04;
          for (const s of [-0.44, 0.44])
            g.box(
              alongX ? lo + f * n : span.x0 + s,
              yLo - 0.15 - sag,
              alongX ? span.z0 + s : lo + f * n,
              alongX ? n / k + 0.002 : 0.1,
              sag,
              alongX ? 0.1 : n / k + 0.002,
              red,
              true,
            );
        }
      }
      return;
    }
    // A climbing span: four treads to the tile, the first at the foot's height and the last a tread below the head.
    const steps = n * 4;
    for (let i = 0; i < steps; i++) {
      const y = yLo + ((yHi - yLo) * (i + 1)) / (steps + 1);
      at(lo + (i + 0.5) / 4, y - 0.1, 0.25, 1, 0.1, red, pal.path);
      at(lo + (i + 0.5) / 4, y - 0.16, 0.25, 0.7, 0.06, ink);
    }
    for (const t of span.tiles) {
      if (t.under === 'PATH' || t.under === 'WATER' || t.under === 'VOID' || Number.isNaN(t.ground)) continue;
      const u = alongX ? t.x : t.z,
        top = yLo + ((yHi - yLo) * (u - lo)) / n - 0.16;
      for (const s of [-0.4, 0.4]) {
        const px = alongX ? t.x : t.x + s,
          pz = alongX ? t.z + s : t.z;
        g.box(px, t.ground, pz, 0.16, 0.06, 0.16, pal.cliff);
        g.box(px, t.ground + 0.06, pz, 0.09, top - t.ground - 0.06, 0.09, red);
      }
      at(u, top - 0.07, 0.07, 0.89, 0.07, red);
    }
  },

  // Her: a slender seven-roofed pagoda on a railed stone terrace, crowned with a ringed spire.
  monument(g, pal) {
    const red = pal.colors.lacquer!,
      ink = pal.colors.ink!,
      paper = pal.colors.paper!,
      mist = pal.colors.mist!,
      tile = pal.colors.pine!;
    g.push()
      .scale(PAGODA)
      .rotY(Math.PI / 8);
    g.cyl(0, 0, 0, 0.78, 0.74, 0.14, pal.cliff, 8).cyl(0, 0.14, 0, 0.66, 0.62, 0.14, mist, 8);
    for (let i = 0; i < 8; i++)
      g.push()
        .rotY((i / 8) * Math.PI * 2)
        .box(0.66, 0.14, 0, 0.06, 0.2, 0.06, red)
        .pop();
    g.cyl(0, 0.3, 0, 0.7, 0.7, 0.025, red, 8);
    let y = 0.28;
    for (let i = 0; i < 7; i++) {
      const r = 0.42 - i * 0.036,
        h = 0.38 - i * 0.014;
      g.cyl(0, y, 0, r, r * 0.96, h, i % 2 ? mist : paper, 8);
      // Lacquer posts on every corner and a dark doorway on each face.
      for (let c = 0; c < 8; c++) {
        g.push().rotY((c / 8) * Math.PI * 2);
        g.box(r * 0.99, y, 0, 0.04, h, 0.04, red);
        g.pop();
        g.push().rotY(((c + 0.5) / 8) * Math.PI * 2);
        g.box(r * 0.9, y + h * 0.18, 0, 0.03, h * 0.5, r * 0.3, c % 2 ? ink : red);
        g.pop();
      }
      g.cyl(0, y + h - 0.05, 0, r + 0.03, r + 0.03, 0.05, red, 8);
      y += h;
      // The roof: a flared skirt, a pale edge, and upturned tips hung with paper bells.
      const e = r + 0.27 - i * 0.01;
      g.cyl(0, y, 0, e, e, 0.03, paper, 8);
      g.cyl(0, y + 0.03, 0, e, r * 0.8, 0.13, tile, 8);
      g.cyl(0, y + 0.03, 0, e + 0.01, e - 0.05, 0.03, ink, 8);
      for (let c = 0; c < 8; c++) {
        g.push().rotY((c / 8) * Math.PI * 2);
        g.pyramid(e - 0.02, y + 0.03, 0, 0.1, 0.12, 0.08, red);
        g.box(e, y - 0.08, 0, 0.035, 0.07, 0.035, paper);
        g.pop();
      }
      y += 0.16;
    }
    // Spire: a mast with stacked rings and a pearl (the live crown floats round it, see animate).
    g.cyl(0, y, 0, 0.12, 0.06, 0.14, ink, 8);
    g.cyl(0, y + 0.14, 0, 0.025, 0.02, 0.82, ink, 6);
    for (let i = 0; i < 5; i++)
      g.cyl(0, y + 0.22 + i * 0.11, 0, 0.13 - i * 0.02, 0.13 - i * 0.02, 0.035, red, 8);
    g.sphere(0, y + 0.84, 0, 0.075, paper, 8);
    g.cone(0, y + 0.9, 0, 0.03, 0.16, red, 5);
    g.pop();
    // Front steps onto the terrace.
    g.stairs(-0.14, 0, 0.84 * PAGODA, 0.28, 0.28 * PAGODA, 0.24, 3, pal.cliff);
  },

  skins: {
    runner: { body: '#8E1418', trim: '#F6E7C1', prop: '#2A2A2E', head: -1, features: ['horns', 'glow', 'tail'] },
    soldier: { body: '#B26A4C', trim: '#2A2A2E', prop: '#6F9185', head: -1, features: ['topknot'] },
    shieldbearer: { body: '#B26A4C', trim: '#2A2A2E', prop: '#8C4F38', head: -1, features: ['topknot'], slab: true },
    flyer: { body: '#F6E7C1', trim: '#A4161A', prop: '#2A2A2E', head: 1, features: ['glow'] },
    brute: { body: '#A45F44', trim: '#2A2A2E', prop: '#6F9185', head: 2, features: ['topknot', 'eyes'], pale: '#2A2A2E' },
  },

  eggs: {
    // A rabbit, seen in silhouette against the moon.
    'china.rabbit'(g, pal) {
      const c = pal.colors.ink!;
      // Laid out across the screen plane (the camera's right is +x, -z) so the ears part and the tail shows.
      g.sphere(0, 0.03, 0, 0.11, c, 6).sphere(0.06, 0.17, -0.06, 0.07, c, 6);
      g.box(0.03, 0.2, -0.03, 0.03, 0.2, 0.03, c).box(0.09, 0.2, -0.09, 0.03, 0.17, 0.03, c);
      g.sphere(-0.09, 0.05, 0.09, 0.045, c, 5);
    },
    'china.koi'(g, pal) {
      const c = pal.colors.mist!;
      g.push().rotY(0.6);
      g.box(0, 0, 0, 0.11, 0.07, 0.3, c).box(0, 0.01, 0.16, 0.08, 0.05, 0.08, c);
      g.tri(0, 0.04, -0.14, 0.11, 0.04, -0.3, -0.11, 0.04, -0.3, c).tri(
        0,
        0.04,
        -0.14,
        -0.11,
        0.04,
        -0.3,
        0.11,
        0.04,
        -0.3,
        c,
      );
      g.box(0, 0.07, 0.02, 0.03, 0.03, 0.12, pal.colors.paper!);
      g.pop();
    },
    // Hangs in a lantern's place, plump and pleated.
    'china.dumpling'(g, pal) {
      const c = pal.colors.paper!;
      g.box(0, 0.2, 0, 0.012, 0.08, 0.012, pal.colors.ink!);
      g.dome(0, 0.04, 0, 0.11, c, 8, 3, 1.1);
      g.push().at(0, 0.04, 0).rotX(Math.PI).dome(0, 0, 0, 0.11, c, 8, 2, 0.4).pop();
      for (let i = -2; i <= 2; i++) g.box(i * 0.035, 0.13, 0, 0.02, 0.05, 0.05, shiftHex(c, -0.06));
    },
  },

  skyShapes: [
    // Far: a pale sun in the mist and the far ranges as cut-paper silhouettes, palest at the back.
    { depth: 0, css: 'left:66%;top:9%;width:15vmin;height:15vmin;border-radius:50%;background:#E9F1EC;opacity:.4' },
    {
      depth: 0,
      css: 'left:-9%;bottom:-6%;width:65%;height:52%;background:#B4CFC4;opacity:.55;clip-path:polygon(0 100%,0 62%,7% 40%,11% 55%,17% 22%,22% 50%,30% 34%,36% 60%,44% 30%,50% 58%,60% 44%,70% 70%,84% 52%,100% 80%,100% 100%)',
    },
    // Mid: the nearer range and the first stone pillars, almost lost in the mist.
    {
      depth: 1,
      css: 'right:-9%;bottom:-6%;width:62%;height:44%;background:#A5C5B8;opacity:.5;clip-path:polygon(0 100%,0 80%,10% 56%,16% 70%,24% 30%,30% 62%,40% 42%,47% 66%,58% 24%,64% 54%,74% 38%,82% 64%,92% 46%,100% 60%,100% 100%)',
    },
    { depth: 1, css: pillar('left:5%;bottom:36%', 5, 26, '#A5C5B8', 0.6) },
    { depth: 1, css: pillar('left:17%;bottom:44%', 3.4, 17, '#A5C5B8', 0.5) },
    { depth: 1, css: pillar('left:80%;bottom:50%', 3.8, 20, '#A5C5B8', 0.55) },
    {
      depth: 1,
      css: 'left:-10%;top:40%;width:120%;height:16%;background:linear-gradient(rgba(233,241,236,0),rgba(233,241,236,.6),rgba(233,241,236,0));opacity:.8',
      motion: { kind: 'breathe', period: 15, amount: 0.4 },
    },
    // Near: taller pillars, with slabs of mist passing between them and the far ones.
    { depth: 2, css: pillar('left:-1%;bottom:16%', 8, 42, '#8FB3A6', 0.6) },
    { depth: 2, css: pillar('left:91%;bottom:24%', 7, 38, '#8FB3A6', 0.55) },
    {
      depth: 2,
      css: 'left:8%;top:22%;width:40vmin;height:4vmin;border-radius:2vmin;background:#E9F1EC;opacity:.5',
      motion: { kind: 'cross', period: 330 },
    },
    {
      depth: 2,
      css: 'left:68%;top:36%;width:30vmin;height:3vmin;border-radius:2vmin;background:#E9F1EC;opacity:.4',
      motion: { kind: 'cross', period: 430 },
    },
    // Front: the nearest pillars at the edges of the view and the mist around their feet.
    { depth: 3, css: pillar('left:-7%;bottom:-10%', 15, 58, '#7FA69A', 0.5) },
    { depth: 3, css: pillar('left:87%;bottom:-18%', 17, 54, '#7FA69A', 0.38) },
    {
      depth: 3,
      css: 'left:30%;bottom:16%;width:56vmin;height:5vmin;border-radius:3vmin;background:#E9F1EC;opacity:.45',
      motion: { kind: 'cross', period: 250, x: -1 },
    },
    {
      depth: 3,
      css: 'left:-10%;bottom:-4%;width:120%;height:20%;background:linear-gradient(rgba(233,241,236,0),rgba(233,241,236,.8));opacity:.8',
      motion: { kind: 'breathe', period: 12, amount: 0.3 },
    },
  ],

  // The Champion as a wandering sword-saint in travelling robes and a wide hat.
  champion(g, pal) {
    const robe = pal.colors.mist!,
      red = pal.colors.lacquer!,
      ink = pal.colors.ink!;
    g.box(-0.1, 0, 0, 0.12, 0.36, 0.14, ink).box(0.1, 0, 0, 0.12, 0.36, 0.14, ink);
    g.cyl(0, 0.3, 0, 0.3, 0.2, 0.62, robe, 7);
    g.cyl(0, 0.6, 0, 0.215, 0.21, 0.07, red, 7);
    g.box(0, 0.9, 0, 0.44, 0.1, 0.24, robe);
    g.sphere(0, 1.12, 0, 0.14, pal.colors.paper!, 6);
    g.cone(0, 1.16, 0, 0.36, 0.2, pal.colors.paper!, 9);
    g.cyl(0, 1.14, 0, 0.37, 0.37, 0.02, ink, 9);
    g.box(0.3, 0.2, 0.1, 0.04, 1.3, 0.04, ink).box(0.3, 1.1, 0.1, 0.1, 0.03, 0.1, red);
    g.box(-0.3, 0.5, -0.05, 0.05, 0.6, 0.05, red);
  },

  animate(ctx) {
    const { group, pal, sim, reducedMotion } = ctx;
    const paper = pal.colors.paper!,
      red = pal.colors.lacquer!;

    // ── The moon. It dwells behind the chosen garden gate while the rabbit egg shows, then swings wide. ──
    const eggs = sim.world.eggs;
    const gate = ctx.eggSpot(0);
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 40),
      new THREE.MeshBasicMaterial({ color: mixHex(paper, pal.colors.mist!, 0.5), depthWrite: false }),
    );
    moon.renderOrder = -2;
    group.add(moon);
    const [showFor, hideFor] = eggs[0]!.cycle ?? [8, 16];
    const base = new THREE.Vector3(gate.x, gate.y + 0.1, gate.z).addScaledVector(FWD, 46);
    const placeMoon = (time: number): void => {
      const u = time % (showFor + hideFor),
        R = 11;
      let th: number;
      if (reducedMotion) th = 0;
      else if (u < showFor) th = ((u - showFor / 2) / (showFor / 2)) * 0.035;
      else {
        const f = (u - showFor) / hideFor,
          e = f * f * (3 - 2 * f);
        th = 0.035 + e * (Math.PI * 2 - 0.07);
      }
      moon.position
        .copy(base)
        .addScaledVector(RIGHT, Math.sin(th) * R)
        .addScaledVector(UP, (Math.cos(th) - 1) * R);
      moon.lookAt(moon.position.x + 1, moon.position.y + 1, moon.position.z + 1);
    };

    // ── Lanterns in the strings that do not hold the dumpling. ──
    const spare = new Geo();
    const chosen = ctx.eggSpot(2);
    for (const s of eggs[2]!.spots) if (s !== chosen) lantern(spare, s.x, s.y, s.z, red, pal.colors.ink!);
    if (spare.count) group.add(meshOf(spare));
    const ordinary = new Geo();
    lantern(ordinary, chosen.x, chosen.y, chosen.z, red, pal.colors.ink!);
    const cover = meshOf(ordinary);
    group.add(cover);

    // ── Red koi circling in the pond. ──
    const koiGeo = new Geo();
    koiGeo
      .box(0, 0, 0, 0.09, 0.05, 0.26, red)
      .tri(0, 0.03, -0.12, 0.09, 0.03, -0.26, -0.09, 0.03, -0.26, red)
      .tri(0, 0.03, -0.12, -0.09, 0.03, -0.26, 0.09, 0.03, -0.26, red);
    const KOI = [
      [9.2, 10.4, 0.55, 0.2],
      [15, 10.1, 0.5, -0.17],
      [9.3, 9.4, 0.3, -0.23],
      [9.6, 11.25, 0.3, 0.26],
      [14.7, 11, 0.32, 0.21],
      [15.3, 9.3, 0.3, -0.28],
    ] as const;
    const koi = new THREE.InstancedMesh(
      koiGeo.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true }),
      KOI.length,
    );
    koi.frustumCulled = false;
    group.add(koi);
    const pondY = ctx.groundY(9, 10) - 0.13;

    // ── Cranes crossing the sky, and slabs of mist drifting through the peaks. ──
    const craneGeo = new Geo();
    const white = pal.colors.mist!;
    craneGeo
      .box(0, 0, 0, 0.08, 0.06, 0.5, white)
      .box(0, 0.02, 0.32, 0.03, 0.03, 0.2, white)
      .box(0, 0, -0.34, 0.02, 0.02, 0.24, pal.colors.ink!);
    craneGeo
      .tri(0, 0.03, 0.12, 0.7, 0.1, -0.05, 0, 0.03, -0.14, white)
      .tri(0, 0.03, -0.14, 0.7, 0.1, -0.05, 0, 0.03, 0.12, white);
    craneGeo
      .tri(0, 0.03, 0.12, 0, 0.03, -0.14, -0.7, 0.1, -0.05, white)
      .tri(0, 0.03, -0.14, 0, 0.03, 0.12, -0.7, 0.1, -0.05, white);
    const cranes = new THREE.InstancedMesh(
      craneGeo.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true }),
      3,
    );
    cranes.frustumCulled = false;
    group.add(cranes);
    const mistMat = new THREE.MeshBasicMaterial({
      color: pal.colors.mist!,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const MIST = [
      [-2.5, 0.4, 9, 5, 0.9],
      [25, 0.2, 5, 5, 0.8],
      [12, 1.2, 15.5, 6, 0.8],
    ] as const;
    const mists = MIST.map(([x, y, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mistMat);
      m.position.set(x, y, z);
      group.add(m);
      return m;
    });

    // ── Her crown: six paper lights turning slowly round the spire, and a soft breathing glow at the pearl. ──
    const mon = ctx.map.monument,
      crownY = mon.y + 4.22 * PAGODA;
    const beadGeo = new Geo();
    for (let i = 0; i < 6; i++)
      beadGeo
        .push()
        .rotY((i / 6) * Math.PI * 2)
        .sphere(0.3, 0, 0, 0.045, paper, 6)
        .box(0.3, -0.12, 0, 0.012, 0.1, 0.012, red)
        .pop();
    const beads = new THREE.Mesh(beadGeo.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    beads.position.set(mon.x, crownY, mon.z);
    group.add(beads);
    const glowMat = new THREE.MeshBasicMaterial({
      color: paper,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glowMat);
    glow.position.set(mon.x, crownY + 0.39 * PAGODA, mon.z);
    group.add(glow);

    // ── Boss auras: the General's formation and the Nian's dread, drawn as a quiet ring on the ground. ──
    const ringMat = new THREE.MeshBasicMaterial({
      color: pal.colors.ink!,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 3, 56).rotateX(-Math.PI / 2), ringMat);
    ring.visible = false;
    group.add(ring);

    const d = new THREE.Object3D();
    return (time) => {
      const t = reducedMotion ? 0 : time;
      cover.visible = !ctx.curiositiesActive();
      placeMoon(time);
      KOI.forEach(([cx, cz, r, sp], i) => {
        const a = t * sp + i * 1.7;
        d.position.set(cx + Math.cos(a) * r, pondY, cz + Math.sin(a) * r * 0.7);
        d.rotation.set(0, -a + (sp > 0 ? Math.PI : 0), 0);
        d.scale.setScalar(1);
        d.updateMatrix();
        koi.setMatrixAt(i, d.matrix);
      });
      koi.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 3; i++) {
        const f = ((t * 0.012 + i * 0.37) % 1) * 2 - 1;
        d.position.set(11 + f * 26 + i * 2, 8.5 + i * 0.8 + Math.sin(t * 0.3 + i) * 0.2, -4 + i * 3 - f * 8);
        d.rotation.set(0, Math.PI / 2 + 0.3, Math.sin(t * 1.3 + i * 2) * 0.12);
        d.scale.setScalar(0.9);
        d.updateMatrix();
        cranes.setMatrixAt(i, d.matrix);
      }
      cranes.instanceMatrix.needsUpdate = true;
      mists.forEach((m, i) => {
        m.position.x = MIST[i]![0] + Math.sin(t * 0.05 + i * 1.9) * 1.6;
      });
      beads.rotation.y = t * 0.25;
      beads.position.y = crownY + Math.sin(t * 0.8) * 0.03;
      glowMat.opacity = 0.26 + Math.sin(t * 1.1) * 0.1;
      glow.scale.setScalar(1 + Math.sin(t * 1.1) * 0.12);

      const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
      const on =
        !!boss &&
        !boss.dead &&
        (boss.boss?.id === 'nian' ? !boss.c.dreadOff : sim.tick >= (boss.c.reformUntil ?? 0));
      ring.visible = on;
      if (on && boss) {
        ring.position.set(boss.x, boss.y + 0.03, boss.z);
        ringMat.opacity = 0.2 + Math.sin(t * 2) * 0.05;
      }
    };
  },
};

/** One hanging paper lantern, its top at y + 0.26. */
function lantern(g: Geo, x: number, y: number, z: number, body: string, trim: string): void {
  g.box(x, y + 0.2, z, 0.012, 0.07, 0.012, trim);
  g.cyl(x, y + 0.17, z, 0.05, 0.05, 0.03, trim, 6);
  g.cyl(x, y + 0.02, z, 0.085, 0.085, 0.15, body, 7);
  g.cyl(x, y, z, 0.05, 0.05, 0.02, trim, 6);
  g.box(x, y - 0.08, z, 0.015, 0.08, 0.015, trim);
}
