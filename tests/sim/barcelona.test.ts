import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { PRACTICE } from '../../src/data/practice/rules';
import { stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWERS, TOWER_LIST, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { FIRERUN, barcelona } from '../../src/data/worlds/barcelona';
import { en } from '../../src/i18n/en';
import { fireRunBurning, fireRunState, onDiagonal, theFireRun, underSparks } from '../../src/sim/events/barcelona';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import { sec, type Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = FIRERUN.quiet + FIRERUN.warn + FIRERUN.burn;
/** Somebody who neither walks anywhere worth mentioning nor dies. */
const still = (...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = 0.001;
    e.hp = e.maxHp = 1e9;
  }
};
/** The share of its full health an enemy has lost. */
const lost = (e: Enemy): number => 1 - e.hp / e.maxHp;

describe('Barcelona map', () => {
  const map = new GameMap(barcelona.map);
  const r = map.groundRoutes[0]!;
  const passes = (x: number, z: number): number => {
    const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
    return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
  };
  const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;

  test('the second of the cities: tier 13, after Copenhagen, with its own balance row and no tower to unlock', () => {
    expect(WORLD_IDS.indexOf('barcelona')).toBe(13);
    expect(WORLD_IDS[12]).toBe('copenhagen');
    expect(WORLD_IDS[14]).toBe('paris');
    expect(WORLD_BALANCE.barcelona.bossHealth).toBeGreaterThan(0);
    expect(barcelona.unlocks).toEqual([]);
  });

  test("the owner's limit: one bridge, three levels, a road that only ever climbs and crosses itself once, on the viaduct", () => {
    const s = mapStats(map);
    expect(s.routes.rambla).toBe(56);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(wideRoad(map)).toEqual([]);
    // The city (0), the upper town (1.5), and the hill and Her podium (2); the two heights between are the steps of the ramp, and only road stands on them.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(land.filter((t) => t.y === 0.5 || t.y === 1).map((t) => `${t.x},${t.z},${t.type}`)).toEqual(['13,5,PATH', '14,5,PATH']);
    // Only the ramp's head stands at the upper town's height out in the city.
    expect(land.filter((t) => t.y >= 1.5 && t.z > 3).map((t) => `${t.x},${t.z}`)).toEqual(['15,5']);
    expect(map.monument).toMatchObject({ x: 17, z: 1, y: 2 });
    // Her podium is twelve tiles at the east end of the upper town, as high as the hill; nothing is built on it.
    const podium = land.filter((t) => t.y === 2 && t.x >= 16);
    expect(podium.length).toBe(12);
    expect(podium.every((t) => t.type === 'SCENERY' || t.type === 'PATH' || t.type === 'MONUMENT')).toBe(true);
    for (let i = 1; i < r.points.length; i++) {
      const d = r.points[i]!.y - r.points[i - 1]!.y;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(0.5);
    }
    // The road visits one tile twice and no other: (15, 3), first on the top road and then on the viaduct above it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, at]) => at.length > 1)).toEqual([['15,3', [26, 52]]]);
    expect([r.deck[26], r.deck[52]]).toEqual([false, true]);
    expect(r.points[52]!.y - r.points[26]!.y).toBe(1.5);
    // The viaduct: two deck tiles, over the yard under the wall and over the top road.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['SCENERY', 'PATH']);
    expect(r.points[0]).toMatchObject({ x: 20, z: 12 });
    expect(r.points[r.points.length - 1]).toMatchObject({ x: map.monument.x, z: map.monument.z });
    // The parakeets cut every corner: their way is about a third of the road.
    expect(map.routes.find((a) => a.air)!.length).toBeLessThan(r.length * 0.4);
  });

  test('not a big S: fourteen turns, round the frame of the grid and across it in steps, beside itself for most of its long top side', () => {
    const pts = barcelona.map.routes.rambla!;
    let turns = 0, longest = 0, runLen = 0, last = '';
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
      const dir = `${Math.sign(bx - ax)},${Math.sign(bz - az)}`;
      if (last && dir !== last) { turns++; runLen = 0; }
      runLen += Math.abs(bx - ax) + Math.abs(bz - az);
      longest = Math.max(longest, runLen);
      last = dir;
    }
    expect(turns).toBe(14);
    // The one long line is the top of the frame, which the Diagonal and the upper town's road run beside
    // (tests/sim/roads.test.ts holds it to the bar); nothing else is over seven.
    expect(longest).toBe(12);
    expect(pts.slice(4, 6)).toEqual([[19, 3], [7, 3]]);
    // La Rambla runs from the landing stage to the square, and the Gran Via comes back beside it two rows up.
    expect(r.points.slice(0, 8).every((p) => p.z === 12)).toBe(true);
    expect(r.points.slice(9, 16).every((p) => p.z === 10)).toBe(true);
    // The seafront has the beach on one hand all the way up.
    for (const p of r.points.slice(16, 22)) expect(map.tile(20, p.z)!.type === 'BUILD' || map.tile(20, p.z)!.type === 'SCENERY').toBe(true);
  });

  test('the Diagonal is twelve tiles of the road: from the foot of the west side, up seven steps and the ramp, to the head of the viaduct', () => {
    const street = r.points.slice(FIRERUN.from, FIRERUN.to + 1);
    expect([FIRERUN.from, FIRERUN.to]).toEqual([39, 50]);
    expect(street.map((p) => `${p.x},${p.z}`).join(' ')).toBe('7,8 8,8 9,8 9,7 10,7 11,7 11,6 12,6 13,6 13,5 14,5 15,5');
    // It goes up and to the east and never back: a staircase across the grid.
    for (let i = 1; i < street.length; i++) {
      expect(street[i]!.x - street[i - 1]!.x).toBeGreaterThanOrEqual(0);
      expect(street[i]!.z - street[i - 1]!.z).toBeLessThanOrEqual(0);
    }
    expect(street.slice(0, 9).every((p) => p.y === 0)).toBe(true);
    expect(street.slice(9).map((p) => p.y)).toEqual([0.5, 1, 1.5]);
    // None of it is the viaduct, which begins with the very next step.
    expect(r.deck.slice(FIRERUN.from, FIRERUN.to + 1).some(Boolean)).toBe(false);
    expect(r.deck[FIRERUN.to + 1]).toBe(true);
  });

  test('the sea: open water down the whole of the beach and across the harbour, the boats and the rocks keeping their own', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const water = map.tiles.filter((t) => t.type === 'WATER');
    const sites = water.filter((t) => floats(t.x, t.z));
    expect(water.length).toBe(52);
    expect(sites.length).toBe(46);
    // The boat the marchers came on, the two fishing boats, the rocks off the north end and the harbour buoy.
    for (const [x, z] of [[21, 12], [16, 14], [19, 14], [21, 1], [22, 2], [22, 13]] as const) expect(floats(x, z), `${x},${z}`).toBe(false);
    // Every hull sits level with whatever is on the camera's side of it.
    for (const t of sites) for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(map.tile(t.x + dx, t.z + dz)?.y ?? t.y, `${t.x},${t.z}`).toBe(t.y);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(19);
    }
    // Room off the beach for the one water form that needs two tiles by two, and a berth in the harbour mouth
    // that has the Rambla on one side and the Gran Via's end on the other.
    expect(map.floatable(21, 5, 2)).toBe(true);
    expect(floats(21, 10) && passes(21, 10) === 2).toBe(true);
  });

  test('strong ground and weak: the blocks between two streets see the march twice, the back of the hill hardly at all', () => {
    const s = mapStats(map);
    expect(s.build).toBe(82);
    expect(s.high).toBe(10);
    expect(map.tiles.filter((t) => map.buildable(t.x, t.z, 2)).length).toBe(10);
    // The six blocks between La Rambla and the Gran Via have a street on each side.
    for (let x = 14; x <= 19; x++) {
      expect(map.buildable(x, 11, 1), `${x},11`).toBe(true);
      expect(r.points.filter((p) => Math.abs(p.x - x) <= 1 && Math.abs(p.z - 11) === 1).length, `${x},11`).toBeGreaterThanOrEqual(4);
    }
    expect(reach(16, 11)).toBeGreaterThanOrEqual(15);
    // Two passes far apart for one place: under the wall by the viaduct, and in the crook of the Diagonal.
    const twice = map.tiles.filter((t) => (t.type === 'BUILD' || t.type === 'HIGH') && passes(t.x, t.z) >= 2);
    expect(twice.length).toBeGreaterThanOrEqual(11);
    expect(passes(12, 4)).toBe(2);
    expect(reach(12, 4)).toBeGreaterThanOrEqual(16);
    expect(passes(12, 8)).toBe(2);
    // The seven perches on the parapet all look down on the top road; the far corner of the hill sees next to nothing.
    for (let x = 7; x <= 13; x++) expect(map.tile(x, 2)!.type === 'HIGH' && reach(x, 2) >= 6, `${x},2`).toBe(true);
    expect(map.tile(5, 1)!.type).toBe('HIGH');
    expect(reach(5, 1)).toBeLessThanOrEqual(2);
    expect(reach(16, 11)).toBeGreaterThanOrEqual(reach(20, 4) * 2);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of barcelona.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        // The fixed camera looks down the diagonal: whatever stands one or two tiles nearer along it is drawn over the spot.
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road and off build ground, and what stands in the water keeps its tile', () => {
    let afloat = 0, inside = 0;
    for (const it of barcelona.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(t?.type);
      if (t!.type === 'WATER') {
        afloat++;
        expect(map.floatable(t!.x, t!.z, 1), `${it.type} at ${it.x},${it.z}`).toBe(false);
      } else if (it.z >= 4 && it.z <= 12) inside++;
    }
    expect(afloat).toBe(3);
    // Not all on the rim: the built-up blocks, the market, the fountain and the beach stand inside the city.
    expect(inside).toBeGreaterThanOrEqual(30);
    // No two props share a tile.
    const taken = barcelona.map.scenery.slice(4).map((it) => `${Math.round(it.x)},${Math.round(it.z)}`);
    expect(new Set(taken).size).toBe(taken.length);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of barcelona.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
  });

  test('world rules and words: Sun shrugged off, Tide feared, the Fire-Run as the stage event, nothing left unnamed', () => {
    expect(barcelona.shrugsOff).toBe('sun');
    expect(barcelona.fears).toBe('tide');
    expect(barcelona.stageEvent).toBe('theFireRun');
    expect([barcelona.miniBoss.id, barcelona.boss.id]).toEqual(['donBadall', 'trencadis']);
    const sim = sandbox('barcelona');
    const e = spawn(sim, 'soldier');
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'tide', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['donBadall', 'trencadis', 'yawn', 'porter', 'sparkBreath', 'emberHeart', 'fireRun', 'steadfast', 'theFireRun']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { barcelona: Record<string, unknown> }; enemy: { barcelona: Record<string, string> }; enemyCodex: { barcelona: Record<string, string> }; egg: { barcelona: Record<string, unknown> }; card: { boss: { ability: Record<string, string> } }; boss: Record<string, Record<string, string>> };
    expect(Object.keys(words.enemy.barcelona).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.enemyCodex.barcelona).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.barcelona).sort()).toEqual(barcelona.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.barcelona)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    for (const id of ['donBadall', 'trencadis']) expect(Object.keys(words.boss[id]!)).toEqual(expect.arrayContaining(['name', 'epithet', 'codex', 'counters', 'counter']));
    for (const a of [...barcelona.miniBoss.abilities, ...barcelona.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers, and the bosses' pages give theirs.
    const note = (words.world.barcelona.event as { note: string }).note;
    for (const n of [FIRERUN.burn, TURN, FIRERUN.warn, FIRERUN.singe * 100]) expect(note, String(n)).toContain(String(n));
    const yawn = barcelona.miniBoss.abilities[0]!, breath = barcelona.boss.abilities[0]!;
    for (const n of [yawn.every, yawn.telegraph, yawn.params.radius, yawn.params.doze, yawn.params.reach]) expect(words.boss.donBadall!.codex, String(n)).toContain(String(n));
    for (const n of [breath.every, barcelona.boss.abilities[1]!.params.mend10! * 100, 65, 35]) expect(words.boss.trencadis!.codex, String(n)).toContain(String(n));
    // Nothing sacred, and nobody real: the words name no saint, church or cross.
    expect(JSON.stringify([words.world.barcelona, words.boss.donBadall, words.boss.trencadis, words.enemy.barcelona, words.egg.barcelona])).not.toMatch(/\b(saint|church|cathedral|basilica|cross|angel|devil|holy|sacred)s?\b|Gaud/i);
  });
});

