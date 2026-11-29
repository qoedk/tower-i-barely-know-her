import type { TowerDef } from '../types';

/**
 * §7.7. Stats: aura (radius in tiles), rate (attack-speed bonus), rangeBonus, damageBonus, coins (per wave cleared),
 * tollEvery (s, 0 = never), tollStun (s).
 */
export const bell: TowerDef = {
  id: 'bell', family: 'support', footprint: 1, hitsAir: false, cost: 160,
  base: { aura: 2.5, rate: 0.1, rangeBonus: 0, damageBonus: 0, coins: 10, tollEvery: 0, tollStun: 0.6 },
  upgrades: [
    { cost: 95, set: { rate: 0.15 } },
    { cost: 145, set: { coins: 20 } },
    { cost: 225, set: { aura: 3.2, rangeBonus: 0.1 } },
    { cost: 320, set: { tollEvery: 12 } },
  ],
  powers: {
    active: { cost: 560, cooldown: 90, aim: 'none', params: { duration: 8 } },
    alwaysOn: { cost: 560, cooldown: 0, aim: 'none', params: { rate: 0.3, damageBonus: 0.15, coins: 40 } },
  },
};
