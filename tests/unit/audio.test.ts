import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { barSeconds, bedBar } from '../../src/audio/bed';
import { DUCK, MAX_QUANTISE_DELAY, MusicDirector, ROTATION, layerTargets, nextInRotation } from '../../src/audio/director';
import { FALLBACK_SCENES, ManifestSchema, SCENE_IDS, sceneInfo, trackFor } from '../../src/audio/manifest';
import { SILENT_EVENTS, createMapContext, fxSound, mapEvent, panOf } from '../../src/audio/mapping';
import { loudness, onset, spectrum, voiceCount } from '../../src/audio/measure';
import { SCALES, degreeToMidi, fifthDegree, gridStep, midiToHz, mulberry32, nextGridTime, noteInScale, quantise } from '../../src/audio/scale';
import { Budget, COMBAT, FAMILY, REVERB_RETURN, crowdGain, softLimit } from '../../src/audio/sfx';
import { SOUNDS, TOWER_SOUND_KINDS, combatFamily, listSounds, resolvePatch } from '../../src/audio/sounds';
import { REGISTER } from '../../src/audio/sounds/common';
import { BED_TIMBRES } from '../../src/audio/sounds/worlds';
import { layerLength, patchDuration } from '../../src/audio/synth';
import type { Layer } from '../../src/audio/types';
import { MAX_VOICES, VoiceLimiter } from '../../src/audio/voices';
import { TOWER_IDS } from '../../src/data/types';
import { audioStrings } from '../../src/i18n/parts/audio';
import { t as tr } from '../../src/i18n/en';
import type { EventType, SimEvent } from '../../src/sim/types';

const ev = (type: EventType, s = '', v = 0, id = 0): SimEvent => ({ type, s, id, v, x: 5, z: 5, x2: 0, z2: 0 });

// Kept in step with EventType by the `satisfies` below: a new event type fails to compile until it is listed.
const ALL_EVENTS = {
  towerPlaced: 1, towerUpgraded: 1, towerSold: 1, powerChosen: 1, powerUsed: 1, powerReady: 1, fire: 1, hit: 1, status: 1, enemySpawn: 1,
  enemyDied: 1, leak: 1, coins: 1, countdown: 1, waveStart: 1, waveCleared: 1, autosave: 1, bossEnter: 1, bossTelegraph: 1, bossAbility: 1,
  bossDied: 1, towerDisabled: 1, towerFreed: 1, spell: 1, champion: 1, championEnd: 1, egg: 1, stageEventWarn: 1, stageEvent: 1, victory: 1,
  defeat: 1, secondWind: 1, fx: 1, invalid: 1,
} satisfies Record<EventType, 1>;

describe('scale maths', () => {
  test('degrees map to the right notes', () => {
    expect(degreeToMidi('D', 'dorian', 0, 4)).toBe(62);
    expect(degreeToMidi('D', 'dorian', 2, 4)).toBe(65); // F
    expect(degreeToMidi('D', 'dorian', 7, 4)).toBe(74); // wraps to D5
    expect(degreeToMidi('D', 'dorian', -1, 4)).toBe(60); // C below
    expect(degreeToMidi('A', 'yo', 5, 3)).toBe(69); // five-note scale wraps after five
    expect(degreeToMidi('D', 'in', 1, 4)).toBe(63); // E flat
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(noteInScale('A', 'minorPentatonic', 0, 4)).toBeCloseTo(440, 6);
  });

  test('every scale has a perfect fifth and V finds it', () => {
    for (const id of Object.keys(SCALES) as (keyof typeof SCALES)[]) {
      expect(SCALES[id][fifthDegree(id)]).toBe(7);
      expect(degreeToMidi('D', id, 'V', 3) - degreeToMidi('D', id, 0, 3)).toBe(7);
    }
  });

  test('every note a scale can produce is in that scale', () => {
    for (const id of Object.keys(SCALES) as (keyof typeof SCALES)[]) {
      for (let d = -9; d < 20; d++) expect(SCALES[id] as readonly number[]).toContain((((degreeToMidi('F', id, d, 4) - 5) % 12) + 12) % 12);
    }
  });
});

