import type { TowerDef } from '../types';

/**
 * §7.5. Stats: dpsMin and dpsMax (beam damage a second at the start and end of the ramp), rampTime (s), range,
 * beams, splitMul (second beam's share), burnDps, burnDuration (s), burnJump (1 = Burn jumps on death).
 */
export const sun: TowerDef = {
  id: 'sun', family: 'elemental', element: 'sun', footprint: 1, hitsAir: true, cost: 240,
  base: { dpsMin: 20, dpsMax: 80, rampTime: 3, range: 4, beams: 1, splitMul: 0.5, burnDps: 5, burnDuration: 3, burnJump: 0 },
  upgrades: [
    { cost: 145, set: { rampTime: 2.31 } },
    { cost: 215, set: { beams: 2 } },
    { cost: 335, set: { burnDps: 15, burnJump: 1 } },
    { cost: 480, set: { dpsMax: 180, range: 4.8 } },
  ],
  powers: {
    // Supernova: one sweep of every route, Her to the entrance, over `duration`.
    active: { cost: 840, cooldown: 75, aim: 'none', params: { duration: 6, damage: 500, burnDps: 40, burnDuration: 5 } },
    // Daybreak: the ramp survives a change of target; everything in range burns (re-applied, so the duration is short).
    alwaysOn: { cost: 840, cooldown: 0, aim: 'none', params: { burnDps: 25, burnDuration: 1 } },
  },
};
