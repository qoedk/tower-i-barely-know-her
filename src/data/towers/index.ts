import { TowerDef, type TowerId } from '../types';
import { archer } from './archer';
import { catapult } from './catapult';
import { frost } from './frost';

/** Every tower that exists. Order is the tower bar order (keys 1 to 0). */
export const TOWER_LIST: TowerDef[] = [archer, catapult, frost].map((t) => TowerDef.parse(t));
export const TOWERS = Object.fromEntries(TOWER_LIST.map((t) => [t.id, t])) as Record<TowerId, TowerDef>;

/** §7.11 towers available before any world is cleared. World unlocks live on each WorldDef. */
export const STARTER_TOWERS: TowerId[] = ['archer', 'catapult', 'frost'];
