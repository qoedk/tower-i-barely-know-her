import type { Palette, Role, SceneryItem } from '../../data/types';
import type { Skin } from '../enemies';
import type { Geo } from '../geo';

/**
 * Everything visual that is specific to one world. Scenery builders draw in world space: the item's
 * (x, z) is given and `y` is the ground height there. The monument and eggs are built in local space
 * with their base at the origin. All colours come from the world's palette (at most six hues, §5.2).
 */
export interface WorldArt {
  scenery: Record<string, (g: Geo, item: SceneryItem, y: number, pal: Palette) => void>;
  /** Her. Must be the tallest, most ornate object on the island (about 3 to 4 units). */
  monument(g: Geo, pal: Palette): void;
  /** Enemy skins per role; omitted roles use the default skin. */
  skins?: Partial<Record<Role, Skin>>;
  /** Easter egg models by EggDef.id, local space, roughly 0.3 units across. */
  eggs?: Record<string, (g: Geo, pal: Palette) => void>;
  /** Large slow background shapes, as CSS for absolutely positioned divs inside the sky layer. */
  skyShapes?: { css: string; drift?: number }[];
  /** Kanagawa only: dark key-lines and paper grain. */
  outlined?: boolean;
}
