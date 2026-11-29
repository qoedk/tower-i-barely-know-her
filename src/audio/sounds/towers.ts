import { mulberry32 } from '../scale';
import type { Layer, SoundDef } from '../types';
import { REGISTER as R, arp, arpDegrees } from './common';

/**
 * Tower sounds (§15.2). Every tower has a family of four: fire, impact, upgrade and power (its ACTIVE
 * superpower). See ../types.ts for what each field means. Levels are deliberately low: a busy battle
 * plays many of these at once.
 *
 * Fire and impact are the sounds a battle repeats many times a second, so they are the CALM set (1.2.2, after
 * the owner found the battle "too loud and shrill" on a phone): sines, triangles, muted plucks and bells and
 * pink or brown noise, never a sawtooth, a square or white noise; pitched an octave under the tower's own
 * register (which the upgrade and superpower sounds keep); no attack shorter than 5 ms. The browser tests hold
 * every one of them to a ceiling on brightness and suddenness (tests/e2e/audio.spec.ts, docs/audio/).
 */
export const TOWER_SOUNDS: Record<string, SoundDef> = {
  // ---- Archer: a soft breath and a muted pluck (a kalimba, not a "thwip"); a wooden "tok"; Arrowstorm rains quiet ticks.
  'tower.archer.fire': {
    group: 'archer', gap: 110, quant: true, degs: [0, 2, 4],
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1100, fTo: 500, q: 1.1, a: 0.008, d: 0.05, r: 0.03, gain: 0.05 },
      { k: 'pluck', note: [0, R.archer - 1], bright: 0.3, decay: 0.22, a: 0.006, lp: 1800, gain: 0.11 },
      { k: 'osc', wave: 'sine', note: [0, R.archer - 1], a: 0.008, d: 0.12, r: 0.04, gain: 0.04 },
    ] },
  },
  'tower.archer.impact': {
    group: 'archer', gap: 130, prio: 0, quant: true, cents: 40,
    patch: { layers: [
      { k: 'osc', wave: 'sine', hz: 330, to: 0.65, a: 0.006, d: 0.06, r: 0.03, gain: 0.08 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 650, q: 2, a: 0.006, d: 0.035, r: 0.015, gain: 0.06 },
    ] },
  },
  'tower.archer.upgrade': {
    group: 'archer', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'pluck', note: [d, R.archer - 1], bright: 0.35, decay: 0.5, a: 0.004, lp: 2200, gain: 0.22 }], 0.11),
  },
  'tower.archer.power': {
    group: 'archer', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 600, fTo: 2400, q: 0.8, a: 0.3, d: 0.3, r: 0.3, gain: 0.07 },
      { k: 'grains', at: 0.3, n: 40, over: 5.6, panSpread: 0.9, degs: 4, layer: { k: 'pluck', note: [2, R.archer - 1], bright: 0.4, decay: 0.09, a: 0.004, lp: 2200, gain: 0.08 } },
      { k: 'grains', at: 0.4, n: 24, over: 5.5, panSpread: 0.9, cents: 300, layer: { k: 'osc', wave: 'sine', hz: 330, to: 0.65, a: 0.005, d: 0.04, r: 0.015, gain: 0.05 } },
    ] },
  },

  // ---- Catapult: a low creak and a breath of air; a sine thud with a soft crumble; Mountainfall rolls across the field.
  'tower.catapult.fire': {
    group: 'catapult', gap: 180,
    patch: { layers: [
      { k: 'osc', wave: 'triangle', hz: 70, to: 1.5, lp: 320, trem: [27, 0.6], a: 0.03, d: 0.18, r: 0.08, gain: 0.08 },
      { k: 'osc', wave: 'sine', note: [0, R.catapult], a: 0.015, d: 0.3, r: 0.06, gain: 0.08 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 450, fTo: 900, at: 0.12, a: 0.08, d: 0.22, r: 0.15, gain: 0.05 },
    ] },
  },
  'tower.catapult.impact': {
    group: 'catapult', gap: 160, quant: true,
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: ['V', R.catapult], to: 0.5, a: 0.008, d: 0.24, r: 0.06, gain: 0.14 },
      { k: 'osc', wave: 'triangle', note: ['V', R.catapult + 1], to: 0.6, lp: 500, a: 0.008, d: 0.1, r: 0.04, gain: 0.05 },
      { k: 'grains', at: 0.03, n: 6, over: 0.3, panSpread: 0.3, cents: 500, fade: 9, layer: { k: 'noise', colour: 'brown', type: 'bandpass', f: 520, q: 1.3, a: 0.006, d: 0.04, r: 0.015, gain: 0.08 } },
    ] },
  },
  'tower.catapult.upgrade': {
    group: 'catapult', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.catapult + 1], a: 0.005, d: 0.3, r: 0.08, gain: 0.2 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 500, q: 2, a: 0.002, d: 0.04, r: 0.01, gain: 0.1 },
    ], 0.14),
  },
  'tower.catapult.power': {
    group: 'catapult', prio: 2,
    patch: { send: 0.15, layers: [
      // The rumble starts on the left and ends on the right, as if the boulder crossed the island.
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 140, fTo: 70, pan: -0.6, a: 0.4, d: 1.4, s: 0.3, h: 0.3, r: 0.8, gain: 0.3 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 120, fTo: 60, pan: 0.6, at: 1.1, a: 0.9, d: 1.2, s: 0.4, h: 0.3, r: 1.2, gain: 0.3 },
      { k: 'osc', wave: 'sine', note: [0, R.catapult], a: 0.5, d: 2.4, s: 0.4, r: 1.2, gain: 0.12 },
      { k: 'grains', at: 0.3, n: 14, over: 3.4, panSpread: 0.7, cents: 400, layer: { k: 'osc', wave: 'sine', hz: 62, to: 0.6, a: 0.004, d: 0.15, r: 0.04, gain: 0.16 } },
    ] },
  },

  // ---- Frost Obelisk: a small muted bell cluster; soft "tinks"; Absolute Zero swells backwards into silence.
  'tower.frost.fire': {
    group: 'frost', gap: 200, quant: true, degs: [0, 1, 2],
    patch: { send: 0.3, layers: [
      { k: 'bell', note: [0, R.frost - 1], bright: 0.4, decay: 0.5, a: 0.008, gain: 0.08 },
      { k: 'bell', note: [2, R.frost - 1], bright: 0.4, decay: 0.45, a: 0.008, at: 0.04, gain: 0.055 },
      { k: 'bell', note: [4, R.frost - 1], bright: 0.45, decay: 0.4, a: 0.008, at: 0.08, gain: 0.04 },
      { k: 'osc', wave: 'sine', note: ['V', R.frost - 1], a: 0.04, d: 0.25, r: 0.1, gain: 0.012 },
    ] },
  },
  'tower.frost.impact': {
    group: 'frost', gap: 120, prio: 0, quant: true, degs: [0, 1, 2, 3],
    patch: { send: 0.2, layers: [{ k: 'bell', note: [4, R.frost - 1], bright: 0.35, decay: 0.14, a: 0.006, gain: 0.07 }] },
  },
  'tower.frost.upgrade': {
    group: 'frost', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'bell', note: [d, R.frost - 1], bright: 0.8, decay: 0.7, gain: 0.16 }], 0.1, 0.4),
  },
  'tower.frost.power': {
    group: 'frost', prio: 2,
    // No reverb: the swell has to stop dead.
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: [0, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.07 },
      { k: 'osc', wave: 'sine', note: [2, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.06, pan: -0.4 },
      { k: 'osc', wave: 'sine', note: [4, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.05, pan: 0.4 },
      { k: 'osc', wave: 'sine', note: [0, R.frost], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.035 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 5000, fTo: 9000, a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.035 },
      { k: 'grains', n: 16, over: 2.1, panSpread: 0.8, degs: 3, fade: -14, layer: { k: 'bell', note: [2, R.frost], bright: 1, decay: 0.1, gain: 0.06 } },
    ] },
  },

  // ---- Storm Spire: a rising hum, then a soft knock and a muted bell; a mallet note per chain jump, each a scale step higher.
  'tower.storm.fire': {
    group: 'storm', gap: 180, quant: true, degs: [0, 2, 3],
    patch: { send: 0.15, layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.storm - 3], to: 2, lp: 700, a: 0.11, d: 0.02, s: 0.9, r: 0.03, gain: 0.07 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1200, fTo: 600, q: 0.9, at: 0.12, a: 0.006, d: 0.06, r: 0.03, gain: 0.08 },
      { k: 'bell', note: [0, R.storm - 1], bright: 0.4, decay: 0.2, a: 0.006, at: 0.12, gain: 0.06 },
    ] },
  },
  'tower.storm.impact': {
    group: 'storm', gap: 70, prio: 0, quant: true, demo: 3,
    patch: (p) => {
      // One scale step higher per chain jump, but never past an octave and a bit: a run of mallet notes, not a whistle.
      const deg = Math.min(8, Math.max(0, Math.round(p.n)));
      return { send: 0.15, layers: [
        { k: 'osc', wave: 'triangle', note: [deg, R.storm - 2], to: 1.04, lp: 1600, a: 0.006, d: 0.07, r: 0.03, gain: 0.08 },
        { k: 'osc', wave: 'sine', note: [deg, R.storm - 2], a: 0.006, d: 0.05, r: 0.02, gain: 0.03 },
      ] };
    },
  },
  'tower.storm.upgrade': {
    group: 'storm', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.storm - 1], lp: 2400, a: 0.005, d: 0.2, r: 0.05, gain: 0.14 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1600, q: 1, a: 0.004, d: 0.02, r: 0.01, gain: 0.04 },
    ], 0.09),
  },
  'tower.storm.power': {
    group: 'storm', prio: 2,
    // Heaven's Verdict: a slow sequence of distant cracks, so mostly reverb.
    patch: () => {
      const rnd = mulberry32(12);
      const layers: Layer[] = [];
      for (let i = 0; i < 6; i++) {
        const at = i * 0.5 + rnd() * 0.12;
        const pan = rnd() * 1.4 - 0.7;
        layers.push({ k: 'noise', colour: 'pink', type: 'bandpass', f: 900 + rnd() * 500, q: 0.7, at, pan, a: 0.006, d: 0.12, r: 0.05, gain: 0.16 });
        layers.push({ k: 'noise', colour: 'brown', type: 'lowpass', f: 220, at: at + 0.03, pan, a: 0.01, d: 0.5, r: 0.2, gain: 0.16 });
      }
      return { layers, send: 0.7 };
    },
  },

  // ---- Sun Prism: a warm drone of two detuned triangles that brightens; a soft crackle; Supernova opens into a chord.
  'tower.sun.fire': {
    group: 'sun', gap: 600,
    patch: { send: 0.2, layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: -7, lp: 450, lpTo: 1400, a: 0.08, d: 0.1, s: 0.8, h: 0.25, r: 0.25, gain: 0.045, pan: -0.2 },
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: 7, lp: 450, lpTo: 1400, a: 0.08, d: 0.1, s: 0.8, h: 0.25, r: 0.25, gain: 0.045, pan: 0.2 },
    ] },
  },
  'tower.sun.impact': {
    group: 'sun', gap: 140, prio: 0, quant: true,
    patch: { layers: [{ k: 'grains', n: 4, over: 0.16, cents: 500, panSpread: 0.2, layer: { k: 'noise', colour: 'pink', type: 'bandpass', f: 1200, q: 1.2, a: 0.008, d: 0.03, r: 0.015, gain: 0.1 } }] },
  },
  'tower.sun.upgrade': {
    group: 'sun', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.sun + 1], detune: -6, lp: 900, lpTo: 2600, a: 0.02, d: 0.3, r: 0.12, gain: 0.1 },
      { k: 'osc', wave: 'triangle', note: [d, R.sun + 1], detune: 6, lp: 900, lpTo: 2600, a: 0.02, d: 0.3, r: 0.12, gain: 0.1 },
    ], 0.13),
  },
  'tower.sun.power': {
    group: 'sun', prio: 2,
    patch: { send: 0.35, layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: -7, lp: 400, lpTo: 3200, a: 0.6, d: 0.5, s: 0.8, h: 3.4, r: 1.5, gain: 0.07, pan: -0.3 },
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: 7, lp: 400, lpTo: 3200, a: 0.6, d: 0.5, s: 0.8, h: 3.4, r: 1.5, gain: 0.07, pan: 0.3 },
      { k: 'osc', wave: 'triangle', note: ['V', R.sun], lp: 600, lpTo: 3200, at: 0.9, a: 0.8, d: 0.4, s: 0.8, h: 2.4, r: 1.5, gain: 0.055, pan: 0.5 },
      { k: 'osc', wave: 'triangle', note: [2, R.sun + 1], lp: 700, lpTo: 3500, at: 1.8, a: 0.8, d: 0.4, s: 0.8, h: 1.5, r: 1.5, gain: 0.045, pan: -0.5 },
      { k: 'osc', wave: 'sine', note: [0, R.sun + 2], at: 2.7, a: 0.9, d: 0.3, s: 0.8, h: 0.6, r: 1.5, gain: 0.03 },
    ] },
  },

  // ---- Arcane Shrine: a breathy swell and a falling glide; a soft "whomp" with a reversed tail; Unmaking is six notes vanishing downward.
  'tower.arcane.fire': {
    group: 'arcane', gap: 160, quant: true, degs: [0, 1, 2],
    patch: { send: 0.3, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 900, q: 1.1, a: 0.08, d: 0.15, r: 0.12, gain: 0.04 },
      { k: 'osc', wave: 'sine', note: [4, R.arcane], to: 0.5, glide: 0.3, a: 0.025, d: 0.28, r: 0.06, gain: 0.08 },
    ] },
  },
  'tower.arcane.impact': {
    group: 'arcane', gap: 140, prio: 0, quant: true,
    patch: { send: 0.25, layers: [
      { k: 'osc', wave: 'sine', note: [0, R.arcane - 1], to: 0.5, a: 0.01, d: 0.14, r: 0.05, gain: 0.13 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 800, q: 1, at: 0.1, a: 0.24, d: 0.005, s: 1, r: 0.03, gain: 0.035 },
    ] },
  },
  'tower.arcane.upgrade': {
    group: 'arcane', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'sine', note: [d, R.arcane], a: 0.02, d: 0.35, r: 0.1, gain: 0.16 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, q: 1.5, a: 0.03, d: 0.1, r: 0.05, gain: 0.03 },
    ], 0.13, 0.4),
  },
  'tower.arcane.power': {
    group: 'arcane', prio: 2,
    patch: { send: 0.5, layers: [5, 4, 3, 2, 1, 0].flatMap((deg, i): Layer[] => [
      { k: 'osc', wave: 'sine', note: [deg, R.arcane], to: 0.97, at: i * 0.22, a: 0.01, d: 0.35, r: 0.1, gain: 0.13 - i * 0.015, pan: -0.5 + i * 0.2 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 2200 - i * 250, q: 1.5, at: i * 0.22, a: 0.12, d: 0.005, s: 1, r: 0.012, gain: 0.03 },
    ]) },
  },

  // ---- Bell Tower: a real bell from inharmonic partials, struck quietly; Toll is one deep bell, Grand Peal a full peal in the world's scale.
  'tower.bell.fire': {
    group: 'bell', gap: 400,
    patch: { send: 0.35, layers: [{ k: 'bell', note: [0, R.bell + 1], bright: 0.45, decay: 1.4, a: 0.008, gain: 0.1 }] },
  },
  // The brief gives the Bell Tower no impact. This faint overtone exists for effects that name the tower
  // without a sound of their own.
  'tower.bell.impact': {
    group: 'bell', gap: 200, prio: 0, quant: true,
    patch: { send: 0.3, layers: [{ k: 'bell', note: ['V', R.bell + 2], bright: 0.4, decay: 0.5, a: 0.008, gain: 0.045 }] },
  },
  'tower.bell.toll': {
    group: 'bell', prio: 2, gap: 500,
    patch: { send: 0.45, layers: [
      { k: 'bell', note: [0, R.bell], bright: 0.5, decay: 4, gain: 0.26 },
      { k: 'osc', wave: 'sine', note: [0, R.bell - 1], a: 0.004, d: 1.2, r: 0.3, gain: 0.08 },
    ] },
  },
  'tower.bell.upgrade': {
    group: 'bell', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'bell', note: [d, R.bell + 1], bright: 0.7, decay: 1.2, gain: 0.17 }], 0.16, 0.4),
  },
  'tower.bell.power': {
    group: 'bell', prio: 2,
    // A peal: the scale rung downwards twice, then the deep bell underneath.
    patch: (p) => {
      const n = p.scale === 'dorian' || p.scale === 'phrygian' || p.scale === 'aeolian' ? 8 : 6;
      const layers: Layer[] = [{ k: 'bell', note: [0, R.bell], bright: 0.5, decay: 5, gain: 0.2 }];
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < n; i++) {
          layers.push({ k: 'bell', note: [n - 1 - i, R.bell + 1], bright: 0.75, decay: 1.8, at: 0.15 + (round * n + i) * 0.22, gain: 0.1, pan: -0.6 + (1.2 * i) / (n - 1) });
        }
      }
      return { layers, send: 0.45 };
    },
  },

  // ---- Tide Engine: a wooden "clunk", then a slow swell of filtered noise; a wash and a hiss; Tsunami has a sub-bass floor.
  'tower.tide.fire': {
    group: 'tide', gap: 250,
    patch: { send: 0.15, layers: [
      { k: 'osc', wave: 'sine', hz: 180, to: 0.6, a: 0.006, d: 0.05, r: 0.03, gain: 0.11 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 600, q: 2, a: 0.006, d: 0.025, r: 0.015, gain: 0.06 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 300, fTo: 800, at: 0.08, a: 0.35, d: 0.3, r: 0.3, gain: 0.07 },
      { k: 'osc', wave: 'sine', note: [0, R.tide], at: 0.08, a: 0.2, d: 0.5, r: 0.2, gain: 0.07 },
    ] },
  },
  'tower.tide.impact': {
    group: 'tide', gap: 200, prio: 0, quant: true,
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 1000, fTo: 300, a: 0.03, d: 0.4, r: 0.2, gain: 0.08 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1800, q: 0.7, at: 0.25, a: 0.1, d: 0.3, r: 0.2, gain: 0.012 },
    ] },
  },
  'tower.tide.upgrade': {
    group: 'tide', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'sine', note: [d, R.tide + 1], a: 0.02, d: 0.35, r: 0.12, gain: 0.2 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 900, fTo: 400, a: 0.02, d: 0.15, r: 0.08, gain: 0.05 },
    ], 0.15),
  },
  'tower.tide.power': {
    group: 'tide', prio: 2,
    patch: { send: 0.2, layers: [
      // It measured 10 dB hotter than any other superpower (docs/audio/mix-before.md), so every layer came down by about 5 dB in 1.2.2.
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 150, fTo: 500, a: 1.5, d: 1.5, s: 0.5, h: 0.5, r: 1.5, gain: 0.17 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 500, fTo: 1500, q: 0.7, a: 2, d: 1, s: 0.5, r: 1.5, gain: 0.06 },
      { k: 'noise', colour: 'pink', type: 'highpass', f: 2500, at: 2, a: 0.8, d: 1, s: 0.3, r: 1.2, gain: 0.02 },
      { k: 'osc', wave: 'sine', note: [0, R.tide], a: 1.2, d: 2, s: 0.6, h: 0.5, r: 1.3, gain: 0.11 },
      { k: 'osc', wave: 'sine', note: ['V', R.tide], a: 1.6, d: 1.8, s: 0.6, h: 0.3, r: 1.3, gain: 0.05 },
    ] },
  },

  // ---- Hourglass: a soft run of sand and a muted pluck; a quick tape-rewind rise. Yesterday also replays recent sound backwards (engine.ts).
  'tower.hourglass.fire': {
    group: 'hourglass', gap: 160, quant: true, degs: [0, 2, 4],
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1700, q: 0.8, a: 0.02, d: 0.12, r: 0.08, gain: 0.03 },
      { k: 'pluck', note: [0, R.hourglass], bright: 0.35, decay: 0.1, a: 0.006, lp: 1800, gain: 0.1 },
      { k: 'osc', wave: 'sine', hz: 700, to: 0.8, a: 0.006, d: 0.02, r: 0.01, gain: 0.03 },
    ] },
  },
  'tower.hourglass.impact': {
    group: 'hourglass', gap: 140, prio: 0, quant: true,
    patch: { layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.hourglass - 1], to: 2, lp: 1200, a: 0.02, d: 0.14, s: 0.6, r: 0.04, gain: 0.07 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 600, fTo: 1600, q: 1.5, a: 0.02, d: 0.13, s: 0.5, r: 0.04, gain: 0.04 },
    ] },
  },
  'tower.hourglass.upgrade': {
    group: 'hourglass', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'pluck', note: [d, R.hourglass], bright: 0.4, decay: 0.3, a: 0.004, lp: 2200, gain: 0.22 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1700, q: 0.8, a: 0.01, d: 0.08, r: 0.04, gain: 0.03 },
    ], 0.12),
  },
  'tower.hourglass.power': {
    group: 'hourglass', prio: 2,
    patch: { send: 0.3, layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, R.hourglass - 1], to: 4, lp: 1200, a: 0.3, d: 0.8, s: 0.7, r: 0.1, gain: 0.06 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 500, fTo: 4000, q: 2, a: 0.9, d: 0.2, s: 0.8, r: 0.05, gain: 0.06 },
      { k: 'grains', at: 0.1, n: 10, over: 1, degs: 4, fade: -8, panSpread: 0.6, layer: { k: 'pluck', note: [0, R.hourglass], bright: 0.4, decay: 0.08, a: 0.004, lp: 2200, gain: 0.09 } },
    ] },
  },

  // ---- Crane Loft: soft paper flutters; a dull paper pat; Murmuration is a hundred overlapping flutters.
  'tower.crane.fire': {
    group: 'crane', gap: 130, quant: true, degs: [0, 1, 3],
    patch: { layers: [
      { k: 'grains', n: 4, over: 0.12, cents: 300, panSpread: 0.15, layer: { k: 'noise', colour: 'pink', type: 'bandpass', f: 1100, fTo: 1900, q: 1.2, a: 0.006, d: 0.022, r: 0.012, gain: 0.09 } },
      { k: 'pluck', note: [2, R.crane - 1], bright: 0.25, decay: 0.12, a: 0.006, lp: 1800, gain: 0.07 },
    ] },
  },
  'tower.crane.impact': {
    group: 'crane', gap: 130, prio: 0, quant: true, cents: 60,
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, q: 1.2, a: 0.005, d: 0.03, r: 0.015, gain: 0.1 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 700, q: 2, a: 0.006, d: 0.04, r: 0.015, gain: 0.07 },
    ] },
  },
  'tower.crane.upgrade': {
    group: 'crane', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'pluck', note: [d, R.crane - 1], bright: 0.35, decay: 0.35, a: 0.004, lp: 2200, gain: 0.22 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1300, fTo: 2100, q: 1.2, a: 0.005, d: 0.03, r: 0.012, gain: 0.05 },
    ], 0.1),
  },
  'tower.crane.power': {
    group: 'crane', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'grains', n: 100, over: 6.5, cents: 700, panSpread: 0.95, layer: { k: 'noise', colour: 'pink', type: 'bandpass', f: 1200, fTo: 2200, q: 1.2, a: 0.008, d: 0.03, r: 0.015, gain: 0.16 } },
      { k: 'grains', at: 0.2, n: 14, over: 6, degs: 4, panSpread: 0.8, layer: { k: 'pluck', note: [0, R.crane - 1], bright: 0.3, decay: 0.2, a: 0.004, lp: 2200, gain: 0.06 } },
    ] },
  },
};

/**
 * Sounds every tower shares. `tower.downgrade` (1.2.2) answers a downgrade action: the Frost Obelisk's upgrade
 * bells, softened and quieter, falling instead of rising. `n` is the tier the tower had (1 to 4): that many notes.
 */
export const SHARED_TOWER_SOUNDS: Record<string, SoundDef> = {
  'tower.downgrade': {
    group: 'ui', prio: 2, gap: 80, demo: 3,
    patch: (p) => {
      const count = Math.max(1, Math.min(4, Math.round(p.n)));
      const degs = arpDegrees(p.scale).slice(0, count).reverse();
      return { send: 0.3, layers: degs.map((d, i): Layer => ({ k: 'bell', note: [d, R.frost - 1], bright: 0.5, decay: 0.7, a: 0.005, at: i * 0.11, gain: 0.1 })) };
    },
  },
};
