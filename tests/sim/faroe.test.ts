import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { FOG, STACKS, faroe } from '../../src/data/worlds/faroe';
import { en } from '../../src/i18n/en';
import { fogLevel, fogLies, standsLow } from '../../src/sim/events/faroe';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import { sec } from '../../src/sim/types';
import { stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;

describe('The Faroe Islands map', () => {
  const map = new GameMap(faroe.map);
  const r = map.groundRoutes[0]!;

  test('the tenth world: tier 9, after Venice, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('faroe')).toBe(9);
    expect(WORLD_IDS[8]).toBe('venice');
    expect(WORLD_BALANCE.faroe.startCoins).toBeGreaterThan(WORLD_BALANCE.saintmichel.startCoins);
    expect(faroe.unlocks).toEqual([]);
  });

  test('the owner\'s limit: two bridges, three levels, one road that only ever climbs and crosses itself once', () => {
    const s = mapStats(map);
    expect(s.routes.landing).toBe(54);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(70);
    expect(wideRoad(map)).toEqual([]);
    // Three levels of ground, and one step of stair between the beach at the head of the sound and the shelf.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 2]);
    expect(land.filter((t) => t.y === 0.5).map((t) => [t.x, t.z, t.type])).toEqual([[12, 1, 'PATH']]);
    expect(map.monument.y).toBe(2);
    expect(Math.max(...land.map((t) => t.y))).toBe(map.monument.y);
    for (let i = 1; i < r.points.length; i++) {
      const d = r.points[i]!.y - r.points[i - 1]!.y;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(0.5);
    }
    // The road meets itself in exactly one place: it walks the strand under the stair-bridge, and comes back over
    // it on the deck a unit and three quarters above.
    const at = (x: number, z: number): number[] => r.points.flatMap((p, i) => (p.x === x && p.z === z ? [i] : []));
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length - 1);
    const [under, over] = at(10, 4);
    expect([r.deck[under!], r.deck[over!]]).toEqual([false, true]);
    expect(over! - under!).toBe(26);
    expect(r.points[over!]!.y - r.points[under!]!.y).toBeCloseTo(1.75, 6);
    // The stair-bridge climbs from the shelf to the headland over the sound and the strand; the plank bridge is
    // level, over the lip of the lake.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => [p.x, p.z, map.tile(p.x, p.z)!.type])).toEqual([[12, 4, 'WATER'], [11, 4, 'WATER'], [10, 4, 'PATH'], [5, 6, 'WATER'], [4, 6, 'WATER']]);
    expect(decks.map((p) => p.y)).toEqual([1.25, 1.5, 1.75, 2, 2]);
    // Fourteen turns between the landing and Her (decision 50; tests/sim/roads.test.ts holds the road to the bar).
    expect(faroe.map.routes.landing!.length - 2).toBe(14);
  });

  test('high ground is the prize: six tiles, all on the headland, each beside the road, and the best sees three passes', () => {
    const high = map.tiles.filter((t) => t.type === 'HIGH');
    expect(high.length).toBe(6);
    expect(mapStats(map).high).toBe(6);
    for (const t of high) {
      expect(t.y, `${t.x},${t.z}`).toBe(2);
      expect(r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 1.5), `${t.x},${t.z}`).toBe(true);
    }
    const reach = (x: number, z: number, range: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= range).length;
    // (8, 5) stands on the headland's corner: the strand at the foot of the cliff, the stair-bridge and the lip are
    // all in its reach.
    expect(map.tile(8, 5)!.type).toBe('HIGH');
    const top = reach(8, 5, 3.5 * 1.15);
    expect(top).toBeGreaterThanOrEqual(20);
    const seen = r.points.map((p, i) => ({ p, i })).filter(({ p }) => Math.hypot(p.x - 8, p.z - 5) <= 3.5 * 1.15);
    expect(seen.some(({ p }) => p.y === 0)).toBe(true);
    expect(seen.some(({ i }) => r.deck[i])).toBe(true);
    expect(seen.some(({ p }) => p.x === 7 && p.z === 6)).toBe(true);
    // In clear air the best of the cove sees nearly as much road as that; under the fog no low tile sees half of it.
    const low = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && t.y < FOG.ceiling);
    expect(Math.max(...low.map((t) => reach(t.x, t.z, 3.5)))).toBeGreaterThanOrEqual(top * 0.9);
    expect(Math.max(...low.map((t) => reach(t.x, t.z, 3.5 * FOG.rangeMul)))).toBeLessThanOrEqual(top / 2);
    // A weak spot too: the village's own shore sees a sixth of the best.
    expect(map.buildable(16, 9, 1)).toBe(true);
    expect(reach(16, 9, 3.5) * 6).toBeLessThanOrEqual(top);
  });

  test('low ground is never high: the cove, the strand and the village\'s shore are under the fog, the shelf and the headland are not', () => {
    const buildable = map.tiles.filter((t) => map.buildable(t.x, t.z, 1));
    const low = buildable.filter((t) => t.y < FOG.ceiling);
    expect(low.length).toBeGreaterThanOrEqual(20);
    // Well under half of the building ground is low, so the fog is a choice and not a tax.
    expect(low.length / buildable.length).toBeLessThan(0.45);
    expect(low.every((t) => t.type === 'BUILD')).toBe(true);
    expect(low.every((t) => t.y === 0)).toBe(true);
    // The road is under the fog from the landing to the steps at the head of the sound, a third of its length, and
    // never again.
    expect(r.points.map((p) => p.y < FOG.ceiling).lastIndexOf(true)).toBe(17);
    expect(r.points.map((p) => p.y < FOG.ceiling).indexOf(false)).toBe(18);
  });

  test('the four water forms have real places to float: the sound, the sea off the cove and the lake above the fog', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    for (const [x, z] of [[11, 3], [12, 5], [11, 6], [13, 6], [12, 9], [6, 12], [4, 8], [4, 10], [4, 4], [5, 4], [4, 5], [5, 5]] as const) expect(floats(x, z), `${x},${z}`).toBe(true);
    // The lake takes a Water wheel, and so does the sound.
    expect(map.floatable(4, 4, 2)).toBe(true);
    expect(map.floatable(11, 6, 2)).toBe(true);
    // Nothing floats under either bridge, at the foot of the falls or on a stack or skerry.
    expect(floats(11, 4) || floats(12, 4)).toBe(false);
    expect(floats(4, 6) || floats(5, 6)).toBe(false);
    expect(floats(5, 7)).toBe(false);
    for (const [x, z] of faroe.map.reefs ?? []) expect(floats(x, z)).toBe(false);
    expect(faroe.map.reefs).toEqual(expect.arrayContaining([[...STACKS.giant], [...STACKS.witch]]));
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = map.tiles.filter((t) => floats(t.x, t.z) && r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(30);
      // Four of them are on the lake, a unit and a half up and above the fog.
      expect(near.filter((t) => t.y === 1.5).length, id).toBe(4);
    }
  });

  test('the lake falls straight off the cliff into the ocean: two tiles of water a unit and a half above the sea in front of them', () => {
    for (const x of [4, 5]) {
      const lake = map.tile(x, 6)!, sea = map.tile(x, 7)!;
      expect([lake.type, lake.y]).toEqual(['WATER', 1.5]);
      expect([sea.type, sea.y]).toEqual(['WATER', 0]);
      expect(lake.y).toBeGreaterThanOrEqual(FOG.ceiling);
    }
    // Nothing is built between the falls and the camera: rocks, the road and the landing all the way down the diagonal.
    for (let k = 1; k <= 5; k++) expect(map.tile(4 + k, 7 + k)?.type ?? 'WATER', `${4 + k},${7 + k}`).not.toBe('BUILD');
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    // The fixed camera looks down the diagonal (1, 1, 1): a point `h` above a tile's ground is drawn where the
    // ground `h` tiles further back along the diagonal is. A tower is taken as a column 0.9 wide and 1.5 tall.
    const hides = (t: { x: number; z: number; y: number }, s: { x: number; y: number; z: number }): boolean => {
      // Whatever stands further back than the spot is behind it, not in front.
      if (t.x + t.z < s.x + s.z - 0.5) return false;
      for (let h = 0; h <= 1.5; h += 0.05) {
        const d = s.y - t.y - h;
        if (Math.abs(s.x - d - t.x) <= 0.45 && Math.abs(s.z - d - t.z) <= 0.45) return true;
      }
      return false;
    };
    const sites = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) || map.floatable(t.x, t.z, 1));
    for (const egg of faroe.eggs) {
      expect(egg.spots.length).toBeGreaterThanOrEqual(2);
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        expect(sites.filter((t) => hides(t, s)).map((t) => `${t.x},${t.z}`), `${egg.id} at ${s.x},${s.z}`).toEqual([]);
      }
    }
  });

  test('props keep off the road and off build ground, and a good few stand inside the islands', () => {
    let interior = 0;
    for (const it of faroe.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(t?.type);
      if (t?.type === 'SCENERY' && it.z >= 1 && it.z <= 12 && it.x > 2 && it.x < 22) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(10);
  });

  test('world rules and words: Tide shrugged off, Sun feared, the Sea Fog as the stage event, nothing left unnamed', () => {
    expect(faroe.shrugsOff).toBe('tide');
    expect(faroe.fears).toBe('sun');
    expect(faroe.stageEvent).toBe('seaFog');
    expect([faroe.miniBoss.id, faroe.boss.id]).toEqual(['nykur', 'stackGiant']);
    const sim = sandbox('faroe');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'tide', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['nykur', 'stackGiant', 'mistMane', 'lakeBolt', 'landslip', 'witchFog', 'seaFog']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { faroe: Record<string, unknown> }; enemy: { faroe: Record<string, string> }; egg: { faroe: Record<string, string> } };
    expect(Object.keys(words.enemy.faroe).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.faroe).sort()).toEqual(faroe.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.faroe)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her']));
    // The note tells the numbers the data holds.
    const note = (words.world.faroe.event as { note: string }).note;
    expect(note).toContain(`${FOG.lie} s in every ${FOG.clear + FOG.roll + FOG.lie}`);
    expect(note).toContain(`${Math.round((1 - FOG.rangeMul) * 100)}% less far`);
  });
});

