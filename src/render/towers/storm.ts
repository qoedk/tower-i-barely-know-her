import { SIGNAL } from '../color';
import { ACROSS, crown } from './parts';
import { stone, type TowerModel } from './types';

const COPPER = '#B87333';
const COPPER_DARK = '#8C5523';
const SPARK = '#FFE66D';
const GLOW = '#BFE9FF';

/** Thin copper spire topped with an orb. Second coil, crackling orb, three floating rods, twin arcing prongs. */
export const storm: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.56, 0.12, 0.56, s.trim);
  g.cyl(0, 0.12, 0, 0.2, 0.15, 0.14, s.wall, 6);
  const h = 1.15,
    top = 0.26 + h;
  g.cyl(0, 0.26, 0, 0.11, 0.035, h, COPPER, 6);
  g.cyl(0, 0.5, 0, 0.2, 0.2, 0.05, COPPER_DARK, 8);
  if (tier >= 1) g.cyl(0, 0.86, 0, 0.15, 0.15, 0.05, COPPER_DARK, 8);
  const r = tier >= 2 ? 0.17 : 0.1,
    oy = top + r * 0.8;
  g.sphere(0, oy, 0, r, tier >= 2 ? SPARK : GLOW, 6);
  if (tier >= 2)
    for (let i = 0; i < 4; i++)
      g.push()
        .rotY((i * Math.PI) / 2 + ACROSS)
        .at(r * 0.9, oy, 0)
        .rotZ(-Math.PI / 2)
        .pyramid(0, 0, 0, 0.08, 0.16, 0.08, SPARK)
        .pop();
  if (tier >= 3)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3,
        x = Math.cos(a) * 0.33,
        z = Math.sin(a) * 0.33;
      f.box(x, 0.68, z, 0.05, 0.36, 0.05, COPPER);
      f.box(x, 1.04, z, 0.08, 0.06, 0.08, s.accent);
    }
  if (tier >= 4) {
    g.push().rotY(ACROSS);
    for (const side of [-1, 1]) {
      g.push()
        .at(side * 0.08, top - 0.4, 0)
        .rotZ(-side * 0.42)
        .box(0, 0, 0, 0.05, 0.86, 0.05, COPPER)
        .pop();
      g.box(side * 0.43, top + 0.36, 0, 0.09, 0.09, 0.09, SIGNAL.starlight);
    }
    // The arc between the prongs, as a shallow zigzag.
    g.box(-0.2, top + 0.42, 0, 0.22, 0.03, 0.03, SIGNAL.starlight);
    g.box(0, top + 0.37, 0, 0.22, 0.03, 0.03, SIGNAL.starlight);
    g.box(0.2, top + 0.42, 0, 0.22, 0.03, 0.03, SIGNAL.starlight);
    g.pop();
  }
  if (power === 'active') {
    g.box(0, 0.12, 0, 0.6, 0.035, 0.6, SIGNAL.gold);
    g.cyl(0, 0.55, 0, 0.22, 0.22, 0.03, SIGNAL.gold, 8);
    g.cyl(0, top - 0.06, 0, 0.09, 0.09, 0.05, SIGNAL.gold, 6);
  }
  if (power === 'alwaysOn') crown(g, top + 0.72);
};
