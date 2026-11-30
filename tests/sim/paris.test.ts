import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE, stageTier } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { ROLES, WORLD_IDS } from '../../src/data/types';
import { BANKS, BARGE_LANE, FLOOD, paris } from '../../src/data/worlds/paris';
import { t as tr } from '../../src/i18n/en';
import { bankOf } from '../../src/sim/abilities/paris';
import { floodIsHigh, floodLevel } from '../../src/sim/events/paris';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { sec } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';
import { pinnedRun } from './pins';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const map = new GameMap(paris.map);
const route = map.groundRoutes[0]!;
const placeable = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) || map.floatable(t.x, t.z, 1));
/** How many tiles of the road lie within `r` of a tile. */
const reach = (x: number, z: number, r: number): number => route.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= r).length;

describe('Paris map', () => {
  test('a city, tier 14, with a balance row of its own', () => {
    expect(WORLD_IDS.indexOf('paris')).toBe(14);
    expect(stageTier('paris')).toBe(14);
    expect(WORLD_BALANCE.paris.startCoins).toBeGreaterThan(0);
    expect(paris.id).toBe('paris');
  });

  test('back and forth over the river in lines: 68 tiles, four bridges, twelve turns, and under three of its own bridges on the way in', () => {
    const s = mapStats(map);
    expect(s.routes.quays).toBe(68);
    expect(s.bridges).toBe(4);
    expect(s.relief).toBe(2);
    expect(wideRoad(map)).toEqual([]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    expect(route.points[0]).toMatchObject({ x: 10, z: 5 });
    expect(route.points[route.points.length - 1]).toMatchObject({ x: map.monument.x, z: map.monument.z });
    // Three levels: the water's edge, the Right Bank with the island, and the Left Bank. Between the first and the
    // last there is only the quay stair, which is road.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(land.filter((l) => l.y === 1 || l.y === 1.5).map((l) => [l.x, l.z, l.type])).toEqual([[0, 5, 'PATH'], [1, 5, 'PATH']]);
    expect(map.tile(2, 5)).toMatchObject({ type: 'PATH', y: 0.5 });
    // The road climbs and descends at most half a unit at a time, on the stair and on the bridges alike.
    for (let i = 1; i < route.points.length; i++) expect(Math.abs(route.points[i]!.y - route.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // Twelve turns, and no line longer than ten tiles.
    let turns = 0, line = 0, longest = 0;
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!, p = route.points[i - 2];
      const straight = !!p && b.x - a.x === a.x - p.x && b.z - a.z === a.z - p.z;
      if (p && !straight) turns++;
      line = straight || !p ? line + 1 : 1;
      longest = Math.max(longest, line);
    }
    expect(turns).toBe(12);
    expect(longest).toBe(10);
    // Every bridge is five deck tiles from the Left Bank's wall down to the Right Bank, and crosses the river whole.
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.length).toBe(20);
    for (const b of map.bridges) {
      expect(b.tiles.length).toBe(5);
      expect([Math.max(b.ay, b.by), Math.min(b.ay, b.by)]).toEqual([2, 0.5]);
      expect(b.tiles.map((d) => d.y).sort()).toEqual([0.75, 1, 1.25, 1.5, 1.75]);
    }
    expect(map.bridges.map((b) => b.style)).toEqual(['stone', 'bays', 'iron', 'lamps']);
    // Three tiles are walked twice and no others: the lower quay under the heads of the first three bridges,
    // first on the quay and later on the deck a unit and three quarters above it.
    const visits = new Map<string, number[]>();
    route.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    const twice = [...visits].filter(([, at]) => at.length > 1);
    expect(twice).toEqual([['8,5', [2, 38]], ['6,5', [4, 32]], ['4,5', [6, 18]]]);
    for (const [, [under, over]] of twice) {
      expect([route.deck[under!], route.deck[over!]]).toEqual([false, true]);
      expect(route.points[over!]!.y - route.points[under!]!.y).toBe(1.75);
    }
    // The fourth bridge crosses a quay nobody walks: nothing is built under it all the same.
    expect(map.tile(15, 5)!.type).toBe('BUILD');
    expect(map.buildable(15, 5, 1)).toBe(false);
    // The flyers go down the river: their way is under half the length of the road.
    expect(map.routes.find((r) => r.air)!.length).toBeLessThan(route.length / 2);
  });

  test('the lower quays are exactly the ground at the water\'s edge, on both banks, and never open water', () => {
    const quay = map.tiles.filter((t) => t.tide);
    expect(quay.length).toBe(23);
    for (const t of quay) {
      expect(t.y).toBe(0);
      expect(t.type).not.toBe('WATER');
      expect([5, 10]).toContain(t.z);
    }
    for (const t of map.tiles) if (t.y === 0 && t.type !== 'WATER' && t.type !== 'VOID') expect(t.tide, `${t.x},${t.z}`).toBe(true);
    // Both banks have some: the Left Bank's under its wall (the quay road and the landing among it), the Right Bank's between the bridges' feet.
    expect(quay.filter((t) => t.z === 5).length).toBe(15);
    expect(quay.filter((t) => t.z === 10).length).toBe(8);
    // Twelve of them can be built on; the feet of the bridges stand a step above the water and stay dry.
    expect(quay.filter((t) => map.buildable(t.x, t.z, 1)).length).toBe(12);
    for (const b of map.bridges) expect(map.tile(b.ax, Math.max(b.az, b.bz))!.tide).toBe(false);
    expect(bankOf(BANKS.left)).toBe(-1);
    expect(bankOf(BANKS.right)).toBe(1);
    expect([bankOf(6), bankOf(7), bankOf(9)]).toEqual([0, 0, 0]);
  });

  test('a healthy number of places to stand, ashore and afloat, and the best of them see the road three and four times', () => {
    const s = mapStats(map);
    const float1 = map.tiles.filter((t) => map.floatable(t.x, t.z, 1));
    expect(s.build).toBeGreaterThanOrEqual(90);
    expect(s.build).toBeLessThanOrEqual(100);
    expect(s.high).toBe(10);
    expect(float1.length).toBeGreaterThanOrEqual(90);
    expect(map.tiles.filter((t) => map.buildable(t.x, t.z, 2)).length).toBeGreaterThanOrEqual(8);
    expect(map.tiles.filter((t) => map.floatable(t.x, t.z, 2)).length).toBeGreaterThanOrEqual(40);
    // Between the bridges the water sees the quay, two decks and the streets at their heads: more than any roof.
    const bestLand = Math.max(...map.tiles.filter((t) => map.buildable(t.x, t.z, 1)).map((t) => reach(t.x, t.z, 3.5)));
    const bestWater = Math.max(...float1.map((t) => reach(t.x, t.z, 3.5)));
    expect(bestWater).toBeGreaterThan(bestLand);
    expect(map.floatable(7, 6, 1) && reach(7, 6, 3.5) >= 24).toBe(true);
    expect(map.floatable(5, 6, 1) && reach(5, 6, 3.5) >= 22).toBe(true);
    // The perch between two bridge heads, and the island.
    expect(map.tile(5, 4)!.type).toBe('HIGH');
    expect(reach(5, 4, 3.5)).toBeGreaterThanOrEqual(22);
    expect(map.buildable(3, 7, 1) && reach(3, 7, 3.5) >= 12).toBe(true);
    // The lower quay under the bridges is a fine place between floods.
    expect(map.tile(7, 10)!.tide && map.buildable(7, 10, 1) && reach(7, 10, 3.5) >= 14).toBe(true);
    // The garden's pond takes one hull.
    expect(map.floatable(16, 13, 1)).toBe(true);
    // Weak places exist too: the far end of the boulevard sees a tenth of what the perch does.
    expect(map.buildable(22, 1, 1)).toBe(true);
    expect(reach(22, 1, 3.5)).toBeLessThanOrEqual(reach(5, 4, 3.5) / 5);
  });

  test('nothing floats at the barge\'s berth or in the lane of the barge that goes up and down the bend', () => {
    const [x0, z0, x1, z1] = BARGE_LANE;
    expect(x0).toBe(x1);
    for (let z = Math.min(z0, z1) - 1; z <= Math.max(z0, z1) + 1; z++) {
      expect(map.tile(x0, z)!.type).toBe('WATER');
      expect(map.floatable(x0, z, 1), `${x0},${z}`).toBe(false);
    }
    for (const [x, z] of [[10, 6], [11, 6], [12, 6]] as const) expect(map.floatable(x, z, 1)).toBe(false);
    // No deck is in its way.
    for (let z = z0; z <= z1; z++) expect(map.bridgeOver(x0, z)).toBeUndefined();
  });

  test('props keep off the road and off build ground, and what stands in the water keeps its tile', () => {
    let afloat = 0, inside = 0;
    for (const it of paris.map.scenery.slice(3)) {
      const tile = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(tile?.type);
      // A row of trees is several tiles long: every one of them is scenery ground.
      for (let i = 1; it.type === 'trees' && i < (it.n ?? 1); i++) expect(map.tile(Math.round(it.x) + i, Math.round(it.z))!.type).toBe('SCENERY');
      if (tile!.type === 'WATER') {
        afloat++;
        expect(map.floatable(tile!.x, tile!.z, 1), `${it.type} at ${it.x},${it.z}`).toBe(false);
      } else if (it.z > 0.5 && it.z < 13.5 && it.x > 0.5 && it.x < 22.5) inside++;
    }
    expect(afloat).toBe(2);
    expect(inside).toBeGreaterThanOrEqual(20);
    // The map-wide dressing is anchored on Her tile, so it claims no water.
    for (const it of paris.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
  });

  test('every curiosity is where no tower, ashore or afloat, can stand on it or in front of it', () => {
    // The camera looks down the diagonal (1, 1, 1). A tower is taken as a column 0.9 across and 2 tall on its tile;
    // a spot is hidden if the line from it towards the camera passes through such a column.
    const hidden = (p: { x: number; y: number; z: number }): string | null => {
      for (const tile of placeable) {
        const base = tile.type === 'WATER' ? tile.y - 0.12 : tile.y;
        const lo = Math.max(0, tile.x - 0.45 - p.x, tile.z - 0.45 - p.z, base - p.y);
        const hi = Math.min(tile.x + 0.45 - p.x, tile.z + 0.45 - p.z, base + 2 - p.y);
        if (lo <= hi) return `${tile.x},${tile.z}`;
      }
      return null;
    };
    for (const egg of paris.eggs) {
      expect(egg.spots.length).toBe(3);
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z))!;
        expect(['SCENERY', 'WATER'], `${egg.id} above ${s.x},${s.z}`).toContain(under.type);
        expect(map.floatable(under.x, under.z, 1), `${egg.id} above ${s.x},${s.z}`).toBe(false);
        expect(hidden(s), `${egg.id} at ${s.x},${s.z}`).toBeNull();
      }
    }
    // The model does bite: a spot low on the landing would be hidden by a hull two tiles down the river.
    expect(hidden({ x: 11.3, y: 0.02, z: 5.4 })).not.toBeNull();
    // And a padlock at the foot of the footbridge by whatever floated beside it.
    expect(hidden({ x: 8.46, y: 1.45, z: 7.5 })).not.toBeNull();
  });

  test('world rules: Storm shrugged off, Frost feared, The Flood as the stage event, ten waves with both bosses, every string written', () => {
    expect(paris.shrugsOff).toBe('storm');
    expect(paris.fears).toBe('frost');
    expect(paris.stageEvent).toBe('theFlood');
    expect(paris.unlocks).toEqual([]);
    expect(paris.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(paris.waves[9]!.groups[0]!.unit).toBe('boss');
    const sim = sandbox('paris');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(6);
    const keys = [
      'world.paris.name', 'world.paris.title', 'world.paris.blurb', 'world.paris.her', 'world.paris.path', 'world.paris.shrugsOff', 'world.paris.fears',
      'world.paris.event.name', 'world.paris.event.warn', 'world.paris.event.hit', 'world.paris.event.note', 'ui.stageEvent.flood', 'ui.stageEvent.theFlood',
      ...[paris.miniBoss.id, paris.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.codex`, `boss.${b}.counters`, `boss.${b}.counter`]),
      ...ROLES.flatMap((r) => [`enemy.paris.${r}`, `enemyCodex.paris.${r}`]), ...paris.eggs.flatMap((egg) => [`egg.${egg.id}.name`, `egg.${egg.id}.note`]),
      'ability.liftOff.name', 'ability.liftOff.warn', 'ability.curtain.name', 'ability.curtain.warn', 'card.boss.ability.liftOff', 'card.boss.ability.curtain',
      'track.paris-calm',
    ];
    for (const k of keys) expect(tr(k), k).not.toBe(k);
    // What the blurb and the event's note say is what the data says.
    expect(FLOOD.low + FLOOD.rise + FLOOD.high).toBe(35);
    expect(tr('world.paris.blurb')).toContain(`${FLOOD.high} s in every 35`);
    expect(tr('world.paris.event.note')).toContain(`${Math.round(FLOOD.wade * 100)}%`);
    expect(tr('world.paris.event.note')).toContain(`${Math.round((FLOOD.lift - 1) * 100)}% further`);
    // In the Training Ground the balloon flies as it does at home; the Ghost comes without his curtain.
    expect(practiceBoss('runawayBalloon')!.missing).toEqual([]);
    expect(practiceBoss('operaGhost')!.missing).toEqual(['curtain']);
    expect(practiceBoss('operaGhost')!.def.abilities.map((a) => a.type)).toEqual(['escort', 'enrage']);
  });
});

describe('The Flood (stage event)', () => {
  /** A sandbox with the river in its bed: a tower on each bank's lower quay, one on the parapet, one afloat, and walkers that cannot be hurt. */
  const scene = () => {
    const sim = sandbox('paris');
    const quay = build(sim, 'archer', 13, 5), far = build(sim, 'archer', 5, 10), dry = build(sim, 'archer', 5, 4), afloat = build(sim, 'archer', 5, 6);
    const wader = spawn(sim, 'soldier', 3), brute = spawn(sim, 'brute', 5), dryOne = spawn(sim, 'soldier', 13), onDeck = spawn(sim, 'soldier', 18), flyer = spawn(sim, 'flyer', 3);
    for (const e of [wader, brute, dryOne, onDeck, flyer]) {
      e.baseSpeed = 0.001;
      e.hp = e.maxHp = 1e9;
    }
    return { sim, quay, far, dry, afloat, wader, brute, dryOne, onDeck, flyer };
  };

  test('a 4 s warning, then towers on the lower quays stop for the 10 s of high water, walkers on the quay wade, and towers afloat see 15% further', () => {
    const { sim, quay, far, dry, afloat, wader, brute, dryOne, onDeck, flyer } = scene();
    expect(sim.map.tile(quay.x, quay.z)!.tide && sim.map.tile(far.x, far.z)!.tide).toBe(true);
    expect(sim.map.tile(dry.x, dry.z)!.tide).toBe(false);
    expect(afloat.water).toBe(true);
    expect(sim.map.tile(wader.x, wader.z)!.tide).toBe(true);
    expect(sim.map.tile(dryOne.x, dryOne.z)!.tide).toBe(false);
    // The fifth walker stands on a bridge, a unit and three quarters above the quay the others wade along.
    expect([onDeck.x, onDeck.z, onDeck.y]).toEqual([4, 5, 1.75]);
    const reachBefore = sim.towerRange(afloat);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    expect(fx(sim, 'stageEventWarn', 'flood')[0]!.v).toBe(FLOOD.rise);
    expect(fx(sim, 'fx', 'floodRise').length).toBe(1);
    run(sim, FLOOD.rise - 0.1);
    // Still rising: nothing has stopped, nobody wades and nothing has been lifted yet.
    expect(floodIsHigh(sim)).toBe(false);
    expect(floodLevel(sim)).toBeGreaterThan(0.9);
    expect(quay.disabledUntil).toBe(0);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
    expect(sim.towerRange(afloat)).toBeCloseTo(reachBefore);
    expect(fx(sim, 'stageEvent', 'flood').length).toBe(0);
    run(sim, 0.2);
    expect(floodIsHigh(sim)).toBe(true);
    expect(floodLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'flood').length).toBe(1);
    for (const t of [quay, far]) {
      expect(t.disabledKind).toBe('tide');
      expect(t.disabledUntil - sim.tick).toBeGreaterThan(sec(FLOOD.high - 0.3));
      expect(t.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(FLOOD.high));
    }
    // The parapet carries on, and so does the barge, which sees further for as long as the river is up.
    expect(dry.disabledUntil).toBe(0);
    expect(afloat.disabledUntil).toBe(0);
    expect(sim.towerRange(afloat)).toBeCloseTo(reachBefore * FLOOD.lift);
    expect(dry.rangeMulUntil).toBe(0);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001 * (1 - FLOOD.wade));
    expect(sim.speedOf(brute)).toBeCloseTo(0.001 * (1 - FLOOD.wade));
    expect(sim.speedOf(dryOne)).toBeCloseTo(0.001);
    expect(sim.speedOf(onDeck)).toBeCloseTo(0.001);
    expect(sim.speedOf(flyer)).toBeCloseTo(0.001);
    // A tower built into the flood stops as soon as it stands, until the same fall of the river.
    const late = build(sim, 'archer', 16, 5);
    run(sim, 0.1);
    expect(late.disabledKind).toBe('tide');
    expect(late.disabledUntil).toBe(quay.disabledUntil);
    // Each stopped tower is told once, not every tick.
    expect(sim.events.filter((e) => e.type === 'towerDisabled' && e.s === 'tide').length).toBe(3);
    run(sim, FLOOD.high);
    expect(floodIsHigh(sim)).toBe(false);
    expect(floodLevel(sim)).toBe(0);
    expect(sim.tick).toBeGreaterThanOrEqual(quay.disabledUntil);
    expect(quay.disabledKind).toBe('');
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
    expect(sim.towerRange(afloat)).toBeCloseTo(reachBefore);
  });

  test('a flood on its way is not called twice; one that is up is held for a whole high water more', () => {
    const { sim, quay } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'flood').length).toBe(1);
    run(sim, 2 + 6);
    const first = quay.disabledUntil;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 0.1);
    expect(fx(sim, 'stageEventWarn', 'flood').length).toBe(1);
    expect(quay.disabledUntil - first).toBeGreaterThan(sec(5.5));
    expect(quay.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(FLOOD.high));
  });

  test('it keeps time with the wave: in its bed for 21 s, up over 4, high for 10, from wave 2 on and never in wave 1', () => {
    const play = (wave: number, seconds: number) => {
      const sim = sandbox('paris');
      sim.apply({ type: 'Dev', action: 'invulnerable' });
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      sim.apply({ type: 'StartWave' });
      run(sim, COUNTDOWN + seconds);
      return [fx(sim, 'stageEventWarn', 'flood').length, fx(sim, 'stageEvent', 'flood').length];
    };
    expect(play(1, 60)).toEqual([0, 0]);
    expect(play(2, FLOOD.low - 0.1)).toEqual([0, 0]);
    expect(play(2, FLOOD.low + 0.1)).toEqual([1, 0]);
    expect(play(2, FLOOD.low + FLOOD.rise + 0.1)).toEqual([1, 1]);
    // And again one full turn later, as long as the wave lasts.
    const turn = FLOOD.low + FLOOD.rise + FLOOD.high;
    expect(play(9, turn + FLOOD.low + FLOOD.rise + 0.1)).toEqual([2, 2]);
    expect(FLOOD.fromWave).toBe(2);
  });

  test('between waves the river is in its bed, and the same seed gives the same river', () => {
    const sim = sandbox('paris');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    const quay = build(sim, 'archer', 13, 5);
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + FLOOD.low + FLOOD.rise + 2);
    expect(floodIsHigh(sim)).toBe(true);
    expect(quay.disabledKind).toBe('tide');
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(floodLevel(sim)).toBe(0);
    expect(quay.disabledUntil).toBe(0);
    const play = (): string => {
      const s = sandbox('paris', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 13, 5);
      build(s, 'storm', 5, 4);
      build(s, 'tide', 9, 7);
      s.apply({ type: 'StartWave' });
      run(s, 60);
      return s.hash();
    };
    expect(play()).toBe(play());
  });

  test('on a stage with no quay for the river to cover, calling it does nothing', () => {
    const sim = sandbox('greece');
    spawn(sim, 'soldier', 3);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(false);
    expect(fx(sim, 'stageEventWarn', 'flood').length).toBe(0);
  });
});

describe('The Runaway Balloon', () => {
  const ability = paris.miniBoss.abilities[0]!;
  const { tiles, flight, keep } = ability.params as { tiles: number; flight: number; keep: number };

  test('every 13 s it throws out ballast for 1.6 s, then floats 3 s straight to the spot 9 tiles along the road, where only towers that reach the air can touch it', () => {
    expect([ability.every, ability.telegraph, tiles, flight, keep]).toEqual([13, 1.6, 9, 3, 5]);
    const sim = sandbox('paris');
    // An Archer on the parapet above the quay it walks.
    const archer = build(sim, 'archer', 9, 4);
    const boss = spawn(sim, 'miniBoss', 1);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    let now = 0;
    const until = (t: number): void => { run(sim, t - now); now = t; };
    expect([boss.x, boss.z, boss.y]).toEqual([9, 5, 0]);
    expect(boss.flying).toBe(false);
    until(12.9);
    expect(fx(sim, 'bossTelegraph', 'liftOff').length).toBe(0);
    until(13.1);
    expect(fx(sim, 'bossTelegraph', 'liftOff')[0]!.v).toBe(1.6);
    expect(boss.flying).toBe(false);
    until(14.5);
    expect(fx(sim, 'fx', 'liftOff').length).toBe(0);
    until(14.7);
    // Up it goes, 14.6 s in. The event says where from and where to: nine tiles of road, the quay stair and all.
    const up = fx(sim, 'fx', 'liftOff')[0]!;
    expect([up.v, up.x, up.z, up.x2, up.z2]).toEqual([3, 9, 5, 0, 5]);
    expect(route.points[10]).toMatchObject({ x: 0, z: 5, y: 1.5 });
    expect(boss.flying).toBe(true);
    const ground: typeof sim.enemies = [], air: typeof sim.enemies = [];
    expect(sim.inRange(boss.x, boss.z, 3, false, ground)).not.toContain(boss);
    expect(sim.inRange(boss.x, boss.z, 3, true, air)).toContain(boss);
    const before = archer.dealt;
    until(16.1);
    // Half-way through the hop it is half-way along a straight line between the two places, and well above both.
    expect(boss.x).toBeCloseTo(4.5, 0);
    expect(Math.abs(boss.x - 4.5)).toBeLessThan(0.2);
    expect(boss.z).toBe(5);
    expect(boss.y).toBeGreaterThan(0.75 + 1.5);
    expect(sim.speedOf(boss)).toBe(0);
    // Nothing on the ground holds it: a freeze does not stop the drift.
    sim.freeze(boss, 5, 'frost', true);
    until(17.5);
    expect(boss.flying).toBe(true);
    expect(boss.x).toBeLessThan(0.3);
    expect(fx(sim, 'fx', 'touchDown').length).toBe(0);
    until(17.7);
    // Down, exactly nine tiles further along the road than where it left.
    expect(boss.flying).toBe(false);
    expect(boss.dist).toBe(10);
    expect([boss.x, boss.z, boss.y]).toEqual([0, 5, 1.5]);
    expect(fx(sim, 'fx', 'touchDown').length).toBe(1);
    // The Archer, which reaches the air, shot at it on the way up.
    expect(archer.dealt).toBeGreaterThan(before);
    // And again thirteen seconds after it rose.
    until(27.5);
    expect(fx(sim, 'bossTelegraph', 'liftOff').length).toBe(1);
    until(27.7);
    expect(fx(sim, 'bossTelegraph', 'liftOff').length).toBe(2);
  });

  test('a ground-only tower has no target while it is in the air, and finds it again when it lands', () => {
    const sim = sandbox('paris');
    const catapult = build(sim, 'catapult', 9, 2);
    const boss = spawn(sim, 'miniBoss', 1);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    run(sim, 14.7);
    expect(boss.flying).toBe(true);
    expect(sim.pickTarget(catapult, 20, false)).toBeNull();
    expect(sim.pickTarget(catapult, 20, true)).toBe(boss);
    run(sim, 3);
    expect(boss.flying).toBe(false);
    expect(sim.pickTarget(catapult, 20, false)).toBe(boss);
  });

  test('a freeze, a stun or a shove while the ballast goes over keeps it down', () => {
    for (const stop of ['freeze', 'stun', 'shove'] as const) {
      const sim = sandbox('paris');
      const boss = spawn(sim, 'miniBoss', 20);
      boss.hp = boss.maxHp = 1e9;
      run(sim, 13.5);
      expect(fx(sim, 'bossTelegraph', 'liftOff').length, stop).toBe(1);
      if (stop === 'freeze') sim.freeze(boss, 1);
      else if (stop === 'stun') sim.stun(boss, 1);
      else sim.knockback(boss, 1);
      run(sim, 3);
      expect(fx(sim, 'bossAbility', 'cancel:liftOff').length, stop).toBe(1);
      expect(fx(sim, 'fx', 'liftOff').length, stop).toBe(0);
      expect(boss.flying, stop).toBe(false);
    }
  });

  test('a rewind after it lands takes it back to where it left; and it never comes down nearer to Her than five tiles', () => {
    const sim = sandbox('paris');
    const boss = spawn(sim, 'miniBoss', 30);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    run(sim, 14.7 + 3.1);
    expect(boss.dist).toBe(39);
    sim.rewindTo(boss, 5);
    expect(boss.dist).toBe(30);
    // Sixty tiles along a road of sixty-eight: it comes down at sixty-three, and from sixty-two and a half it does not rise at all.
    const late = sandbox('paris');
    const near = spawn(late, 'miniBoss', 60);
    near.hp = near.maxHp = 1e9;
    near.baseSpeed = 0;
    run(late, 14.7 + 3.1);
    expect(route.length - keep).toBe(63);
    expect(near.dist).toBe(63);
    const last = sandbox('paris');
    const there = spawn(last, 'miniBoss', 62.5);
    there.hp = there.maxHp = 1e9;
    there.baseSpeed = 0;
    run(last, 14.7 + 3.1);
    expect(fx(last, 'fx', 'liftOff').length).toBe(0);
    expect([there.dist, there.flying]).toEqual([62.5, false]);
  });

  test('if it is brought down for good in mid-air it simply falls: nothing is left flying', () => {
    const sim = sandbox('paris');
    const boss = spawn(sim, 'miniBoss', 1);
    boss.baseSpeed = 0;
    run(sim, 14.7 + 1);
    expect(boss.flying).toBe(true);
    sim.damage(boss, boss.hp + 1, 'arcane', undefined, null);
    expect(boss.dead).toBe(true);
    run(sim, 4);
    expect(sim.enemies.filter((e) => !e.dead).length).toBe(0);
    expect(fx(sim, 'fx', 'touchDown').length).toBe(0);
  });
});

describe('The Opera Ghost', () => {
  const curtain = paris.boss.abilities.find((a) => a.type === 'curtain')!;

  test('the curtain falls on the bank he stands on: towers there within 6 tiles stop for 3.5 s, and the other bank, the island and everything afloat carry on', () => {
    expect([curtain.every, curtain.telegraph, curtain.params.radius, curtain.params.stun]).toEqual([15, 2, 6, 3.5]);
    const sim = sandbox('paris');
    // He stands on the lower quay under the old bridge, which is the Left Bank. Three towers on the parapet above
    // him and one on the quay; one far down the same bank; one on the Right Bank's quay, one on the island and
    // one afloat beside him, all well inside six tiles.
    const parapet = [build(sim, 'archer', 5, 4), build(sim, 'storm', 3, 4), build(sim, 'archer', 7, 4)];
    const quay = build(sim, 'archer', 12, 5), far = build(sim, 'archer', 13, 3);
    const right = build(sim, 'archer', 5, 10), island = build(sim, 'archer', 3, 7), afloat = build(sim, 'archer', 5, 6);
    const boss = spawn(sim, 'boss', 5);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    expect([boss.x, boss.z]).toEqual([5, 5]);
    for (const t of [...parapet, right, island, afloat]) expect(Math.hypot(t.cx - 5, t.cz - 5)).toBeLessThanOrEqual(6);
    expect(Math.hypot(quay.cx - 5, quay.cz - 5)).toBeGreaterThan(6);
    expect(Math.hypot(far.cx - 5, far.cz - 5)).toBeGreaterThan(6);
    run(sim, 14.9);
    expect(fx(sim, 'bossTelegraph', 'curtain').length).toBe(0);
    run(sim, 0.2);
    // His hand goes up two seconds before it falls, and the cue says which bank: -1 is the Left.
    expect(fx(sim, 'bossTelegraph', 'curtain')[0]!.v).toBe(2);
    expect(fx(sim, 'fx', 'curtainCall')[0]!.v).toBe(-1);
    expect(parapet[0]!.disabledUntil).toBe(0);
    run(sim, 2);
    const down = fx(sim, 'fx', 'curtain')[0]!;
    expect([down.v, down.x2, down.z2]).toEqual([3, 6, -1]);
    expect(fx(sim, 'fx', 'curtained').length).toBe(3);
    for (const t of parapet) {
      expect(t.disabledKind).toBe('stun');
      expect(t.disabledUntil - sim.tick).toBeGreaterThan(sec(3.3));
      expect(t.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(3.5));
    }
    for (const t of [quay, far, right, island, afloat]) expect(t.disabledUntil).toBe(0);
    // A stopped tower does nothing; the barge beside him goes on shooting.
    run(sim, 0.6);
    const [stopped, free] = [parapet[0]!.dealt, afloat.dealt];
    run(sim, 2);
    expect(parapet[0]!.dealt).toBe(stopped);
    expect(afloat.dealt).toBeGreaterThan(free);
    run(sim, 1.5);
    expect(sim.tick).toBeGreaterThanOrEqual(parapet[0]!.disabledUntil);
    run(sim, 2);
    expect(parapet[0]!.dealt).toBeGreaterThan(stopped);
    // And again fifteen seconds after the first: 17 s, then 34 s.
    run(sim, 33.9 - 23.2);
    expect(fx(sim, 'fx', 'curtain').length).toBe(1);
    run(sim, 0.2);
    expect(fx(sim, 'fx', 'curtain').length).toBe(2);
  });

  test('on the Right Bank it is the Right Bank that goes dark', () => {
    const sim = sandbox('paris');
    const right = [build(sim, 'archer', 5, 10), build(sim, 'archer', 4, 12), build(sim, 'archer', 7, 11)];
    const left = build(sim, 'archer', 5, 4), island = build(sim, 'archer', 2, 8), afloat = build(sim, 'archer', 5, 9);
    const boss = spawn(sim, 'boss', 25);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    expect([boss.x, boss.z]).toEqual([5, 11]);
    run(sim, 17.1);
    expect(fx(sim, 'fx', 'curtainCall')[0]!.v).toBe(1);
    expect(fx(sim, 'fx', 'curtain')[0]!).toMatchObject({ v: 3, z2: 1 });
    for (const t of right) expect(t.disabledKind).toBe('stun');
    for (const t of [left, island, afloat]) expect(t.disabledUntil).toBe(0);
  });

  test('from a bridge there is nothing to hang it from: the cue is given, and the curtain comes down on nobody', () => {
    const sim = sandbox('paris');
    const towers = [build(sim, 'archer', 5, 4), build(sim, 'archer', 3, 4), build(sim, 'archer', 5, 10), build(sim, 'archer', 3, 7), build(sim, 'archer', 5, 7)];
    const boss = spawn(sim, 'boss', 20);
    boss.hp = boss.maxHp = 1e9;
    boss.baseSpeed = 0;
    // The middle of the old bridge, over the island's tip.
    expect([boss.x, boss.z, sim.map.onDeck(boss.route, boss.dist)]).toEqual([4, 7, true]);
    run(sim, 17.1);
    expect(fx(sim, 'fx', 'curtainCall')[0]!.v).toBe(0);
    expect(fx(sim, 'fx', 'curtain').length).toBe(0);
    expect(fx(sim, 'fx', 'curtainMissed')[0]!.v).toBe(0);
    expect(fx(sim, 'towerDisabled', 'stun').length).toBe(0);
    for (const t of towers) expect(t.disabledUntil).toBe(0);
    // He stood still for the cue all the same.
    expect(boss.haltUntil).toBeGreaterThan(sec(15));
  });

  test('a mask until half health: Arcane is halved and Physical bites, then the mask comes off and he comes on a quarter faster', () => {
    const sim = sandbox('paris');
    const boss = spawn(sim, 'boss', 9);
    const pace = sim.speedOf(boss);
    expect(sim.defenceOf(boss)).toBe('ward');
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(50);
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(150);
    boss.hp = boss.maxHp * 0.49;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'enrage').length).toBe(1);
    run(sim, 1);
    expect(sim.defenceOf(boss)).toBe('none');
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(100);
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(100);
    expect(sim.speedOf(boss)).toBeCloseTo(pace * 1.25);
  });

  test('understudies keep arriving while he lives: two Lead Hussars every 7 s', () => {
    const sim = sandbox('paris');
    const boss = spawn(sim, 'boss', 9);
    boss.baseSpeed = 0;
    run(sim, 6.9);
    expect(sim.enemies.filter((e) => e.kind === 'soldier').length).toBe(0);
    run(sim, 2);
    expect(sim.enemies.filter((e) => e.kind === 'soldier').length).toBe(2);
  });
});

describe('a whole stage', () => {
  test('the Competent bot, which builds only ashore, wins Easy and can win Medium', () => {
    const easy = runStage(makeConfig('paris', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('paris', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);

  test('a defence on both banks, on the island and afloat, placed by hand, clears every wave on Super Easy with both bosses down', () => {
    // (By this tier a winning defence on Easy is twice this size: the bots get there by spending all ten waves' coins.)
    const sim = sandbox('paris', 'superEasy', 4, { autoStart: true });
    // Ballista barges and fishing boats between the bridges, a water wheel and a lantern raft among them; on the
    // Left Bank the perches along the parapet; on the Right Bank the palace court and the lower quay.
    const afloat = [
      ...([[5, 6], [7, 6], [5, 9], [7, 9], [9, 7], [14, 7], [16, 7], [16, 13]] as const).map(([x, z]) => build(sim, 'archer', x, z, 4, 'alwaysOn')),
      ...([[7, 7], [5, 8], [14, 8]] as const).map(([x, z]) => build(sim, 'frost', x, z, 4, 'alwaysOn')),
      build(sim, 'tide', 9, 8, 4, 'alwaysOn'), build(sim, 'bell', 7, 8, 4, 'alwaysOn'),
    ];
    const ashore = [
      ...([[5, 4], [7, 4], [16, 4], [3, 4]] as const).map(([x, z]) => build(sim, 'storm', x, z, 4, 'alwaysOn')),
      ...([[9, 4], [10, 12], [14, 11]] as const).map(([x, z]) => build(sim, 'arcane', x, z, 4, 'alwaysOn')),
      ...([[12, 12], [5, 10], [7, 10], [17, 4]] as const).map(([x, z]) => build(sim, 'archer', x, z, 4, 'alwaysOn')),
      build(sim, 'catapult', 3, 1, 4, 'alwaysOn'), build(sim, 'sun', 5, 3, 4, 'alwaysOn'), build(sim, 'hourglass', 3, 7, 4, 'alwaysOn'),
      build(sim, 'crane', 7, 11, 4, 'alwaysOn'),
    ];
    expect(afloat.every((t) => t.water)).toBe(true);
    expect(ashore.some((t) => t.water)).toBe(false);
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 30 * 3600 && sim.phase !== 'victory' && sim.phase !== 'defeat'; i++) sim.step();
    expect(sim.phase).toBe('victory');
    expect(sim.stats.miniBossKills).toBe(1);
    expect(sim.stats.bossKills).toBe(1);
    // The river did come up over the quay towers and the curtain did fall, and the defence held all the same.
    // (On Super Easy the Balloon is down before its ballast is: it never gets its thirteen seconds.)
    expect(fx(sim, 'towerDisabled', 'tide').length).toBeGreaterThan(0);
    expect(fx(sim, 'fx', 'curtainCall').length).toBeGreaterThan(0);
  }, 120_000);

  test('the same seed gives the same city, and another seed another', () => {
    expect(pinnedRun('paris', 5, 9000)).toBe(pinnedRun('paris', 5, 9000));
    expect(pinnedRun('paris', 5, 9000)).not.toBe(pinnedRun('paris', 6, 9000));
  }, 60_000);
});
