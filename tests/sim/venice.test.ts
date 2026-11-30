import { describe, expect, test } from 'vitest';
import { ROLES } from '../../src/data/types';
import { GONDOLA_LANES, venice } from '../../src/data/worlds/venice';
import { t as tr } from '../../src/i18n/en';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { sec } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';
import { pinnedRun } from './pins';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
const map = new GameMap(venice.map);
const route = map.groundRoutes[0]!;
const placeable = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) || map.floatable(t.x, t.z, 1));

describe('Venice map', () => {
  test('a walk through the city: 55 tiles, two bridges, two levels, and the road passes under the bridge it came over', () => {
    const s = mapStats(map);
    expect(s.routes.riva).toBe(55);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(1.5);
    expect(wideRoad(map)).toEqual([]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    // Two levels: the quays, and the north bank with the heads of both bridges. Between them are the stairs.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5]);
    // Only road stands at the two heights between: they are the landings of a stair and nothing else.
    for (const t of land.filter((l) => l.y === 0.5 || l.y === 1)) expect(t.type).toBe('PATH');
    // And off the north bank the only high ground is the three bridge heads.
    expect(land.filter((l) => l.y === 1.5 && l.z > 3).map((l) => [l.x, l.z])).toEqual([[8, 6], [14, 7], [14, 12]]);
    // The road climbs and descends half a unit at a time, and both decks are level.
    for (let i = 1; i < route.points.length; i++) expect(Math.abs(route.points[i]!.y - route.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.length).toBe(6);
    // Both decks are a unit and a half up. The high bridge crosses the Grand Canal and goes on over the quay beyond
    // it; the little bridge crosses the rio.
    for (const p of decks) expect(p.y).toBe(1.5);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'WATER', 'PATH', 'WATER', 'WATER']);
    // One tile is walked twice and no other: (14, 8), first on the deck and, fourteen tiles later, on the quay under it.
    const visits = new Map<string, number[]>();
    route.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    const twice = [...visits].filter(([, at]) => at.length > 1);
    expect(twice).toEqual([['14,8', [13, 27]]]);
    expect([route.deck[13], route.deck[27]]).toEqual([true, false]);
    expect(route.points[13]!.y - route.points[27]!.y).toBe(1.5);
    expect(route.points[0]).toMatchObject({ x: 6, z: 13 });
    expect(route.points[route.points.length - 1]).toMatchObject({ x: map.monument.x, z: map.monument.z });
    // The flyers cut every corner: their way is under half the length of the road.
    expect(map.routes.find((r) => r.air)!.length).toBeLessThan(route.length / 2);
  });

  test('dry ground is scarce and the water is wide: the best places to stand are afloat', () => {
    const s = mapStats(map);
    const float1 = map.tiles.filter((t) => map.floatable(t.x, t.z, 1));
    // Kanagawa has 95 build tiles and Greece 158.
    expect(s.build).toBeGreaterThanOrEqual(56);
    expect(s.build).toBeLessThanOrEqual(66);
    expect(s.high).toBeGreaterThanOrEqual(12);
    expect(float1.length).toBeGreaterThanOrEqual(s.build * 2);
    // Room for the two-tile towers: a few places ashore for a Catapult, many afloat for a Water wheel.
    const land2 = map.tiles.filter((t) => map.buildable(t.x, t.z, 2));
    expect(land2.length).toBeGreaterThanOrEqual(6);
    expect(land2.length).toBeLessThanOrEqual(9);
    expect(map.tiles.filter((t) => map.floatable(t.x, t.z, 2)).length).toBeGreaterThanOrEqual(40);
    // The road goes all the way round the boat basin and along both banks of the rio, so a hull there sees more of
    // it than any roof does.
    const reach = (x: number, z: number, r: number): number => route.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= r).length;
    const bestLand = Math.max(...map.tiles.filter((t) => map.buildable(t.x, t.z, 1)).map((t) => reach(t.x, t.z, 3.5)));
    const bestWater = Math.max(...float1.map((t) => reach(t.x, t.z, 3.5)));
    expect(bestWater).toBeGreaterThan(bestLand);
    // The basin, with room for a Water wheel; the rio between the two quays; and the Grand Canal by the high bridge,
    // where a barge reaches the stair, the deck and the quay under it.
    expect(reach(16, 6, 3.5)).toBeGreaterThanOrEqual(16);
    expect(map.floatable(16, 6, 2)).toBe(true);
    expect(map.floatable(16, 4, 1) && reach(16, 4, 3.5) >= 14).toBe(true);
    expect(map.floatable(9, 4, 2)).toBe(true);
    expect(map.floatable(12, 9, 1) && map.floatable(11, 11, 1)).toBe(true);
    expect(reach(12, 9, 5)).toBeGreaterThanOrEqual(24);
    // Weak places exist too: the far corner of the square sees a sixth of what the pocket inside the alley does.
    expect(map.buildable(16, 2, 1) && map.buildable(22, 2, 1)).toBe(true);
    expect(reach(16, 2, 3.5)).toBeGreaterThanOrEqual(reach(22, 2, 3.5) * 6);
  });

  test('nothing floats where a gondola passes, and no lane touches land or runs under a tile that could be built on', () => {
    expect(GONDOLA_LANES.length).toBe(3);
    for (const [x0, z0, x1, z1] of GONDOLA_LANES) {
      // Lanes are straight along a row or a column.
      expect(x0 === x1 || z0 === z1).toBe(true);
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 8);
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
        // A hull is a tile and a quarter long: its bow and stern are checked as well as its middle.
        for (const d of [-0.62, 0, 0.62]) {
          const tx = Math.round(x + (z0 === z1 ? d : 0)), tz = Math.round(z + (x0 === x1 ? d : 0));
          const tile = map.tile(tx, tz);
          expect(tile?.type, `${tx},${tz}`).toBe('WATER');
          expect(map.floatable(tx, tz, 1), `${tx},${tz}`).toBe(false);
        }
      }
    }
    // A gondola turns about on the spot at each end of its lane. Its bow then swings 0.62 out to either side, which
    // must stay clear of anything afloat on the next tile (a hull there is taken as 0.76 across).
    for (const [x0, z0, x1, z1] of GONDOLA_LANES)
      for (const [x, z] of [[x0, z0], [x1, z1]] as const)
        for (const tile of map.tiles.filter((t) => map.floatable(t.x, t.z, 1)))
          expect(Math.hypot(tile.x - x, tile.z - z) - 0.62, `turning at ${x},${z} beside ${tile.x},${tile.z}`).toBeGreaterThanOrEqual(0.38);
    // The second lane passes under the high bridge and nowhere else; the deck stands a unit and a half over the water.
    expect(map.bridgeOver(14, 10)?.style).toBe('high');
    expect(map.deckY(14, 10)).toBe(1.5);
  });

  test('props keep off the road and off build ground, and what stands in the water keeps its tile', () => {
    let afloat = 0, inside = 0;
    for (const it of venice.map.scenery.slice(4)) {
      const tile = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(tile?.type);
      if (tile!.type === 'WATER') {
        afloat++;
        expect(map.floatable(tile!.x, tile!.z, 1), `${it.type} at ${it.x},${it.z}`).toBe(false);
      } else if (it.z > 1.5) inside++;
    }
    expect(afloat).toBe(4);
    // Not all on the rim: lamps, stalls, the well, the campo's tree and the cargo stand inside the islands.
    expect(inside).toBeGreaterThanOrEqual(10);
    // The map-wide dressing is anchored on Her tile, so it claims no water.
    for (const it of venice.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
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
    for (const egg of venice.eggs) {
      expect(egg.spots.length).toBe(3);
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z))!;
        expect(under.type, `${egg.id} above ${s.x},${s.z}`).toBe('WATER');
        expect(map.floatable(under.x, under.z, 1), `${egg.id} above ${s.x},${s.z}`).toBe(false);
        expect(hidden(s), `${egg.id} at ${s.x},${s.z}`).toBeNull();
      }
    }
    // The model does bite: a spot low on the quay behind a build tile would be hidden.
    expect(hidden({ x: 7.2, y: 0.1, z: 7.2 })).not.toBeNull();
    // And so would the Grand Canal at the back of the landing island's quay, which is why no gondola is moored there.
    expect(hidden({ x: 6.3, y: 0.3, z: 11.2 })).not.toBeNull();
  });

  test('world rules: Sun shrugged off, Storm feared, no stage event, ten waves with both bosses, every string written', () => {
    expect(venice.shrugsOff).toBe('sun');
    expect(venice.fears).toBe('storm');
    expect(venice.stageEvent).toBeUndefined();
    expect(venice.unlocks).toEqual([]);
    expect(venice.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(venice.waves[9]!.groups[0]!.unit).toBe('boss');
    const sim = sandbox('venice');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(6);
    const keys = [
      'world.venice.name', 'world.venice.title', 'world.venice.blurb', 'world.venice.her', 'world.venice.path', 'world.venice.shrugsOff', 'world.venice.fears',
      ...[venice.miniBoss.id, venice.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.counter`]),
      ...ROLES.map((r) => `enemy.venice.${r}`), ...venice.eggs.flatMap((egg) => [`egg.${egg.id}.name`, `egg.${egg.id}.note`]),
      'ability.windUp.name', 'ability.acquaAlta.name', 'card.boss.ability.windUp', 'card.boss.ability.acquaAlta',
    ];
    for (const k of keys) expect(tr(k), k).not.toBe(k);
  });
});

describe('The Clockwork Columbine', () => {
  test('every 11 s she stops for 2 s to wind, takes half as much again while she does, then dashes for 3 s past every slow', () => {
    const sim = sandbox('venice');
    const boss = spawn(sim, 'miniBoss', 5);
    const pace = sim.speedOf(boss);
    expect(pace).toBeGreaterThan(0);
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(100);
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'windUp').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'windUp').length).toBe(1);
    expect(fx(sim, 'bossTelegraph', 'windUp')[0]!.v).toBe(2);
    // The winding: she stands still, and a blow counts for half as much again.
    const at = boss.dist;
    expect(sim.speedOf(boss)).toBe(0);
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(150);
    run(sim, 1.7);
    expect(boss.dist).toBe(at);
    expect(fx(sim, 'fx', 'windUp').length).toBe(0);
    expect(sim.damage(boss, 100, 'elemental', 'frost', null)).toBeCloseTo(150);
    run(sim, 0.3);
    // The spring lets go.
    expect(fx(sim, 'fx', 'windUp').length).toBe(1);
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(100);
    expect(sim.speedOf(boss)).toBeCloseTo(pace * 1.9);
    sim.applySlow(boss, 'test', 0.4, 10);
    expect(sim.speedOf(boss)).toBeCloseTo(pace * 1.9);
    const from = boss.dist;
    run(sim, 2.5);
    expect(boss.dist - from).toBeCloseTo(pace * 1.9 * 2.5, 1);
    run(sim, 0.7);
    // Wound down again, and the slow that was waiting takes hold.
    expect(sim.speedOf(boss)).toBeLessThan(pace);
    // And again eleven seconds after the dash began.
    run(sim, 8);
    expect(fx(sim, 'bossTelegraph', 'windUp').length).toBe(2);
  });

  test('a freeze in the winding does not cancel it: she is a machine, and the key keeps turning', () => {
    const sim = sandbox('venice');
    const boss = spawn(sim, 'miniBoss', 5);
    run(sim, 11.5);
    sim.freeze(boss, 1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'windUp').length).toBe(1);
  });
});

describe('Mezzanotte, the Midnight Striker', () => {
  test('High Water every 16 s: towers afloat within 5 tiles stop for 3 s, and towers ashore do not feel it', () => {
    const sim = sandbox('venice');
    // The boss stands on the middle island's south quay at (12, 8), just past the high bridge. A barge in the Grand
    // Canal beside him, a fishing boat in the rio, a lantern raft in the boat basin, a water wheel at the far end of
    // the rio (too far), and two towers on the quay.
    const barge = build(sim, 'archer', 12, 9), boat = build(sim, 'frost', 10, 5), raft = build(sim, 'bell', 15, 7);
    const far = build(sim, 'tide', 5, 4), ashore = build(sim, 'archer', 12, 7), storm = build(sim, 'storm', 10, 8);
    expect([barge, boat, raft, far].every((t) => t.water)).toBe(true);
    expect(ashore.water || storm.water).toBe(false);
    const boss = spawn(sim, 'boss', 29);
    boss.baseSpeed = 0;
    expect([boss.x, boss.z]).toEqual([12, 8]);
    run(sim, 15.9);
    expect(fx(sim, 'bossTelegraph', 'acquaAlta').length).toBe(0);
    run(sim, 0.2);
    // The hammer goes up a second and a half before it comes down.
    expect(fx(sim, 'bossTelegraph', 'acquaAlta').length).toBe(1);
    expect(fx(sim, 'bossTelegraph', 'acquaAlta')[0]!.v).toBe(1.5);
    expect(barge.disabledUntil).toBe(0);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'acquaAlta').length).toBe(1);
    expect(fx(sim, 'fx', 'acquaAlta')[0]!).toMatchObject({ v: 3, x2: 5 });
    expect(fx(sim, 'fx', 'tossed').length).toBe(3);
    for (const t of [barge, boat, raft]) {
      expect(t.disabledKind).toBe('tide');
      expect(t.disabledUntil - sim.tick).toBeGreaterThan(sec(2.8));
      expect(t.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(3));
    }
    for (const t of [far, ashore, storm]) expect(t.disabledUntil).toBe(0);
    // A stopped tower does nothing. Once the arrows already in the air have landed, the barge adds no damage though
    // he stands at its bow, while the Archer on the quay goes on shooting.
    run(sim, 0.6);
    const [afloat, dry] = [barge.dealt, ashore.dealt];
    run(sim, 2);
    expect(sim.tick).toBeLessThan(barge.disabledUntil);
    expect(barge.dealt).toBe(afloat);
    expect(ashore.dealt).toBeGreaterThan(dry);
    run(sim, 0.6);
    expect(sim.tick).toBeGreaterThanOrEqual(barge.disabledUntil);
    run(sim, 2);
    expect(barge.dealt).toBeGreaterThan(afloat);
    // And again sixteen seconds after the first blow.
    run(sim, 12.5);
    expect(fx(sim, 'fx', 'acquaAlta').length).toBe(2);
  });

  test('the water is the only thing it reaches: the same blow with nothing afloat stops nothing', () => {
    const sim = sandbox('venice');
    const towers = [build(sim, 'archer', 12, 7), build(sim, 'catapult', 7, 7), build(sim, 'bell', 10, 8)];
    const boss = spawn(sim, 'boss', 29);
    boss.baseSpeed = 0;
    run(sim, 18);
    expect(fx(sim, 'fx', 'acquaAlta')[0]!.v).toBe(0);
    expect(fx(sim, 'towerDisabled', 'tide').length).toBe(0);
    for (const t of towers) expect(t.disabledUntil).toBe(0);
  });

  test('bronze until half health: Physical is halved, then the Armour cracks and he comes on a quarter faster', () => {
    const sim = sandbox('venice');
    const boss = spawn(sim, 'boss', 9);
    const pace = sim.speedOf(boss);
    expect(sim.defenceOf(boss)).toBe('armour');
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(50);
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(150);
    boss.hp = boss.maxHp * 0.49;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'enrage').length).toBe(1);
    run(sim, 1);
    expect(sim.defenceOf(boss)).toBe('none');
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(100);
    expect(sim.speedOf(boss)).toBeCloseTo(pace * 1.25);
  });

  test('Canal Rats keep arriving while he lives: three every 6 s', () => {
    const sim = sandbox('venice');
    const boss = spawn(sim, 'boss', 9);
    boss.baseSpeed = 0;
    run(sim, 5.9);
    expect(sim.enemies.filter((e) => e.kind === 'runner').length).toBe(0);
    run(sim, 2);
    expect(sim.enemies.filter((e) => e.kind === 'runner').length).toBe(3);
  });
});

describe('a whole stage', () => {
  test('the Competent bot, which builds only ashore, wins Easy and Medium', () => {
    const easy = runStage(makeConfig('venice', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = runStage(makeConfig('venice', 'medium', 3), competentBot(3));
    expect([medium.won, medium.timedOut]).toEqual([true, false]);
    expect(medium.minutes).toBeGreaterThan(9);
    expect(medium.minutes).toBeLessThan(18);
  }, 120_000);

  test('a defence afloat and ashore, placed by hand, clears every wave on Easy with both bosses down', () => {
    const sim = sandbox('venice', 'easy', 4, { autoStart: true });
    // Ballista barges in both canals and the lagoon (the only water form that reaches the birds), fishing boats in
    // the rio and the Grand Canal, water wheels in the basin and the rio, a lantern raft among them, and the towers
    // that cannot float on the precious dry ground.
    const afloat = [
      ...([[12, 9], [16, 9], [11, 11], [13, 4], [17, 4], [9, 14], [15, 11], [19, 4]] as const).map(([x, z]) => build(sim, 'archer', x, z, 4, 'alwaysOn')),
      ...([[12, 4], [15, 9], [16, 4]] as const).map(([x, z]) => build(sim, 'frost', x, z, 4, 'alwaysOn')),
      build(sim, 'tide', 15, 6, 4, 'alwaysOn'), build(sim, 'tide', 9, 4, 4, 'alwaysOn'), build(sim, 'bell', 17, 6, 4, 'alwaysOn'),
    ];
    const ashore = [
      ...([[16, 2], [12, 7], [14, 2], [9, 3]] as const).map(([x, z]) => build(sim, 'storm', x, z, 4, 'alwaysOn')),
      ...([[12, 6], [19, 6], [16, 3]] as const).map(([x, z]) => build(sim, 'arcane', x, z, 4, 'alwaysOn')),
      build(sim, 'catapult', 7, 7, 4, 'alwaysOn'), build(sim, 'sun', 12, 2, 4, 'alwaysOn'), build(sim, 'hourglass', 10, 8, 4, 'alwaysOn'),
    ];
    expect(afloat.every((t) => t.water)).toBe(true);
    expect(ashore.some((t) => t.water)).toBe(false);
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 30 * 3600 && sim.phase !== 'victory' && sim.phase !== 'defeat'; i++) sim.step();
    expect(sim.phase).toBe('victory');
    expect(sim.stats.miniBossKills).toBe(1);
    expect(sim.stats.bossKills).toBe(1);
    // The Striker's high water did reach the boats, and the defence held all the same.
    expect(fx(sim, 'towerDisabled', 'tide').length).toBeGreaterThan(0);
  }, 120_000);

  test('the same seed gives the same city, and another seed another', () => {
    expect(pinnedRun('venice', 5, 9000)).toBe(pinnedRun('venice', 5, 9000));
    expect(pinnedRun('venice', 5, 9000)).not.toBe(pinnedRun('venice', 6, 9000));
  }, 60_000);
});
