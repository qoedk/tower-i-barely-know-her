import { z } from 'zod';
import { DEFAULT_SETTINGS, type Settings } from '../app/store';
import { ENDLESS, FAVOUR } from '../data/economy';
import { BONUS_IDS, BOOST_IDS, DIFFICULTIES, SPELL_IDS, TARGETING, TOWER_IDS, WORLD_IDS } from '../data/types';
import type { RunSnapshot } from '../sim/types';

/** Current profile save version. Bump it and append to MIGRATIONS (migrations.ts) when the shape changes. */
export const SAVE_VERSION = 2;
export const SETTINGS_VERSION = 1;
export const RUN_VERSION = 1;
export const SLOT_COUNT = 3;
export const NAME_MAX = 24;
/** Legacy profile exports have a generous allowance beyond a fully built stage. */
export const IMPORT_LIMIT_BYTES = 1024 * 1024;

const count = z.number().int().nonnegative();
const tally = z.number().nonnegative().default(0);
const World = z.enum(WORLD_IDS);
const Difficulty = z.enum(DIFFICULTIES);
const Tower = z.enum(TOWER_IDS);

// The snapshot shape belongs to the sim (a frozen contract). Loose objects let any field it carries pass
// through untouched, so a saved run comes back exactly as it went in.
const StageConfigSchema = z.looseObject({
  // A saved run may be on a bonus stage (v1.2). An older build that reads such a save drops the run and keeps the rest.
  world: z.enum([...WORLD_IDS, ...BONUS_IDS]), difficulty: Difficulty, seed: z.number(), boosts: z.partialRecord(z.enum(BOOST_IDS), z.number()),
  // A replay can carry its three chosen positions. Old runs derive them from their seed.
  eggSpots: z.array(count).length(3).optional(),
  towers: z.array(Tower), spells: z.array(z.enum(SPELL_IDS)), champion: z.boolean(), autoStart: z.boolean(), endless: z.boolean(),
});

const RunStatsSchema = z.looseObject({
  kills: z.number(), miniBossKills: z.number(), bossKills: z.number(), leaks: z.number(), coinsEarned: z.number(), wavesCleared: z.number(),
  towersBuilt: z.number(), towerTypes: z.array(Tower), powersActive: z.number(), powersAlwaysOn: z.number(), eggs: z.number(),
});

export const RunSnapshotSchema = z.looseObject({
  v: z.literal(RUN_VERSION), config: StageConfigSchema, tick: z.number(), rng: z.number(), waveIndex: count, coins: z.number(), lives: z.number(),
  favour: z.number(), championUsed: z.boolean(), secondWindUsed: z.boolean(), eggsFound: z.array(z.boolean()), stats: RunStatsSchema,
  nextId: z.number(),
  towers: z.array(z.looseObject({
    id: z.number(), def: Tower, x: z.number(), z: z.number(), tier: z.number(), power: z.enum(['active', 'alwaysOn']).nullable(),
    targeting: z.enum(TARGETING), powerCd: z.number(), spent: z.number(), autoCast: z.boolean(), dealt: z.number(),
    paid: z.array(z.number().nonnegative()).max(5).optional(), refundable: z.boolean().optional(),
  })),
});

/**
 * Outside files only. Copy the fields this build understands, including inside the checkpoint.
 * Local reads keep their original, more tolerant schema so they can rescue a damaged profile.
 */
export const ImportRunSchema = RunSnapshotSchema.strip().extend({
  config: StageConfigSchema.strip().extend({
    seed: z.number().int(),
    boosts: z.partialRecord(z.enum(BOOST_IDS), count.max(3)),
    towers: z.array(Tower).max(TOWER_IDS.length),
    spells: z.array(z.enum(SPELL_IDS)).max(SPELL_IDS.length),
  }),
  tick: count,
  rng: count.max(0xffffffff),
  // Even an endless wave must have finite enemy health.
  waveIndex: count.refine((wave) => Number.isFinite((1 + ENDLESS.healthGrowth) ** wave)),
  coins: count,
  lives: count.positive(),
  favour: z.number().min(0).max(FAVOUR.max),
  eggsFound: z.array(z.boolean()).length(3),
  stats: RunStatsSchema.strip().extend({
    kills: count, miniBossKills: count, bossKills: count, leaks: count, coinsEarned: count, wavesCleared: count,
    towersBuilt: count, towerTypes: z.array(Tower).max(TOWER_IDS.length), powersActive: count, powersAlwaysOn: count, eggs: count.max(3),
  }),
  towers: z.array(RunSnapshotSchema.shape.towers.element.strip().extend({
    x: z.number().int(), z: z.number().int(), powerCd: count, spent: count, dealt: z.number().nonnegative(),
  }).refine((tower) => !tower.paid || tower.paid.length === tower.tier + (tower.power ? 1 : 0))),
});

/**
 * What a run has already paid into the profile. A run reports its totals several times (every wave boundary,
 * the endless hand-over at wave 10, the end), so the profile is credited with the difference each time.
 */
const LedgerSchema = z.object({
  seed: z.number(), world: World, difficulty: Difficulty, purist: z.boolean().default(false),
  /** The stage-clear rewards (stars, unlocks, clear XP) have been given. */
  cleared: z.boolean().default(false),
  /** Rank and XP since the last results screen, for its "before and after". */
  rankStart: count.default(1), xp: tally,
  /** Egg indexes already rewarded this run. */
  eggs: z.array(count).default([]),
  /** Endless XP awards already given. */
  milestones: tally,
  kills: tally, miniBossKills: tally, bossKills: tally, wavesCleared: tally, coinsEarned: tally, leaks: tally, towersBuilt: tally, seconds: tally,
});
export type Ledger = z.infer<typeof LedgerSchema>;

