import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, screen, settings, type StageResult } from '../../src/app/store';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { BOOSTS } from '../../src/data/economy';
import { RANKS } from '../../src/data/ranks';
import { STORY } from '../../src/data/story';
import { STARTER_TOWERS, TOWERS, TOWER_LIST } from '../../src/data/towers';
import { BOOST_IDS, SEVEN_SHORES, WORLD_IDS, type BoostId, type DifficultyId, type WorldId } from '../../src/data/types';
import { WORLDS, world } from '../../src/data/worlds';
import { en, t } from '../../src/i18n/en';
import { Meta, TUTORIAL_STEPS, currentTutorialStep, nextTutorialStep, rankFor, starsFor, tutorialStart } from '../../src/meta';
import { boostCost, clearXp } from '../../src/meta/rules';
import { MemoryBackend } from '../../src/save/backend';
import type { RunStats, SimEvent } from '../../src/sim/types';
import { Sim } from '../../src/sim/sim';

const metas: Meta[] = [];
function open(backend = new MemoryBackend(), name: string | null = 'Rob'): Meta {
  const m = new Meta(backend, () => new Date('2026-11-28T12:00:00.000Z'));
  metas.push(m);
  if (name !== null) m.createProfile(0, name);
  return m;
}

beforeEach(() => { settings.value = { ...DEFAULT_SETTINGS }; screen.value = 'title'; });
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

const stats = (over: Partial<RunStats> = {}): RunStats => ({
  kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 0, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0, ...over,
});

function result(worldId: WorldId, difficulty: DifficultyId, over: Partial<StageResult> = {}, s: Partial<RunStats> = {}): StageResult {
  const maxLives = { superEasy: 100, easy: 30, medium: 20, hard: 10 }[difficulty];
  return { world: worldId, difficulty, won: true, lives: maxLives, maxLives, seconds: 600, wave: 10, stats: stats(s), eggs: [false, false, false], endless: false, ...over };
}

const ev = (type: SimEvent['type'], s = '', id = 0): SimEvent => ({ type, s, id, v: 0, x: 0, z: 0, x2: 0, z2: 0 });

/** Give a profile stars by clearing worlds in order on the given difficulties. */
/** Clears the seven shores the game shipped with (the further shores are their own tests' business). */
function clearAll(m: Meta, difficulties: DifficultyId[], worlds: readonly WorldId[] = SEVEN_SHORES): void {
  for (const w of worlds) for (const d of difficulties) m.applyResult(result(w, d));
}

describe('stars (§11.4)', () => {
  test('one for clearing, two with half the lives, three with ninety per cent', () => {
    expect(starsFor(false, 20, 20, 'medium')).toBe(0);
    expect(starsFor(true, 1, 20, 'medium')).toBe(1);
    expect(starsFor(true, 9, 20, 'medium')).toBe(1);
    expect(starsFor(true, 10, 20, 'medium')).toBe(2);
    expect(starsFor(true, 17, 20, 'medium')).toBe(2);
    expect(starsFor(true, 18, 20, 'medium')).toBe(3);
    expect(starsFor(true, 27, 30, 'easy')).toBe(3);
    expect(starsFor(true, 9, 10, 'hard')).toBe(3);
    expect(starsFor(true, 100, 100, 'superEasy')).toBe(0);
  });

  test('best per difficulty is kept and only new stars are reported', () => {
    const m = open();
    const a = m.applyResult(result('greece', 'medium', { lives: 10 })).rewards!;
    expect([a.stars, a.newStars]).toEqual([2, 2]);
    const b = m.applyResult(result('greece', 'medium', { lives: 2 })).rewards!;
    expect([b.stars, b.newStars]).toEqual([1, 0]);
    const c = m.applyResult(result('greece', 'medium')).rewards!;
    expect([c.stars, c.newStars]).toEqual([3, 1]);
    m.applyResult(result('greece', 'hard', { lives: 1 }));
    expect(m.profile.value?.stars.greece).toEqual({ easy: 0, medium: 3, hard: 1 });
    expect(m.stars()).toEqual({ earned: 4, spent: 0, free: 4 });
    expect(m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 4 })).rewards).toMatchObject({ stars: 0, newStars: 0, unlockedWorld: null });
  });
});

