import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { TRAM_LINE, WALTZ, vienna } from '../../src/data/worlds/vienna';
import { en } from '../../src/i18n/en';
import { mastersWaltz } from '../../src/sim/abilities/vienna';
import { BAR, BEAT, onTheFloor, theWaltz, waltzPlays, waltzState } from '../../src/sim/events/vienna';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const PLAY = WALTZ.bars * WALTZ.bar;
const TURN = WALTZ.calm + WALTZ.warn + PLAY;
/** The share of its usual way a dancer makes over a whole bar. */
const NET = (2 * WALTZ.lead - WALTZ.back) / 3;
/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};

describe('Vienna map', () => {
  const map = new GameMap(vienna.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const where = (x: number, z: number): number[] => r.points.map((p, i) => (p.x === x && p.z === z ? i : -1)).filter((i) => i >= 0);
  const find = (type: string) => vienna.map.scenery.filter((s) => s.type === type);
  /** Stretches of the road at least twelve tiles apart along it that both come within 2.5 tiles of a place. */
  const passes = (x: number, z: number): number => {
    const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
    return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
  };

  test('the sixteenth world: tier 15, the fourth of the cities, after Paris, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('vienna')).toBe(15);
    expect(WORLD_IDS[14]).toBe('paris');
    expect(WORLD_BALANCE.vienna).not.toEqual(WORLD_BALANCE.budapest);
    expect(vienna.unlocks).toEqual([]);
  });

  test("the owner's limit: two bridges, three levels and one ramp between them, one road, one tile wide", () => {
    const s = mapStats(map);
    expect(s.routes.ring).toBe(78);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(105);
    expect(s.high).toBe(8);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    // The meadows by the water, the low town, the old town; and between the last two, the two steps of the ramp.
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(land.filter((t) => t.y === 1 || t.y === 1.5).map((t) => `${t.x},${t.z}`).sort()).toEqual(['4,10', '4,11']);
    // She stands on the highest ground there is: her close is as high as the old town.
    expect(map.monument.y).toBe(2);
    expect(Math.max(...map.tiles.map((t) => t.y))).toBe(2);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y), at(i)).toBeLessThanOrEqual(0.5);
  });

  test('the road is not a big S: eighteen turns, no straight over seven tiles, a footbridge over its own way in, and a ring within a ring', () => {
    // (tests/sim/roads.test.ts holds the road to the bar; these are its own figures.)
    const corners = vienna.map.routes.ring!;
    expect(corners.length - 2).toBe(18);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(78);
    // The road visits one tile twice and no other: (13, 7), first in the ditch and then on the footbridge above it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, v]) => v.length > 1)).toEqual([['13,7', [16, 74]]]);
    expect([r.deck[16], r.deck[74]]).toEqual([false, true]);
    expect(r.points[74]!.y - r.points[16]!.y).toBe(1.5);
    // Two bridges, two deck tiles each: the canal's over water, the footbridge over the road and the ground beside it.
    const decks = r.points.map((p, i) => (r.deck[i] ? `${p.x},${p.z}:${map.tile(p.x, p.z)!.type}` : '')).filter(Boolean);
    expect(decks).toEqual(['21,5:WATER', '20,5:WATER', '13,7:PATH', '14,7:SCENERY']);
    // The Ring's west side and the inner street's run side by side for seven tiles with two tiles of ground between them.
    for (let z = 2; z <= 8; z++) {
      expect(where(3, z).length, `3,${z}`).toBe(1);
      if (z >= 3) expect(where(6, z).length, `6,${z}`).toBe(1);
      if (z <= 7) for (const x of [4, 5]) expect(map.tile(x, z)!.type, `${x},${z}`).toMatch(/BUILD|HIGH|SCENERY/);
    }
    expect(where(6, 5)[0]! - where(3, 5)[0]!).toBeGreaterThanOrEqual(12);
    // And the north sides do the same.
    for (let x = 6; x <= 10; x++) expect(where(x, 3)[0]! - where(x, 1)[0]!).toBeGreaterThanOrEqual(2);
  });

  test('it is the city: the Prater and its wheel beyond the canal, the Ring round the old town, the palace in the south-west, the cathedral in the middle', () => {
    // In from the Prater, east of the canal, by the bridge.
    expect(at(0)).toBe('23,5');
    for (let z = 0; z < map.depth; z++) for (const x of [20, 21]) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
    const [wheel] = find('wheel');
    expect(wheel!.x).toBeGreaterThan(21);
    expect(wheel!.z).toBeLessThan(3);
    // The river along the south runs into the canal.
    for (let x = 10; x <= 19; x++) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
    // The old town is the high ground in the north-west, and the Ring goes round three sides of it.
    for (const [x, z] of [[0, 0], [12, 0], [0, 9], [12, 9]] as const) expect(map.tile(x, z)!.y).toBe(2);
    expect([at(23), at(36), at(48), at(55)]).toEqual(['16,11', '4,12', '3,1', '10,1']);
    // The town hall, the parliament and the museum stand outside the Ring on its west side; the pavilion between the rings.
    for (const type of ['townHall', 'parliament', 'museum']) expect(find(type)[0]!.x, type).toBeLessThan(3);
    expect([find('pavilion')[0]!.x, find('pavilion')[0]!.z]).toEqual([WALTZ.pavilion.x, WALTZ.pavilion.z]);
    expect(map.tile(WALTZ.pavilion.x, WALTZ.pavilion.z)!.type).toBe('SCENERY');
    // The yellow palace in the south-west corner, its garden behind it and the colonnade on the hill above the garden.
    const [palace] = find('palace'), [garden] = find('parterre'), [colonnade] = find('colonnade');
    expect(palace!.x).toBeLessThan(4);
    expect(palace!.z).toBeGreaterThan(garden!.z);
    expect(garden!.z).toBeGreaterThan(colonnade!.z);
    expect(map.tile(1, 9)!.y - map.tile(1, 10)!.y).toBe(1.5);
    // Her is between the old town and the canal, and the opera is south of her on the Ring.
    expect([map.monument.x, map.monument.z]).toEqual([17, 7]);
    expect(find('opera')[0]!.z).toBeGreaterThan(map.monument.z);
    // The march passes within three tiles of her before it has gone anywhere, and has sixty tiles still to walk.
    const near = r.points.slice(0, 14).map((p) => Math.hypot(p.x - 17, p.z - 7));
    expect(Math.min(...near)).toBeLessThan(3);
    // She is architecture: nothing on the board is named for anything sacred.
    expect(vienna.map.scenery.map((s) => s.type).join(' ')).not.toMatch(/cross|saint|angel|altar|chapel|church/i);
  });

  test('water for the four water forms: the canal, the river and the pond', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const sites = map.tiles.filter((t) => t.type === 'WATER' && floats(t.x, t.z));
    expect(sites.length).toBe(40);
    // Nothing floats under the canal bridge or through the excursion boat.
    expect([floats(20, 5), floats(21, 5), floats(21, 10)]).toEqual([false, false, false]);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(18);
    }
    // Every hull sits level with whatever bank is on the camera's side of it, or above it: none is hidden.
    for (const t of sites) for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(map.tile(t.x + dx, t.z + dz)?.y ?? 0, `${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
    // The canal and the pond each take the one water form that needs two tiles by two.
    expect([map.floatable(20, 7, 2), map.floatable(17, 12, 2)]).toEqual([true, true]);
  });

  test('strong ground and weak: between the rings, on the old wall and on Her close a place sees the road twice', () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    // Between the Ring and the inner street; on the old town's south wall; on the close; by the first spoke.
    for (const [x, z] of [[4, 4], [5, 6], [11, 2], [12, 2], [6, 9], [8, 9], [15, 8], [16, 8], [16, 5]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(passes(x, z), `${x},${z}`).toBeGreaterThanOrEqual(2);
    }
    const twice = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && passes(t.x, t.z) >= 2).length;
    expect(twice).toBeGreaterThanOrEqual(30);
    expect(reach(5, 5)).toBeGreaterThanOrEqual(reach(15, 14) + 10);
    expect(reach(22, 8)).toBeLessThanOrEqual(6);
    // Every high tile overlooks a good stretch of the road.
    expect(Math.min(...map.tiles.filter((t) => t.type === 'HIGH').map((t) => reach(t.x, t.z)))).toBeGreaterThanOrEqual(8);
  });

  test('the dance floor: fifteen tiles of road within earshot of the pavilion, eight on the Ring and seven on the inner street', () => {
    const { x, z } = WALTZ.pavilion;
    const floor = r.points.map((p, i) => ({ p, i })).filter(({ p }) => Math.hypot(p.x - x, p.z - z) <= WALTZ.earshot);
    expect(floor.map(({ p }) => `${p.x},${p.z}`)).toEqual(['4,8', '3,8', '3,7', '3,6', '3,5', '3,4', '3,3', '3,2', '7,3', '6,3', '6,4', '6,5', '6,6', '6,7', '6,8']);
    // Two visits, twelve tiles and more apart along the road, and all of it on the old town's level ground.
    expect(floor[8]!.i - floor[7]!.i).toBeGreaterThanOrEqual(12);
    expect(floor.every(({ p }) => p.y === 2)).toBe(true);
    // The tram keeps to its own stretch of the Ring, which is no part of the road.
    for (let tx = Math.ceil(TRAM_LINE.from); tx <= Math.floor(TRAM_LINE.to); tx++) expect(map.tile(tx, TRAM_LINE.z)!.type, `${tx}`).toBe('SCENERY');
    for (const it of vienna.map.scenery.slice(3)) expect(Math.round(it.z) === TRAM_LINE.z && it.x >= 13 && it.x <= 19, `${it.type} at ${it.x},${it.z}`).toBe(false);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of vienna.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(under?.type, `${egg.id} above ${s.x},${s.z}`).toBe('SCENERY');
        // It stands on something: never under the ground, never floating high over it.
        expect(s.y - under!.y, `${egg.id} at ${s.x},${s.z}`).toBeGreaterThanOrEqual(0);
        expect(s.y - under!.y, `${egg.id} at ${s.x},${s.z}`).toBeLessThanOrEqual(0.4);
        // The fixed camera looks down the diagonal: whatever stands one or two tiles nearer along it is drawn over the spot.
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
    // Each curiosity is at the prop it belongs to: a table, a bench, a cab rank.
    const props: Record<string, string> = { 'vienna.torte': 'tables', 'vienna.water': 'bench', 'vienna.horse': 'fiaker' };
    for (const egg of vienna.eggs) for (const s of egg.spots) expect(find(props[egg.id]!).some((it) => it.x === Math.round(s.x) && it.z === Math.round(s.z)), `${egg.id} at ${s.x},${s.z}`).toBe(true);
  });

  test('props keep off the road and off build ground, only the boat lies in the water, and a good few stand inside the city', () => {
    let interior = 0;
    for (const it of vienna.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe(it.type === 'boat' ? 'WATER' : 'SCENERY');
      if (it.z >= 2 && it.z <= 12 && it.x >= 3 && it.x <= 19) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(18);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of vienna.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    // What stands tall stands at the back: nothing over a storey is in front of the road.
    for (const type of ['townHall', 'parliament', 'museum', 'block']) for (const it of find(type)) expect(it.x < 3 || it.z < 1, `${type} at ${it.x},${it.z}`).toBe(true);
  });

  test('world rules and words: Frost shrugged off, Storm feared, the Waltz as the stage event, nothing left unnamed', () => {
    expect(vienna.shrugsOff).toBe('frost');
    expect(vienna.fears).toBe('storm');
    expect(vienna.stageEvent).toBe('theWaltz');
    expect([vienna.miniBoss.id, vienna.boss.id]).toEqual(['dancingMaster', 'basilisk']);
    const sim = sandbox('vienna');
    const e = spawn(sim, 'soldier');
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['dancingMaster', 'basilisk', 'allesWalzer', 'changePartners', 'gaze', 'theWaltz']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { vienna: Record<string, unknown> }; enemy: { vienna: Record<string, string> }; egg: { vienna: Record<string, unknown> }; card: { boss: { ability: Record<string, string> } }; track: Record<string, string> };
    expect(Object.keys(words.enemy.vienna).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.vienna).sort()).toEqual(vienna.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.vienna)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['vienna-calm']).toBe(words.world.vienna.title);
    for (const a of [...vienna.miniBoss.abilities, ...vienna.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers.
    const note = (words.world.vienna.event as { note: string }).note;
    for (const n of [PLAY, TURN, WALTZ.warn, WALTZ.earshot, Math.round(WALTZ.mend * 100)]) expect(note, String(n)).toContain(String(n));
    expect(NET).toBeCloseTo(0.5);
    expect(note).toContain('half');
    // Nothing sacred is named among the enemies, the bosses, the curiosities or the place itself.
    expect(JSON.stringify([words.world.vienna, words.egg.vienna, words.enemy.vienna, vienna.miniBoss.id, vienna.boss.id])).not.toMatch(/saint|angel|priest|bishop|monk|nun\b|holy|cross\b|devil/i);
  });
});

describe('The Waltz (stage event)', () => {
  /** The first tile of the floor on the Ring and on the inner street, in tiles along the road. */
  const RING_FLOOR = 40, INNER_FLOOR = 60;
  /**
   * A sandbox with the pavilion quiet: one walker on the Ring's stretch of the floor and one on the inner
   * street's, one far down the road, a crow over the floor, and the mini-boss walking with the first.
   */
  const scene = () => {
    const sim = sandbox('vienna');
    const ring = spawn(sim, 'soldier', RING_FLOOR + 1), inner = spawn(sim, 'soldier', INNER_FLOOR + 2), far = spawn(sim, 'runner', 20);
    const crow = spawn(sim, 'flyer', 30), master = spawn(sim, 'miniBoss', RING_FLOOR + 1);
    pace(0.1, ring, inner, far, crow, master);
    // He conducts nothing here: only the band is under test.
    master.abilities.forEach((a) => (a.next = 1e9));
    return { sim, ring, inner, far, crow, master };
  };

  test('who is on the floor: whoever is on foot, without a title, within earshot of the pavilion', () => {
    const { sim, ring, inner, far, crow, master } = scene();
    run(sim, 0.1);
    expect([onTheFloor(ring), onTheFloor(inner), onTheFloor(far), onTheFloor(master)]).toEqual([true, true, false, false]);
    // The crow happens to be nowhere near; set over the pavilion it still does not dance.
    crow.x = WALTZ.pavilion.x;
    crow.z = WALTZ.pavilion.z;
    expect(onTheFloor(crow)).toBe(false);
    // Nor does a Brute: held on the floor and mending, it need never leave. It walks through at its own pace, unmended.
    const atlas = spawn(sim, 'brute', RING_FLOOR + 3);
    pace(0.1, atlas);
    atlas.hp = atlas.maxHp / 2;
    run(sim, 0.1);
    expect(onTheFloor(atlas)).toBe(false);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WALTZ.warn);
    const from = atlas.dist;
    run(sim, WALTZ.bar * 2);
    expect(atlas.dist - from).toBeCloseTo(0.1 * WALTZ.bar * 2, 3);
    expect(atlas.hp).toBe(atlas.maxHp / 2);
    expect((en as unknown as { world: { vienna: { event: { note: string } } } }).world.vienna.event.note).toContain('Doorway Atlas');
  });

  test('called by hand: 4 s of tuning up, then six bars in which the floor makes half its usual way and nobody else is touched', () => {
    const { sim, ring, inner, far, master } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'theWaltz');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z, warn[0]!.x2]).toEqual([WALTZ.warn, WALTZ.pavilion.x, WALTZ.pavilion.z, WALTZ.earshot]);
    run(sim, WALTZ.warn - 0.1);
    // The band is tuning: everybody walks as they did.
    expect(waltzPlays(sim)).toBe(false);
    expect(waltzState(sim).level).toBeGreaterThan(0.9);
    expect(ring.dist).toBeCloseTo(RING_FLOOR + 1 + 0.1 * (WALTZ.warn - 0.1), 3);
    expect(fx(sim, 'stageEvent', 'theWaltz').length).toBe(0);
    run(sim, 0.1);
    const from = { ring: ring.dist, inner: inner.dist, far: far.dist, master: master.dist };
    run(sim, PLAY);
    expect(fx(sim, 'stageEvent', 'theWaltz').length).toBe(1);
    expect(fx(sim, 'fx', 'waltzBar').map((e) => e.v)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ring.dist - from.ring).toBeCloseTo(0.1 * PLAY * NET, 2);
    expect(inner.dist - from.inner).toBeCloseTo(0.1 * PLAY * NET, 2);
    expect(far.dist - from.far).toBeCloseTo(0.1 * PLAY, 2);
    expect(master.dist - from.master).toBeCloseTo(0.1 * PLAY, 2);
    // The music is over: they walk on at their own pace.
    expect(waltzPlays(sim)).toBe(false);
    const after = ring.dist;
    run(sim, 2);
    expect(ring.dist - after).toBeCloseTo(0.2, 3);
    expect(waltzState(sim)).toEqual({ level: 0, beat: -1 });
  });

  test('three-four time: two beats forward at 1.6 times the pace, one beat back at 1.7 times, bar after bar', () => {
    const { sim, ring } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    // To the tick before the first note.
    run(sim, WALTZ.warn - 1 / 60);
    expect([BAR, BEAT]).toEqual([90, 30]);
    expect(waltzPlays(sim)).toBe(false);
    const start = ring.dist;
    run(sim, WALTZ.bar / 3);
    expect(ring.dist - start).toBeCloseTo(0.1 * WALTZ.lead * 0.5, 3);
    expect(Math.round(waltzState(sim).beat)).toBe(1);
    run(sim, WALTZ.bar / 3);
    const high = ring.dist;
    expect(high - start).toBeCloseTo(0.1 * WALTZ.lead * 1, 3);
    run(sim, WALTZ.bar / 3);
    // The step back: it is further down the road than it was half a second ago.
    expect(ring.dist).toBeLessThan(high);
    expect(high - ring.dist).toBeCloseTo(0.1 * WALTZ.back * 0.5, 3);
    expect(ring.dist - start).toBeCloseTo(0.1 * WALTZ.bar * NET, 3);
    expect([WALTZ.lead, WALTZ.back, WALTZ.bars, WALTZ.bar]).toEqual([1.6, 1.7, 6, 1.5]);
  });

  test('a dancer mends 3% of its health on the first beat of every bar, and whatever holds it still makes it miss the step', () => {
    const { sim, ring, inner, far } = scene();
    for (const e of [ring, inner, far]) {
      e.maxHp = 1000;
      e.hp = 500;
    }
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WALTZ.warn + 0.1);
    expect([ring.hp, inner.hp, far.hp]).toEqual([530, 530, 500]);
    expect(fx(sim, 'fx', 'waltzMend').map((e) => e.v)).toEqual([30, 30]);
    // Frozen where it stands: it does not step, forward or back, and it still mends on the downbeat.
    sim.freeze(ring, 3, undefined, true);
    const held = ring.dist;
    run(sim, WALTZ.bar);
    expect(ring.dist).toBe(held);
    expect(ring.hp).toBe(560);
    run(sim, PLAY - WALTZ.bar - 0.1);
    expect([ring.hp, inner.hp, far.hp]).toEqual([680, 680, 500]);
    // Nobody is mended past full health, and whoever dances is no safer for dancing.
    ring.hp = 995;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WALTZ.warn + 0.1);
    expect(ring.hp).toBe(1000);
    expect(sim.damage(ring, 10, 'arcane', undefined, null)).toBeGreaterThan(0);
    expect(WALTZ.mend).toBe(0.03);
  });

  test('a slowed dancer takes shorter steps in the same time, and one who walks off the floor walks on', () => {
    const { sim, ring } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WALTZ.warn);
    sim.applySlow(ring, 'test', 0.5, 30);
    const start = ring.dist;
    run(sim, WALTZ.bar);
    expect(ring.dist - start).toBeCloseTo(0.05 * WALTZ.bar * NET, 3);
    // Set down just past the floor's last tile on the Ring: no longer in earshot.
    const off = spawn(sim, 'soldier', 49.5);
    pace(0.1, off);
    run(sim, 0.1);
    expect(onTheFloor(off)).toBe(false);
    const from = off.dist;
    run(sim, WALTZ.bar);
    expect(off.dist - from).toBeCloseTo(0.1 * WALTZ.bar, 3);
  });

  test('one that is tuning is not called twice; one that is playing plays a whole waltz more, from the next downbeat', () => {
    const { sim, ring } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theWaltz').length).toBe(1);
    run(sim, 2 + 2 * WALTZ.bar + 0.5);
    expect(waltzPlays(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theWaltz').length).toBe(1);
    // Two bars and a beat in: the bar in hand is finished, and then there are five more whole ones.
    run(sim, PLAY - 0.6);
    expect(waltzPlays(sim)).toBe(true);
    run(sim, 0.2);
    expect(waltzPlays(sim)).toBe(false);
    const after = ring.dist;
    run(sim, 1);
    expect(ring.dist - after).toBeCloseTo(0.1, 3);
  });

  /** A real wave with one dancer on the floor who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('vienna');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const dancer = sim.spawnEnemy('soldier', 0, 44);
    pace(0.001, dancer);
    dancer.hp = 1e9 / 2;
    run(sim, seconds - 0.1);
    return { sim, dancer };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'theWaltz').length, fx(sim, 'stageEvent', 'theWaltz').length];

  test('it keeps time with the wave: quiet for 18 s, tuning for 4, playing for 9, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, WALTZ.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, WALTZ.calm + 0.2).sim)).toEqual([1, 0]);
    const playing = wave(2, WALTZ.calm + WALTZ.warn + 0.5);
    expect(count(playing.sim)).toEqual([1, 1]);
    expect(playing.dancer.hp).toBeGreaterThan(1e9 / 2);
    // And again a turn later.
    const again = wave(4, TURN + WALTZ.calm + WALTZ.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(waltzPlays(again.sim)).toBe(true);
    expect([TURN, PLAY, WALTZ.fromWave]).toEqual([31, 9, 2]);
  });

  test('between waves the pavilion is quiet, the same seed hears the same music, and nowhere else has a band', () => {
    const sim = sandbox('vienna');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + WALTZ.calm + WALTZ.warn + 2);
    expect(waltzPlays(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(waltzState(sim).level).toBe(0);
    const play = (): string => {
      const s = sandbox('vienna', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 5, 5);
      build(s, 'storm', 4, 4);
      build(s, 'tide', 20, 7);
      s.apply({ type: 'StartWave' });
      run(s, 90);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    theWaltz.trigger(greece);
    theWaltz.tick!(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.waltzFrom).toBeUndefined();
  });
});

describe('The Dancing Master', () => {
  const ability = (type: string) => vienna.miniBoss.abilities.find((a) => a.type === type)!;
  /** He stands on the first spoke with a soldier beside him, one four tiles on, one seven tiles on and a crow overhead. */
  const scene = (only?: string) => {
    const sim = sandbox('vienna');
    const boss = spawn(sim, 'miniBoss', 20);
    boss.baseSpeed = 0.2;
    boss.hp = boss.maxHp = 1e7;
    // One ability at a time: the other is put off for good.
    if (only) vienna.miniBoss.abilities.forEach((a, i) => { if (a.type !== only) boss.abilities[i]!.next = 1e9; });
    const beside = spawn(sim, 'soldier', 21), ahead = spawn(sim, 'soldier', 24), beyond = spawn(sim, 'soldier', 27.5), crow = spawn(sim, 'flyer', 21);
    pace(0.2, beside, ahead, beyond, crow);
    return { sim, boss, beside, ahead, beyond, crow };
  };

  test('Everybody Waltz every 13 s: after 2 s of warning he stops and conducts four bars, and whoever is within 3.5 tiles dances and mends', () => {
    const { sim, boss, beside, ahead, beyond } = scene('allesWalzer');
    const call = ability('allesWalzer');
    expect([call.every, call.telegraph, call.params.bars, call.params.earshot]).toEqual([13, 2, 4, 3.5]);
    for (const e of [beside, ahead, beyond]) {
      e.maxHp = 1000;
      e.hp = 500;
    }
    run(sim, 12.9);
    expect(fx(sim, 'bossTelegraph', 'allesWalzer').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'allesWalzer').length).toBe(1);
    expect(mastersWaltz(sim).beat).toBe(-1);
    run(sim, 2);
    const called = fx(sim, 'fx', 'allesWalzer');
    expect(called.length).toBe(1);
    expect([called[0]!.v, called[0]!.x2]).toEqual([6, 3.5]);
    expect(mastersWaltz(sim).beat).toBeGreaterThanOrEqual(0);
    expect(mastersWaltz(sim).earshot).toBe(3.5);
    // He conducts and does not walk; the one beside him dances; the one seven tiles on is out of earshot.
    expect(sim.speedOf(boss)).toBe(0);
    const from = { boss: boss.dist, beside: beside.dist, beyond: beyond.dist };
    run(sim, 5.8);
    expect(boss.dist).toBe(from.boss);
    expect(beside.dist - from.beside).toBeCloseTo(0.2 * 5.8 * NET, 1);
    expect(beyond.dist - from.beyond).toBeCloseTo(0.2 * 5.8, 2);
    // Four downbeats, 3% each.
    expect([beside.hp, beyond.hp]).toEqual([620, 500]);
    run(sim, 0.3);
    expect(mastersWaltz(sim).beat).toBe(-1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.2);
  });

  test('his waltz ends with him, a stun as the stick goes up calls it off, and the band and he do not make anybody dance twice', () => {
    const { sim, boss, beside } = scene('allesWalzer');
    run(sim, 15.5);
    expect(mastersWaltz(sim).beat).toBeGreaterThanOrEqual(0);
    sim.kill(boss, null);
    expect(mastersWaltz(sim).beat).toBe(-1);
    const from = beside.dist;
    run(sim, 1.5);
    expect(beside.dist - from).toBeCloseTo(0.3, 3);
    const second = scene('allesWalzer');
    run(second.sim, 14);
    second.sim.stun(second.boss, 0.5, true);
    expect(fx(second.sim, 'bossAbility', 'cancel:allesWalzer').length).toBe(1);
    run(second.sim, 3);
    expect(fx(second.sim, 'fx', 'allesWalzer').length).toBe(0);
    // On the band's own floor while the band plays: one dance, one mend a bar.
    const sim3 = sandbox('vienna');
    const master = spawn(sim3, 'miniBoss', 44), dancer = spawn(sim3, 'soldier', 44.5);
    master.baseSpeed = 0;
    master.hp = master.maxHp = 1e7;
    master.abilities[1]!.next = 1e9;
    // Slow enough to be on both floors still when both strike up.
    pace(0.02, dancer);
    dancer.maxHp = 1000;
    dancer.hp = 100;
    run(sim3, 15 - WALTZ.warn);
    sim3.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim3, WALTZ.warn + 0.1);
    expect(waltzPlays(sim3)).toBe(true);
    expect(mastersWaltz(sim3).beat).toBeGreaterThanOrEqual(0);
    const start = dancer.dist;
    run(sim3, WALTZ.bar * 3);
    expect(dancer.dist - start).toBeCloseTo(0.02 * WALTZ.bar * 3 * NET, 3);
    expect(dancer.hp).toBeLessThanOrEqual(100 + 30 * 5);
  });

  test('Change Partners every 8 s: after a 1.5 s bow he changes places with the walker furthest ahead within 5 tiles', () => {
    const { sim, boss, beside, ahead, beyond, crow } = scene('changePartners');
    const swap = ability('changePartners');
    expect([swap.every, swap.telegraph, swap.params.reach]).toEqual([8, 1.5, 5]);
    run(sim, 8.1);
    expect(fx(sim, 'bossTelegraph', 'changePartners').length).toBe(1);
    run(sim, 1.3);
    const was = { boss: boss.dist, beside: beside.dist, ahead: ahead.dist, beyond: beyond.dist, crow: crow.dist };
    run(sim, 0.2);
    // The one four tiles on is the furthest within reach: he is where it was and it is where he was. Nobody else moved.
    const moved = fx(sim, 'fx', 'changePartners');
    expect(moved.length).toBe(1);
    expect(moved[0]!.v).toBeCloseTo(4, 1);
    expect(boss.dist - was.boss).toBeGreaterThan(3.9);
    expect(was.ahead - ahead.dist).toBeGreaterThan(3.9);
    expect(boss.dist).toBeGreaterThan(ahead.dist);
    expect(beside.dist - was.beside).toBeCloseTo(0.04, 2);
    expect(beyond.dist - was.beyond).toBeCloseTo(0.04, 2);
    // He is drawn where he now stands.
    const here = sim.map.posAt(boss.route, boss.dist, { x: 0, y: 0, z: 0 });
    expect([boss.x, boss.z]).toEqual([here.x, here.z]);
    // The event says where he was set down, a few ticks' walk ago.
    expect(Math.hypot(moved[0]!.x2! - boss.x, moved[0]!.z2! - boss.z)).toBeLessThan(0.05);
  });

  test('with nobody ahead of him he bows to nobody and stays, a crow is no partner, and a shove during the bow calls it off', () => {
    const sim = sandbox('vienna');
    const boss = spawn(sim, 'miniBoss', 20), behind = spawn(sim, 'soldier', 18), crow = spawn(sim, 'flyer', 22);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    boss.abilities[0]!.next = 1e9;
    pace(0, behind, crow);
    run(sim, 9.7);
    expect(fx(sim, 'fx', 'noPartner').length).toBe(1);
    expect(fx(sim, 'fx', 'changePartners').length).toBe(0);
    expect(boss.dist).toBe(20);
    const again = scene('changePartners');
    run(again.sim, 8.5);
    again.sim.knockback(again.boss, 0.5);
    expect(fx(again.sim, 'bossAbility', 'cancel:changePartners').length).toBe(1);
    run(again.sim, 2);
    expect(fx(again.sim, 'fx', 'changePartners').length).toBe(0);
    // Both his calls go with him to the Training Ground: neither needs the pavilion.
    expect(practiceBoss('dancingMaster')!.missing).toEqual([]);
    expect(practiceBoss('dancingMaster')!.def.abilities.map((a) => a.type)).toEqual(['allesWalzer', 'changePartners']);
  });
});

describe('The Basilisk of the Old Well', () => {
  const ability = (type: string) => vienna.boss.abilities.find((a) => a.type === type)!;
  /** He stands on the first spoke at (15, 3). `only` puts the other abilities off for good. */
  const scene = (only = 'gaze') => {
    const sim = sandbox('vienna');
    const boss = spawn(sim, 'boss', 10);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    vienna.boss.abilities.forEach((a, i) => { if (a.type !== only) boss.abilities[i]!.next = 1e9; });
    return { sim, boss };
  };

  test('armoured, and he can be shoved, frozen and slowed like anybody', () => {
    const { sim, boss } = scene();
    expect([vienna.boss.defence, vienna.boss.immuneKnockback, vienna.boss.immuneFrost]).toEqual(['armour', false, false]);
    expect(sim.damage(boss, 10, 'physical', undefined, null)).toBeCloseTo(5);
    expect([boss.x, boss.z]).toEqual([15, 3]);
    sim.knockback(boss, 2, false, true);
    expect(boss.dist).toBe(8);
    sim.freeze(boss, 4);
    expect(sim.speedOf(boss)).toBe(0);
  });

  test('The Gaze every 12 s: after 2 s of warning every tower that has him in reach turns to stone for 4 s, and no other', () => {
    const { sim, boss } = scene();
    const look = ability('gaze');
    expect([look.every, look.telegraph, look.params.stone, look.params.mirror, look.params.vuln]).toEqual([12, 2, 4, 3, 1.5]);
    // Beside him, across the road from him, and three well out of any reach of him.
    const a = build(sim, 'archer', 14, 2), b = build(sim, 'storm', 14, 4), c = build(sim, 'archer', 2, 7), d = build(sim, 'archer', 8, 13), e = build(sim, 'archer', 22, 8);
    for (const t of [a, b]) expect(Math.hypot(t.cx - boss.x, t.cz - boss.z)).toBeLessThanOrEqual(sim.towerRange(t));
    for (const t of [c, d, e]) expect(Math.hypot(t.cx - boss.x, t.cz - boss.z)).toBeGreaterThan(sim.towerRange(t));
    const down = (): boolean[] => [a, b, c, d, e].map((t) => sim.tick < t.disabledUntil);
    run(sim, 12.1);
    expect(fx(sim, 'bossTelegraph', 'gaze').length).toBe(1);
    expect(down()).toEqual([false, false, false, false, false]);
    run(sim, 2);
    expect(down()).toEqual([true, true, false, false, false]);
    expect(fx(sim, 'fx', 'gazeStone').map((x) => x.id)).toEqual([a.id, b.id]);
    expect([fx(sim, 'fx', 'gaze')[0]!.v, fx(sim, 'fx', 'gaze')[0]!.x2]).toEqual([2, 0]);
    expect(a.disabledKind).toBe('stun');
    // No mirror: he is not held, and takes no more harm than before.
    expect(sim.tick).toBeGreaterThanOrEqual(boss.haltUntil);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(15);
    run(sim, 3.8);
    expect(down()[0]).toBe(true);
    run(sim, 0.3);
    expect(down()).toEqual([false, false, false, false, false]);
  });

  test('a tower already out of the fight is not looking, and a tower that sees further is turned from further off', () => {
    const { sim, boss } = scene();
    const near = build(sim, 'archer', 14, 2), far = build(sim, 'archer', 12, 3);
    // The one on the old town's wall is three tiles off and on high ground: in reach only because of where it stands.
    expect(sim.map.tile(12, 3)!.type).toBe('HIGH');
    expect(Math.hypot(far.cx - boss.x, far.cz - boss.z)).toBe(3);
    run(sim, 13.5);
    sim.disableTower(near, 1.2, 'silence');
    run(sim, 0.6);
    expect(fx(sim, 'fx', 'gazeStone').map((x) => x.id)).toEqual([far.id]);
    expect(near.disabledKind).toBe('silence');
    run(sim, 0.8);
    expect(sim.tick < near.disabledUntil).toBe(false);
    expect(sim.tick < far.disabledUntil).toBe(true);
  });

  test('a Sun Prism is a mirror: it is not turned, and he stands as stone for 3 s taking half as much harm again', () => {
    const { sim, boss } = scene();
    const archer = build(sim, 'archer', 14, 2), prism = build(sim, 'sun', 14, 4);
    run(sim, 14.1);
    // He would walk if he could.
    boss.baseSpeed = 0.5;
    // The archer is turned all the same; the prism is not.
    expect([sim.tick < archer.disabledUntil, sim.tick < prism.disabledUntil]).toEqual([true, false]);
    const back = fx(sim, 'fx', 'gazeBack');
    expect(back.length).toBe(1);
    expect([back[0]!.id, back[0]!.v]).toEqual([prism.id, 3]);
    expect([fx(sim, 'fx', 'gaze')[0]!.v, fx(sim, 'fx', 'gaze')[0]!.x2]).toEqual([1, 1]);
    expect(sim.speedOf(boss)).toBe(0);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(22.5);
    run(sim, 2.8);
    expect(sim.speedOf(boss)).toBe(0);
    run(sim, 0.3);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(15);
    // A prism he is out of reach of shows him nothing.
    const other = scene();
    build(other.sim, 'sun', 2, 7);
    run(other.sim, 14.1);
    expect(fx(other.sim, 'fx', 'gazeBack').length).toBe(0);
  });

  test('three Piccolos follow every 9 s, and at 40% health the Armour goes and he walks 30% faster', () => {
    const { sim } = scene('escort');
    const call = ability('escort'), rage = ability('enrage');
    expect([call.every, call.params.role, call.params.count]).toEqual([9, 0, 3]);
    expect([rage.atHp, rage.params.shedArmour, rage.params.speedMul]).toEqual([[0.4], 1, 1.3]);
    run(sim, 9 + 2);
    expect(sim.enemies.filter((e) => e.kind === 'runner').length).toBe(3);
    const two = scene('enrage');
    two.boss.baseSpeed = 0.5;
    two.boss.hp = two.boss.maxHp * 0.39;
    run(two.sim, 1.2);
    expect(two.boss.defence).toBe('none');
    expect(two.boss.baseSpeed).toBeCloseTo(0.65);
    expect(two.sim.damage(two.boss, 10, 'physical', undefined, null)).toBeCloseTo(10);
    // He takes all of it to the Training Ground.
    expect(practiceBoss('basilisk')!.missing).toEqual([]);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('vienna', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('vienna', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
