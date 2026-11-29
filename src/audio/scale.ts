/**
 * Pure pitch and rhythm maths. No Web Audio in here, so it runs in unit tests and in the Node tools.
 */

/** Semitone offsets from the tonic. The In and Yo scales are the five-note Japanese modes named in the brief. */
export const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  in: [0, 1, 5, 7, 8],
  yo: [0, 2, 5, 7, 9],
  /** A major scale without its leading note: nothing in it pulls anywhere. The Training Ground's own. */
  hexatonic: [0, 2, 4, 5, 7, 9],
} as const;
export type ScaleId = keyof typeof SCALES;
export const SCALE_IDS = Object.keys(SCALES) as ScaleId[];

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

export function pitchClass(key: string): number {
  const i = NOTE_NAMES.indexOf(key as NoteName);
  if (i < 0) throw new Error(`Unknown key ${key}`);
  return i;
}

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** A scale degree is 0-based from the tonic; 'V' is whichever degree lies a perfect fifth above it. */
export type Degree = number | 'V';

export function fifthDegree(scale: ScaleId): number {
  const i = (SCALES[scale] as readonly number[]).indexOf(7);
  return i < 0 ? 0 : i;
}

/**
 * MIDI note for a scale degree. Degrees beyond the scale wrap into higher octaves and negative ones into
 * lower octaves. The octave is the tonic's own: octave 4 on D is D4, whatever the key.
 */
export function degreeToMidi(key: string, scale: ScaleId, degree: Degree, octave: number): number {
  const steps = SCALES[scale];
  const n = steps.length;
  const d = degree === 'V' ? fifthDegree(scale) : Math.round(degree);
  const idx = ((d % n) + n) % n;
  const oct = octave + Math.floor(d / n);
  return 12 * (oct + 1) + pitchClass(key) + steps[idx]!;
}

/** Frequency in hertz of a scale degree. */
export function noteInScale(key: string, scale: ScaleId, degree: Degree, octave: number): number {
  return midiToHz(degreeToMidi(key, scale, degree, octave));
}

/** Seconds in one grid step. A subdivision of 4 is a crotchet (one beat), 16 a semiquaver. */
export function gridStep(tempo: number, subdivision: number): number {
  return (60 / tempo) * (4 / subdivision);
}

/** The first grid line at or after `now`, on a grid that started at `origin`. */
export function nextGridTime(now: number, tempo: number, subdivision: number, origin = 0): number {
  const step = gridStep(tempo, subdivision);
  const k = Math.ceil((now - origin) / step - 1e-9);
  return origin + Math.max(0, k) * step;
}

/**
 * Light quantising (§15.4): wait for the next grid line only if it is at most `maxDelay` seconds away,
 * otherwise play at once. A sound is never moved earlier and never held longer than `maxDelay`.
 */
export function quantise(now: number, tempo: number, subdivision = 16, origin = 0, maxDelay = 0.06): number {
  const t = nextGridTime(now, tempo, subdivision, origin);
  return t - now <= maxDelay ? Math.max(t, now) : now;
}

/** Small deterministic generator for variation and for the procedural beds. Not the simulation's. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
