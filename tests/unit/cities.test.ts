import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, settings, type StageResult } from '../../src/app/store';
import { ACHIEVEMENT } from '../../src/data/achievements';
import { WORLD_BALANCE, stageTier } from '../../src/data/balance';
import { SEVEN_SHORES, WORLD_IDS, type DifficultyId, type WorldId } from '../../src/data/types';
import type { RunStats } from '../../src/sim/types';
import { WORLDS } from '../../src/data/worlds';
import { t } from '../../src/i18n/en';
import { Meta } from '../../src/meta';
import { nextWorld } from '../../src/meta/rules';
import { MemoryBackend } from '../../src/save/backend';
import { decodeProfile } from '../../src/save/migrations';

/**
 * The cities (.claude/rules/worlds-and-maps.md): Copenhagen, Barcelona, Paris, Vienna, Budapest and Milan are named and ordered in `WORLD_IDS` before any of
 * them is built. These tests hold the rule for a world that is named but not in `WORLD_LIST`, whichever worlds
 * those are on the day: it has a name and a place, and nothing else in the game depends on it.
 */
const NOW = () => new Date('2026-11-30T12:00:00.000Z');
const metas: Meta[] = [];
function open(backend = new MemoryBackend()): Meta {
  const m = new Meta(backend, NOW);
  metas.push(m);
  return m;
}
beforeEach(() => { settings.value = { ...DEFAULT_SETTINGS }; });
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

const stats = (): RunStats => ({ kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 10, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0 });
const win = (world: WorldId, difficulty: DifficultyId): StageResult => {
  const maxLives = { superEasy: 100, easy: 30, medium: 20, hard: 10 }[difficulty];
  return { world, difficulty, won: true, lives: maxLives, maxLives, seconds: 600, wave: 10, stats: stats(), eggs: [false, false, false], endless: false };
};

// The five last cities are built side by side, so a later one can land before an earlier one. `built` is the run
// with no gap from Greece; `ahead` is any city built past a gap, which waits for the one before it.
const gap = WORLD_IDS.findIndex((w) => !WORLDS[w]);
const built = gap < 0 ? [...WORLD_IDS] : WORLD_IDS.slice(0, gap);
const unbuilt = WORLD_IDS.filter((w) => !WORLDS[w]);
const ahead = WORLD_IDS.filter((w) => WORLDS[w] && !built.includes(w));

describe('the cities are named and ordered', () => {
  test('they follow Atlantis, and no earlier world moved', () => {
    expect([...WORLD_IDS]).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown']);
    expect(['copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'].map((w) => stageTier(w as WorldId))).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    // The built worlds keep the list's order. Every world through Oslo is built; the second cities (decision 55) are
    // built side by side, so one may land before a city ahead of it in the list.
    expect(WORLD_IDS.filter((w) => WORLDS[w])).toEqual([...built, ...ahead]);
    expect(built.slice(0, 19)).toEqual(WORLD_IDS.slice(0, 19));
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
  });

  test('each has a name and a title of its own, whether or not it is built', () => {
    expect(['copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'].map((w) => t(`world.${w}.name`))).toEqual(['Copenhagen', 'Barcelona', 'Paris', 'Vienna', 'Budapest', 'Milan', 'Oslo', 'Hamburg', 'Strasbourg', 'Helsingør', 'Tromsø', 'Cape Town']);
    const titles = WORLD_IDS.map((w) => t(`world.${w}.title`));
    WORLD_IDS.forEach((w, i) => {
      expect(t(`world.${w}.name`), w).not.toBe(`world.${w}.name`);
      expect(titles[i], w).toMatch(/^The /);
      // Its procedural bed is listed in the Sound Test under the same title.
      expect(t(`track.${w}-calm`), w).toBe(titles[i]);
    });
    expect(new Set(titles).size).toBe(WORLD_IDS.length);
  });
});

