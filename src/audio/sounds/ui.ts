import type { Layer, Patch, SoundDef, SoundParams } from '../types';

const seq = (degs: number[], step: number, voice: (deg: number, i: number) => Layer[], send = 0.3): Patch => ({
  send,
  layers: degs.flatMap((d, i) => voice(d, i).map((l) => ({ ...l, at: (l.at ?? 0) + i * step }))),
});

/**
 * Buying a superpower resolves to the tonic (§15.4): the fifth, then the tonic chord. `n` is the tower's
 * register octave, so the cadence sits where that tower lives. Gold is the ACTIVE timbre: warm struck metal.
 * Starlight is the ALWAYS-ON timbre: glassy sines and a high shimmer.
 */
const gold = (p: SoundParams): Patch => {
  const o = Math.max(3, Math.min(5, Math.round(p.n) || 4));
  return { send: 0.45, layers: [
    { k: 'bell', note: ['V', o - 1], bright: 0.7, decay: 0.9, gain: 0.14 },
    { k: 'bell', note: [0, o], bright: 0.8, decay: 2.4, at: 0.32, gain: 0.2 },
    { k: 'bell', note: ['V', o], bright: 0.6, decay: 1.8, at: 0.34, gain: 0.08, pan: 0.3 },
    { k: 'pluck', note: [0, o + 1], bright: 0.7, decay: 0.8, at: 0.32, gain: 0.1, pan: -0.3 },
    { k: 'osc', wave: 'triangle', note: [0, o - 1], lp: 900, at: 0.32, a: 0.02, d: 1.2, r: 0.4, gain: 0.1 },
  ] };
};
const starlight = (p: SoundParams): Patch => {
  const o = Math.max(3, Math.min(5, Math.round(p.n) || 4));
  return { send: 0.6, layers: [
    { k: 'osc', wave: 'sine', note: ['V', o], a: 0.06, d: 0.4, r: 0.15, gain: 0.09 },
    { k: 'osc', wave: 'sine', note: [0, o + 1], at: 0.3, a: 0.08, d: 1.6, r: 0.6, gain: 0.11 },
    { k: 'osc', wave: 'sine', note: ['V', o + 1], at: 0.34, a: 0.1, d: 1.5, r: 0.6, gain: 0.05, pan: 0.4 },
    { k: 'osc', wave: 'sine', note: [0, o + 2], at: 0.38, a: 0.12, d: 1.4, r: 0.6, gain: 0.035, pan: -0.4 },
    { k: 'grains', at: 0.3, n: 12, over: 1.4, degs: 4, panSpread: 0.9, fade: 10, layer: { k: 'bell', note: [0, o + 2], bright: 1, decay: 0.12, gain: 0.035 } },
    { k: 'noise', colour: 'white', type: 'highpass', f: 8000, at: 0.3, a: 0.2, d: 1.2, r: 0.5, gain: 0.008 },
  ] };
};

