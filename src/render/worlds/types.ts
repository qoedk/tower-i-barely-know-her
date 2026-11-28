import type * as THREE from 'three';
import type { Palette, Role, SceneryItem } from '../../data/types';
import type { GameMap, TileType } from '../../sim/map';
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

/** One bridge as its builder sees it: the run of deck tiles between the two abutments, in world space. */
export interface BridgeSpan {
  /** The axis the deck runs along. */
  along: 'x' | 'z';
  /** MapDef bridge `style`, if the map gave one. */
  style: string | undefined;
  /** Centres and deck heights of the first and last deck tiles. The abutments are half a tile beyond them. */
  x0: number; z0: number; y0: number;
  x1: number; z1: number; y1: number;
  /** Every deck tile: the height of the walking surface, the top of whatever lies below and its terrain. */
  tiles: { x: number; z: number; y: number; ground: number; under: TileType }[];
}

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
  /**
   * This world's bridges, drawn in world space; omit for the plain deck (defaultBridge in stage.ts). The walking
   * surface must be at each tile's `y`. Keep it thin and open underneath: no parapet over 0.1, no wall between
   * deck and ground, piers only on tiles whose `under` is not road or water. See docs/MAPS.md.
   */
  bridge?(g: Geo, span: BridgeSpan, pal: Palette): void;
  /** The Champion in this world's dress, local space, feet at the origin, about 1.5 units tall. */
  champion?(g: Geo, pal: Palette): void;
  /**
   * Optional live decoration and world-specific effects: swaying flags, birds, a blinking owl, the great wave.
   * Called once per stage; return the per-frame updater. Motion must be slow and eased and honour reducedMotion.
   */
  animate?(ctx: AnimateCtx): Animator;
}
