import * as THREE from 'three';
import '../bosses/doorman';
import '../bosses/vanishingPoint';
import { hexToLinear, mixHex, shiftHex } from '../color';
import { paradox as paradoxDef } from '../../data/bonus/paradox';
import { Geo } from '../geo';
import type { WorldArt } from './types';

/**
 * The Impossible Stair: paper, pencil and ink, with ochre for the Sun doors and slate for the Moon doors.
 *
 * Every trick here rests on one fact about the fixed camera: it looks down the diagonal (1, 1, 1), so a point
 * and the same point moved by k × (1, 1, 1) are drawn in the same place. A chain of three equal bars along
 * +x, +y and +z therefore ends where it began (the tribar); a pillar from the front of a floor to the back of
 * the ceiling is drawn upright (the belvedere); a level channel that turns two corners ends exactly above its
 * own start (the water that feeds itself). Nothing is faked in the picture: the geometry is real and the
 * camera does the rest. The endless stair itself is in the map (src/data/bonus/paradox.ts).
 */

/** Cheap repeatable variation from an integer, 0..1. */
const rnd = (n: number): number => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

type P3 = readonly [number, number, number];

/** A square bar of thickness `t` from one point to another, in any direction. */
function beam(g: Geo, a: P3, b: P3, t: number, hex: string): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  g.push().at(a[0], a[1], a[2]).rotY(Math.atan2(dx, dz)).rotX(Math.acos(dy / len)).box(0, 0, 0, t, len, t, hex, true).pop();
}

/**
 * The tribar: three bars along +x, +y and +z from (x, y, z), each `len` long. Its free end is (len, len, len)
 * from its start, which the camera draws on top of the start, so the three bars close into a triangle that
 * could not be built.
 */
function tribar(g: Geo, x: number, y: number, z: number, len: number, t: number, hex: string): void {
  g.box(x + len / 2, y - t / 2, z, len + t, t, t, hex, true);
  g.box(x + len, y - t / 2, z, t, len + t, t, hex, true);
  g.box(x + len, y + len - t / 2, z + len / 2, t, t, len + t, hex, true);
}
/** Where a bead at phase u (0..1) is on the tribar above; it loops without a visible jump. */
function tribarPoint(u: number, len: number, out: THREE.Vector3): THREE.Vector3 {
  const s = (((u % 1) + 1) % 1) * 3;
  if (s < 1) return out.set(s * len, 0, 0);
  if (s < 2) return out.set(len, (s - 1) * len, 0);
  return out.set(len, len, (s - 2) * len);
}

/** A faceless figure like a chess pawn, about 0.3 tall at scale 1, standing on (x, y, z). */
function pawn(g: Geo, x: number, y: number, z: number, k: number, hex: string, band: string): void {
  g.cyl(x, y, z, 0.075 * k, 0.06 * k, 0.03 * k, hex, 7);
  g.cyl(x, y + 0.03 * k, z, 0.055 * k, 0.03 * k, 0.15 * k, hex, 7);
  g.cyl(x, y + 0.17 * k, z, 0.05 * k, 0.05 * k, 0.02 * k, band, 7);
  g.sphere(x, y + 0.24 * k, z, 0.05 * k, hex, 6);
}

/**
 * Paving of interlocking birds: a checker of two tones in which every tile pushes a beak into its neighbour on
 * +x and a wing into its neighbour on -z, so that no bird has an outline of its own. Original, and made of
 * nothing but triangles. Covers `w` by `d` tiles from the corner (x0, z0).
 */
function birds(g: Geo, x0: number, z0: number, w: number, d: number, y: number, light: string, dark: string, ink: string): void {
  const c = 0.5, nx = Math.round(w / c), nz = Math.round(d / c), e = 0.006;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const xa = x0 + i * c, za = z0 + j * c, xb = xa + c, zb = za + c;
      const mine = (i + j) % 2 === 0 ? light : dark;
      g.quad([xa, y + e, zb], [xb, y + e, zb], [xb, y + e, za], [xa, y + e, za], mine, true);
      // The beak, into the neighbour on +x.
      if (i < nx - 1) g.tri(xb, y + 2 * e, za + c * 0.62, xb + c * 0.36, y + 2 * e, za + c * 0.42, xb, y + 2 * e, za + c * 0.22, mine, true);
      // The wing, swept back into the neighbour on -z.
      if (j > 0) g.tri(xa + c * 0.2, y + 2 * e, za, xa + c * 0.8, y + 2 * e, za, xa + c * 0.34, y + 2 * e, za - c * 0.4, mine, true);
      // An eye.
      g.quad([xb - c * 0.26, y + 3 * e, za + c * 0.46], [xb - c * 0.16, y + 3 * e, za + c * 0.46], [xb - c * 0.16, y + 3 * e, za + c * 0.36], [xb - c * 0.26, y + 3 * e, za + c * 0.36], ink, true);
    }
}