describe('a world that is named but not built', () => {
  test('is closed on every difficulty, even with the world before it cleared', () => {
    const m = open();
    m.createProfile(0, 'Ada');
    for (const w of built) m.applyResult(win(w, 'medium'));
    expect(m.profile.value?.cleared).toEqual(built);
    // A built world after an unbuilt one (the second cities are built side by side) waits for the one before it.
    for (const w of built) expect(m.worldUnlocked(w), w).toBe(true);
    for (const w of ahead) expect(m.worldUnlocked(w), w).toBe(false);
    for (const w of unbuilt) {
      expect(m.worldUnlocked(w), w).toBe(false);
      expect(m.worldUnlocked(w, 'superEasy'), w).toBe(false);
      expect(m.stageUnlocked(w, 'superEasy'), w).toBe(false);
    }
  });

  test('is not offered as the next world, and clearing the last built one still pays in full', () => {
    const last = built[built.length - 1]!;
    const after = WORLD_IDS[WORLD_IDS.indexOf(last) + 1];
    expect(nextWorld(last)).toBe(after && WORLDS[after] ? after : null);
    for (const w of unbuilt) expect(nextWorld(WORLD_IDS[WORLD_IDS.indexOf(w) - 1]!), w).toBeNull();
    const m = open();
    m.createProfile(0, 'Ada');
    for (const w of built.slice(0, -1)) m.applyResult(win(w, 'easy'));
    const r = m.applyResult(win(last, 'easy'));
    expect(r.rewards!.unlockedWorld ?? null).toBeNull();
    expect(r.rewards!.stars).toBe(3);
    expect(m.stars().earned).toBe(built.length * 3);
  });

  test('moves no goalpost: what "every world" asks is still the seven shores', () => {
    expect([...SEVEN_SHORES]).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']);
    expect(ACHIEVEMENT.allStars).toBe(63);
    expect(ACHIEVEMENT.curiosities).toBe(21);
    const m = open();
    m.createProfile(0, 'Ada');
    for (const w of SEVEN_SHORES.slice(0, 6)) m.applyResult(win(w, 'easy'));
    expect(m.profile.value?.achievements).not.toContain('allWorlds');
    m.applyResult(win('kanagawa', 'easy'));
    expect(m.profile.value?.achievements).toContain('allWorlds');
    for (const d of ['medium', 'hard'] as const) for (const w of SEVEN_SHORES) m.applyResult(win(w, d));
    expect(m.profile.value?.achievements).toEqual(expect.arrayContaining(['everyDifficulty', 'allStars']));
  });
});

describe('saves across the change', () => {
  test('a save written when Atlantis was the last id loads unchanged', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    a.createProfile(0, 'Ada');
    const twelve = WORLD_IDS.slice(0, 12);
    for (const w of twelve) a.applyResult(win(w, 'hard'));
    const before = a.profile.value!;
    const raw = backend.get('profile.0')!;
    // Nothing in such a save names a city, so it is byte for byte what the last version wrote.
    expect(raw).not.toMatch(/copenhagen|barcelona|paris|vienna|budapest|milan/);
    a.dispose();
    expect(decodeProfile(JSON.parse(raw))).toEqual(before);
    const b = open(backend);
    b.selectProfile(0);
    expect(b.profile.value).toEqual(before);
    expect(b.profile.value?.cleared).toEqual(twelve);
    expect(b.stars().earned).toBe(12 * 3);
    expect(b.notices.value).toEqual([]);
  });

  test('a save that names a city is a valid save', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    a.createProfile(0, 'Ada');
    const raw = JSON.parse(backend.get('profile.0')!) as Record<string, unknown>;
    const p = decodeProfile({ ...raw, cleared: ['greece', 'paris'], stars: { paris: { easy: 3, medium: 0, hard: 0 } }, last: { world: 'copenhagen', difficulty: 'easy' } });
    expect(p?.cleared).toEqual(['greece', 'paris']);
    expect(p?.stars.paris).toEqual({ easy: 3, medium: 0, hard: 0 });
    expect(p?.last.world).toBe('copenhagen');
  });
});
