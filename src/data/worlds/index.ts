import { WorldDef, type WorldId } from '../types';
import { greece } from './greece';
import { egypt } from './egypt';
import { aztec } from './aztec';
import { norse } from './norse';
import { china } from './china';
import { japan } from './japan';
import { kanagawa } from './kanagawa';
import { saintmichel } from './saintmichel';
import { faroe } from './faroe';
import { venice } from './venice';
import { india } from './india';
import { atlantis } from './atlantis';
import { copenhagen } from './copenhagen';
import { barcelona } from './barcelona';
import { paris } from './paris';
import { vienna } from './vienna';
import { budapest } from './budapest';
import { milan } from './milan';
import { oslo } from './oslo';
import { hamburg } from './hamburg';
import { tromso } from './tromso';
import { capetown } from './capetown';
import { helsingor } from './helsingor';
import { strasbourg } from './strasbourg';

/** Worlds in campaign order. Worlds still under construction are `undefined` and are skipped. */
export const WORLD_LIST: WorldDef[] = [greece, egypt, aztec, norse, china, japan, kanagawa, saintmichel, venice, faroe, india, atlantis, copenhagen, barcelona, paris, vienna, budapest, milan, oslo, hamburg, strasbourg, helsingor, tromso, capetown].filter((w): w is WorldDef => !!w).map((w) => WorldDef.parse(w));
export const WORLDS = Object.fromEntries(WORLD_LIST.map((w) => [w.id, w])) as Partial<Record<WorldId, WorldDef>>;

/** Look up a world that must exist. */
export function world(id: WorldId): WorldDef {
  const w = WORLDS[id];
  if (!w) throw new Error(`world ${id} is not built yet`);
  return w;
}
