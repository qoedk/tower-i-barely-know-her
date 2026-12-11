/**
 * Frozen data contracts (Phase 1). Everything tunable is described by these shapes and lives in src/data.
 * Changing a shape here is a contract change and goes through the engine lead.
 */
import { z } from 'zod';

export const TOWER_IDS = ['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane'] as const;
export const WORLD_IDS = ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'] as const;
/* The campaign in order; a world's index is its tier. A world is playable once it is in `WORLD_LIST`. */
export const ROLES = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'] as const;
export const DIFFICULTIES = ['superEasy', 'easy', 'medium', 'hard'] as const;
export const ELEMENTS = ['frost', 'storm', 'sun', 'tide'] as const;
export const SPELL_IDS = ['gust', 'fallingStar', 'stillness'] as const;
export const TARGETING = ['first', 'last', 'strongest', 'weakest', 'nearest', 'fastest'] as const;
export const BOOST_IDS = [
  'deepPockets', 'bountyHunter', 'thickWalls', 'bargainBuilder', 'cleverHands', 'kindRefunds', 'keenSight',
  'quickDraw', 'heavyHitters', 'longWinter', 'shortFuse', 'favoured', 'treasureNose', 'secondWind',
] as const;

export type TowerId = (typeof TOWER_IDS)[number];
export type WorldId = (typeof WORLD_IDS)[number];
/**
 * The seven shores the game shipped with. The campaign goes on past them (decision 44: Mont-Saint-Michel and
 * after), but what was promised of "every world" before then still means these: the achievements that count
 * worlds, stars and curiosities are reckoned over the first seven, so nobody's goalposts moved.
 */
export const SEVEN_SHORES: readonly WorldId[] = WORLD_IDS.slice(0, 7);
/**
 * Stages that are not part of the campaign (v1.1: the Training Ground). They are deliberately NOT in `WORLD_IDS`,
 * so everything that walks the campaign (world map, unlock chain, balance tools, screenshots) still sees seven.
 */
export const PRACTICE_IDS = ['training'] as const;
export type PracticeId = (typeof PRACTICE_IDS)[number];
/**
 * Bonus stages (v1.2: the Impossible Stair). Full stages with waves, bosses, stars and a briefing, but outside the
 * campaign and its unlock chain: like the practice stages they are deliberately NOT in `WORLD_IDS`.
 */
export const BONUS_IDS = [
  'paradox',
  'ink',
  'rhodes',
  'ephesus',
  'olympia',
  'babylon',
  'alexandria',
  'halicarnassus',
] as const;
export type BonusId = (typeof BONUS_IDS)[number];
/** A stage with waves that can be won: a campaign world or a bonus stage. */
export type PlayId = WorldId | BonusId;
/** Anything a stage can be played on: a campaign world, a bonus stage or a practice stage. */
export type StageId = WorldId | PracticeId | BonusId;
export const TOUGHNESS = ['light', 'normal', 'tough'] as const;
export type Toughness = (typeof TOUGHNESS)[number];
export type Role = (typeof ROLES)[number];
export type UnitKind = Role | 'miniBoss' | 'boss';
export type DifficultyId = (typeof DIFFICULTIES)[number];
export type Element = (typeof ELEMENTS)[number];
export type DamageFamily = 'physical' | 'elemental' | 'arcane';
export type Defence = 'none' | 'armour' | 'ward';
export type PowerChoice = 'active' | 'alwaysOn';
export type SpellId = (typeof SPELL_IDS)[number];
export type TargetingMode = (typeof TARGETING)[number];
export type BoostId = (typeof BOOST_IDS)[number];

/** Free-form numeric stats read by a tower's behaviour module, e.g. damage, interval, range. */
const Stats = z.record(z.string(), z.number());
export type Stats = z.infer<typeof Stats>;

