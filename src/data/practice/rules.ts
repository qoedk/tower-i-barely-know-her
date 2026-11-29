import type { Role, Toughness } from '../types';

/**
 * The rules of a practice stage, all in one place.
 *
 * - `difficulty`: whose prices, speeds and cooldowns apply. Medium, so every number is the one on the tower's card.
 * - `coins`: the purse is topped back up to this before every command, so nothing is ever unaffordable.
 * - `toughness`: health multiplier on the marching enemies (their base health is Greece's on wave 1, §8.1).
 * - `march`: the endless parade. The enabled roles take turns in `ROLE_ORDER`; each turn sends `count` of that
 *   role `spacing` seconds apart, then the road is left empty for `gap` seconds before the next role starts.
 *   `firstAfter` is the wait before the first group, and after the player changes what marches.
 * - `boss`: a boss sent on request (v1.3). `health` multiplies the §8.1 baseline on top of the toughness, one
 *   knob per class; 1 means the number on the boss's card is Greece's on Medium.
 */
export const PRACTICE: {
  difficulty: 'medium'; coins: number; toughness: Record<Toughness, number>;
  march: { firstAfter: number; gap: number; groups: Record<Role, { count: number; spacing: number }> };
  boss: { health: { miniBoss: number; boss: number } };
} = {
  difficulty: 'medium',
  coins: 99999,
  toughness: { light: 0.5, normal: 1, tough: 3 },
  march: {
    firstAfter: 1,
    gap: 3.5,
    groups: {
      runner: { count: 4, spacing: 0.9 },
      soldier: { count: 3, spacing: 1.3 },
      shieldbearer: { count: 2, spacing: 2 },
      flyer: { count: 3, spacing: 1.3 },
      brute: { count: 1, spacing: 4 },
    },
  },
  boss: { health: { miniBoss: 1, boss: 1 } },
};
