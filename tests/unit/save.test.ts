import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, settings } from '../../src/app/store';
import { world } from '../../src/data/worlds';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { decodeProfile } from '../../src/save/migrations';
import { SAVE_VERSION } from '../../src/save/schema';
import { KEYS, readSave } from '../../src/save/store';
import { Sim } from '../../src/sim/sim';

const NOW = () => new Date('2026-11-28T12:00:00.000Z');
const metas: Meta[] = [];
function open(backend: MemoryBackend): Meta {
  const m = new Meta(backend, NOW);
  metas.push(m);
  return m;
}

beforeEach(() => { settings.value = { ...DEFAULT_SETTINGS }; });
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

const v1 = (): unknown => JSON.parse(readFileSync(new URL('./fixtures/profile-v1.json', import.meta.url), 'utf8'));

describe('round trip', () => {
  test('a profile and the settings survive a reload', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    expect(a.createProfile(1, '  Rob  ')).toBe(true);
    a.markSeen('tower.archer');
    a.completeTutorial();
    settings.value = { ...settings.value, music: 0.25, theatre: 'petals' };
    const before = a.profile.value;
    a.dispose();

    settings.value = { ...DEFAULT_SETTINGS };
    const b = open(backend);
    expect(b.profile.value).toEqual(before);
    expect(b.profile.value?.name).toBe('Rob');
    expect(b.slots.value.map((s) => s?.name ?? null)).toEqual([null, 'Rob', null]);
    expect(settings.value.music).toBe(0.25);
    expect(settings.value.theatre).toBe('petals');
    expect(b.notices.value).toEqual([]);
  });

  test('one key per profile and one for settings, each with a backup once rewritten', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    m.createProfile(0, 'A');
    m.renameProfile(0, 'B');
    expect(backend.keys().sort()).toEqual(['profile.0', 'profile.0.bak', 'settings', 'settings.bak']);
    expect(JSON.parse(backend.get('profile.0.bak')!).name).toBe('A');
  });

  test('three profiles are independent', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    for (const [slot, name] of [[0, 'A'], [1, 'B'], [2, 'C']] as const) expect(m.createProfile(slot, name)).toBe(true);
    expect(m.createProfile(1, 'again')).toBe(false);
    m.selectProfile(1);
    m.markSeen('world.egypt');
    m.completeTutorial();
    m.selectProfile(0);
    expect(m.profile.value?.codex).toEqual([]);
    expect(m.profile.value?.tutorialDone).toBe(false);
    m.deleteProfile(2);
    m.resetProfile(1);

    const again = open(backend);
    expect(again.slots.value.map((s) => s?.name ?? null)).toEqual(['A', 'B', null]);
    expect(again.profile.value?.name).toBe('A');
    again.selectProfile(1);
    expect(again.profile.value?.codex).toEqual([]);
    expect(again.selectProfile(2)).toBe(false);
  });

  test('a run snapshot saved into a profile comes back identical', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    a.createProfile(0, 'Rob');
    const sim = new Sim(a.stageConfig('greece', 'medium', 1234), { world: world('greece') });
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 11 });
    sim.apply({ type: 'StartWave' });
    const snap = JSON.parse(JSON.stringify(sim.lastSnapshot));
    a.saveRun(sim.lastSnapshot);

    const b = open(backend);
    expect(b.slots.value[0]?.hasRun).toBe(true);
    const loaded = b.loadRun();
    expect(loaded).toEqual(snap);
    const resumed = Sim.restore(loaded!, { world: world('greece') });
    expect(JSON.parse(JSON.stringify(resumed.snapshot()))).toEqual(snap);

    // Runs belong to their profile.
    b.createProfile(1, 'Other');
    expect(b.loadRun()).toBeNull();
    b.selectProfile(0);
    b.clearRun();
    expect(open(backend).loadRun()).toBeNull();
  });
});

