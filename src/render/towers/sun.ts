import { SIGNAL } from '../color';
import { ACROSS, crown } from './parts';
import { stone, type TowerModel } from './types';

const BRASS = '#C9973B';
const GLASS = '#FFD27A';
const GLASS_PALE = '#FFF1C1';
const EMBER = '#F08A3C';

/** Tripod cradling a glass prism. Sharper facets, a second prism, a ring of embers, a great lens disc. */
export const sun: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.cyl(0, 0, 0, 0.3, 0.3, 0.07, s.trim, 8);
  for (let i = 0; i < 3; i++)
    g.push()
      .rotY((i * Math.PI * 2) / 3 + Math.PI / 6)
      .at(0.3, 0.05, 0)
      .rotZ(0.38)
      .box(0, 0, 0, 0.06, 0.74, 0.06, BRASS)
      .pop();
  g.cyl(0, 0.7, 0, 0.13, 0.17, 0.07, BRASS, 6);
  // The prism: two pyramids base to base, turning slowly.
  const y0 = 1.0,
    w = tier >= 1 ? 0.3 : 0.26,
    up = tier >= 1 ? 0.44 : 0.24;
  f.pyramid(0, y0, 0, w, up, w, GLASS);
  f.push().at(0, y0, 0).rotX(Math.PI).pyramid(0, 0, 0, w, 0.2, w, GLASS_PALE).pop();
  if (tier >= 1)
    for (let i = 0; i < 4; i++)
      f.push()
        .rotY((i * Math.PI) / 2 + ACROSS)
        .at(w * 0.62, y0, 0)
        .rotZ(-Math.PI / 2)
        .pyramid(0, 0, 0, 0.07, 0.14, 0.07, SIGNAL.starlight)
        .pop();
  if (tier >= 2) {
    g.push().rotY(ACROSS);
    g.box(0.22, 0.66, 0, 0.34, 0.05, 0.05, BRASS);
    g.box(0.36, 0.66, 0, 0.05, 0.16, 0.05, BRASS);
    g.pyramid(0.36, 0.9, 0, 0.15, 0.17, 0.15, GLASS);
    g.push().at(0.36, 0.9, 0).rotX(Math.PI).pyramid(0, 0, 0, 0.15, 0.09, 0.15, GLASS_PALE).pop();
    g.pop();
  }
  if (tier >= 3)
    for (let i = 0; i < 6; i++)
      g.push()
        .rotY((i * Math.PI) / 3)
        .box(0.34, 0, 0, 0.08, i % 2 ? 0.16 : 0.09, 0.08, i % 2 ? s.accent : EMBER)
        .pop();
  const lensY = y0 + up + 0.34;
  if (tier >= 4) {
    g.push().rotY(ACROSS);
    for (const side of [-1, 1]) g.box(side * 0.27, 0.72, 0, 0.04, lensY - 0.72, 0.04, BRASS);
    g.pop();
    // A disc on edge, turned to face the viewer.
    g.push()
      .at(0, lensY, 0)
      .rotY(ACROSS)
      .rotX(Math.PI / 2);
    g.cyl(0, -0.02, 0, 0.29, 0.29, 0.04, SIGNAL.starlight, 10);
    g.cyl(0, -0.035, 0, 0.21, 0.21, 0.07, GLASS_PALE, 10);
    g.pop();
  }
  if (power === 'active') {
    g.cyl(0, 0.07, 0, 0.32, 0.32, 0.03, SIGNAL.gold, 8);
    g.cyl(0, 0.77, 0, 0.19, 0.19, 0.03, SIGNAL.gold, 6);
  }
  if (power === 'alwaysOn') crown(g, tier >= 4 ? lensY + 0.4 : y0 + up + 0.15);
};
