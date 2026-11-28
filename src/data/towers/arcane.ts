import type { TowerDef } from '../types';

/**
 * §7.6. Stats: damage, interval (s), range, orbSpeed (tiles/s), sunder (s), sunderWard (1 = also removes Ward),
 * pierce (extra enemies an orb passes on to), pierceRange (tiles), hexPct (share of max health in the death burst),
 * hexDuration (s).
 */
export const arcane: TowerDef = {
  id: 'arcane', family: 'arcane', footprint: 1, hitsAir: true, cost: 200,
  base: { damage: 60, interval: 1.8, range: 4.2, orbSpeed: 9, sunder: 4, sunderWard: 0, pierce: 0, pierceRange: 2.5, hexPct: 0, hexDuration: 6 },
  upgrades: [
    { cost: 120, set: { damage: 75 } },
    { cost: 180, set: { sunder: 8, sunderWard: 1 } },
    { cost: 280, set: { pierce: 2, orbSpeed: 14 } },
    { cost: 400, set: { hexPct: 0.2 } },
  ],
  powers: {
    active: { cost: 700, cooldown: 75, aim: 'none', params: { targets: 6, bossPct: 0.12 } },
    // Open Eye: re-applied every tick, so `hold` only has to outlast one tick.
    alwaysOn: { cost: 700, cooldown: 0, aim: 'none', params: { amp: 1.15, hold: 0.1 } },
  },
};
