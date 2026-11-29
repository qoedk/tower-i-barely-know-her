import type { DifficultyDef, DifficultyId } from './types';

/** §11.2. */
export const DIFFICULTY: Record<DifficultyId, DifficultyDef> = {
  superEasy: { startCoins: 5000, income: 3, price: 0.5, lives: 100, enemyHealth: 0.6, bossHealth: 0.5, enemySpeed: 0.9, sellRate: 1, cooldownMul: 0.5, buildWhilePaused: true, bossLeakLives: 25, allUnlocked: true, stars: false, xpMul: 0.25, devPanel: true },
  easy: { startCoins: 400, income: 1.25, price: 0.9, lives: 30, enemyHealth: 0.65, bossHealth: 0.8, enemySpeed: 1, sellRate: 0.8, cooldownMul: 1, buildWhilePaused: true, bossLeakLives: null, allUnlocked: false, stars: true, xpMul: 1, devPanel: false },
  medium: { startCoins: 300, income: 1, price: 1, lives: 20, enemyHealth: 1, bossHealth: 1, enemySpeed: 1, sellRate: 0.7, cooldownMul: 1, buildWhilePaused: true, bossLeakLives: null, allUnlocked: false, stars: true, xpMul: 1.25, devPanel: false },
  hard: { startCoins: 360, income: 1, price: 1.1, lives: 10, enemyHealth: 1, bossHealth: 1.4, miniBossHealth: 1.2, enemySpeed: 1.05, sellRate: 0.6, cooldownMul: 1, buildWhilePaused: false, bossLeakLives: null, allUnlocked: false, stars: true, xpMul: 1.5, devPanel: false },
};
