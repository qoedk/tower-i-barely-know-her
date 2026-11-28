import type { TowerDef } from '../types';

/** §7.2. Stats: damage, radius, interval, range, minRange, shotSpeed, fragments, fragmentMul, fragmentRadius, stun. */
export const catapult: TowerDef = {
  id: 'catapult', family: 'physical', footprint: 2, hitsAir: false, cost: 180,
  base: { damage: 45, radius: 1.2, interval: 2.4, range: 5, minRange: 1.5, shotSpeed: 7, fragments: 0, fragmentMul: 0.4, fragmentRadius: 0.7, stun: 0 },
  upgrades: [
    { cost: 110, set: { damage: 58.5 } },
    { cost: 160, set: { fragments: 3 } },
    { cost: 250, set: { range: 6.5, interval: 2.04 } },
    { cost: 360, set: { radius: 1.5, stun: 0.5 } },
  ],
  powers: {
    active: { cost: 630, cooldown: 60, aim: 'path', params: { castRange: 10, roll: 8, damage: 300, stun: 1, rollSpeed: 4, width: 0.8 } },
    alwaysOn: { cost: 630, cooldown: 0, aim: 'none', params: { duration: 4, slow: 0.35, dps: 15 } },
  },
};
