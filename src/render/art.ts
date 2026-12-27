import type { StageId } from '../data/types';
import { greece } from './worlds/greece';
import type { WorldArt } from './worlds/types';

// Greece draws the first title and first game. Keep the remaining registry in one deferred
// module because Training can call up every boss, including those from the bonus stages.
let registry: typeof import('./worlds').worldArt | undefined;

export function artReady(id: StageId): boolean {
  return id === 'greece' || !!registry;
}

export async function prepareArt(id: StageId): Promise<void> {
  if (!artReady(id)) registry = (await import('./worlds')).worldArt;
}

/** All boss and effect registrations must have run before the first frame of a stage. */
export function worldArt(id: StageId): WorldArt {
  if (id === 'greece') return greece;
  if (!registry) throw new Error('Stage scenery is not ready');
  return registry(id);
}
