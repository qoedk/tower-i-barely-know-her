import type { WorldArt } from './types';

/** The Marble Isles: colonnades, an amphitheatre, terracotta roofs, cobalt domes, olive trees. */
export const greece: WorldArt = {
  scenery: {
    colonnade(g, it, y, pal) {
      g.push().at(it.x, y, it.z).rotY(it.rot);
      g.box(((it.n ?? 6) - 1) / 2, 0, 0, (it.n ?? 6) + 0.2, 0.12, 0.7, pal.cliff);
      g.colonnade(0, 0.12, 0, it.n ?? 6, 1, 1.5, pal.ground, pal.colors.terracotta!);
      g.pop();
    },
    amphitheatre(g, it, y, pal) {
      for (let i = 0; i < 4; i++)
        for (let s = 0; s < 5; s++) {
          const a = -0.9 + (s / 4) * 1.8;
          g.push().at(it.x, y, it.z).rotY(a).box(0.5 + i * 0.3, 0, 0, 0.3, 0.12 + i * 0.14, 0.6 + i * 0.22, pal.ground).pop();
        }
    },
    olive(g, it, y, pal) {
      const k = it.scale;
      g.cyl(it.x, y, it.z, 0.07 * k, 0.05 * k, 0.5 * k, pal.cliff, 6);
      g.sphere(it.x, y + 0.72 * k, it.z, 0.32 * k, '#8FA58C', 7);
      g.sphere(it.x + 0.22 * k, y + 0.6 * k, it.z + 0.1 * k, 0.2 * k, '#8FA58C', 6);
    },
    dome(g, it, y, pal) {
      g.box(it.x, y, it.z, 1.1, 0.7, 1.1, pal.ground);
      g.dome(it.x, y + 0.7, it.z, 0.5, pal.colors.cobalt!, 10, 4);
      g.box(it.x, y + 1.2, it.z, 0.04, 0.2, 0.04, pal.ground);
    },
    house(g, it, y, pal) {
      const k = it.scale;
      g.box(it.x, y, it.z, 1.0 * k, 0.6 * k, 0.8 * k, pal.ground);
      g.roof(it.x, y + 0.6 * k, it.z, 1.1 * k, 0.3 * k, 0.9 * k, pal.colors.terracotta!);
      g.box(it.x + 0.2 * k, y, it.z + 0.401 * k, 0.16 * k, 0.3 * k, 0.02, pal.colors.cobalt!);
    },
    rocks(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 3); i++) g.box(it.x - 1.5 + i, y, it.z + (i % 2) * 0.2 - 0.1, 0.7, 0.3 + (i % 3) * 0.2, 0.7, pal.cliff);
    },
    // Impossible architecture: a square stair loop that climbs forever.
    endlessStair(g, it, y, pal) {
      g.push().at(it.x, y, it.z);
      g.box(0, 0, 0, 0.9, 0.5, 0.9, pal.cliff);
      const n = 5, r = 0.7;
      for (let side = 0; side < 4; side++)
        for (let i = 0; i < n; i++) {
          const t = (side * n + i) / (4 * n);
          g.push().rotY((-side * Math.PI) / 2).box(-r + (i + 0.5) * ((2 * r) / n), 0.5 + (t % 1) * 0.5, r, (2 * r) / n, 0.1, 0.28, pal.ground).pop();
        }
      g.pop();
    },
    pier(g, it, y, pal) {
      g.box(it.x, y - 0.1, it.z, 1.2, 0.12, 0.9, pal.path);
      g.box(it.x - 0.5, y - 0.5, it.z + 0.4, 0.1, 0.5, 0.1, pal.cliff).box(it.x - 0.5, y - 0.5, it.z - 0.4, 0.1, 0.5, 0.1, pal.cliff);
    },
    amphorae(g, it, y, pal) {
      for (let i = 0; i < (it.n ?? 4); i++) {
        g.cyl(it.x + i * 0.3, y, it.z, 0.06, 0.12, 0.2, pal.colors.terracotta!, 6);
        g.cyl(it.x + i * 0.3, y + 0.2, it.z, 0.12, 0.05, 0.14, pal.colors.terracotta!, 6);
      }
    },
  },
  monument(g, pal) {
    // A round marble lighthouse-tower with a beacon.
    g.cyl(0, 0, 0, 0.62, 0.56, 0.3, pal.cliff, 12);
    g.cyl(0, 0.3, 0, 0.44, 0.34, 1.9, pal.ground, 12);
    g.cyl(0, 1.0, 0, 0.43, 0.43, 0.08, pal.colors.cobalt!, 12);
    g.cyl(0, 2.2, 0, 0.5, 0.5, 0.1, pal.cliff, 12);
    for (let i = 0; i < 6; i++) g.push().rotY((i * Math.PI) / 3).box(0.3, 2.3, 0, 0.06, 0.5, 0.06, pal.ground).pop();
    g.cyl(0, 2.34, 0, 0.16, 0.16, 0.36, pal.colors.sand!, 8);
    g.cyl(0, 2.8, 0, 0.46, 0.46, 0.06, pal.cliff, 12);
    g.dome(0, 2.86, 0, 0.4, pal.colors.cobalt!, 12, 4, 0.9);
    g.box(0, 3.2, 0, 0.04, 0.3, 0.04, pal.ground);
    g.box(0.36, 0.3, 0.3, 0.14, 0.34, 0.03, pal.colors.cobalt!);
  },
  skyShapes: [
    { css: 'right:12%;top:10%;width:18vmin;height:18vmin;border-radius:50%;background:#F4EFE6;opacity:.55' },
    { css: 'left:6%;top:30%;width:34vmin;height:4vmin;border-radius:2vmin;background:#F4EFE6;opacity:.35', drift: 60 },
    { css: 'right:20%;top:46%;width:22vmin;height:3vmin;border-radius:2vmin;background:#F4EFE6;opacity:.3', drift: 90 },
  ],
};
