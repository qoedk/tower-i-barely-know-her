// Bonus stages (v1.2, the Impossible Stair): kept by the profile, counted by nothing in the campaign.
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, screen, settings, type StageResult } from '../../src/app/store';
import { barSeconds, bedBar } from '../../src/audio/bed';
import { FALLBACK_SCENES, PRACTICE_SCENES, SCENE_IDS, sceneInfo, trackFor } from '../../src/audio/manifest';
import { createMapContext, mapEvent } from '../../src/audio/mapping';
import { SOUNDS } from '../../src/audio/sounds';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { BONUS_STAGES, WONDERS } from '../../src/data/bonus';
import { ROLES, WORLD_IDS, type DifficultyId, type PlayId } from '../../src/data/types';
import { t } from '../../src/i18n/en';
import { inkStrings } from '../../src/i18n/parts/ink';
import { paradoxStrings } from '../../src/i18n/parts/paradox';
import { Meta } from '../../src/meta';
import { bonusFrom, bonusUnlocked, starsEarned } from '../../src/meta/rules';
import { MemoryBackend } from '../../src/save/backend';
import { decodeProfile } from '../../src/save/migrations';
import { freshProfile } from '../../src/save/schema';
import { KEYS } from '../../src/save/store';
import { Sim } from '../../src/sim/sim';
import type { RunStats, SimEvent } from '../../src/sim/types';

const metas: Meta[] = [];
function open(backend = new MemoryBackend()): Meta {
  const m = new Meta(backend, () => new Date('2026-11-29T12:00:00.000Z'));
  metas.push(m);
  m.createProfile(0, 'Rob');
  return m;
}
beforeEach(() => { settings.value = { ...DEFAULT_SETTINGS }; screen.value = 'title'; });
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

const stats = (over: Partial<RunStats> = {}): RunStats => ({
  kills: 300, miniBossKills: 1, bossKills: 2, leaks: 3, coinsEarned: 9000, wavesCleared: 10, towersBuilt: 12, towerTypes: ['archer', 'frost'], powersActive: 1, powersAlwaysOn: 1, eggs: 0, ...over,
});
function result(world: PlayId, difficulty: DifficultyId, over: Partial<StageResult> = {}): StageResult {
  const maxLives = { superEasy: 100, easy: 30, medium: 20, hard: 10 }[difficulty];
  return { world, difficulty, won: true, lives: maxLives, maxLives, seconds: 600, wave: 10, stats: stats(), eggs: [false, false, false], endless: false, ...over };
}
const ev = (type: SimEvent['type'], s = '', id = 0): SimEvent => ({ type, s, id, v: 0, x: 0, z: 0, x2: 0, z2: 0 });
const campaign = (m: Meta): string => {
  const p = m.profile.value!;
  return JSON.stringify([p.xp, p.stars, p.cleared, p.purist, p.eggs, p.codex, p.achievements, p.endless, p.stats, p.last, p.ledger, p.boosts]);
};

describe('unlocking', () => {
  test('the stair opens when Kanagawa is cleared on Easy or above, and is always open on Super Easy', () => {
    const m = open();
    expect(m.bonusUnlocked('paradox')).toBe(false);
    expect(m.bonusUnlocked('paradox', 'superEasy')).toBe(true);
    expect(m.stageUnlocked('paradox')).toBe(false);
    for (const w of WORLD_IDS.slice(0, 6)) m.applyResult(result(w, 'easy'));
    expect(m.bonusUnlocked('paradox')).toBe(false);
    // A Super Easy clear of Kanagawa opens nothing, like any other Super Easy clear.
    expect(m.applyResult(result('kanagawa', 'superEasy')).rewards!.unlockedBonus ?? []).toEqual([]);
    expect(m.bonusUnlocked('paradox')).toBe(false);
    const first = m.applyResult(result('kanagawa', 'easy')).rewards!;
    // The ancient wonders (decision 56) open with it: whichever are built.
    expect(first.unlockedBonus).toEqual(['paradox', ...bonusFrom('kanagawa').filter((b) => WONDERS.includes(b))]);
    expect(m.bonusUnlocked('paradox')).toBe(true);
    expect(m.stageUnlocked('paradox', 'hard')).toBe(true);
    // Told once.
    expect(m.applyResult(result('kanagawa', 'medium')).rewards!.unlockedBonus ?? []).toEqual([]);
    expect(bonusFrom('kanagawa').filter((b) => !WONDERS.includes(b))).toEqual(['paradox']);
    expect(bonusFrom('japan')).toEqual([]);
    expect(bonusUnlocked(null, 'paradox')).toBe(false);
    // It is never an endless stage and never part of the unlock chain.
    expect(m.endlessUnlocked('paradox', 'superEasy')).toBe(false);
  });
});

