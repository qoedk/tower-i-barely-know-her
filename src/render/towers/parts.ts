import { SIGNAL } from '../color';
import type { Geo } from '../geo';

/** Screen-right in local space: turning a part by this much lays its x axis across the view. */
export const ACROSS = Math.PI / 4;

/** A triangle visible from both sides (flags, wings, paper). */
export function tri2(g: Geo, a: number[], b: number[], c: number[], hex: string): void {
  g.tri(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!, hex);
  g.tri(a[0]!, a[1]!, a[2]!, c[0]!, c[1]!, c[2]!, b[0]!, b[1]!, b[2]!, hex);
}

/** A thin pole with a triangular pennant flying towards +x. `y` is the foot of the pole. */
export function pennant(
  g: Geo,
  x: number,
  y: number,
  z: number,
  h: number,
  hex: string,
  poleHex: string,
): void {
  g.box(x, y, z, 0.025, h, 0.025, poleHex);
  tri2(g, [x + 0.01, y + h, z], [x + 0.01, y + h - 0.16, z], [x + 0.28, y + h - 0.08, z], hex);
}

/** The starlight crown every ALWAYS-ON tower wears at its highest point: a six-pointed star, cheap in triangles. */
export function crown(g: Geo, y: number, r = 0.07): void {
  const hex = SIGNAL.starlight;
  g.pyramid(0, y, 0, r * 1.4, r * 2.2, r * 1.4, hex);
  g.push()
    .at(0, y, 0)
    .rotX(Math.PI)
    .pyramid(0, 0, 0, r * 1.4, r * 1.6, r * 1.4, hex)
    .pop();
  for (let i = 0; i < 4; i++)
    g.push()
      .rotY((i * Math.PI) / 2 + ACROSS)
      .at(r * 0.5, y, 0)
      .rotZ(-Math.PI / 2)
      .pyramid(0, 0, 0, r, r * 2, r, hex)
      .pop();
}
