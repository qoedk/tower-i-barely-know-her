import type { AbilityImpl } from '../sim';
import { charge, enrage, escort, summon, vent } from './greece';

/** Ability implementations by `AbilityDef.type`. */
export const ABILITIES: Record<string, AbilityImpl> = { charge, vent, enrage, escort, summon };