describe('a bonus result', () => {
  test('keeps its stars and best times to itself: nothing the campaign counts moves', () => {
    const m = open();
    for (const w of WORLD_IDS) m.applyResult(result(w, 'medium'));
    const before = campaign(m), earned = starsEarned(m.profile.value!), got = [...m.profile.value!.achievements];
    const cfg = m.stageConfig('paradox', 'medium', 77);
    expect(cfg.world).toBe('paradox');
    const a = m.applyResult(result('paradox', 'medium', { lives: 12, seconds: 640 })).rewards!;
    expect(a).toMatchObject({ stars: 2, newStars: 2, xp: 0, unlockedTowers: [], unlockedWorld: null, chapter: null, achievements: [], bestSeconds: 640 });
    expect(a.rankAfter).toBe(a.rankBefore);
    expect(m.bonusRecord('paradox')).toEqual({ stars: { easy: 0, medium: 2, hard: 0 }, best: { medium: 640 }, cleared: true, eggs: [] });
    // A slower, cleaner run improves the stars and leaves the time; a faster one improves the time.
    const b = m.applyResult(result('paradox', 'medium', { seconds: 700 })).rewards!;
    expect([b.stars, b.newStars, b.bestSeconds]).toEqual([3, 1, 640]);
    expect(m.applyResult(result('paradox', 'medium', { lives: 1, seconds: 580 })).rewards).toMatchObject({ stars: 1, newStars: 0, bestSeconds: 580 });
    m.applyResult(result('paradox', 'hard', { lives: 5, seconds: 800 }));
    expect(m.bonusRecord('paradox')).toMatchObject({ stars: { easy: 0, medium: 3, hard: 2 }, best: { medium: 580, hard: 800 } });
    // A defeat and a Super Easy win record no stars and no time.
    expect(m.applyResult(result('paradox', 'easy', { won: false, lives: 0, wave: 6 })).rewards).toMatchObject({ stars: 0, bestSeconds: null });
    expect(m.applyResult(result('paradox', 'superEasy')).rewards).toMatchObject({ stars: 0, bestSeconds: null });
    expect(m.bonusRecord('paradox').stars.easy).toBe(0);
    // The campaign's books are exactly as they were.
    expect(campaign(m)).toBe(before);
    expect(starsEarned(m.profile.value!)).toBe(earned);
    expect(m.stars().earned).toBe(earned);
    expect(m.profile.value!.achievements).toEqual(got);
    expect(m.profile.value!.stars).not.toHaveProperty('paradox');
    expect(m.profile.value!.cleared).not.toContain('paradox');
  });

  test('a perfect bonus run cannot earn a campaign achievement', () => {
    const m = open();
    m.applyResult(result('greece', 'easy', { lives: 3 }));
    const got = [...m.profile.value!.achievements];
    const r = m.applyResult(result('paradox', 'hard', { stats: stats({ leaks: 0, towerTypes: ['archer'] }) }));
    expect(r.rewards!.achievements).toEqual([]);
    expect(m.profile.value!.achievements).toEqual(got);
    // Those same numbers on a campaign stage would have earned several.
    const ctx = { result: result('greece', 'hard', { stats: stats({ leaks: 0, towerTypes: ['archer'] }) }), profile: m.profile.value!, stars: 3, purist: false, sandbox: false, rank: 1, starsEarned: 3, starsSpent: 0 };
    expect(ACHIEVEMENTS.filter((a) => a.test(ctx)).map((a) => a.id)).toEqual(expect.arrayContaining(['hardClear', 'noLeak', 'threeStars']));
  });

  test('its curiosities are kept with it, not with the twenty-one', () => {
    const m = open();
    const sim = { config: m.stageConfig('paradox', 'easy', 5) };
    const before = campaign(m);
    m.onEvents([ev('enemySpawn', 'runner'), ev('bossEnter', 'doorman'), ev('towerPlaced', 'archer'), ev('egg', 'paradox.skyDoor', 1), ev('powerUsed'), ev('spell')], sim);
    expect(m.bonusRecord('paradox').eggs).toEqual(['paradox.skyDoor']);
    m.onEvents([ev('egg', 'paradox.skyDoor', 1)], sim);
    m.applyResult(result('paradox', 'easy', { eggs: [true, true, false] }));
    expect(m.bonusRecord('paradox').eggs).toEqual(['paradox.skyDoor', 'paradox.contrary']);
    expect(m.profile.value!.eggs).toEqual([]);
    expect(m.profile.value!.codex).toEqual([]);
    expect(m.profile.value!.stats.eggsFound).toBe(0);
    expect(campaign(m)).toBe(before);
  });
});

