import { SIGNAL } from '../color';
import { ACROSS, crown } from './parts';
import { stone, type TowerModel } from './types';

const WOOD = '#A98560';
const WOOD_DARK = '#6B4F35';
const FOAM = '#F2FAFB';

/** Stone basin with a water wheel (2×2). Sluice gates, a bigger wheel and foam, a wave-crest ornament, twin spouts. */
export const tide: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 1.6, 0.3, 1.6, s.trim);
  g.box(0, 0.3, 0, 1.36, 0.03, 1.36, pal.water);
  // The wheel stands in the basin with its face towards the viewer's left.
  const R = tier >= 2 ? 0.62 : 0.44,
    cy = 0.33 + R * 0.8;
  for (const z of [-0.3, 0.3]) g.box(0, 0.3, z, 0.12, cy - 0.24, 0.12, WOOD_DARK);
  g.box(0, cy - 0.04, 0, 0.08, 0.08, 0.76, WOOD_DARK);
  g.push().at(0, cy, 0);
  g.push()
    .rotX(Math.PI / 2)
    .cyl(0, -0.07, 0, R * 0.5, R * 0.5, 0.14, WOOD_DARK, 8)
    .pop();
  for (let i = 0; i < 8; i++)
    g.push()
      .rotZ((i * Math.PI) / 4)
      .box(R - 0.12, -0.03, 0, 0.24, 0.06, 0.32, WOOD)
      .pop();
  g.pop();
  if (tier >= 1)
    for (const z of [-0.36, 0.36]) {
      g.box(0.72, 0.3, z - 0.15, 0.1, 0.42, 0.06, s.wall);
      g.box(0.72, 0.3, z + 0.15, 0.1, 0.42, 0.06, s.wall);
      g.box(0.72, 0.44, z, 0.05, 0.3, 0.26, WOOD);
    }
  if (tier >= 2) {
    g.box(0.34, 0.33, 0.3, 0.3, 0.05, 0.22, FOAM);
    g.box(-0.36, 0.33, 0.34, 0.22, 0.04, 0.18, FOAM);
  }
  if (tier >= 3) {
    // A stepped curl of a breaking wave on a post at the back corner.
    g.box(-0.58, 0.3, -0.58, 0.08, 1.0, 0.08, s.wall);
    g.push().at(-0.58, 1.3, -0.58).rotY(ACROSS);
    g.box(0.06, 0, 0, 0.36, 0.1, 0.08, s.accent);
    g.box(0.16, 0.1, 0, 0.22, 0.1, 0.08, s.accent);
    g.box(0.24, 0.2, 0, 0.12, 0.08, 0.08, s.accent);
    g.box(0.14, 0.26, 0, 0.12, 0.06, 0.08, s.accent);
    g.pop();
  }
  if (tier >= 4)
    for (const x of [-0.4, 0.4]) {
      g.box(x, 0.3, 0.7, 0.16, 0.3, 0.16, s.wall);
      g.box(x, 0.46, 0.79, 0.1, 0.09, 0.1, s.roof);
      g.box(x, 0, 0.83, 0.07, 0.5, 0.03, SIGNAL.starlight);
    }
  if (power === 'active') {
    g.box(0, 0, 0, 1.66, 0.05, 1.66, SIGNAL.gold);
    g.box(0, 0.27, 0, 1.63, 0.04, 1.63, SIGNAL.gold);
    g.box(0, cy - 0.06, 0.38, 0.12, 0.12, 0.04, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, cy + R + 0.2, 0.1);
};