export const UpgradeDef = z.object({
  cost: z.number().int().positive(),
  /** Stats that this tier sets or overrides. Tier n stats = base merged with upgrades 1..n. */
  set: Stats,
});
export type UpgradeDef = z.infer<typeof UpgradeDef>;

export const PowerDef = z.object({
  cost: z.number().int().positive(),
  /** Seconds. Only meaningful for the ACTIVE power. */
  cooldown: z.number().nonnegative().default(0),
  /** 'none' fires at once, 'map' asks for any point, 'path' asks for a path tile. */
  aim: z.enum(['none', 'map', 'path']).default('none'),
  params: Stats,
});
export type PowerDef = z.infer<typeof PowerDef>;

export const TowerDef = z.object({
  id: z.enum(TOWER_IDS),
  family: z.enum(['physical', 'elemental', 'arcane', 'support']),
  element: z.enum(ELEMENTS).optional(),
  footprint: z.union([z.literal(1), z.literal(2)]),
  hitsAir: z.boolean(),
  cost: z.number().int().positive(),
  base: Stats,
  upgrades: z.tuple([UpgradeDef, UpgradeDef, UpgradeDef, UpgradeDef]),
  powers: z.object({ active: PowerDef, alwaysOn: PowerDef }),
  /**
   * The water form (optional: added after the contract froze, decision 39). A tower that has one may be placed on
   * open water, where it is the same tower in every other respect (slot, prices, tiers, powers) with these stats
   * laid over its own: `base` over the base stats, and `upgrades[n]` over what tier n + 1 sets.
   */
  water: z.object({ base: Stats, upgrades: z.tuple([Stats, Stats, Stats, Stats]) }).optional(),
});
export type TowerDef = z.infer<typeof TowerDef>;

export const EnemyDef = z.object({
  health: z.number().positive(),
  speed: z.number().positive(),
  defence: z.enum(['none', 'armour', 'ward']),
  bounty: z.number().nonnegative(),
  lifeCost: z.number().nonnegative(),
  /** Fraction by which knockback, rewind, freeze and stun are reduced. */
  controlResist: z.number().min(0).max(1),
  flying: z.boolean(),
});
export type EnemyDef = z.infer<typeof EnemyDef>;

/** One scripted boss ability. `type` selects an implementation in src/sim/abilities. */
export const AbilityDef = z.object({
  type: z.string(),
  /** Seconds between uses; omitted for passive or health-triggered abilities. */
  every: z.number().positive().optional(),
  /** Seconds of visible wind-up before the effect lands (at least 1 for anything active, §8.3). */
  telegraph: z.number().nonnegative().default(0),
  /** Health fractions that trigger the ability once each, e.g. [0.6, 0.3]. */
  atHp: z.array(z.number()).optional(),
  params: Stats.default({}),
});
export type AbilityDef = z.infer<typeof AbilityDef>;

export const BossDef = z.object({
  id: z.string(),
  defence: z.enum(['none', 'armour', 'ward']),
  /** Multipliers on the mini-boss or boss baseline of §8.1. */
  healthMul: z.number().positive().default(1),
  speedMul: z.number().positive().default(1),
  immuneFrost: z.boolean().default(false),
  immuneKnockback: z.boolean().default(false),
  abilities: z.array(AbilityDef),
});
export type BossDef = z.infer<typeof BossDef>;

export const WaveGroup = z.object({
  unit: z.enum([...ROLES, 'miniBoss', 'boss']),
  count: z.number().int().positive(),
  /** Seconds between spawns; omit for the role default of §10.2. */
  spacing: z.number().positive().optional(),
  /** Seconds from wave start to the first spawn of this group. */
  delay: z.number().nonnegative().default(0),
  /** Route name; omit for the map's first route. */
  route: z.string().optional(),
});
export type WaveGroup = z.infer<typeof WaveGroup>;
export const WaveDef = z.object({ groups: z.array(WaveGroup).min(1) });
export type WaveDef = z.infer<typeof WaveDef>;