describe('lost stages', () => {
  test('a won run carried on into endless that later falls is not a lost stage', () => {
    const m = open();
    m.applyResult(result('greece', 'medium'));
    expect(m.profile.value?.stats).toMatchObject({ stagesWon: 1, stagesLost: 0 });
    // The continuation ends in defeat on wave 14 of the endless leg.
    m.applyResult(result('greece', 'medium', { won: false, lives: 0, wave: 14, endless: true }));
    expect(m.profile.value?.stats).toMatchObject({ stagesWon: 1, stagesLost: 0 });
    expect(m.profile.value?.endless.greece).toBe(14);
    // Falling before wave 10 is still a loss, in endless or out of it.
    m.applyResult(result('greece', 'medium', { won: false, lives: 0, wave: 6, endless: true }));
    m.applyResult(result('greece', 'medium', { won: false, lives: 0, wave: 6 }));
    expect(m.profile.value?.stats.stagesLost).toBe(2);
  });
});

describe('ranks and XP (§12.3)', () => {
  test('the curve costs 300 + 150 × n and stops at 30', () => {
    expect(rankFor(0)).toEqual({ rank: 1, title: 'rank.1', into: 0, needed: 450 });
    expect(rankFor(449).rank).toBe(1);
    expect(rankFor(450)).toEqual({ rank: 2, title: 'rank.2', into: 0, needed: 600 });
    expect(rankFor(1049).rank).toBe(2);
    expect(rankFor(1050).rank).toBe(3);
    const top = 29 * 300 + 150 * ((29 * 30) / 2);
    expect(rankFor(top - 1).rank).toBe(29);
    expect(rankFor(top)).toEqual({ rank: 30, title: 'rank.30', into: 0, needed: 0 });
    expect(rankFor(10_000_000).rank).toBe(RANKS.max);
  });

  test('a stage pays for kills, waves, the clear and new stars, times the difficulty', () => {
    const m = open();
    const s = { kills: 200, miniBossKills: 1, bossKills: 1, wavesCleared: 10 };
    // 200 + 40 + 100 + 200 + 500 clear + 300 for three stars, × 1.25
    const r = m.applyResult(result('greece', 'medium', {}, s)).rewards!;
    expect(r.xp).toBe(Math.round(540 * 1.25) + Math.round(800 * 1.25));
    expect(m.profile.value?.xp).toBe(1675);
    expect([r.rankBefore, r.rankAfter]).toEqual([1, 3]);
    expect(m.rank()).toEqual({ rank: 3, title: 'rank.3', into: 1675 - 1050, needed: 750 });
    // A replay pays again for the work but not for stars already held.
    expect(m.applyResult(result('greece', 'medium', {}, s)).rewards!.xp).toBe(675 + 625);
    // A defeat still pays for what was stopped.
    expect(m.applyResult(result('greece', 'hard', { won: false, lives: 0, wave: 3 }, { kills: 30, wavesCleared: 2 })).rewards!.xp).toBe(105);
  });

  test('clear XP grows 10% per world after Greece', () => {
    expect(clearXp('greece', 'easy')).toBe(300);
    expect(clearXp('egypt', 'medium')).toBeCloseTo(550);
    expect(clearXp('kanagawa', 'hard')).toBeCloseTo(1280);
  });

  test('ranks unlock Gust at 2, Falling Star at 3, the Champion at 5, Stillness at 7', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    const at = (rank: number) => {
      let xp = 0;
      for (let n = 1; n < rank; n++) xp += 300 + 150 * n;
      backend.set('profile.1', JSON.stringify({ ...m.profile.value, xp }));
      const fresh = open(backend, null);
      fresh.selectProfile(1);
      return { spells: fresh.spellsUnlocked(), champion: fresh.championUnlocked(), config: fresh.stageConfig('greece', 'medium', 1) };
    };
    expect(at(1)).toMatchObject({ spells: [], champion: false });
    expect(at(2).spells).toEqual(['gust']);
    expect(at(3).spells).toEqual(['gust', 'fallingStar']);
    expect(at(4).champion).toBe(false);
    expect(at(5)).toMatchObject({ spells: ['gust', 'fallingStar'], champion: true });
    expect(at(6).spells).toEqual(['gust', 'fallingStar']);
    const seven = at(7);
    expect(seven.spells).toEqual(['gust', 'fallingStar', 'stillness']);
    expect(seven.config).toMatchObject({ spells: ['gust', 'fallingStar', 'stillness'], champion: true });
  });

  test('progress banked at wave boundaries is not paid twice at the end', () => {
    const m = open();
    const cfg = m.stageConfig('greece', 'easy', 77);
    const snap = (wavesCleared: number, kills: number) => ({
      v: 1 as const, config: cfg, tick: wavesCleared * 3600, rng: 5, waveIndex: wavesCleared, coins: 0, lives: 30, favour: 0, championUsed: false,
      secondWindUsed: false, eggsFound: [false, false, false], stats: stats({ wavesCleared, kills }), nextId: 1, towers: [],
    });
    m.saveRun(snap(1, 10));
    expect(m.profile.value?.xp).toBe(30);
    m.saveRun(snap(1, 10));
    m.saveRun(snap(2, 25));
    expect(m.profile.value?.xp).toBe(65);
    expect(m.profile.value?.stats).toMatchObject({ kills: 25, wavesCleared: 2, secondsPlayed: 120 });
    const r = m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 3, seconds: 150 }, { wavesCleared: 2, kills: 31 })).rewards!;
    expect(r.xp).toBe(71);
    expect(m.profile.value?.xp).toBe(71);
    expect(m.profile.value?.stats).toMatchObject({ kills: 31, stagesLost: 1, secondsPlayed: 150 });
    expect(m.profile.value?.ledger).toBeNull();
    // A new stage with the same seed starts a new account.
    m.stageConfig('greece', 'easy', 77);
    m.saveRun(snap(1, 10));
    expect(m.profile.value?.xp).toBe(101);
  });
});

