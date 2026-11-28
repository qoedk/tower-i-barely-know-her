import type { WorldId } from '../../data/types';
import { greece } from './greece';
import type { WorldArt } from './types';

const ART: Partial<Record<WorldId, WorldArt>> = { greece };

/** Art for a world; scenery types without a builder fall back to a plain block. */
export function worldArt(id: WorldId): WorldArt {
  return ART[id] ?? { scenery: {}, monument: (g, pal) => { g.cyl(0, 0, 0, 0.5, 0.35, 3, pal.ground, 8).cone(0, 3, 0, 0.45, 0.6, pal.accent, 8); } };
}
