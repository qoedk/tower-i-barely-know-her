import type { StageEventImpl } from './sim';
import { kanagawaEvents } from './events/kanagawa';
import { saintmichelEvents } from './events/saintmichel';
import { atlantisEvents } from './events/atlantis';

/** Stage events by `WorldDef.stageEvent`. */
export const STAGE_EVENTS: Record<string, StageEventImpl> = { ...kanagawaEvents, ...saintmichelEvents, ...atlantisEvents };