describe('migration', () => {
  test('a version 1 save is brought up to date', () => {
    const p = decodeProfile(v1());
    expect(p).not.toBeNull();
    expect(p!.version).toBe(SAVE_VERSION);
    expect(p!.stars).toEqual({ greece: { easy: 3, medium: 2, hard: 0 }, egypt: { easy: 1, medium: 0, hard: 0 } });
    expect(p!.stats).toMatchObject({ kills: 812, stagesWon: 5, stagesLost: 2, coinsEarned: 14200, secondsPlayed: 5400, leaks: 0 });
    expect(p!.tutorialDone).toBe(true);
    expect(p!.last).toEqual({ world: 'egypt', difficulty: 'medium' });
    expect(p!.purist).toEqual([]);
    expect(p!.codex).toEqual(['tower.archer', 'enemy.greece.runner', 'boss.talos', 'world.greece', 'world.egypt']);
    expect(p!.boosts).toEqual({ deepPockets: 2, thickWalls: 1 });
    expect(p!.endless).toEqual({ greece: 14 });
  });

  test('a version 1 save in storage loads through Meta and is rewritten at the current version', () => {
    const backend = new MemoryBackend();
    backend.set('profile.0', JSON.stringify(v1()));
    const m = open(backend);
    m.selectProfile(0);
    expect(m.profile.value?.name).toBe('Ada');
    expect(m.stars()).toEqual({ earned: 6, spent: 4, free: 2 });
    m.markSeen('world.aztec');
    expect(JSON.parse(backend.get('profile.0')!).version).toBe(SAVE_VERSION);
  });

  test('unknown or future versions are refused, not guessed at', () => {
    expect(decodeProfile({ ...(v1() as object), version: 99 })).toBeNull();
    expect(decodeProfile({ ...(v1() as object), version: 0 })).toBeNull();
    expect(decodeProfile('nonsense')).toBeNull();
    expect(decodeProfile(null)).toBeNull();
  });
});

describe('corruption', () => {
  function seeded(): MemoryBackend {
    const backend = new MemoryBackend();
    const m = open(backend);
    m.createProfile(0, 'Rob');
    m.markSeen('tower.archer');
    m.markSeen('tower.frost');
    m.dispose();
    return backend;
  }

  test('a corrupt save is restored from the backup, with a notice', () => {
    const backend = seeded();
    backend.set('profile.0', '{"version":2,"name":"Ro');
    const m = open(backend);
    expect(m.profile.value?.name).toBe('Rob');
    // The backup is one write behind.
    expect(m.profile.value?.codex).toEqual(['tower.archer']);
    expect(m.notices.value.map((n) => n.key)).toEqual(['notice.restored']);
    expect(m.notices.value[0]?.vars).toEqual({ slot: 1 });
    expect(backend.get(KEYS.corrupt('profile.0'))).toContain('"Ro');
    m.dismissNotice(m.notices.value[0]!.id);
    expect(m.notices.value).toEqual([]);
    expect(open(backend).notices.value).toEqual([]);
  });

  test('a valid file of the wrong shape counts as corrupt', () => {
    const backend = seeded();
    backend.set('profile.0', JSON.stringify({ version: 2, name: 7, xp: 'lots' }));
    expect(open(backend).notices.value.map((n) => n.key)).toEqual(['notice.restored']);
  });

  test('with the backup gone too, the slot starts fresh and says so', () => {
    const backend = seeded();
    backend.set('profile.0', 'not json');
    backend.set('profile.0.bak', '[1,2');
    const m = open(backend);
    expect(m.notices.value.map((n) => n.key)).toEqual(['notice.fresh']);
    expect(m.profile.value).toMatchObject({ name: '', xp: 0, codex: [], cleared: [] });
    expect(readSave(backend, 'profile.0', decodeProfile).status).toBe('ok');
  });

  test('corrupt settings fall back to the backup, then to defaults; bad fields fall back one at a time', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    settings.value = { ...settings.value, sfx: 0.1 };
    settings.value = { ...settings.value, sfx: 0.2 };
    a.dispose();
    backend.set('settings', '}{');
    settings.value = { ...DEFAULT_SETTINGS };
    const b = open(backend);
    expect(settings.value.sfx).toBe(0.1);
    expect(b.notices.value.map((n) => n.key)).toEqual(['notice.settingsRestored']);
    b.dispose();

    backend.set('settings', 'x');
    backend.set('settings.bak', 'y');
    settings.value = { ...DEFAULT_SETTINGS };
    const c = open(backend);
    expect(settings.value).toEqual(DEFAULT_SETTINGS);
    expect(c.notices.value.map((n) => n.key)).toEqual(['notice.settingsReset']);
    c.dispose();

    backend.set('settings', JSON.stringify({ version: 1, active: 9, settings: { master: 5, music: 0.3, theatre: 'loud' } }));
    open(backend);
    expect(settings.value).toEqual({ ...DEFAULT_SETTINGS, music: 0.3 });
  });

  test('a broken run is dropped without losing the profile', () => {
    const backend = seeded();
    const raw = JSON.parse(backend.get('profile.0')!);
    backend.set('profile.0', JSON.stringify({ ...raw, run: { v: 1, towers: 'many' } }));
    const m = open(backend);
    expect(m.profile.value?.name).toBe('Rob');
    expect(m.loadRun()).toBeNull();
    expect(m.notices.value).toEqual([]);
  });

  test('a loadout that costs more stars than were earned is cleared', () => {
    const backend = seeded();
    const raw = JSON.parse(backend.get('profile.0')!);
    backend.set('profile.0', JSON.stringify({ ...raw, boosts: { secondWind: 1 } }));
    expect(open(backend).profile.value?.boosts).toEqual({});
  });
});

