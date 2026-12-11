// The Temple of Artemis at Ephesus (decision 56): an ancient wonder, which is a bonus stage built to a campaign world's standard.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDER_ORDER, WONDERS, isBonus, isWonder } from '../../src/data/bonus';
import { HIGH_WATER } from '../../src/data/bonus/ephesus';
import { PRACTICE_BOSSES, practiceBoss } from '../../src/data/practice/bosses';
import { isPractice, stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, ROLES, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';
import { en, t } from '../../src/i18n/en';
import { ephesusStrings } from '../../src/i18n/parts/ephesus';
import { ABILITIES } from '../../src/sim/abilities';
import { caked } from '../../src/sim/abilities/ephesus';
import { highWater, plankHeads, waitingLine, waits, waterIsHigh, waterLevel } from '../../src/sim/events/ephesus';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Enemy, StageConfig } from '../../src/sim/types';
import { abilityLine } from '../../src/ui/bossFacts';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox } from './helpers';
import { pinnedRun } from './pins';
import { BAR, roadShape } from './roads.test';

const ephesus = BONUS_STAGES.ephesus;
const map = new GameMap(ephesus.map);
const route = map.groundRoutes[0]!;
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = HIGH_WATER.low + HIGH_WATER.rise + HIGH_WATER.high;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'ephesus', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((x) => x.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('ephesus'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  const e = sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
  // A boss stands a moment where it arrives; here it is wanted on the road at once.
  e.haltUntil = 0;
  return e;
}

/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};
/** Hold every ability but the one at `keep` (an index into the boss's list) off for good. */
const only = (e: Enemy, keep: number): void => {
  e.abilities.forEach((a, i) => {
    if (i !== keep) a.next = 1e9;
  });
};
const seen = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
const at = (i: number): string => `${route.points[i]!.x},${route.points[i]!.z}`;

