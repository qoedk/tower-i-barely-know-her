import type { TowerId } from '../../data/types';
import type { TowerBehaviour } from '../sim';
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

/** Behaviour module per tower id. */
export const BEHAVIOURS: Partial<Record<TowerId, TowerBehaviour>> = { archer, catapult, frost, storm, sun, arcane, bell, tide, hourglass, crane };