describe('grid and quantising', () => {
  test('grid step and next grid time', () => {
    expect(gridStep(60, 4)).toBe(1);
    expect(gridStep(60, 16)).toBe(0.25);
    expect(nextGridTime(0.26, 60, 16)).toBeCloseTo(0.5, 9);
    expect(nextGridTime(0.5, 60, 16)).toBeCloseTo(0.5, 9);
    expect(nextGridTime(10.01, 120, 4, 10)).toBeCloseTo(10.5, 9);
    expect(nextGridTime(3, 60, 4, 10)).toBe(10); // before the origin, the first line is the origin
  });

  test('quantising waits at most 60 ms and never moves a sound earlier', () => {
    expect(quantise(0.21, 60)).toBeCloseTo(0.25, 9); // 40 ms to the line: wait
    expect(quantise(0.1, 60)).toBe(0.1); // 150 ms to the line: play now
    for (const tempo of [54, 56, 58, 60, 66, 72]) {
      for (let t = 0; t < 4; t += 0.0137) {
        const q = quantise(t, tempo, 16, 0.3);
        expect(q).toBeGreaterThanOrEqual(t);
        expect(q - t).toBeLessThanOrEqual(MAX_QUANTISE_DELAY + 1e-9);
      }
    }
  });

  test('the director reads its scene and keeps high keys in the same register', () => {
    const d = new MusicDirector();
    d.setScene({ key: 'D', scale: 'dorian', tempo: 66 }, 2);
    expect(d.noteInScale(0, 4)).toBeCloseTo(midiToHz(62), 6);
    expect(d.nextGridTime(4, 2.01)).toBeCloseTo(2 + 60 / 66, 9);
    d.setScene({ key: 'A', scale: 'yo', tempo: 60 }, 0);
    expect(d.noteInScale(0, 4)).toBeCloseTo(220, 6);
    expect(d.quantise(0.21)).toBeCloseTo(0.25, 9);
  });

  test('intensity layers follow the wave and the boss', () => {
    expect(layerTargets(3, false, true)).toEqual({ pulse: false, shaker: false, drone: false });
    expect(layerTargets(4, false, true)).toEqual({ pulse: true, shaker: false, drone: false });
    expect(layerTargets(7, true, true)).toEqual({ pulse: true, shaker: true, drone: true });
    expect(layerTargets(9, true, false)).toEqual({ pulse: false, shaker: false, drone: false });
    expect(DUCK.boss.db).toBe(3);
    expect(DUCK.miniBoss).toEqual({ db: 6, seconds: 1.5 });
  });
});

describe('manifest', () => {
  const manifest = ManifestSchema.parse(JSON.parse(readFileSync('public/audio/manifest.json', 'utf8')));

  test('has the menu theme and a calm bed for every world, in the keys the brief asks for', () => {
    for (const scene of SCENE_IDS) {
      const t = trackFor(manifest, scene, false);
      expect(t, scene).not.toBeNull();
      expect(t!.role).toBe(scene === 'menu' ? 'theme' : 'calm');
      expect(t!.scale).toBe(FALLBACK_SCENES[scene].scale);
      expect(t!.tempo).toBe(FALLBACK_SCENES[scene].tempo);
      // The key is the requested one unless the analysis of the recording moved it (§15.5).
      if (!t!.measured || t!.measured.key !== t!.key) expect(t!.key).toBe(FALLBACK_SCENES[scene].key);
      expect(t!.loopOverlap).toBe(4);
      expect(sceneInfo(manifest, scene)).toEqual({ key: t!.key, scale: t!.scale, tempo: t!.tempo });
    }
    expect(sceneInfo(null, 'egypt')).toEqual({ key: 'E', scale: 'phrygian', tempo: 60 });
  });

  test('recordings exist, are small, and passed the objective checks', () => {
    for (const t of manifest.tracks) {
      if (!t.file) { expect(t.source).toBe('procedural'); continue; }
      expect(t.source).not.toBe('procedural');
      expect(t.model).toBeTruthy();
      const bytes = readFileSync(`public/audio/${t.file}`).byteLength;
      expect(bytes).toBeGreaterThan(500_000);
      expect(bytes).toBeLessThan(3_500_000);
      const want = t.role === 'calm' ? 120 : 90;
      expect(Math.abs(t.seconds - want)).toBeLessThanOrEqual(want * 0.1);
      expect(t.loudness!).toBeGreaterThanOrEqual(-25);
      expect(t.loudness!).toBeLessThanOrEqual(-21);
      expect(t.truePeak!).toBeLessThanOrEqual(-2);
    }
  });

  test('prompts never name a game, studio, artist or band, and every track has a name', () => {
    for (const t of manifest.tracks) {
      expect(t.prompt).toMatch(/^Instrumental ambient underscore/);
      expect(t.prompt).toMatch(/No vocals/);
      // Looked up as the Sound Test does, in the merged table: a world's own part file may name its bed.
      expect(tr(`track.${t.id}`), t.id).not.toBe(`track.${t.id}`);
    }
  });

  test('rejects a malformed entry', () => {
    expect(() => ManifestSchema.parse({ version: 1, tracks: [{ id: 'x' }] })).toThrow();
  });
});

