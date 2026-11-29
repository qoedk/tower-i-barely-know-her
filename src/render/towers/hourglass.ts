import { SIGNAL } from '../color';
import type { Geo } from '../geo';
import { crown } from './parts';
import { stone, type TowerModel } from './types';

const GLASS = '#CFE8EF';
const GHOST = '#EDF8FB';
const SAND = '#E3C16F';

/** Two bulbs meeting at a neck, `h` tall in all, the bottom third of the lower bulb filled with sand. */
function glass(
  g: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  hex: string,
  sand: string | null,
  fullTop = false,
): void {
  const half = h / 2,
    fill = half * 0.45,
    rf = r - (r - 0.03) * 0.45;
  g.cyl(x, y, z, r, rf, fill, sand ?? hex, 6);
  g.cyl(x, y + fill, z, rf, 0.03, half - fill, hex, 6);
  g.cyl(x, y + half, z, 0.03, fullTop ? rf : r, fullTop ? half - fill : half, hex, 6);
  if (fullTop) g.cyl(x, y + h - fill, z, rf, r, fill, sand ?? hex, 6);
}

/** Frame holding an hourglass. Sand above and a finial, an orbiting after-image, a second glass, sand rising in starlight. */
export const hourglass: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.6, 0.1, 0.6, s.trim);
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) g.box(x, 0.1, z, 0.05, 0.8, 0.05, s.wall);
  glass(g, 0, 0.1, 0, 0.2, 0.8, GLASS, SAND, tier >= 1);
  g.box(0, 0.9, 0, 0.6, 0.08, 0.6, s.trim);
  let top = 0.98;
  // The after-image hovers beside the top of the frame and circles it.
  if (tier >= 2) glass(f, 0.22, 1.02, 0, 0.1, 0.4, GHOST, null);
  if (tier >= 3) {
    glass(g, 0, top, 0, 0.14, 0.44, GLASS, s.accent);
    for (const x of [-0.15, 0.15]) g.box(x, top, 0, 0.035, 0.44, 0.035, s.wall);
    g.box(0, top + 0.44, 0, 0.4, 0.06, 0.4, s.trim);
    top += 0.5;
  }
  if (tier >= 1) {
    g.pyramid(0, top, 0, 0.26, 0.12, 0.26, s.roof);
    g.box(0, top + 0.1, 0, 0.07, 0.07, 0.07, SAND);
    top += 0.17;
  }
  if (tier >= 4) {
    g.box(0, top, 0, 0.04, 0.34, 0.04, SIGNAL.starlight);
    g.disc(0, 0.52, 0, 0.33, SIGNAL.starlight, 10, 0.29);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      f.box(
        Math.cos(a) * 0.13,
        top + 0.04 + i * 0.1,
        Math.sin(a) * 0.13,
        0.06,
        0.06,
        0.06,
        SIGNAL.starlight,
        true,
      );
    }
    top += 0.34;
  }
  if (power === 'active') {
    g.box(0, 0.1, 0, 0.62, 0.03, 0.62, SIGNAL.gold);
    g.box(0, 0.87, 0, 0.63, 0.03, 0.63, SIGNAL.gold);
    g.box(0, 0.98, 0, 0.62, 0.03, 0.62, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, top + 0.22);
};
