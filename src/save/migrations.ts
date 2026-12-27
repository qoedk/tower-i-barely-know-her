import { ProfileSchema, SAVE_VERSION, type Profile } from './schema';

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Ordered migrations. Entry n turns a version n save into version n + 1. They work on raw JSON and may be
 * sloppy about validation, because the schema checks the final result.
 */
export const MIGRATIONS: Record<number, (old: Raw) => Raw> = {
  /**
   * v1 → v2. Stars were a flat map keyed 'world.difficulty'; statistics had three short names; the tutorial
   * flag and last stage were loose top-level fields; Purist medals and the run ledger did not exist; and
   * worlds only entered the codex when opened, so cleared worlds are back-filled.
   */
  1: (old) => {
    // Only the player's own data keys belong in the migration tables.
    const stars: Record<string, Record<string, number>> = Object.create(null);
    if (isRaw(old.stars))
      for (const [key, value] of Object.entries(old.stars)) {
        const [world, difficulty] = key.split('.');
        if (!world || !difficulty) continue;
        (stars[world] ??= Object.create(null))[difficulty] = num(value);
      }
    const stats = isRaw(old.stats) ? old.stats : {};
    const cleared = Array.isArray(old.cleared) ? old.cleared.filter((w): w is string => typeof w === 'string') : [];
    const codex = Array.isArray(old.codex) ? old.codex.filter((k): k is string => typeof k === 'string') : [];
    for (const w of cleared) if (!codex.includes(`world.${w}`)) codex.push(`world.${w}`);
    return {
      version: 2, name: old.name, created: old.created, xp: old.xp, stars, purist: [], cleared, boosts: old.boosts, eggs: old.eggs, codex,
      achievements: old.achievements, endless: old.endless,
      stats: { kills: num(stats.kills), stagesWon: num(stats.wins), stagesLost: num(stats.losses), coinsEarned: num(stats.coins), secondsPlayed: num(stats.seconds) },
      tutorialDone: old.tutorial === true,
      last: { world: old.lastWorld ?? 'greece', difficulty: old.lastDifficulty ?? 'medium' },
      run: old.run ?? null, ledger: null,
    };
  },
};

/** Bring raw JSON up to the current version and validate it. Returns null for anything unusable; never throws. */
export function decodeProfile(raw: unknown): Profile | null {
  try {
    if (!isRaw(raw)) return null;
    let cur = raw;
    let version = num(cur.version);
    if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null;
    while (version < SAVE_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) return null;
      cur = step(cur);
      version = num(cur.version);
    }
    const parsed = ProfileSchema.safeParse(cur);
    return parsed.success ? (parsed.data as Profile) : null;
  } catch {
    return null;
  }
}
