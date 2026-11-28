import type { TowerDef } from '../types';

/** §7.3. Stats: damage, interval, range, slow, slowDuration, chillVuln (extra damage taken while chilled), freezeEvery (pulses), freeze (s). */
export const frost: TowerDef = {
  id: 'frost', family: 'elemental', element: 'frost', footprint: 1, hitsAir: true, cost: 140,
  base: { damage: 6, interval: 1.5, range: 2.8, slow: 0.3, slowDuration: 2, chillVuln: 0, freezeEvery: 0, freeze: 0 },
  upgrades: [
    { cost: 85, set: { slow: 0.4 } },
    { cost: 125, set: { damage: 14, chillVuln: 0.1 } },
    { cost: 195, set: { range: 3.6, slowDuration: 3 } },
    { cost: 280, set: { freezeEvery: 4, freeze: 1.2 } },
  ],
  powers: {
    active: { cost: 490, cooldown: 70, aim: 'none', params: { freeze: 5, bossFreeze: 2 } },
    alwaysOn: { cost: 490, cooldown: 0, aim: 'none', params: { slow: 0.55, dps: 12 } },
  },
};
