import type { Degree, ScaleId } from './scale';

/**
 * Sound definitions are plain data: a patch is a list of layers, and each layer is one voice from the
 * synthesis toolkit in synth.ts. The parameter files under sounds/ hold nothing but these records, so
 * every sound can be tuned without reading any Web Audio code.
 *
 * Shared layer fields
 *   at     seconds after the patch starts
 *   gain   peak level, linear (1 is full scale; most layers sit between 0.05 and 0.4)
 *   pan    -1 left to 1 right, added to the pan of the event that triggered the sound
 *   note   [scale degree, octave] in the current world's scale, so pitched sounds stay in key
 *   hz     a fixed frequency instead, for unpitched thuds and ticks
 *
 * Envelope: silence rises to the peak over `a` seconds, falls to the `s` level (0 to 1, default 0) over
 * `d`, stays there for `h`, then releases to silence over `r`. A layer lasts a + d + h + r seconds.
 */
export interface Env { a: number; d: number; s?: number; h?: number; r: number }
interface Base { at?: number; gain: number; pan?: number }
export interface Pitch { note?: [Degree, number]; hz?: number; /** Cents added to the pitch. */ detune?: number }

/** An oscillator with an envelope, an optional pitch glide, low-pass sweep and tremolo. */
export interface OscLayer extends Base, Pitch, Env {
  k: 'osc';
  wave: OscillatorType;
  /** Glide: the frequency ends at `to` times where it started, after `glide` seconds (default: the whole layer). */
  to?: number; glide?: number;
  /** Low-pass cutoff in hertz, sweeping to `lpTo` across the layer if given. */
  lp?: number; lpTo?: number;
  /** Tremolo as [rate in hertz, depth 0 to 1]. */
  trem?: [number, number];
}

/** Filtered noise with an envelope. Colour: white is bright, pink is even, brown is dark. */
export interface NoiseLayer extends Base, Env {
  k: 'noise';
  colour: 'white' | 'pink' | 'brown';
  type: 'lowpass' | 'bandpass' | 'highpass';
  /** Filter frequency in hertz, sweeping to `fTo` across the layer if given. */
  f: number; fTo?: number; q?: number;
}

/** A plucked string (Karplus-Strong). `bright` 0 to 1 sets the pick hardness; `decay` is its ring time in seconds. */
export interface PluckLayer extends Base, Pitch {
  k: 'pluck';
  bright: number; decay: number;
  /** Seconds of soft attack; 0 is a hard pick. */
  a?: number;
  /** Low-pass cutoff in hertz after the string: a felt-covered string rather than a wire one. */
  lp?: number;
}

/** A struck bell built from inharmonic partials. `bright` 0 to 1 adds upper partials; `decay` is the hum's ring time. */
export interface BellLayer extends Base, Pitch {
  k: 'bell';
  bright: number; decay: number;
  /** Seconds of soft attack; 0 is a hard strike. */
  a?: number;
}

/**
 * Many copies of one layer scattered over a time window: crumbles, flutters, rains of ticks.
 * `degs` moves each pitched grain by a random number of scale degrees up to that many; `cents` detunes it.
 */
export interface GrainsLayer {
  k: 'grains';
  at?: number;
  n: number; over: number;
  layer: OscLayer | NoiseLayer | PluckLayer | BellLayer;
  panSpread?: number; degs?: number; cents?: number;
  /** Grain level falls (or rises, if negative) by this many decibels across the window. */
  fade?: number;
}

export type Layer = OscLayer | NoiseLayer | PluckLayer | BellLayer | GrainsLayer;

export interface Patch {
  layers: Layer[];
  /** Share of the sound sent to the reverb, 0 to 1. */
  send?: number;
}

/** Values a sound may depend on: a count (tier, chain jump), a seed (boss id), and the current scale. */
export interface SoundParams { n: number; seed: number; scale: ScaleId }

export interface SoundDef {
  /** Sound Test grouping: a tower id, 'enemy', 'boss', 'world', 'spell' or 'ui'. */
  group: string;
  /** Either a fixed patch, or a function of the parameters for sounds whose shape depends on a number. */
  patch: Patch | ((p: SoundParams) => Patch);
  /** Minimum milliseconds between two plays of this sound (per-type rate limit). */
  gap?: number;
  /** 0 decorative, 1 normal, 2 important (never dropped for a decorative voice). */
  prio?: 0 | 1 | 2;
  /** May be delayed by up to 60 ms to land on a sixteenth note. Never set for interface or player-action sounds. */
  quant?: boolean;
  /** Random scale-degree offsets to choose from on each play, so repeats form a melody instead of a drone. */
  degs?: number[];
  /** Random detune in cents and level change in decibels per play (defaults 6 and 1.5). */
  cents?: number; jitter?: number;
  /** Example parameter used by the Sound Test and the render tests. */
  demo?: number;
}

/** `oct` shifts every register; the director lowers high keys by an octave so that all worlds sit in the same range. */
export interface Voicing { key: string; scale: ScaleId; oct?: number }