describe('saving', () => {
  test('a run on the stair is saved for Continue, survives a reload, and banks nothing', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    const before = campaign(m);
    const sim = new Sim(m.stageConfig('paradox', 'medium', 31), { world: BONUS_STAGES.paradox });
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 15, z: 9 });
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 600; i++) sim.step();
    m.saveRun(sim.lastSnapshot);
    expect(m.profile.value!.run?.config.world).toBe('paradox');
    expect(campaign(m)).toBe(before);
    // What is on disk reads back whole.
    const again = new Meta(backend, () => new Date('2026-11-30T09:00:00.000Z'));
    metas.push(again);
    again.selectProfile(0);
    const run = again.loadRun();
    expect(run?.config.world).toBe('paradox');
    const resumed = Sim.restore(run!, { world: BONUS_STAGES.paradox });
    expect(resumed.towers.map((tw) => [tw.def, tw.x, tw.z])).toEqual([['archer', 15, 9]]);
    again.clearRun();
    expect(again.profile.value!.run).toBeNull();
  });

  test('the new field is additive: older saves load, and damage costs only the field', () => {
    const fresh = freshProfile('Rob', '2026-11-29T12:00:00.000Z');
    expect(fresh.bonus).toEqual({});
    const raw = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    // A v1.1 save has no such field.
    delete raw.bonus;
    expect(decodeProfile(raw)?.bonus).toEqual({});
    // A partial record fills in; nonsense is dropped without touching anything else.
    expect(decodeProfile({ ...raw, bonus: { paradox: { stars: { medium: 3 } } } })?.bonus.paradox).toEqual({ stars: { easy: 0, medium: 3, hard: 0 }, best: {}, cleared: false, eggs: [] });
    const hurt = decodeProfile({ ...raw, xp: 123, bonus: { paradox: { stars: 'many' } } });
    expect(hurt?.bonus).toEqual({});
    expect(hurt?.xp).toBe(123);
    expect(decodeProfile({ ...raw, bonus: { atlantis: {} } })?.bonus).toEqual({});
    // The version did not move.
    expect(fresh.version).toBe(2);
    expect(KEYS.profile(0)).toBe('profile.0');
  });
});

