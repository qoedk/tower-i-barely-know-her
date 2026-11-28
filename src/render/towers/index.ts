import type { TowerId } from '../../data/types';
import { SIGNAL } from '../color';
import { archer } from './archer';
import { catapult } from './catapult';
import { frost } from './frost';
import { stone, type TowerModel } from './types';

/** Stand-in for towers whose model is not built yet: a plain tiered block. */
const placeholder: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.box(0, 0, 0, 0.6, 0.5 + tier * 0.15, 0.6, s.wall);
  g.pyramid(0, 0.5 + tier * 0.15, 0, 0.6, 0.3, 0.6, s.roof);
  if (power) g.box(0, 0.5, 0, 0.64, 0.04, 0.64, power === 'active' ? SIGNAL.gold : SIGNAL.starlight);
};

const MODELS: Partial<Record<TowerId, TowerModel>> = { archer, catapult, frost };

export function towerModel(id: TowerId): TowerModel {
  return MODELS[id] ?? placeholder;
}
