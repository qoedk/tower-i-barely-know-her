import type { WorldId } from './types';

/**
 * The per-world tuning knobs, all in one place (decision 17). Every value is a multiplier on top of the general
 * rules, so 1 means "exactly what the rules give":
 *
 * - `startCoins`, `bounty`, `waveBonus`: on the world's coin sources, after `WORLD_ECONOMY` in economy.ts has
 *   scaled them to the world.
 * - `enemyHealth`: on the five roles, after §8.2's 22% a world and the per-wave ramp.
 * - `miniBossHealth`, `bossHealth`: on the wave 5 and wave 10 bosses, after §8.2 and the difficulty. These carry
 *   the balance pass: a `BossDef.healthMul` in a world file stays at 1 unless a boss is special by design.
 *
 * Re-tune after a map or tower change with `npx tsx tools/balance/tune.ts --world <id>` (it prints the two boss
 * values to put here), and check with `npm run balance -- --world <id> --bot competent,naive --leaks`.
 */
export interface WorldBalance {
  startCoins: number; bounty: number; waveBonus: number; enemyHealth: number; miniBossHealth: number; bossHealth: number;
}

export const WORLD_BALANCE: Record<WorldId, WorldBalance> = {
  greece: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 1.07, bossHealth: 1.2 },
  egypt: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 2.15, bossHealth: 2.8 },
  aztec: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 1.57, bossHealth: 0.75 },
  norse: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 3.46, bossHealth: 1.83 },
  china: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 1.82, bossHealth: 1.55 },
  japan: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 1.62, bossHealth: 1.89 },
  kanagawa: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, miniBossHealth: 3.4, bossHealth: 2.65 },
};
