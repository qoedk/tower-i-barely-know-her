import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, screen, settings } from '../../src/app/store';
import { barSeconds, bedBar } from '../../src/audio/bed';
import { FALLBACK_SCENES, ManifestSchema, PRACTICE_SCENES, SCENE_IDS, sceneInfo, trackFor } from '../../src/audio/manifest';
import { SCALES, degreeToMidi } from '../../src/audio/scale';
import { LESSON_IDS } from '../../src/data/lessons';
import { PRACTICE, stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { ROLES, WORLD_IDS } from '../../src/data/types';
import { en } from '../../src/i18n/en';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { decodeProfile } from '../../src/save/migrations';
import { SAVE_VERSION, freshProfile } from '../../src/save/schema';
import { KEYS } from '../../src/save/store';
import { Sim } from '../../src/sim/sim';
import type { SimEvent } from '../../src/sim/types';

const NOW = () => new Date('2026-11-29T12:00:00.000Z');
const metas: Meta[] = [];
function open(backend = new MemoryBackend(), name: string | null = 'Rob'): Meta {
  const m = new Meta(backend, NOW);
  metas.push(m);
  if (name !== null && !m.selectProfile(0)) m.createProfile(0, name);
  return m;
}

beforeEach(() => { settings.value = { ...DEFAULT_SETTINGS }; screen.value = 'title'; });
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

const v1 = (): unknown => JSON.parse(readFileSync(new URL('./fixtures/profile-v1.json', import.meta.url), 'utf8'));

/** A version 2 profile exactly as v1.0 wrote it: everything but the `training` field. */
function v2WithoutTraining(): Record<string, unknown> {
  const p = { ...freshProfile('Ada', '2026-10-02T09:15:00.000Z'), xp: 2350, cleared: ['greece', 'egypt'], codex: ['tower.archer', 'world.greece'], tutorialDone: true } as Record<string, unknown>;
  delete p.training;
  return JSON.parse(JSON.stringify(p)) as Record<string, unknown>;
}

function yard(): Sim {
  return new Sim(
    {
      world: 'training', difficulty: PRACTICE.difficulty, seed: 1, boosts: {}, towers: TOWER_LIST.map((d) => d.id), spells: [], champion: false,
      autoStart: false, endless: false, practice: { roles: [...ROLES], toughness: 'normal' },
    },
    { world: stageWorld('training') },
  );
}

describe('the lesson progress field', () => {
  test('a new profile has learned nothing and has not been offered the Training Ground', () => {
    expect(freshProfile('Rob', NOW().toISOString()).training).toEqual({ lessons: [], offered: false });
  });

  test('the save version did not move: a v1.0 build can still open a v1.1 save', () => {
    // v1.0 refuses any version above its own (2) and would start the slot again. The field is additive instead.
    expect(SAVE_VERSION).toBe(2);
  });

  test('a v2 save written before the field existed loads with nothing lost and nothing learned', () => {
    const old = v2WithoutTraining();
    expect('training' in old).toBe(false);
    const p = decodeProfile(old)!;
    expect(p).not.toBeNull();
    expect(p.training).toEqual({ lessons: [], offered: false });
    expect(p.xp).toBe(2350);
    expect(p.cleared).toEqual(['greece', 'egypt']);
    expect(p.codex).toEqual(['tower.archer', 'world.greece']);
    expect(p.tutorialDone).toBe(true);
    // And the whole of it comes back through the real loader, from storage.
    const backend = new MemoryBackend();
    backend.set(KEYS.profile(0), JSON.stringify(old));
    const m = open(backend, null);
    expect(m.notices.value).toEqual([]);
    expect(m.selectProfile(0)).toBe(true);
    expect(m.profile.value!.name).toBe('Ada');
    expect(m.lessonsDone()).toEqual([]);
  });

  test('a version 1 save migrates all the way and gains the field', () => {
    const p = decodeProfile(v1())!;
    expect(p.version).toBe(SAVE_VERSION);
    expect(p.training).toEqual({ lessons: [], offered: false });
    expect(p.cleared).toEqual(['greece', 'egypt']);
    expect(p.stars.greece).toEqual({ easy: 3, medium: 2, hard: 0 });
  });

  test('a damaged field is reset alone, never at the cost of the profile', () => {
    for (const bad of ['nonsense', 7, null, [], { lessons: 'archer' }, { lessons: [1, 2] }, { offered: 'yes' }]) {
      const p = decodeProfile({ ...v2WithoutTraining(), training: bad });
      expect(p, JSON.stringify(bad)).not.toBeNull();
      expect(p!.training).toEqual({ lessons: [], offered: false });
      expect(p!.xp).toBe(2350);
    }
    // Half a field is completed with defaults.
    expect(decodeProfile({ ...v2WithoutTraining(), training: { lessons: ['archer'] } })!.training).toEqual({ lessons: ['archer'], offered: false });
    expect(decodeProfile({ ...v2WithoutTraining(), training: { offered: true } })!.training).toEqual({ lessons: [], offered: true });
  });

  test('a field this build does not know (a later version’s) is dropped and the rest is kept', () => {
    const p = decodeProfile({ ...v2WithoutTraining(), somethingFromTheFuture: { a: 1 } })!;
    expect(p.xp).toBe(2350);
    expect('somethingFromTheFuture' in p).toBe(false);
  });

  test('lessons learned are remembered per profile, across a reload, each once', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    a.completeLesson('archer');
    a.completeLesson('catapult');
    a.completeLesson('archer');
    expect(a.lessonsDone()).toEqual(['archer', 'catapult']);
    // A second keeper has their own.
    a.createProfile(1, 'Ada');
    expect(a.lessonsDone()).toEqual([]);
    a.completeLesson('sell');
    a.dispose();

    const b = open(backend, null);
    b.selectProfile(0);
    expect(b.lessonsDone()).toEqual(['archer', 'catapult']);
    b.selectProfile(1);
    expect(b.lessonsDone()).toEqual(['sell']);
    // The whole tour fits.
    for (const id of LESSON_IDS) b.completeLesson(id);
    expect([...b.lessonsDone()].sort()).toEqual([...LESSON_IDS].sort());
  });

  test('learning a lesson changes nothing else about the profile', () => {
    const m = open();
    const before = m.profile.value!;
    for (const id of LESSON_IDS) m.completeLesson(id);
    const after = m.profile.value!;
    expect({ ...after, training: before.training }).toEqual(before);
    expect(after.xp).toBe(0);
    expect(after.codex).toEqual([]);
    expect(after.achievements).toEqual([]);
    expect(m.stars()).toEqual({ earned: 0, spent: 0, free: 0 });
    expect(m.rank().rank).toBe(1);
    for (const id of WORLD_IDS) expect(m.worldUnlocked(id)).toBe(id === 'greece');
  });

  test('exported and imported saves carry the lessons', () => {
    const a = open();
    a.completeLesson('frost');
    a.answerTrainingOffer();
    const file = a.exportSave()!;
    const b = open(new MemoryBackend(), null);
    expect(b.importApply(file.json, 0)).toBe(true);
    expect(b.lessonsDone()).toEqual(['frost']);
    expect(b.trainingOfferDue()).toBe(false);
  });
});

