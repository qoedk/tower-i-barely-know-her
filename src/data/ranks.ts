import type { DifficultyId, SpellId } from './types';

/** §12.3 rank curve. Going from rank n to n+1 costs `base + perRank × n` XP; everyone starts at rank 1. */
export const RANKS = {
  max: 30,
  base: 300,
  perRank: 150,
  /** Rank at which each spell and the Champion become available outside Super Easy. */
  spells: { gust: 2, fallingStar: 3, stillness: 7 } satisfies Record<SpellId, number>,
  champion: 5,
};

/** §12.3 XP sources, before the difficulty multiplier of §11.2. */
export const XP = {
  kill: 1,
  miniBoss: 40,
  boss: 100,
  wave: 20,
  /** Clearing a stage. Super Easy pays the Easy amount and is then quartered by its multiplier. */
  clear: { superEasy: 300, easy: 300, medium: 500, hard: 800 } satisfies Record<DifficultyId, number>,
  /** Added to the clear award for each world after Greece. */
  clearPerWorld: 0.1,
  star: 100,
  eggFirst: 250,
  eggRepeat: 25,
  endlessEvery: 5,
  endlessAward: 150,
};

/** §11.4 share of lives that must remain for the second and third star. */
export const STARS = { two: 0.5, three: 0.9, perDifficulty: 3 };

/** §10 a stage is ten waves; endless begins after them. */
export const STAGE_WAVES = 10;
