import { TowerDef, type TowerId } from '../types';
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

/** §7.11 towers available before any world is cleared. World unlocks live on each WorldDef. */
export const STARTER_TOWERS: TowerId[] = ['archer', 'catapult', 'frost'];