describe('the first-play offer', () => {
  test('made to a new profile, and never again once answered', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    expect(a.trainingOfferDue()).toBe(true);
    a.answerTrainingOffer();
    expect(a.trainingOfferDue()).toBe(false);
    a.dispose();
    const b = open(backend, null);
    b.selectProfile(0);
    expect(b.trainingOfferDue()).toBe(false);
    expect(b.profile.value!.training.offered).toBe(true);
  });

  test('not made before there is a profile, nor to someone who already knows their way round', () => {
    expect(open(new MemoryBackend(), null).trainingOfferDue()).toBe(false);
    const veteran = new MemoryBackend();
    veteran.set(KEYS.profile(0), JSON.stringify(v2WithoutTraining()));
    const m = open(veteran, null);
    m.selectProfile(0);
    expect(m.profile.value!.cleared.length).toBeGreaterThan(0);
    expect(m.trainingOfferDue()).toBe(false);
    const learner = open();
    learner.completeLesson('archer');
    expect(learner.trainingOfferDue()).toBe(false);
  });
});

describe('a practice stage leaves the profile alone', () => {
  const ev = (type: SimEvent['type'], s = '', id = 0): SimEvent => ({ type, s, id, v: 0, x: 0, z: 0, x2: 0, z2: 0 });

  test('its events write no codex entries and its run is never saved', () => {
    const m = open();
    const before = JSON.stringify(m.profile.value);
    const sim = yard();
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
    for (let i = 0; i < 60 * 30; i++) {
      sim.step();
      m.onEvents(sim.drainEvents(), sim);
    }
    m.onEvents([ev('towerPlaced', 'sun'), ev('enemySpawn', 'brute'), ev('powerUsed', 'archer'), ev('egg', 'x', 0)], sim);
    m.saveRun(sim.snapshot());
    m.saveRun(sim.lastSnapshot);
    expect(JSON.stringify(m.profile.value)).toBe(before);
    expect(m.profile.value!.run).toBeNull();
    expect(m.profile.value!.codex).toEqual([]);
    expect(m.loadRun()).toBeNull();
  });

  test('a campaign stage still writes its codex entries (the guard is only for practice)', () => {
    const m = open();
    const config = m.stageConfig('greece', 'medium', 5);
    m.onEvents([ev('towerPlaced', 'archer'), ev('enemySpawn', 'runner')], { config });
    expect(m.profile.value!.codex).toEqual(['world.greece', 'tower.archer', 'enemy.greece.runner']);
  });
});

