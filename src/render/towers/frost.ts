import { SIGNAL } from '../color';
import { stone, type TowerModel } from './types';

const ICE = '#A9D6E5';
const ICE_PALE = '#DCEFF5';

/** Pale obelisk with a floating shard. Frost ring, orbiting shards, crystalline crown, inner light. */
export const frost: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.6, 0.14, 0.6, s.trim);
  if (tier >= 1) g.disc(0, 0.02, 0, 0.62, ICE_PALE, 16, 0.5);
  const h = tier >= 3 ? 1.35 : tier >= 2 ? 1.1 : 0.9;
  // Tapering shaft from four boxes.
  g.box(0, 0.14, 0, 0.36, h * 0.5, 0.36, ICE_PALE);
  g.box(0, 0.14 + h * 0.5, 0, 0.28, h * 0.5, 0.28, ICE_PALE);
  if (tier >= 2) g.box(0, 0.14 + h * 0.45, 0, 0.42, 0.08, 0.42, s.trim);
  g.pyramid(0, 0.14 + h, 0, 0.28, 0.26, 0.28, ICE);
  if (tier >= 3) {
    for (let i = 0; i < 4; i++)
      g.push()
        .rotY((i * Math.PI) / 2 + Math.PI / 4)
        .at(0.2, 0.14 + h * 0.8, 0)
        .rotZ(-0.5)
        .pyramid(0, 0, 0, 0.1, 0.34, 0.1, ICE)
        .pop();
    g.tri(0.15, 0.6, 0.19, 0.15, 0.4, 0.19, 0.4, 0.5, 0.19, s.accent);
    g.tri(0.15, 0.4, 0.19, 0.15, 0.6, 0.19, 0.4, 0.5, 0.19, s.accent);
  }
  if (tier >= 4)
    g.box(0, 0.3, 0, 0.38, 0.5, 0.1, SIGNAL.starlight).box(0, 0.3, 0, 0.1, 0.5, 0.38, SIGNAL.starlight);
  const top = 0.14 + h + 0.5;
  const shard = (x: number, y: number, z: number, k: number) => {
    f.pyramid(x, y, z, 0.16 * k, 0.26 * k, 0.16 * k, ICE);
    f.push()
      .at(x, y, z)
      .rotX(Math.PI)
      .pyramid(0, 0, 0, 0.16 * k, 0.2 * k, 0.16 * k, ICE_PALE)
      .pop();
  };
  shard(0, top, 0, 1);
  if (tier >= 2) {
    shard(0.3, top - 0.25, 0, 0.6);
    shard(-0.3, top - 0.25, 0, 0.6);
  }
  if (power === 'active') {
    g.box(0, 0.14, 0, 0.64, 0.04, 0.64, SIGNAL.gold);
    g.box(0, 0.14 + h, 0, 0.32, 0.04, 0.32, SIGNAL.gold);
  }
  if (power === 'alwaysOn') f.sphere(0, top + 0.4, 0, 0.07, SIGNAL.starlight, 6);
};
