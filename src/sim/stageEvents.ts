import type { StageEventImpl } from './sim';
import { kanagawaEvents } from './events/kanagawa';

/** Stage events by `WorldDef.stageEvent`. */
export const STAGE_EVENTS: Record<string, StageEventImpl> = { ...kanagawaEvents };
