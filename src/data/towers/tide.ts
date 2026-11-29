import type { TowerDef } from '../types';

/**
 * §7.8. Stats: damage, interval (s), range, push (tiles), soak (s), soakSlow, sweepBelow (health fraction),
 * sweepAll (0 = Runners only, 1 = anything but Brutes and bosses), waves (per cycle), waveGap (s between them).
 */
export const tide: TowerDef = {
  id: 'tide', family: 'elemental', element: 'tide', footprint: 2, hitsAir: false, cost: 260,
  base: { damage: 25, interval: 6, range: 3.5, push: 2, soak: 4, soakSlow: 0, sweepBelow: 0.3, sweepAll: 0, waves: 1, waveGap: 0.6 },
  upgrades: [
    { cost: 155, set: { interval: 5, push: 2.5 } },
    { cost: 235, set: { soak: 7, soakSlow: 0.2 } },
    { cost: 365, set: { damage: 60, sweepBelow: 0.35, sweepAll: 1 } },
    { cost: 520, set: { waves: 2, push: 3 } },
  ],
  powers: {
    active: { cost: 910, cooldown: 90, aim: 'none', params: { carry: 8, carryBrute: 3, carryBoss: 1.5, damage: 250, soak: 6 } },
    // High Tide: `dwell` seconds in the flood before the weak are swept; `hold` is the re-applied Soaked time.
    alwaysOn: { cost: 910, cooldown: 0, aim: 'none', params: { slow: 0.3, sweepBelow: 0.5, dwell: 4, hold: 0.5 } },
  },
  // The Water wheel (decision 39) keeps every ground enemy in its wider reach Soaked all the time (`hold` is the
  // re-applied Soaked time) and splashes more often, but its splash pushes nobody back.
  water: {
    base: { range: 4.4, interval: 4.5, push: 0, hold: 0.5 },
    upgrades: [{ interval: 3.6, push: 0 }, {}, {}, { push: 0 }],
  },
};