describe('words and sound', () => {
  test('everything on the stair has a name, in plain words', () => {
    const w = BONUS_STAGES.paradox;
    const keys = [
      'world.paradox.name', 'world.paradox.title', 'world.paradox.blurb', `boss.${w.miniBoss.id}.name`, `boss.${w.miniBoss.id}.epithet`, `boss.${w.boss.id}.name`,
      `boss.${w.boss.id}.epithet`, ...ROLES.map((r) => `enemy.paradox.${r}`), ...w.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      'ui.map.bonus', 'ui.map.bonusHeading', 'ui.map.bonusNote', 'ui.briefing.bonusNote', 'ui.briefing.doors', 'ui.briefing.doorsNote', 'ui.results.bonusNote', 'ui.results.bestTime',
      'ui.door.sun', 'ui.door.moon',
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    expect(t('ui.map.bonusLocked', { world: t('world.kanagawa.name') })).toContain(t('world.kanagawa.name'));
    expect(t('ui.door.goesIn', { mark: t('ui.door.sun') })).toContain('Sun door');
    expect(JSON.stringify(paradoxStrings)).not.toContain('—');
  });

  test('its music is a procedural scene of its own: no manifest entry, and a figure that keeps climbing', () => {
    expect((SCENE_IDS as readonly string[]).includes('paradox')).toBe(false);
    expect(Object.keys(FALLBACK_SCENES)).not.toContain('paradox');
    expect(trackFor(null, 'paradox', false)).toBeNull();
    const info = sceneInfo(null, 'paradox');
    expect(info).toEqual(PRACTICE_SCENES.paradox);
    expect(barSeconds(info)).toBeCloseTo((60 / 50) * 4, 9);
    expect(bedBar('paradox', info, 9)).toEqual(bedBar('paradox', info, 9));
    // The climb: sine voices that are not the pad (which swells over a whole bar) or the drone.
    const climb = (bar: number) => bedBar('paradox', info, bar).layers.filter((l) => l.k === 'osc' && l.wave === 'sine' && l.a < 1 && !l.trem);
    for (let bar = 2; bar < 20; bar++) {
      const voices = climb(bar);
      // Two steps a bar, each in several octaves at once, with the canon a fifth above from the second bar on.
      expect(voices.length).toBeGreaterThanOrEqual(8);
      // Loudest in the middle of the span and all but silent at its ends: the octaves that leave are not missed.
      const byOctave = new Map<number, number>();
      for (const v of voices) if (v.k === 'osc' && v.note) byOctave.set(v.note[1], Math.max(byOctave.get(v.note[1]) ?? 0, v.gain));
      const octaves = [...byOctave.keys()].sort((x, y) => x - y);
      const loudest = Math.max(...byOctave.values());
      expect(byOctave.get(octaves[0]!)!).toBeLessThan(loudest);
      expect(byOctave.get(octaves[octaves.length - 1]!)!).toBeLessThan(loudest);
    }
    // No training bed has it, and no campaign bed either.
    expect(bedBar('training', sceneInfo(null, 'training'), 4).layers.filter((l) => l.k === 'osc' && l.wave === 'sine' && l.a < 1 && !l.trem)).toHaveLength(0);
  });

  test('doors have a sound of their own', () => {
    const ctx = createMapContext();
    expect(mapEvent(ev('fx', 'door'), ctx).map((c) => c.id)).toEqual(['world.door']);
    expect(mapEvent(ev('fx', 'pocketDoor'), ctx).map((c) => c.id)).toEqual(['world.pocketDoor']);
    expect(mapEvent(ev('fx', 'twoPlaces'), ctx).map((c) => c.id)).toEqual(['world.pocketDoor']);
    for (const id of ['world.door', 'world.pocketDoor']) expect(SOUNDS[id], id).toBeDefined();
  });
});

describe('a second bonus stage: the Ink Mountains', () => {
  test('it opens when China is cleared on Easy or above, by itself, and is always open on Super Easy', () => {
    const m = open();
    expect(m.bonusUnlocked('ink')).toBe(false);
    expect(m.bonusUnlocked('ink', 'superEasy')).toBe(true);
    for (const w of WORLD_IDS.slice(0, 4)) expect(m.applyResult(result(w, 'easy')).rewards!.unlockedBonus ?? []).toEqual([]);
    expect(m.stageUnlocked('ink')).toBe(false);
    expect(m.applyResult(result('china', 'superEasy')).rewards!.unlockedBonus ?? []).toEqual([]);
    expect(m.applyResult(result('china', 'easy')).rewards!.unlockedBonus).toEqual(['ink']);
    expect(m.bonusUnlocked('ink')).toBe(true);
    expect(m.stageUnlocked('ink', 'hard')).toBe(true);
    // The Stair is still shut: each bonus stage waits for its own world.
    expect(m.bonusUnlocked('paradox')).toBe(false);
    expect(bonusFrom('china')).toEqual(['ink']);
    expect(bonusFrom('kanagawa').filter((b) => !WONDERS.includes(b))).toEqual(['paradox']);
    expect(m.endlessUnlocked('ink', 'superEasy')).toBe(false);
  });

  test('its stars, times and curiosities are its own, and the campaign and the Stair are told nothing', () => {
    const m = open();
    for (const w of WORLD_IDS) m.applyResult(result(w, 'easy'));
    m.applyResult(result('paradox', 'medium', { lives: 12, seconds: 640 }));
    const before = campaign(m), stair = JSON.stringify(m.bonusRecord('paradox'));
    expect(m.stageConfig('ink', 'medium', 3).world).toBe('ink');
    expect(m.applyResult(result('ink', 'hard', { lives: 10, seconds: 700 })).rewards).toMatchObject({ stars: 3, newStars: 3, bestSeconds: 700 });
    const sim = { config: m.stageConfig('ink', 'easy', 5) };
    m.onEvents([ev('bossEnter', 'mistElder'), ev('egg', 'ink.brush', 1)], sim);
    expect(m.bonusRecord('ink')).toEqual({ stars: { easy: 0, medium: 0, hard: 3 }, best: { hard: 700 }, cleared: true, eggs: ['ink.brush'] });
    expect(campaign(m)).toBe(before);
    expect(JSON.stringify(m.bonusRecord('paradox'))).toBe(stair);
    expect(m.profile.value!.stars).not.toHaveProperty('ink');
    expect(m.profile.value!.cleared).not.toContain('ink');
    expect(ACHIEVEMENTS.some((a) => JSON.stringify(a).includes('ink.'))).toBe(false);
  });

  test('everything in the painting has a name, in plain words', () => {
    const w = BONUS_STAGES.ink;
    const keys = [
      'world.ink.name', 'world.ink.title', 'world.ink.blurb', 'world.ink.her', 'world.ink.path', 'world.ink.shrugsOff', 'world.ink.fears',
      ...[w.miniBoss.id, w.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.counter`]),
      ...ROLES.map((r) => `enemy.ink.${r}`), ...w.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      ...[...w.miniBoss.abilities, ...w.boss.abilities].map((a) => `ability.${a.type}.name`),
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    expect(t('ui.map.bonusLocked', { world: t('world.china.name') })).toContain(t('world.china.name'));
    expect(JSON.stringify(inkStrings)).not.toContain('—');
    // What the strings say the bosses do is what the data says they do.
    const [spill] = w.miniBoss.abilities, [walk, strokes] = w.boss.abilities;
    expect(t(`boss.${w.miniBoss.id}.ability`)).toContain(`every ${spill!.every} s`);
    expect(t(`boss.${w.boss.id}.ability`)).toContain(`every ${walk!.every} s`);
    expect([spill!.params.duration, walk!.params.duration, walk!.params.tiles, strokes!.params.count, strokes!.atHp]).toEqual([5, 2.5, 3, 4, [0.66, 0.33]]);
  });

  test('its music is a procedural scene of its own: slow, pentatonic, and nothing in it climbs', () => {
    expect((SCENE_IDS as readonly string[]).includes('ink')).toBe(false);
    expect(Object.keys(FALLBACK_SCENES)).not.toContain('ink');
    expect(trackFor(null, 'ink', false)).toBeNull();
    const info = sceneInfo(null, 'ink');
    expect(info).toEqual(PRACTICE_SCENES.ink);
    expect(info.scale).toBe('minorPentatonic');
    expect(info.tempo).toBeLessThan(PRACTICE_SCENES.paradox.tempo);
    expect(bedBar('ink', info, 9)).toEqual(bedBar('ink', info, 9));
    // The Stair's endless climb belongs to the Stair: here a bar holds the pad, the drone and at most a note or two.
    const sines = (id: 'ink' | 'paradox'): number => bedBar(id, sceneInfo(null, id), 6).layers.filter((l) => l.k === 'osc' && l.wave === 'sine' && l.a < 1 && !l.trem).length;
    expect(sines('ink')).toBeLessThan(sines('paradox'));
    let most = 0;
    for (let bar = 0; bar < 48; bar++) most = Math.max(most, bedBar('ink', info, bar).layers.length);
    expect(most).toBeLessThan(bedBar('paradox', sceneInfo(null, 'paradox'), 6).layers.length);
  });
});
