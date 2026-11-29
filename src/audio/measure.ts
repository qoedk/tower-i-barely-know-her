/**
 * Listening with numbers (§15.6). Pure maths on sample arrays, no Web Audio, so it runs in the browser tests,
 * in the Node tools and in unit tests alike. Everything here is a measurement of how loud, how bright and how
 * sudden a rendered sound is; docs/audio/ holds the tables made with it.
 */

export const db = (x: number): number => 20 * Math.log10(Math.max(x, 1e-9));

export function mono(chans: Float32Array[]): Float32Array {
  const n = chans[0]?.length ?? 0;
  const out = new Float32Array(n);
  for (const c of chans) for (let i = 0; i < n; i++) out[i]! += c[i]! / chans.length;
  return out;
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const tr = re[i]!; re[i] = re[j]!; re[j] = tr; const ti = im[i]!; im[i] = im[j]!; im[j] = ti; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi;
        re[a]! += xr; im[a]! += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export interface Spectrum {
  /** Energy-weighted mean frequency in hertz: the "centre of brightness". */
  centroid: number;
  /** Share of the energy above 2 kHz and above 4 kHz, 0 to 1. Small phone speakers exaggerate exactly this band. */
  above2k: number; above4k: number;
}

/** Averaged power spectrum of the whole signal (Hann windows of 2048 samples, half overlapping; loud frames weigh more). */
export function spectrum(x: Float32Array, rate: number): Spectrum {
  const N = 2048;
  const power = new Float64Array(N / 2);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = 0; s < Math.max(1, x.length - N / 2); s += N / 2) {
    for (let i = 0; i < N; i++) { re[i] = (x[s + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1))); im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < N / 2; k++) power[k]! += re[k]! ** 2 + im[k]! ** 2;
  }
  let total = 0, weighted = 0, hi2 = 0, hi4 = 0;
  for (let k = 1; k < N / 2; k++) {
    const f = (k * rate) / N;
    if (f < 20) continue;
    const p = power[k]!;
    total += p; weighted += p * f;
    if (f >= 2000) hi2 += p;
    if (f >= 4000) hi4 += p;
  }
  if (total <= 0) return { centroid: 0, above2k: 0, above4k: 0 };
  return { centroid: weighted / total, above2k: hi2 / total, above4k: hi4 / total };
}

function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]!; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/** The K-weighting of ITU-R BS.1770: a high shelf for the head, then a high-pass. */
function kWeight(x: Float32Array, rate: number): Float32Array {
  let K = Math.tan((Math.PI * 1681.9744509555319) / rate);
  const Vh = 10 ** (3.99984385397 / 20), Vb = Vh ** 0.499666774155, Q = 0.7071752369554193;
  let a0 = 1 + K / Q + K * K;
  const shelved = biquad(x, (Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  K = Math.tan((Math.PI * 38.13547087613982) / rate);
  const Q2 = 0.5003270373253953;
  a0 = 1 + K / Q2 + K * K;
  return biquad(shelved, 1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q2 + K * K) / a0);
}

/**
 * Loudness in LUFS (ITU-R BS.1770-4): K-weighted, in 400 ms blocks, gated at -70 LUFS and then 10 LU under the
 * mean. With `gated` false, or for anything shorter than a block, it is the plain K-weighted level of the whole
 * signal, which is the fair figure for one short sound.
 */
export function loudness(chans: Float32Array[], rate: number, gated = true): number {
  const k = chans.map((c) => kWeight(c, rate));
  const n = k[0]?.length ?? 0;
  const block = Math.floor(rate * 0.4), hop = Math.floor(rate * 0.1);
  const lufs = (ms: number): number => -0.691 + 10 * Math.log10(Math.max(ms, 1e-12));
  const meanSquare = (from: number, to: number): number => {
    let sum = 0;
    for (const c of k) { let s = 0; for (let i = from; i < to; i++) s += c[i]! * c[i]!; sum += s / (to - from); }
    return sum;
  };
  if (!gated || n < block * 2) return n ? lufs(meanSquare(0, n)) : -120;
  const blocks: number[] = [];
  for (let s = 0; s + block <= n; s += hop) blocks.push(meanSquare(s, s + block));
  const loud = blocks.filter((b) => lufs(b) > -70);
  if (!loud.length) return -120;
  const gate = lufs(loud.reduce((a, b) => a + b, 0) / loud.length) - 10;
  const kept = loud.filter((b) => lufs(b) > gate);
  return lufs(kept.reduce((a, b) => a + b, 0) / (kept.length || 1));
}

/**
 * Roughly what a small phone speaker does to a signal: nothing much below 400 Hz comes out (a 12 dB per octave
 * high-pass). Measuring after it shows the mix as most players hear it, with the low thuds gone and the top left bare.
 */
export function phoneSpeaker(x: Float32Array, rate: number): Float32Array {
  const w = (2 * Math.PI * 400) / rate, alpha = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w), a0 = 1 + alpha;
  return biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0);
}

