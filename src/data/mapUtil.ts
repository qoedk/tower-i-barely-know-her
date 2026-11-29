/** Helper for map files: one elevation level per row, with per-terrain-char offsets or absolute levels. */
export function makeElevation(
  terrain: string[],
  rowLevels: number[],
  rules: Record<string, { add?: number; set?: number }> = {},
  overrides: Record<string, number> = {},
): string[] {
  return terrain.map((row, z) =>
    [...row]
      .map((ch, x) => {
        if (ch === ' ') return ' ';
        const o = overrides[`${x},${z}`];
        if (o !== undefined) return String(o);
        const rule = rules[ch];
        const base = rowLevels[z] ?? 0;
        return String(Math.max(0, Math.min(8, rule?.set ?? base + (rule?.add ?? 0))));
      })
      .join(''),
  );
}

/**
 * Scenery and water forms (decision 39). A prop that stands in the water keeps towers off its tile: nothing floats
 * through a moored boat or a rock. `soft` props are the ones a hull may share a tile with (leaves and shoots on the
 * surface); `reach` widens the claim of a prop longer than a tile, in tiles from its anchor, before its own scale.
 */
export const AFLOAT = {
  soft: ['lilies', 'lily', 'lotus', 'reeds', 'sprouts', 'floes'],
  // The Norse tarn is frozen over (its ice is one prop, three tiles square): nothing floats on ice.
  reach: { longship: 2.2, tarnIce: 1.6, pier: 1.2, sampan: 1, aqueduct: 1.5, jetty: 1.2, tribar: 1.2, loopCanal: 1.2, wallStair: 1.2, waterfall: 1 } as Record<string, number>,
} as const;