describe('the Temple of Artemis is an ancient wonder', () => {
  test('a bonus stage in the chapter of wonders, at tier 7, open once Kanagawa is cleared', () => {
    expect(BONUS_IDS).toContain('ephesus');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect([isBonus('ephesus'), isPractice('ephesus'), isWonder('ephesus')]).toEqual([true, false, true]);
    expect(WONDER_ORDER.indexOf('ephesus')).toBe(3);
    expect(WONDERS).toContain('ephesus');
    expect(Object.keys(WORLDS)).not.toContain('ephesus');
    expect((WORLD_IDS as readonly string[]).includes('ephesus')).toBe(false);
    expect(stageWorld('ephesus')).toBe(ephesus);
    expect(BONUS_AFTER.ephesus).toBe('kanagawa');
    // The tier is fixed by decision 56: one past Kanagawa, where Mont-Saint-Michel stands in the campaign.
    expect(stageTier('ephesus')).toBe(7);
    expect(WORLD_IDS[7]).toBe('saintmichel');
    expect(stageBalance('ephesus')).toBe(BONUS_BALANCE.ephesus);
    expect(stage().worldIndex).toBe(7);
    expect(ephesus.unlocks).toEqual([]);
  });

  test('ten waves, two bosses of its own, three curiosities, six hues, and every ability telegraphed', () => {
    expect(ephesus.waves).toHaveLength(10);
    expect(ephesus.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(ephesus.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(ephesus.eggs.map((e) => e.id)).toEqual(['ephesus.drum', 'ephesus.comb', 'ephesus.sandal']);
    for (const e of ephesus.eggs) expect(e.spots.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(ephesus.palette.colors)).toEqual(['marble', 'reed', 'marsh', 'honey', 'dusk', 'cypress']);
    expect([ephesus.miniBoss.id, ephesus.boss.id]).toEqual(['moonStag', 'marshBoar']);
    // Nobody else in the game answers to either name.
    for (const id of [ephesus.miniBoss.id, ephesus.boss.id]) expect(PRACTICE_BOSSES.filter((b) => b.id === id).map((b) => b.home)).toEqual(['ephesus']);
    for (const b of [ephesus.miniBoss, ephesus.boss])
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    expect([ephesus.shrugsOff, ephesus.fears]).toEqual(['tide', 'storm']);
    expect(ephesus.stageEvent).toBe('highWater');
  });
});

describe('the map', () => {
  test('one road a tile wide, two plank bridges over water, four levels with Her on the highest', () => {
    const s = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 15]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(s.routes.sacredWay).toBe(61);
    expect(route.length).toBe(route.points.length - 1);
    expect(wideRoad(map)).toEqual([]);
    expect(s.bridges).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(80);
    expect(s.build).toBeLessThanOrEqual(95);
    expect(s.high).toBe(10);
    // The river, the basin and the sea; the marsh; firm ground; the terrace. One stair tread stands between the last two.
    const land = map.tiles.filter((x) => x.type !== 'WATER' && x.type !== 'VOID');
    expect([...new Set(land.map((x) => x.y))].sort()).toEqual([0.5, 1, 1.5, 2]);
    expect(land.filter((x) => x.y === 1.5).map((x) => [x.x, x.z])).toEqual([[9, 2]]);
    expect([...new Set(map.tiles.filter((x) => x.type === 'BUILD' || x.type === 'HIGH').map((x) => x.y))].sort()).toEqual([0.5, 1, 2]);
    expect([map.monument.x, map.monument.z, map.monument.y]).toEqual([7, 2, 2]);
    expect(Math.max(...map.tiles.map((x) => x.y))).toBe(map.monument.y);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
    }
    // Both decks are planks half a unit over open water, level with their banks, and nothing is built beneath.
    expect(ephesus.map.bridges!.map((b) => [b.from, b.to, b.style])).toEqual([[[6, 11], [6, 8], 'plank'], [[16, 9], [16, 6], 'plank']]);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.map((p) => [p.x, p.z, p.y])).toEqual([[6, 10, 0.5], [6, 9, 0.5], [16, 8, 0.5], [16, 7, 0.5]]);
    for (const p of decks) {
      expect(map.tile(p.x, p.z)!.type).toBe('WATER');
      expect(map.tile(p.x, p.z)!.y).toBe(0);
      expect(map.buildable(p.x, p.z, 1) || map.floatable(p.x, p.z, 1)).toBe(false);
    }
  });

  test('the road is not a big S: fourteen turns, no straight over seven tiles, and it crosses its own way at the corner of the sacred pool', () => {
    const corners = ephesus.map.routes.sacredWay!;
    const shape = roadShape(corners);
    expect(shape.corners).toBe(14);
    expect(shape.corners).toBeGreaterThanOrEqual(BAR.corners);
    expect(shape.straight).toBe(7);
    expect(shape.straight).toBeLessThanOrEqual(BAR.straight);
    expect(shape.crossings).toBe(1);
    expect(shape.beside).toBeGreaterThanOrEqual(BAR.run);
    // In at the harbour, over the first planks, along the stone causeway, round the pool and over its own way,
    // along the reed causeway, over the second planks, up on to firm ground and west along the sacred way.
    expect([at(0), at(7), at(10), at(17), at(20), at(24), at(29), at(37), at(42), at(48), at(54), at(61)]).toEqual(['0,12', '6,11', '6,8', '13,8', '13,5', '9,5', '9,10', '16,11', '16,6', '19,3', '14,2', '7,2']);
    const crossing = route.points.map((p, i) => ({ k: `${p.x},${p.z}`, i })).filter((p) => p.k === '9,8');
    expect(crossing.map((p) => p.i)).toEqual([13, 27]);
    // Every other tile is walked once.
    expect(new Set(route.points.map((p) => `${p.x},${p.z}`)).size).toBe(route.points.length - 1);
  });

  test('it is the place: the temple on firm ground at the back, the marsh and its pools before it, the harbour at the front', () => {
    // Her terrace is the back corner of the board, and nothing can be built where the temple stands.
    for (let z = 0; z <= 3; z++) for (let x = 1; x <= 6; x++) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('SCENERY');
    // The sacred way: seven paved tiles on firm ground leading west to her steps, with votive columns beside it.
    for (let x = 8; x <= 14; x++) expect(map.tile(x, 2)!.type).toBe('PATH');
    const votive = ephesus.map.scenery.filter((s) => s.type === 'votive');
    expect(votive.length).toBeGreaterThanOrEqual(3);
    for (const v of votive) expect(Math.abs(v.z - 2)).toBe(1);
    // The harbour along the front, the landing on the harbour street.
    for (let x = 0; x <= 23; x++) if (x !== 7) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
    expect(map.entrances.map((e) => [e.x, e.z])).toEqual([[0, 12]]);
    // The sacred pool lies inside the loop of the road and stands brim-full, as the marsh's own pools do; the river
    // and the basin the planks cross lie half a unit lower.
    for (let z = 6; z <= 7; z++)
      for (let x = 10; x <= 12; x++) {
        expect(map.tile(x, z)!.type).toBe('WATER');
        expect(map.tile(x, z)!.y).toBe(0.5);
        expect(map.floatable(x, z, 1)).toBe(true);
      }
    // A good half of the board is wet, and a fair share of that takes a float.
    const water = map.tiles.filter((x) => x.type === 'WATER');
    expect(water.length).toBeGreaterThanOrEqual(100);
    expect(water.filter((x) => map.floatable(x.x, x.z, 1)).length).toBeGreaterThanOrEqual(70);
    // Reed beds are water nothing floats in.
    expect(ephesus.map.reefs!.length).toBeGreaterThanOrEqual(15);
    for (const [x, z] of ephesus.map.reefs!) {
      expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
      expect(map.floatable(x, z, 1)).toBe(false);
    }
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of ephesus.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo((under?.y ?? 0) + 0.05);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road and off build ground, and a good few stand inside the marsh', () => {
    let interior = 0;
    for (const it of ephesus.map.scenery.slice(3)) {
      const tile = map.tile(Math.round(it.x), Math.round(it.z));
      expect(!tile || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(tile.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 3 && it.z <= 12 && it.x >= 2 && it.x <= 21) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    // The three map-wide dressings are anchored on Her tile, so none of them claims water.
    for (const it of ephesus.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
  });

  test('the bees keep to ground the road also crosses, so what guards the road guards the air', () => {
    const ai = map.routeIndex(undefined, true), air = map.routes[ai]!, p = { x: 0, y: 0, z: 0 };
    for (let d = 0; d <= air.length; d += 0.5) {
      map.posAt(ai, d, p);
      expect(Math.min(...route.points.map((q) => Math.hypot(q.x - p.x, q.z - p.z))), `air at ${d}`).toBeLessThanOrEqual(3);
    }
    expect(air.length).toBeGreaterThan(25);
  });
});

describe('words', () => {
  test('everything has a name, in plain words, and what the words say is what the data says', () => {
    const keys = [
      'world.ephesus.name', 'world.ephesus.title', 'world.ephesus.blurb', 'world.ephesus.her', 'world.ephesus.path', 'world.ephesus.event.name', 'world.ephesus.event.warn',
      'world.ephesus.event.hit', 'world.ephesus.event.note', 'ui.stageEvent.highWater',
      ...[ephesus.miniBoss.id, ephesus.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.codex`, `boss.${b}.counters`, `boss.${b}.counter`]),
      ...ROLES.flatMap((r) => [`enemy.ephesus.${r}`, `enemyCodex.ephesus.${r}`]), ...ephesus.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      ...[...ephesus.miniBoss.abilities, ...ephesus.boss.abilities].flatMap((a) => [`ability.${a.type}.name`, `ability.${a.type}.warn`, `card.boss.ability.${a.type}`]),
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    const words = en as unknown as { egg: { ephesus: Record<string, unknown> } };
    expect(Object.keys(words.egg.ephesus).sort()).toEqual(ephesus.eggs.map((g) => g.id.split('.')[1]).sort());
    // No em dashes, and no letters of any script but the one the game is written in.
    const all = JSON.stringify(ephesusStrings);
    expect(all).not.toContain('—');
    expect(all).not.toMatch(/[Ͱ-Ͽ]/);
    // The numbers in the strings are the data's.
    const [bound] = ephesus.miniBoss.abilities, [rootUp, wallow] = ephesus.boss.abilities;
    expect(t('boss.moonStag.ability')).toContain(`every ${bound!.every} s`);
    expect(t('boss.moonStag.counter')).toContain(`Every ${bound!.every} s, after ${bound!.telegraph} s, it bounds ${bound!.params.tiles} tiles on`);
    expect(t('boss.marshBoar.ability')).toContain(`every ${rootUp!.every} s`);
    expect(t('boss.marshBoar.counter')).toContain(`Every ${rootUp!.every} s, after ${rootUp!.telegraph} s, towers within ${rootUp!.params.radius} tiles stop for ${rootUp!.params.duration} s`);
    expect(t('boss.marshBoar.counter')).toContain(`wallows ${wallow!.params.duration} s`);
    expect(t('boss.marshBoar.codex')).toContain('66% and 33%');
    expect(wallow!.atHp).toEqual([0.66, 0.33]);
    expect(t('world.ephesus.event.note')).toContain(`for ${HIGH_WATER.high} s in every ${TURN}, after ${HIGH_WATER.rise} s of rising`);
    expect(t('world.ephesus.event.note')).toContain(`soaked for ${HIGH_WATER.soaked} s`);
    expect(t('world.ephesus.event.note')).toContain(`From wave ${HIGH_WATER.fromWave} `);
    // The Training Ground's card fills every number in from the ability itself.
    expect(abilityLine(bound!)).toBe('One Bound: every 10 s, after 1.5 s, it leaps 3 tiles on and nothing slows it for 2 s. Freeze, stun or shove it first.');
    expect(abilityLine(rootUp!)).toBe('Root Up: every 13 s, after 1.5 s, every tower within 2.6 tiles stops for 3 s. Freeze or stun it while it digs in.');
    expect(abilityLine(wallow!)).toBe('Wallow: at 66% and 33% health it lies 2.5 s in the mud, sheds every burn, slow and mark, then takes 50% of harm for 6 s.');
  });
});

describe('High Water (stage event)', () => {
  /** Two walkers a tile apart coming up to the first planks, one further on who will be on them, a bee, the Stag, and an Archer by the bridge. */
  const scene = () => {
    const sim = stage();
    const first = put(sim, 'soldier', 3), second = put(sim, 'soldier', 2), ahead = put(sim, 'soldier', 4.6), bee = put(sim, 'flyer', 2), stag = put(sim, 'miniBoss', 3.5);
    pace(1, first, second, ahead, bee, stag);
    for (const a of stag.abilities) a.next = 1e9;
    const archer = build(sim, 'archer', 5, 11);
    archer.disabledUntil = 0;
    return { sim, first, second, ahead, bee, stag, archer };
  };

  test('the road steps on to planks twice, and the first in line stands just short of them', () => {
    expect(plankHeads(map, 0)).toEqual([7, 39]);
    expect([at(7), at(39)]).toEqual(['6,11', '16,9']);
    expect(plankHeads(map, map.routeIndex(undefined, true))).toEqual([]);
    expect(waitingLine(7)).toBeCloseTo(7.2);
    expect(HIGH_WATER.gap).toBe(0.3);
  });

  test('called by hand: 4 s of rising, then 8 s over the planks; nobody on foot sets out across, they wait in a line and are soaked', () => {
    const { sim, first, second, ahead, bee, stag, archer } = scene();
    const range = sim.towerRange(archer), rate = sim.towerRate(archer);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = seen(sim, 'stageEventWarn', 'highWater');
    expect(warn).toHaveLength(1);
    // The warning is given at the first bridge.
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([HIGH_WATER.rise, 6, 9.5]);
    run(sim, HIGH_WATER.rise - 0.1);
    expect(waterIsHigh(sim)).toBe(false);
    expect(waterLevel(sim)).toBeGreaterThan(0.9);
    // While it rises everybody still walks.
    expect(sim.speedOf(first)).toBeCloseTo(1);
    run(sim, 0.2);
    expect(waterIsHigh(sim)).toBe(true);
    expect(waterLevel(sim)).toBe(1);
    expect(seen(sim, 'stageEvent', 'highWater').map((e) => e.v)).toEqual([HIGH_WATER.high]);
    run(sim, 3);
    // The first stands just short of the planks and the second a short step behind, both in the flood.
    expect(first.dist).toBeGreaterThanOrEqual(waitingLine(7) - 1e-6);
    expect(first.dist).toBeLessThan(waitingLine(7) + 0.02);
    expect(second.dist).toBeGreaterThanOrEqual(waitingLine(7) - HIGH_WATER.gap - 1e-6);
    expect(second.dist).toBeLessThan(waitingLine(7) - HIGH_WATER.gap + 0.02);
    expect([sim.speedOf(first), sim.speedOf(second)]).toEqual([0, 0]);
    expect(map.onDeck(first.route, first.dist)).toBe(false);
    expect(first.soakedUntil).toBeGreaterThan(sim.tick);
    expect(second.soakedUntil).toBeGreaterThan(sim.tick);
    // Whoever was already on the planks finished the crossing, and nothing with a title waited. Neither is wet.
    expect(ahead.dist).toBeGreaterThan(10);
    expect(stag.dist).toBeGreaterThan(10);
    expect([waits(first), waits(bee), waits(stag)]).toEqual([true, false, false]);
    expect([ahead.soakedUntil, stag.soakedUntil, bee.soakedUntil]).toEqual([0, 0, 0]);
    expect(sim.speedOf(bee)).toBeCloseTo(1);
    // Nothing is done to the towers.
    expect([sim.towerRange(archer), sim.towerRate(archer), archer.disabledUntil]).toEqual([range, rate, 0]);
    // It falls on time, and they cross together, still soaked for a few seconds.
    run(sim, HIGH_WATER.high - 3);
    expect(waterIsHigh(sim)).toBe(false);
    expect(waterLevel(sim)).toBe(0);
    expect(seen(sim, 'fx', 'waterFalls')).toHaveLength(1);
    run(sim, 0.1);
    expect([sim.speedOf(first), sim.speedOf(second)]).toEqual([1, 1]);
    expect(first.soakedUntil).toBeGreaterThan(sim.tick);
    run(sim, 1);
    expect(first.dist - second.dist).toBeCloseTo(HIGH_WATER.gap, 1);
    expect(map.onDeck(first.route, first.dist)).toBe(true);
    run(sim, HIGH_WATER.soaked);
    expect(first.soakedUntil).toBeLessThanOrEqual(sim.tick);
  });

  test('each bridge holds its own line, and a walker pushed back off the bank walks up to it again', () => {
    const sim = stage();
    const a = put(sim, 'soldier', 33.5), b = put(sim, 'runner', 32.5), c = put(sim, 'soldier', 1.5);
    // A pace whose steps do not land on the line: a walker carried a little past its place is still held on the bank.
    pace(1.37, a, b, c);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, HIGH_WATER.rise + 2.5);
    expect(a.dist).toBeCloseTo(waitingLine(39), 1);
    expect(b.dist).toBeCloseTo(waitingLine(39) - HIGH_WATER.gap, 1);
    expect(c.dist).toBeCloseTo(waitingLine(7), 1);
    for (const e of [a, b, c]) {
      expect(sim.speedOf(e)).toBe(0);
      expect(map.onDeck(e.route, e.dist)).toBe(false);
    }
    sim.knockback(a, 2);
    expect(a.dist).toBeLessThan(38);
    run(sim, 2);
    // The runner was nearest the planks by then and took the first place; the soldier came back to the second.
    expect(b.dist).toBeCloseTo(waitingLine(39), 1);
    expect(a.dist).toBeCloseTo(waitingLine(39) - HIGH_WATER.gap, 1);
  });

  test('one that is rising is not called twice; one that stands stays a whole high water more', () => {
    const { sim, first } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(seen(sim, 'stageEventWarn', 'highWater')).toHaveLength(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, HIGH_WATER.high - 0.5);
    expect(waterIsHigh(sim)).toBe(true);
    expect(sim.speedOf(first)).toBe(0);
    run(sim, 1);
    expect(waterIsHigh(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 50);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return sim;
  };
  const count = (sim: Sim): number[] => [seen(sim, 'stageEventWarn', 'highWater').length, seen(sim, 'stageEvent', 'highWater').length];

  test('it keeps time with the wave: 24 s in its bed, 4 s rising, 8 s over the planks, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80))).toEqual([0, 0]);
    expect(count(wave(2, HIGH_WATER.low - 0.2))).toEqual([0, 0]);
    expect(count(wave(2, HIGH_WATER.low + 0.2))).toEqual([1, 0]);
    const high = wave(2, HIGH_WATER.low + HIGH_WATER.rise + 0.5);
    expect(count(high)).toEqual([1, 1]);
    expect(waterIsHigh(high)).toBe(true);
    expect(count(wave(4, TURN + HIGH_WATER.low + HIGH_WATER.rise + 0.5))).toEqual([2, 2]);
    expect([TURN, HIGH_WATER.fromWave]).toEqual([36, 2]);
  });

  test('between waves the river is in its bed, the same seed gives the same river, and no other island has it', () => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + HIGH_WATER.low + HIGH_WATER.rise + 2);
    expect(waterIsHigh(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(waterLevel(sim)).toBe(0);
    const play = (): string => {
      const s = stage('medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 5, 11);
      build(s, 'storm', 7, 11);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    highWater.trigger(greece);
    expect(greece.events).toHaveLength(0);
    expect(greece.g.waterFrom).toBeUndefined();
  });

  test('lightning likes whoever waited: a soaked walker takes half as much again from Storm, and the marsh fears Storm besides', () => {
    const { sim, first } = scene();
    const dry = put(sim, 'soldier', 30);
    pace(0, dry);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, HIGH_WATER.rise + 3);
    expect(first.soakedUntil).toBeGreaterThan(sim.tick);
    const hurt = (e: Enemy): number => {
      const hp = e.hp;
      sim.damage(e, 100, 'elemental', 'storm', null);
      return hp - e.hp;
    };
    expect(hurt(first) / hurt(dry)).toBeCloseTo(1.5);
  });
});

describe('The Moon Stag', () => {
  const a = ephesus.miniBoss.abilities[0]!;
  const scene = (dist: number) => {
    const sim = stage(), e = put(sim, 'miniBoss', dist);
    e.baseSpeed = 0;
    e.hp = e.maxHp = 1e6;
    sim.map.posAt(e.route, e.dist, e);
    return { sim, e };
  };

  test('warded, as quick as its kind, and every move works in the Training Ground', () => {
    expect([ephesus.miniBoss.defence, ephesus.miniBoss.speedMul, ephesus.miniBoss.immuneKnockback, ephesus.miniBoss.immuneFrost]).toEqual(['ward', 1, false, false]);
    expect([a.type, a.every, a.telegraph, a.params.tiles, a.params.keep, a.params.fleet, a.params.halt, a.params.cancelable]).toEqual(['bound', 10, 1.5, 3, 6, 2, 1, 1]);
    expect(practiceBoss('moonStag')!.missing).toEqual([]);
    expect(practiceBoss('marshBoar')!.missing).toEqual([]);
  });

  test('one bound every 10 s: after 1.5 s it is three tiles further on, and no slow holds it for 2 s', () => {
    const { sim, e } = scene(20);
    sim.applySlow(e, 'test', 0.5, 30);
    run(sim, a.every! + 0.1);
    expect(seen(sim, 'bossTelegraph', 'bound').map((v) => v.v)).toEqual([a.telegraph]);
    expect(e.dist).toBe(20);
    run(sim, a.telegraph);
    const leap = seen(sim, 'fx', 'bound');
    expect(leap).toHaveLength(1);
    expect(e.dist).toBe(20 + a.params.tiles!);
    // From the corner above the pool to three tiles west of it.
    expect([leap[0]!.x, leap[0]!.z, leap[0]!.x2, leap[0]!.z2, leap[0]!.v]).toEqual([13, 5, 10, 5, 23]);
    expect([e.x, e.z]).toEqual([10, 5]);
    // It lands at a run: the slow it carried is gone, and a new one does not bite until the two seconds are up.
    expect(e.slows).toHaveLength(0);
    e.baseSpeed = 1;
    sim.applySlow(e, 'test', 0.5, 30);
    expect(sim.speedOf(e)).toBeCloseTo(1);
    run(sim, a.params.fleet!);
    expect(sim.speedOf(e)).toBeCloseTo(0.5);
    // A rewind fetches it back to where it took off.
    e.baseSpeed = 0;
    sim.rewindTo(e, 3);
    expect(e.dist).toBe(20);
  });

  test('it clears the river with the planks under water, and never lands closer to Her than six tiles', () => {
    const river = scene(38);
    river.sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(river.sim, a.every! + a.telegraph + 0.2);
    expect(waterIsHigh(river.sim)).toBe(true);
    expect(river.e.dist).toBe(41);
    expect(map.onDeck(river.e.route, river.e.dist)).toBe(true);
    const near = scene(route.length - 8);
    run(near.sim, a.every! + a.telegraph + 0.2);
    expect(near.e.dist).toBe(route.length - a.params.keep!);
    run(near.sim, a.every! + a.telegraph + 0.2);
    expect(near.e.dist).toBe(route.length - a.params.keep!);
    // Already inside the last six tiles, it stays where it is: a bound never takes it backwards.
    const last = scene(route.length - 3);
    run(last.sim, a.every! + a.telegraph + 0.2);
    expect(last.e.dist).toBe(route.length - 3);
    expect(last.sim.lives).toBe(last.sim.maxLives);
  });

  test('a stun, a freeze or a shove while it gathers itself keeps it on the ground, and the next bound waits its turn', () => {
    for (const stop of ['stun', 'freeze', 'shove'] as const) {
      const { sim, e } = scene(20);
      run(sim, a.every! + 0.5);
      if (stop === 'stun') sim.stun(e, 0.2, true);
      else if (stop === 'freeze') sim.freeze(e, 0.2, 'frost', true);
      else sim.knockback(e, 0.01, false, true);
      expect(seen(sim, 'bossAbility', 'cancel:bound'), stop).toHaveLength(1);
      run(sim, a.telegraph + 1);
      expect(seen(sim, 'fx', 'bound'), stop).toHaveLength(0);
      expect(e.dist).toBeLessThanOrEqual(20);
      run(sim, a.every!);
      expect(seen(sim, 'fx', 'bound'), stop).toHaveLength(1);
    }
  });
});

describe('The Marsh Boar', () => {
  const [rootUp, wallow] = ephesus.boss.abilities as [(typeof ephesus.boss.abilities)[number], (typeof ephesus.boss.abilities)[number]];
  /** The Boar on the stone causeway at (11, 8), with Archers at one, about one and a half, two and a quarter and nearly three tiles. */
  const scene = () => {
    const sim = stage(), e = put(sim, 'boss', 15);
    e.baseSpeed = 0;
    e.hp = e.maxHp = 1e6;
    sim.map.posAt(e.route, e.dist, e);
    const towers = [build(sim, 'archer', 11, 9), build(sim, 'archer', 10, 9), build(sim, 'archer', 13, 9), build(sim, 'archer', 13, 10)];
    return { sim, e, towers };
  };

  test('armoured, slow, and far too heavy to shove', () => {
    expect([ephesus.boss.defence, ephesus.boss.speedMul, ephesus.boss.immuneKnockback, ephesus.boss.immuneFrost]).toEqual(['armour', 0.8, true, false]);
    expect([rootUp.type, rootUp.every, rootUp.telegraph, rootUp.params.radius, rootUp.params.duration, rootUp.params.cancelable]).toEqual(['rootUp', 13, 1.5, 2.6, 3, 1]);
    expect([wallow.type, wallow.atHp, wallow.telegraph, wallow.params.duration, wallow.params.caked, wallow.params.taken]).toEqual(['wallow', [0.66, 0.33], 1.2, 2.5, 6, 0.5]);
    const { sim, e } = scene();
    expect([e.x, e.z]).toEqual([11, 8]);
    sim.knockback(e, 2);
    expect(e.dist).toBe(15);
  });

  test('Root Up every 13 s: after 1.5 s every tower within 2.6 tiles does nothing for 3 s, and the rest carry on', () => {
    const { sim, e, towers } = scene();
    only(e, 0);
    run(sim, rootUp.every! + 0.1);
    expect(seen(sim, 'bossTelegraph', 'rootUp')).toHaveLength(1);
    expect(towers.every((x) => x.disabledUntil <= sim.tick)).toBe(true);
    run(sim, rootUp.telegraph);
    const heave = seen(sim, 'fx', 'rootUp');
    expect([heave[0]!.v, heave[0]!.x, heave[0]!.z, heave[0]!.x2]).toEqual([3, 11, 8, rootUp.params.radius]);
    expect(towers.map((x) => x.disabledUntil > sim.tick)).toEqual([true, true, true, false]);
    expect(towers.slice(0, 3).map((x) => x.disabledKind)).toEqual(['stun', 'stun', 'stun']);
    expect(seen(sim, 'fx', 'uprooted').map((v) => v.id)).toEqual(towers.slice(0, 3).map((x) => x.id));
    expect(Math.hypot(towers[2]!.cx - e.x, towers[2]!.cz - e.z)).toBeLessThan(rootUp.params.radius!);
    expect(Math.hypot(towers[3]!.cx - e.x, towers[3]!.cz - e.z)).toBeGreaterThan(rootUp.params.radius!);
    run(sim, rootUp.params.duration! - 0.3);
    expect(towers[0]!.disabledUntil).toBeGreaterThan(sim.tick);
    run(sim, 0.4);
    expect(towers.every((x) => x.disabledUntil <= sim.tick)).toBe(true);
  });

  test('a freeze or a stun while it digs in leaves the ground where it is', () => {
    for (const stop of ['stun', 'freeze'] as const) {
      const { sim, e, towers } = scene();
      only(e, 0);
      run(sim, rootUp.every! + 0.5);
      if (stop === 'stun') sim.stun(e, 0.2, true);
      else sim.freeze(e, 0.2, 'frost', true);
      expect(seen(sim, 'bossAbility', 'cancel:rootUp'), stop).toHaveLength(1);
      run(sim, rootUp.telegraph + 1);
      expect(seen(sim, 'fx', 'rootUp'), stop).toHaveLength(0);
      expect(towers.every((x) => x.disabledUntil <= sim.tick)).toBe(true);
    }
  });

  test('Wallow at 66%: it lies 2.5 s in the mud, which puts out and washes off whatever was on it, then takes half of all harm for 6 s', () => {
    const { sim, e } = scene();
    only(e, 1);
    // What a good defence has put on it by then.
    sim.burn(e, 50, 20);
    sim.bleed(e, 20, 20);
    sim.mark(e, 20);
    sim.hex(e, 0.2, 20);
    sim.sunder(e, 20, false);
    sim.applySlow(e, 'test', 0.4, 20);
    e.hp = e.maxHp * 0.65;
    run(sim, 0.1);
    expect(seen(sim, 'bossTelegraph', 'wallow').map((v) => v.v)).toEqual([wallow.telegraph]);
    expect(e.burnUntil).toBeGreaterThan(sim.tick);
    run(sim, wallow.telegraph);
    expect(seen(sim, 'fx', 'wallow').map((v) => v.v)).toEqual([wallow.params.duration]);
    expect([e.burnUntil, e.bleedUntil, e.markedUntil, e.hexUntil, e.sunderUntil, e.slows.length]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(sim.defenceOf(e)).toBe('armour');
    // It lies still, and the mud is not on it yet: a blow lands as hard as ever.
    e.baseSpeed = 1;
    expect(sim.speedOf(e)).toBe(0);
    expect(caked(e, sim.tick)).toBe(false);
    const blow = (): number => {
      const hp = e.hp;
      sim.damage(e, 1000, 'arcane', undefined, null);
      return hp - e.hp;
    };
    e.hp = e.maxHp * 0.6;
    const whole = blow();
    expect(whole).toBeGreaterThan(900);
    run(sim, wallow.params.duration! - 0.2);
    expect(sim.speedOf(e)).toBe(0);
    run(sim, 0.3);
    // Up, and caked.
    expect(seen(sim, 'fx', 'caked').map((v) => v.v)).toEqual([wallow.params.caked]);
    expect(sim.speedOf(e)).toBeGreaterThan(0);
    expect(caked(e, sim.tick)).toBe(true);
    expect(blow() / whole).toBeCloseTo(wallow.params.taken!);
    e.baseSpeed = 0;
    run(sim, wallow.params.caked! - 0.3);
    expect(caked(e, sim.tick)).toBe(true);
    run(sim, 0.4);
    expect(caked(e, sim.tick)).toBe(false);
    expect(blow()).toBeCloseTo(whole);
    // Once more at a third, and never again.
    e.hp = e.maxHp * 0.3;
    run(sim, wallow.telegraph + 0.2);
    expect(seen(sim, 'fx', 'wallow')).toHaveLength(2);
    e.hp = e.maxHp * 0.05;
    run(sim, 20);
    expect(seen(sim, 'fx', 'wallow')).toHaveLength(2);
    expect(seen(sim, 'fx', 'caked')).toHaveLength(2);
  });
});

describe('saving', () => {
  /** Towers along the river bank and the sacred way, well past both bridges, then the wave in question. */
  const script = (sim: Sim, wave: number): void => {
    for (const [id, x, z] of [['archer', 20, 4], ['archer', 17, 4], ['arcane', 15, 2], ['frost', 13, 3], ['storm', 20, 5]] as const) build(sim, id, x, z, 2);
    sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
    sim.lastSnapshot = sim.snapshot();
    sim.apply({ type: 'StartWave' });
  };
  const end = (sim: Sim, wave: number): string => {
    for (let i = 0; i < 60 * 600 && sim.waveIndex < wave && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
    return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
  };

  test.each([
    ['the planks are under water', 3, (s: Sim) => waterIsHigh(s) && s.enemies.some((e) => !e.dead && e.haltUntil > s.tick)],
    ['the Boar is digging its tusks in', 10, (s: Sim) => s.enemies.some((e) => e.kind === 'boss' && e.abilities[0]!.windupUntil > s.tick)],
  ] as const)('a run left while %s resumes from the wave boundary and plays out the same', (_name, wave, during) => {
    const a = stage('easy', 9);
    script(a, wave);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!during(a) && guard++ < 60 * 240) a.step();
    expect(guard).toBeLessThan(60 * 240);
    // Quitting now leaves the boundary snapshot: nobody on the road, the river in its bed, the wave to play again.
    const b = Sim.restore(snap, { world: ephesus, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(waterLevel(b)).toBe(0);
    expect(b.towers.every((x) => x.disabledUntil <= b.tick)).toBe(true);
    expect(b.towers.map((x) => [x.def, x.x, x.z, x.tier])).toEqual(a.towers.map((x) => [x.def, x.x, x.z, x.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b, wave)).toBe(end(a, wave));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('ephesus', 'easy', 4), autoStart: false }, { world: ephesus, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: ephesus, recordEvents: false });
          resumed = true;
        }
        if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
        sim.step();
      }
      return `${sim.phase}:${sim.lives}:${sim.stats.kills}:${sim.stats.bossKills}`;
    };
    const whole = play(null);
    expect(whole.startsWith('victory')).toBe(true);
    expect(play(null)).toBe(whole);
    expect(play(5).startsWith('victory')).toBe(true);
    // The Boar fell.
    expect(Number(whole.split(':')[3])).toBeGreaterThanOrEqual(1);
  }, 60_000);
});

describe('a whole run', () => {
  test('the stage is deterministic, and a competent build wins it on Medium in good time', () => {
    expect(pinnedRun('ephesus', 5)).toBe(pinnedRun('ephesus', 5));
    expect(pinnedRun('ephesus', 5)).not.toBe(pinnedRun('ephesus', 6));
    const r = runStage(makeConfig('ephesus', 'medium', 2), competentBot(2));
    expect([r.won, r.timedOut]).toEqual([true, false]);
    expect(r.minutes).toBeGreaterThan(8);
    expect(r.minutes).toBeLessThan(15);
  }, 60_000);
});
