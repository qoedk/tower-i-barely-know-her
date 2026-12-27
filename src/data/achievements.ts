import type { StageResult } from '../app/store';
import type { Profile } from '../save/schema';
import { BOOSTS } from './economy';
import { SEVEN_SHORES, TOWER_IDS } from './types';
import { WORLDS } from './worlds';

/** What an achievement may look at. Everything is plain data, so the predicates stay pure. */
export interface AchievementCtx {
  /** The stage that has just ended, or null when checked outside a stage (the shop, for instance). */
  result: StageResult | null;
  /** The profile after the result has been applied. */
  profile: Profile;
  /** Stars this result earned (0 on Super Easy or a defeat). */
  stars: number;
  /** The run was played on Hard with boosts switched off. */
  purist: boolean;
  /** Super Easy: nothing that depends on winning counts there (§11.3). */
  sandbox: boolean;
  /** Current rank. */
  rank: number;
  starsEarned: number;
  starsSpent: number;
}

export interface AchievementDef { id: string; test: (c: AchievementCtx) => boolean }

/** §12.5 thresholds. */
export const ACHIEVEMENT = {
  fewTypes: 3,
  curiosities: SEVEN_SHORES.length * 3,
  endlessFirst: 15,
  endlessDeep: 30,
  kills: 1000,
  rankMid: 10,
  rankTop: 30,
  /** A "full" loadout: every star spent, with at least this many to spend. */
  loadoutStars: 21,
  allStars: SEVEN_SHORES.length * 9,
};

const won = (c: AchievementCtx): c is AchievementCtx & { result: StageResult } => !!c.result && c.result.won && !c.sandbox;
const real = (c: AchievementCtx): c is AchievementCtx & { result: StageResult } => !!c.result && !c.sandbox;
const everyWorld = (list: readonly string[]): boolean => SEVEN_SHORES.every((w) => list.includes(w));

/** Names and descriptions live in strings under `achievement.<id>`. Order is the display order. */
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'firstClear', test: (c) => c.profile.cleared.length >= 1 },
  { id: 'hardClear', test: (c) => won(c) && c.result.difficulty === 'hard' },
  { id: 'allWorlds', test: (c) => everyWorld(c.profile.cleared) },
  { id: 'noLeak', test: (c) => won(c) && c.result.stats.leaks === 0 },
  { id: 'lastLife', test: (c) => won(c) && c.result.lives === 1 },
  { id: 'threeStars', test: (c) => c.stars === 3 },
  { id: 'threeTypes', test: (c) => won(c) && c.result.stats.towerTypes.length >= 1 && c.result.stats.towerTypes.length <= ACHIEVEMENT.fewTypes },
  { id: 'everyTower', test: (c) => won(c) && c.result.stats.towerTypes.length >= TOWER_IDS.length },
  { id: 'firstPower', test: (c) => real(c) && c.result.stats.powersActive + c.result.stats.powersAlwaysOn >= 1 },
  { id: 'bothPowers', test: (c) => real(c) && c.result.stats.powersActive >= 1 && c.result.stats.powersAlwaysOn >= 1 },
  // Curiosities count wherever they are found, Super Easy included (§11.3).
  { id: 'firstCuriosity', test: (c) => c.profile.eggs.length >= 1 },
  { id: 'allCuriosities', test: (c) => SEVEN_SHORES.every((w) => WORLDS[w]?.eggs.every((egg) => c.profile.eggs.includes(egg.id))) },
  { id: 'purist', test: (c) => won(c) && c.purist && c.result.difficulty === 'hard' },
  { id: 'puristAll', test: (c) => everyWorld(c.profile.purist) },
  { id: 'endless15', test: (c) => Object.values(c.profile.endless).some((w) => (w ?? 0) >= ACHIEVEMENT.endlessFirst) },
  { id: 'endless30', test: (c) => Object.values(c.profile.endless).some((w) => (w ?? 0) >= ACHIEVEMENT.endlessDeep) },
  { id: 'everyDifficulty', test: (c) => SEVEN_SHORES.every((w) => { const s = c.profile.stars[w]; return !!s && s.easy > 0 && s.medium > 0 && s.hard > 0; }) },
  { id: 'allStars', test: (c) => SEVEN_SHORES.every((w) => {
    const stars = c.profile.stars[w];
    return stars?.easy === 3 && stars.medium === 3 && stars.hard === 3;
  }) },
  { id: 'fullLoadout', test: (c) => c.starsEarned >= ACHIEVEMENT.loadoutStars && c.starsSpent === c.starsEarned },
  { id: 'secondWind', test: (c) => (c.profile.boosts.secondWind ?? 0) >= BOOSTS.secondWind.costs.length },
  { id: 'kills1000', test: (c) => c.profile.stats.kills >= ACHIEVEMENT.kills },
  { id: 'rank10', test: (c) => c.rank >= ACHIEVEMENT.rankMid },
  { id: 'rank30', test: (c) => c.rank >= ACHIEVEMENT.rankTop },
];