describe('unlocking (§7.11, §12.1)', () => {
  test('a clear on Easy or above opens the next world and hands over its towers', () => {
    const m = open();
    expect(m.towersUnlocked()).toEqual(STARTER_TOWERS.filter((id) => TOWERS[id]));
    expect(m.worldUnlocked('greece')).toBe(true);
    expect(m.endlessUnlocked('greece')).toBe(false);
    if (WORLDS.egypt) expect(m.worldUnlocked('egypt')).toBe(false);

    expect(m.applyResult(result('greece', 'easy', { won: false, lives: 0 })).rewards).toMatchObject({ unlockedTowers: [], unlockedWorld: null, chapter: null });
    const r = m.applyResult(result('greece', 'easy', { lives: 3 })).rewards!;
    expect(r.unlockedTowers).toEqual(world('greece').unlocks.filter((id) => TOWERS[id]));
    expect(r.unlockedWorld).toBe(WORLDS.egypt ? 'egypt' : null);
    expect(r.chapter).toBe(1);
    expect(m.chapters()).toBe(1);
    expect(m.profile.value?.cleared).toEqual(['greece']);
    expect(m.endlessUnlocked('greece')).toBe(true);
    if (WORLDS.egypt) expect(m.worldUnlocked('egypt')).toBe(true);
    for (const id of r.unlockedTowers) {
      expect(m.towersUnlocked()).toContain(id);
      expect(m.hasSeen(`tower.${id}`)).toBe(true);
    }
    expect(m.stageConfig('greece', 'medium', 5).towers).toEqual(m.towersUnlocked());

    // Clearing it again reveals nothing new.
    expect(m.applyResult(result('greece', 'hard')).rewards).toMatchObject({ unlockedTowers: [], unlockedWorld: null, chapter: null });
  });

  test('seven worlds reveal seven chapters, in order', () => {
    const m = open();
    const chapters = SEVEN_SHORES.map((w) => m.applyResult(result(w, 'easy')).rewards!.chapter);
    expect(chapters).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(m.chapters()).toBe(STORY.chapters);
    expect(m.stars().earned).toBe(21);
  });
});