describe('The Sea Fog (stage event)', () => {
  /** A sandbox in clear air with a tower in the cove, one on the shelf, one on high ground, one afloat on the sound and one on the lake. */
  const scene = () => {
    const sim = sandbox('faroe');
    const shore = build(sim, 'archer', 9, 9), shelf = build(sim, 'archer', 15, 5), high = build(sim, 'archer', 9, 5);
    const sound = build(sim, 'archer', 12, 5), lake = build(sim, 'archer', 4, 5), wheel = build(sim, 'tide', 11, 6);
    spawn(sim, 'soldier', 2).hp = 1e9;
    const all = [shore, shelf, high, sound, lake, wheel];
    return { sim, shore, shelf, high, sound, lake, wheel, clear: all.map((t) => sim.towerRange(t)), all };
  };

  test('a 4 s warning, then towers on the shore and afloat on the sea see 40% less far for 12 s; the shelf, the headland and the lake see as before', () => {
    const { sim, shore, shelf, high, sound, lake, wheel, clear, all } = scene();
    expect([sound.water, lake.water, wheel.water]).toEqual([true, true, true]);
    expect(all.map((t) => standsLow(sim, t))).toEqual([true, false, false, true, false, true]);
    expect(high.high).toBe(true);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    expect(fx(sim, 'stageEventWarn', 'seaFog')[0]!.v).toBe(FOG.roll);
    expect(fx(sim, 'fx', 'fogRoll').length).toBe(1);
    run(sim, FOG.roll - 0.1);
    // Still rolling in: nobody sees less yet.
    expect(fogLies(sim)).toBe(false);
    expect(fogLevel(sim)).toBeGreaterThan(0.9);
    expect(all.map((t) => sim.towerRange(t))).toEqual(clear);
    expect(fx(sim, 'stageEvent', 'seaFog').length).toBe(0);
    run(sim, 0.2);
    expect(fogLies(sim)).toBe(true);
    expect(fogLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'seaFog').length).toBe(1);
    expect(fx(sim, 'stageEvent', 'seaFog')[0]!.v).toBe(FOG.lie);
    expect(sim.towerRange(shore)).toBeCloseTo(clear[0]! * FOG.rangeMul, 9);
    expect(sim.towerRange(sound)).toBeCloseTo(clear[3]! * FOG.rangeMul, 9);
    expect(sim.towerRange(wheel)).toBeCloseTo(clear[5]! * FOG.rangeMul, 9);
    expect(sim.towerRange(shelf)).toBe(clear[1]);
    expect(sim.towerRange(high)).toBe(clear[2]);
    expect(sim.towerRange(lake)).toBe(clear[4]);
    // Nothing is switched off: the fog shortens sight and that is all.
    expect(all.every((t) => t.disabledUntil === 0)).toBe(true);
    expect(sim.events.some((e) => e.type === 'towerDisabled')).toBe(false);
    // A tower built into the fog is in it at once.
    const late = build(sim, 'archer', 9, 10);
    const full = sim.towerRange(late);
    run(sim, 0.1);
    expect(sim.towerRange(late)).toBeCloseTo(full * FOG.rangeMul, 9);
    run(sim, FOG.lie - 0.4);
    expect(fogLies(sim)).toBe(true);
    expect(sim.towerRange(shore)).toBeCloseTo(clear[0]! * FOG.rangeMul, 9);
    run(sim, 0.5);
    expect(fogLies(sim)).toBe(false);
    expect(fogLevel(sim)).toBe(0);
    expect([...all, late].map((t) => sim.towerRange(t))).toEqual([...clear, full]);
  });

  test('a bank on its way is not called twice; one that lies is held for a whole spell more', () => {
    const { sim, shore, clear } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(1);
    run(sim, 2 + 6);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(1);
    // Six seconds in it would have had six to go; now it has twelve.
    run(sim, FOG.lie - 0.5);
    expect(fogLies(sim)).toBe(true);
    expect(sim.towerRange(shore)).toBeCloseTo(clear[0]! * FOG.rangeMul, 9);
    run(sim, 1);
    expect(fogLies(sim)).toBe(false);
    expect(sim.towerRange(shore)).toBe(clear[0]);
  });

  test('it keeps time with the wave: clear for 18 s, in over 4, down for 12, from wave 2 on and never in wave 1', () => {
    const play = (wave: number, seconds: number) => {
      const sim = sandbox('faroe');
      sim.apply({ type: 'Dev', action: 'invulnerable' });
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      sim.apply({ type: 'StartWave' });
      run(sim, COUNTDOWN + seconds);
      return [fx(sim, 'stageEventWarn', 'seaFog').length, fx(sim, 'stageEvent', 'seaFog').length];
    };
    expect(play(1, 60)).toEqual([0, 0]);
    expect(play(2, FOG.clear - 0.1)).toEqual([0, 0]);
    expect(play(2, FOG.clear + 0.1)).toEqual([1, 0]);
    expect(play(2, FOG.clear + FOG.roll + 0.1)).toEqual([1, 1]);
    // And again one full turn of the weather later, as long as the wave lasts.
    const turn = FOG.clear + FOG.roll + FOG.lie;
    expect(turn).toBe(34);
    expect(play(9, turn + FOG.clear + FOG.roll + 0.1)).toEqual([2, 2]);
    expect(FOG.fromWave).toBe(2);
  });

  test('between waves the air is clear, and the same seed gives the same weather', () => {
    const sim = sandbox('faroe');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    const shore = build(sim, 'archer', 9, 9);
    const clear = sim.towerRange(shore);
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + FOG.clear + FOG.roll + 2);
    expect(fogLies(sim)).toBe(true);
    expect(sim.towerRange(shore)).toBeCloseTo(clear * FOG.rangeMul, 9);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(fogLevel(sim)).toBe(0);
    expect(sim.towerRange(shore)).toBe(clear);
    const play = (): string => {
      const s = sandbox('faroe', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 9, 9);
      build(s, 'storm', 15, 5);
      build(s, 'tide', 11, 6);
      s.apply({ type: 'StartWave' });
      run(s, 60);
      return s.hash();
    };
    expect(play()).toBe(play());
  });

  test('a shorter sight from something else is left alone while it lasts, and the fog takes over after it', () => {
    const { sim, shore, clear } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, FOG.roll + 1);
    shore.rangeMul = 0.3;
    shore.rangeMulUntil = sim.tick + sec(2);
    run(sim, 1);
    expect(sim.towerRange(shore)).toBeCloseTo(clear[0]! * 0.3, 9);
    run(sim, 1.2);
    expect(sim.towerRange(shore)).toBeCloseTo(clear[0]! * FOG.rangeMul, 9);
  });

  test('the fog stays at home: on another stage the event does nothing at all', () => {
    const sim = new Sim(
      { world: 'training', difficulty: 'medium', seed: 1, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false, autoStart: false, endless: false, practice: { roles: [], toughness: 'normal' } },
      { world: stageWorld('training'), devEnabled: true },
    );
    expect(sim.apply({ type: 'Practice', boss: 'stackGiant' })).toBe(true);
    const boss = sim.enemies.find((e) => e.boss)!;
    boss.hp = boss.maxHp * 0.5;
    run(sim, 20);
    expect(sim.events.some((e) => e.type === 'stageEventWarn' || e.type === 'stageEvent')).toBe(false);
    expect(fogLevel(sim)).toBe(0);
  });
});

