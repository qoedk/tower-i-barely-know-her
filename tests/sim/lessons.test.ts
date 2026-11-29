import { describe, expect, test } from 'vitest';
import {
  GROW, GROW_MEASURES, LESSONS, LESSON_IDS, LESSON_SECTIONS, STAR_KEYS, lessonById, lessonPart, lessonParts, starKey,
  type LessonDef, type LessonPartNo,
} from '../../src/data/lessons';
import { TOWER_MATCHUPS, roleFacts, towerFacts } from '../../src/data/matchups';
import { PRACTICE, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import { ROLES, TARGETING, TOWER_IDS, type PowerChoice } from '../../src/data/types';
import { t } from '../../src/i18n/en';
import { lessonAdvance, lessonHint, lessonStart, lessonView, nextLesson, roadInReach, type LessonProgress } from '../../src/meta/lessons';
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

const bossOn = (sim: Sim): boolean => sim.enemies.some((e) => !e.dead && e.boss);

/**
 * Play one part of a lesson the way its card suggests: start it, put each suggested tower on its suggested tile as
 * the hint asks for it, do the one thing a step names (upgrade, choose, unleash, change a target, sell), and wait.
 * `choice` is what is taken at a fork the lesson leaves open. Returns the seconds taken.
 */
function follow(def: LessonDef, part: LessonPartNo = 1, sim = yard(), choice: PowerChoice = 'active', maxSeconds = 150): { seconds: number; p: LessonProgress; sim: Sim } {
  const unit = lessonPart(def, part)!;
  expect(sim.apply({ type: 'Practice', roles: unit.roles, toughness: unit.toughness, clear: !unit.keep, boss: unit.boss }), `${def.id}:${part} starts`).toBe(true);
  let p = lessonStart(def, part);
  let events: SimEvent[] = sim.drainEvents();
  let turn = 0;
  for (let tick = 0; tick < maxSeconds * 60; tick++) {
    if (tick % 6 === 0) {
      p = lessonAdvance(def, p, lessonView(sim), events);
      events = [];
      if (p.done) return { seconds: tick / 60, p, sim };
      // A boss that has walked off is sent again, as the game does.
      if (unit.boss && !bossOn(sim)) sim.apply({ type: 'Practice', boss: unit.boss, recharge: true });
      const hint = lessonHint(def, p, lessonView(sim));
      if (hint) expect(sim.apply({ type: 'PlaceTower', tower: hint.tower, x: hint.x, z: hint.z }), `${def.id}: ${hint.tower} at ${hint.x},${hint.z}`).toBe(true);
      // The steps that ask the player to press something.
      unit.steps.forEach((step, i) => {
        if (p.met[i]) return;
        if (step.kind === 'have' && !step.tower && !sim.towers.length) sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
        if (step.kind === 'have' && !step.tower && step.tier === undefined && !step.power) return;
        if (step.kind === 'event' && step.type === 'towerSold' && !sim.towers.length) sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
        const tw = (step.kind === 'have' && step.tower ? sim.towers.find((o) => o.def === step.tower) : undefined) ?? sim.towers[0];
        if (!tw) return;
        if (step.kind === 'event' && step.type === 'towerUpgraded') sim.apply({ type: 'Upgrade', id: tw.id });
        // One upgrade at a time when the lesson names the tower (part 3 walks the tiers); otherwise straight up.
        if (step.kind === 'have' && step.tier !== undefined && (!step.tower || tw.tier < step.tier)) sim.apply({ type: 'Upgrade', id: tw.id });
        if (step.kind === 'have' && step.power && step.tower) {
          if (tw.tier === 4 && !tw.power) sim.apply({ type: 'ChoosePower', id: tw.id, choice: step.power === 'any' ? choice : step.power });
        } else if (step.kind === 'have' && step.power) {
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
        if ((step.kind === 'used' || (step.kind === 'event' && step.type === 'powerUsed')) && armed && unit.steps.slice(0, i).every((_, k) => p.met[k])) sim.apply({ type: 'UsePower', id: armed.id, x: 10, z: 9 });
        // Reading the wind-up: unleash the freeze while the boss is pawing the ground, and not before.
        if (step.kind === 'event' && step.type === 'bossAbility' && armed && armed.powerCd <= 0) {
          const boss = sim.enemies.find((e) => !e.dead && e.boss);
          if (boss?.abilities.some((a) => a.windupUntil > sim.tick)) sim.apply({ type: 'UsePower', id: armed.id });
        }
        if (step.kind === 'event' && step.type === 'towerSold') sim.apply({ type: 'Sell', id: tw.id });
        // The Target button, pressed once every look.
        if (step.kind === 'modes') sim.apply({ type: 'SetTargeting', id: tw.id, mode: TARGETING[++turn % TARGETING.length]! });
        if (step.kind === 'mixed' && sim.towers.length >= step.towers) sim.apply({ type: 'SetTargeting', id: sim.towers[0]!.id, mode: 'strongest' });
      });
    }
    sim.step();
    events.push(...sim.drainEvents());
  }
  return { seconds: maxSeconds, p, sim };
}

const UNITS = LESSONS.flatMap((l) => lessonParts(l).map((part) => [l.id, part] as const));
const TOWER_LESSONS = LESSONS.filter((l) => l.section === 'tower');

describe('the tour', () => {
  test('four sections: ten towers in three parts each, four combinations, two bosses, five on command', () => {
    expect([...LESSON_SECTIONS]).toEqual(['tower', 'combo', 'boss', 'command']);
    expect(TOWER_LESSONS.map((l) => l.tower)).toEqual([...TOWER_IDS]);
    expect(TOWER_LESSONS.map((l) => l.id)).toEqual([...TOWER_IDS]);
    for (const l of TOWER_LESSONS) expect(lessonParts(l), l.id).toEqual([1, 2, 3]);
    expect(LESSONS.filter((l) => l.section === 'combo').map((l) => l.id)).toEqual(['slow', 'air', 'armour', 'high']);
    expect(LESSONS.filter((l) => l.section === 'boss').map((l) => l.id)).toEqual(['miniBoss', 'boss']);
    expect(LESSONS.filter((l) => l.section === 'command').map((l) => l.id)).toEqual(['targeting', 'team', 'fork', 'power', 'sell']);
    for (const l of LESSONS.filter((o) => o.section !== 'tower')) expect(lessonParts(l), l.id).toEqual([1]);
    expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
    // The sections follow one another in the list, so the tour and the list agree.
    expect(LESSONS.map((l) => l.section).filter((s, i, all) => s !== all[i - 1])).toEqual([...LESSON_SECTIONS]);
    // Every lesson the v1.1 tour had is still here under the same id: old progress still counts.
    for (const id of [...TOWER_IDS, 'slow', 'air', 'armour', 'high', 'fork', 'power', 'sell']) expect(lessonById(id), id).toBeDefined();
    expect(STAR_KEYS).toHaveLength(20);
    expect(starKey('archer', 1)).toBe('archer');
    expect(starKey('archer', 3)).toBe('archer:3');
  });

  test('every lesson and part has its words, and every step a sentence', () => {
    for (const l of LESSONS) {
      for (const key of [`training.lesson.${l.id}.title`, `training.lesson.${l.id}.why`]) expect(t(key), key).not.toBe(key);
      if (l.place) expect(t(`training.place.${l.id}`), l.id).not.toBe(`training.place.${l.id}`);
      for (const part of lessonParts(l)) {
        const unit = lessonPart(l, part)!;
        if (!unit.boss) expect(unit.roles.length, `${l.id}:${part}`).toBeGreaterThan(0);
        if (unit.zone) expect(t(`training.zone.${unit.zone.label}`)).not.toContain('training.');
        for (const step of unit.steps) {
          if (step.kind === 'status') expect(t(`training.step.status.${step.status}`)).not.toContain('training.');
          if (step.kind === 'event') expect(t(`training.step.event.${step.type === 'fx' || step.type === 'bossAbility' ? step.s : step.type}`), `${l.id}: ${step.s}`).not.toContain('training.');
        }
      }
    }
    for (const part of [1, 2, 3]) expect(t(`training.part.${part}`)).not.toContain('training.');
    for (const s of LESSON_SECTIONS) expect(t(`training.list.${s}`)).not.toContain('training.');
    for (const role of ROLES) for (const key of [`training.plural.${role}`, `card.enemy.note.${role}`]) expect(t(key), key).not.toBe(key);
    for (const id of TOWER_IDS) for (const key of GROW_MEASURES[id]) {
      expect(t(`training.measure.${key}`), key).not.toContain('training.');
      expect(TOWERS[id].base[key], `${id}.${key}`).toBeTypeOf('number');
    }
    for (const mode of TARGETING) expect(t(`targeting.${mode}`), mode).not.toBe(`targeting.${mode}`);
  });

  test('every suggested and marked tile is what the lesson says it is', () => {
    const sim = yard();
    for (const [id, part] of UNITS) {
      const unit = lessonPart(lessonById(id)!, part)!;
      const taken = new Set<string>();
      for (const step of unit.steps) {
        if (step.kind === 'dealt' && step.at) for (const at of step.at) expect(unit.steps.some((o) => o.kind === 'have' && o.tower === step.tower && o.tile?.[0] === at[0] && o.tile[1] === at[1]), `${id}:${part} measures a tile it suggests`).toBe(true);
        if (step.kind !== 'have' || !step.tile) continue;
        expect(step.tower, id).toBeDefined();
        const [x, z] = step.tile;
        expect(sim.canPlace(step.tower!, x, z), `${id}:${part}: ${step.tower} at ${x},${z}`).toBe(true);
        if (step.high) expect(sim.map.tile(x, z)!.type).toBe('HIGH');
        if (step.water) expect(sim.map.besideWater(x, z, TOWERS[step.tower!].footprint)).toBe(true);
        // Two suggestions in one part never want the same ground.
        for (let dz = 0; dz < TOWERS[step.tower!].footprint; dz++) for (let dx = 0; dx < TOWERS[step.tower!].footprint; dx++) {
          expect(taken.has(`${x + dx},${z + dz}`), `${id}:${part} overlaps at ${x + dx},${z + dz}`).toBe(false);
          taken.add(`${x + dx},${z + dz}`);
        }
      }
      for (const [x, z] of unit.zone?.tiles ?? []) expect(sim.map.tile(x, z)?.type, `${id}:${part} zone ${x},${z}`).toBe('PATH');
      if (unit.boss) expect(practiceBoss(unit.boss), unit.boss).toBeDefined();
    }
  });

  test('the Archer’s perch really does see further: the numbers on the card are the yard’s', () => {
    const step = lessonById('archer')!.place!.steps.find((s) => s.kind === 'reach')!;
    if (step.kind !== 'reach') throw new Error('no reach step');
    const sim = yard();
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 });
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 8, z: 4 });
    expect(roadInReach(sim, sim.towers[0]!)).toBe(step.was);
    expect(roadInReach(sim, sim.towers[1]!)).toBeGreaterThanOrEqual(step.n);
    expect(step.n).toBeGreaterThan(step.was);
  });

  test.each(UNITS)('%s part %i can be finished by doing what its card says, on the real yard', (id, part) => {
    const def = lessonById(id)!;
    const { seconds, p } = follow(def, part);
    expect(p.met, `${id}:${part} after ${seconds}s, counts ${p.counts.join(',')}`).toEqual(lessonPart(def, part)!.steps.map(() => true));
    expect(p.done).toBe(true);
    // Short enough to hold attention: nobody waits two minutes for a tick.
    expect(seconds).toBeLessThan(120);
  });

  test.each(TOWER_LESSONS.map((l) => [l.id] as const))('%s part 3 with the ALWAYS ON power: seen at work, then the other one from the fork again', (id) => {
    const def = lessonById(id)!;
    const { seconds, p, sim } = follow(def, 3, yard(), 'alwaysOn');
    expect(p.done, `${id} after ${seconds}s: ${p.met.join(',')}`).toBe(true);
    expect(seconds).toBeLessThan(120);
    const tw = sim.towers.find((o) => o.def === def.tower)!;
    expect(tw.power).toBe('alwaysOn');
    // "Try the other": the tower is put back at the fork (rebuilt at tier 4 where the sim has no way back) and the part runs again.
    const { x, z } = tw;
    sim.apply({ type: 'Sell', id: tw.id });
    sim.apply({ type: 'PlaceTower', tower: def.tower!, x, z });
    const again = sim.towers[sim.towers.length - 1]!;
    for (let n = 0; n < 4; n++) sim.apply({ type: 'Upgrade', id: again.id });
    sim.apply({ type: 'Practice', recharge: true });
    let q = lessonStart(def, 3);
    let events: SimEvent[] = sim.drainEvents();
    for (let tick = 0; tick < 60 * 60 && !q.done; tick++) {
      if (tick % 6 === 0) {
        q = lessonAdvance(def, q, lessonView(sim), events);
        events = [];
        if (!again.power) sim.apply({ type: 'ChoosePower', id: again.id, choice: 'active' });
        else if (again.powerCd <= 0) sim.apply({ type: 'UsePower', id: again.id, x: 10, z: 9 });
      }
      sim.step();
      events.push(...sim.drainEvents());
    }
    expect(q.done, `${id} the other way: ${q.met.join(',')}`).toBe(true);
    expect(again.power).toBe('active');
  });

  test('an ALWAYS ON power counts as used only after it has been at work for a while', () => {
    const def = lessonById('frost')!;
    const { seconds } = follow(def, 3, yard(), 'alwaysOn');
    expect(seconds).toBeGreaterThan(GROW.seenSeconds);
  });

  test('the whole tour in one sitting, towers left standing from one lesson to the next', () => {
    const sim = yard();
    for (const def of LESSONS) {
      const { p } = follow(def, 1, sim);
      expect(p.done, def.id).toBe(true);
    }
  });

  test('nothing is ticked by standing still', () => {
    for (const [id, part] of UNITS) {
      const def = lessonById(id)!, unit = lessonPart(def, part)!;
      const sim = yard();
      sim.apply({ type: 'Practice', roles: unit.roles, toughness: unit.toughness, boss: unit.boss });
      let p = lessonStart(def, part);
      for (let i = 0; i < 60 * 40; i++) {
        sim.step();
        p = lessonAdvance(def, p, lessonView(sim), sim.drainEvents());
      }
      expect(p.met.some(Boolean), `${id}:${part}`).toBe(false);
      expect(p.done).toBe(false);
    }
  });

  test('part 2 is about where: the same towers on other tiles do not finish it', () => {
    for (const id of ['archer', 'sun', 'storm', 'crane'] as const) {
      const def = lessonById(id)!, unit = def.place!;
      const sim = yard();
      sim.apply({ type: 'Practice', roles: unit.roles, toughness: unit.toughness, clear: true });
      // Tucked away in the back corner, where nothing passes.
      sim.apply({ type: 'PlaceTower', tower: id, x: 3, z: 1 });
      sim.apply({ type: 'PlaceTower', tower: id, x: 15, z: 1 });
      let p = lessonStart(def, 2);
      for (let i = 0; i < 60 * 60; i++) {
        sim.step();
        if (i % 6 === 0) p = lessonAdvance(def, p, lessonView(sim), sim.drainEvents());
      }
      expect(p.done, id).toBe(false);
      expect(p.met[0], id).toBe(false);
    }
  });
});

