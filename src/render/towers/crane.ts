import { SIGNAL } from '../color';
import type { Geo } from '../geo';
import { crown, pennant, tri2 } from './parts';
import { stone, type TowerModel } from './types';

/** One folded-paper bird, nose towards +x, sitting on (0, 0, 0) of the current transform. */
function bird(g: Geo, k: number, edge: string | null): void {
  const paper = SIGNAL.paper;
  g.pyramid(0, 0, 0, 0.12 * k, 0.05 * k, 0.05 * k, paper);
  for (const side of [-1, 1]) {
    tri2(g, [-0.06 * k, 0.03 * k, 0], [0.06 * k, 0.03 * k, 0], [0, 0.1 * k, side * 0.12 * k], paper);
    if (edge)
      tri2(
        g,
        [-0.02 * k, 0.078 * k, side * 0.08 * k],
        [0.02 * k, 0.078 * k, side * 0.08 * k],
        [0, 0.1 * k, side * 0.12 * k],
        edge,
      );
  }
  tri2(g, [0.05 * k, 0.03 * k, 0], [0.14 * k, 0.13 * k, 0], [0.03 * k, 0.06 * k, 0], paper);
  tri2(g, [-0.05 * k, 0.03 * k, 0], [-0.13 * k, 0.1 * k, 0], [-0.02 * k, 0.06 * k, 0], paper);
}

/** Tiered loft with paper cranes on its eaves. Bigger cranes, a second storey, accent-edged wings, a circling mobile. */
export const crane: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.6, 0.1, 0.6, s.trim);
  g.box(0, 0.1, 0, 0.4, 0.4, 0.4, s.wall);
  g.box(0, 0.5, 0, 0.7, 0.05, 0.7, s.roof);
  let top = 0.55;
  if (tier >= 2) {
    g.box(0, top, 0, 0.3, 0.3, 0.3, s.wall);
    g.box(0, top + 0.3, 0, 0.54, 0.05, 0.54, s.roof);
    top += 0.35;
  }
  const w = tier >= 2 ? 0.44 : 0.56;
  g.pyramid(0, top, 0, w, 0.24, w, s.roof);
  const k = tier >= 1 ? 1.45 : 1,
    edge = tier >= 3 ? s.accent : null;
  const sit = (x: number, y: number, z: number) => {
    g.push().at(x, y, z).rotY(Math.atan2(-z, x));
    bird(g, k, edge);
    g.pop();
  };
  const c = tier >= 1 ? 0.23 : 0.28;
  sit(c, 0.55, c);
  sit(-c, 0.55, c);
  sit(c, 0.55, -c);
  if (tier >= 2) {
    sit(0.17, 0.9, 0.17);
    sit(-0.17, 0.9, 0.17);
  }
  const apex = top + 0.24;
  if (tier >= 3) {
    g.box(0, 0.16, 0.205, 0.14, 0.28, 0.02, s.accent);
    g.box(0.205, 0.16, 0, 0.02, 0.28, 0.14, s.accent);
    pennant(g, 0, apex - 0.04, 0, 0.4, s.accent, s.trim);
  }
  if (tier >= 4) {
    f.disc(0, apex + 0.16, 0, 0.27, SIGNAL.starlight, 10, 0.24);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      f.box(Math.cos(a) * 0.25, apex + 0.04, -Math.sin(a) * 0.25, 0.015, 0.12, 0.015, SIGNAL.starlight);
      f.push()
        .rotY(a)
        .at(0.25, apex - 0.02, 0)
        .rotY(Math.PI / 2);
      bird(f, 1.2, edge);
      f.pop();
    }
  }
  if (power === 'active') {
    g.box(0, 0.1, 0, 0.44, 0.03, 0.44, SIGNAL.gold);
    g.box(0, 0.53, 0, 0.73, 0.03, 0.73, SIGNAL.gold);
    if (tier >= 2) g.box(0, 0.88, 0, 0.57, 0.03, 0.57, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, apex + (tier >= 3 ? 0.5 : 0.12));
};
