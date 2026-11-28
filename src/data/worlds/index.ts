import { WorldDef, type WorldId } from '../types';
import { greece } from './greece';

/** Worlds in campaign order. */
export const WORLD_LIST: WorldDef[] = [greece].map((w) => WorldDef.parse(w));
export const WORLDS = Object.fromEntries(WORLD_LIST.map((w) => [w.id, w])) as Partial<Record<WorldId, WorldDef>>;

/** Look up a world that must exist. */
export function world(id: WorldId): WorldDef {
  const w = WORLDS[id];
  if (!w) throw new Error(`world ${id} is not built yet`);
  return w;
}