describe('the measuring steps', () => {
  const empty = { tick: 0, towers: [], enemies: [] };
  const tw = (def: 'archer' | 'bell' | 'frost' | 'catapult', over = {}) =>
    ({ def, tier: 0, power: null as PowerChoice | null, high: false, nearWater: false, auraRate: 0, x: 5, z: 6, dealt: 0, targeting: 'first' as (typeof TARGETING)[number], ...over });
  const unit = (steps: LessonDef['steps']): LessonDef => ({ id: 'x', section: 'combo', roles: ['soldier'], toughness: 'normal', steps });

  test('a tower asked for on a tile counts only on that tile', () => {
    const def = unit([{ kind: 'have', tower: 'archer', tile: [8, 4], on: true }]);
    expect(lessonAdvance(def, lessonStart(def), { ...empty, towers: [tw('archer')] }, []).done).toBe(false);
    expect(lessonAdvance(def, lessonStart(def), { ...empty, towers: [tw('archer', { x: 8, z: 4 })] }, []).done).toBe(true);
  });

  test('damage is counted from the moment the tower stands, and only from the marked tile', () => {
    const def = unit([{ kind: 'have', tower: 'archer', tile: [8, 4], on: true }, { kind: 'dealt', tower: 'archer', at: [[8, 4]], n: 100 }]);
    let p = lessonStart(def);
    // Somebody else's archer has been busy for a while: none of it counts.
    p = lessonAdvance(def, p, { ...empty, towers: [tw('archer', { dealt: 900 })] }, []);
    expect(p.counts[1]).toBe(0);
    p = lessonAdvance(def, p, { ...empty, towers: [tw('archer', { dealt: 900 }), tw('archer', { x: 8, z: 4, dealt: 0 })] }, []);
    p = lessonAdvance(def, p, { ...empty, towers: [tw('archer', { dealt: 1900 }), tw('archer', { x: 8, z: 4, dealt: 60 })] }, []);
    expect(p.counts[1]).toBe(60);
    expect(p.done).toBe(false);
    p = lessonAdvance(def, p, { ...empty, towers: [tw('archer', { x: 8, z: 4, dealt: 100 })] }, []);
    expect(p.done).toBe(true);
  });

  test('one stone on several: the hits just before each impact', () => {
    const def = unit([{ kind: 'splash', n: 3 }]);
    const hit = { type: 'hit', s: 'physical' }, land = { type: 'fx', s: 'stoneImpact' };
    let p = lessonAdvance(def, lessonStart(def), empty, [hit, { type: 'fire', s: 'archer' }, hit, hit, land]);
    expect(p.counts[0]).toBe(2);
    p = lessonAdvance(def, p, empty, [hit, { type: 'enemyDied', s: 'runner' }, hit, hit, land]);
    expect(p.done).toBe(true);
  });

  test('a ring over three, a chain through three, three targets tried, two targets held', () => {
    const ring = unit([{ kind: 'near', n: 3 }]);
    expect(lessonAdvance(ring, lessonStart(ring), { ...empty, towers: [tw('bell'), tw('archer', { auraRate: 0.1 }), tw('archer', { auraRate: 0.1 })] }, []).counts[0]).toBe(2);
    expect(lessonAdvance(ring, lessonStart(ring), { ...empty, towers: [tw('bell', { auraRate: 0.1 }), tw('archer', { auraRate: 0.1 }), tw('archer', { auraRate: 0.1 }), tw('frost', { auraRate: 0.1 })] }, []).done).toBe(true);
    const chain = unit([{ kind: 'event', type: 'fx', s: 'chain', min: 2 }]);
    expect(lessonAdvance(chain, lessonStart(chain), empty, [{ type: 'fx', s: 'chain', v: 1 }]).done).toBe(false);
    expect(lessonAdvance(chain, lessonStart(chain), empty, [{ type: 'fx', s: 'chain', v: 2 }]).done).toBe(true);
    const modes = unit([{ kind: 'modes', n: 3 }]);
    let p = lessonStart(modes);
    for (const mode of ['first', 'last', 'first', 'last'] as const) p = lessonAdvance(modes, p, { ...empty, towers: [tw('archer', { targeting: mode })] }, []);
    expect(p.counts[0]).toBe(2);
    p = lessonAdvance(modes, p, { ...empty, towers: [tw('archer', { targeting: TARGETING[TARGETING.length - 1] })] }, []);
    expect(p.done).toBe(true);
    const mixed = unit([{ kind: 'mixed', towers: 3, modes: 2 }]);
    expect(lessonAdvance(mixed, lessonStart(mixed), { ...empty, towers: [tw('archer'), tw('frost', { targeting: 'last' })] }, []).done).toBe(false);
    expect(lessonAdvance(mixed, lessonStart(mixed), { ...empty, towers: [tw('archer'), tw('frost'), tw('catapult')] }, []).done).toBe(false);
    expect(lessonAdvance(mixed, lessonStart(mixed), { ...empty, towers: [tw('archer'), tw('frost'), tw('catapult', { targeting: 'strongest' })] }, []).done).toBe(true);
  });

  test('the window: only damage taken while the boss is open counts, or a superpower unleashed in it', () => {
    const def = unit([{ kind: 'window', n: 300 }]);
    const boss = (hp: number, vulnUntil: number) => ({ dead: false, slows: [], burnUntil: 0, sunderUntil: 0, soakedUntil: 0, markedUntil: 0, boss: practiceBoss('talos')!.def, hp, vulnUntil, vulnMul: 2 });
    let p = lessonStart(def);
    p = lessonAdvance(def, p, { ...empty, tick: 10, enemies: [boss(7000, 0)] }, [{ type: 'powerUsed', s: 'frost' }]);
    p = lessonAdvance(def, p, { ...empty, tick: 20, enemies: [boss(5000, 0)] }, []);
    expect(p.counts[0]).toBe(0);
    expect(p.done).toBe(false);
    p = lessonAdvance(def, p, { ...empty, tick: 30, enemies: [boss(5000, 200)] }, []);
    p = lessonAdvance(def, p, { ...empty, tick: 40, enemies: [boss(4800, 200)] }, []);
    expect(p.counts[0]).toBe(200);
    // He stands up, is hurt, kneels again: the damage in between is not the window's.
    p = lessonAdvance(def, p, { ...empty, tick: 300, enemies: [boss(4000, 200)] }, []);
    p = lessonAdvance(def, p, { ...empty, tick: 890, enemies: [boss(3900, 200)] }, []);
    p = lessonAdvance(def, p, { ...empty, tick: 900, enemies: [boss(3900, 1000)] }, []);
    expect(p.counts[0]).toBe(200);
    p = lessonAdvance(def, p, { ...empty, tick: 910, enemies: [boss(3790, 1000)] }, []);
    expect(p.done).toBe(true);
    const q = lessonAdvance(def, lessonStart(def), { ...empty, tick: 30, enemies: [boss(5000, 200)] }, [{ type: 'powerUsed', s: 'storm' }]);
    expect(q.done).toBe(true);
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
