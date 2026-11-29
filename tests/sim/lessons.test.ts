import { describe, expect, test } from 'vitest';
import { LESSONS, LESSON_IDS, lessonById, type LessonDef } from '../../src/data/lessons';
import { TOWER_MATCHUPS, roleFacts, towerFacts } from '../../src/data/matchups';
import { PRACTICE, stageWorld } from '../../src/data/practice';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import { ROLES, TOWER_IDS } from '../../src/data/types';
import { t } from '../../src/i18n/en';
import { lessonAdvance, lessonHint, lessonStart, nextLesson, type LessonProgress } from '../../src/meta/lessons';
import { Sim } from '../../src/sim/sim';
import type { SimEvent } from '../../src/sim/types';

function yard(): Sim {
  return new Sim(
    {
      world: 'training', difficulty: PRACTICE.difficulty, seed: 1, boosts: {}, towers: TOWER_LIST.map((d) => d.id), spells: [], champion: false,
      autoStart: false, endless: false, practice: { roles: [...ROLES], toughness: 'normal' },
    },
    { world: stageWorld('training') },
  );
}

/**
 * Play a lesson the way its card suggests: start it, put each suggested tower on its suggested tile as the hint
 * asks for it, do the one thing a step names (upgrade, choose, unleash, sell), and wait. Returns the seconds taken.
 */
function follow(def: LessonDef, sim = yard(), maxSeconds = 150): { seconds: number; p: LessonProgress; sim: Sim } {
  sim.apply({ type: 'Practice', roles: def.roles, toughness: def.toughness, clear: !def.keep });
  let p = lessonStart(def);
  let events: SimEvent[] = sim.drainEvents();
  for (let tick = 0; tick < maxSeconds * 60; tick++) {
    if (tick % 6 === 0) {
      p = lessonAdvance(def, p, sim, events);
      events = [];
      if (p.done) return { seconds: tick / 60, p, sim };
      const hint = lessonHint(def, p, sim);
      if (hint) expect(sim.apply({ type: 'PlaceTower', tower: hint.tower, x: hint.x, z: hint.z }), `${def.id}: ${hint.tower} at ${hint.x},${hint.z}`).toBe(true);
      // The steps that ask the player to press something.
      def.steps.forEach((step, i) => {
        if (p.met[i]) return;
        if (step.kind === 'have' && !step.tower && !sim.towers.length) sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
        if (step.kind === 'have' && !step.tower && step.tier === undefined && !step.power) return;
        if (step.kind === 'event' && step.type === 'towerSold' && !sim.towers.length) sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
        const tw = sim.towers[0];
        if (!tw) return;
        if (step.kind === 'event' && step.type === 'towerUpgraded') sim.apply({ type: 'Upgrade', id: tw.id });
        if (step.kind === 'have' && step.tier !== undefined) sim.apply({ type: 'Upgrade', id: tw.id });
        if (step.kind === 'have' && step.power) {
          // Whoever chose ALWAYS ON at the fork a lesson ago needs a second tower for this one.
          let fresh = sim.towers.find((o) => !o.power);
          if (!fresh) {
            const spot = sim.map.tiles.find((tl) => sim.canPlace('archer', tl.x, tl.z))!;
            sim.apply({ type: 'PlaceTower', tower: 'archer', x: spot.x, z: spot.z });
            fresh = sim.towers[sim.towers.length - 1]!;
          }
          for (let n = 0; n < 4; n++) sim.apply({ type: 'Upgrade', id: fresh.id });
          sim.apply({ type: 'ChoosePower', id: fresh.id, choice: 'active' });
        }
        if (step.kind === 'event' && step.type === 'powerChosen' && tw.tier === 4) sim.apply({ type: 'ChoosePower', id: tw.id, choice: 'alwaysOn' });
        const armed = sim.towers.find((o) => o.power === 'active');
        if (step.kind === 'event' && step.type === 'powerUsed' && armed) sim.apply({ type: 'UsePower', id: armed.id, x: 10, z: 9 });
        if (step.kind === 'event' && step.type === 'towerSold') sim.apply({ type: 'Sell', id: tw.id });
      });
    }
    sim.step();
    events.push(...sim.drainEvents());
  }
  return { seconds: maxSeconds, p, sim };
}