describe('The Fire-Run (stage event)', () => {
  /** A sandbox on a quiet street: a walker on the Diagonal, one on its ramp, one on the top road under the viaduct, one on the Rambla and one flying over. */
  const scene = () => {
    const sim = sandbox('barcelona');
    const onStreet = spawn(sim, 'soldier', 44), onRamp = spawn(sim, 'brute', 49), under = spawn(sim, 'soldier', 26), onRambla = spawn(sim, 'soldier', 3), over = spawn(sim, 'flyer', 9);
    still(onStreet, onRamp, under, onRambla, over);
    return { sim, onStreet, onRamp, under, onRambla, over };
  };

  test('called by hand: drums for 4 s, then everyone on the Diagonal is singed 2.5% a second for 9 s, and nobody else', () => {
    const { sim, onStreet, onRamp, under, onRambla, over } = scene();
    expect([onDiagonal(onStreet), onDiagonal(onRamp), onDiagonal(under), onDiagonal(onRambla), onDiagonal(over)]).toEqual([true, true, false, false, false]);
    expect([onStreet.x, onStreet.z, onRamp.x, onRamp.z, under.x, under.z]).toEqual([11, 7, 14, 5, 15, 3]);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'theFireRun');
    expect(warn.length).toBe(1);
    expect(warn[0]!.v).toBe(FIRERUN.warn);
    // It is announced from the middle of the Diagonal.
    expect([warn[0]!.x, warn[0]!.z]).toEqual([11, 7]);
    run(sim, FIRERUN.warn - 0.1);
    // Still gathering: the wheels are up but nothing burns yet.
    expect(fireRunBurning(sim)).toBe(false);
    expect(fireRunState(sim).level).toBeGreaterThan(0.9);
    expect(lost(onStreet)).toBe(0);
    expect(fx(sim, 'stageEvent', 'theFireRun').length).toBe(0);
    run(sim, 0.2);
    expect(fireRunBurning(sim)).toBe(true);
    expect(fx(sim, 'stageEvent', 'theFireRun').length).toBe(1);
    expect([underSparks(sim, onStreet), underSparks(sim, onRamp), underSparks(sim, under), underSparks(sim, onRambla), underSparks(sim, over)]).toEqual([true, true, false, false, false]);
    run(sim, 4);
    expect(lost(onStreet)).toBeCloseTo(FIRERUN.singe * 4.1, 2);
    expect(lost(onRamp)).toBeCloseTo(FIRERUN.singe * 4.1, 2);
    expect([lost(under), lost(onRambla), lost(over)]).toEqual([0, 0, 0]);
    run(sim, FIRERUN.burn - 4);
    expect(fireRunBurning(sim)).toBe(false);
    expect(fireRunState(sim)).toEqual({ level: 0, burning: false });
    // Nine seconds of it, and then no more.
    expect(lost(onStreet)).toBeCloseTo(FIRERUN.singe * FIRERUN.burn, 2);
    run(sim, 3);
    expect(lost(onStreet)).toBeCloseTo(FIRERUN.singe * FIRERUN.burn, 2);
  });

  test('under the sparks a Physical shot is lost and any other lands; out of them an arrow lands as it always did', () => {
    const shots = (tower: 'archer' | 'storm', lit: boolean): { hits: number; parried: number } => {
      const sim = sandbox('barcelona');
      const t = build(sim, tower, 10, 8);
      const walker = spawn(sim, 'soldier', 44);
      still(walker);
      expect(Math.hypot(walker.x - t.cx, walker.z - t.cz)).toBeLessThan(2);
      if (lit) {
        sim.apply({ type: 'Dev', action: 'stageEvent' });
        run(sim, FIRERUN.warn + 0.5);
      }
      sim.drainEvents();
      run(sim, 6);
      return { hits: sim.events.filter((e) => e.type === 'hit' && e.id === walker.id).length, parried: fx(sim, 'fx', 'parry').length };
    };
    const dark = shots('archer', false), lit = shots('archer', true), storm = shots('storm', true);
    expect(dark.hits).toBeGreaterThanOrEqual(5);
    expect(dark.parried).toBe(0);
    expect(lit.hits).toBe(0);
    expect(lit.parried).toBeGreaterThanOrEqual(5);
    expect(storm.hits).toBeGreaterThanOrEqual(3);
    expect(storm.parried).toBe(0);
  });

  test('the sparks can finish what the towers began, and whoever they finish is paid for', () => {
    const sim = sandbox('barcelona');
    const weak = spawn(sim, 'soldier', 42);
    weak.baseSpeed = 0.001;
    weak.hp = weak.maxHp * 0.02;
    const kills = sim.stats.kills, coins = sim.coins;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, FIRERUN.warn + 0.5);
    expect(weak.dead).toBe(false);
    run(sim, 0.6);
    expect(weak.dead).toBe(true);
    expect(sim.stats.kills).toBe(kills + 1);
    expect(sim.coins).toBeGreaterThan(coins);
  });

  test('one that is gathering is not called twice; one that is burning burns for a whole run more', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(1);
    run(sim, 2 + 6);
    expect(fireRunBurning(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(1);
    // Six seconds in with three to go, and now nine more from here.
    run(sim, FIRERUN.burn - 0.5);
    expect(fireRunBurning(sim)).toBe(true);
    run(sim, 1);
    expect(fireRunBurning(sim)).toBe(false);
  });

  /** A real wave with one walker on the Diagonal who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('barcelona');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 44);
    still(walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'theFireRun').length, fx(sim, 'stageEvent', 'theFireRun').length];

  test('it keeps time with the wave: quiet for 17 s, drums for 4, sparks for 9, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, FIRERUN.quiet - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, FIRERUN.quiet + 0.2).sim)).toEqual([1, 0]);
    const first = wave(2, FIRERUN.quiet + FIRERUN.warn + 0.2);
    expect(count(first.sim)).toEqual([1, 1]);
    expect(underSparks(first.sim, first.walker)).toBe(true);
    const second = wave(6, TURN + FIRERUN.quiet + FIRERUN.warn + 1);
    expect(count(second.sim)).toEqual([2, 2]);
    expect(fireRunBurning(second.sim)).toBe(true);
    expect(TURN).toBe(30);
    expect(FIRERUN.fromWave).toBe(2);
  });

  test('between waves there is no fire, the same seed gives the same evening, and nowhere else has a Diagonal to call it down', () => {
    const sim = sandbox('barcelona');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + FIRERUN.quiet + FIRERUN.warn + 2);
    expect(fireRunBurning(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(fireRunState(sim).level).toBe(0);
    const play = (): string => {
      const s = sandbox('barcelona', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 10, 8);
      build(s, 'storm', 12, 8);
      build(s, 'tide', 16, 6);
      s.apply({ type: 'StartWave' });
      run(s, 70);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    theFireRun.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.fireFrom).toBeUndefined();
  });
});

describe('Don Badall, the Yawning Giant', () => {
  /** The giant standing on the Rambla at (17, 12), and whatever towers the test wants round him. */
  const scene = (...at: [number, number][]) => {
    const sim = sandbox('barcelona');
    const towers = at.map(([x, z]) => build(sim, 'archer', x, z));
    const boss = spawn(sim, 'miniBoss', 3);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, towers, boss };
  };
  const dozing = (sim: Sim): number[] => sim.towers.map((t) => (sim.tick < t.disabledUntil && t.disabledKind === 'silence' ? Math.round((t.disabledUntil - sim.tick) / 6) / 10 : 0));

  test('The Yawn every 11 s: he stops for 2 s, the nearest tower dozes 4.5 s, and it jumps three times, a second shorter each time', () => {
    // A is beside him; B, C and D each stand within 2.5 tiles of the one before; E would be a fourth jump; F is in
    // his reach but nobody is near enough to pass it on.
    const { sim, towers, boss } = scene([17, 11], [15, 11], [14, 13], [13, 13], [12, 12], [19, 13]);
    expect([boss.x, boss.z]).toEqual([17, 12]);
    expect(barcelona.miniBoss.abilities[0]).toMatchObject({ type: 'yawn', every: 11, telegraph: 2, params: { halt: 1, radius: 3.5, doze: 4.5, reach: 2.5, jumps: 3, fade: 1 } });
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'yawn').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'yawn').length).toBe(1);
    expect(boss.haltUntil).toBeGreaterThan(sim.tick);
    expect(dozing(sim)).toEqual([0, 0, 0, 0, 0, 0]);
    run(sim, 2);
    expect(dozing(sim)).toEqual([4.4, 3.4, 2.4, 1.4, 0, 0]);
    const yawns = fx(sim, 'fx', 'yawn');
    expect(yawns.map((e) => [e.id, e.v])).toEqual([[towers[0]!.id, 4.5], [towers[1]!.id, 3.5], [towers[2]!.id, 2.5], [towers[3]!.id, 1.5]]);
    // Each is drawn from where it came from to the tower that caught it: the giant, then tower to tower.
    expect([yawns[0]!.x, yawns[0]!.z, yawns[0]!.x2, yawns[0]!.z2]).toEqual([17, 12, 17, 11]);
    expect([yawns[1]!.x, yawns[1]!.z, yawns[1]!.x2, yawns[1]!.z2]).toEqual([17, 11, 15, 11]);
    // A dozing tower does not shoot; they wake in the order the yawn weakened.
    run(sim, 1.5);
    expect(dozing(sim)).toEqual([2.9, 1.9, 0.9, 0, 0, 0]);
    run(sim, 3);
    expect(dozing(sim)).toEqual([0, 0, 0, 0, 0, 0]);
    // Eleven seconds after that yawn he stops for the next, and two seconds later it lands.
    run(sim, 11 - 4.5 - 0.2);
    expect(fx(sim, 'bossTelegraph', 'yawn').length).toBe(1);
    run(sim, 0.4);
    expect(fx(sim, 'bossTelegraph', 'yawn').length).toBe(2);
    expect(fx(sim, 'fx', 'yawn').length).toBe(4);
    run(sim, 2);
    expect(fx(sim, 'fx', 'yawn').length).toBe(8);
  });

  test('a tap wakes a dozing tower, and a yawn cannot jump a gap', () => {
    const { sim, towers } = scene([17, 11], [15, 11]);
    run(sim, 13.1);
    expect(dozing(sim)).toEqual([4.4, 3.4]);
    expect(sim.apply({ type: 'TapTower', id: towers[0]!.id })).toBe(true);
    expect(dozing(sim)).toEqual([0, 3.4]);
    expect(fx(sim, 'towerFreed', '').length).toBe(1);
    // Three tiles apart: the first dozes and the second never hears of it.
    const apart = scene([17, 11], [14, 11]);
    run(apart.sim, 13.1);
    expect(dozing(apart.sim)).toEqual([4.4, 0]);
    // Nobody within his reach: he yawns at nothing.
    const far = scene([13, 13]);
    run(far.sim, 13.1);
    expect(fx(far.sim, 'bossAbility', 'yawn').length).toBe(1);
    expect(dozing(far.sim)).toEqual([0]);
  });

  test('his porter leans into every shove; and when the giant comes down, the porter runs for it', () => {
    const { sim, boss } = scene();
    expect(barcelona.miniBoss).toMatchObject({ defence: 'none', immuneKnockback: true, immuneFrost: false });
    const at = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(at);
    // A rewind takes him back for one tick, and he is where he had got to again.
    boss.baseSpeed = 1;
    run(sim, 4);
    const got = boss.dist;
    expect(got).toBeGreaterThan(at + 2);
    sim.rewindTo(boss, 3);
    expect(boss.dist).toBeLessThan(got);
    run(sim, 1 / 60);
    expect(boss.dist).toBeGreaterThanOrEqual(got);
    boss.baseSpeed = 0;
    const here = boss.dist;
    const plain = sim.spawnEnemy('runner', 0, 0);
    const kills = sim.stats.kills;
    sim.kill(boss, null);
    expect(boss.dead).toBe(true);
    expect(sim.stats.miniBossKills).toBe(1);
    const porters = sim.enemies.filter((e) => !e.dead && e.c.porter);
    expect(porters.length).toBe(1);
    const p = porters[0]!;
    expect(p.kind).toBe('runner');
    expect(p.dist).toBe(here);
    expect(p.maxHp).toBeCloseTo(1e7 * 0.07);
    expect(p.hp).toBe(p.maxHp);
    expect(p.baseSpeed).toBeCloseTo(plain.baseSpeed * 1.6);
    expect([p.bounty, p.lifeCost]).toEqual([0, plain.lifeCost]);
    expect(fx(sim, 'fx', 'porter').length).toBe(1);
    // He is an ordinary Runner in every other way: he dies like one, and nobody else gets out from under the giant.
    sim.kill(p, null);
    expect(sim.stats.kills).toBe(kills + 2);
    expect(sim.enemies.filter((e) => !e.dead && e.c.porter).length).toBe(0);
  });
});

