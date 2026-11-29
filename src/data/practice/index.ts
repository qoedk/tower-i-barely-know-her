import { BONUS_STAGES, isBonus } from '../bonus';
import { MapDef, Palette, type PracticeId, type StageId, type StageWorld } from '../types';
import { world } from '../worlds';
import { training } from './training';

/**
 * Stages outside the campaign. Kept apart from `WORLD_LIST` on purpose: nothing that walks the seven worlds
 * (map, unlock chain, balance tools, screenshots) ever sees these.
 */
export const PRACTICE_STAGES: Record<PracticeId, StageWorld> = {
  training: { ...training, palette: Palette.parse(training.palette), map: MapDef.parse(training.map) },
};

export const isPractice = (id: StageId): id is PracticeId => Object.hasOwn(PRACTICE_STAGES, id);

/** The world data for any stage id: a campaign world, a bonus stage or a practice stage. */
export function stageWorld(id: StageId): StageWorld {
  return isPractice(id) ? PRACTICE_STAGES[id] : isBonus(id) ? BONUS_STAGES[id] : world(id);
}

export { PRACTICE } from './rules';
