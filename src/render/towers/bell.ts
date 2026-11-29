import { SIGNAL } from '../color';
import { ACROSS, crown, pennant } from './parts';
import { stone, type TowerModel } from './types';

const BRONZE = '#B5832E';
const BRONZE_BRIGHT = '#E0A93F';

/** Belfry with one bell. Burnished bigger bell, offering bowl, three small bells, a great swinging bell with sound rings. */
export const bell: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.62, 0.12, 0.62, s.trim);
  g.box(0, 0.12, 0, 0.44, 0.5, 0.44, s.wall);
  g.box(0, 0.62, 0, 0.52, 0.06, 0.52, s.trim);
  const by = 0.68,
    ph = tier >= 4 ? 0.7 : 0.5,
    eave = by + ph;
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) g.box(x, by, z, 0.08, ph, 0.08, s.wall);
  g.box(0, eave, 0, 0.54, 0.05, 0.54, s.trim);
  g.pyramid(0, eave + 0.05, 0, 0.56, 0.3, 0.56, s.roof);
  const apex = eave + 0.35;
  const hang = (r: number, h: number, hex: string) => {
    g.cyl(0, -h, 0, r, r * 0.45, h, hex, 8);
    g.cyl(0, -h - 0.03, 0, r * 1.12, r * 1.12, 0.03, hex, 8);
    g.box(0, -h - 0.09, 0, 0.05, 0.07, 0.05, s.trim);
  };
  g.push().at(0, eave - 0.03, 0);
  if (tier >= 4) {
    // Caught mid-swing, across the view.
    g.rotY(ACROSS).rotZ(0.5);
    hang(0.25, 0.36, BRONZE_BRIGHT);
  } else if (tier >= 1) hang(0.18, 0.3, BRONZE_BRIGHT);
  else hang(0.11, 0.2, BRONZE);
  g.pop();
  if (tier >= 2) {
    g.box(0, 0, 0.35, 0.26, 0.1, 0.1, s.trim);
    g.cyl(0, 0.1, 0.33, 0.04, 0.07, 0.06, BRONZE, 6);
    g.cyl(0, 0.16, 0.33, 0.055, 0.055, 0.025, SIGNAL.gold, 6);
  }
  if (tier >= 3) {
    for (const [x, z] of [
      [0.28, 0.28],
      [-0.28, 0.28],
      [0.28, -0.28],
    ] as const) {
      g.box(x, eave - 0.06, z, 0.02, 0.06, 0.02, s.trim);
      g.cyl(x, eave - 0.17, z, 0.065, 0.03, 0.11, BRONZE_BRIGHT, 6);
    }
    pennant(g, 0, apex - 0.04, 0, 0.36, s.accent, s.trim);
  }
  if (tier >= 4) {
    g.disc(0, by + 0.1, 0, 0.4, SIGNAL.starlight, 12, 0.36);
    g.disc(0, by + 0.34, 0, 0.36, SIGNAL.starlight, 12, 0.33);
  }
  if (power === 'active') {
    g.box(0, 0.12, 0, 0.48, 0.035, 0.48, SIGNAL.gold);
    g.box(0, 0.65, 0, 0.55, 0.03, 0.55, SIGNAL.gold);
    g.box(0, eave + 0.03, 0, 0.57, 0.03, 0.57, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, apex + (tier >= 3 ? 0.42 : 0.1));
};
