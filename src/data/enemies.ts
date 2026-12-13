import type { EnemyDef, Role, UnitKind } from './types';

/**
 * §8.1, values for Greece on Medium. Bounties are about a quarter above the brief's (5, 8, 14, 10, 35, 150, 400):
 * the owner asked for generous income, with difficulty coming from the enemies themselves (decision 17).
 * Since decision 29 the Brute is the battering ram of a stage: quicker than the brief's 0.7, all but immune to
 * pushes, stuns and rewinds, and worth two lives, not four, so that a wave can carry a few that are truly hard to
 * stop without one of them ending a casual player's run. A mini-boss costs five lives, not ten, for the same reason.
 */
export const ENEMIES: Record<UnitKind, EnemyDef> = {
  runner: { health: 30, speed: 2.4, defence: 'none', bounty: 6, lifeCost: 1, controlResist: 0, flying: false },
  soldier: { health: 70, speed: 1.4, defence: 'none', bounty: 10, lifeCost: 1, controlResist: 0, flying: false },
  shieldbearer: { health: 140, speed: 1.1, defence: 'armour', bounty: 18, lifeCost: 2, controlResist: 0, flying: false },
  flyer: { health: 55, speed: 1.9, defence: 'ward', bounty: 12, lifeCost: 1, controlResist: 0, flying: true },
  brute: { health: 480, speed: 0.85, defence: 'none', bounty: 45, lifeCost: 2, controlResist: 0.9, flying: false },
  miniBoss: { health: 2200, speed: 0.8, defence: 'none', bounty: 190, lifeCost: 5, controlResist: 0.75, flying: false },
  boss: { health: 7500, speed: 0.6, defence: 'none', bounty: 500, lifeCost: 9999, controlResist: 0.9, flying: false },
};

/** §10.2 default seconds between spawns. */
export const DEFAULT_SPACING: Record<UnitKind, number> = {
  runner: 0.9, soldier: 1.2, flyer: 1.2, shieldbearer: 1.8, brute: 4, miniBoss: 1, boss: 1,
};

/**
 * §8.2 per-world scaling from Greece (index 0). Health compounds by 22% a world as far as Venice (`compoundUntil`,
 * a world index) and by `after` a world from there (decision 57): the towers never grow, and past Venice the 22% had
 * made the purse buy a finished defence before the first wave. Coins follow the same curve (`coinScale` in
 * economy.ts), so a kill pays the same per point of health everywhere.
 */
export const WORLD_SCALING = { health: 1.22, speedAdd: 0.02, compoundUntil: 8, after: 1.05 };

/** How far a world's health has grown since Greece: `rate` a world up to the cap, `WORLD_SCALING.after` beyond it. */
export function worldGrowth(worldIndex: number, rate: number = WORLD_SCALING.health): number {
  const i = Math.max(0, worldIndex), early = Math.min(i, WORLD_SCALING.compoundUntil);
  return Math.pow(rate, early) * Math.pow(WORLD_SCALING.after, i - early);
}

/**
 * Within a stage the five roles toughen wave by wave (decision 17): the purse grows much faster than the brief's
 * wave table does, so without this only the opening waves and the bosses ever test a defence. One multiplier per
 * wave, gentle up to the mini-boss and steep after it (decision 29), because a defence roughly triples between
 * waves 5 and 9; `lateFrom` is the first wave that a world's `lateHealth` knobs apply to. Bosses and mini-bosses
 * are not affected; they have their own knobs.
 */
export const WAVE_SCALING = { healthByWave: [1, 1.08, 1.17, 1.3, 1.6, 3, 3.8, 4.6, 5, 5], lateFrom: 6 };

export const ROLE_ORDER: Role[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'];