describe('Trencadís, the Mosaic Drac', () => {
  const scene = (dist = 5) => {
    const sim = sandbox('barcelona');
    const boss = spawn(sim, 'boss', dist);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, boss };
  };
  const patches = (sim: Sim) => sim.zones.filter((z) => z.kind === 'sparks' && sim.tick < z.until);

  test('armoured and never set back, by a shove or by a rewind, but a freeze still holds him', () => {
    const { sim, boss } = scene();
    expect(barcelona.boss).toMatchObject({ defence: 'armour', immuneKnockback: true, immuneFrost: false });
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(5);
    boss.baseSpeed = 1;
    run(sim, 4);
    const got = boss.dist;
    expect(got).toBeGreaterThan(7);
    sim.rewindTo(boss, 3);
    expect(boss.dist).toBeLessThan(got);
    run(sim, 1 / 60);
    expect(boss.dist).toBeGreaterThanOrEqual(got);
    sim.freeze(boss, 4);
    expect(sim.speedOf(boss)).toBe(0);
  });

  test('Spark Breath every 15 s: after 1.5 s of warning sparks burn for 5 s on the road 2.5 tiles ahead, and hide and singe whoever walks there', () => {
    const { sim, boss } = scene();
    const ahead = spawn(sim, 'soldier', 7.5), behind = spawn(sim, 'soldier', 2);
    still(ahead, behind);
    expect(barcelona.boss.abilities[0]).toMatchObject({ type: 'sparkBreath', every: 15, telegraph: 1.5, params: { ahead: 2.5, radius: 1.5, duration: 5 } });
    run(sim, 14.9);
    expect(fx(sim, 'bossTelegraph', 'sparkBreath').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'sparkBreath').length).toBe(1);
    expect(patches(sim).length).toBe(0);
    run(sim, 1.5);
    const [patch] = patches(sim);
    expect(patch).toBeDefined();
    // Up the road, not up the map: he stands at (15, 12) on the Rambla, and the patch is round the corner at its head.
    expect([boss.x, boss.z, patch!.x, patch!.z, patch!.r]).toEqual([15, 12, 13, 11.5, 1.5]);
    expect(fx(sim, 'fx', 'sparkBreath').map((e) => [e.id, e.v, e.x2, e.z2])).toEqual([[boss.id, 5, 13, 11.5]]);
    expect([underSparks(sim, ahead), underSparks(sim, behind), underSparks(sim, boss)]).toEqual([true, false, false]);
    run(sim, 2);
    expect(lost(ahead)).toBeCloseTo(FIRERUN.singe * 2.1, 2);
    expect(ahead.parryUntil).toBeGreaterThan(sim.tick);
    expect(lost(behind)).toBe(0);
    expect(behind.parryUntil).toBeLessThanOrEqual(sim.tick);
    // Five seconds and it is out.
    run(sim, 3.2);
    expect(patches(sim).length).toBe(0);
    expect(lost(ahead)).toBeCloseTo(FIRERUN.singe * 5, 2);
    expect(sec(15)).toBe(900);
  });

  test('Ember Heart: in his own sparks, and under the fire-run, he is not singed but mended, 6% for every ten seconds, never past full', () => {
    const { sim, boss } = scene();
    boss.hp = boss.maxHp * 0.5;
    run(sim, 16.6);
    expect(boss.hp).toBe(boss.maxHp * 0.5);
    // He walks into the patch.
    boss.dist = 7;
    sim.map.posAt(boss.route, boss.dist, boss);
    expect(underSparks(sim, boss)).toBe(true);
    run(sim, 4);
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.5 + 0.006 * 4, 3);
    expect(boss.parryUntil).toBeGreaterThan(sim.tick);
    // On the Diagonal while the fire-run burns, the same; a soldier beside him burns as soldiers do.
    const run2 = scene(44);
    const soldier = spawn(run2.sim, 'soldier', 44);
    still(soldier);
    run2.boss.hp = run2.boss.maxHp * 0.995;
    run2.sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(run2.sim, FIRERUN.warn + 5);
    expect(run2.boss.hp).toBe(run2.boss.maxHp);
    expect(lost(soldier)).toBeCloseTo(FIRERUN.singe * 5, 2);
  });

  test('at 65% and 35% health he calls the fire-run down the Diagonal out of turn, twice and no more', () => {
    const { sim, boss } = scene();
    const walker = spawn(sim, 'soldier', 44);
    still(walker);
    run(sim, 3);
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(0);
    boss.hp = boss.maxHp * 0.64;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'fireRun').length).toBe(1);
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(0);
    run(sim, 1.2);
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(1);
    run(sim, FIRERUN.warn + 0.1);
    expect(underSparks(sim, walker)).toBe(true);
    run(sim, FIRERUN.burn + 1);
    expect(fireRunBurning(sim)).toBe(false);
    boss.hp = boss.maxHp * 0.34;
    run(sim, 1.4);
    expect(fx(sim, 'bossTelegraph', 'fireRun').length).toBe(2);
    expect(fx(sim, 'stageEventWarn', 'theFireRun').length).toBe(2);
    boss.hp = boss.maxHp * 0.05;
    run(sim, FIRERUN.warn + FIRERUN.burn + 6);
    expect(fx(sim, 'bossTelegraph', 'fireRun').length).toBe(2);
  });

  test('in the Training Ground he leaves the fire-run at home, and his breath still burns', () => {
    const b = practiceBoss('trencadis')!;
    expect(b.missing).toEqual(['fireRun']);
    expect(b.def.abilities.map((a) => a.type)).toEqual(['sparkBreath', 'emberHeart', 'steadfast']);
    expect(practiceBoss('donBadall')!.missing).toEqual([]);
    const sim = new Sim(
      { world: 'training', difficulty: PRACTICE.difficulty, seed: 7, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false, autoStart: false, endless: false, practice: { roles: [], toughness: 'normal' } },
      { world: stageWorld('training') },
    );
    expect(sim.apply({ type: 'Practice', boss: 'trencadis' })).toBe(true);
    const boss = sim.enemies.find((e) => e.boss)!;
    run(sim, 3.1);
    boss.baseSpeed = 0;
    run(sim, 15 + 1.5 - 3);
    const [patch] = patches(sim);
    expect(patch).toBeDefined();
    const walker = sim.spawnEnemy('soldier', boss.route, boss.dist + 2.5);
    still(walker);
    run(sim, 2);
    expect(lost(walker)).toBeCloseTo(FIRERUN.singe * 2, 2);
    expect(walker.parryUntil).toBeGreaterThan(sim.tick);
    expect(sim.events.filter((e) => e.type === 'stageEventWarn').length).toBe(0);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('barcelona', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('barcelona', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
