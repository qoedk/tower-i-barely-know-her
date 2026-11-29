import type { Palette, PowerChoice } from '../../data/types';
import type { Geo } from '../geo';

/**
 * Builds one tower at one tier. Local space: base centred on the origin at y = 0; a 1×1 tower stays within
 * ±0.4 on x and z, a 2×2 within ±0.85. `body` is static. `float` holds the part that bobs and turns slowly
 * (shard, orb, glyph cube); leave it empty if nothing floats. Tiers 0..4 must each change the silhouette (§5.6).
 * Gold trim (ACTIVE) and the starlight crown (ALWAYS ON) are added here; rings, halos and motes are generic.
 */
export interface TowerModelCtx {
  body: Geo;
  float: Geo;
  tier: number;
  power: PowerChoice | null;
  pal: Palette;
  /** Leave out the parts the view moves by itself (a Water wheel's paddles, decision 39). Unset for a ghost. */
  bare?: boolean;
}
export type TowerModel = (ctx: TowerModelCtx) => void;

/** Neutral stone tones for a tower in this world's palette. */
export function stone(pal: Palette): { wall: string; trim: string; roof: string; accent: string } {
  return { wall: pal.high, trim: pal.cliff, roof: pal.accent, accent: pal.accent };
}
