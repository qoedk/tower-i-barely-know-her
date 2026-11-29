import type { TowerDef } from '../types';

/** §7.1. Stats: damage, interval (s), range (tiles), arrowSpeed (tiles/s), arrows, secondMul, critChance, critMul, armourPierce (0..1 of armour's reduction ignored). */
export const archer: TowerDef = {
  id: 'archer', family: 'physical', footprint: 1, hitsAir: true, cost: 100,
  base: { damage: 10, interval: 0.6, range: 3.5, arrowSpeed: 12, arrows: 1, secondMul: 0.6, critChance: 0, critMul: 2.5, armourPierce: 0 },
  upgrades: [
    { cost: 60, set: { damage: 12.5, arrowSpeed: 16 } },
    { cost: 90, set: { arrows: 2 } },
    { cost: 140, set: { range: 4.5, critChance: 0.15 } },
    { cost: 200, set: { damage: 16.25, armourPierce: 0.5 } },
  ],
  powers: {
    active: { cost: 350, cooldown: 45, aim: 'map', params: { arrows: 40, damage: 60, radius: 2.5, duration: 6 } },
    alwaysOn: { cost: 350, cooldown: 0, aim: 'none', params: { bounces: 2, bounceMul: 0.7, bounceRange: 2.5, speedBonus: 0.2 } },
  },
  // The Ballista barge (decision 39): far more reach, a slower crank, heavier bolts. Everything else is the Archer's.
  water: {
    base: { damage: 18, interval: 1, range: 5, arrowSpeed: 14 },
    upgrades: [{ damage: 22.5, arrowSpeed: 18 }, {}, { range: 6.4 }, { damage: 29.25 }],
  },
};