describe('strings', () => {
  test('the Training Ground has a name, and the cards and lessons have their words', () => {
    const tree = en as { world: Record<string, { name: string }>; training: { lesson: Record<string, unknown> }; card: { purpose: Record<string, string> } };
    expect(tree.world.training!.name).toBe('The Training Ground');
    expect(Object.keys(tree.training.lesson).sort()).toEqual([...LESSON_IDS].sort());
    expect(Object.keys(tree.card.purpose).sort()).toEqual(TOWER_LIST.map((d) => d.id).sort());
  });
});

describe('music: a procedural scene of its own, and nothing that could be generated or billed', () => {
  const manifest = ManifestSchema.parse(JSON.parse(readFileSync(new URL('../../public/audio/manifest.json', import.meta.url), 'utf8')));

  test('the Training Ground is not a manifest scene: no track, no recording, no prompt', () => {
    expect((SCENE_IDS as readonly string[]).includes('training')).toBe(false);
    expect(Object.keys(FALLBACK_SCENES)).not.toContain('training');
    expect(manifest.tracks.some((tr) => (tr.world as string) === 'training' || tr.id.startsWith('training'))).toBe(false);
    expect(trackFor(manifest, 'training', false)).toBeNull();
    expect(trackFor(manifest, 'training', true)).toBeNull();
  });

  test('its bed is in its own gentle scale, deterministic and mostly quiet', () => {
    const info = sceneInfo(manifest, 'training');
    expect(info).toEqual(PRACTICE_SCENES.training);
    expect(info).toEqual({ key: 'G', scale: 'hexatonic', tempo: 64 });
    // No campaign scene uses the scale, and it has no semitone step and no leading note: nothing in it pulls.
    for (const id of SCENE_IDS) expect(sceneInfo(manifest, id).scale).not.toBe('hexatonic');
    expect(SCALES.hexatonic).toEqual([0, 2, 4, 5, 7, 9]);
    expect(SCALES.hexatonic).not.toContain(11);
    expect(barSeconds(info)).toBeCloseTo((60 / 64) * 4, 9);
    expect(bedBar('training', info, 6)).toEqual(bedBar('training', info, 6));
    expect(bedBar('training', info, 0).layers.filter((l) => l.k === 'osc').length).toBeGreaterThanOrEqual(4);
    let notes = 0;
    for (let b = 1; b < 64; b += 2) notes += bedBar('training', info, b).layers.filter((l) => l.k === 'bell').length;
    expect(notes).toBeGreaterThan(3);
    expect(notes).toBeLessThan(32 * 4 * 0.5);
    for (let d = -6; d < 14; d++) expect(SCALES.hexatonic as readonly number[]).toContain((((degreeToMidi(info.key, info.scale, d, 4) - 7) % 12) + 12) % 12);
  });
});