/** Interface sounds (§15.3). None of these is ever quantised or delayed: they answer the player's own hand. */
export const UI_SOUNDS: Record<string, SoundDef> = {
  'ui.hover': { group: 'ui', gap: 40, prio: 0, jitter: 0.5, patch: { layers: [{ k: 'osc', wave: 'sine', note: [0, 6], a: 0.002, d: 0.025, r: 0.01, gain: 0.03 }] } },
  'ui.click': {
    group: 'ui', gap: 30, prio: 2, jitter: 0.5,
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: [0, 5], a: 0.001, d: 0.03, r: 0.01, gain: 0.09 },
      { k: 'noise', colour: 'white', type: 'bandpass', f: 2500, q: 2, a: 0.001, d: 0.012, r: 0.005, gain: 0.05 },
    ] },
  },
  // A stone "thock".
  'ui.place': {
    group: 'ui', prio: 2, gap: 40,
    patch: { send: 0.1, layers: [
      { k: 'osc', wave: 'sine', hz: 190, to: 0.55, a: 0.002, d: 0.07, r: 0.02, gain: 0.26 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 800, q: 1.5, a: 0.001, d: 0.03, r: 0.01, gain: 0.2 },
      { k: 'osc', wave: 'sine', note: [0, 3], a: 0.003, d: 0.18, r: 0.05, gain: 0.08 },
    ] },
  },
  'ui.sell': {
    group: 'ui', prio: 2, gap: 60,
    patch: seq([2, 0], 0.08, (d) => [{ k: 'bell', note: [d, 5], bright: 0.8, decay: 0.35, gain: 0.1 }], 0.2),
  },
  // Soft and dull, never a buzzer.
  'ui.invalid': {
    group: 'ui', prio: 2, gap: 120, jitter: 0.5,
    patch: { layers: [
      { k: 'osc', wave: 'triangle', note: [1, 3], lp: 500, a: 0.004, d: 0.07, r: 0.02, gain: 0.12 },
      { k: 'osc', wave: 'triangle', note: [0, 3], lp: 500, at: 0.09, a: 0.004, d: 0.1, r: 0.03, gain: 0.12 },
    ] },
  },
  // A glass chime.
  'ui.coin': {
    group: 'ui', gap: 90, prio: 0, degs: [0, 1, 2, 3], jitter: 2,
    patch: { send: 0.25, layers: [
      // An octave under the first design and less bright: it rings on every kill.
      { k: 'bell', note: [2, 5], bright: 0.5, decay: 0.3, a: 0.005, gain: 0.06 },
      { k: 'osc', wave: 'sine', note: [2, 6], a: 0.006, d: 0.12, r: 0.04, gain: 0.012 },
    ] },
  },
  // A woodblock.
  'ui.tick': {
    group: 'ui', prio: 2, gap: 200, jitter: 0.5, cents: 0,
    patch: { layers: [
      { k: 'osc', wave: 'sine', hz: 880, to: 0.85, a: 0.001, d: 0.045, r: 0.015, gain: 0.15 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1700, q: 5, a: 0.001, d: 0.02, r: 0.008, gain: 0.12 },
    ] },
  },
  'ui.waveStart': {
    group: 'ui', prio: 2,
    patch: { send: 0.4, layers: [
      { k: 'bell', note: [0, 4], bright: 0.7, decay: 2.2, gain: 0.2 },
      { k: 'bell', note: ['V', 4], bright: 0.5, decay: 1.4, at: 0.01, gain: 0.06 },
    ] },
  },
  'ui.waveCleared': {
    group: 'ui', prio: 2,
    patch: seq([0, 2, 4], 0.12, (d) => [{ k: 'pluck', note: [d, 4], bright: 0.3, decay: 0.9, a: 0.004, lp: 2200, gain: 0.2 }, { k: 'bell', note: [d, 5], bright: 0.4, decay: 0.6, gain: 0.05 }]),
  },
  'ui.star': {
    group: 'ui', prio: 2, gap: 100, demo: 1,
    // `n` is which star this is (1 to 3), so three stars climb.
    patch: (p) => ({ send: 0.4, layers: [
      { k: 'bell', note: [(Math.round(p.n) || 1) * 2 - 2, 5], bright: 0.9, decay: 0.9, gain: 0.14 },
      { k: 'grains', at: 0.02, n: 5, over: 0.25, degs: 3, panSpread: 0.6, fade: 8, layer: { k: 'bell', note: [4, 6], bright: 1, decay: 0.1, gain: 0.04 } },
    ] }),
  },
  'ui.rankUp': {
    group: 'ui', prio: 2,
    patch: seq([0, 2, 4, 7], 0.11, (d, i) => [
      { k: 'pluck', note: [d, 4], bright: 0.6, decay: i === 3 ? 1.6 : 0.6, gain: 0.17 },
      { k: 'bell', note: [d, 5], bright: 0.6, decay: i === 3 ? 1.8 : 0.5, gain: 0.07 },
    ], 0.4),
  },
  'ui.unlock': {
    group: 'ui', prio: 2,
    patch: { send: 0.4, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 900, q: 4, a: 0.001, d: 0.03, r: 0.01, gain: 0.12 },
      { k: 'osc', wave: 'sine', hz: 300, to: 0.7, a: 0.002, d: 0.05, r: 0.02, gain: 0.12 },
      { k: 'bell', note: [0, 5], bright: 0.8, decay: 1.2, at: 0.12, gain: 0.13 },
      { k: 'bell', note: ['V', 5], bright: 0.8, decay: 1.4, at: 0.24, gain: 0.11 },
    ] },
  },
  // A music box flourish.
  'ui.egg': {
    group: 'ui', prio: 2,
    patch: seq([4, 2, 3, 0, 2, 4, 7], 0.1, (d, i) => [
      { k: 'bell', note: [d, 6], bright: 0.5, decay: i === 6 ? 1.2 : 0.4, gain: 0.09 },
      { k: 'pluck', note: [d, 6], bright: 0.9, decay: 0.12, gain: 0.05 },
    ], 0.35),
  },
  'ui.victory': {
    group: 'ui', prio: 2,
    patch: { send: 0.5, layers: [
      ...seq([0, 2, 4, 7], 0.2, (d) => [{ k: 'bell', note: [d, 4], bright: 0.7, decay: 1.4, gain: 0.13 }, { k: 'pluck', note: [d, 4], bright: 0.5, decay: 0.8, gain: 0.1 }]).layers,
      { k: 'bell', note: [0, 3], bright: 0.6, decay: 3.5, at: 0.8, gain: 0.16 },
      { k: 'osc', wave: 'triangle', note: [0, 3], lp: 800, at: 0.8, a: 0.3, d: 1.6, s: 0.5, r: 1.2, gain: 0.08, pan: -0.3 },
      { k: 'osc', wave: 'triangle', note: ['V', 3], lp: 800, at: 0.8, a: 0.4, d: 1.5, s: 0.5, r: 1.2, gain: 0.06, pan: 0.3 },
    ] },
  },
  // Gentle: she forgives you.
  'ui.defeat': {
    group: 'ui', prio: 2,
    patch: { send: 0.5, layers: [
      ...seq([4, 2, 1, 0], 0.42, (d, i) => [{ k: 'pluck', note: [d, 3], bright: 0.3, decay: i === 3 ? 2.4 : 1.2, gain: 0.17 }]).layers,
      { k: 'osc', wave: 'sine', note: [0, 2], at: 1.26, a: 0.3, d: 1.8, r: 0.8, gain: 0.12 },
    ] },
  },
  'ui.secondWind': {
    group: 'ui', prio: 2,
    patch: { send: 0.5, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 400, fTo: 2500, q: 0.8, a: 0.5, d: 0.3, r: 0.4, gain: 0.07 },
      { k: 'bell', note: [0, 4], bright: 0.7, decay: 2, at: 0.5, gain: 0.16 },
      { k: 'bell', note: ['V', 4], bright: 0.7, decay: 2, at: 0.62, gain: 0.1 },
    ] },
  },
  'ui.powerReady': {
    group: 'ui', prio: 1, gap: 300,
    patch: { send: 0.4, layers: [
      { k: 'bell', note: ['V', 5], bright: 0.6, decay: 0.5, gain: 0.06 },
      { k: 'bell', note: [0, 6], bright: 0.6, decay: 0.8, at: 0.1, gain: 0.06 },
    ] },
  },
  'ui.power.gold': { group: 'ui', prio: 2, demo: 4, patch: gold },
  'ui.power.starlight': { group: 'ui', prio: 2, demo: 4, patch: starlight },
  // A tower silenced, frozen or stunned by a boss.
  'ui.disabled': {
    group: 'ui', prio: 1, gap: 200,
    patch: { send: 0.2, layers: [
      { k: 'osc', wave: 'triangle', note: [0, 4], to: 0.5, lp: 900, lpTo: 200, a: 0.01, d: 0.3, r: 0.08, gain: 0.12 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 1500, fTo: 200, a: 0.01, d: 0.28, r: 0.08, gain: 0.05 },
    ] },
  },
  'ui.freed': {
    group: 'ui', prio: 2, gap: 100,
    patch: { send: 0.25, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, q: 1, a: 0.004, d: 0.03, r: 0.015, gain: 0.07 },
      { k: 'pluck', note: [0, 4], bright: 0.4, decay: 0.3, a: 0.004, lp: 2200, at: 0.02, gain: 0.13 },
      { k: 'pluck', note: [2, 4], bright: 0.4, decay: 0.4, a: 0.004, lp: 2200, at: 0.09, gain: 0.13 },
    ] },
  },
  // Stand-in for an effect nobody has named yet and no tower claims.
  'ui.fx': {
    group: 'ui', prio: 0, gap: 120, quant: true, degs: [0, 2, 4],
    patch: { send: 0.3, layers: [{ k: 'osc', wave: 'sine', note: [0, 5], a: 0.01, d: 0.12, r: 0.05, gain: 0.05 }] },
  },
};