describe('The Nykur', () => {
  test('every 12 s a mist 2.6 tiles wide hangs for 5 s: towers in it see 45% less far, and a tower on high ground looks over it', () => {
    const sim = sandbox('faroe');
    const flat = build(sim, 'archer', 6, 5), high = build(sim, 'archer', 8, 5), far = build(sim, 'archer', 15, 5);
    const boss = spawn(sim, 'miniBoss', 42);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    expect([boss.x, boss.z]).toEqual([7, 5]);
    expect([flat.high, high.high]).toEqual([false, true]);
    const clear = [flat, high, far].map((t) => sim.towerRange(t));
    run(sim, 11.9);
    expect(fx(sim, 'bossTelegraph', 'mistMane').length).toBe(0);
    run(sim, 0.2);
    // The wind-up is announced a full second before the mist.
    expect(fx(sim, 'bossTelegraph', 'mistMane').length).toBe(1);
    expect(sim.towerRange(flat)).toBe(clear[0]);
    run(sim, 1);
    expect(fx(sim, 'fx', 'mistMane').length).toBe(1);
    expect(fx(sim, 'fx', 'mistMane')[0]!.x2).toBe(2.6);
    expect(fx(sim, 'fx', 'misted').map((e) => e.id)).toEqual([flat.id]);
    expect(sim.zones.some((z) => z.kind === 'mist')).toBe(true);
    expect(sim.towerRange(flat)).toBeCloseTo(clear[0]! * 0.55, 9);
    expect(sim.towerRange(high)).toBe(clear[1]);
    expect(sim.towerRange(far)).toBe(clear[2]);
    run(sim, 4.8);
    expect(sim.towerRange(flat)).toBeCloseTo(clear[0]! * 0.55, 9);
    run(sim, 0.4);
    expect(sim.towerRange(flat)).toBe(clear[0]);
    // And again twelve seconds after the first.
    run(sim, 8);
    expect(fx(sim, 'fx', 'mistMane').length).toBe(2);
  });

  test('at half health it rears, then bolts five tiles past every slow; a stun as it rears stops it', () => {
    const sim = sandbox('faroe');
    const boss = spawn(sim, 'miniBoss', 14);
    boss.hp = boss.maxHp = 1e9;
    const speed = boss.baseSpeed;
    run(sim, 1);
    expect(fx(sim, 'bossTelegraph', 'lakeBolt').length).toBe(0);
    boss.hp = boss.maxHp * 0.49;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'lakeBolt').length).toBe(1);
    expect(sim.speedOf(boss)).toBe(0);
    run(sim, 1.2);
    expect(fx(sim, 'fx', 'lakeBolt').length).toBe(1);
    sim.applySlow(boss, 'test', 0.5, 10);
    expect(sim.speedOf(boss)).toBeCloseTo(speed * 3.5);
    const from = boss.dist;
    run(sim, 5 / (speed * 3.5) + 0.1);
    expect(boss.dist - from).toBeGreaterThan(4.6);
    expect(boss.dist - from).toBeLessThan(5.4);
    expect(sim.speedOf(boss)).toBeLessThan(speed);
    // Once only.
    boss.hp = boss.maxHp * 0.1;
    run(sim, 5);
    expect(fx(sim, 'bossTelegraph', 'lakeBolt').length).toBe(1);

    const again = sandbox('faroe');
    const other = spawn(again, 'miniBoss', 14);
    other.hp = other.maxHp * 0.49;
    run(again, 0.3);
    again.stun(other, 0.5);
    run(again, 3);
    expect(fx(again, 'bossAbility', 'cancel:lakeBolt').length).toBe(1);
    expect(fx(again, 'fx', 'lakeBolt').length).toBe(0);
  });
});