describe('Super Easy (§11.3)', () => {
  test('everything is available inside it', () => {
    const m = open();
    const cfg = m.stageConfig('greece', 'superEasy', 9, true);
    expect(cfg.towers).toEqual(TOWER_LIST.map((x) => x.id));
    expect(cfg.spells).toEqual(['gust', 'fallingStar', 'stillness']);
    expect(cfg.champion).toBe(true);
    expect(cfg.endless).toBe(true);
    for (const w of WORLD_IDS) if (WORLDS[w]) expect(m.worldUnlocked(w, 'superEasy')).toBe(true);
    expect(m.endlessUnlocked('greece', 'superEasy')).toBe(true);
    expect(m.tutorialDue('greece', 'superEasy')).toBe(false);
  });

  test('nothing done there unlocks anything, but curiosities and the codex count and XP is quartered', () => {
    const m = open();
    const cfg = m.stageConfig('greece', 'superEasy', 9);
    m.onEvents([ev('enemySpawn', 'runner'), ev('bossEnter', 'talos'), ev('towerPlaced', 'archer'), ev('egg', 'greece.owl', 0)], { config: cfg });
    const r = m.applyResult(result('greece', 'superEasy', { eggs: [true, false, false], endless: false }, { kills: 100, wavesCleared: 10, leaks: 0, towerTypes: ['archer'], powersActive: 1, powersAlwaysOn: 1 })).rewards!;
    expect(r).toMatchObject({ stars: 0, newStars: 0, unlockedTowers: [], unlockedWorld: null, chapter: null });
    // (100 kills + 200 waves) × 0.25, 300 clear × 0.25, first egg 250 × 0.25 (rounded)
    expect(r.xp).toBe(75 + 75 + 63);
    const p = m.profile.value!;
    expect(p.cleared).toEqual([]);
    expect(p.stars).toEqual({});
    expect(m.stars().earned).toBe(0);
    expect(m.endlessUnlocked('greece')).toBe(false);
    expect(m.chapters()).toBe(0);
    expect(m.towersUnlocked()).toEqual(STARTER_TOWERS.filter((id) => TOWERS[id]));
    expect(p.eggs).toEqual(['greece.owl']);
    expect(p.codex).toEqual(expect.arrayContaining(['world.greece', 'enemy.greece.runner', 'boss.talos', 'tower.archer']));
    expect(r.achievements).toEqual(['firstCuriosity']);
    expect(p.achievements).toEqual(['firstCuriosity']);

    // Endless records are not kept from the sandbox either.
    m.stageConfig('greece', 'superEasy', 10, true);
    m.applyResult(result('greece', 'superEasy', { won: false, lives: 0, wave: 40, endless: true }, { wavesCleared: 39 }));
    expect(m.profile.value?.endless).toEqual({});
  });
});

describe('curiosities (§13)', () => {
  test('250 XP the first time ever, 25 after, once per run', () => {
    const m = open();
    let cfg = m.stageConfig('greece', 'easy', 1);
    m.onEvents([ev('egg', 'greece.owl', 0)], { config: cfg });
    m.onEvents([ev('egg', 'greece.owl', 0)], { config: cfg });
    expect(m.profile.value?.xp).toBe(250);
    expect(m.applyResult(result('greece', 'easy', { won: false, lives: 0, eggs: [true, false, false] })).rewards!.xp).toBe(250);

    cfg = m.stageConfig('greece', 'easy', 2);
    m.onEvents([ev('egg', 'greece.owl', 0), ev('egg', 'greece.horse', 1)], { config: cfg });
    expect(m.profile.value?.xp).toBe(250 + 25 + 250);
    expect(m.profile.value?.eggs).toEqual(['greece.owl', 'greece.horse']);
    expect(m.profile.value?.stats.eggsFound).toBe(3);

    // Without the event wiring the result alone is enough.
    m.stageConfig('greece', 'easy', 3);
    expect(m.applyResult(result('greece', 'easy', { won: false, lives: 0, eggs: [false, false, true] })).rewards!.xp).toBe(250);
    expect(m.profile.value?.eggs).toHaveLength(3);
  });
});

