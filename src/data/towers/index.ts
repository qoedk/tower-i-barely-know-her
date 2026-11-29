import { TowerDef, type Stats, type TowerId } from '../types';
import { arcane } from './arcane';
import { archer } from './archer';
import { bell } from './bell';
import { catapult } from './catapult';
import { crane } from './crane';
import { frost } from './frost';
import { hourglass } from './hourglass';
import { storm } from './storm';
import { sun } from './sun';
import { tide } from './tide';

/** Every tower that exists. Order is the tower bar order (keys 1 to 0). */
export const TOWER_LIST: TowerDef[] = [archer, catapult, frost, storm, sun, arcane, bell, tide, hourglass, crane].map((t) => TowerDef.parse(t));
export const TOWERS = Object.fromEntries(TOWER_LIST.map((t) => [t.id, t])) as Record<TowerId, TowerDef>;

/** A tower's stats at a tier: base, then each tier's changes in turn; a water form lays its own over both (decision 39). */
export function towerStats(def: TowerDef, tier: number, water = false): Stats {
  const w = water ? def.water : undefined;
  const stats: Stats = { ...def.base, ...w?.base };
  for (let i = 0; i < tier; i++) Object.assign(stats, def.upgrades[i]!.set, w?.upgrades[i]);
  return stats;
}

/** §7.11 towers available before any world is cleared. World unlocks live on each WorldDef. */
export const STARTER_TOWERS: TowerId[] = ['archer', 'catapult', 'frost'];