describe('The Giant and the Witch', () => {
  test('stone: armoured, and cannot be pushed back or swept away', () => {
    const sim = sandbox('faroe');
    const boss = spawn(sim, 'boss', 10);
    expect(faroe.boss.defence).toBe('armour');
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(10);
    sim.sweep(boss, null);
    expect(boss.dead).toBe(false);
  });

  test('Landslip every 12 s: he halts for the wind-up, then towers on high ground within 3.4 tiles are thrown down for 3.5 s and nobody else is', () => {
    const sim = sandbox('faroe');
    const near = build(sim, 'archer', 8, 5), lip = build(sim, 'archer', 9, 5), flat = build(sim, 'archer', 6, 5), away = build(sim, 'archer', 3, 3);
    const boss = spawn(sim, 'boss', 42);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    expect([boss.x, boss.z]).toEqual([7, 5]);
    expect([near.high, lip.high, flat.high, away.high]).toEqual([true, true, false, true]);
    run(sim, 12.1);
    expect(fx(sim, 'bossTelegraph', 'landslip').length).toBe(1);
    expect(boss.haltUntil).toBeGreaterThan(sim.tick);
    expect(fx(sim, 'fx', 'landslip').length).toBe(0);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'landslip').length).toBe(1);
    expect(fx(sim, 'fx', 'landslip')[0]!.x2).toBe(3.4);
    expect(fx(sim, 'fx', 'slipped').map((e) => e.id).sort()).toEqual([near.id, lip.id].sort());
    for (const t of [near, lip]) {
      expect(t.disabledKind).toBe('stun');
      expect(t.disabledUntil - sim.tick).toBeGreaterThan(sec(3.3));
      expect(t.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(3.5));
    }
    expect(flat.disabledUntil).toBe(0);
    expect(away.disabledUntil).toBe(0);
    run(sim, 3.6);
    expect(sim.tick).toBeGreaterThanOrEqual(near.disabledUntil);
  });

  test('at 70% and at 40% health the witch calls the fog in out of turn', () => {
    const sim = sandbox('faroe');
    const shore = build(sim, 'archer', 9, 9);
    const clear = sim.towerRange(shore);
    const boss = spawn(sim, 'boss', 30);
    boss.baseSpeed = 0;
    run(sim, 5);
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(0);
    boss.hp = boss.maxHp * 0.69;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'witchFog').length).toBe(1);
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(0);
    run(sim, 1.2);
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(1);
    run(sim, FOG.roll + 0.1);
    expect(fogLies(sim)).toBe(true);
    expect(sim.towerRange(shore)).toBeCloseTo(clear * FOG.rangeMul, 9);
    run(sim, FOG.lie + 1);
    expect(fogLies(sim)).toBe(false);
    boss.hp = boss.maxHp * 0.39;
    run(sim, 1.4);
    expect(fx(sim, 'bossTelegraph', 'witchFog').length).toBe(2);
    expect(fx(sim, 'stageEventWarn', 'seaFog').length).toBe(2);
    // Twice and no more.
    boss.hp = boss.maxHp * 0.1;
    run(sim, 20);
    expect(fx(sim, 'bossTelegraph', 'witchFog').length).toBe(2);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('faroe', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('faroe', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