export const SceneryItem = z.object({
  /** Builder name understood by that world's WorldBuilder, e.g. 'colonnade', 'olive'. */
  type: z.string(),
  x: z.number(),
  z: z.number(),
  rot: z.number().default(0),
  scale: z.number().default(1),
  /** Free parameter for the builder (length, variant, …). */
  n: z.number().optional(),
});
export type SceneryItem = z.infer<typeof SceneryItem>;

/**
 * Terrain legend, one char per tile: 'P' path, '.' build, 'H' high build (+15% range), '~' water,
 * '#' blocked (cliff/rock), 's' scenery ground, 'E' entrance, 'M' monument, ' ' void (no island here).
 * Elevation legend: '0'..'8' in half-unit steps, ' ' for void.
 * Routes are ordered lists of [x, z] corner tiles from an entrance to the monument; every tile on the
 * straight segments between corners must be P, E or M, except the deck tiles of a bridge. A route may visit
 * a tile twice (a loop): on the level, or over and under by a bridge. See .claude/rules/worlds-and-maps.md.
 */
export const BridgeDef = z.object({
  /**
   * The two end tiles, in the same row or column with at least one tile between them. Both are path tiles;
   * the tiles between them keep whatever terrain they have and the path is carried over them on a deck at
   * the ends' height (sloping evenly if the ends differ). A route that steps from one end towards the other
   * always takes the bridge.
   */
  from: z.tuple([z.number().int(), z.number().int()]),
  to: z.tuple([z.number().int(), z.number().int()]),
  /** Free hint for the world's bridge builder (WorldArt.bridge), e.g. 'rope'. */
  style: z.string().optional(),
});
export type BridgeDef = z.infer<typeof BridgeDef>;

/**
 * A one-way jump in a route (optional, v1.2). A route takes it where two consecutive corners are `from` then `to`;
 * the step is one tile long like any other, so a route's length is still its tile count.
 * - `door` (the default): the walker goes in at `from` over the first half of the step and comes out of the twin at
 *   `to` over the second half. Both ends are plain path tiles; the frames are the world's scenery.
 * - `seam`: the two ends are a tile apart on screen though not on the plan, because `to` lies on the camera's
 *   diagonal below `from` (x, y and z all less by the same amount, plus one tile's step). Walkers step across with
 *   no visible jump: the endless stair. See .claude/rules/worlds-and-maps.md.
 * Ranges stay 2D: a walker is at `from` for the first half of the step and at `to` for the second.
 */
export const PortalDef = z.object({
  from: z.tuple([z.number().int(), z.number().int()]),
  to: z.tuple([z.number().int(), z.number().int()]),
  kind: z.enum(['door', 'seam']).default('door'),
  /** Which pair this is, as a mark the art draws on both frames (never colour alone), e.g. 'sun'. */
  mark: z.string().optional(),
});
export type PortalDef = z.infer<typeof PortalDef>;

export const MapDef = z.object({
  terrain: z.array(z.string()).min(12).max(16),
  elevation: z.array(z.string()),
  routes: z.record(z.string(), z.array(z.tuple([z.number().int(), z.number().int()])).min(2)),
  /** Air routes: [x, z] control points for a gentle curve that ignores terrain. Keyed like ground routes. */
  airRoutes: z.record(z.string(), z.array(z.tuple([z.number(), z.number()])).min(2)),
  /** Optional layer, same size as terrain: 't' marks tide tiles (Kanagawa). */
  tide: z.array(z.string()).optional(),
  scenery: z.array(SceneryItem),
  /** Raised stretches of path that cross over other tiles. Optional: a map without any is flat-routed. */
  bridges: z.array(BridgeDef).optional(),
  /** Doors and seams: one-way jumps a route may take. Optional: a map without any is walked tile to tile. */
  portals: z.array(PortalDef).optional(),
  /**
   * Water tiles the world's art fills with a rock (optional: added after the contract froze, decision 39). The art
   * draws one on each, and nothing floats there. A map without any has an open sea.
   */
  reefs: z.array(z.tuple([z.number().int(), z.number().int()])).optional(),
  /** Reserved for the shifting-architecture backlog item (§23). Unused in v1. */
  shiftSite: z.object({ x: z.number(), z: z.number(), kind: z.string(), note: z.string() }),
});
export type MapDef = z.infer<typeof MapDef>;