/** A pavilion whose two middle pillars swap front and back: each is real, each is drawn upright, and they disagree. */
function belvedere(g: Geo, y: number, a: number, h: number, t: number, stone: string, slab: string, accent: string): void {
  // The floor, with a line round its edge so that front and back are plain to see.
  g.box(0, y, 0, a * 2 + 0.1, 0.07, a * 2 + 0.1, slab);
  g.box(0, y + 0.07, 0, a * 2 - 0.04, 0.012, a * 2 - 0.04, accent);
  g.box(0, y + 0.07, 0, a * 2 - 0.16, 0.016, a * 2 - 0.16, slab);
  const f = y + 0.07;
  // Honest pillars at the two side corners and the back.
  for (const [px, pz] of [[-a, a], [a, -a], [-a, -a]] as const) g.box(px, f, pz, t, h, t, stone);
  // Left: from the middle of the front-left edge of the floor to the middle of the back-left edge of the ceiling.
  beam(g, [0, f, a], [-a, f + h, 0], t, stone);
  // Right: from the middle of the back-right edge of the floor to the middle of the front-right edge of the ceiling.
  beam(g, [0, f, -a], [a, f + h, 0], t, stone);
  g.box(0, f + h, 0, a * 2 + 0.14, 0.09, a * 2 + 0.14, slab);
}

