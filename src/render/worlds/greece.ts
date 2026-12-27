import * as THREE from 'three';
import type { Palette, SceneryItem } from '../../data/types';
import { GREECE_PROPS, greece as def } from '../../data/worlds/greece';
import '../bosses/minotaur';
import '../bosses/talos';
import { swell } from '../fx/sky';
import { Geo, flatMaterial } from '../geo';
import type { WorldArt } from './types';

type Builder = (g: Geo, item: SceneryItem, y: number, pal: Palette) => void;

/** Tile height under a prop, from the map data (the batch builder places many props itself). */
function groundAt(x: number, z: number): number {
  return Number(def.map.elevation[Math.round(z)]?.[Math.round(x)] ?? 0) * 0.5 || 0;
}

const LEAF = '#8FA58C';
const CYPRESS = '#6F8C7B';
const WOOD = '#B79A78';
/** The beacon's light: a warm near-white, kept clear of the reserved gold and starlight. */
const BEACON = '#FFF7E2';
/** Her whole model is drawn a little over life size so she commands the island. */
const HER = 1.2;
/** Tiles of type '#' are drawn this much above their elevation; water this much below. */
const BLOCK_LIFT = 0.35,
  WATER_DROP = 0.1;

function amphora(g: Geo, x: number, y: number, z: number, hex: string): void {
  g.cyl(x, y, z, 0.05, 0.04, 0.04, hex, 6);
  g.cyl(x, y + 0.04, z, 0.06, 0.12, 0.16, hex, 8);
  g.cyl(x, y + 0.2, z, 0.12, 0.05, 0.12, hex, 8);
  g.cyl(x, y + 0.32, z, 0.05, 0.07, 0.07, hex, 6);
}

function olive(g: Geo, x: number, y: number, z: number, k: number, trunk: string): void {
  g.cyl(x, y, z, 0.08 * k, 0.05 * k, 0.5 * k, trunk, 6);
  g.box(x + 0.06 * k, y + 0.3 * k, z, 0.05 * k, 0.22 * k, 0.05 * k, trunk);
  g.sphere(x, y + 0.72 * k, z, 0.32 * k, LEAF, 7);
  g.sphere(x + 0.24 * k, y + 0.58 * k, z + 0.1 * k, 0.2 * k, LEAF, 6);
  g.sphere(x - 0.2 * k, y + 0.62 * k, z - 0.12 * k, 0.18 * k, LEAF, 6);
}

/** A mesh the animator may move every frame (static scenery meshes never update their matrix). */
function mover(g: Geo, material: THREE.Material = flatMaterial()): THREE.Mesh {
  return new THREE.Mesh(g.build(), material);
}