describe('export and import', () => {
  test('export then import restores everything', () => {
    const source = new MemoryBackend();
    source.set('profile.0', JSON.stringify(v1()));
    const a = open(source);
    a.selectProfile(0);
    settings.value = { ...settings.value, colourBlind: true, textSize: 1.25 };
    const file = a.exportSave()!;
    expect(file.filename).toBe('tower-save-2026-11-28.json');
    expect(file.filename.toLowerCase()).not.toContain('ada');
    expect(JSON.parse(file.json).exported).toBe('2026-11-28T12:00:00.000Z');
    const original = a.profile.value;
    a.dispose();

    settings.value = { ...DEFAULT_SETTINGS };
    const target = new MemoryBackend();
    const b = open(target);
    b.createProfile(2, 'Someone else');
    expect(b.importPreview(file.json)).toEqual({
      name: 'Ada', rank: 4, title: 'rank.4', stars: 6, worldsCleared: 2, created: '2026-10-02T09:15:00.000Z', exported: '2026-11-28T12:00:00.000Z',
    });
    // The preview changes nothing.
    expect(b.profile.value?.name).toBe('Someone else');
    expect(b.importApply(file.json)).toBe(true);
    expect(b.profile.value).toEqual(original);
    expect(settings.value.colourBlind).toBe(true);
    expect(settings.value.textSize).toBe(1.25);
    b.dispose();

    const c = open(target);
    expect(c.profile.value).toEqual(original);
    expect(c.slots.value.map((s) => s?.name ?? null)).toEqual([null, null, 'Ada']);
  });

  test('a bad import changes nothing and posts a notice', () => {
    const m = open(new MemoryBackend());
    m.createProfile(0, 'Rob');
    for (const bad of ['', 'nope', '{}', JSON.stringify({ app: 'tower-i-barely-know-her', exported: 'x', profile: { version: 2 } })]) {
      expect(m.importPreview(bad)).toBeNull();
      expect(m.importApply(bad)).toBe(false);
    }
    expect(m.profile.value?.name).toBe('Rob');
    expect(m.notices.value.every((n) => n.key === 'notice.importInvalid')).toBe(true);
    expect(m.exportSave()).not.toBeNull();
  });
});
