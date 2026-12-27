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
  /** Movable clues must disappear together with their base models. */
  curiositiesActive(): boolean;
  /** The authored spot chosen for egg `i` this run. */
  eggSpot(i: number): { x: number; y: number; z: number };
  reducedMotion: boolean;
  /**
   * Where the camera stands now, in radians: `yaw` is its bearing from +z towards +x, `pitch` its elevation. It
   * changes when the window changes shape (DECISIONS 37), so art that only works from the camera's own angle
   * should read it every frame and rebuild when it moves.
   */
  view(): { yaw: number; pitch: number };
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

/**
 * How one sky shape moves by itself. Every kind runs as a CSS animation on the compositor and may be combined
 * with others, except that only one of `sway`, `cross` and `slide` applies to a shape (they share its transform).
 * Lengths are in vmin. Keep it slow: the sky must never draw the eye away from the island.
 */
export interface SkyMotion {
  /**
   * `sway`: eases to and fro by `x`, `y` either side of where it was drawn (a cloud that hangs).
   * `cross`: travels the width of the sky and comes back in from the other edge, out of sight (a cloud that
   *   passes). The shape must be placed with `left:` in % or vw; `x: -1` sends it right to left.
   * `slide`: for a strip with a repeating background that overhangs the sky: moves by exactly one tile
   *   (`x`, `y`) and starts again, which cannot be seen (swell lines, falling snow, petals).
   * `bob`: rises and settles by `y` (and `x`) either side of its place (swell, anything afloat).
   * `breathe`: fades to `amount` (0 to 0.6) below its drawn opacity and back (aurora, mist, heat haze).
   */
  kind: 'sway' | 'cross' | 'slide' | 'bob' | 'breathe';
  /** Seconds for one pass (`cross`, `slide`) or one swing from end to end (`sway`, `bob`, `breathe`). */
  period: number;
  x?: number;
  y?: number;
  amount?: number;
}

/** One background shape: CSS for an absolutely positioned div inside the sky layer of its depth. */
export interface SkyShape {
  css: string;
  /** Older form of `motion: { kind: 'sway', period: drift }`. */
  drift?: number;
  /**
   * Which parallax layer it sits in: 0 far (sun, moon, the far cone), 1 mid (hills, pillars, aurora), 2 near
   * (clouds, mist bands), 3 front (swell lines, petals, snow; left out on the low quality tier). Deeper layers
   * shift less when the camera moves. Without it a drifting shape is near and a still one is far. Shapes that
   * touch an edge of the sky should overhang it by about 8% so that a shifted layer never shows a gap.
   * A shape needs no motion of its own to take part: its layer sways on the slow tide and follows the camera.
   */
  depth?: 0 | 1 | 2 | 3;
  motion?: SkyMotion | SkyMotion[];
  /**
   * Optional handle, written to the element as `data-name` (tests, and shapes that must agree with each other:
   * Kanagawa's `cone` stands on its `horizon`). The CSS may use `var(--foot)`, the height in pixels of the band
   * along the bottom of the screen that the interface's bars cover, to keep a horizon clear of them.
   */
  name?: string;
}

export interface WorldArt {
  scenery: Record<string, (g: Geo, item: SceneryItem, y: number, pal: Palette) => void>;
  /** Her. Must be the tallest, most ornate object on the island (about 3 to 4 units). */
  monument(g: Geo, pal: Palette): void;
  /** Enemy skins per role; omitted roles use the default skin. */
  skins?: Partial<Record<Role, Skin>>;
  /** Easter egg models by EggDef.id, local space, roughly 0.3 units across. */
  eggs?: Record<string, (g: Geo, pal: Palette) => void>;
  /**
   * Set when the art is an optical trick that only works from the exact diagonal (1, 1, 1). The stage then keeps
   * the classic isometric camera on every screen instead of turning it to show the island larger (DECISIONS 37).
   */
  diagonalOnly?: boolean;
  /** Large slow background shapes in parallax layers behind the island (see src/render/fx/sky.ts). */
  skyShapes?: SkyShape[];
  /** Kanagawa only: dark key-lines on every hard edge of static geometry, in this colour. */
  outlined?: string;
  /** Kanagawa only: URL of a tileable paper-grain image laid over the stage (multiply blend). */
  grain?: string;
  /**
   * This world's bridges, drawn in world space; omit for the plain deck (defaultBridge in stage.ts). The walking
   * surface must be at each tile's `y`. Keep it thin and open underneath: no parapet over 0.1, no wall between
   * deck and ground, piers only on tiles whose `under` is not road or water. See .claude/rules/worlds-and-maps.md.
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