/** Low props, each under 1.5 units, baked together by the `props` scenery builder. */
const PROPS: Record<string, Builder> = {
  column(g, it, y, pal) {
    const k = it.scale;
    g.box(it.x, y, it.z, 0.36 * k, 0.08 * k, 0.36 * k, pal.cliff);
    if (it.n) {
      g.cyl(it.x, y + 0.08 * k, it.z, 0.12 * k, 0.1 * k, 1.1 * k, pal.ground, 8);
      g.box(it.x, y + 1.18 * k, it.z, 0.32 * k, 0.08 * k, 0.32 * k, pal.ground);
    } else {
      // Broken: a stump, and a fallen drum beside it.
      g.cyl(it.x, y + 0.08 * k, it.z, 0.12 * k, 0.115 * k, 0.4 * k, pal.ground, 8);
      g.push()
        .at(it.x + 0.3 * k, y + 0.11 * k, it.z + 0.25 * k)
        .rotZ(Math.PI / 2)
        .cyl(0, -0.18 * k, 0, 0.11 * k, 0.11 * k, 0.36 * k, pal.ground, 8)
        .pop();
    }
  },
  cypress(g, it, y, pal) {
    const k = it.scale;
    g.cyl(it.x, y, it.z, 0.05 * k, 0.05 * k, 0.2 * k, pal.cliff, 5);
    g.cone(it.x, y + 0.15 * k, it.z, 0.2 * k, 0.8 * k, CYPRESS, 7);
    g.cone(it.x, y + 0.6 * k, it.z, 0.15 * k, 0.75 * k, CYPRESS, 7);
  },
  steps(g, it, y, pal) {
    const k = it.scale;
    for (let i = 0; i < 3; i++)
      g.box(
        it.x,
        y,
        it.z - i * 0.16 * k,
        (1.3 - i * 0.25) * k,
        0.07 * k * (i + 1),
        0.5 * k,
        pal.cliff,
        false,
        pal.ground,
      );
    for (const s of [-1, 1])
      amphora(g, it.x + s * 0.5 * k, y + 0.07 * k, it.z + 0.1 * k, pal.colors.terracotta!);
  },
  amphitheatre(g, it, y, pal) {
    // Tiered seats in an arc that opens west, towards the path.
    for (let i = 0; i < 4; i++)
      for (let s = 0; s < 7; s++) {
        const a = Math.PI - 1.2 + (s / 6) * 2.4;
        g.push()
          .at(it.x, y, it.z)
          .rotY(a)
          .box(0.55 + i * 0.3, 0, 0, 0.3, 0.12 + i * 0.14, 0.42 + i * 0.26, pal.ground)
          .pop();
      }
    g.cyl(it.x, y, it.z, 0.38, 0.38, 0.03, pal.path, 12);
    g.box(it.x - 0.1, y + 0.03, it.z, 0.14, 0.2, 0.14, pal.colors.terracotta!);
  },
  olive(g, it, y, pal) {
    olive(g, it.x, y, it.z, it.scale, pal.cliff);
  },
  dome(g, it, y, pal) {
    g.box(it.x, y, it.z, 1.0, 0.7, 1.0, pal.ground);
    g.cyl(it.x, y + 0.7, it.z, 0.46, 0.46, 0.08, pal.cliff, 10);
    g.dome(it.x, y + 0.78, it.z, 0.42, pal.colors.cobalt!, 10, 4);
    g.box(it.x, y + 1.2, it.z, 0.04, 0.2, 0.04, pal.ground).box(
      it.x,
      y + 1.3,
      it.z,
      0.14,
      0.04,
      0.04,
      pal.ground,
    );
    g.box(it.x + 0.15, y, it.z + 0.501, 0.2, 0.36, 0.02, pal.colors.cobalt!);
    g.box(it.x + 0.501, y + 0.3, it.z - 0.1, 0.02, 0.16, 0.16, pal.colors.cobalt!);
  },
  house(g, it, y, pal) {
    const k = it.scale;
    g.box(it.x, y, it.z, 1.0 * k, 0.6 * k, 0.8 * k, pal.ground);
    g.box(it.x + 0.2 * k, y, it.z + 0.401 * k, 0.16 * k, 0.3 * k, 0.02, pal.colors.cobalt!);
    g.box(it.x - 0.22 * k, y + 0.3 * k, it.z + 0.401 * k, 0.14 * k, 0.14 * k, 0.02, pal.colors.cobalt!);
    g.box(it.x + 0.501 * k, y + 0.3 * k, it.z, 0.02, 0.14 * k, 0.14 * k, pal.colors.cobalt!);
    if (it.n) {
      // Flat-roofed, with a smaller upper room and an outside stair.
      g.box(it.x - 0.15 * k, y + 0.6 * k, it.z - 0.1 * k, 0.6 * k, 0.45 * k, 0.5 * k, pal.ground);
      g.box(
        it.x - 0.15 * k,
        y + 1.05 * k,
        it.z - 0.1 * k,
        0.66 * k,
        0.05 * k,
        0.56 * k,
        pal.colors.terracotta!,
      );
      g.stairs(it.x + 0.5 * k, y, it.z - 0.25 * k, 0.4 * k, 0.6 * k, 0.2 * k, 4, pal.cliff);
      amphora(g, it.x + 0.3 * k, y + 0.6 * k, it.z + 0.2 * k, pal.colors.terracotta!);
    } else {
      g.roof(it.x, y + 0.6 * k, it.z, 1.1 * k, 0.3 * k, 0.9 * k, pal.colors.terracotta!);
      g.box(it.x - 0.3 * k, y + 0.7 * k, it.z - 0.15 * k, 0.12 * k, 0.3 * k, 0.12 * k, pal.ground);
    }
  },
  rocks(g, it, y, pal) {
    const k = it.scale;
    for (let i = 0; i < (it.n ?? 3); i++) {
      g.push()
        .at(it.x - 0.25 * k + i * 0.42 * k, y, it.z + (i % 2) * 0.24 * k - 0.1)
        .rotY(0.4 + i);
      g.box(0, 0, 0, 0.42 * k, (0.22 + (i % 3) * 0.12) * k, 0.36 * k, pal.cliff).pop();
    }
  },
  // Dresses a blocked tile: boulders on the raised rock, crowned by an olive, a broken column or nothing.
  crag(g, it, y, pal) {
    const k = it.scale,
      top = y + BLOCK_LIFT;
    g.push()
      .at(it.x, top, it.z)
      .rotY(0.5)
      .box(-0.1, 0, 0, 0.6 * k, 0.34 * k, 0.5 * k, pal.cliff)
      .box(0.26 * k, 0, 0.2 * k, 0.3 * k, 0.2 * k, 0.3 * k, pal.cliff)
      .pop();
    if (it.n === 1) olive(g, it.x - 0.1, top + 0.3 * k, it.z, 0.8, pal.cliff);
    else if (it.n === 2) g.cyl(it.x - 0.06, top + 0.34 * k, it.z, 0.1, 0.09, 0.5, pal.ground, 8);
    else g.box(it.x - 0.3, top, it.z + 0.3, 0.22, 0.14, 0.2, pal.cliff);
  },
  pier(g, it, y, pal) {
    g.box(it.x - 0.2, y + 0.28, it.z, 1.5, 0.1, 0.8, WOOD);
    for (const [dx, dz] of [
      [-0.8, 0.32],
      [-0.8, -0.32],
      [0.3, 0.36],
    ] as const)
      g.box(it.x + dx, y - WATER_DROP, it.z + dz, 0.1, 0.62, 0.1, pal.cliff);
    g.box(it.x - 0.6, y + 0.38, it.z + 0.2, 0.22, 0.2, 0.22, WOOD);
    amphora(g, it.x - 0.3, y + 0.38, it.z - 0.2, pal.colors.terracotta!);
  },
  // A figure on a plinth, abstract on purpose: a tapering block, a round head, a cobalt sash.
  statue(g, it, y, pal) {
    const k = it.scale;
    g.box(it.x, y, it.z, 0.42 * k, 0.16 * k, 0.42 * k, pal.cliff);
    g.box(it.x, y + 0.16 * k, it.z, 0.3 * k, 0.1 * k, 0.3 * k, pal.high);
    g.cyl(it.x, y + 0.26 * k, it.z, 0.11 * k, 0.07 * k, 0.5 * k, pal.high, 6);
    g.box(it.x, y + 0.52 * k, it.z, 0.2 * k, 0.05 * k, 0.2 * k, pal.colors.cobalt!);
    g.sphere(it.x, y + 0.86 * k, it.z, 0.09 * k, pal.high, 6);
  },
  // A low round well with a terracotta rim and a glint of water.
  well(g, it, y, pal) {
    const k = it.scale;
    g.cyl(it.x, y, it.z, 0.24 * k, 0.24 * k, 0.22 * k, pal.cliff, 10, pal.water);
    g.cyl(it.x, y + 0.22 * k, it.z, 0.27 * k, 0.27 * k, 0.04 * k, pal.colors.terracotta!, 10, pal.water);
    for (const s of [-1, 1]) g.box(it.x + s * 0.24 * k, y, it.z, 0.04 * k, 0.6 * k, 0.04 * k, WOOD);
    g.box(it.x, y + 0.6 * k, it.z, 0.56 * k, 0.04 * k, 0.05 * k, WOOD);
  },
  amphorae(g, it, y, pal) {
    for (let i = 0; i < (it.n ?? 4); i++) amphora(g, it.x + i * 0.4, y, it.z, pal.colors.terracotta!);
  },
  // A small fishing boat; n = 1 raises a mast and a furled sail.
  boat(g, it, y, pal) {
    const k = it.scale;
    g.push()
      .at(it.x, y - WATER_DROP, it.z)
      .rotY(it.rot);
    g.box(0, 0, 0, 0.9 * k, 0.16 * k, 0.36 * k, pal.ground, false, WOOD);
    g.box(0, 0.16 * k, 0, 0.92 * k, 0.04 * k, 0.38 * k, pal.colors.cobalt!, false, WOOD);
    for (const s of [-1, 1])
      g.push()
        .at(s * 0.45 * k, 0, 0)
        .rotY(Math.PI / 4)
        .box(0, 0, 0, 0.26 * k, 0.2 * k, 0.26 * k, pal.ground, false, WOOD)
        .pop();
    g.box(0, 0.18 * k, 0, 0.08 * k, 0.05 * k, 0.34 * k, WOOD);
    if (it.n) {
      g.box(0.05 * k, 0.16 * k, 0, 0.04 * k, 0.8 * k, 0.04 * k, WOOD);
      g.push()
        .at(0.05 * k, 0.75 * k, 0)
        .rotX(0.2)
        .box(0, 0, 0, 0.07 * k, 0.07 * k, 0.6 * k, pal.ground)
        .pop();
    }
    g.pop();
  },
  // A rock in the harbour with a chapel no bigger than a cupboard.
  islet(g, it, y0, pal) {
    const y = y0 + 0.06;
    g.box(it.x, y0 - WATER_DROP, it.z, 1.7, 0.16, 0.9, pal.cliff);
    g.box(it.x, y - 0.14, it.z, 1.5, 0.34, 0.8, pal.cliff, false, pal.ground);
    g.box(it.x - 0.3, y + 0.2, it.z - 0.05, 0.46, 0.36, 0.42, pal.ground);
    g.dome(it.x - 0.3, y + 0.56, it.z - 0.05, 0.2, pal.colors.cobalt!, 8, 3);
    g.box(it.x - 0.2, y + 0.2, it.z + 0.161, 0.1, 0.2, 0.02, pal.colors.cobalt!);
    g.cyl(it.x + 0.35, y + 0.2, it.z, 0.04, 0.04, 0.14, pal.cliff, 5);
    g.cone(it.x + 0.35, y + 0.3, it.z, 0.14, 0.7, CYPRESS, 7);
    g.box(it.x + 0.62, y + 0.2, it.z + 0.2, 0.2, 0.12, 0.2, pal.cliff);
  },
  seaRocks(g, it, y, pal) {
    const k = it.scale;
    for (let i = 0; i < (it.n ?? 2); i++)
      g.push()
        .at(it.x + i * 0.5 * k, y - WATER_DROP, it.z - (i % 2) * 0.3)
        .rotY(i * 0.9)
        .box(0, 0, 0, 0.4 * k, (0.2 + (i % 2) * 0.16) * k, 0.32 * k, pal.cliff)
        .pop();
  },
};

