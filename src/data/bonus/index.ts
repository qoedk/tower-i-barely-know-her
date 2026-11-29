import { BonusWorldDef, type BonusId, type PlayId, type StageId, type WorldDef, type WorldId } from '../types';
import { WORLDS } from '../worlds';
import { ink } from './ink';
import { paradox } from './paradox';

/**
 * Bonus stages: whole stages (ten waves, two bosses, stars) that stand outside the campaign. Like the practice
 * stages they are kept apart from `WORLD_LIST` on purpose, so nothing that walks the seven worlds (the unlock
 * chain, achievements, the story, the balance report, the screenshot run) ever sees them. Their tuning knobs and
 * campaign tier are in `BONUS_BALANCE` (src/data/balance.ts).
 */
export const BONUS_STAGES: Record<BonusId, BonusWorldDef> = {
  paradox: BonusWorldDef.parse(paradox),
  ink: BonusWorldDef.parse(ink),
};
export const BONUS_LIST: BonusWorldDef[] = Object.values(BONUS_STAGES);

/** The campaign world that must be cleared (on Easy or above) before each bonus stage opens. */
export const BONUS_AFTER: Record<BonusId, WorldId> = { paradox: 'kanagawa', ink: 'china' };

export const isBonus = (id: StageId): id is BonusId => Object.hasOwn(BONUS_STAGES, id);

/** The world data behind anything with a briefing: a campaign world (if it is built) or a bonus stage. */
export function playWorld(id: PlayId): WorldDef | BonusWorldDef | undefined {
  return isBonus(id) ? BONUS_STAGES[id] : WORLDS[id];
}
