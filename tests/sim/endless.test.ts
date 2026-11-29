import { describe, expect, test } from 'vitest';
import { ENDLESS } from '../../src/data/economy';
import { WORLD_LIST } from '../../src/data/worlds';
import { world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import { build, sandbox } from './helpers';

/** Play the wave in progress to its end by felling everything that comes. */
function clearWave(sim: Sim): void {
  const from = sim.waveIndex;
  for (let i = 0; i < 60 * 600 && sim.waveIndex === from && sim.phase !== 'victory' && sim.phase !== 'defeat'; i++) {
    sim.step();
    if (i % 30 === 0) sim.apply({ type: 'Dev', action: 'killAll' });
  }
}
/** A stage standing before wave `n`, with the Endless switch as given. */
function at(n: number, endless: boolean, seed = 3): Sim {
  const sim = sandbox('greece', 'superEasy', seed);
  sim.apply({ type: 'Dev', action: 'invulnerable' });
  sim.apply({ type: 'SetEndless', on: endless });
  sim.apply({ type: 'Dev', action: 'jumpWave', n });
  return sim;
}

describe('the Endless switch and what comes after wave 10 (decision 35)', () => {
  test('every fifth wave past the tenth brings a mini-boss or a boss: 15 mini, 20 boss, 25 mini, 30 boss', () => {
    for (const w of WORLD_LIST.map((d) => d.id))
      for (const seed of [1, 7, 99]) {
        const sim = sandbox(w, 'medium', seed, { endless: true });
        for (let n = 11; n <= 60; n++) {
          const units = sim.waveDef(n - 1).groups.map((g) => g.unit);
          const boss = units.filter((u) => u === 'boss').length, mini = units.filter((u) => u === 'miniBoss').length;
          expect([n, boss, mini]).toEqual([n, n % ENDLESS.bossEvery === 0 ? 1 : 0, n % ENDLESS.bossEvery !== 0 && n % ENDLESS.miniBossEvery === 0 ? 1 : 0]);
          expect(units.length).toBeGreaterThanOrEqual(boss + mini + 3);
        }
      }
    expect([ENDLESS.miniBossEvery, ENDLESS.bossEvery]).toEqual([5, 10]);
  }, 60_000);

  test('the bosses of an endless wave are the stage\'s own two, and they toughen with the wave', () => {
    const sim = sandbox('egypt', 'medium', 1, { endless: true });
    const hp = (n: number, kind: 'boss' | 'miniBoss'): number => {
      sim.waveIndex = n - 1;
      const e = sim.spawnEnemy(kind, 0);
      expect(e.boss).toBe(kind === 'boss' ? world('egypt').boss : world('egypt').miniBoss);
      return e.maxHp;
    };
    expect(hp(20, 'boss') / hp(10, 'boss')).toBeCloseTo(Math.pow(1 + ENDLESS.healthGrowth, 10), 6);
    expect(hp(30, 'boss')).toBeGreaterThan(hp(20, 'boss'));
    expect(hp(25, 'miniBoss') / hp(15, 'miniBoss')).toBeCloseTo(Math.pow(1 + ENDLESS.healthGrowth, 10), 6);
  });

  test('waves 11 to 30 ramp: every enemy has 8% more health each wave, and the counts grow by 12% of the base a wave', () => {
    const sim = sandbox('greece', 'medium', 4, { endless: true });
    let lastHp = 0;
    const sizes: number[] = [];
    for (let n = 11; n <= 30; n++) {
      sim.waveIndex = n - 1;
      const e = sim.spawnEnemy('soldier', 0);
      if (lastHp) expect(e.maxHp / lastHp).toBeCloseTo(1 + ENDLESS.healthGrowth, 6);
      expect(e.maxHp).toBeGreaterThan(lastHp);
      lastHp = e.maxHp;
      // Counts are rolled per wave, so they are compared over many seeds: the average wave keeps growing.
      let total = 0;
      for (let seed = 1; seed <= 40; seed++)
        total += sandbox('greece', 'medium', seed, { endless: true }).waveDef(n - 1).groups.reduce((sum, g) => sum + (g.unit === 'boss' || g.unit === 'miniBoss' ? 0 : g.count), 0);
      sizes.push(total / 40);
    }
    const early = sizes.slice(0, 5).reduce((a, b) => a + b, 0), late = sizes.slice(15).reduce((a, b) => a + b, 0);
    expect(late / early).toBeGreaterThan(2);
    expect(sizes[19]!).toBeGreaterThan(sizes[9]!);
    expect(sizes[9]!).toBeGreaterThan(sizes[0]!);
  }, 60_000);

  test('off (as every stage starts): clearing wave 10 ends the stage', () => {
    const sim = at(10, false);
    sim.apply({ type: 'StartWave' });
    clearWave(sim);
    expect(sim.phase).toBe('victory');
    expect(sim.drainEvents().filter((e) => e.type === 'victory').map((e) => e.s)).toEqual(['']);
    expect(sim.apply({ type: 'SetEndless', on: true })).toBe(false);
  });

  test('switched on mid-stage: wave 10 reports the clear once, and play runs on into wave 11 and a mini-boss at 15', () => {
    const sim = at(9, false);
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 400; i++) sim.step();
    expect(sim.apply({ type: 'SetEndless', on: true })).toBe(true);
    expect(sim.config.endless).toBe(true);
    clearWave(sim);
    sim.apply({ type: 'StartWave' });
    clearWave(sim);
    expect(sim.phase).toBe('between');
    expect(sim.waveIndex).toBe(10);
    expect(sim.drainEvents().filter((e) => e.type === 'victory').map((e) => e.s)).toEqual(['endless']);
    for (let n = 11; n <= 15; n++) {
      sim.apply({ type: 'StartWave' });
      if (n === 15) {
        for (let i = 0; i < 60 * 8; i++) sim.step();
        expect(sim.drainEvents().some((e) => e.type === 'bossEnter' && e.s === world('greece').miniBoss!.id)).toBe(true);
      }
      clearWave(sim);
    }
    expect(sim.waveIndex).toBe(15);
    expect(sim.drainEvents().filter((e) => e.type === 'victory')).toEqual([]);
  }, 60_000);

  test('switched off during endless play: the wave in progress is the last, and the stage ends won', () => {
    const sim = at(12, true);
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 400; i++) sim.step();
    sim.drainEvents();
    expect(sim.apply({ type: 'SetEndless', on: false })).toBe(true);
    expect(sim.phase).not.toBe('victory');
    clearWave(sim);
    expect(sim.phase).toBe('victory');
    expect(sim.waveIndex).toBe(12);
    expect(sim.drainEvents().filter((e) => e.type === 'victory').map((e) => e.s)).toEqual(['']);
    // Changing one's mind in time keeps it going.
    const again = at(12, true);
    again.apply({ type: 'StartWave' });
    again.apply({ type: 'SetEndless', on: false });
    again.apply({ type: 'SetEndless', on: true });
    clearWave(again);
    expect(again.phase).toBe('between');
  }, 60_000);

  test('the switch is saved with the run at once, survives a restore, and is deterministic', () => {
    const sim = at(3, false);
    build(sim, 'archer', ...((): [number, number] => { const tl = sim.map.tiles.find((o) => sim.canPlace('archer', o.x, o.z))!; return [tl.x, tl.z]; })());
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 300; i++) sim.step();
    sim.drainEvents();
    sim.apply({ type: 'SetEndless', on: true });
    expect(sim.lastSnapshot.config.endless).toBe(true);
    expect(sim.drainEvents().some((e) => e.type === 'autosave')).toBe(true);
    const back = Sim.restore(JSON.parse(JSON.stringify(sim.lastSnapshot)), { world: world('greece'), devEnabled: true });
    expect(back.config.endless).toBe(true);
    expect(back.snapshot().config.endless).toBe(true);
    const play = (): string => {
      const s = at(10, false, 11);
      s.apply({ type: 'StartWave' });
      for (let i = 0; i < 200; i++) s.step();
      s.apply({ type: 'SetEndless', on: true });
      clearWave(s);
      s.apply({ type: 'StartWave' });
      for (let i = 0; i < 900; i++) s.step();
      return s.hash();
    };
    expect(play()).toBe(play());
  }, 60_000);

  test('the Training Ground has no such switch: it never ends anyway', async () => {
    const { PRACTICE, stageWorld } = await import('../../src/data/practice');
    const sim = new Sim(
      { world: 'training', difficulty: PRACTICE.difficulty, seed: 1, boosts: {}, towers: ['archer'], spells: [], champion: false, autoStart: false, endless: false, practice: { roles: ['runner'], toughness: 'normal' } },
      { world: stageWorld('training') },
    );
    expect(sim.apply({ type: 'SetEndless', on: true })).toBe(false);
    expect(sim.config.endless).toBe(false);
  });
});