export interface Onset {
  /** Milliseconds from the first audible sample (2% of the peak) to 90% of the peak. */
  attackMs: number;
  /** The largest jump of the level within any 2 ms, as a share of the peak: 1 is a click, 0.2 a 10 ms fade-in. */
  sharpness: number;
}

/** How suddenly a sound arrives, from a peak-hold envelope (which follows rises exactly and ignores the waveform's own zero crossings). */
export function onset(chans: Float32Array[], rate: number): Onset {
  const n = chans[0]?.length ?? 0;
  const hop = Math.max(1, Math.round(rate * 0.00025));
  const hold = Math.round((rate * 0.02) / hop);
  const frames = Math.ceil(n / hop);
  const raw = new Float32Array(frames);
  for (const c of chans) for (let i = 0; i < n; i++) { const v = Math.abs(c[i]!); const f = (i / hop) | 0; if (v > raw[f]!) raw[f] = v; }
  const env = new Float32Array(frames);
  let peak = 0;
  for (let f = 0; f < frames; f++) {
    let m = 0;
    for (let j = Math.max(0, f - hold); j <= f; j++) if (raw[j]! > m) m = raw[j]!;
    env[f] = m;
    if (m > peak) peak = m;
  }
  if (peak <= 0) return { attackMs: 0, sharpness: 0 };
  let first = 0, top = 0;
  while (first < frames && env[first]! < peak * 0.02) first++;
  top = first;
  while (top < frames && env[top]! < peak * 0.9) top++;
  const span = Math.round((rate * 0.002) / hop);
  let jump = 0;
  for (let f = 0; f < frames; f++) jump = Math.max(jump, env[f]! - (f >= span ? env[f - span]! : 0));
  return { attackMs: ((top - first) * hop * 1000) / rate, sharpness: jump / peak };
}

export interface SoundReport extends Spectrum, Onset {
  /** Sample peak in dBFS, RMS in dBFS over the audible part, and K-weighted level in LUFS over the same part. */
  peakDb: number; rmsDb: number; lufs: number;
  /** Seconds from the first to the last sample within 60 dB of the peak. */
  seconds: number;
  /** Centroid in hertz after `phoneSpeaker`: where the sound sits on a phone. */
  phoneCentroid: number;
}

/** Everything the mix report says about one rendered sound. */
export function report(chans: Float32Array[], rate: number): SoundReport {
  const n = chans[0]?.length ?? 0;
  let peak = 0;
  for (const c of chans) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(c[i]!));
  const floor = Math.max(1e-6, peak * 0.001);
  let from = n, to = 0;
  for (const c of chans) for (let i = 0; i < n; i++) if (Math.abs(c[i]!) > floor) { if (i < from) from = i; if (i > to) to = i; }
  if (to <= from) return { peakDb: -120, rmsDb: -120, lufs: -120, seconds: 0, phoneCentroid: 0, centroid: 0, above2k: 0, above4k: 0, attackMs: 0, sharpness: 0 };
  const cut = chans.map((c) => c.subarray(from, to + 1));
  let sum = 0;
  for (const c of cut) for (let i = 0; i < c.length; i++) sum += c[i]! * c[i]!;
  return {
    peakDb: db(peak), rmsDb: db(Math.sqrt(sum / (cut.length * cut[0]!.length))), lufs: loudness(cut, rate, false),
    seconds: (to - from) / rate, ...spectrum(mono(cut), rate), ...onset(cut, rate),
    phoneCentroid: spectrum(phoneSpeaker(mono(cut), rate), rate).centroid,
  };
}

export interface MixReport extends Spectrum {
  /** Integrated (gated) loudness in LUFS and sample peak in dBFS. */
  lufs: number; peakDb: number;
  /** The same loudness and spectrum after `phoneSpeaker`. */
  phone: Spectrum & { lufs: number };
}

/** A whole stem or mix: gated loudness, peak and spectrum. */
export function mixReport(chans: Float32Array[], rate: number): MixReport {
  let peak = 0;
  for (const c of chans) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]!));
  const phone = chans.map((c) => phoneSpeaker(c, rate));
  return { lufs: loudness(chans, rate), peakDb: db(peak), ...spectrum(mono(chans), rate), phone: { lufs: loudness(phone, rate), ...spectrum(mono(phone), rate) } };
}

/** The most voices sounding at once and the average over the span, from a list of voice start and end times. */
export function voiceCount(voices: { start: number; end: number }[], seconds: number): { max: number; mean: number } {
  const edges = voices.flatMap((v) => [[v.start, 1], [Math.min(v.end, seconds), -1]] as [number, number][]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0, max = 0, area = 0, last = 0;
  for (const [t, d] of edges) { area += now * (t - last); last = t; now += d; if (now > max) max = now; }
  return { max, mean: seconds > 0 ? area / seconds : 0 };
}