export const EggDef = z.object({
  id: z.string(),
  /** Two or three authored hiding spots in world units; the run seed picks one. */
  spots: z.array(z.object({ x: z.number(), y: z.number(), z: z.number() })).min(2).max(3),
  /** Seconds visible / seconds hidden for eggs that only show at certain moments; omit if always there. */
  cycle: z.tuple([z.number(), z.number()]).optional(),
});
export type EggDef = z.infer<typeof EggDef>;

export const Palette = z.object({
  /** Up to seven named world colours as hex; `sky` is two or three gradient stops, top first. */
  colors: z.record(z.string(), z.string()),
  sky: z.array(z.string()).min(2).max(3),
  ground: z.string(),
  path: z.string(),
  high: z.string(),
  cliff: z.string(),
  water: z.string(),
  waterDeep: z.string(),
  accent: z.string(),
  /** Enemy body tones for this world's skins. */
  enemy: z.string(),
  enemyTrim: z.string(),
});
export type Palette = z.infer<typeof Palette>;

export const WorldDef = z.object({
  id: z.enum(WORLD_IDS),
  palette: Palette,
  map: MapDef,
  /** Skin ids per role; names and codex text live in i18n under enemy.<world>.<role>. */
  miniBoss: BossDef,
  boss: BossDef,
  shrugsOff: z.enum(ELEMENTS).optional(),
  fears: z.enum(ELEMENTS).optional(),
  music: z.object({ key: z.string(), scale: z.array(z.number()), bpm: z.number() }),
  eggs: z.tuple([EggDef, EggDef, EggDef]),
  unlocks: z.array(z.enum(TOWER_IDS)),
  waves: z.array(WaveDef).length(10),
  /** Stage event id implemented in src/sim/stageEvents (only Kanagawa has one in v1). */
  stageEvent: z.string().optional(),
});
export type WorldDef = z.infer<typeof WorldDef>;

/**
 * What the simulation and the renderer need of a stage's world. Every `WorldDef` is one; a practice stage is one
 * with its own id, no bosses, no curiosities and no scripted waves (its enemies come from `PRACTICE.march`).
 */
export type StageWorld = Omit<WorldDef, 'id' | 'miniBoss' | 'boss' | 'eggs' | 'waves'> & {
  id: StageId; miniBoss?: BossDef; boss?: BossDef; eggs: EggDef[]; waves: WaveDef[];
};

/** A bonus stage's world: everything a campaign world has, under its own id. */
export const BonusWorldDef = WorldDef.extend({ id: z.enum(BONUS_IDS) });
export type BonusWorldDef = z.infer<typeof BonusWorldDef>;

export interface DifficultyDef {
  startCoins: number; income: number; price: number; lives: number; enemyHealth: number; bossHealth: number;
  enemySpeed: number; sellRate: number; cooldownMul: number; buildWhilePaused: boolean;
  /**
   * Health multiplier for the wave 5 mini-boss where it differs from `bossHealth` (optional: added after the
   * contract froze). A mini-boss arrives while the defence is still small, so it is tuned apart from the boss.
   */
  miniBossHealth?: number;
  /** Lives lost when a boss reaches Her; null means instant defeat. */
  bossLeakLives: number | null; allUnlocked: boolean; stars: boolean; xpMul: number; devPanel: boolean;
}

export interface BoostDef { id: BoostId; costs: number[]; values: number[] }
