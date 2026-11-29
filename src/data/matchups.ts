import { DAMAGE_TABLE } from './economy';
import { ENEMIES } from './enemies';
import type { DamageFamily, Role, TowerDef, TowerId } from './types';

/**
 * Which of the five roles each tower is good and poor against, for the info card on the tower bar. This is a
 * reading of the numbers in src/data/towers and §6.5, written down so the card and the Training Ground's
 * lessons agree; the few words of "why" are strings under `card.why.<tower>`.
 */
export const TOWER_MATCHUPS: Record<TowerId, { strong: Role[]; weak: Role[] }> = {
  archer: { strong: ['flyer', 'soldier'], weak: ['shieldbearer'] },
  catapult: { strong: ['runner', 'soldier'], weak: ['flyer', 'shieldbearer'] },
  frost: { strong: ['runner', 'soldier'], weak: ['brute'] },
  storm: { strong: ['runner', 'soldier'], weak: ['brute'] },
  sun: { strong: ['brute', 'shieldbearer'], weak: ['runner'] },
  arcane: { strong: ['shieldbearer', 'brute'], weak: ['flyer', 'runner'] },
  bell: { strong: [], weak: [] },
  tide: { strong: ['runner', 'soldier'], weak: ['flyer', 'brute'] },
  hourglass: { strong: ['runner', 'shieldbearer'], weak: ['brute'] },
  crane: { strong: ['flyer'], weak: ['shieldbearer'] },
};

/** The headline numbers on a tower's card, read from its data so the card can never disagree with the game. */
export function towerFacts(def: TowerDef): { range: number; every: number | null; damage: [number, number] | null; beam: boolean } {
  const b = def.base;
  const beam = b.dpsMin !== undefined;
  return {
    range: b.range ?? b.aura ?? 0,
    every: b.interval ?? b.relaunch ?? null,
    damage: beam ? [b.dpsMin!, b.dpsMax ?? b.dpsMin!] : b.damage !== undefined ? [b.damage, b.damage] : null,
    beam,
  };
}

const FAMILIES: DamageFamily[] = ['physical', 'elemental', 'arcane'];

/** What a role's defence does to each damage family (§6.5): the families it blunts and the ones that bite. */
export function roleFacts(role: Role): { resists: { family: DamageFamily; mul: number }[]; hurts: { family: DamageFamily; mul: number }[] } {
  const d = ENEMIES[role].defence;
  const rows = FAMILIES.map((family) => ({ family, mul: DAMAGE_TABLE[family][d] as number }));
  return { resists: rows.filter((r) => r.mul < 1), hurts: rows.filter((r) => r.mul > 1) };
}
