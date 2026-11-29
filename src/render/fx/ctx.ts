import type * as THREE from 'three';
import type { Palette } from '../../data/types';
import type { GameMap } from '../../sim/map';
import type { Sim } from '../../sim/sim';
import type { ShapePool } from './pool';

export interface ViewSettings {
  theatre: 'full' | 'petals' | 'minimal';
  reducedMotion: boolean;
  quality: 'low' | 'medium' | 'high';
  /** Floating numbers over struck enemies (off unless the settings screen turns it on). */
  damageNumbers?: boolean;
  /** Colour-blind assistance: status marks are drawn larger, since their shapes carry the meaning. */
  colourBlind?: boolean;
}

/**
 * `dpr` is the most device pixels the stage draws per CSS pixel, and `pixels` the most it draws in all: the
 * resolution is the lower of the two (and never under one device pixel per CSS pixel, see `StageView.resize`).
 * A budget in pixels asks the same work of every screen: a phone has few CSS pixels and a dense panel held
 * close to the eye, so it can be drawn sharp (2 on the middle tier) for less than a desktop window costs at 1.
 */
export const QUALITY = {
  low: { dpr: 1.5, pixels: 1_000_000, particles: 250, glyphs: 1 },
  medium: { dpr: 2, pixels: 3_400_000, particles: 600, glyphs: 2 },
  high: { dpr: 3, pixels: 6_000_000, particles: 1000, glyphs: 2 },
} as const;

/** What every part of the stage view shares. The view only ever reads the simulation (§18.2). */
export interface Ctx {
  readonly sim: Sim;
  readonly map: GameMap;
  readonly pal: Palette;
  readonly camera: THREE.OrthographicCamera;
  /** Solid instanced shapes and translucent instanced shapes, refilled every frame. */
  readonly fx: ShapePool;
  readonly soft: ShapePool;
  settings: ViewSettings;
  /** Seconds of view time; stands still while the game is paused. */
  time: number;
  /** 0..1 scale of everything alive on the island; eases to 0 while the stage falls away. */
  dyn: number;
  groundY(x: number, z: number): number;
  /** World height of the top of a tower, or NaN once it is gone. */
  towerTop(id: number): number;
  /** Nudge the camera; `amount` is in world units and is clamped to 4 px (§5.4). */
  kick(amount: number): void;
}

/** Fixed effect colours that are not part of any world palette and stay clear of the signal colours (§5.2). */
export const TINT = {
  ice: '#A9D6E5',
  icePale: '#DCEFF5',
  storm: '#B8C6FF',
  stormCore: '#EEF1FF',
  sun: '#FFD7A8',
  sunCore: '#FFF3DC',
  ember: '#F08A3C',
  arcane: '#8E6BBF',
  arcanePale: '#B9A6D9',
  sand: '#D9C3A0',
  paper: '#F6EFE2',
  rope: '#A8905E',
  foam: '#F2FAFB',
  dust: '#CFC6B8',
} as const;
export const PETALS = ['#F7CAD0', '#FFE5D9', '#CDE7D8', '#DCEFF5'] as const;