describe('Boost Shop (§12.2)', () => {
  test('everything costs 83 stars against 63 available', () => {
    expect(BOOST_IDS.reduce((n, id) => n + boostCost(id, BOOSTS[id].costs.length), 0)).toBe(83);
    expect(boostCost('deepPockets', 2)).toBe(3);
    expect(boostCost('secondWind', 1)).toBe(5);
    const m = open();
    clearAll(m, ['easy', 'medium', 'hard']);
    expect(m.stars()).toEqual({ earned: 63, spent: 0, free: 63 });
  });

  test('purchases are limited by free stars and refunds are free', () => {
    const m = open();
    expect(m.setBoost('deepPockets', 1)).toBe('stars');
    clearAll(m, ['easy'], ['greece', 'egypt']);
    expect(m.stars().free).toBe(6);
    expect(m.setBoost('deepPockets', 3)).toBe('ok');
    expect(m.stars()).toEqual({ earned: 6, spent: 6, free: 0 });
    expect(m.setBoost('thickWalls', 1)).toBe('stars');
    expect(m.setBoost('deepPockets', 4)).toBe('badRank');
    expect(m.setBoost('secondWind', 2)).toBe('badRank');
    expect(m.setBoost('nonsense' as BoostId, 1)).toBe('badRank');
    expect(m.setBoost('deepPockets', 1.5)).toBe('badRank');
    expect(m.setBoost('deepPockets', 1)).toBe('ok');
    expect(m.stars().free).toBe(5);
    expect(m.setBoost('secondWind', 1)).toBe('ok');
    expect(m.stars().free).toBe(0);
    expect(m.setBoost('secondWind', 0)).toBe('ok');
    expect(m.setBoost('deepPockets', 0)).toBe('ok');
    expect(m.profile.value?.boosts).toEqual({});
    expect(m.stars()).toEqual({ earned: 6, spent: 0, free: 6 });
  });

  test('the loadout reaches the stage, cannot change during one, and survives a reload', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    clearAll(m, ['easy'], ['greece', 'egypt']);
    m.setBoost('keenSight', 2);
    m.setBoost('thickWalls', 1);
    expect(m.stageConfig('greece', 'medium', 1).boosts).toEqual({ keenSight: 2, thickWalls: 1 });
    screen.value = 'stage';
    expect(m.setBoost('thickWalls', 0)).toBe('inStage');
    screen.value = 'shop';
    const again = open(backend, null);
    expect(again.boostRank('keenSight')).toBe(2);
    expect(again.stars()).toEqual({ earned: 6, spent: 4, free: 2 });
  });
});

describe('Purist', () => {
  test('Hard with boosts off earns the medal; the toggle means nothing elsewhere', () => {
    const m = open();
    clearAll(m, ['easy'], ['greece']);
    m.setBoost('heavyHitters', 2);
    expect(m.stageConfig('greece', 'medium', 1, false, true).boosts).toEqual({ heavyHitters: 2 });
    m.applyResult(result('greece', 'medium'));
    expect(m.profile.value?.purist).toEqual([]);

    m.stageConfig('greece', 'hard', 2);
    expect(m.applyResult(result('greece', 'hard')).rewards!.achievements).not.toContain('purist');
    expect(m.profile.value?.purist).toEqual([]);

    expect(m.stageConfig('greece', 'hard', 3, false, true).boosts).toEqual({});
    expect(m.applyResult(result('greece', 'hard', { won: false, lives: 0 })).rewards!.achievements).toEqual([]);
    expect(m.profile.value?.purist).toEqual([]);

    m.stageConfig('greece', 'hard', 4, false, true);
    expect(m.applyResult(result('greece', 'hard', { lives: 1 })).rewards!.achievements).toEqual(expect.arrayContaining(['purist', 'lastLife']));
    expect(m.profile.value?.purist).toEqual(['greece']);
    // The loadout itself is untouched.
    expect(m.boostRank('heavyHitters')).toBe(2);
  });

  test('the flag survives a save and reload in the middle of the run', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    const cfg = a.stageConfig('greece', 'hard', 8, false, true);
    a.saveRun({
      v: 1, config: cfg, tick: 0, rng: 1, waveIndex: 0, coins: 250, lives: 10, favour: 0, championUsed: false, secondWindUsed: false,
      eggsFound: [false, false, false], stats: stats(), nextId: 1, towers: [],
    });
    const b = open(backend, null);
    expect(b.loadRun()?.config.seed).toBe(8);
    b.applyResult(result('greece', 'hard'));
    expect(b.profile.value?.purist).toEqual(['greece']);
  });
});

