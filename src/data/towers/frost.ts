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
  // The Fishing boat (decision 39) casts a net at one enemy instead of pulsing: everyone within `net` tiles of where
  // it lands is slowed, and held still for `hold` seconds (bosses and mini-bosses tear free of the hold). No damage.
  water: {
    base: { damage: 0, interval: 2.4, range: 3.8, slow: 0.4, slowDuration: 2.5, net: 1.2, hold: 0.4 },
    upgrades: [{ slow: 0.5 }, { damage: 0, net: 1.5 }, { range: 4.8, slowDuration: 3.5 }, {}],
  },
};