const DOOR_H = 1.12;
const WALL = { x: 16.5, z0: 3.3, step: 0.34, steps: 7, y0: 1.25, y1: 2.25 } as const;
/** How far step k of the stair on the wall stands out from it. */
const wallStep = (k: number): number => 0.1 + 0.09 * k;
/** The aqueduct: its channel's height above the pool's bed, and the corners it turns from the foot of the fall. */
const AQ = { y: 2.12, w: 0.36, turns: [[0, 0], [-2, 0], [-2, -2]] } as const;
const CROWN = { len: 0.44, t: 0.09, y: 3.42 } as const;
/** Her is drawn half as large again as she was modelled, so that she stands over everything else on the island. */
const HER = 1.45;
/** Unit steps for a `treads` item's heading: east, south, west, north. */
const HEADING = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export const paradox: WorldArt = {
  scenery: {
    // A door frame spanning x, open so that walkers are seen going in and coming out. n 0 is the Sun (a round
    // head, a disc, ochre), n 1 the Moon (a pointed head, a lozenge, slate): shape first, colour second.
    door(g, it, y, pal) {
      const c = pal.colors, moon = (it.n ?? 0) === 1;
      const tint = moon ? c.slate! : c.ochre!, stone = c.paper!, ink = c.ink!;
      const x = it.x, z = it.z, w = 0.92, d = 0.16;
      g.box(x, y, z, w + 0.06, 0.03, d + 0.1, tint);
      if (moon) {
        for (const s of [-1, 1]) g.box(x + s * (w / 2 - 0.07), y + 0.03, z, 0.14, DOOR_H - 0.3, d, stone);
        g.box(x, y + DOOR_H - 0.27, z, w, 0.1, d, stone);
        g.roof(x, y + DOOR_H - 0.17, z, w + 0.08, 0.36, d + 0.02, ink);
        // The lozenge, on both faces.
        for (const s of [-1, 1])
          g.push().at(x, y + DOOR_H - 0.02, z + s * (d / 2 + 0.012)).rotZ(Math.PI / 4).box(0, -0.09, 0, 0.18, 0.18, 0.02, tint, true).pop();
        g.push().at(x, y + DOOR_H + 0.19, z).rotY(Math.PI / 4).pyramid(0, 0, 0, 0.12, 0.2, 0.12, tint).pop();
      } else {
        g.arch(x, y + 0.03, z, w, DOOR_H, d, stone, 0.14);
        g.box(x, y + DOOR_H + 0.03, z, w + 0.08, 0.05, d + 0.04, ink);
        // The disc, on both faces.
        for (const s of [-1, 1])
          g.push().at(x, y + DOOR_H - 0.1, z + s * (d / 2 + 0.012)).rotX(Math.PI / 2).cyl(0, -0.012, 0, 0.1, 0.1, 0.024, tint, 10).pop();
        g.sphere(x, y + DOOR_H + 0.18, z, 0.09, tint, 7);
      }
      // The reveals of the jambs carry the pair's colour, so it shows from in front and from behind.
      for (const s of [-1, 1]) g.box(x + s * (w / 2 - 0.145), y + 0.03, z, 0.012, DOOR_H - 0.42, d + 0.012, tint);
    },
    // The plain arch over the east gate; the road runs under it along x.
    gate(g, it, y, pal) {
      const c = pal.colors;
      g.push().at(it.x + 0.3, y, it.z).rotY(Math.PI / 2);
      g.arch(0, 0, 0, 1.04, 1.3, 0.22, c.paper!, 0.15);
      g.box(0, 1.3, 0, 1.12, 0.06, 0.28, c.ink!);
      g.pop();
      for (const s of [-1, 1]) g.cone(it.x + 0.3, y + 1.36, it.z + s * 0.42, 0.07, 0.2, c.ink!, 6);
    },
    balustrade(g, it, y, pal) {
      const n = it.n ?? 3, c = pal.colors;
      g.push().at(it.x, y, it.z).rotY(it.rot);
      for (let i = 0; i <= n * 3; i++) g.box(i / 3 - 0.5, 0, 0, 0.05, 0.2, 0.05, c.stone!);
      g.box(n / 2 - 0.5, 0.2, 0, n + 0.08, 0.05, 0.09, c.paper!);
      g.box(n / 2 - 0.5, 0, 0, n + 0.08, 0.03, 0.09, c.paper!);
      g.pop();
    },
    // A small tower: round with a cone, or square with a dome.
    turret(g, it, y, pal) {
      const k = it.scale, c = pal.colors;
      if ((it.n ?? 0) % 2 === 0) {
        g.cyl(it.x, y, it.z, 0.26 * k, 0.22 * k, 1.0 * k, c.paper!, 8);
        g.cyl(it.x, y + 1.0 * k, it.z, 0.3 * k, 0.3 * k, 0.07 * k, c.stone!, 8);
        g.cone(it.x, y + 1.07 * k, it.z, 0.3 * k, 0.5 * k, c.ink!, 8);
        g.box(it.x, y + 0.55 * k, it.z + 0.23 * k, 0.08 * k, 0.16 * k, 0.03, c.ink!);
        g.box(it.x + 0.23 * k, y + 0.3 * k, it.z, 0.03, 0.16 * k, 0.08 * k, c.ink!);
      } else {
        g.box(it.x, y, it.z, 0.44 * k, 0.9 * k, 0.44 * k, c.paper!);
        g.box(it.x, y + 0.9 * k, it.z, 0.54 * k, 0.06 * k, 0.54 * k, c.stone!);
        g.dome(it.x, y + 0.96 * k, it.z, 0.22 * k, c.ink!, 8, 3);
        g.sphere(it.x, y + 1.22 * k, it.z, 0.045 * k, c.ochre!, 5);
        g.box(it.x, y + 0.45 * k, it.z + 0.225 * k, 0.1 * k, 0.2 * k, 0.02, c.ink!);
      }
    },
    urn(g, it, y, pal) {
      const k = it.scale, c = pal.colors;
      g.box(it.x, y, it.z, 0.2 * k, 0.1 * k, 0.2 * k, c.stone!);
      g.cyl(it.x, y + 0.1 * k, it.z, 0.05 * k, 0.11 * k, 0.16 * k, c.paper!, 7);
      g.cyl(it.x, y + 0.26 * k, it.z, 0.11 * k, 0.07 * k, 0.07 * k, c.paper!, 7, c.pencil!);
    },
    // Little walkers: the same faceless pawn in four coats.
    figure(g, it, y, pal) {
      const c = pal.colors, v = it.n ?? 0;
      const coat = [c.ink!, c.pencil!, c.paper!, c.stone!][v % 4]!, band = v % 2 ? c.slate! : c.ochre!;
      pawn(g, it.x, y, it.z, 1, coat, band);
      if (v === 3) pawn(g, it.x + 0.16, y, it.z + 0.1, 0.8, c.ink!, c.slate!);
    },
    rock(g, it, y, pal) {
      const k = it.scale;
      g.cyl(it.x, y - 0.14, it.z, 0.3 * k, 0.2 * k, 0.26 * k, pal.cliff, 6, shiftHex(pal.cliff, 0.05));
      g.cyl(it.x + 0.2 * k, y - 0.14, it.z + 0.12 * k, 0.16 * k, 0.1 * k, 0.16 * k, pal.cliff, 5);
    },
    // Treads ruled across a run of road tiles (see the scenery list): pencil lines a quarter of a tile apart, at
    // each tile's own height. Paint only: the road stays as flat and as wide as it is everywhere else.
    treads(g, it, _y, pal) {
      const [dx, dz] = HEADING[Math.round(it.rot) % 4]!, line = shiftHex(pal.path, -0.16), shade = shiftHex(pal.path, -0.05);
      for (let i = 0; i < (it.n ?? 1); i++) {
        const x = it.x + dx * i, z = it.z + dz * i, y = Number(paradoxDef.map.elevation[z]?.[x] ?? 0) * 0.5 + 0.004;
        for (let s = 0; s < 4; s++) {
          const u = -0.5 + (s + 0.5) / 4, v = -0.5 + s / 4 + 0.02;
          // A band of shade on every other tread and a dark line at each nosing.
          if (s % 2) g.box(x + dx * u, y - 0.002, z + dz * u, dx ? 0.25 : 1, 0.001, dz ? 0.25 : 1, shade, false, shade);
          g.box(x + dx * v, y, z + dz * v, dx ? 0.035 : 1, 0.001, dz ? 0.035 : 1, line, false, line);
        }
      }
    },
    // Paving of interlocking birds: n tiles wide (x), `scale` tiles deep (z), from the tile at (x, z).
    plaza(g, it, y, pal) {
      const c = pal.colors;
      birds(g, it.x - 0.5, it.z - 0.5, it.n ?? 1, Math.max(1, Math.round(it.scale)), y, c.paper!, mixHex(c.stone!, c.pencil!, 0.45), c.ink!);
    },
    tribar(g, it, y, pal) {
      const k = it.scale, len = 0.62 * k, t = 0.13 * k, c = pal.colors;
      g.box(it.x, y, it.z, 0.5 * k, 0.1, 0.5 * k, c.stone!);
      tribar(g, it.x - len / 2, y + 0.1 + t / 2 + 0.02, it.z - len / 2, len, t, c.paper!);
    },
    // A cube of twelve beams, with the far upright moved down the camera's diagonal until it stands in front
    // of the near ones: the same picture as before, except for which beam crosses which.
    cubeFrame(g, it, y, pal) {
      const k = it.scale, s = 0.52 * k, t = 0.07 * k, c = pal.colors, h = s / 2;
      g.box(it.x, y, it.z, 0.5 * k, 0.08, 0.5 * k, c.stone!);
      const by = y + 0.08;
      for (const dy of [0, s]) {
        for (const dz of [-h, h]) g.box(it.x, by + dy, it.z + dz, s + t, t, t, c.paper!, true);
        for (const dx of [-h, h]) g.box(it.x + dx, by + dy, it.z, t, t, s + t, c.paper!, true);
      }
      for (const [dx, dz] of [[h, h], [h, -h], [-h, h]] as const) g.box(it.x + dx, by, it.z + dz, t, s + t, t, c.paper!, true);
      const m = 0.7 * k;
      g.box(it.x - h + m, by + m, it.z - h + m, t, s + t, t, c.ochre!, true);
    },
    swapArch(g, it, y, pal) {
      const c = pal.colors;
      g.push().at(it.x, y, it.z).scale(it.scale);
      belvedere(g, 0, 0.3, 0.62, 0.06, c.paper!, c.stone!, c.ochre!);
      g.pyramid(0, 0.78, 0, 0.5, 0.2, 0.5, c.ink!);
      g.pop();
    },
    // A blind arcade a few centimetres proud of the tall wall under the last leg of the stair: n bays along x,
    // the first centred on x. The wall is half a unit taller under the last three tiles, and so are their arches.
    arcade(g, it, y, pal) {
      const c = pal.colors, n = it.n ?? 1, dark = shiftHex(pal.cliff, -0.07), z = it.z + 0.012;
      for (let i = 0; i < n; i++) {
        const x = it.x - 2 + i, top = i >= 2 ? 3.5 : 3.0, base = 0.5, h = top - base - 0.5;
        g.box(x, base + 0.12, z, 0.62, h - 0.31, 0.02, dark);
        for (let s = 0; s < 4; s++) {
          const w = 0.62 * Math.cos(((s + 0.5) / 4) * Math.PI * 0.5);
          g.box(x, base + h - 0.19 + s * 0.075, z, w, 0.076, 0.02, dark);
        }
        g.box(x, base + 0.06, z + 0.006, 0.74, 0.06, 0.03, c.stone!);
        // A string course under the parapet and a pencil line of hatching across each bay.
        g.box(x, top - 0.22, z, 1.0, 0.04, 0.02, c.stone!);
        for (let s = 0; s < 3; s++) g.box(x, base + 0.32 + s * 0.3, z + 0.012, 0.5 - s * 0.04, 0.012, 0.006, shiftHex(pal.cliff, -0.14));
      }
    },
    // The stair on the wrong side: built on the face of the plateau's wall over the pool, its treads facing out
    // of the wall, with walkers standing on them as if that were the floor. (x, z) is the wall's face.
    wallStair(g, it, _y, pal) {
      const c = pal.colors;
      for (let k = 0; k < WALL.steps; k++) {
        const p = wallStep(k), zc = WALL.z0 - WALL.step * (k + 0.5);
        g.box(WALL.x + p / 2, WALL.y0, zc, p, WALL.y1 - WALL.y0, WALL.step, k % 2 ? c.paper! : c.stone!, true);
      }
      // Three walkers going the usual way, which here is sideways.
      for (const k of [1, 3, 6]) {
        const zc = WALL.z0 - WALL.step * (k + 0.5);
        g.push().at(WALL.x + wallStep(k), WALL.y0 + 0.35 + (k % 2) * 0.3, zc).rotZ(-Math.PI / 2);
        pawn(g, 0, 0, 0, 1.1, k === 3 ? c.paper! : c.ink!, k === 3 ? c.slate! : c.ochre!);
        g.pop();
      }
    },
    // The water that feeds itself. A level channel on thin piers leaves the foot of its own fall, turns one
    // corner and is then exactly above where it started, so it falls there again. (x, z) is the foot.
    aqueduct(g, it, y, pal) {
      const c = pal.colors, top = y + AQ.y, w = AQ.w;
      const at = (i: number): [number, number] => [it.x + AQ.turns[i]![0], it.z + AQ.turns[i]![1]];
      for (let i = 0; i < AQ.turns.length; i++) {
        const [x, z] = at(i);
        // A pier under every corner, and the corner's own square of channel.
        g.box(x, y - 0.14, z, 0.14, AQ.y - 0.06 + 0.14, 0.14, c.paper!);
        g.box(x, top - 0.08, z, w + 0.1, 0.08, w + 0.1, c.stone!, true);
        g.box(x, top, z, w, 0.03, w, pal.water, false, shiftHex(pal.water, 0.05));
        if (i === AQ.turns.length - 1) continue;
        const [x2, z2] = at(i + 1), alongX = x2 !== x, mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.abs(x2 - x) + Math.abs(z2 - z);
        g.box(mx, top - 0.08, mz, alongX ? len - w : w + 0.1, 0.08, alongX ? w + 0.1 : len - w, c.stone!, true);
        g.box(mx, top, mz, alongX ? len - w : w, 0.03, alongX ? w : len - w, pal.water, false, shiftHex(pal.water, 0.05));
        g.box(mx, y - 0.14, mz, 0.1, AQ.y - 0.06 + 0.14, 0.1, c.paper!);
        // Low walls either side of the water.
        for (const s of [-1, 1])
          g.box(mx + (alongX ? 0 : s * (w / 2 + 0.03)), top, mz + (alongX ? s * (w / 2 + 0.03) : 0), alongX ? len : 0.05, 0.07, alongX ? 0.05 : len, c.paper!);
      }
      // The fall: from the last corner straight down, which on the page is straight down onto the first.
      // It is a slab of pale water as wide as the channel, bowed out a little so that it shows over the channel below.
      const [qx, qz] = at(AQ.turns.length - 1), fall = '#F3F8F8';
      g.box(qx + 0.12, top - 2.02, qz + 0.12, 0.3, 2.04, 0.3, fall, true, shiftHex(pal.water, 0.12));
      for (let i = 0; i < 4; i++) g.box(qx + 0.12, top - 1.9 + i * 0.5, qz + 0.124, 0.31, 0.1, 0.31, shiftHex(pal.water, 0.08), true);
      // Foam where it lands, which is on the first square of the channel.
      g.cyl(it.x + 0.02, top + 0.03, it.z + 0.02, 0.2, 0.14, 0.05, fall, 8);
      // Two posts and a lintel at the spout.
      for (const s of [-1, 1]) g.box(qx + s * 0.22, top, qz - 0.2, 0.07, 0.4, 0.07, c.paper!);
      g.box(qx, top + 0.4, qz - 0.2, 0.56, 0.06, 0.1, c.ink!);
    },
    // A tower standing on nothing in particular, far off, with a stair that goes round the outside.
    farTower(g, it, _y, pal) {
      const k = it.scale, c = pal.colors, v = it.n ?? 0;
      g.fadeBelow = -0.6;
      g.fadeDepth = 2.2;
      g.fadeTo = hexToLinear(pal.sky[pal.sky.length - 1]!);
      g.push().at(it.x, 0, it.z).scale(k);
      g.cyl(0, -2.6, 0, 0.2, 0.7, 2.6, pal.cliff, 6, pal.ground);
      g.box(0, 0, 0, 1.0, 0.12, 1.0, c.stone!);
      g.box(0, 0.12, 0, 0.6, 1.9 + v * 0.3, 0.6, c.paper!);
      for (let i = 0; i < 6; i++) {
        const side = i % 2, u = 0.32 + i * 0.25;
        g.box(side ? 0.36 : -0.12 + (i % 3) * 0.12, u, side ? 0.1 - (i % 3) * 0.1 : 0.36, side ? 0.12 : 0.34, 0.06, side ? 0.34 : 0.12, c.stone!);
      }
      g.box(0, 2.02 + v * 0.3, 0, 0.76, 0.07, 0.76, c.stone!);
      if (v === 1) g.dome(0, 2.09 + v * 0.3, 0, 0.3, c.ink!, 8, 3);
      else g.pyramid(0, 2.09 + v * 0.3, 0, 0.66, 0.6, 0.66, c.ink!);
      g.pop();
    },
  },

  // Her: a belvedere. The lower storey's two middle pillars change sides on the way up, the upper storey is set
  // across the lower one, and the ladder stands on the floor inside and leans on the eaves outside. All of it is
  // upright on the page. The crown is a tribar, with a light that goes round it and never comes down.
  monument(g, pal) {
    const c = pal.colors, stone = c.paper!, slab = c.stone!, ink = c.ink!, ochre = c.ochre!;
    g.push().scale(HER);
    g.box(0, 0, 0, 0.98, 0.14, 0.98, pal.cliff);
    g.box(0, 0.14, 0, 0.9, 0.1, 0.9, slab);
    belvedere(g, 0.24, 0.38, 1.12, 0.085, stone, slab, ochre);
    // A balustrade on the two far sides of the floor.
    for (let i = 0; i < 5; i++) {
      g.box(-0.38 + i * 0.19, 0.31, -0.38, 0.03, 0.2, 0.03, slab);
      g.box(-0.38, 0.31, -0.38 + i * 0.19, 0.03, 0.2, 0.03, slab);
    }
    g.box(0, 0.51, -0.38, 0.8, 0.03, 0.05, stone).box(-0.38, 0.51, 0, 0.05, 0.03, 0.8, stone);
    // The upper storey: an arcaded room, long the other way.
    const u = 1.52;
    g.box(0, u, 0, 0.56, 0.06, 0.82, slab);
    for (const sx of [-1, 1]) {
      g.push().at(sx * 0.25, u + 0.06, 0).rotY(Math.PI / 2).arch(0, 0, 0, 0.76, 0.78, 0.07, stone, 0.09).pop();
      for (const sz of [-1, 1]) g.box(sx * 0.25, u + 0.06, sz * 0.375, 0.08, 0.84, 0.08, stone);
    }
    g.arch(0, u + 0.06, 0.375, 0.56, 0.78, 0.07, stone, 0.08);
    g.box(0, u + 0.06, -0.3, 0.42, 0.78, 0.06, mixHex(ink, slab, 0.35));
    g.box(0, u + 0.9, 0, 0.68, 0.08, 0.94, slab);
    g.roof(0, u + 0.98, 0, 0.6, 0.34, 0.9, ink);
    // A cupola on the ridge, then the crown's plinth.
    g.cyl(0, u + 1.24, 0, 0.17, 0.15, 0.3, stone, 8);
    g.dome(0, u + 1.54, 0, 0.19, ink, 8, 3);
    g.cyl(0, u + 1.7, 0, 0.05, 0.04, 0.12, ochre, 6);
    tribar(g, -CROWN.len / 2, CROWN.y, -CROWN.len / 2, CROWN.len, CROWN.t, stone);
    // The ladder: its foot on the floor inside, its head against the upper storey's eaves outside.
    const foot: P3 = [-0.05, 0.31, -0.05], head: P3 = [0.44, u + 0.72, 0.44];
    for (const s of [-1, 1]) beam(g, [foot[0] + s * 0.06, foot[1], foot[2] - s * 0.06], [head[0] + s * 0.06, head[1], head[2] - s * 0.06], 0.022, ink);
    for (let i = 1; i < 12; i++) {
      const t = i / 12, x = foot[0] + (head[0] - foot[0]) * t, yy = foot[1] + (head[1] - foot[1]) * t, z = foot[2] + (head[2] - foot[2]) * t;
      beam(g, [x - 0.06, yy, z + 0.06], [x + 0.06, yy, z - 0.06], 0.018, ink);
    }
    // Somebody is on it.
    pawn(g, 0.13, 0.66, 0.2, 0.8, ink, ochre);
    g.pop();
  },

  skins: {
    // A stair-running lizard made of tiles.
    runner: { body: '#6F7F6A', trim: '#3B3B45', prop: '#F4EEDF', head: -1, features: ['longSnout', 'tiles', 'tail'] },
    // A faceless guardsman turned on a lathe.
    soldier: { body: '#3B3B45', trim: '#C98A3C', prop: '#8E8A83', head: -1, features: ['pawn'] },
    // A door that walks, panels, knob and all.
    shieldbearer: { body: '#3B3B45', trim: '#C98A3C', prop: '#CFC8B8', head: -1, slab: true, features: ['door', 'eyes'], pale: '#F4EEDF' },
    // A paper bird, still creased from the paving it unfolded from.
    flyer: { body: '#F4EEDF', trim: '#CFC8B8', prop: '#C98A3C', head: -1, features: ['beak', 'fold'] },
    // The curl-up: banded like a woodlouse, one eye.
    brute: { body: '#5F7F9C', trim: '#3B3B45', prop: '#C98A3C', head: -1, features: ['bands', 'eye'], pale: '#F4EEDF' },
  },

  eggs: {
    // One more walker on the wall's stair, in an ochre coat, facing down it.
    'paradox.contrary'(g, pal) {
      const c = pal.colors;
      g.push().rotZ(-Math.PI / 2);
      pawn(g, 0, 0, 0, 1, c.ochre!, c.ink!);
      g.box(0, 0.2, -0.06, 0.03, 0.03, 0.08, c.ink!);
      g.pop();
    },
    // What shows in the small door's opening while it is open: a different sky, with a cloud in it.
    'paradox.skyDoor'(g, pal) {
      g.push().rotY(Math.PI / 4);
      g.box(0, 0.03, 0, 0.2, 0.34, 0.03, '#8FC1D9', true);
      g.box(0.02, 0.24, 0.018, 0.1, 0.045, 0.01, pal.colors.paper!, true).box(-0.03, 0.2, 0.018, 0.08, 0.04, 0.01, pal.colors.paper!, true);
      g.box(0, 0.06, 0.018, 0.2, 0.05, 0.01, '#C7E0C0', true);
      g.pop();
    },
    // A very small tower standing where a bird should be.
    'paradox.tinyTower'(g, pal) {
      const c = pal.colors;
      g.cyl(0, 0, 0, 0.07, 0.055, 0.2, c.paper!, 7);
      g.cyl(0, 0.2, 0, 0.08, 0.08, 0.025, c.stone!, 7);
      g.cone(0, 0.225, 0, 0.08, 0.13, c.ochre!, 7);
      g.box(0, 0.08, 0.06, 0.03, 0.06, 0.02, c.ink!);
    },
  },

  skyShapes: [
    // Far: a pale disc and a wash of pencil hatching across the whole sheet.
    { depth: 0, css: 'right:16%;top:12%;width:22vmin;height:22vmin;border-radius:50%;background:#F7F2E5;opacity:.55' },
    {
      depth: 0,
      css: 'left:-9%;top:-9%;width:118%;height:118%;background:repeating-linear-gradient(52deg,rgba(59,59,69,.07) 0 1px,transparent 1px 9px);opacity:.8',
      motion: { kind: 'breathe', period: 17, amount: 0.3 },
    },
    // Mid: a far town of towers, drawn as one cut-out, with stairs that lead from roof to roof.
    {
      depth: 1,
      css: 'left:-9%;bottom:-6%;width:118%;height:34%;background:#8E8A83;opacity:.2;clip-path:polygon(0 100%,0 62%,4% 62%,4% 40%,7% 40%,7% 30%,10% 40%,10% 58%,14% 58%,16% 50%,18% 54%,20% 46%,22% 50%,24% 42%,24% 24%,26% 14%,28% 24%,28% 60%,34% 60%,34% 48%,38% 48%,38% 36%,42% 36%,42% 66%,48% 66%,50% 56%,52% 60%,54% 50%,56% 54%,58% 44%,58% 20%,61% 20%,61% 10%,64% 20%,64% 52%,70% 52%,70% 64%,76% 64%,76% 38%,79% 28%,82% 38%,82% 58%,88% 58%,90% 46%,92% 50%,94% 40%,97% 40%,97% 60%,100% 60%,100% 100%)',
    },
    {
      depth: 1,
      css: 'left:-9%;bottom:-8%;width:118%;height:22%;background:#6F6C67;opacity:.16;clip-path:polygon(0 100%,0 50%,6% 50%,6% 30%,9% 30%,9% 56%,18% 56%,20% 44%,22% 48%,24% 36%,27% 36%,27% 62%,40% 62%,40% 34%,43% 22%,46% 34%,46% 58%,60% 58%,62% 46%,64% 50%,66% 38%,69% 38%,69% 64%,84% 64%,84% 42%,88% 42%,88% 54%,100% 54%,100% 100%)',
    },
    // Near: slabs of paper cloud, torn square at the ends.
    { depth: 2, css: 'left:58%;top:18%;width:40vmin;height:4.4vmin;border-radius:.6vmin;background:#F7F2E5;opacity:.62', motion: { kind: 'cross', period: 380 } },
    { depth: 2, css: 'left:8%;top:28%;width:28vmin;height:3.4vmin;border-radius:.6vmin;background:#F7F2E5;opacity:.5', motion: { kind: 'cross', period: 470 } },
    { depth: 2, css: 'left:36%;top:9%;width:20vmin;height:2.6vmin;border-radius:.6vmin;background:#EDE7D8;opacity:.5', motion: { kind: 'cross', period: 330, x: -1 } },
    { depth: 2, css: 'left:74%;top:44%;width:34vmin;height:3.6vmin;border-radius:.6vmin;background:#EDE7D8;opacity:.4', motion: { kind: 'cross', period: 420 } },
    // Front: scraps of paper on the air, and a soft margin of mist along the foot of the page.
    {
      depth: 3,
      css:
        'left:-40vmin;top:-84vmin;width:calc(100% + 80vmin);height:calc(100% + 120vmin);rotate:-12deg;opacity:.4;background-image:radial-gradient(ellipse .3vmin .16vmin,#F7F2E5 70%,transparent 78%),radial-gradient(ellipse .16vmin .28vmin,#F7F2E5 70%,transparent 78%),radial-gradient(ellipse .24vmin .14vmin,#EDE7D8 70%,transparent 78%);' +
        'background-size:47vmin 48vmin,61vmin 24vmin,73vmin 48vmin;background-position:6vmin 9vmin,21vmin 15vmin,11vmin 31vmin',
      motion: { kind: 'slide', period: 64, y: 48 },
    },
    {
      depth: 3,
      css: 'left:-10%;bottom:4%;width:120%;height:14%;background:linear-gradient(rgba(241,236,223,0),rgba(241,236,223,.5),rgba(241,236,223,0));opacity:.8',
      motion: { kind: 'breathe', period: 15, amount: 0.35 },
    },
  ],

  // The Champion as a tall white piece from the same set as the pawns, with a set-square for a halberd.
  champion(g, pal) {
    const c = pal.colors;
    g.cyl(0, 0, 0, 0.3, 0.24, 0.1, c.paper!, 8).cyl(0, 0.1, 0, 0.2, 0.12, 0.7, c.paper!, 8);
    g.cyl(0, 0.8, 0, 0.2, 0.2, 0.06, c.ochre!, 8).cyl(0, 0.86, 0, 0.13, 0.17, 0.22, c.paper!, 8);
    g.sphere(0, 1.2, 0, 0.14, c.paper!, 7).cone(0, 1.3, 0, 0.07, 0.16, c.ochre!, 6);
    g.box(0.32, 0.05, 0.1, 0.04, 1.5, 0.04, c.ink!);
    g.tri(0.32, 1.55, 0.1, 0.32, 1.2, 0.1, 0.62, 1.2, 0.1, c.slate!).tri(0.32, 1.55, 0.1, 0.62, 1.2, 0.1, 0.32, 1.2, 0.1, c.slate!);
  },

  animate(ctx) {
    const { group, pal, sim, map, reducedMotion } = ctx;
    const c = pal.colors, d = new THREE.Object3D(), v = new THREE.Vector3();
    const basic = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

    // ── Her crown: a light that goes round the tribar for ever. Its third bar ends a long way in front of where
    // its first began, and the light is carried back at that moment; on the page it has not moved. ──
    const mon = map.monument;
    const beadMat = new THREE.MeshBasicMaterial({ color: c.ochre!, transparent: true, opacity: 0.95, depthWrite: false });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), beadMat);
    const glowMat = new THREE.MeshBasicMaterial({ color: '#FFE9BF', transparent: true, opacity: 0.35, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowMat);
    group.add(bead, glow);

    // ── The water that feeds itself: pale dashes drifting along the channel and streaks dropping down the fall. ──
    const aq = map.def.scenery.find((s) => s.type === 'aqueduct');
    const dashGeo = new Geo();
    dashGeo.quad([-0.07, 0, 0.03], [0.07, 0, 0.03], [0.07, 0, -0.03], [-0.07, 0, -0.03], shiftHex(pal.water, 0.16), true);
    const DASH = 10, STREAK = 6;
    const dashes = new THREE.InstancedMesh(dashGeo.build(), basic(), DASH + STREAK);
    dashes.frustumCulled = false;
    if (aq) group.add(dashes);
    const aqTop = aq ? ctx.groundY(aq.x, aq.z) + AQ.y + 0.034 : 0;
    const legs = AQ.turns.length - 1;

    // ── Paper birds over the island, on wide slow circles. ──
    const birdGeo = new Geo();
    for (const s of [-1, 1]) {
      birdGeo.tri(0, 0, 0.12, s * 0.2, 0.06, -0.02, 0, 0, -0.1, c.paper!, true);
      birdGeo.tri(0, 0, -0.1, s * 0.2, 0.06, -0.02, 0, 0, 0.12, c.stone!, true);
    }
    const BIRDS = 5;
    const flock = new THREE.InstancedMesh(birdGeo.build(), basic(), BIRDS);
    flock.frustumCulled = false;
    group.add(flock);

    // ── The small door that opens onto another sky. The frame and its shut leaf are always there; the stage shows
    // the sky itself (the curiosity) only while the door is open. ──
    const ds = ctx.eggSpot(1);
    const frameGeo = new Geo();
    frameGeo.push().at(ds.x, ds.y, ds.z).rotY(Math.PI / 4);
    frameGeo.box(-0.13, 0, 0, 0.05, 0.42, 0.07, c.paper!).box(0.13, 0, 0, 0.05, 0.42, 0.07, c.paper!).box(0, 0.38, 0, 0.32, 0.05, 0.08, c.ink!);
    frameGeo.box(0, 0, 0, 0.3, 0.03, 0.1, c.stone!);
    frameGeo.pop();
    const frame = new THREE.Mesh(frameGeo.build(), basic());
    const leafGeo = new Geo();
    leafGeo.box(0.1, 0.03, 0, 0.2, 0.34, 0.025, c.pencil!, true).box(0.16, 0.18, 0.016, 0.025, 0.025, 0.02, c.ochre!, true);
    const leaf = new THREE.Mesh(leafGeo.build(), basic());
    leaf.position.set(ds.x - 0.1 * Math.SQRT1_2, ds.y, ds.z + 0.1 * Math.SQRT1_2);
    leaf.userData.k = 0;
    group.add(frame, leaf);
    const [doorOpen, doorShut] = sim.world.eggs[1]?.cycle ?? [7, 6];

    // ── The Doorman's door, standing where he means to come out while his own is opening. ──
    const ghostGeo = new Geo();
    ghostGeo.box(-0.3, 0, 0, 0.1, 1.3, 0.12, c.ink!).box(0.3, 0, 0, 0.1, 1.3, 0.12, c.ink!).box(0, 1.3, 0, 0.74, 0.1, 0.14, c.ink!);
    ghostGeo.box(0, 0, 0, 0.5, 1.3, 0.03, c.ochre!, true);
    const ghostMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const ghost = new THREE.Mesh(ghostGeo.build(), ghostMat);
    ghost.visible = false;
    group.add(ghost);
    const ahead = { x: 0, y: 0, z: 0 };

    return (time) => {
      const t = reducedMotion ? 2 : time;
      tribarPoint(t * 0.11, CROWN.len, v);
      bead.position.set(mon.x + (v.x - CROWN.len / 2) * HER, mon.y + (CROWN.y + v.y) * HER, mon.z + (v.z - CROWN.len / 2) * HER);
      glow.position.copy(bead.position);
      glowMat.opacity = 0.28 + 0.14 * Math.sin(t * 1.7);

      if (aq) {
        for (let i = 0; i < DASH; i++) {
          const s = (((t * 0.16 + i / DASH) % 1) + 1) % 1 * legs, k = Math.min(legs - 1, Math.floor(s)), f = s - k;
          const a = AQ.turns[k]!, b = AQ.turns[k + 1]!;
          d.position.set(aq.x + a[0] + (b[0] - a[0]) * f + (rnd(i) - 0.5) * 0.14, aqTop, aq.z + a[1] + (b[1] - a[1]) * f + (rnd(i + 9) - 0.5) * 0.14);
          d.rotation.set(0, b[0] !== a[0] ? 0 : Math.PI / 2, 0);
          d.scale.setScalar(1);
          d.updateMatrix();
          dashes.setMatrixAt(i, d.matrix);
        }
        const q = AQ.turns[legs]!;
        for (let i = 0; i < STREAK; i++) {
          const f = (((t * 0.55 + rnd(i + 30)) % 1) + 1) % 1;
          d.position.set(aq.x + q[0] + 0.02 + (i % 3) * 0.1, aqTop - 0.05 - f * 1.9, aq.z + q[1] + 0.276);
          d.rotation.set(Math.PI / 2, 0, Math.PI / 2);
          d.scale.set(1.8, 1, 0.7);
          d.updateMatrix();
          dashes.setMatrixAt(DASH + i, d.matrix);
        }
        dashes.instanceMatrix.needsUpdate = true;
      }

      for (let i = 0; i < BIRDS; i++) {
        const a = t * (0.07 + rnd(i) * 0.05) + i * 1.9, r = 6 + rnd(i + 3) * 5;
        d.position.set(10.5 + Math.cos(a) * r, 6.2 + rnd(i + 5) * 1.6 + Math.sin(t * 0.6 + i) * 0.2, 6.5 + Math.sin(a) * r * 0.7);
        d.rotation.set(0, -a, 0);
        d.scale.set(1, 1 + (reducedMotion ? 0 : Math.sin(t * 5 + i * 2) * 1.4), 1);
        d.updateMatrix();
        flock.setMatrixAt(i, d.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;

      // The same clock as the stage uses for curiosities that come and go (egg 1 is offset by 2.3 s).
      frame.visible = leaf.visible = ctx.curiositiesActive();
      const open = (time + 2.3) % (doorOpen + doorShut) < doorOpen ? 1 : 0;
      const k = leaf.userData.k as number;
      leaf.userData.k = reducedMotion ? open : k + (open - k) * 0.08;
      leaf.rotation.y = Math.PI / 4 - (leaf.userData.k as number) * 1.9;

      const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
      const st = boss?.boss?.abilities.findIndex((a) => a.type === 'pocketDoor') ?? -1;
      const opening = !!boss && st >= 0 && boss.abilities[st]!.windupUntil > sim.tick;
      ghost.visible = opening;
      if (opening && boss) {
        const a = boss.boss!.abilities[st]!, len = map.routes[boss.route]!.length;
        map.posAt(boss.route, Math.min(len - a.params.keep!, boss.dist + a.params.tiles!), ahead);
        ghost.position.set(ahead.x, ahead.y, ahead.z);
        ghost.rotation.y = Math.PI / 4;
        ghostMat.opacity = 0.35 + 0.2 * Math.sin(time * 9);
      }
    };
  },
};
