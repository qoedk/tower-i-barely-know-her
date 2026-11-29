import { SIGNAL } from '../color';
import { stone, type TowerModel } from './types';

/** Slender watchtower with a bow arm; grows a quiver rack, second arm, tall cap with pennant, glowing string. */
export const archer: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  const h = tier >= 2 ? 1.15 : 0.85;
  g.box(0, 0, 0, 0.62, 0.12, 0.62, s.trim);
  g.cyl(0, 0.12, 0, 0.24, 0.2, h, s.wall, 8);
  if (tier >= 2) g.cyl(0, 0.62, 0, 0.27, 0.27, 0.06, s.trim, 8);
  g.cyl(0, 0.12 + h, 0, 0.32, 0.32, 0.1, s.trim, 8);
  const top = 0.22 + h;
  for (let i = 0; i < 4; i++)
    g.push()
      .rotY((i * Math.PI) / 2)
      .box(0.26, top, 0, 0.1, 0.1, 0.14, s.wall)
      .pop();
  // Bow arms: an upright stave and a string.
  const bow = (side: number) => {
    g.push().at(0.1 * side, top + 0.02, 0.12 * side);
    g.box(0, 0, 0, 0.05, 0.42, 0.05, s.roof);
    g.box(0.07, 0.04, 0, 0.02, 0.34, 0.02, tier >= 4 ? SIGNAL.starlight : s.trim);
    g.pop();
  };
  bow(1);
  if (tier >= 2) bow(-1);
  if (tier >= 1) {
    g.box(-0.16, top, -0.14, 0.14, 0.2, 0.1, s.trim);
    for (let i = 0; i < 3; i++)
      g.box(-0.2 + i * 0.04, top + 0.2, -0.14, 0.02, 0.12, 0.02, tier >= 4 ? s.accent : s.wall);
  }
  if (tier >= 3) {
    g.cone(0, top + 0.1, 0, 0.2, 0.42, s.roof, 8);
    g.box(0, top + 0.5, 0, 0.025, 0.36, 0.025, s.trim);
    g.tri(0.01, top + 0.86, 0, 0.01, top + 0.7, 0, 0.3, top + 0.78, 0, s.accent);
    g.tri(0.01, top + 0.7, 0, 0.01, top + 0.86, 0, 0.3, top + 0.78, 0, s.accent);
  }
  if (tier >= 4) g.cyl(0, top + 0.02, 0, 0.36, 0.36, 0.03, SIGNAL.starlight, 12);
  if (power === 'active') {
    g.cyl(0, 0.115, 0, 0.34, 0.34, 0.04, SIGNAL.gold, 8);
    g.cyl(0, top + 0.1, 0, 0.34, 0.34, 0.035, SIGNAL.gold, 8);
  }
  if (power === 'alwaysOn') g.sphere(0, top + (tier >= 3 ? 0.95 : 0.4), 0, 0.07, SIGNAL.starlight, 6);
};