describe('endless (§10.3)', () => {
  for (const live of [true, false]) {
    test('a continued clear keeps its checkpoint, milestones and time after a reload, live switch ' + live, () => {
      const storage = new MemoryBackend();
      const m = open(storage);
      const config = m.stageConfig('greece', 'easy', 42, live);
      const next = new Sim({ ...config, endless: true }, { world: world('greece') }).snapshot();
      next.waveIndex = 10;
      next.tick = 600 * 60;
      next.stats = stats({ wavesCleared: 10, kills: 12 });
      m.saveRun({ ...next, waveIndex: 9, tick: 550 * 60, stats: stats({ wavesCleared: 9, kills: 10 }) });
      m.applyResult(result('greece', 'easy', { endless: live }, next.stats), live ? next : undefined);
      if (live) expect(open(storage, null).loadRun()).toEqual(next);
      else {
        expect(m.loadRun()).toBeNull();
        m.saveRun(next);
      }
      const xp = m.profile.value!.xp;
      const b = open(storage, null);
      expect(b.loadRun()?.waveIndex).toBe(10);
      b.saveRun({ ...next, tick: 700 * 60, waveIndex: 15, stats: stats({ wavesCleared: 15, kills: 12 }) });
      expect(b.profile.value?.xp).toBe(xp + 100 + 150);
      b.applyResult(result('greece', 'easy', { wave: 20, endless: true, seconds: 800 }, { wavesCleared: 20, kills: 12 }));
      expect(b.profile.value?.xp).toBe(xp + 200 + 300);
      expect(b.profile.value?.stats).toMatchObject({ stagesWon: 1, stagesLost: 0, wavesCleared: 20, kills: 12, secondsPlayed: 800 });
      expect(b.loadRun()).toBeNull();
      expect(b.profile.value?.ledger).toBeNull();
    });
  }

  test('wave 10 pays the stage once; the run then records its best wave and 150 XP per 5 waves', () => {
    const m = open();
    m.stageConfig('greece', 'easy', 5, true);
    const first = m.applyResult(result('greece', 'easy', { endless: true }, { wavesCleared: 10, kills: 100 })).rewards!;
    expect(first).toMatchObject({ stars: 3, newStars: 3, chapter: 1, rankBefore: 1 });
    expect(first.xp).toBe(100 + 200 + 300 + 300);
    expect(m.profile.value?.stats.stagesWon).toBe(1);
    expect(m.profile.value?.endless).toEqual({});

    const end = m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 23, endless: true }, { wavesCleared: 22, kills: 400 })).rewards!;
    // 300 more kills, 12 more waves, two endless awards (waves 15 and 20)
    expect(end.xp).toBe(300 + 240 + 300);
    expect(end).toMatchObject({ stars: 0, newStars: 0, chapter: null, rankBefore: first.rankAfter });
    expect(m.profile.value?.endless).toEqual({ greece: 23 });
    expect(m.profile.value?.stats).toMatchObject({ stagesWon: 1, stagesLost: 0, kills: 400, wavesCleared: 22 });
    expect(m.profile.value?.xp).toBe(900 + 840);

    // A worse run does not lower the record.
    m.stageConfig('greece', 'easy', 6, true);
    m.applyResult(result('greece', 'easy', { endless: true }, { wavesCleared: 10 }));
    m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 12, endless: true }, { wavesCleared: 11 }));
    expect(m.profile.value?.endless).toEqual({ greece: 23 });
  });
});

