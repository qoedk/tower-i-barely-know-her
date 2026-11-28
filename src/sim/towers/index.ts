import type { TowerId } from '../../data/types';
import type { TowerBehaviour } from '../sim';
import { archer } from './archer';
import { catapult } from './catapult';
import { frost } from './frost';

/** Behaviour module per tower id. */
export const BEHAVIOURS: Partial<Record<TowerId, TowerBehaviour>> = { archer, catapult, frost };
