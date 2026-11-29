import { SIGNAL } from '../color';
import { crown } from './parts';
import { stone, type TowerModel } from './types';

const VIOLET = '#7B5EA7';
const VIOLET_PALE = '#B9A6D9';

/** Open pavilion sheltering a floating glyph cube. Glyph stones, a second cube, orbiting orbs, violet flames and an eye. */
export const arcane: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.56, 0.1, 0.56, s.trim);
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) g.box(x, 0.1, z, 0.08, 0.6, 0.08, s.wall);
  g.box(0, 0.7, 0, 0.6, 0.08, 0.6, s.trim);
  g.pyramid(0, 0.78, 0, 0.52, 0.26, 0.52, s.roof);
  // A cube balanced on one corner.
  const cube = (y: number, k: number) =>
    f
      .push()
      .at(0, y, 0)
      .rotX(0.615)
      .rotZ(Math.PI / 4)
      .box(0, -k / 2, 0, k, k, k, VIOLET, true, VIOLET_PALE)
      .pop();
  cube(0.4, 0.2);
  if (tier >= 1)
    for (let i = 0; i < 6; i++)
      g.push()
        .rotY((i * Math.PI) / 3 + Math.PI / 6)
        .box(0.35, 0, 0, 0.05, i % 2 ? 0.2 : 0.14, 0.11, VIOLET_PALE)
        .pop();
  if (tier >= 2) cube(1.26, 0.15);
  if (tier >= 3)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3,
        x = Math.cos(a) * 0.34,
        z = Math.sin(a) * 0.34;
      f.pyramid(x, 0.94, z, 0.11, 0.08, 0.11, s.accent);
      f.push().at(x, 0.94, z).rotX(Math.PI).pyramid(0, 0, 0, 0.11, 0.08, 0.11, s.accent).pop();
    }
  if (tier >= 4) {
    for (const x of [-0.26, 0.26])
      for (const z of [-0.26, 0.26]) g.pyramid(x, 0.78, z, 0.11, 0.3, 0.11, VIOLET);
    g.box(0, 0.66, 0, 0.5, 0.04, 0.5, SIGNAL.starlight);
    // The eye: a starlight lozenge with a dark pupil, on both faces the viewer can see.
    for (const turn of [0, Math.PI / 2]) {
      g.push().rotY(turn);
      g.quad(
        [-0.15, 0.94, 0.31],
        [0, 0.85, 0.31],
        [0.15, 0.94, 0.31],
        [0, 1.03, 0.31],
        SIGNAL.starlight,
        true,
      );
      g.box(0, 0.91, 0.3, 0.06, 0.06, 0.03, SIGNAL.ink);
      g.pop();
    }
  }
  if (power === 'active') {
    g.box(0, 0.1, 0, 0.5, 0.03, 0.5, SIGNAL.gold);
    g.box(0, 0.78, 0, 0.64, 0.03, 0.64, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(f, 1.58);
};
