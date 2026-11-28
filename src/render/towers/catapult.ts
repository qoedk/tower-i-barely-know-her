import { SIGNAL } from '../color';
import { stone, type TowerModel } from './types';

/** Squat stone base with a throwing arm (2×2). Counterweight, three-cup sling, braced long arm, stone ring. */
export const catapult: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 1.6, 0.3, 1.6, s.trim);
  g.box(0, 0.3, 0, 1.3, 0.22, 1.3, s.wall);
  if (tier >= 2) g.box(0, 0.52, 0, 1.0, 0.2, 1.0, s.trim);
  const y = tier >= 2 ? 0.72 : 0.52;
  // Frame.
  g.box(-0.3, y, 0.28, 0.12, 0.6, 0.12, s.roof);
  g.box(-0.3, y, -0.28, 0.12, 0.6, 0.12, s.roof);
  g.box(-0.3, y + 0.55, 0, 0.1, 0.1, 0.7, s.roof);
  // Arm, tilted back.
  const len = tier >= 3 ? 1.5 : 1.1;
  g.push()
    .at(-0.3, y + 0.6, 0)
    .rotZ(-0.5);
  g.box(len / 2 - 0.3, -0.05, 0, len, 0.1, 0.1, s.wall);
  if (tier >= 3) g.box(len / 2 - 0.3, -0.12, 0, len * 0.7, 0.05, 0.05, s.roof);
  const cups = tier >= 2 ? 3 : 1;
  for (let i = 0; i < cups; i++) g.box(len - 0.32, 0.05, (i - (cups - 1) / 2) * 0.2, 0.2, 0.1, 0.18, s.trim);
  g.box(
    -0.36,
    -0.3 - (tier >= 1 ? 0.14 : 0),
    0,
    tier >= 1 ? 0.36 : 0.24,
    tier >= 1 ? 0.4 : 0.26,
    tier >= 1 ? 0.36 : 0.24,
    s.trim,
  );
  g.pop();
  if (tier >= 3) {
    g.box(0.55, 0.3, 0.55, 0.05, 0.9, 0.05, s.trim);
    g.tri(0.56, 1.2, 0.55, 0.56, 1.0, 0.55, 0.86, 1.1, 0.55, s.accent);
    g.tri(0.56, 1.0, 0.55, 0.56, 1.2, 0.55, 0.86, 1.1, 0.55, s.accent);
  }
  if (tier >= 4)
    for (let i = 0; i < 8; i++)
      g.push()
        .rotY((i * Math.PI) / 4)
        .box(0.95, 0, 0, 0.16, 0.14 + (i % 2) * 0.08, 0.2, SIGNAL.starlight)
        .pop();
  if (power === 'active') {
    g.box(0, 0.3, 0, 1.64, 0.05, 1.64, SIGNAL.gold);
    g.box(0, y, 0, tier >= 2 ? 1.04 : 1.34, 0.04, tier >= 2 ? 1.04 : 1.34, SIGNAL.gold);
  }
  if (power === 'alwaysOn') g.sphere(-0.3, y + 0.85, 0, 0.1, SIGNAL.starlight, 6);
};
