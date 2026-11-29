import type { TowerId } from '../../data/types';
import { SIGNAL } from '../color';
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
import { stone, type TowerModel } from './types';
import { WATER_MODELS } from './water';

/** Stand-in should a tower ever lack a model: a plain tiered block. */
const placeholder: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.6, 0.5 + tier * 0.15, 0.6, s.wall);
  g.pyramid(0, 0.5 + tier * 0.15, 0, 0.6, 0.3, 0.6, s.roof);
  if (power) g.box(0, 0.5, 0, 0.64, 0.04, 0.64, power === 'active' ? SIGNAL.gold : SIGNAL.starlight);
};

const MODELS: Partial<Record<TowerId, TowerModel>> = {
  archer,
  catapult,
  frost,
  storm,
  sun,
  arcane,
  bell,
  tide,
  hourglass,
  crane,
};

/** The model of a tower, or of its water form (decision 39) where it has one and `water` is set. */
export function towerModel(id: TowerId, water = false): TowerModel {
  return (water ? WATER_MODELS[id] : undefined) ?? MODELS[id] ?? placeholder;
}