describe('voice limiting', () => {
  test('never more than 16 voices, and important sounds steal from decorative ones', () => {
    const v = new VoiceLimiter<number>();
    for (let i = 0; i < MAX_VOICES; i++) {
      expect(v.request(`a${i}`, 0, 0, 0)).toEqual({ stolen: null });
      v.add(`a${i}`, 5 + i, 0, i);
    }
    expect(v.active).toBe(16);
    // Same priority: the voice nearest its end is cut.
    const r = v.request('b', 1, 0, 0)!;
    expect(r.stolen).toBe(0);
    v.add('b', 9, 0, 100);
    expect(v.active).toBe(16);
    // A decorative sound cannot displace important ones.
    const w = new VoiceLimiter<number>(2);
    w.request('x', 0, 2, 0); w.add('x', 5, 2, 1);
    w.request('y', 0, 2, 0); w.add('y', 5, 2, 2);
    expect(w.request('z', 1, 0, 0)).toBeNull();
    expect(w.request('z', 1, 2, 0)!.stolen).toBe(1);
  });

  test('finished voices free their slots', () => {
    const v = new VoiceLimiter<number>(1);
    v.request('a', 0, 1, 0); v.add('a', 1, 1, 1);
    expect(v.request('b', 2, 0, 0)).toEqual({ stolen: null });
  });

  test('per-type rate limit', () => {
    const v = new VoiceLimiter<number>();
    expect(v.request('tick', 1, 1, 100)).not.toBeNull();
    expect(v.request('tick', 1.05, 1, 100)).toBeNull();
    expect(v.request('tock', 1.05, 1, 100)).not.toBeNull();
    expect(v.request('tick', 1.1, 1, 100)).not.toBeNull();
  });
});

