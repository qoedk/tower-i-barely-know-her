import { spawnSync } from 'node:child_process';
import { NOTE_NAMES, SCALES, pitchClass, type ScaleId } from '../../src/audio/scale';
import { FFMPEG } from './common';

const RATE = 11025;

/** Decode any audio file to mono float samples at a low rate, which is plenty for pitch and pulse. */
export function decodeMono(path: string): Float32Array {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg could not decode ${path}`);
  const b = r.stdout as Buffer;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 4)).slice();
}

/** Energy per pitch class over the whole file, from a Goertzel filter per semitone (C2 to B6). */
export function chroma(x: Float32Array): number[] {
  const N = 4096;
  const out = new Array<number>(12).fill(0);
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
  for (let midi = 36; midi < 96; midi++) {
    const w = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / RATE;
    const c = 2 * Math.cos(w);
    let sum = 0;
    for (let s = 0; s + N <= x.length; s += N / 2) {
      let s1 = 0;
      let s2 = 0;
      for (let i = 0; i < N; i++) {
        const s0 = x[s + i]! * win[i]! + c * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      sum += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2));
    }
    out[midi % 12]! += sum;
  }
  const total = out.reduce((a, b) => a + b, 0) || 1;
  return out.map((v) => v / total);
}

/**
 * How well the audio fits a scale: the share of pitch energy that falls on the scale's notes, for each of
 * the twelve possible tonics. Modes that share a note set cannot be told apart this way, and do not need to
 * be: the sound effects only have to share the bed's notes.
 */
export function scaleFit(ch: number[], key: string, scale: ScaleId): { requestedFit: number; bestKey: string; bestFit: number } {
  const fitAt = (pc: number): number => (SCALES[scale] as readonly number[]).reduce((a, st) => a + ch[(pc + st) % 12]!, 0);
  const req = pitchClass(key);
  let best = req;
  for (let pc = 0; pc < 12; pc++) if (fitAt(pc) > fitAt(best) + 1e-9) best = pc;
  return { requestedFit: fitAt(req), bestKey: NOTE_NAMES[best]!, bestFit: fitAt(best) };
}

/** Tempo estimate from the autocorrelation of the onset envelope, searched between 40 and 160 BPM. */
export function estimateTempo(x: Float32Array): number {
  const hop = 256;
  const n = Math.floor(x.length / hop);
  const env = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    let e = 0;
    for (let j = 0; j < hop; j++) e += x[i * hop + j]! ** 2;
    e = Math.log1p(1000 * Math.sqrt(e / hop));
    env[i] = Math.max(0, e - prev);
    prev = e;
  }
  const fps = RATE / hop;
  let bestBpm = 0;
  let bestV = -1;
  for (let bpm = 40; bpm <= 160; bpm += 0.5) {
    const lag = (60 / bpm) * fps;
    const l0 = Math.floor(lag);
    const f = lag - l0;
    let v = 0;
    for (let i = 0; i + l0 + 1 < n; i++) v += env[i]! * (env[i + l0]! * (1 - f) + env[i + l0 + 1]! * f);
    if (v > bestV) { bestV = v; bestBpm = bpm; }
  }
  return bestBpm;
}
