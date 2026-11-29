import type { SceneInfo } from './manifest';
import { gridStep, nextGridTime, noteInScale, pitchClass, quantise, type Degree } from './scale';
import type { Voicing } from './types';

/** The three intensity layers over the bed (§15.4). */
export interface LayerTargets { pulse: boolean; shaker: boolean; drone: boolean }

export const LAYER_RULES = { pulseFromWave: 4, shakerFromWave: 7, fadeSeconds: 3 } as const;

/** Which layers should sound: a soft pulse from wave 4, a light shaker from wave 7, a drone while a boss lives. */
export function layerTargets(wave: number, bossAlive: boolean, inBattle: boolean): LayerTargets {
  return {
    pulse: inBattle && wave >= LAYER_RULES.pulseFromWave,
    shaker: inBattle && wave >= LAYER_RULES.shakerFromWave,
    drone: inBattle && bossAlive,
  };
}

/** Music ducking under entrances, in decibels and seconds: 3 dB for a boss (§15.4), 6 dB for 1.5 s for a mini-boss (§5.7). */
export const DUCK = { boss: { db: 3, seconds: 3 }, miniBoss: { db: 6, seconds: 1.5 } } as const;

/**
 * High keys are written an octave lower, so that "octave 4" means roughly the same register in every
 * world and the towers keep their places in the texture.
 */
export function voicingFor(info: SceneInfo): Voicing {
  return { key: info.key, scale: info.scale, oct: pitchClass(info.key) >= 7 ? -1 : 0 };
}

/** Sounds that may be quantised wait at most this long for the next sixteenth note. */
export const MAX_QUANTISE_DELAY = 0.06;

/**
 * The MusicDirector (§15.4) knows the current world's key, scale and tempo, read from the audio manifest,
 * and keeps the beat grid. Every pitched sound asks it for its notes, so a battle stays in the bed's key.
 * It holds no audio nodes; the engine does the playing.
 */
export class MusicDirector {
  info: SceneInfo = { key: 'D', scale: 'majorPentatonic', tempo: 60 };
  /** Audio-clock time of bar one, beat one. */
  origin = 0;
  wave = 0;
  bossAlive = false;
  inBattle = false;

  setScene(info: SceneInfo, origin: number): void {
    this.info = info;
    this.origin = origin;
  }

  get voicing(): Voicing {
    return voicingFor(this.info);
  }

  /** Frequency in hertz of a scale degree (0 is the tonic) in the current world's scale. */
  noteInScale(degree: Degree, octave: number): number {
    const v = this.voicing;
    return noteInScale(v.key, v.scale, degree, octave + (v.oct ?? 0));
  }

  /** The next grid line at or after `now`. A subdivision of 4 is a beat, 16 a sixteenth note. */
  nextGridTime(subdivision: number, now: number): number {
    return nextGridTime(now, this.info.tempo, subdivision, this.origin);
  }

  /** Light quantising: the next sixteenth if it is within 60 ms, otherwise now. */
  quantise(now: number): number {
    return quantise(now, this.info.tempo, 16, this.origin, MAX_QUANTISE_DELAY);
  }

  get sixteenth(): number { return gridStep(this.info.tempo, 16); }

  get targets(): LayerTargets { return layerTargets(this.wave, this.bossAlive, this.inBattle); }
}