describe('achievements (§12.5)', () => {
  test('about twenty, each with a name and a description', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(18);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(t(`achievement.${a.id}.name`)).not.toBe(`achievement.${a.id}.name`);
      expect(t(`achievement.${a.id}.desc`)).not.toBe(`achievement.${a.id}.desc`);
    }
  });

  test('stage feats are earned once, from the result', () => {
    const m = open();
    const r = m.applyResult(result('greece', 'medium', {}, { leaks: 0, towerTypes: ['archer', 'frost'], powersActive: 1 })).rewards!;
    expect(r.achievements.sort()).toEqual(['firstClear', 'firstPower', 'noLeak', 'threeStars', 'threeTypes']);
    const again = m.applyResult(result('greece', 'medium', { lives: 1 }, { leaks: 9, towerTypes: ['archer', 'frost', 'catapult', 'storm'], powersActive: 1, powersAlwaysOn: 2 })).rewards!;
    expect(again.achievements.sort()).toEqual(['bothPowers', 'lastLife']);
    expect(m.applyResult(result('greece', 'hard', { lives: 5 }, { leaks: 3, towerTypes: ['archer', 'frost', 'catapult', 'storm'] })).rewards!.achievements).toEqual(['hardClear']);
    expect(m.profile.value?.achievements).toHaveLength(8);
  });

  test('long-haul feats: every world, every difficulty, every star, the loadout, rank, kills, curiosities, endless', () => {
    const m = open();
    clearAll(m, ['easy']);
    expect(m.profile.value?.achievements).toContain('allWorlds');
    expect(m.profile.value?.achievements).not.toContain('everyDifficulty');
    expect(m.setBoost('secondWind', 1)).toBe('ok');
    expect(m.profile.value?.achievements).toContain('secondWind');
    for (const id of ['deepPockets', 'thickWalls', 'keenSight'] as const) m.setBoost(id, 3);
    m.setBoost('keenSight', 2);
    m.setBoost('quickDraw', 1);
    expect(m.stars()).toEqual({ earned: 21, spent: 21, free: 0 });
    expect(m.profile.value?.achievements).toContain('fullLoadout');

    clearAll(m, ['medium', 'hard']);
    expect(m.profile.value?.achievements).toEqual(expect.arrayContaining(['everyDifficulty', 'allStars', 'hardClear']));
    expect(m.profile.value?.achievements).not.toContain('puristAll');

    m.applyResult(result('greece', 'easy', {}, { kills: 1000 }));
    expect(m.profile.value?.achievements).toContain('kills1000');
    expect(m.rank().rank).toBeGreaterThanOrEqual(10);
    expect(m.profile.value?.achievements).toContain('rank10');

    m.stageConfig('greece', 'easy', 1, true);
    m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 16, endless: true }, { wavesCleared: 15 }));
    expect(m.profile.value?.achievements).toContain('endless15');
    expect(m.profile.value?.achievements).not.toContain('endless30');
    m.stageConfig('greece', 'easy', 2, true);
    expect(m.applyResult(result('greece', 'easy', { won: false, lives: 0, wave: 30, endless: true }, { wavesCleared: 29 })).rewards!.achievements).toEqual(['endless30']);

    let found = 0;
    for (const w of WORLD_IDS) {
      if (!WORLDS[w]) continue;
      m.stageConfig(w, 'superEasy', 1);
      m.applyResult(result(w, 'superEasy', { won: false, lives: 0, eggs: [true, true, true] }));
      found += 3;
    }
    expect(m.profile.value?.eggs).toHaveLength(found);
    expect(m.profile.value?.achievements.includes('allCuriosities')).toBe(found >= 21);
  });
});

describe('bookkeeping during play', () => {
  test('codex entries appear as things do, and nothing is written when nothing is new', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    const cfg = m.stageConfig('greece', 'medium', 3);
    m.onEvents([], { config: cfg });
    m.onEvents([ev('enemySpawn', 'runner'), ev('enemySpawn', 'runner'), ev('enemySpawn', 'flyer'), ev('bossEnter', 'minotaur')], { config: cfg });
    expect(m.profile.value?.codex).toEqual(['world.greece', 'enemy.greece.runner', 'enemy.greece.flyer', 'boss.minotaur']);
    const before = m.profile.value;
    m.onEvents([ev('enemySpawn', 'runner'), ev('fire', 'archer'), ev('powerUsed', 'archer'), ev('spell', 'gust'), ev('champion')], { config: cfg });
    expect(m.profile.value).toBe(before);
    m.applyResult(result('greece', 'medium'));
    expect(m.profile.value?.stats).toMatchObject({ powersUsed: 1, spellsCast: 1, championsSummoned: 1 });
    expect(m.profile.value?.last).toEqual({ world: 'greece', difficulty: 'medium' });
  });

  test('the shell can play before any profile is chosen', () => {
    const backend = new MemoryBackend();
    const m = open(backend, null);
    expect(m.profile.value).toBeNull();
    expect(m.stageConfig('greece', 'medium', 1)).toMatchObject({ boosts: {}, spells: [], champion: false, endless: false });
    expect(m.loadRun()).toBeNull();
    m.clearRun();
    expect(m.applyResult(result('greece', 'medium')).rewards?.stars).toBe(3);
    expect(m.slots.value[0]).toMatchObject({ slot: 0, name: '', stars: 3, worldsCleared: 1 });
    expect(open(backend, null).profile.value?.cleared).toEqual(['greece']);
  });
});