const StarsSchema = z.object({
  easy: count.max(3).default(0), medium: count.max(3).default(0), hard: count.max(3).default(0),
});

export const StatsSchema = z.object({
  kills: tally, miniBossKills: tally, bossKills: tally, stagesWon: tally, stagesLost: tally, coinsEarned: tally, secondsPlayed: tally,
  leaks: tally, towersBuilt: tally, wavesCleared: tally, powersUsed: tally, spellsCast: tally, championsSummoned: tally, eggsFound: tally,
});
export type ProfileStats = z.infer<typeof StatsSchema>;

export const ProfileSchema = z.object({
  version: z.literal(SAVE_VERSION),
  name: z.string().max(NAME_MAX),
  /** ISO date and time the profile was created. */
  created: z.string(),
  xp: count,
  /** Best stars per world and difficulty. Super Easy never appears here. */
  stars: z.partialRecord(World, StarsSchema).default({}),
  /** Worlds won on Hard with boosts switched off. */
  purist: z.array(World).default([]),
  /** Worlds cleared on Easy or above, which is what unlocks things. */
  cleared: z.array(World).default([]),
  /** The Boost Shop loadout: id to rank owned. */
  boosts: z.partialRecord(z.enum(BOOST_IDS), count.max(3)).default({}),
  eggs: z.array(z.string()).default([]),
  /** Codex keys seen, such as 'tower.archer', 'enemy.greece.runner', 'boss.talos', 'world.egypt'. */
  codex: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
  /** Best endless wave reached per world. */
  endless: z.partialRecord(World, count).default({}),
  stats: StatsSchema.prefault({}),
  tutorialDone: z.boolean().default(false),
  /**
   * The Training Ground (v1.1): the ids of the lessons finished, and whether the first-play offer has been
   * answered. Added without a version bump: every field has a default, so a v2 save written before the field
   * existed loads as "nothing learned, not yet offered", and a v1.0 build reading a newer save drops the field
   * and keeps everything else. A value that does not parse is reset on its own, never at the profile's cost.
   */
  training: z.object({
    lessons: z.array(z.string()).default([]), offered: z.boolean().default(false),
    // v1.3: the optional parts of a tower's lesson, as `archer:2`. A save from before has none, and loses nothing.
    stars: z.array(z.string()).default([]).catch([]),
  }).catch({ lessons: [], offered: false, stars: [] }).prefault({}),
  /**
   * Bonus stages (v1.2), kept apart from everything the campaign counts: best stars per difficulty, the best
   * winning time in seconds per difficulty, whether it has been cleared and which of its curiosities were found.
   * Nothing here feeds `stars`, `cleared`, `eggs`, XP or any achievement. Added without a version bump, on the
   * same reasoning as `training`: defaults for an older save, dropped whole by an older build, reset by itself
   * if damaged.
   */
  bonus: z.partialRecord(z.enum(BONUS_IDS), z.object({
    stars: StarsSchema.prefault({}),
    best: z.object({ easy: z.number().positive().optional(), medium: z.number().positive().optional(), hard: z.number().positive().optional() }).prefault({}),
    cleared: z.boolean().default(false),
    eggs: z.array(z.string()).default([]),
  })).catch({}).prefault({}),
  last: z.object({ world: World, difficulty: Difficulty }).default({ world: 'greece', difficulty: 'medium' }),
  // A run that no longer parses is dropped on its own; it must not cost the player the whole profile.
  run: RunSnapshotSchema.nullable().catch(null),
  ledger: LedgerSchema.nullable().catch(null),
});
type ParsedProfile = z.infer<typeof ProfileSchema>;
export type Profile = Omit<ParsedProfile, 'run'> & { run: RunSnapshot | null };

const S = DEFAULT_SETTINGS;
const unit = (fallback: number) => z.number().min(0).max(1).catch(fallback);
/** Every field falls back to its default on its own, so one bad value never resets the rest. */
export const SettingsSchema: z.ZodType<Settings> = z.object({
  master: unit(S.master), music: unit(S.music), sfx: unit(S.sfx), muted: z.boolean().catch(S.muted),
  theatre: z.enum(['full', 'petals', 'minimal']).catch(S.theatre), reducedMotion: z.boolean().catch(S.reducedMotion),
  damageNumbers: z.boolean().catch(S.damageNumbers), autoStart: z.boolean().catch(S.autoStart), autoCast: z.boolean().catch(S.autoCast),
  quality: z.enum(['auto', 'low', 'medium', 'high']).catch(S.quality), colourBlind: z.boolean().catch(S.colourBlind),
  textSize: z.number().min(0.5).max(2).catch(S.textSize), captions: z.boolean().catch(S.captions), speed: z.number().min(1).max(3).catch(S.speed),
});

export const SettingsFileSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  /** The profile slot in use, so the game reopens where the player left it. */
  active: z.number().int().min(0).max(SLOT_COUNT - 1).nullable().catch(null),
  settings: SettingsSchema,
  /**
   * Present once the file has been written by a version in which auto-cast is on unless the player turns it off
   * (decision 34). A file without it has only ever held the old default, so `Meta` switches auto-cast on once.
   */
  autoCastRev: z.literal(1).optional().catch(undefined),
});
export type SettingsFile = z.infer<typeof SettingsFileSchema>;

export const ExportSchema = z.object({
  app: z.literal('tower-i-barely-know-her'),
  exported: z.string(),
  profile: z.unknown(),
  settings: z.unknown().optional(),
});

export function freshProfile(name: string, created: string): Profile {
  return ProfileSchema.parse({ version: SAVE_VERSION, name: name.trim().slice(0, NAME_MAX), created, xp: 0, run: null, ledger: null }) as Profile;
}
