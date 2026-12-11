import { BONUS_IDS, BonusWorldDef, type BonusId, type PlayId, type StageId, type WorldDef, type WorldId } from '../types';
import { WORLDS } from '../worlds';
import { ink } from './ink';
import { rhodes } from './rhodes';
import { ephesus } from './ephesus';
import { olympia } from './olympia';
import { babylon } from './babylon';
import { alexandria } from './alexandria';
import { halicarnassus } from './halicarnassus';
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
  rhodes: BonusWorldDef.parse(rhodes),
  ephesus: BonusWorldDef.parse(ephesus),
  olympia: BonusWorldDef.parse(olympia),
  babylon: BonusWorldDef.parse(babylon),
  alexandria: BonusWorldDef.parse(alexandria),
  halicarnassus: BonusWorldDef.parse(halicarnassus),
};
export const BONUS_LIST: BonusWorldDef[] = Object.values(BONUS_STAGES);

/** The campaign world that must be cleared (on Easy or above) before each bonus stage opens. */
export const BONUS_AFTER: Record<BonusId, WorldId> = {
  paradox: 'kanagawa',
  ink: 'china',
  rhodes: 'kanagawa',
  ephesus: 'kanagawa',
  olympia: 'kanagawa',
  babylon: 'kanagawa',
  alexandria: 'kanagawa',
  halicarnassus: 'kanagawa',
};

/**
 * The ancient wonders (decision 56): the six of the classical seven that Egypt's pyramid leaves over, as a chapter
 * of their own. Each is a bonus stage (a fixed tier in `BONUS_BALANCE`, stars and times of its own), so the chapter
 * adds nothing to the campaign's compounding. This is the chapter's order; a wonder is on the map once its id is
 * in `BONUS_IDS`, which is why the names here are plain strings.
 */
export const WONDER_ORDER: readonly string[] = ['alexandria', 'rhodes', 'halicarnassus', 'ephesus', 'olympia', 'babylon'];
/** The wonders that are built, in the chapter's order. */
export const WONDERS: BonusId[] = WONDER_ORDER.filter((id): id is BonusId => (BONUS_IDS as readonly string[]).includes(id));
export const isWonder = (id: StageId): boolean => WONDER_ORDER.includes(id);

export const isBonus = (id: StageId): id is BonusId => Object.hasOwn(BONUS_STAGES, id);

/** The world data behind anything with a briefing: a campaign world (if it is built) or a bonus stage. */
export function playWorld(id: PlayId): WorldDef | BonusWorldDef | undefined {
  return isBonus(id) ? BONUS_STAGES[id] : WORLDS[id];
}
