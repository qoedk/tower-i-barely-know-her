import type { AbilityImpl } from '../sim';
import { charge, enrage, escort, summon, vent } from './greece';
import { egyptAbilities } from './egypt';
import { aztecAbilities } from './aztec';
import { norseAbilities } from './norse';
import { chinaAbilities } from './china';
import { japanAbilities } from './japan';
import { kanagawaAbilities } from './kanagawa';
import { saintmichelAbilities } from './saintmichel';
import { veniceAbilities } from './venice';
import { faroeAbilities } from './faroe';
import { indiaAbilities } from './india';
import { atlantisAbilities } from './atlantis';
import { copenhagenAbilities } from './copenhagen';
import { barcelonaAbilities } from './barcelona';
import { parisAbilities } from './paris';
import { viennaAbilities } from './vienna';
import { budapestAbilities } from './budapest';
import { milanAbilities } from './milan';
import { osloAbilities } from './oslo';
import { hamburgAbilities } from './hamburg';
import { tromsoAbilities } from './tromso';
import { capetownAbilities } from './capetown';
import { helsingorAbilities } from './helsingor';
import { strasbourgAbilities } from './strasbourg';
import { paradoxAbilities } from './paradox';
import { inkAbilities } from './ink';
import { rhodesAbilities } from './rhodes';
import { ephesusAbilities } from './ephesus';
import { olympiaAbilities } from './olympia';
import { babylonAbilities } from './babylon';
import { alexandriaAbilities } from './alexandria';
import { halicarnassusAbilities } from './halicarnassus';

/** Ability implementations by `AbilityDef.type`. Later worlds may reuse any earlier type. */
export const ABILITIES: Record<string, AbilityImpl> = {
  charge, vent, enrage, escort, summon,
  ...egyptAbilities, ...aztecAbilities, ...norseAbilities, ...chinaAbilities, ...japanAbilities, ...kanagawaAbilities,
  ...saintmichelAbilities,
  ...veniceAbilities,
  ...faroeAbilities,
  ...indiaAbilities,
  ...atlantisAbilities,
  ...copenhagenAbilities,
  ...barcelonaAbilities,
  ...parisAbilities,
  ...viennaAbilities,
  ...budapestAbilities,
  ...milanAbilities,
  ...osloAbilities,
  ...hamburgAbilities,
  ...tromsoAbilities,
  ...capetownAbilities,
  ...helsingorAbilities,
  ...strasbourgAbilities,
  ...paradoxAbilities,
  ...inkAbilities,
  ...rhodesAbilities,
  ...ephesusAbilities,
  ...olympiaAbilities,
  ...babylonAbilities,
  ...alexandriaAbilities,
  ...halicarnassusAbilities,
};
