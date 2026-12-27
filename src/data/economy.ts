import { WORLD_BALANCE, stageBalance } from './balance';
import { worldGrowth } from './enemies';
import { WORLD_IDS, type BoostDef, type BoostId, type DifficultyDef, type SpellId, type StageId } from './types';

/** §6.2, §11.1 stage flow and coin constants. */
export const ECONOMY = {
  // Owner principle (decision 17): income is generous. The brief's 40 + 10 per wave became 60 + 20.
  waveBonusBase: 60,
  waveBonusPerWave: 20,
  sendEarlyCoinsPerSecond: 3,
  countdownSeconds: 5,
  intermissionSeconds: 8,
  eggCoins: 75,
  eggCoinsPerWorld: 0.1,
  eggFavour: 15,
  eggHintSeconds: 5 * 60,
  bellMaxPaying: 3,
  highGroundRange: 0.15,
  /** Owner request: every upgrade tier, even the early ones, also extends range a little (about 12% at tier 4). */
  rangePerTier: 0.03,
  tideBesideWater: 0.15,
  /**
   * Owner request (decision 35): a tower can be taken down one step, and half of what that step cost comes back.
   * The same share comes back for giving up a superpower, which reopens the fork.
   */
  downgradeRefund: 0.5,
};

/**
 * Coins keep pace with the worlds (decision 17). Enemy health compounds by 22% a world (§8.2) and counts by 12%
 * (§10.2) while tower prices never move, so every source of coins compounds too, each factor from Greece (index 0):
 * the starting purse, the bounty on a kill, and everything paid when a wave is cleared (the wave bonus and the
 * Bell Tower's takings). The bounty rate replaces the brief's flat +10% a world. Past Venice both slow to
 * `WORLD_SCALING.after` a world (decision 57).
 */
export const WORLD_ECONOMY = { startCoins: 1.22, bounty: 1.22, waveBonus: 1.22, startCoinsRoundTo: 5 };

/**
 * Multiplier on one of the coin sources in the world at `worldIndex` (0 is Greece): the compounding rule times
 * that world's own knob in `WORLD_BALANCE`.
 */
export function coinScale(source: 'startCoins' | 'bounty' | 'waveBonus', worldIndex: number, stage?: StageId): number {
  // A stage outside the campaign shares a campaign position (its tier) but not that world's knobs, so it is named.
  const knob = stage ? (stageBalance(stage)?.[source] ?? 1) : WORLD_IDS[worldIndex] ? WORLD_BALANCE[WORLD_IDS[worldIndex]][source] : 1;
  return worldGrowth(worldIndex, WORLD_ECONOMY[source]) * knob;
}

/** Coins a stage opens with, before the Deep Pockets boost: the difficulty's purse scaled to the world. */
export function startCoins(diff: DifficultyDef, worldIndex: number, stage?: StageId): number {
  const step = WORLD_ECONOMY.startCoinsRoundTo;
  return Math.round((diff.startCoins * coinScale('startCoins', worldIndex, stage)) / step) * step;
}

/** §6.5 family-against-defence multipliers. */
export const DAMAGE_TABLE = {
  physical: { none: 1, armour: 0.5, ward: 1.5 },
  elemental: { none: 1, armour: 1, ward: 1 },
  arcane: { none: 1, armour: 1.5, ward: 0.5 },
} as const;

/** §6.6 and §6.7 status constants. */
export const STATUS = {
  slowCap: 0.75,
  slowCapBoss: 0.5,
  brittle: 1.5,
  soakedStorm: 1.5,
  marked: 1.15,
  refreezeWindow: 6,
  refreezeFactor: 0.5,
  resisted: 0.6,
  feared: 1.4,
  shockStun: 0.4,
};

/** §12.4 Favour. */
export const FAVOUR = {
  max: 100, perKill: 1, perBrute: 5, perMiniBoss: 20, perWave: 5, perEgg: 15,
  spells: {
    gust: { cost: 25, radius: 2.5, knockback: 2 },
    fallingStar: { cost: 50, radius: 1.8, damage: 350 },
    stillness: { cost: 60, freeze: 3, bossSlow: 0.5 },
  } satisfies Record<SpellId, Record<string, number>>,
  champion: { cost: 100, duration: 25, damage: 120, splash: 1.2, interval: 0.8, blocks: 3, bossSlow: 0.4, speed: 0.9 },
};

/** §12.2 Boost Shop. `values` are fractions (0.1 = 10%) or flat amounts for thickWalls. */
export const BOOSTS: Record<BoostId, BoostDef> = {
  deepPockets: { id: 'deepPockets', costs: [1, 2, 3], values: [0.1, 0.2, 0.3] },
  bountyHunter: { id: 'bountyHunter', costs: [1, 2, 3], values: [0.05, 0.1, 0.15] },
  thickWalls: { id: 'thickWalls', costs: [1, 2, 3], values: [2, 4, 6] },
  bargainBuilder: { id: 'bargainBuilder', costs: [1, 2, 3], values: [0.03, 0.06, 0.09] },
  cleverHands: { id: 'cleverHands', costs: [1, 2, 3], values: [0.04, 0.08, 0.12] },
  kindRefunds: { id: 'kindRefunds', costs: [1, 2, 3], values: [0.05, 0.1, 0.15] },
  keenSight: { id: 'keenSight', costs: [1, 2, 3], values: [0.03, 0.06, 0.09] },
  quickDraw: { id: 'quickDraw', costs: [1, 2, 3], values: [0.03, 0.06, 0.09] },
  heavyHitters: { id: 'heavyHitters', costs: [1, 2, 3], values: [0.04, 0.08, 0.12] },
  longWinter: { id: 'longWinter', costs: [1, 2, 3], values: [0.1, 0.2, 0.3] },
  shortFuse: { id: 'shortFuse', costs: [1, 2, 3], values: [0.05, 0.1, 0.15] },
  favoured: { id: 'favoured', costs: [1, 2, 3], values: [0.1, 0.2, 0.3] },
  treasureNose: { id: 'treasureNose', costs: [1, 2, 3], values: [0.25, 0.5, 1] },
  secondWind: { id: 'secondWind', costs: [5], values: [1] },
};

/** §10.3 endless mode. */
export const ENDLESS = { healthGrowth: 0.08, miniBossEvery: 5, bossEvery: 10 };
