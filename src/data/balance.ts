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
  startCoins: number; bounty: number; waveBonus: number; enemyHealth: number; lateHealth: [number, number, number, number]; bruteHealth: number; miniBossHealth: number; bossHealth: number;
}

export const WORLD_BALANCE: Record<WorldId, WorldBalance> = {
  greece: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 1.63, miniBossHealth: 0.89, bossHealth: 1.55 },
  egypt: { startCoins: 1.25, bounty: 1, waveBonus: 1, enemyHealth: 0.9, lateHealth: [1, 1, 1, 1], bruteHealth: 1.59, miniBossHealth: 1.1, bossHealth: 1.57 },
  aztec: { startCoins: 1.4, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 2.2, miniBossHealth: 1.1, bossHealth: 0.95 },
  norse: { startCoins: 1.6, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 3.8, miniBossHealth: 1.5, bossHealth: 1.8 },
  china: { startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 8, miniBossHealth: 1.0, bossHealth: 2.8 },
  japan: { startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 11.1, miniBossHealth: 0.95, bossHealth: 2.5 },
  kanagawa: { startCoins: 2.2, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 14, miniBossHealth: 3.0, bossHealth: 4.8 },
};
