import type { StageEventImpl } from './sim';
import { kanagawaEvents } from './events/kanagawa';
import { saintmichelEvents } from './events/saintmichel';
import { faroeEvents } from './events/faroe';
import { indiaEvents } from './events/india';

/** Stage events by `WorldDef.stageEvent`. */
export const STAGE_EVENTS: Record<string, StageEventImpl> = { ...kanagawaEvents, ...saintmichelEvents, ...faroeEvents, ...indiaEvents };