describe('the tour', () => {
  test('one lesson for each of the ten towers, then at least seven on working together', () => {
    const towers = LESSONS.filter((l) => l.group === 'tower');
    expect(towers.map((l) => l.tower)).toEqual([...TOWER_IDS]);
    expect(towers.map((l) => l.id)).toEqual([...TOWER_IDS]);
    expect(LESSONS.filter((l) => l.group === 'together').map((l) => l.id)).toEqual(['slow', 'air', 'armour', 'high', 'fork', 'power', 'sell']);
    expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
  });

  test('every lesson has its words, and every step a sentence', () => {
    for (const l of LESSONS) {
      for (const key of [`training.lesson.${l.id}.title`, `training.lesson.${l.id}.why`]) expect(t(key), key).not.toBe(key);
      expect(l.roles.length).toBeGreaterThan(0);
      for (const step of l.steps) {
        if (step.kind === 'status') expect(t(`training.step.status.${step.status}`)).not.toContain('training.');
        if (step.kind === 'event') expect(t(`training.step.event.${step.type === 'fx' ? step.s : step.type}`)).not.toContain('training.');
      }
    }
    for (const role of ROLES) for (const key of [`training.plural.${role}`, `card.enemy.note.${role}`]) expect(t(key), key).not.toBe(key);
  });

  test('every suggested tile is free building ground that the suggested tower fits on', () => {
    const sim = yard();
    for (const l of LESSONS)
      for (const step of l.steps) {
        if (step.kind !== 'have' || !step.tile) continue;
        expect(step.tower, l.id).toBeDefined();
        const [x, z] = step.tile;
        expect(sim.canPlace(step.tower!, x, z), `${l.id}: ${step.tower} at ${x},${z}`).toBe(true);
        if (step.high) expect(sim.map.tile(x, z)!.type).toBe('HIGH');
        if (step.water) expect(sim.map.besideWater(x, z, TOWERS[step.tower!].footprint)).toBe(true);
      }
  });

  test.each(LESSONS.map((l) => [l.id] as const))('%s can be finished by doing what its card says, on the real yard', (id) => {
    const def = lessonById(id)!;
    const { seconds, p } = follow(def);
    expect(p.met, `${id} after ${seconds}s`).toEqual(def.steps.map(() => true));
    expect(p.done).toBe(true);
    // Short enough to hold attention: nobody waits two minutes for a tick.
    expect(seconds).toBeLessThan(120);
  });

  test('the whole tour in one sitting, towers left standing from one lesson to the next', () => {
    const sim = yard();
    for (const def of LESSONS) {
      const { p } = follow(def, sim);
      expect(p.done, def.id).toBe(true);
    }
  });

  test('nothing is ticked by standing still', () => {
    for (const def of LESSONS) {
      const sim = yard();
      sim.apply({ type: 'Practice', roles: def.roles, toughness: def.toughness });
      let p = lessonStart(def);
      for (let i = 0; i < 60 * 40; i++) {
        sim.step();
        p = lessonAdvance(def, p, sim, sim.drainEvents());
      }
      expect(p.met.some(Boolean), def.id).toBe(false);
      expect(p.done).toBe(false);
    }
  });
});

