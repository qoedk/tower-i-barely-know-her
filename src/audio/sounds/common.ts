import { SCALES, type ScaleId } from '../scale';
import type { Layer, Patch, SoundParams } from '../types';

/** Each tower's register (§15.4): the octave its notes are written in. Low towers hold the floor, high ones sparkle. */
export const REGISTER = {
  catapult: 2, tide: 2,
  sun: 3, bell: 3,
  arcane: 4, hourglass: 4,
  archer: 5, crane: 5,
  frost: 6, storm: 6,
} as const;

/** Rising arpeggio degrees: stacked thirds in seven-note scales, an open climb in five-note ones. */
export function arpDegrees(scale: ScaleId): number[] {
  return SCALES[scale].length === 7 ? [0, 2, 4, 7, 9, 11] : [0, 2, 3, 5, 7, 8];
}

/**
 * The upgrade arpeggio (§15.4): as many rising notes as the new tier, in the tower's own timbre.
 * `voice` returns the layers of one note for a scale degree; `step` is the gap between notes in seconds.
 */
export function arp(voice: (degree: number) => Layer[], step: number, send = 0.25): (p: SoundParams) => Patch {
  return (p) => {
    const degs = arpDegrees(p.scale);
    const n = Math.max(1, Math.min(degs.length, Math.round(p.n)));
    const layers: Layer[] = [];
    for (let i = 0; i < n; i++) for (const l of voice(degs[i]!)) layers.push({ ...l, at: (l.at ?? 0) + i * step });
    return { layers, send };
  };
}
