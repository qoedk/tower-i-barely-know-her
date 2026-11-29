import type { TowerDef } from '../types';

/**
 * §7.10. Stats: damage, cranes, range, speed (tiles/s), flyerMul, mark (s), relaunch (s of rest after returning),
 * launchGap (s between two cranes leaving), bleedDps, bleedDuration (s).
 */
export const crane: TowerDef = {
  id: 'crane', family: 'physical', footprint: 1, hitsAir: true, cost: 190,
  base: { damage: 18, cranes: 3, range: 5, speed: 7, flyerMul: 2, mark: 3, relaunch: 2.5, launchGap: 0.15, bleedDps: 0, bleedDuration: 3 },
  upgrades: [
    { cost: 115, set: { damage: 23.4 } },
    { cost: 170, set: { cranes: 5 } },
    { cost: 265, set: { bleedDps: 10, mark: 6 } },
    { cost: 380, set: { cranes: 8, range: 6.5 } },
  ],
  powers: {
    // Murmuration: damage a second to every enemy; `mark` is re-applied while it lasts.
    active: { cost: 665, cooldown: 70, aim: 'none', params: { duration: 8, dps: 40, flyerMul: 2, mark: 1 } },
    // Paper Wards: great cranes circle Her. The first loft on the map to take the power brings `cranesFirst`, each
    // further loft `cranesEach` more (owner's rule, decision 34); every great crane deals `dpsPerCrane`, and the whole
    // flock's damage is shared among enemies within `radius` of Her. Flyers everywhere stay Marked (`mark` s, renewed).
    alwaysOn: { cost: 665, cooldown: 0, aim: 'none', params: { cranesFirst: 2, cranesEach: 1, dpsPerCrane: 30, radius: 3, mark: 1 } },
  },
};