describe('tutorial (§14.4)', () => {
  test('seven steps, each waiting for its action', () => {
    expect(TUTORIAL_STEPS).toHaveLength(7);
    for (const step of TUTORIAL_STEPS) expect(t(`tutorial.${step}`)).not.toBe(`tutorial.${step}`);
    let s = tutorialStart();
    const feed = (type: string, sub?: string) => { s = nextTutorialStep(s, { type, s: sub }); return [currentTutorialStep(s), s.visible]; };
    expect([currentTutorialStep(s), s.visible]).toEqual(['place', true]);
    // Other actions never block and never advance the wrong step.
    expect(feed('towerUpgraded')).toEqual(['place', true]);
    expect(feed('towerPlaced', 'archer')).toEqual(['play', true]);
    expect(feed('countdown')).toEqual(['countdown', true]);
    expect(feed('countdown')).toEqual(['countdown', true]);
    expect(feed('waveStart')).toEqual(['upgrade', true]);
    expect(feed('towerUpgraded', 'archer')).toEqual(['flyer', false]);
    expect(feed('towerSold')).toEqual(['flyer', false]);
    expect(feed('enemySpawn', 'runner')).toEqual(['flyer', false]);
    expect(feed('enemySpawn', 'flyer')).toEqual(['flyer', true]);
    expect(feed('enemyDied', 'runner')).toEqual(['flyer', true]);
    expect(feed('enemyDied', 'flyer')).toEqual(['sell', true]);
    expect(feed('towerSold')).toEqual(['fork', false]);
    expect(feed('powerChosen')).toEqual(['fork', false]);
    expect(feed('forkAffordable')).toEqual(['fork', true]);
    expect(feed('powerChosen', 'active')).toEqual([null, false]);
    expect(s.done).toBe(true);
    expect(nextTutorialStep(s, { type: 'towerPlaced' })).toBe(s);
    expect(nextTutorialStep(tutorialStart(), { type: 'skip' }).done).toBe(true);
  });

  test('due on Greece only, until done', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    expect(m.tutorialDue('greece', 'medium')).toBe(true);
    expect(m.tutorialDue('egypt', 'medium')).toBe(false);
    m.completeTutorial();
    expect(m.tutorialDue('greece', 'easy')).toBe(false);
    expect(open(backend, null).tutorialDue('greece', 'easy')).toBe(false);
  });
});

describe('strings', () => {
  test('ranks, chapters, boosts and notices all have words, without em dashes', () => {
    for (let n = 1; n <= RANKS.max; n++) expect(t(`rank.${n}`)).not.toBe(`rank.${n}`);
    for (let n = 1; n <= STORY.chapters; n++) expect(t(`story.${n}`).length).toBeGreaterThan(40);
    for (const id of BOOST_IDS) {
      expect(t(`boost.${id}.name`)).not.toBe(`boost.${id}.name`);
      expect(t(`boost.${id}.desc`, { n: 10 })).not.toBe(`boost.${id}.desc`);
    }
    for (const key of ['restored', 'fresh', 'settingsRestored', 'settingsReset', 'imported', 'importInvalid', 'reset']) expect(t(`notice.${key}`, { slot: 1 })).not.toBe(`notice.${key}`);
    const words = JSON.stringify([en.rank, en.story, en.achievement, en.boost, en.notice, en.tutorial]);
    expect(words).not.toContain('—');
  });
});