describe('the calm mix (1.2.2: the owner found the battle too loud and shrill)', () => {
  const combat = Object.keys(SOUNDS).filter((id) => combatFamily(id) !== null);

  test('the sounds a battle repeats are the combat set, and cues are not', () => {
    for (const id of TOWER_IDS) {
      expect(combatFamily(`tower.${id}.fire`)).toBe('fire');
      expect(combatFamily(`tower.${id}.impact`)).toBe('impact');
      expect(combatFamily(`tower.${id}.power`)).toBeNull();
    }
    for (const role of ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute']) expect(combatFamily(`enemy.${role}.death`)).toBe('death');
    for (const id of ['enemy.brute.step', 'enemy.parry', 'ui.coin', 'ui.fx', 'champion.hit']) expect(combatFamily(id), id).toBe('other');
    for (const id of ['tower.archer.upgrade', 'tower.frost.upgrade', 'tower.downgrade', 'ui.power.gold', 'boss.entrance.big', 'world.leak', 'ui.waveCleared', 'ui.egg', 'ui.click', 'ui.place', 'tower.bell.toll', 'spell.gust']) expect(combatFamily(id), id).toBeNull();
    expect(combat.length).toBeGreaterThanOrEqual(30);
  });

  test('combat sounds are built only from soft material: no saw, square or white noise, nothing high, no instant attack', () => {
    for (const id of combat) {
      for (const scale of ['dorian', 'in', 'majorPentatonic'] as const) {
        const check = (l: Layer): void => {
          if (l.k === 'grains') { check(l.layer); return; }
          if (l.k === 'osc') {
            expect(['sine', 'triangle'], `${id} wave`).toContain(l.wave);
            expect(l.a, `${id} attack`).toBeGreaterThanOrEqual(0.005);
          } else if (l.k === 'noise') {
            expect(l.colour, `${id} noise`).not.toBe('white');
            expect(Math.max(l.f, l.fTo ?? 0), `${id} filter`).toBeLessThanOrEqual(2000);
            expect(l.type, `${id} filter type`).not.toBe('highpass');
            expect(l.a, `${id} attack`).toBeGreaterThanOrEqual(0.005);
          } else {
            expect(l.bright, `${id} brightness`).toBeLessThanOrEqual(0.5);
            expect(l.a ?? 0, `${id} attack`).toBeGreaterThanOrEqual(0.005);
          }
          // Nothing is written above octave 6, and fixed pitches are thuds and taps, not whistles.
          if (l.k !== 'noise') {
            if (l.note) expect(l.note[1], `${id} octave`).toBeLessThanOrEqual(6);
            else expect(l.hz, `${id} pitch`).toBeLessThanOrEqual(800);
          }
        };
        resolvePatch(SOUNDS[id]!, { n: 12, seed: 3, scale }).layers.forEach(check);
      }
      // Every one is rate-limited, however many towers fire.
      expect(SOUNDS[id]!.gap, `${id} gap`).toBeGreaterThanOrEqual(60);
    }
  });

  test('fire and impact are never written above octave 5, and every tower keeps its own patch', () => {
    for (const id of TOWER_IDS) {
      for (const kind of ['fire', 'impact'] as const) {
        const octaves = resolvePatch(SOUNDS[`tower.${id}.${kind}`]!, { n: 3, seed: 1, scale: 'dorian' }).layers
          .flatMap((l) => (l.k === 'grains' ? [l.layer] : [l])).flatMap((l) => (l.k !== 'noise' && l.note ? [l.note[1]] : []));
        for (const o of octaves) expect(o, `tower.${id}.${kind}`).toBeLessThanOrEqual(5);
      }
    }
    // The ten fire sounds are ten different patches.
    expect(new Set(TOWER_IDS.map((id) => JSON.stringify(resolvePatch(SOUNDS[`tower.${id}.fire`]!, { n: 1, seed: 1, scale: 'dorian' })))).size).toBe(TOWER_IDS.length);
  });

  test('each family has a budget of plays per second that game speed cannot raise', () => {
    const run = (b: Budget, perSecond: number, seconds: number, scale = 1): number => {
      let played = 0;
      for (let i = 0; i < perSecond * seconds; i++) if (b.has(i / perSecond, scale)) { b.spend(); played++; }
      return played;
    };
    for (const f of Object.values(FAMILY)) {
      // A battle asking for a hundred a second gets the budget, plus the first burst.
      expect(run(new Budget(f.rate, f.burst), 100, 10)).toBeLessThanOrEqual(f.rate * 10 + f.burst);
      expect(run(new Budget(f.rate, f.burst), 300, 10, 0.8)).toBeLessThanOrEqual(f.rate * 8 + f.burst);
      // A quiet battle is not thinned at all.
      expect(run(new Budget(f.rate, f.burst), 1, 10)).toBe(10);
    }
    const perSecond = Object.values(FAMILY).reduce((a, f) => a + f.rate, 0);
    expect(perSecond).toBeLessThanOrEqual(14);
    expect(Object.values(FAMILY).reduce((a, f) => a + f.voices, 0)).toBeLessThan(MAX_VOICES);
    expect(COMBAT.speedGap).toBeGreaterThan(0);
    expect(COMBAT.speedRate).toBeGreaterThan(0);
  });

  test('family voice limits: the newcomer replaces the voice of its family nearest its end, and cues are left alone', () => {
    const v = new VoiceLimiter<string>();
    v.request('cue', 0, 2, 0); v.add('cue', 9, 2, 'cue');
    for (const [name, end] of [['a', 3], ['b', 1], ['c', 2]] as const) { expect(v.request(name, 0, 0, 0, 'impact', 3)).toEqual({ stolen: null }); v.add(name, end, 0, name, 'impact'); }
    expect(v.count(0, 'impact')).toBe(3);
    expect(v.request('d', 0.5, 0, 0, 'impact', 3)).toEqual({ stolen: 'b' });
    v.add('d', 4, 0, 'd', 'impact');
    expect(v.count(0.5, 'impact')).toBe(3);
    expect(v.count(0.5)).toBe(3); // the cue is not a combat voice
    expect(v.active).toBe(4);
    // Another family has its own room.
    expect(v.request('e', 0.5, 0, 0, 'fire', 3)).toEqual({ stolen: null });
  });

  test('a crowd turns each newcomer down, and the soft limiter never passes its ceiling', () => {
    expect(crowdGain(0)).toBe(1);
    for (let n = 1; n < 16; n++) expect(crowdGain(n)).toBeLessThan(crowdGain(n - 1));
    expect(crowdGain(8)).toBeLessThan(0.5);
    let last = -1;
    for (let x = -1; x <= 1; x += 0.01) {
      const y = softLimit(x);
      if (Math.abs(x) <= COMBAT.knee) expect(y).toBeCloseTo(x, 9);
      expect(Math.abs(y)).toBeLessThan(COMBAT.ceiling);
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
    // The bus only ever takes brightness away, and the reverb comes back quieter than it went in before.
    expect(COMBAT.lowpass).toBeLessThanOrEqual(4000);
    expect(COMBAT.shelfDb).toBeLessThan(0);
    expect(REVERB_RETURN).toBeLessThanOrEqual(0.4);
  });

  test('the measurements measure: brightness, loudness, attack and voices', () => {
    const rate = 44100;
    const sine = (hz: number, amp: number, seconds = 1): Float32Array => Float32Array.from({ length: rate * seconds }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / rate));
    const low = spectrum(sine(1000, 0.5), rate);
    expect(low.centroid).toBeGreaterThan(950);
    expect(low.centroid).toBeLessThan(1050);
    expect(low.above2k).toBeLessThan(0.01);
    const mid = spectrum(sine(3000, 0.5), rate);
    expect(mid.above2k).toBeGreaterThan(0.99);
    expect(mid.above4k).toBeLessThan(0.01);
    expect(spectrum(sine(6000, 0.5), rate).above4k).toBeGreaterThan(0.99);
    // BS.1770: a full-scale 1 kHz sine in both channels reads about 0 LUFS, so one at -20 dB reads about -20.
    const s = sine(1000, 0.1, 3);
    expect(loudness([s, s], rate)).toBeGreaterThan(-20.5);
    expect(loudness([s, s], rate)).toBeLessThan(-19.5);
    expect(loudness([s, s], rate) - loudness([s.map((v) => v / 2), s.map((v) => v / 2)], rate)).toBeCloseTo(6.02, 1);
    // A click is as sharp as a sound can be; a 10 ms fade-in is not.
    const click = sine(500, 0.5, 0.2);
    expect(onset([click], rate).sharpness).toBeGreaterThan(0.9);
    const soft = click.map((v, i) => v * Math.min(1, i / (rate * 0.01)));
    expect(onset([soft], rate).sharpness).toBeLessThan(0.35);
    expect(onset([soft], rate).attackMs).toBeGreaterThan(6);
    expect(onset([soft], rate).attackMs).toBeLessThan(11);
    expect(voiceCount([{ start: 0, end: 2 }, { start: 1, end: 3 }, { start: 1.5, end: 1.6 }], 4)).toEqual({ max: 3, mean: (2 + 2 + 0.1) / 4 });
  });
});

describe('sound definitions', () => {
  test('every tower has a fire, impact, upgrade and power sound in its own group', () => {
    for (const id of TOWER_IDS) {
      for (const kind of TOWER_SOUND_KINDS) {
        const def = SOUNDS[`tower.${id}.${kind}`];
        expect(def, `tower.${id}.${kind}`).toBeDefined();
        expect(def!.group).toBe(id);
      }
      expect(REGISTER[id]).toBeGreaterThanOrEqual(2);
    }
  });

  test('registers follow the brief: low floor, sustaining middle, high sparkle', () => {
    expect(REGISTER.catapult).toBe(REGISTER.tide);
    expect(REGISTER.catapult).toBeLessThan(REGISTER.sun);
    expect(REGISTER.sun).toBe(REGISTER.bell);
    expect(REGISTER.bell).toBeLessThan(REGISTER.arcane);
    expect(REGISTER.arcane).toBe(REGISTER.hourglass);
    expect(REGISTER.hourglass).toBeLessThan(REGISTER.archer);
    expect(REGISTER.archer).toBe(REGISTER.crane);
    expect(REGISTER.crane).toBeLessThan(REGISTER.frost);
    expect(REGISTER.frost).toBe(REGISTER.storm);
  });

  test('every sound resolves to a well-formed patch in every scale, and has a name', () => {
    const name = (id: string): unknown => id.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], audioStrings.sound);
    const groups = audioStrings.soundGroup as Record<string, string>;
    for (const { id, group } of listSounds()) {
      expect(typeof name(id), `sound.${id}`).toBe('string');
      expect(groups[group], group).toBeTruthy();
      for (const scale of Object.keys(SCALES) as (keyof typeof SCALES)[]) {
        const patch = resolvePatch(SOUNDS[id]!, { n: SOUNDS[id]!.demo ?? 1, seed: 7, scale });
        expect(patch.layers.length).toBeGreaterThan(0);
        const d = patchDuration(patch);
        expect(d, id).toBeGreaterThan(0.01);
        expect(d, id).toBeLessThan(8);
        const check = (l: Layer): void => {
          if (l.k === 'grains') { expect(l.n).toBeGreaterThan(0); check(l.layer); return; }
          expect(l.gain, id).toBeGreaterThan(0);
          expect(l.gain, id).toBeLessThanOrEqual(0.4);
          expect(layerLength(l)).toBeGreaterThan(0);
          if (l.k !== 'noise') expect(l.note !== undefined || l.hz !== undefined, `${id} needs a pitch`).toBe(true);
        };
        patch.layers.forEach(check);
      }
    }
  });

  test('an upgrade plays as many notes as the new tier', () => {
    for (const id of TOWER_IDS) {
      const def = SOUNDS[`tower.${id}.upgrade`]!;
      const starts = (n: number): number => new Set(resolvePatch(def, { n, seed: 1, scale: 'dorian' }).layers.map((l) => Math.round((l.at ?? 0) * 1000))).size;
      for (const tier of [1, 2, 3, 4]) expect(starts(tier), `${id} tier ${tier}`).toBe(tier);
    }
  });

  test('a downgrade is the upgrade figure falling: quieter, soft bells, as many notes as the tier the tower had', () => {
    const def = SOUNDS['tower.downgrade']!;
    expect(def.group).toBe('ui');
    expect(def.quant).toBeFalsy();
    for (const tier of [1, 2, 3, 4]) {
      const ls = resolvePatch(def, { n: tier, seed: 1, scale: 'dorian' }).layers;
      expect(ls.length).toBe(tier);
      const degs = ls.map((l) => (l.k === 'bell' ? (l.note![0] as number) : NaN));
      expect(degs).toEqual([...degs].sort((x, y) => y - x));
      expect(ls.every((l) => l.k === 'bell' && l.bright <= 0.5 && (l.a ?? 0) >= 0.005 && l.gain < 0.16)).toBe(true);
    }
  });

  test('interface sounds and player actions are never quantised', () => {
    for (const [id, def] of Object.entries(SOUNDS)) if (def.group === 'ui' && id !== 'ui.fx') expect(def.quant, id).toBeFalsy();
    for (const type of ['towerPlaced', 'towerUpgraded', 'towerSold', 'powerChosen', 'powerUsed', 'spell', 'egg', 'invalid'] as const) {
      expect(mapEvent(ev(type, type === 'towerUpgraded' || type === 'powerUsed' ? 'archer' : 'gust', 2), createMapContext())[0]!.own, type).toBe(true);
    }
  });
});

