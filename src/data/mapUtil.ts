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
