import type { StageEventImpl } from './sim';
import { kanagawaEvents } from './events/kanagawa';
import { saintmichelEvents } from './events/saintmichel';
import { faroeEvents } from './events/faroe';
import { indiaEvents } from './events/india';
import { atlantisEvents } from './events/atlantis';
import { copenhagenEvents } from './events/copenhagen';
import { barcelonaEvents } from './events/barcelona';
import { parisEvents } from './events/paris';
import { viennaEvents } from './events/vienna';
import { budapestEvents } from './events/budapest';
import { milanEvents } from './events/milan';
import { osloEvents } from './events/oslo';
import { hamburgEvents } from './events/hamburg';
import { tromsoEvents } from './events/tromso';
import { capetownEvents } from './events/capetown';
import { helsingorEvents } from './events/helsingor';
import { strasbourgEvents } from './events/strasbourg';
import { rhodesEvents } from './events/rhodes';
import { ephesusEvents } from './events/ephesus';
import { olympiaEvents } from './events/olympia';
import { babylonEvents } from './events/babylon';
import { alexandriaEvents } from './events/alexandria';
import { halicarnassusEvents } from './events/halicarnassus';

/** Stage events by `WorldDef.stageEvent`. */
export const STAGE_EVENTS: Record<string, StageEventImpl> = {
  ...kanagawaEvents,
  ...saintmichelEvents,
  ...faroeEvents,
  ...indiaEvents,
  ...atlantisEvents,
  ...copenhagenEvents,
  ...barcelonaEvents,
  ...parisEvents,
  ...viennaEvents,
  ...budapestEvents,
  ...milanEvents,
  ...osloEvents,
  ...hamburgEvents,
  ...strasbourgEvents,
  ...helsingorEvents,
  ...tromsoEvents,
  ...capetownEvents,
  ...rhodesEvents,
  ...ephesusEvents,
  ...olympiaEvents,
  ...babylonEvents,
  ...alexandriaEvents,
  ...halicarnassusEvents,
};
