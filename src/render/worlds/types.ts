import type * as THREE from 'three';
import type { Palette, Role, SceneryItem } from '../../data/types';
import type { GameMap } from '../../sim/map';
import type { Sim } from '../../sim/sim';
import type { SimEvent } from '../../sim/types';
import type { Skin } from '../enemies';
import type { Geo } from '../geo';

/**
 * Everything visual that is specific to one world. Scenery builders draw in world space: the item's
 * (x, z) is given and `y` is the ground height there. The monument and eggs are built in local space
 * with their base at the origin. All colours come from the world's palette (at most six hues, §5.2).
 */
/** What a world's live decoration gets to work with. */
export interface AnimateCtx {
  /** Add your own meshes here; it is removed with the stage. Keep it to a handful of draw calls. */
  group: THREE.Group;
  pal: Palette;
  map: GameMap;
  /** Read-only access to the simulation (lives, wave, boss, eggs found). Never mutate it. */
  sim: Sim;
  groundY(x: number, z: number): number;
  /** The authored spot chosen for egg `i` this run. */
  eggSpot(i: number): { x: number; y: number; z: number };
  reducedMotion: boolean;
}
/** Called every frame with elapsed seconds, the frame delta and this frame's simulation events. */
export type Animator = (time: number, dt: number, events: SimEvent[]) => void;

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
  /** Kanagawa only: dark key-lines on every hard edge of static geometry, in this colour. */
  outlined?: string;
  /** Kanagawa only: URL of a tileable paper-grain image laid over the stage (multiply blend). */
  grain?: string;
  /** The Champion in this world's dress, local space, feet at the origin, about 1.5 units tall. */
  champion?(g: Geo, pal: Palette): void;
  /**
   * Optional live decoration and world-specific effects: swaying flags, birds, a blinking owl, the great wave.
   * Called once per stage; return the per-frame updater. Motion must be slow and eased and honour reducedMotion.
   */
  animate?(ctx: AnimateCtx): Animator;
}