/** The Marble Isles: colonnades, an amphitheatre, terracotta roofs, cobalt domes, olive trees. */
export const greece: WorldArt = {
  scenery: {
    colonnade(g, it, y, pal) {
      g.push().at(it.x, y, it.z).rotY(it.rot);
      g.box(((it.n ?? 6) - 1) / 2, 0, 0, (it.n ?? 6) + 0.2, 0.12, 0.7, pal.cliff);
      g.colonnade(0, 0.12, 0, it.n ?? 6, 1, 1.5, pal.ground, pal.colors.terracotta!);
      g.pop();
    },
    // Impossible architecture: a square stair loop that climbs forever.
    endlessStair(g, it, y, pal) {
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 1.2, 0.7, 1.2, pal.cliff);
      g.box(0, 0.7, 0, 0.7, 0.9, 0.7, pal.ground);
      g.dome(0, 1.6, 0, 0.3, pal.colors.cobalt!, 8, 3);
      const n = 5,
        r = 0.74;
      for (let side = 0; side < 4; side++)
        for (let i = 0; i < n; i++) {
          const t = (side * n + i) / (4 * n);
          g.push()
            .rotY((-side * Math.PI) / 2)
            .box(-r + (i + 0.5) * ((2 * r) / n), 0.7 + t * 0.62, r, (2 * r) / n, 0.1, 0.3, pal.ground)
            .pop();
        }
      g.pop();
    },
    props(g, _it, _y, pal) {
      for (const item of GREECE_PROPS) PROPS[item.type]?.(g, item, groundAt(item.x, item.z), pal);
    },
  },
  // A marble footbridge: a thin slab exactly as wide as the road, flush and unfenced so the path reads as one
  // ribbon, with a terracotta fascia so the span stands out, a corbel at each abutment and a pair of slim
  // columns on any ground below that is not road. Nothing solid hangs between deck and ground, so whoever
  // walks beneath stays in view.
  bridge(g, span, pal) {
    const x = span.along === 'x',
      n = span.tiles.length,
      trim = pal.colors.terracotta!;
    span.tiles.forEach((t, i) => {
      g.box(t.x, t.y - 0.12, t.z, 1, 0.12, 1, trim, true, pal.path);
      for (const [end, dir] of [
        [0, -1],
        [n - 1, 1],
      ] as const) {
        if (i !== end) continue;
        for (let k = 0; k < 3; k++) {
          const len = 0.4 - k * 0.12,
            off = dir * (0.5 - len / 2);
          g.box(t.x + (x ? off : 0), t.y - 0.1 - 0.11 * (k + 1), t.z + (x ? 0 : off), x ? len : 0.66, 0.11, x ? 0.66 : len, pal.cliff, true);
        }
      }
      if (t.under === 'PATH' || t.under === 'WATER' || t.under === 'VOID' || Number.isNaN(t.ground)) return;
      const h = t.y - 0.1 - t.ground;
      for (const s of [-1, 1]) {
        const cx = t.x + (x ? 0 : s * 0.3),
          cz = t.z + (x ? s * 0.3 : 0);
        g.box(cx, t.ground, cz, 0.22, 0.06, 0.22, pal.cliff);
        g.cyl(cx, t.ground + 0.06, cz, 0.075, 0.06, h - 0.14, pal.high, 8);
        g.box(cx, t.ground + h - 0.08, cz, 0.2, 0.08, 0.2, pal.high);
      }
    });
  },
  monument(g, pal) {
    // Her: a marble lighthouse rising out of a round colonnaded shrine. The beacon's light is drawn by the animator.
    const T = pal.colors.terracotta!,
      C = pal.colors.cobalt!;
    g.scale(HER);
    // Tholos: a stepped drum ringed by eight columns under a tiled ring roof.
    g.cyl(0, 0, 0, 0.6, 0.57, 0.1, pal.cliff, 12).cyl(0, 0.1, 0, 0.52, 0.52, 0.08, pal.ground, 12);
    g.cyl(0, 0.18, 0, 0.3, 0.3, 0.5, pal.ground, 12);
    for (let i = 0; i < 8; i++) {
      g.push().rotY((i * Math.PI) / 4 + Math.PI / 8);
      g.cyl(0.43, 0.18, 0, 0.045, 0.04, 0.46, pal.ground, 6)
        .box(0.43, 0.64, 0, 0.11, 0.04, 0.11, pal.ground)
        .pop();
    }
    g.cyl(0, 0.68, 0, 0.55, 0.55, 0.06, pal.cliff, 12);
    g.cyl(0, 0.74, 0, 0.56, 0.33, 0.16, T, 12);
    // The shaft, with painted bands and a stair that winds up the outside.
    g.cyl(0, 0.9, 0, 0.34, 0.26, 1.6, pal.ground, 12);
    g.cyl(0, 1.2, 0, 0.332, 0.326, 0.07, C, 12).cyl(0, 1.29, 0, 0.322, 0.32, 0.03, T, 12);
    g.cyl(0, 2.1, 0, 0.286, 0.28, 0.06, C, 12);
    for (let i = 0; i < 16; i++) {
      const y = 0.92 + i * 0.095;
      g.push()
        .rotY(-i * 0.42 + 2)
        .box(0.36 - (y - 0.9) * 0.05, y, 0, 0.13, 0.035, 0.12, pal.cliff, true, pal.high)
        .pop();
    }
    // Door and windows on the faces the camera sees.
    g.push().rotY(Math.PI / 4);
    g.box(0, 0.18, 0.3, 0.14, 0.34, 0.03, C);
    g.box(0, 1.55, 0.3, 0.07, 0.14, 0.03, C).box(0, 2.25, 0.27, 0.07, 0.12, 0.03, C);
    g.pop();
    // Gallery: a flared corbel, a deck and a rail.
    g.cyl(0, 2.5, 0, 0.27, 0.52, 0.1, pal.cliff, 12).cyl(0, 2.6, 0, 0.54, 0.54, 0.05, pal.ground, 12);
    for (let i = 0; i < 12; i++) {
      g.push().rotY((i * Math.PI) / 6);
      g.box(0.5, 2.65, 0, 0.03, 0.14, 0.03, pal.ground).box(0.5, 2.79, 0, 0.035, 0.03, 0.28, T).pop();
    }
    // Lantern room: six piers round the lamp, under a cobalt dome with a tall finial.
    for (let i = 0; i < 6; i++)
      g.push()
        .rotY((i * Math.PI) / 3)
        .box(0.27, 2.65, 0, 0.06, 0.5, 0.06, pal.ground)
        .pop();
    g.cyl(0, 2.65, 0, 0.14, 0.1, 0.16, pal.cliff, 8);
    g.cyl(0, 3.15, 0, 0.42, 0.42, 0.06, pal.cliff, 12).cyl(0, 3.21, 0, 0.4, 0.36, 0.04, T, 12);
    g.dome(0, 3.25, 0, 0.36, C, 12, 4, 1);
    g.box(0, 3.6, 0, 0.04, 0.3, 0.04, pal.ground);
    g.sphere(0, 3.95, 0, 0.065, T, 6);
  },
  skins: {
    runner: { body: '#C8623F', trim: '#3A5BA0', prop: '#D9CDB8', head: -1, features: ['horns', 'tail'] },
    soldier: { body: '#3A5BA0', trim: '#C8623F', prop: '#D9CDB8', head: -1, features: ['crest', 'eyes'] },
    shieldbearer: { body: '#2F4A85', trim: '#B5803F', prop: '#C29A5B', head: -1, features: ['crest'] },
    flyer: { body: '#7C8FB5', trim: '#C8623F', prop: '#D9CDB8', head: -1, features: ['beak', 'plumeTail'] },
    brute: { body: '#5870A6', trim: '#C9A77C', prop: '#D9CDB8', head: -1, features: ['eye', 'tusks'] },
  },
  eggs: {
    // The owl faces the camera corner; its eyes are added (and blinked) by the animator.
    'greece.owl'(g) {
      g.push().rotY(Math.PI / 4);
      g.cyl(0, 0, 0, 0.07, 0.085, 0.13, '#B9A88E', 7);
      g.dome(0, 0.13, 0, 0.085, '#B9A88E', 7, 2, 0.8);
      for (const s of [-1, 1]) g.pyramid(s * 0.055, 0.18, 0, 0.04, 0.06, 0.04, '#A39176');
      g.pyramid(0, 0.1, 0.085, 0.03, 0.03, 0.03, '#C8623F');
      g.pop();
    },
    'greece.horse'(g) {
      g.box(0, 0.05, 0, 0.36, 0.03, 0.14, WOOD);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          g.push()
            .at(sx * 0.12, 0.05, sz * 0.08)
            .rotX(Math.PI / 2)
            .cyl(0, -0.012, 0, 0.05, 0.05, 0.024, '#C8623F', 8)
            .pop();
      for (const sx of [-1, 1]) g.box(sx * 0.1, 0.08, 0, 0.04, 0.1, 0.1, WOOD);
      g.box(0, 0.17, 0, 0.3, 0.1, 0.11, WOOD);
      g.push().at(0.13, 0.24, 0).rotZ(-0.5).box(0, 0, 0, 0.07, 0.15, 0.08, WOOD).pop();
      g.box(0.22, 0.33, 0, 0.13, 0.06, 0.07, WOOD);
      g.box(0.13, 0.33, 0, 0.03, 0.09, 0.03, '#3A5BA0');
    },
    'greece.amphora'(g, pal) {
      amphora(g, 0, 0, 0, pal.colors.terracotta!);
    },
  },
  skyShapes: [
    // Far: the sun and two islands lying low in the haze.
    { depth: 0, css: 'right:12%;top:10%;width:18vmin;height:18vmin;border-radius:50%;background:#F4EFE6;opacity:.55' },
    {
      depth: 0,
      css: 'left:-9%;top:63%;width:44%;height:9%;background:#5E9DB5;opacity:.3;clip-path:polygon(0 100%,0 74%,9% 60%,20% 34%,29% 48%,41% 14%,52% 42%,66% 56%,82% 80%,100% 100%)',
    },
    {
      depth: 0,
      css: 'right:-9%;top:66%;width:36%;height:7%;background:#5E9DB5;opacity:.24;clip-path:polygon(0 100%,14% 76%,30% 52%,44% 62%,60% 18%,72% 44%,88% 58%,100% 70%,100% 100%)',
    },
    // Mid: a nearer island, the Aegean haze over the horizon and a high slab of cloud.
    {
      depth: 1,
      css: 'left:52%;top:70%;width:30%;height:7%;background:#3F88A6;opacity:.26;clip-path:polygon(0 100%,10% 70%,24% 50%,38% 60%,52% 12%,64% 46%,80% 66%,100% 100%)',
    },
    {
      depth: 1,
      css: 'left:-10%;top:60%;width:120%;height:22%;background:linear-gradient(rgba(244,239,230,0),rgba(244,239,230,.75) 55%,rgba(244,239,230,0));opacity:.7',
      motion: { kind: 'breathe', period: 16, amount: 0.3 },
    },
    {
      depth: 1,
      css: 'left:30%;top:14%;width:16vmin;height:2.4vmin;border-radius:2vmin;background:#F4EFE6;opacity:.28',
      motion: { kind: 'cross', period: 560 },
    },
    // Near: slab clouds passing.
    {
      depth: 2,
      css: 'left:6%;top:30%;width:34vmin;height:4vmin;border-radius:2vmin;background:#F4EFE6;opacity:.35',
      motion: { kind: 'cross', period: 300 },
    },
    {
      depth: 2,
      css: 'left:66%;top:46%;width:22vmin;height:3vmin;border-radius:2vmin;background:#F4EFE6;opacity:.3',
      motion: { kind: 'cross', period: 380 },
    },
    // Front: the sea under the island, with two lines of swell sliding against each other.
    {
      depth: 2,
      css: 'left:-10%;bottom:-8%;width:120%;height:28%;background:linear-gradient(rgba(46,127,159,0),rgba(46,127,159,.3))',
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:17%;width:calc(100% + 68vmin);height:2vmin;background:${swell('#2E7F9F')} 0 0/30vmin 2vmin repeat-x;opacity:.4`,
      motion: [
        { kind: 'slide', period: 46, x: 30 },
        { kind: 'bob', period: 7, y: 0.5 },
      ],
    },
    {
      depth: 3,
      css: `left:-34vmin;bottom:10%;width:calc(100% + 68vmin);height:2.4vmin;background:${swell('#1B4965', 1.5)} 0 0/38vmin 2.4vmin repeat-x;opacity:.3`,
      motion: [
        { kind: 'slide', period: 38, x: -38 },
        { kind: 'bob', period: 9, y: 0.6 },
      ],
    },
  ],
  champion(g, pal) {
    // A hoplite hero: crested helm, round shield, short cloak.
    g.box(-0.12, 0, 0, 0.14, 0.5, 0.16, pal.ground).box(0.12, 0, 0, 0.14, 0.5, 0.16, pal.ground);
    g.box(0, 0.5, 0, 0.5, 0.5, 0.3, pal.colors.cobalt!);
    g.box(0, 0.42, 0, 0.54, 0.14, 0.34, pal.ground);
    g.sphere(0, 1.16, 0, 0.17, pal.colors.sand!, 7);
    g.dome(0, 1.2, 0, 0.19, pal.cliff, 7, 2);
    g.box(0, 1.34, -0.02, 0.06, 0.18, 0.36, pal.colors.terracotta!);
    g.box(0, 0.5, -0.19, 0.46, 0.5, 0.05, pal.colors.terracotta!);
    g.push()
      .at(-0.3, 0.7, 0.12)
      .rotX(Math.PI / 2)
      .cyl(0, 0, 0, 0.3, 0.3, 0.06, pal.cliff, 10, pal.colors.cobalt!)
      .pop();
    g.box(0.34, 0.1, 0.06, 0.04, 1.4, 0.04, WOOD).pyramid(0.34, 1.5, 0.06, 0.1, 0.2, 0.1, pal.cliff);
  },
  animate({ group, pal, map, eggSpot, curiositiesActive, groundY, reducedMotion }) {
    const ease = (t: number): number => t * t * (3 - 2 * t);
    // Her beacon: a pale lamp that breathes, and two soft beams that sweep slowly round the lantern room.
    const her = map.monument;
    const lampGeo = new Geo();
    lampGeo.sphere(0, 0, 0, 0.15, BEACON, 8);
    const lamp = mover(lampGeo);
    lamp.position.set(her.x, her.y + 2.95 * HER, her.z);
    const beamGeo = new Geo();
    for (const s of [-1, 1]) {
      beamGeo
        .tri(0, 0, 0, s * 2.6, 0.34, 0.34, s * 2.6, 0.34, -0.34, BEACON, true)
        .tri(0, 0, 0, s * 2.6, 0.34, -0.34, s * 2.6, 0.34, 0.34, BEACON, true);
      beamGeo
        .tri(0, 0, 0, s * 2.6, -0.22, 0.34, s * 2.6, -0.22, -0.34, BEACON, true)
        .tri(0, 0, 0, s * 2.6, -0.22, -0.34, s * 2.6, -0.22, 0.34, BEACON, true);
    }
    const beamMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const beams = mover(beamGeo, beamMat);
    beams.position.copy(lamp.position);
    group.add(beams, lamp);
    // Owl eyes: two pale discs with dark pupils that close now and then.
    const owl = eggSpot(0);
    const eyes = new Geo();
    for (const s of [-1, 1])
      eyes
        .box(s * 0.035, -0.02, 0, 0.04, 0.04, 0.012, '#F4EFE6')
        .box(s * 0.035, -0.008, 0.006, 0.016, 0.016, 0.01, '#1B4965');
    const eyeMesh = mover(eyes);
    eyeMesh.position.set(owl.x + 0.06, owl.y + 0.15, owl.z + 0.06);
    eyeMesh.rotation.y = Math.PI / 4;
    group.add(eyeMesh);
    // The painted fish: a small cobalt shape on the pot's belly that swims one lap every so often.
    const pot = eggSpot(2);
    const fish = new Geo();
    fish
      .box(0, 0.14, 0.108, 0.07, 0.035, 0.012, pal.colors.cobalt!)
      .pyramid(-0.055, 0.14, 0.106, 0.03, 0.035, 0.012, pal.colors.cobalt!);
    const fishMesh = mover(fish);
    fishMesh.position.set(pot.x, pot.y, pot.z);
    fishMesh.rotation.y = Math.PI / 4;
    group.add(fishMesh);
    // Two gulls circling wide over the harbour.
    const gull = new Geo();
    for (const s of [-1, 1])
      gull
        .tri(0, 0, 0.05, s * 0.3, 0.06, 0, 0, 0, -0.06, '#F4EFE6')
        .tri(0, 0, -0.06, s * 0.3, 0.06, 0, 0, 0, 0.05, '#F4EFE6');
    const gulls = [mover(gull), mover(gull)];
    gulls.forEach((m) => group.add(m));
    // A skiff that drifts along the harbour front and back.
    const skiff = new Geo();
    skiff
      .box(0, 0, 0, 0.7, 0.14, 0.3, pal.ground, false, WOOD)
      .box(0, 0.14, 0, 0.72, 0.03, 0.32, pal.colors.terracotta!, false, WOOD);
    skiff
      .box(0, 0.14, 0, 0.04, 0.7, 0.04, WOOD)
      .tri(0.02, 0.8, 0, 0.02, 0.24, 0, 0.36, 0.24, 0, pal.ground)
      .tri(0.02, 0.8, 0, 0.36, 0.24, 0, 0.02, 0.24, 0, pal.ground);
    const skiffMesh = mover(skiff);
    const seaY = groundY(12, 14) - WATER_DROP;
    group.add(skiffMesh);
    return (time) => {
      const t = reducedMotion ? 0 : time;
      eyeMesh.visible = fishMesh.visible = curiositiesActive();
      lamp.scale.setScalar(HER * (1 + Math.sin(t * 1.1) * 0.1));
      beams.rotation.y = 0.5 + t * 0.22;
      beamMat.opacity = 0.17 + Math.sin(t * 1.1) * 0.04;
      const blink = t % 5.3 < 0.16 || (t % 17 > 9 && t % 17 < 9.14);
      eyeMesh.scale.y = blink ? 0.12 : 1;
      const lap = (t % 14) / 3.5;
      fishMesh.rotation.y = Math.PI / 4 + (lap < 1 ? ease(lap) * Math.PI * 2 : 0);
      gulls.forEach((m, i) => {
        const a = t * 0.12 + i * 2.6;
        m.position.set(
          8 + Math.cos(a) * (9 + i * 2),
          6.5 + i * 0.6 + Math.sin(t * 0.3 + i) * 0.2,
          15 + Math.sin(a) * 4,
        );
        m.rotation.y = -a;
        m.rotation.z = Math.sin(t * 1.1 + i) * 0.12;
      });
      skiffMesh.position.set(12.4 + Math.sin(t * 0.05) * 0.5, seaY + Math.sin(t * 0.8) * 0.015, 14.25);
      skiffMesh.rotation.z = Math.sin(t * 0.7) * 0.03;
    };
  },
};
