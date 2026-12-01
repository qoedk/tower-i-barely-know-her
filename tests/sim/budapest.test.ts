import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { STATUS } from '../../src/data/economy';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { STEAM, budapest } from '../../src/data/worlds/budapest';
import { en } from '../../src/i18n/en';
import { cartPace, isStatue, straightAhead } from '../../src/sim/abilities/budapest';
import { bathSteam, onStretch, steamLevel, steamLies } from '../../src/sim/events/budapest';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = STEAM.calm + STEAM.warn + STEAM.hang;
/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};

/** The two Pest bridgeheads with the steps down from each; and Her: her own tile, her wings and her stair. */
const HEADS = ['13,2', '13,3', '14,3', '15,11', '15,12', '16,12'];
const HERS = ['16,6', '16,7', '16,8', '16,9', '17,7', '17,8', '17,9'];

describe('Budapest map', () => {
  const map = new GameMap(budapest.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => budapest.map.scenery.filter((s) => s.type === type);

  test('the seventeenth world: tier 16, after Vienna and before Milan, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('budapest')).toBe(16);
    expect([WORLD_IDS[15], WORLD_IDS[17]]).toEqual(['vienna', 'milan']);
    expect(WORLD_BALANCE.budapest).not.toEqual(WORLD_BALANCE.atlantis);
    expect(budapest.unlocks).toEqual([]);
  });

  test("the owner's limit: two bridges, three levels with the hillside's terrace between, one road, one tile wide", () => {
    const s = mapStats(map);
    expect(s.routes.park).toBe(77);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(2.5);
    expect(s.build).toBeGreaterThanOrEqual(120);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 16]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    // Pest is flat: east of the river the only ground off the level is the two bridgeheads with their steps, and Her.
    expect(land.filter((t) => t.x >= 13 && t.y > 0).map((t) => `${t.x},${t.z}`).sort()).toEqual([...HEADS, ...HERS].sort());
    // Buda rises from the bank to the hilltop, and every row of it is the same.
    for (const t of land.filter((o) => o.x <= 9)) expect(t.y, `${t.x},${t.z}`).toBe([2.5, 2.5, 2.5, 2.5, 2, 2, 2, 2, 1.5, 1.5][t.x]);
    // The monument is on the highest ground: she stands exactly as high as the hilltop across the river, on her own
    // middle block, with a wing either side and the great stair climbing her front from the square in five flights.
    expect(map.monument.y).toBe(2.5);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    expect([map.tile(16, 6)!.y, map.tile(16, 8)!.y]).toEqual([1.5, 1.5]);
    expect(r.points.slice(-6).map((p) => `${p.x},${p.z}:${p.y}`)).toEqual(['15,9:0', '16,9:0.5', '17,9:1', '17,8:1.5', '17,7:2', '16,7:2.5']);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
  });

  test('the ground only ever falls towards the camera, so nothing stands in front of the road but the two bridgeheads, their steps, and Her', () => {
    const heads = new Set([...HEADS, ...HERS]);
    for (const t of map.tiles) {
      if (t.type === 'VOID' || heads.has(`${t.x},${t.z}`)) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const n = map.tile(t.x + dx, t.z + dz);
        if (!n || n.type === 'VOID' || heads.has(`${n.x},${n.z}`)) continue;
        expect(n.y, `${n.x},${n.z} stands above ${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
      }
    }
  });

  test('the road is not a big S: twenty-eight turns, no straight over seven tiles, and it goes under its own bridge', () => {
    // (tests/sim/roads.test.ts holds the road to the bar; these are its own figures.)
    const corners = budapest.map.routes.park!;
    expect(corners.length - 2).toBe(28);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(77);
    // The road visits one tile twice and no other: (13, 11), first on the Chain Bridge and then on the quay beneath it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, where]) => where.length > 1)).toEqual([['13,11', [46, 68]]]);
    expect([r.deck[46], r.deck[68]]).toEqual([true, false]);
    expect(r.points[46]!.y - r.points[68]!.y).toBe(1.5);
    // Margaret Bridge is three tiles of deck over the river; the Chain Bridge five, over the river, the quay and the tram.
    const decks = r.points.map((p, i) => (r.deck[i] ? `${i}:${map.tile(p.x, p.z)!.type}` : '')).filter(Boolean);
    expect(decks).toEqual(['14:WATER', '15:WATER', '16:WATER', '43:WATER', '44:WATER', '45:WATER', '46:PATH', '47:SCENERY']);
    // The two staircases: up the hill from Margaret Bridge to the top, and down again to the Chain Bridge.
    const climb = r.points.slice(17, 29).map((p) => p.y), descent = r.points.slice(30, 43).map((p) => p.y);
    for (let i = 1; i < climb.length; i++) expect(climb[i]!).toBeGreaterThanOrEqual(climb[i - 1]!);
    for (let i = 1; i < descent.length; i++) expect(descent[i]!).toBeLessThanOrEqual(descent[i - 1]!);
    expect([climb[0], climb.at(-1), descent[0], descent.at(-1)]).toEqual([1.5, 2.5, 2.5, 1.5]);
  });

  test('it is the city: the river down the middle, Buda and its hill to the west, flat Pest to the east, Her on the quay between the bridges', () => {
    // The Danube: three tiles wide, the whole depth of the board, with the tip of the island at its northern end.
    for (let z = 0; z < map.depth; z++) for (const x of [10, 11, 12]) expect(map.tile(x, z)!.type, `${x},${z}`).toBe(x === 11 && z < 2 ? (z ? 'BUILD' : 'SCENERY') : 'WATER');
    expect([find('island')[0]!.x, find('island')[0]!.z]).toEqual([11, 0]);
    // Margaret Bridge in the north, by the island; the Chain Bridge in the south; Her on the Pest bank between them.
    expect(budapest.map.bridges!.map((b) => [b.style, b.from[1]])).toEqual([['margaret', 2], ['chain', 11]]);
    expect([map.monument.x, map.monument.z]).toEqual([16, 7]);
    expect(map.monument.z).toBeGreaterThan(2);
    expect(map.monument.z).toBeLessThan(11);
    // She has a wing either side of her, build ground and the tram between her and the water, and her stair at her door.
    expect([map.tile(16, 6)!.type, map.tile(16, 8)!.type, map.tile(13, 7)!.type, map.tile(14, 7)!.type, map.tile(17, 7)!.type]).toEqual(['SCENERY', 'SCENERY', 'BUILD', 'SCENERY', 'PATH']);
    expect(at(r.points.length - 2)).toBe('17,7');
    // The hilltop: the Bastion over the northern stair, the castle over the southern, the funicular below the castle
    // by the Chain Bridge's Buda end.
    const [bastion] = find('bastion'), [castle] = find('castle'), [funicular] = find('funicular');
    expect([map.tile(3, 1)!.y, map.tile(1, 11)!.y]).toEqual([2.5, 2.5]);
    expect(bastion!.z).toBeLessThan(3);
    expect(castle!.z).toBeGreaterThan(9);
    expect(funicular!.z).toBe(12);
    // In at the park gate, in Pest's north-east corner, past the bath-house and its pool.
    expect(at(0)).toBe('23,5');
    const [baths] = find('baths');
    expect(baths!.x).toBeGreaterThan(19);
    expect(baths!.z).toBeLessThan(2);
    for (const z of [3, 4]) for (const x of [20, 21, 22]) expect(map.tile(x, z)!.type).toBe('WATER');
    // The tram's rails run down the quay, one column, crossed by the road where it turns in to the square.
    for (let z = 4; z <= 14; z++) expect(map.tile(14, z)!.type, `14,${z}`).toBe(z === 9 ? 'PATH' : 'SCENERY');
    // Seven turrets is the art's business; the data's is that nothing here is a flag or a name.
    expect(budapest.map.scenery.map((s) => s.type).join(' ')).not.toMatch(/flag\b|cross|saint/i);
  });

  test('water for the four water forms: the river above, between and below the bridges, and the pool', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const sites = map.tiles.filter((t) => t.type === 'WATER' && floats(t.x, t.z));
    expect(sites.length).toBe(43);
    expect(sites.filter((t) => t.x > 15).length).toBe(6);
    // Nothing floats under a bridge, on the landing stage, on the gulls' piles or where the river boat lies.
    for (const [x, z] of [[10, 2], [11, 2], [12, 2], [10, 11], [11, 11], [12, 11], [12, 1], [10, 7], [12, 15]] as const) expect(floats(x, z), `${x},${z}`).toBe(false);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(24);
    }
    // The river and the pool each take the one water form that needs two tiles by two.
    expect([map.floatable(10, 4, 2), map.floatable(20, 3, 2)]).toEqual([true, true]);
    // Every hull sits level with whatever bank is on the camera's side of it, or below it. The one exception is the
    // tile beside the lowest step of Margaret Bridge's head, and that step is a unit high and a corner away.
    const hidden = sites.filter((t) => ([[1, 0], [0, 1]] as const).some(([dx, dz]) => (map.tile(t.x + dx, t.z + dz)?.y ?? 0) > t.y));
    expect(hidden.map((t) => `${t.x},${t.z}`)).toEqual(['12,3']);
  });

  test('strong ground and weak: the quay under the Chain Bridge and the square see the road twice, and the corners see little', () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    // Two passes for one place: stretches of the road at least twelve tiles apart along it, both within reach.
    const passes = (x: number, z: number): number => {
      const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
      return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
    };
    for (const [x, z] of [[17, 5], [19, 6], [15, 10], [17, 11], [18, 10], [18, 7]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(passes(x, z), `${x},${z}`).toBeGreaterThanOrEqual(2);
    }
    const twice = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && passes(t.x, t.z) >= 2).length;
    expect(twice).toBeGreaterThanOrEqual(12);
    // Afloat between the bridges a tower has the hillside stair on one bank and the quay on the other.
    expect(passes(12, 9)).toBeGreaterThanOrEqual(2);
    expect(reach(17, 11)).toBeGreaterThanOrEqual(reach(22, 14) + 6);
    expect(reach(23, 14)).toBeLessThanOrEqual(4);
    // Every high tile overlooks a good stretch of the road.
    const high = map.tiles.filter((t) => t.type === 'HIGH');
    expect(high.map((t) => `${t.x},${t.z}`).sort()).toEqual(['2,6', '3,3', '5,6', '6,10', '7,7', '8,1']);
    expect(Math.min(...high.map((t) => reach(t.x, t.z)))).toBeGreaterThanOrEqual(7);
  });

  test('the stretch the steam lies on: seven tiles from the park gate round two sides of the pool and on to the boulevard', () => {
    const stretch = r.points.slice(STEAM.from, STEAM.to + 1);
    expect(stretch.map((p) => `${p.x},${p.z}`)).toEqual(['21,5', '20,5', '19,5', '19,4', '19,3', '18,3', '17,3']);
    // The first five have the pool beside them.
    for (const p of stretch.slice(0, 5)) expect(map.tiles.some((t) => t.type === 'WATER' && t.x > 15 && Math.max(Math.abs(t.x - p.x), Math.abs(t.z - p.z)) === 1), `${p.x},${p.z}`).toBe(true);
    // It is level ground, well short of the first bridge, and build tiles overlook all of it.
    expect(stretch.every((p) => p.y === 0)).toBe(true);
    expect(STEAM.to).toBeLessThan(12);
    for (const p of stretch) expect(map.tiles.some((t) => map.buildable(t.x, t.z, 1) && Math.hypot(t.x - p.x, t.z - p.z) <= 2), `${p.x},${p.z}`).toBe(true);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    expect(budapest.eggs.map((e) => e.spots.length)).toEqual([3, 2, 3]);
    for (const egg of budapest.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        expect(Math.abs((under?.y ?? 0) - s.y), `${egg.id} at ${s.x},${s.z} stands on its ground`).toBeLessThanOrEqual(0.2);
        // The fixed camera looks down the diagonal: whatever stands one or two tiles nearer along it is drawn over the spot.
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road and off build ground, only what floats lies in the water, and a good few stand inside the city', () => {
    let interior = 0;
    for (const it of budapest.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe(it.type === 'landing' || it.type === 'riverboat' ? 'WATER' : 'SCENERY');
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 21) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(20);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of budapest.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    // Pest is in front of everything: nothing tall is set down east of the quay and south of the boulevard but Her.
    const tall = ['house', 'baths', 'castle', 'bastion', 'villa'];
    for (const it of budapest.map.scenery) if (tall.includes(it.type)) expect(it.x <= 9 || it.z <= 1.5, `${it.type} at ${it.x},${it.z}`).toBe(true);
  });

  test('world rules and words: Frost shrugged off, Storm feared, the steam as the stage event, nothing left unnamed', () => {
    expect(budapest.shrugsOff).toBe('frost');
    expect(budapest.fears).toBe('storm');
    expect(budapest.stageEvent).toBe('bathSteam');
    expect([budapest.miniBoss.id, budapest.boss.id]).toEqual(['paprikaCart', 'bridgeLion']);
    const sim = sandbox('budapest');
    const e = spawn(sim, 'soldier', 30);
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['paprikaCart', 'bridgeLion', 'runaway', 'statue', 'plinth', 'bathSteam']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { budapest: Record<string, unknown> }; enemy: { budapest: Record<string, string> }; egg: { budapest: Record<string, unknown> }; card: { boss: { ability: Record<string, string> } }; track: Record<string, string>; ui: { stageEvent: Record<string, string> } };
    expect(Object.keys(words.enemy.budapest).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.budapest).sort()).toEqual(budapest.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.budapest)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['budapest-calm']).toBe(words.world.budapest.title);
    expect(words.ui.stageEvent.bathSteam).toBeTruthy();
    for (const a of [...budapest.miniBoss.abilities, ...budapest.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers.
    const note = (words.world.budapest.event as { note: string }).note;
    for (const n of [STEAM.hang, TURN, STEAM.warn, Math.round(STEAM.slow * 100), STEAM.damp, `wave ${STEAM.fromWave}`]) expect(note, String(n)).toContain(String(n));
    expect(STEAM.taken).toBe(0.5);
    expect(note).toContain('half the harm');
    // Nobody real is named, and nothing that is anybody's flag or faith.
    expect(JSON.stringify([words.world.budapest, words.egg.budapest, words.enemy.budapest])).not.toMatch(/saint|angel|church|flag/i);
  });
});

describe('Steam from the Baths (stage event)', () => {
  /**
   * A sandbox in clear air: one walker in the middle of the stretch, one just short of its end, one far down the
   * road, a raven overhead and the mini-boss walking with the first.
   */
  const scene = () => {
    const sim = sandbox('budapest');
    const inside = spawn(sim, 'soldier', 4), leaving = spawn(sim, 'runner', STEAM.to), far = spawn(sim, 'soldier', 30);
    const raven = spawn(sim, 'flyer', 4), cart = spawn(sim, 'miniBoss', 4);
    pace(0.05, inside, far, raven);
    pace(0.1, leaving);
    pace(0.05, cart);
    return { sim, inside, leaving, far, raven, cart };
  };
  const hurt = (sim: Sim, e: Enemy): number => sim.damage(e, 10, 'arcane', undefined, null);

  test('called by hand: 4 s of hissing, then whoever is on foot on the stretch takes half the harm and walks 30% slower', () => {
    const { sim, inside, far, raven, cart } = scene();
    const clear = [hurt(sim, inside), hurt(sim, far), hurt(sim, raven), hurt(sim, cart)];
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'bathSteam');
    expect(warn.length).toBe(1);
    expect(warn[0]!.v).toBe(STEAM.warn);
    // The warning is given at the middle of the stretch, by the pool's corner.
    expect([warn[0]!.x, warn[0]!.z]).toEqual([19, 4]);
    run(sim, STEAM.warn - 0.1);
    // The vents are hissing but the air is still clear.
    expect(steamLies(sim)).toBe(false);
    expect(steamLevel(sim)).toBeGreaterThan(0.9);
    expect(hurt(sim, inside)).toBeCloseTo(clear[0]!);
    expect(sim.speedOf(inside)).toBeCloseTo(0.05);
    expect(fx(sim, 'stageEvent', 'bathSteam').length).toBe(0);
    run(sim, 0.3);
    expect(steamLies(sim)).toBe(true);
    expect(steamLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'bathSteam').length).toBe(1);
    expect(onStretch(inside)).toBe(true);
    expect(hurt(sim, inside)).toBeCloseTo(clear[0]! * STEAM.taken);
    expect(sim.speedOf(inside)).toBeCloseTo(0.05 * (1 - STEAM.slow));
    // Nobody else is in it: the one far down the road, the raven over it, and the cart, which has a title.
    expect([onStretch(far), onStretch(raven), onStretch(cart)]).toEqual([false, false, false]);
    expect(hurt(sim, far)).toBeCloseTo(clear[1]!);
    expect(hurt(sim, raven)).toBeCloseTo(clear[2]!);
    expect(hurt(sim, cart)).toBeCloseTo(clear[3]!);
    expect(sim.speedOf(far)).toBeCloseTo(0.05);
    expect(sim.speedOf(raven)).toBeCloseTo(0.05);
  });

  test('whoever walks out of it comes out damp: Soaked for 5 s, which Storm likes, and no longer hidden', () => {
    const { sim, inside, leaving } = scene();
    const dry = sim.damage(leaving, 10, 'elemental', 'storm', null);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, STEAM.warn + 0.2);
    expect(onStretch(leaving)).toBe(true);
    expect(leaving.soakedUntil).toBeLessThanOrEqual(sim.tick);
    expect(sim.damage(leaving, 10, 'elemental', 'storm', null)).toBeCloseTo(dry * STEAM.taken);
    // Half a tile from the end of it, at seven tenths of his pace: two seconds more and he is out.
    run(sim, 2);
    expect(onStretch(leaving)).toBe(false);
    expect(leaving.soakedUntil).toBeGreaterThan(sim.tick);
    expect(sim.damage(leaving, 10, 'elemental', 'storm', null)).toBeCloseTo(dry * STATUS.soakedStorm);
    expect(sim.speedOf(leaving)).toBeCloseTo(0.1);
    run(sim, STEAM.damp);
    expect(leaving.soakedUntil).toBeLessThanOrEqual(sim.tick);
    // The one still inside is dry for as long as he is hidden.
    expect(inside.soakedUntil).toBeLessThanOrEqual(sim.tick);
  });

  test('it lies for 10 s and lifts: everybody it was hiding is seen again, damp, and it is said once with how many they were', () => {
    const { sim, inside } = scene();
    const second = spawn(sim, 'brute', 6);
    pace(0.05, second);
    const clear = hurt(sim, inside);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, STEAM.warn + STEAM.hang - 0.2);
    expect(steamLies(sim)).toBe(true);
    expect(hurt(sim, inside)).toBeCloseTo(clear * STEAM.taken);
    expect(fx(sim, 'fx', 'steamLift').length).toBe(0);
    // It thins over its last two seconds, for the eye; the rule holds to the end.
    expect(steamLevel(sim)).toBeLessThan(0.2);
    run(sim, 0.4);
    expect(steamLies(sim)).toBe(false);
    expect(steamLevel(sim)).toBe(0);
    expect(hurt(sim, inside)).toBeCloseTo(clear);
    expect(sim.speedOf(inside)).toBeCloseTo(0.05);
    expect(inside.soakedUntil).toBeGreaterThan(sim.tick);
    expect(second.soakedUntil).toBeGreaterThan(sim.tick);
    const lift = fx(sim, 'fx', 'steamLift');
    expect(lift.length).toBe(1);
    expect([lift[0]!.v, lift[0]!.x, lift[0]!.z]).toEqual([2, 19, 4]);
  });

  test('one that is on its way is not called twice; one that is lying hangs a whole turn more', () => {
    const { sim, inside } = scene();
    const clear = hurt(sim, inside);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'bathSteam').length).toBe(1);
    run(sim, 2 + 6);
    expect(steamLies(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'bathSteam').length).toBe(1);
    // Six seconds in with four to go, and now ten more from here.
    run(sim, STEAM.hang - 0.5);
    expect(steamLies(sim)).toBe(true);
    expect(hurt(sim, inside)).toBeCloseTo(clear * STEAM.taken);
    run(sim, 1);
    expect(steamLies(sim)).toBe(false);
    expect(hurt(sim, inside)).toBeCloseTo(clear);
  });

  test('a better cover is left alone, and the steam does not stack with itself', () => {
    const { sim, inside } = scene();
    const clear = hurt(sim, inside);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, STEAM.warn + 1);
    inside.wardMul = 0.2;
    inside.wardUntil = sim.tick + 120;
    run(sim, 0.5);
    expect(hurt(sim, inside)).toBeCloseTo(clear * 0.2);
    run(sim, 2);
    expect(hurt(sim, inside)).toBeCloseTo(clear * STEAM.taken);
  });

  /** A real wave with one walker on the stretch who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('budapest');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 4);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'bathSteam').length, fx(sim, 'stageEvent', 'bathSteam').length];

  test('it keeps time with the wave: clear for 18 s, hissing for 4, steam for 10, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, STEAM.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, STEAM.calm + 0.2).sim)).toEqual([1, 0]);
    const lying = wave(2, STEAM.calm + STEAM.warn + 0.5);
    expect(count(lying.sim)).toEqual([1, 1]);
    expect(lying.sim.speedOf(lying.walker)).toBeCloseTo(0.001 * (1 - STEAM.slow));
    // And again a turn later.
    const again = wave(4, TURN + STEAM.calm + STEAM.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(steamLies(again.sim)).toBe(true);
    expect(TURN).toBe(32);
    expect(STEAM.fromWave).toBe(2);
  });

  test('between waves the air is clear, the same seed gives the same weather, and nowhere else has a bath-house', () => {
    const sim = sandbox('budapest');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + STEAM.calm + STEAM.warn + 2);
    expect(steamLies(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(steamLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('budapest', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 18, 4);
      build(s, 'storm', 20, 6);
      build(s, 'tide', 21, 3);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    bathSteam.trigger!(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.steamFrom).toBeUndefined();
  });
});

describe('The Runaway Paprika Cart', () => {
  const run1 = budapest.miniBoss.abilities[0]!;
  /** The cart set down at a corner of the road, at a pace of one tile a second before anything is added. */
  const scene = (dist: number) => {
    const sim = sandbox('budapest');
    const cart = spawn(sim, 'miniBoss', dist);
    cart.baseSpeed = 1;
    cart.hp = cart.maxHp = 1e7;
    return { sim, cart };
  };

  test('nobody is holding it: no defence, it can be frozen and shoved, and its one ability has no wind-up', () => {
    expect([budapest.miniBoss.defence, budapest.miniBoss.immuneFrost, budapest.miniBoss.immuneKnockback]).toEqual(['none', false, false]);
    expect([run1.type, run1.telegraph, run1.params.gain, run1.params.most, run1.params.ahead]).toEqual(['runaway', 0, 0.2, 2.2, 5]);
  });

  test('on a straight it gains a fifth of its pace for every tile, up to ×2.2', () => {
    // The south quay: seven tiles west from (20, 15) to (13, 15).
    const { sim, cart } = scene(57);
    expect([cart.x, cart.z]).toEqual([20, 15]);
    expect(straightAhead(sim, cart, 57)).toBe(7);
    run(sim, 0.05);
    expect(sim.speedOf(cart)).toBeCloseTo(1, 1);
    // It is told as it turns on to five tiles of straight or more.
    const told = fx(sim, 'bossTelegraph', 'runaway');
    expect(told.length).toBe(1);
    expect(told[0]!.x2).toBe(7);
    while (cart.dist < 59) sim.step();
    expect(sim.speedOf(cart)).toBeCloseTo(1 + 0.2 * (cart.dist - 57), 1);
    expect(cartPace(sim, cart)).toBeGreaterThan(1.35);
    while (cart.dist < 63.6) sim.step();
    expect(sim.speedOf(cart)).toBeCloseTo(2.2);
    expect(cartPace(sim, cart)).toBeCloseTo(2.2);
    // Dust at its wheels while it is going at half as fast again or more.
    expect(fx(sim, 'fx', 'cartDust').length).toBeGreaterThan(0);
  });

  test('a corner costs it all of that, and a short leg gives little back', () => {
    const { sim, cart } = scene(57);
    while (cart.dist < 64.1) sim.step();
    // Round the corner on to the quay northward: a walk again, and it is said how far it had run.
    expect(sim.speedOf(cart)).toBeLessThan(1.1);
    const corner = fx(sim, 'fx', 'cartCorner');
    expect(corner.length).toBe(1);
    expect(corner[0]!.v).toBeGreaterThan(6.5);
    // The hillside stair is two tiles to a leg: it never gets going there.
    const hill = scene(19);
    let fastest = 0;
    while (hill.cart.dist < 41) {
      hill.sim.step();
      fastest = Math.max(fastest, hill.sim.speedOf(hill.cart));
    }
    expect(fastest).toBeLessThanOrEqual(1 + 0.2 * 2 + 0.05);
    expect(fx(hill.sim, 'bossTelegraph', 'runaway').length).toBe(0);
    expect(fx(hill.sim, 'fx', 'cartCorner').length).toBe(0);
  });

  test('anything that stops it dead sends it back to a walk; a slow only slows it; a shove shortens its run', () => {
    const { sim, cart } = scene(57);
    while (cart.dist < 61) sim.step();
    expect(sim.speedOf(cart)).toBeCloseTo(1.8, 1);
    sim.applySlow(cart, 'test', 0.5, 1);
    expect(sim.speedOf(cart)).toBeCloseTo(0.9, 1);
    run(sim, 1.1);
    sim.freeze(cart, 1, undefined, true);
    expect(sim.speedOf(cart)).toBe(0);
    run(sim, 1.1);
    expect(sim.speedOf(cart)).toBeLessThan(1.15);
    // And it starts again from where it stood.
    const from = cart.dist;
    while (cart.dist < from + 1) sim.step();
    expect(sim.speedOf(cart)).toBeGreaterThan(1.15);
    expect(sim.speedOf(cart)).toBeLessThan(1.4);
    // Shoved back past where it started, it starts from there.
    const shoved = scene(57);
    while (shoved.cart.dist < 60) shoved.sim.step();
    shoved.sim.knockback(shoved.cart, 4, false, true);
    expect(shoved.cart.dist).toBeLessThan(57);
    run(shoved.sim, 0.05);
    expect(shoved.sim.speedOf(shoved.cart)).toBeLessThan(1.15);
  });

  test('the long straights are the bridges, the boulevard and the quays: six warnings in a crossing of the city, none on the hill', () => {
    const { sim, cart } = scene(0);
    cart.haltUntil = 0;
    const told: number[] = [];
    let seen = 0;
    for (let i = 0; i < 60 * 200 && cart.dist < 76.5 && !cart.dead; i++) {
      sim.step();
      const all = fx(sim, 'bossTelegraph', 'runaway');
      if (all.length > seen) told.push(Math.floor(cart.dist));
      seen = all.length;
    }
    expect(told).toEqual([6, 13, 42, 49, 57, 64]);
    expect(told.every((d) => d < 17 || d > 41)).toBe(true);
  });

  test('it visits the Training Ground with its ability', () => {
    const visiting = practiceBoss('paprikaCart')!;
    expect(visiting.missing).toEqual([]);
    expect(visiting.def.abilities.map((a) => a.type)).toEqual(['runaway']);
    expect(visiting.home).toBe('budapest');
  });
});

describe('The Lion of the Chain Bridge', () => {
  const scene = (dist = 30) => {
    const sim = sandbox('budapest');
    const boss = spawn(sim, 'boss', dist);
    boss.baseSpeed = 0.5;
    boss.hp = boss.maxHp = 1e7;
    return { sim, boss };
  };
  const ability = (type: string) => budapest.boss.abilities.find((a) => a.type === type)!;
  const hurt = (sim: Sim, e: Enemy): number => sim.damage(e, 10, 'arcane', undefined, null);

  test('armoured, and no shove moves him', () => {
    const { sim, boss } = scene();
    expect([budapest.boss.defence, budapest.boss.immuneKnockback, budapest.boss.immuneFrost]).toEqual(['armour', true, false]);
    expect(sim.damage(boss, 10, 'physical', undefined, null)).toBeCloseTo(5);
    run(sim, 2);
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('Stone Again: frozen or stunned he is a statue and takes a quarter of the harm; a slow is not a stop', () => {
    const { sim, boss } = scene();
    expect(ability('statue').params.taken).toBe(0.25);
    run(sim, 0.5);
    const walking = hurt(sim, boss);
    expect(isStatue(sim, boss)).toBe(false);
    sim.applySlow(boss, 'test', 0.6, 2);
    run(sim, 0.5);
    // (He resists some of any slow; what is left of it is still not a stop.)
    expect(sim.speedOf(boss)).toBeGreaterThan(0);
    expect(sim.speedOf(boss)).toBeLessThan(0.5);
    expect(isStatue(sim, boss)).toBe(false);
    expect(hurt(sim, boss)).toBeCloseTo(walking);
    sim.freeze(boss, 2, undefined, true);
    run(sim, 0.1);
    expect(isStatue(sim, boss)).toBe(true);
    expect(hurt(sim, boss)).toBeCloseTo(walking * 0.25);
    expect(fx(sim, 'fx', 'statue').length).toBe(1);
    // (This world shrugs off Frost, so two seconds of it is a little over one.)
    run(sim, 0.9);
    expect(hurt(sim, boss)).toBeCloseTo(walking * 0.25);
    // Said once for each time he stops, not once a tick.
    expect(fx(sim, 'fx', 'statue').length).toBe(1);
    run(sim, 0.6);
    expect(isStatue(sim, boss)).toBe(false);
    expect(hurt(sim, boss)).toBeCloseTo(walking);
    // A stun does the same.
    const other = scene();
    run(other.sim, 0.5);
    other.sim.stun(other.boss, 1, true);
    run(other.sim, 0.1);
    expect(isStatue(other.sim, other.boss)).toBe(true);
    expect(hurt(other.sim, other.boss)).toBeCloseTo(walking * 0.25);
    expect(fx(other.sim, 'fx', 'statue').length).toBe(1);
  });

  test('he comes in as a statue: for the three seconds he stands at the gate he is one', () => {
    const sim = sandbox('budapest');
    const boss = spawn(sim, 'boss', 0);
    boss.hp = boss.maxHp = 1e7;
    run(sim, 1);
    expect(isStatue(sim, boss)).toBe(true);
    run(sim, 2.2);
    expect(isStatue(sim, boss)).toBe(false);
  });

  test('The Plinth every 14 s: 1.5 s of warning, then he sits for 4 s and walkers within 3 tiles take half', () => {
    const { sim, boss } = scene();
    const sit = ability('plinth');
    expect([sit.every, sit.telegraph, sit.params.sit, sit.params.range, sit.params.guard, sit.params.tiles, sit.params.speedMul]).toEqual([14, 1.5, 4, 3, 0.5, 3, 2.6]);
    const beside = spawn(sim, 'soldier', 37), far = spawn(sim, 'soldier', 44), raven = spawn(sim, 'flyer', 20);
    pace(0, beside, far, raven);
    const clear = [hurt(sim, beside), hurt(sim, far), hurt(sim, raven), hurt(sim, boss)];
    run(sim, 13.9);
    expect(fx(sim, 'bossTelegraph', 'plinth').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'plinth').length).toBe(1);
    // Looking for somewhere to sit, he has already stopped, and stopped he is stone.
    expect(sim.speedOf(boss)).toBe(0);
    expect(hurt(sim, boss)).toBeCloseTo(clear[3]! * 0.25);
    expect(hurt(sim, beside)).toBeCloseTo(clear[0]!);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'plinth').length).toBe(1);
    expect([fx(sim, 'fx', 'plinth')[0]!.v, fx(sim, 'fx', 'plinth')[0]!.x2]).toEqual([4, 3]);
    // Put beside him now: he sat 7 tiles on from where he was set down.
    beside.dist = boss.dist + 1;
    sim.map.posAt(beside.route, beside.dist, beside);
    raven.x = boss.x;
    raven.z = boss.z;
    run(sim, 0.1);
    expect(Math.hypot(beside.x - boss.x, beside.z - boss.z)).toBeLessThanOrEqual(3);
    expect(hurt(sim, beside)).toBeCloseTo(clear[0]! * 0.5);
    expect(hurt(sim, far)).toBeCloseTo(clear[1]!);
    expect(hurt(sim, raven)).toBeCloseTo(clear[2]!);
    expect(hurt(sim, boss)).toBeCloseTo(clear[3]! * 0.25);
    run(sim, 3.7);
    expect(sim.speedOf(boss)).toBe(0);
    expect(hurt(sim, beside)).toBeCloseTo(clear[0]! * 0.5);
    run(sim, 0.4);
    // He is up: nobody is behind a lion any more.
    expect(hurt(sim, beside)).toBeCloseTo(clear[0]!);
  });

  test('then he springs: three tiles at ×2.6, past every slow, and a statue no longer', () => {
    const { sim, boss } = scene();
    run(sim, 14 + 1.5 + 4 - 0.2);
    expect(fx(sim, 'fx', 'pounce').length).toBe(0);
    const from = boss.dist;
    run(sim, 0.3);
    expect(fx(sim, 'fx', 'pounce').length).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5 * 2.6);
    sim.applySlow(boss, 'test', 0.5, 10);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5 * 2.6);
    expect(isStatue(sim, boss)).toBe(false);
    run(sim, 3 / (0.5 * 2.6) + 0.1);
    expect(boss.dist - from).toBeGreaterThan(2.9);
    expect(boss.dist - from).toBeLessThan(3.4);
    expect(sim.speedOf(boss)).toBeLessThan(0.5);
    // And fourteen seconds after the last sitting was called, the next.
    run(sim, 14);
    expect(fx(sim, 'bossTelegraph', 'plinth').length).toBe(2);
  });

  test('a lion frozen or stunned as the sitting ends does not spring', () => {
    for (const how of ['freeze', 'stun'] as const) {
      const { sim, boss } = scene();
      run(sim, 14 + 1.5 + 4 - 0.5);
      if (how === 'freeze') sim.freeze(boss, 1.5, undefined, true);
      else sim.stun(boss, 1.5, true);
      const from = boss.dist;
      run(sim, 1.2);
      expect(fx(sim, 'fx', 'pounce').length, how).toBe(0);
      run(sim, 0.6);
      expect(sim.speedOf(boss), how).toBeCloseTo(0.5);
      // A spring is three tiles; this is a few steps.
      expect(boss.dist - from).toBeLessThan(0.6);
    }
  });

  test('he visits the Training Ground with both abilities', () => {
    const visiting = practiceBoss('bridgeLion')!;
    expect(visiting.missing).toEqual([]);
    expect(visiting.def.abilities.map((a) => a.type)).toEqual(['statue', 'plinth']);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('budapest', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('budapest', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
