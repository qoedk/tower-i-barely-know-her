import type { TowerDef } from '../types';

/**
 * §7.9. Stats: damage, interval (s), range, rewind (tiles), targets (per cast), daze (slow), dazeDuration (s),
 * entropy and entropyBoss (share of current health lost on a rewind).
 */
export const hourglass: TowerDef = {
  id: 'hourglass', family: 'arcane', footprint: 1, hitsAir: true, cost: 280,
  base: { damage: 20, interval: 5, range: 3.2, rewind: 3, targets: 1, daze: 0, dazeDuration: 2, entropy: 0, entropyBoss: 0 },
  upgrades: [
    { cost: 170, set: { interval: 4 } },
    { cost: 250, set: { daze: 0.4 } },
    { cost: 390, set: { targets: 2, rewind: 4 } },
    { cost: 560, set: { entropy: 0.12, entropyBoss: 0.03 } },
  ],
  powers: {
    active: { cost: 980, cooldown: 100, aim: 'none', params: { seconds: 6, bossSeconds: 3 } },
    alwaysOn: { cost: 980, cooldown: 0, aim: 'none', params: { slow: 0.3, rate: 0.15 } },
  },
};
