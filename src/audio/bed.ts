import type { BedId, SceneInfo } from './manifest';
import { SCALES, fifthDegree, gridStep, hashString, mulberry32 } from './scale';
import { bedTimbre } from './sounds/worlds';
import type { Layer, Patch } from './types';

/**
 * The procedural fallback bed (§15.7): a slow pad, a drone on the root and occasional single notes chosen
 * with seeded randomness, from the world's own key, scale and tempo. It is built one bar at a time as a
 * plain patch, so the live scheduler and the offline tests play exactly the same music, and bar N of a
 * world is the same every time.
 */
export const BEATS_PER_BAR = 4;

export function barSeconds(info: SceneInfo): number {
  return gridStep(info.tempo, 4) * BEATS_PER_BAR;
}

export function bedBar(scene: BedId, info: SceneInfo, bar: number): Patch {
  const t = bedTimbre(scene);
  const rnd = mulberry32(hashString(scene) + bar * 7919);
  const beat = gridStep(info.tempo, 4);
  const len = beat * BEATS_PER_BAR;
  const n = SCALES[info.scale].length;
  const layers: Layer[] = [];

  // Pad and drone swell in over one bar, hold for one and fade over one, and a new swell starts every
  // second bar, so they overlap into a slowly shifting whole.
  if (bar % 2 === 0) {
    const colour = [2, n - 1, 1 + Math.floor(rnd() * (n - 1))][Math.floor(rnd() * 3)]!;
    const padEnv = { a: len, d: 0.01, s: 1, h: len, r: len };
    const pad = (deg: number | 'V', octave: number, gain: number, pan: number, detune: number): Layer =>
      ({ k: 'osc', wave: t.pad.wave, note: [deg, octave], detune, lp: t.pad.lp, lpTo: t.pad.lp * 1.3, gain, pan, ...padEnv });
    layers.push(pad(0, t.pad.octave, t.pad.gain, -0.3, -5), pad('V', t.pad.octave, t.pad.gain * 0.8, 0.3, 5), pad(colour, t.pad.octave + 1, t.pad.gain * 0.6, 0, 0));
    layers.push({ k: 'osc', wave: 'sine', note: [0, t.drone.octave], gain: t.drone.gain, trem: [0.11, 0.25], ...padEnv });
  }

  // Occasional notes: mostly on the beat, favouring the root and the fifth.
  for (let b = 0; b < BEATS_PER_BAR; b++) {
    if (rnd() >= t.density) continue;
    const pick = rnd();
    const deg = pick < 0.25 ? 0 : pick < 0.45 ? fifthDegree(info.scale) : Math.floor(rnd() * (n + 2));
    const at = b * beat + (rnd() < 0.25 ? beat / 2 : 0) + rnd() * 0.03;
    const gain = t.gain * (0.6 + 0.4 * rnd());
    const pan = rnd() * 0.8 - 0.4;
    if (t.voice === 'pluck') layers.push({ k: 'pluck', note: [deg, t.octave], bright: t.bright, decay: t.decay, at, gain, pan });
    else if (t.voice === 'bell') layers.push({ k: 'bell', note: [deg, t.octave], bright: t.bright, decay: t.decay, at, gain, pan });
    else {
      layers.push({ k: 'osc', wave: 'sine', note: [deg, t.octave], at, a: 0.12, d: 0.2, s: 0.7, h: t.decay * 0.4, r: t.decay * 0.5, gain, pan });
      layers.push({ k: 'noise', colour: 'pink', type: 'bandpass', f: 1800, q: 1.5, at, a: 0.08, d: 0.2, s: 0.4, h: t.decay * 0.3, r: t.decay * 0.4, gain: gain * 0.25 * (0.5 + t.bright), pan });
    }
  }
  if (t.rising) layers.push(...risingFigure(t.rising, info, bar));
  return { layers, send: 0.5 };
}

/**
 * One bar of the endless climb (see `BedTimbre.rising`). Pure and unseeded: step s of the figure is always the
 * same note, and the weights depend only on a voice's place in the span, so the loop has no seam to hear.
 */
function risingFigure(r: NonNullable<ReturnType<typeof bedTimbre>['rising']>, info: SceneInfo, bar: number): Layer[] {
  const beat = gridStep(info.tempo, 4);
  const n = SCALES[info.scale].length;
  const out: Layer[] = [];
  for (let k = 0; k < BEATS_PER_BAR / r.beats; k++) {
    const step = bar * (BEATS_PER_BAR / r.beats) + k;
    const at = k * r.beats * beat;
    const voice = (s: number, shift: number, gain: number, pan: number): void => {
      const deg = (((s % n) + n) % n) + shift;
      for (let o = 0; o < r.octaves; o++) {
        // 0 at the bottom of the span, 1 at the top: a raised cosine keeps the ends silent.
        const place = (o + (deg % n) / n + Math.floor(deg / n)) / r.octaves;
        const w = place >= 1 ? 0 : Math.sin(Math.PI * place) ** 2;
        if (w < 0.02) continue;
        out.push({ k: 'osc', wave: 'sine', note: [deg, r.lowest + o], at, a: beat * 0.5, d: beat * 0.4, s: 0.6, h: beat * (r.beats - 0.9), r: beat * 0.9, gain: gain * w, pan });
      }
    };
    voice(step, 0, r.gain, -0.25);
    if (step >= r.canon) voice(step - r.canon, fifthDegree(info.scale), r.gain * 0.6, 0.25);
  }
  return out;
}