describe('event to sound mapping', () => {
  test('every event type that should sound does, with a sound that exists', () => {
    for (const type of Object.keys(ALL_EVENTS) as EventType[]) {
      const s = type === 'fire' || type === 'towerUpgraded' || type === 'powerUsed' ? 'archer' : type === 'status' ? 'frozen' : type === 'spell' ? 'gust' : type === 'enemyDied' ? 'runner' : 'x';
      const calls = mapEvent(ev(type, s, 3), createMapContext());
      if (SILENT_EVENTS.includes(type)) expect(calls, type).toEqual([]);
      else {
        expect(calls.length, type).toBeGreaterThan(0);
        for (const c of calls) expect(SOUNDS[c.id], `${type} -> ${c.id}`).toBeDefined();
      }
    }
  });

  test('every tower id maps for fire, upgrade, power and unknown effects', () => {
    for (const id of TOWER_IDS) {
      const ctx = createMapContext((n) => (n === 42 ? id : null));
      expect(mapEvent(ev('fire', id), ctx)[0]!.id).toBe(`tower.${id}.fire`);
      expect(mapEvent(ev('towerUpgraded', id, 3), ctx)[0]).toMatchObject({ id: `tower.${id}.upgrade`, n: 3 });
      expect(mapEvent(ev('powerUsed', id), ctx)[0]!.id).toBe(`tower.${id}.power`);
      // An effect nobody has named still sounds like the tower that made it.
      expect(mapEvent(ev('fx', 'somethingNew', 0, 42), ctx)[0]!.id).toBe(`tower.${id}.impact`);
      expect(mapEvent(ev('fx', `${id}Burst`), createMapContext())[0]!.id).toBe(`tower.${id}.impact`);
      const gold = mapEvent(ev('powerChosen', 'active', 0, 42), ctx)[0]!;
      expect(gold).toMatchObject({ id: 'ui.power.gold', n: Math.max(3, Math.min(5, REGISTER[id])) });
      expect(mapEvent(ev('powerChosen', 'alwaysOn', 0, 42), ctx)[0]!.id).toBe('ui.power.starlight');
    }
  });

  test('named and descriptive effects', () => {
    expect(mapEvent(ev('fx', 'chain', 4), createMapContext())[0]).toMatchObject({ id: 'tower.storm.impact', n: 4 });
    expect(fxSound('stoneImpact', null).id).toBe('tower.catapult.impact');
    expect(fxSound('heavensVerdict', null).id).toBe('tower.storm.power');
    expect(fxSound('grandPeal', 'bell').id).toBe('tower.bell.power');
    expect(fxSound('toll', 'bell').id).toBe('tower.bell.toll');
    expect(fxSound('tsunamiWall', null).id).toBe('tower.tide.power');
    expect(fxSound('murmuration', 'crane').id).toBe('tower.crane.power');
    expect(fxSound('whoKnows', null).id).toBe('ui.fx');
    expect(mapEvent(ev('fire', 'notATowerYet'), createMapContext())[0]!.id).toBe('ui.fx');
  });

  test('impacts are credited to the tower of that damage family that fired last', () => {
    const ctx = createMapContext();
    expect(mapEvent(ev('hit', 'physical'), ctx)[0]!.id).toBe('tower.archer.impact');
    mapEvent(ev('fire', 'crane'), ctx);
    mapEvent(ev('fire', 'storm'), ctx);
    expect(mapEvent(ev('hit', 'physical'), ctx)[0]!.id).toBe('tower.crane.impact');
    expect(mapEvent(ev('hit', 'elemental'), ctx)[0]!.id).toBe('tower.storm.impact');
    expect(mapEvent(ev('hit', 'arcane'), ctx)[0]!.id).toBe('tower.arcane.impact');
  });

  test('bosses, countdown and deaths', () => {
    const ctx = createMapContext();
    expect(mapEvent(ev('bossEnter', 'minotaur', 0), ctx)[0]!.id).toBe('boss.entrance.mini');
    expect(mapEvent(ev('bossEnter', 'talos', 1), ctx)[0]!.id).toBe('boss.entrance.big');
    expect(mapEvent(ev('bossDied', 'minotaur'), ctx)[0]!.id).toBe('boss.death.mini');
    expect(mapEvent(ev('bossDied', 'talos'), ctx)[0]!.id).toBe('boss.death.big');
    expect(mapEvent(ev('bossEnter', 'talos', 1), ctx)[0]!.seed).not.toBe(mapEvent(ev('bossEnter', 'minotaur', 1), ctx)[0]!.seed);
    expect(mapEvent(ev('bossAbility', 'cancel:charge'), ctx)[0]!.id).toBe('boss.cancel');
    expect(mapEvent(ev('countdown', '', 5), ctx)[0]!.id).toBe('ui.tick');
    expect(mapEvent(ev('countdown', '', 8), ctx)).toEqual([]);
    for (const role of ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute']) expect(mapEvent(ev('enemyDied', role), ctx)[0]!.id).toBe(`enemy.${role}.death`);
    expect(mapEvent(ev('leak', 'runner'), ctx)[0]!.id).toBe('world.leak');
  });

  test('pan stays inside the stereo field', () => {
    expect(panOf(undefined, undefined)).toBe(0);
    expect(panOf(100, 0)).toBe(0.7);
    expect(panOf(0, 100)).toBe(-0.7);
  });
});

describe("the Training Ground's rotation through the other beds", () => {
  test('every bed is heard once before any returns, and none plays twice running', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rnd = mulberry32(seed);
      const queue: (typeof SCENE_IDS)[number][] = [];
      const heard: string[] = [];
      let last: (typeof SCENE_IDS)[number] | null = null;
      for (let i = 0; i < SCENE_IDS.length * 5; i++) { last = nextInRotation(SCENE_IDS, queue, last, rnd); heard.push(last); }
      for (let i = 1; i < heard.length; i++) expect(heard[i], `seed ${seed} step ${i}`).not.toBe(heard[i - 1]);
      for (let round = 0; round < 5; round++) expect([...heard.slice(round * SCENE_IDS.length, (round + 1) * SCENE_IDS.length)].sort()).toEqual([...SCENE_IDS].sort());
    }
  });

  test('the timings are slow and gentle, and a recording is fetched only shortly before its turn', () => {
    expect(ROTATION.hold).toBeGreaterThanOrEqual(90);
    expect(ROTATION.hold).toBeLessThanOrEqual(120);
    expect(ROTATION.fade).toBeGreaterThanOrEqual(8);
    expect(ROTATION.fade).toBeLessThanOrEqual(12);
    expect(ROTATION.preload).toBeLessThan(ROTATION.hold / 2);
    expect(ROTATION.preload).toBeGreaterThanOrEqual(ROTATION.fade);
    expect(ROTATION.lead).toBeGreaterThan(0);
  });
});

describe('procedural bed', () => {
  test('every scene has a timbre and a deterministic, in-key bar', () => {
    for (const scene of SCENE_IDS) {
      const info = FALLBACK_SCENES[scene];
      expect(BED_TIMBRES[scene]).toBeDefined();
      expect(barSeconds(info)).toBeCloseTo((60 / info.tempo) * 4, 9);
      expect(bedBar(scene, info, 6)).toEqual(bedBar(scene, info, 6));
      // Even bars always carry the pad and the drone.
      const even = bedBar(scene, info, 0).layers.filter((l) => l.k === 'osc');
      expect(even.length).toBeGreaterThanOrEqual(4);
      // Notes are occasional: over many bars some exist, and most beats are empty.
      let notes = 0;
      for (let b = 1; b < 64; b += 2) notes += bedBar(scene, info, b).layers.filter((l) => l.k === 'pluck' || l.k === 'bell' || (l.k === 'osc' && (l.at ?? 0) >= 0 && l.a < 1)).length;
      expect(notes, scene).toBeGreaterThan(3);
      expect(notes, scene).toBeLessThan(32 * 4 * 0.6);
    }
  });
});
