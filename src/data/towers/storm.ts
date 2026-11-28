import type { TowerDef } from '../types';

/**
 * §7.4. Stats: damage, interval (s), range, chains (targets per chain), falloff (damage lost per jump), jumpRange (tiles
 * between links), shockChance, shockStun (s), forks (separate chains per cast).
 */
export const storm: TowerDef = {
  id: 'storm', family: 'elemental', element: 'storm', footprint: 1, hitsAir: true, cost: 220,
  base: { damage: 28, interval: 1.3, range: 3.8, chains: 3, falloff: 0.25, jumpRange: 2.5, shockChance: 0, shockStun: 0.4, forks: 1 },
  upgrades: [
    { cost: 130, set: { chains: 5 } },
    { cost: 200, set: { damage: 37.8 } },
    { cost: 310, set: { range: 4.4, shockChance: 0.2 } },
    { cost: 440, set: { forks: 2 } },
  ],
  powers: {
    // Heaven's Verdict: `targets` bolts spread evenly over `duration`.
    active: { cost: 770, cooldown: 60, aim: 'none', params: { targets: 12, damage: 400, bossDamage: 1200, duration: 3 } },
    // Living Current: `zap` damage on entering range, again every `zapEvery` seconds; chains stop weakening.
    alwaysOn: { cost: 770, cooldown: 0, aim: 'none', params: { zap: 25, zapEvery: 2, falloff: 0 } },
  },
};
