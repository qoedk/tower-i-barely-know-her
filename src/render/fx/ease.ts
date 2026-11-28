/** Easing curves and small deterministic helpers shared by the effects. Motion is slow and eased (§5.4). */
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const outCubic = (u: number): number => 1 - (1 - u) ** 3;
export const outQuad = (u: number): number => 1 - (1 - u) * (1 - u);
export const inCubic = (u: number): number => u * u * u;
export const inQuad = (u: number): number => u * u;
export const smooth = (u: number): number => u * u * (3 - 2 * u);
/** Ease out past the target and settle back: `k` sets how far it overshoots (1.4 is about 7%). */
export const outBack = (u: number, k = 1.4): number => 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2;
/** Rises to 1 at the midpoint and returns to 0: a single calm pulse. */
export const bump = (u: number): number => Math.sin(clamp01(u) * Math.PI);
/** Stable pseudo-random 0..1 from two numbers, so a tile or an enemy always gets the same variation. */
export function hash2(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