/** World, spell and Champion sounds. */
export const WORLD_SOUNDS: Record<string, SoundDef> = {
  // A leak is one low gong.
  'world.leak': {
    group: 'world', prio: 2, gap: 250,
    patch: { send: 0.45, layers: [
      { k: 'bell', note: [0, 2], bright: 0.55, decay: 2.6, gain: 0.3 },
      { k: 'osc', wave: 'sine', note: [0, 2], to: 0.98, a: 0.004, d: 0.9, r: 0.3, gain: 0.14 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 450, q: 0.6, a: 0.004, d: 0.35, r: 0.2, gain: 0.05 },
    ] },
  },
  'world.eventWarn': {
    group: 'world', prio: 1, gap: 500,
    patch: { send: 0.5, layers: [
      { k: 'osc', wave: 'triangle', note: [0, 3], lp: 600, a: 0.4, d: 0.5, s: 0.6, r: 0.6, gain: 0.08 },
      { k: 'osc', wave: 'triangle', note: [1, 3], lp: 600, at: 0.7, a: 0.4, d: 0.5, s: 0.6, r: 0.7, gain: 0.08 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 300, fTo: 900, q: 0.8, a: 1, d: 0.4, r: 0.8, gain: 0.04 },
    ] },
  },
  'world.event': {
    group: 'world', prio: 1, gap: 500,
    patch: { send: 0.4, layers: [
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 200, fTo: 600, a: 0.3, d: 0.8, s: 0.4, r: 0.9, gain: 0.2 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 700, fTo: 1800, q: 0.7, a: 0.5, d: 0.6, r: 0.9, gain: 0.07 },
      { k: 'osc', wave: 'sine', note: ['V', 2], a: 0.3, d: 1, r: 0.6, gain: 0.1 },
    ] },
  },
  // A door: a soft wooden knock here and its answer, a fifth up, from wherever the twin is.
  'world.door': {
    group: 'world', prio: 0, gap: 140, cents: 30,
    patch: { send: 0.35, layers: [
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 420, a: 0.002, d: 0.06, r: 0.05, gain: 0.1 },
      { k: 'osc', wave: 'triangle', note: [0, 3], lp: 900, a: 0.004, d: 0.12, r: 0.1, gain: 0.07 },
      { k: 'osc', wave: 'triangle', note: ['V', 3], lp: 1200, at: 0.11, a: 0.004, d: 0.14, r: 0.16, gain: 0.05, pan: 0.3 },
    ] },
  },
  // The Doorman's own door, and anything else that arrives where it was not: a longer creak and a closing note.
  'world.pocketDoor': {
    group: 'world', prio: 1, gap: 400,
    patch: { send: 0.45, layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, 2], to: 1.5, lp: 500, lpTo: 1400, a: 0.05, d: 0.3, s: 0.4, h: 0.1, r: 0.2, gain: 0.06 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 600, fTo: 1500, q: 1.2, a: 0.05, d: 0.3, r: 0.2, gain: 0.05 },
      { k: 'bell', note: ['V', 4], bright: 0.4, decay: 1.2, at: 0.42, gain: 0.12 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 300, at: 0.42, a: 0.002, d: 0.08, r: 0.06, gain: 0.14 },
    ] },
  },
  'spell.gust': {
    group: 'spell', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 400, fTo: 2600, q: 1.2, pan: -0.5, a: 0.25, d: 0.3, r: 0.3, gain: 0.3 },
      { k: 'noise', colour: 'white', type: 'bandpass', f: 1500, fTo: 5000, q: 1, pan: 0.5, at: 0.15, a: 0.3, d: 0.3, r: 0.4, gain: 0.14 },
    ] },
  },
  'spell.fallingStar': {
    group: 'spell', prio: 2,
    patch: { send: 0.4, layers: [
      { k: 'osc', wave: 'sine', note: [0, 7], to: 0.25, a: 0.02, d: 0.5, s: 0.6, r: 0.03, gain: 0.07 },
      { k: 'grains', n: 10, over: 0.5, degs: 4, panSpread: 0.5, layer: { k: 'bell', note: [0, 6], bright: 1, decay: 0.1, gain: 0.04 } },
      { k: 'osc', wave: 'sine', note: [0, 2], to: 0.5, at: 0.55, a: 0.003, d: 0.35, r: 0.08, gain: 0.3 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 500, at: 0.55, a: 0.003, d: 0.3, r: 0.1, gain: 0.2 },
    ] },
  },
  'spell.stillness': {
    group: 'spell', prio: 2,
    patch: { send: 0.6, layers: [
      { k: 'osc', wave: 'sine', note: [0, 4], a: 0.5, d: 1, s: 0.6, h: 0.5, r: 1.5, gain: 0.08 },
      { k: 'osc', wave: 'sine', note: ['V', 4], a: 0.7, d: 1, s: 0.6, h: 0.3, r: 1.5, gain: 0.06, pan: 0.4 },
      { k: 'osc', wave: 'sine', note: [0, 5], a: 0.9, d: 1, s: 0.6, h: 0.1, r: 1.5, gain: 0.04, pan: -0.4 },
      { k: 'bell', note: [0, 5], bright: 0.5, decay: 2.5, gain: 0.07 },
    ] },
  },
  'champion.arrive': {
    group: 'spell', prio: 2,
    patch: { send: 0.45, layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, 3], lp: 500, lpTo: 1100, a: 0.06, d: 0.1, s: 0.8, h: 0.2, r: 0.15, gain: 0.11 },
      { k: 'osc', wave: 'sawtooth', note: ['V', 3], lp: 500, lpTo: 1300, at: 0.4, a: 0.06, d: 0.1, s: 0.8, h: 0.6, r: 0.5, gain: 0.12 },
      { k: 'osc', wave: 'triangle', note: [0, 4], at: 0.4, a: 0.1, d: 0.1, s: 0.8, h: 0.5, r: 0.5, gain: 0.05 },
    ] },
  },
  'champion.hit': {
    group: 'spell', prio: 0, gap: 120, quant: true, cents: 50,
    patch: { layers: [
      { k: 'osc', wave: 'sine', hz: 140, to: 0.5, a: 0.006, d: 0.1, r: 0.03, gain: 0.2 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1100, q: 1.5, a: 0.005, d: 0.03, r: 0.015, gain: 0.08 },
    ] },
  },
  'champion.leave': {
    group: 'spell', prio: 1,
    patch: { send: 0.45, layers: [
      { k: 'osc', wave: 'sawtooth', note: ['V', 3], lp: 900, lpTo: 300, a: 0.06, d: 0.3, s: 0.5, r: 0.2, gain: 0.09 },
      { k: 'osc', wave: 'sawtooth', note: [0, 3], lp: 800, lpTo: 250, at: 0.35, a: 0.06, d: 0.6, s: 0.3, r: 0.5, gain: 0.09 },
    ] },
  },
};