describe('the lesson state machine', () => {
  const archer = lessonById('archer')!;
  const empty = { tick: 0, towers: [], enemies: [] };
  const tower = (def: 'archer' | 'bell', over = {}): { def: 'archer' | 'bell'; tier: number; power: null; high: boolean; nearWater: boolean; auraRate: number; x: number; z: number } =>
    ({ def, tier: 0, power: null, high: false, nearWater: false, auraRate: 0, x: 5, z: 6, ...over });

  test('returns the same object when nothing changed', () => {
    const p = lessonStart(archer);
    expect(lessonAdvance(archer, p, empty, [])).toBe(p);
    expect(lessonAdvance(archer, p, empty, [{ type: 'fire', s: 'archer' }])).toBe(p);
  });

  test('a kill only counts once the tower is standing', () => {
    let p = lessonStart(archer);
    p = lessonAdvance(archer, p, empty, [{ type: 'enemyDied', s: 'flyer' }]);
    expect(p.met).toEqual([false, false]);
    const built = { ...empty, towers: [tower('archer')] };
    p = lessonAdvance(archer, p, built, []);
    expect(p.met).toEqual([true, false]);
    p = lessonAdvance(archer, p, built, [{ type: 'enemyDied', s: 'runner' }]);
    expect(p.done).toBe(false);
    p = lessonAdvance(archer, p, built, [{ type: 'enemyDied', s: 'flyer' }]);
    expect(p.done).toBe(true);
    // Finished stays finished, whatever happens next.
    expect(lessonAdvance(archer, p, empty, [])).toBe(p);
  });

  test('selling the tower unticks "have" but never a kill already counted', () => {
    const storm = lessonById('storm')!;
    const built = { ...empty, towers: [{ ...tower('archer'), def: 'storm' as const }] };
    let p = lessonAdvance(storm, lessonStart(storm), built, []);
    p = lessonAdvance(storm, p, built, [{ type: 'enemyDied', s: 'runner' }, { type: 'enemyDied', s: 'runner' }]);
    expect(p.counts[1]).toBe(2);
    p = lessonAdvance(storm, p, empty, [{ type: 'enemyDied', s: 'runner' }]);
    expect(p.met[0]).toBe(false);
    expect(p.counts[1]).toBe(2);
  });

  test('the hint is the first tower still to place, and steps aside when its tile is taken', () => {
    const bell = lessonById('bell')!;
    let p = lessonStart(bell);
    expect(lessonHint(bell, p, empty)).toEqual({ tower: 'bell', x: 6, z: 6 });
    const one = { ...empty, towers: [tower('bell', { x: 6, z: 6 })] };
    p = lessonAdvance(bell, p, one, []);
    expect(lessonHint(bell, p, one)).toEqual({ tower: 'archer', x: 5, z: 6 });
    // Somebody else is standing where the Bell was meant to go.
    expect(lessonHint(bell, lessonStart(bell), { ...empty, towers: [tower('archer', { x: 6, z: 6 })] })).toBeNull();
    const two = { ...empty, towers: [tower('bell', { x: 6, z: 6 }), tower('archer', { auraRate: 0.1 })] };
    p = lessonAdvance(bell, p, two, []);
    expect(p.done).toBe(true);
    expect(lessonHint(bell, p, two)).toBeNull();
  });

  test('the tour moves on to the next unfinished lesson and wraps round', () => {
    expect(nextLesson(null, [])!.id).toBe('archer');
    expect(nextLesson('archer', ['archer'])!.id).toBe('catapult');
    expect(nextLesson('archer', ['archer', 'catapult', 'frost'])!.id).toBe('storm');
    expect(nextLesson('sell', ['sell'])!.id).toBe('archer');
    expect(nextLesson('sell', LESSON_IDS.filter((id) => id !== 'sun'))!.id).toBe('sun');
    expect(nextLesson('archer', LESSON_IDS)).toBeNull();
  });
});

describe('what is what: the facts on the cards come from the data', () => {
  test('every tower has a purpose, both reasons and facts read from its data', () => {
    for (const def of TOWER_LIST) {
      const f = towerFacts(def);
      expect(f.range, def.id).toBe(def.base.range ?? def.base.aura);
      expect(f.range).toBeGreaterThan(0);
      if (def.family !== 'support') expect(f.damage, def.id).not.toBeNull();
      const m = TOWER_MATCHUPS[def.id];
      for (const key of [`card.purpose.${def.id}`, `card.why.${def.id}.strong`]) expect(t(key), key).not.toBe(key);
      if (m.weak.length) expect(t(`card.why.${def.id}.weak`).length).toBeGreaterThan(5);
      expect(m.strong.filter((r) => m.weak.includes(r))).toEqual([]);
      // A tower that cannot hit air is never called good against Flyers.
      if (!def.hitsAir) expect(m.strong).not.toContain('flyer');
    }
    expect(towerFacts(TOWERS.sun).beam).toBe(true);
    expect(towerFacts(TOWERS.archer)).toEqual({ range: 3.5, every: 0.6, damage: [10, 10], beam: false });
    expect(towerFacts(TOWERS.bell).damage).toBeNull();
  });

  test('a role resists and fears what the damage table says', () => {
    expect(roleFacts('shieldbearer')).toEqual({ resists: [{ family: 'physical', mul: 0.5 }], hurts: [{ family: 'arcane', mul: 1.5 }] });
    expect(roleFacts('flyer')).toEqual({ resists: [{ family: 'arcane', mul: 0.5 }], hurts: [{ family: 'physical', mul: 1.5 }] });
    for (const role of ['runner', 'soldier', 'brute'] as const) expect(roleFacts(role)).toEqual({ resists: [], hurts: [] });
  });
});
