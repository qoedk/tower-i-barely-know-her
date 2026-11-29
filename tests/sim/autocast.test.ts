import { afterEach, describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, settings } from '../../src/app/store';
import { stageWorld } from '../../src/data/practice';
import { AUTOCAST } from '../../src/data/towers/autocast';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import type { TowerId, UnitKind } from '../../src/data/types';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { KEYS } from '../../src/save/store';
import { Sim } from '../../src/sim/sim';
import type { Enemy, SimEvent, Tower } from '../../src/sim/types';
import { benchSandbox as sandbox } from './bench';
import { build, run, spawn } from './helpers';

// Auto-cast (§7.0, decision 34), on the bench map: the road runs east along z = 12 (dist d is at x = 1 + d).
const SPOT = { x: 10, z: 11 }; // 1×1 towers: one tile from dist 9
const WIDE = { x: 10, z: 9 }; // 2×2 towers: centre (10.5, 9.5), the z = 12 stretch 2.5 away
const FAR = 45; // (9, 3): out of everything's reach from either spot
const IDS = TOWER_LIST.map((d) => d.id);
const at = (id: TowerId) => (TOWERS[id].footprint === 2 ? WIDE : SPOT);

/** A walking target that soaks up damage. */
function walker(sim: Sim, dist: number, kind: UnitKind = 'soldier'): Enemy {
  const e = spawn(sim, kind, dist);
  e.hp = e.maxHp = 1e7;
  return e;
}
const crowd = (sim: Sim, n: number, from = 6): Enemy[] => Array.from({ length: n }, (_, i) => walker(sim, from + i * 0.5));
const uses = (ev: SimEvent[], t: Tower): SimEvent[] => ev.filter((e) => e.type === 'powerUsed' && e.id === t.id);

/** A tower with its ACTIVE power on the bench, an Archer beside the road so that a Bell has somebody to ring for. */
function stage(id: TowerId, auto: boolean): { sim: Sim; t: Tower } {
  const sim = sandbox();
  sim.invulnerable = true;
  const t = build(sim, id, at(id).x, at(id).z, 4, 'active');
  if (id !== 'archer') build(sim, 'archer', 7, 13);
  sim.drainEvents();
  if (auto) sim.apply({ type: 'SetAutoCast', id: t.id, on: true });
  return { sim, t };
}

describe('every ACTIVE power, auto-cast on', () => {
  test.each(IDS)('%s fires by itself for a crowd in reach, and not for four far from Her', (id) => {
    const fired = (n: number): boolean => {
      const { sim, t } = stage(id, true);
      // The Hourglass's own casts keep sending the two leaders back, and Yesterday has nowhere to send those two.
      crowd(sim, id === 'hourglass' ? n + 2 : n);
      run(sim, 2);
      return uses(sim.drainEvents(), t).length === 1 && t.powerCd > 0;
    };
    expect(fired(AUTOCAST.crowd - 1)).toBe(false);
    expect(fired(AUTOCAST.crowd)).toBe(true);
  });

  test.each(IDS)('%s waits for the player when auto-cast is off, and the player can still fire it', (id) => {
    const { sim, t } = stage(id, false);
    const es = crowd(sim, 8);
    run(sim, 3);
    expect(uses(sim.drainEvents(), t)).toEqual([]);
    expect(t.powerCd).toBe(0);
    expect(sim.apply({ type: 'UsePower', id: t.id, x: es[0]!.x, z: es[0]!.z })).toBe(true);
    expect(t.powerCd).toBeGreaterThan(0);
  });

  test.each(IDS)('%s respects its cooldown and fires again when it is ready', (id) => {
    const { sim, t } = stage(id, true);
    const cd = TOWERS[id].powers.active.cooldown;
    const at: number[] = [];
    // A fresh group every five seconds for a little over two cooldowns.
    for (let s = 0; s < cd * 2 + 12; s += 5) {
      crowd(sim, 5, 5);
      run(sim, 5);
      for (const e of uses(sim.drainEvents(), t)) { at.push(sim.tick); expect(e.v).toBeCloseTo(cd); }
    }
    expect(at.length).toBeGreaterThanOrEqual(3);
    // Never sooner than the cooldown (a Bell's own Grand Peal halves the eight seconds it lasts).
    const least = id === 'bell' ? cd - TOWERS.bell.powers.active.params.duration! / 2 - 5 : cd - 5;
    for (let i = 1; i < at.length; i++) expect((at[i]! - at[i - 1]!) / 60).toBeGreaterThanOrEqual(least);
    // And not long after it: the road never emptied.
    for (let i = 1; i < at.length; i++) expect((at[i]! - at[i - 1]!) / 60).toBeLessThanOrEqual(cd + 10);
  });

  test.each(IDS)('%s is spent on a boss or mini-boss alone', (id) => {
    for (const kind of ['miniBoss', 'boss'] as const) {
      const { sim, t } = stage(id, true);
      const b = walker(sim, 7, kind);
      b.haltUntil = 0;
      run(sim, 3);
      expect(uses(sim.drainEvents(), t).length, kind).toBe(1);
    }
  });

  test.each(IDS)('%s waits while the tower is silenced, frozen or stunned, then fires', (id) => {
    for (const kind of ['silence', 'frozen', 'stun'] as const) {
      const { sim, t } = stage(id, true);
      sim.disableTower(t, 4, kind);
      for (const e of crowd(sim, 8)) e.baseSpeed = 0.3;
      run(sim, 3.5);
      expect(uses(sim.drainEvents(), t), kind).toEqual([]);
      run(sim, 2.5);
      expect(uses(sim.drainEvents(), t).length, kind).toBe(1);
    }
  });
});

describe('when it is useful', () => {
  test('a handful is enough once one of them is about to reach Her', () => {
    const { sim, t } = stage('storm', true);
    const len = sim.map.routes[0]!.length;
    walker(sim, len - AUTOCAST.lastStand - 4);
    run(sim, 1);
    expect(t.powerCd).toBe(0);
    run(sim, 3);
    expect(t.powerCd).toBeGreaterThan(0);
  });

  test('Absolute Zero and Grand Peal wait until the crowd is within some tower’s reach', () => {
    for (const id of ['frost', 'bell'] as const) {
      const { sim, t } = stage(id, true);
      // FAR is out of reach of the Obelisk at SPOT and of the Archer.
      for (let i = 0; i < 6; i++) walker(sim, FAR + i * 0.3).baseSpeed = 0;
      run(sim, 3);
      expect(t.powerCd, id).toBe(0);
      crowd(sim, 5);
      run(sim, 1);
      expect(t.powerCd, id).toBeGreaterThan(0);
    }
  });

  test('Absolute Zero is not spent on a boss that is immune to Frost', () => {
    const sim = new Sim(
      { world: 'norse', difficulty: 'medium', seed: 1, boosts: {}, towers: IDS, spells: [], champion: false, autoStart: false, endless: false },
      { world: { ...stageWorld('norse'), map: sandbox().world.map }, devEnabled: true },
    );
    sim.coins = 1e6;
    sim.invulnerable = true;
    const t = build(sim, 'frost', SPOT.x, SPOT.z, 4, 'active');
    sim.apply({ type: 'SetAutoCast', id: t.id, on: true });
    const boss = spawn(sim, 'boss', 8);
    boss.haltUntil = 0;
    expect(boss.boss?.immuneFrost).toBe(true);
    run(sim, 3);
    expect(t.powerCd).toBe(0);
  });

  test('Tsunami does not wash a group from the gate back to the gate', () => {
    const { sim, t } = stage('tide', true);
    const far = TOWERS.tide.powers.active.params.carry! * AUTOCAST.minCarry;
    for (let i = 0; i < 6; i++) walker(sim, 0.2 * i).baseSpeed = 0;
    run(sim, 2);
    expect(t.powerCd).toBe(0);
    for (const e of sim.enemies) e.baseSpeed = 1.4;
    run(sim, far / 1.4 + 1.5);
    expect(t.powerCd).toBeGreaterThan(0);
  });

  test('Yesterday is kept for enemies who have somewhere to be sent back to', () => {
    const { sim, t } = stage('hourglass', true);
    for (let i = 0; i < 6; i++) walker(sim, 20 + i).baseSpeed = 0;
    run(sim, 3);
    expect(t.powerCd).toBe(0);
    for (const e of sim.enemies) e.baseSpeed = 1.4;
    run(sim, 2);
    expect(t.powerCd).toBeGreaterThan(0);
  });

  test('Arrowstorm falls on the thicker of two groups', () => {
    const { sim, t } = stage('archer', true);
    for (let i = 0; i < 5; i++) walker(sim, 30 + i * 0.3).baseSpeed = 0;
    const thick = Array.from({ length: 8 }, (_, i) => { const e = walker(sim, 44 + i * 0.2); e.baseSpeed = 0; return e; });
    sim.step();
    const fx = sim.drainEvents().find((e) => e.type === 'fx' && e.s === 'arrowstorm' && e.id === t.id)!;
    expect(fx).toBeDefined();
    const r = TOWERS.archer.powers.active.params.radius!;
    for (const e of thick) expect(Math.hypot(e.x - fx.x, e.z - fx.z)).toBeLessThanOrEqual(r);
  });

  test('Mountainfall lands at the head of the longest column within its cast range', () => {
    const { sim, t } = stage('catapult', true);
    // A shorter column on the z = 8 stretch, also within the cast range.
    for (let i = 0; i < 5; i++) walker(sim, 26 + i * 0.4).baseSpeed = 0;
    const column = Array.from({ length: 9 }, (_, i) => { const e = walker(sim, 8 + i * 0.5); e.baseSpeed = 0; return e; });
    sim.step();
    const fx = sim.drainEvents().find((e) => e.type === 'fx' && e.s === 'mountainfall' && e.id === t.id)!;
    expect(fx).toBeDefined();
    const head = column.at(-1)!;
    expect([fx.x, fx.z]).toEqual([head.x, head.z]);
    run(sim, 3);
    // The boulder rolls back over the whole column: everybody in it is struck once.
    const P = TOWERS.catapult.powers.active.params;
    for (const e of column) expect(e.maxHp - e.hp).toBeGreaterThanOrEqual(P.damage!);
  });

  test('Unmaking only counts enemies inside the Shrine’s range', () => {
    const { sim, t } = stage('arcane', true);
    for (let i = 0; i < 8; i++) walker(sim, FAR + i * 0.3).baseSpeed = 0;
    run(sim, 2);
    expect(t.powerCd).toBe(0);
  });
});

describe('where and when', () => {
  test('nothing fires outside a wave, and an ALWAYS-ON power needs no casting at all', () => {
    const sim = sandbox();
    const a = build(sim, 'storm', SPOT.x, SPOT.z, 4, 'active');
    const b = build(sim, 'frost', 12, 11, 4, 'alwaysOn');
    sim.apply({ type: 'SetAutoCast', id: a.id, on: true });
    sim.apply({ type: 'SetAutoCast', id: b.id, on: true });
    sim.apply({ type: 'StartWave' });
    run(sim, 4); // the countdown: nobody is on the road
    expect(sim.phase).toBe('countdown');
    expect(a.powerCd).toBe(0);
    const es = crowd(sim, 6);
    run(sim, 2);
    const ev = sim.drainEvents();
    expect(uses(ev, a).length).toBe(1);
    expect(uses(ev, b)).toEqual([]);
    expect(b.powerCd).toBe(0);
    // Permafrost is simply there.
    expect(es.some((e) => e.slows.some((s) => s.src === 'permafrost'))).toBe(true);
  });

  test('the switch survives a wave boundary, an autosave and a restore', () => {
    const s = sandbox();
    // A Spire in the far corner, out of reach of the road: Heaven's Verdict strikes anywhere, its chains nowhere.
    s.invulnerable = true;
    const t = build(s, 'storm', 18, 3, 4, 'active');
    s.apply({ type: 'SetAutoCast', id: t.id, on: true });
    s.apply({ type: 'StartWave' });
    s.apply({ type: 'Dev', action: 'skipWave' });
    for (let i = 0; i < 60 * 30 && s.phase !== 'between'; i++) { s.step(); if (s.phase === 'wave') s.apply({ type: 'Dev', action: 'skipWave' }); }
    expect(s.phase).toBe('between');
    expect(s.waveIndex).toBe(1);
    expect(t.autoCast).toBe(true);
    const back = Sim.restore(JSON.parse(JSON.stringify(s.lastSnapshot)), { world: s.world, devEnabled: true });
    const tw = back.towers[0]!;
    expect(tw.autoCast).toBe(true);
    back.apply({ type: 'StartWave' });
    back.invulnerable = true;
    for (let i = 0; i < 60 * 40 && tw.powerCd === 0; i++) back.step();
    expect(tw.powerCd).toBeGreaterThan(0);
  });

  test('on a practice stage one enemy is enough, for every tower', () => {
    for (const id of IDS) {
      const sim = new Sim(
        { world: 'training', difficulty: 'medium', seed: 1, boosts: {}, towers: IDS, spells: [], champion: false, autoStart: false, endless: false, practice: { roles: ['soldier'], toughness: 'tough' } },
        { world: stageWorld('training') },
      );
      const spot = TOWERS[id].footprint === 2 ? { x: 5, z: 7 } : { x: 8, z: 10 };
      const t = build(sim, id, spot.x, spot.z, 4, 'active');
      if (id !== 'archer') build(sim, 'archer', 6, 10);
      sim.apply({ type: 'SetAutoCast', id: t.id, on: true });
      const fired: number[] = [];
      for (let i = 0; i < 60 * 240; i++) {
        sim.step();
        if (uses(sim.drainEvents(), t).length) fired.push(sim.tick);
      }
      expect(fired.length, id).toBeGreaterThanOrEqual(2);
    }
  });

  test('on a bonus stage it fires in an ordinary wave', () => {
    const sim = new Sim(
      { world: 'paradox', difficulty: 'easy', seed: 4, boosts: {}, towers: IDS, spells: [], champion: false, autoStart: true, endless: false },
      { world: stageWorld('paradox'), devEnabled: true },
    );
    sim.coins = 1e6;
    sim.invulnerable = true;
    const tile = sim.map.tiles.filter((tl) => sim.canPlace('storm', tl.x, tl.z))
      .sort((a, b) => sim.map.nearestDist(0, b.x, b.z, 2) - sim.map.nearestDist(0, a.x, a.z, 2))[0]!;
    const t = build(sim, 'storm', tile.x, tile.z, 4, 'active');
    sim.apply({ type: 'SetAutoCast', id: t.id, on: true });
    sim.apply({ type: 'StartWave' });
    let n = 0;
    for (let i = 0; i < 60 * 120; i++) { sim.step(); n += uses(sim.drainEvents(), t).length; }
    expect(n).toBeGreaterThanOrEqual(1);
  });
});

describe('the default (decision 34)', () => {
  const metas: Meta[] = [];
  afterEach(() => { for (const m of metas.splice(0)) m.dispose(); settings.value = { ...DEFAULT_SETTINGS }; });
  const open = (b: MemoryBackend): Meta => { const m = new Meta(b, () => new Date('2026-11-29T12:00:00.000Z')); metas.push(m); return m; };

  test('auto-cast is on for a new player', () => {
    expect(DEFAULT_SETTINGS.autoCast).toBe(true);
  });

  test('settings saved before the change switch over once, with the towers of a saved run; a later "off" is kept', () => {
    const backend = new MemoryBackend();
    const a = open(backend);
    a.createProfile(0, 'Rob');
    // A run saved mid-campaign by 1.2.1: one tower with an ACTIVE power, auto-cast off as it then defaulted.
    const sim = sandbox();
    build(sim, 'storm', SPOT.x, SPOT.z, 4, 'active');
    build(sim, 'frost', 12, 11, 4, 'alwaysOn');
    a.saveRun(sim.snapshot());
    a.dispose();
    const old = JSON.parse(backend.get(KEYS.settings)!);
    delete old.autoCastRev;
    old.settings.autoCast = false;
    backend.set(KEYS.settings, JSON.stringify(old));
    backend.remove(KEYS.backup(KEYS.settings));

    settings.value = { ...DEFAULT_SETTINGS };
    const b = open(backend);
    expect(settings.value.autoCast).toBe(true);
    expect(b.profile.value!.run!.towers.map((tw) => [tw.def, tw.autoCast])).toEqual([['storm', true], ['frost', false]]);
    settings.value = { ...settings.value, autoCast: false };
    b.dispose();

    settings.value = { ...DEFAULT_SETTINGS };
    open(backend);
    expect(settings.value.autoCast).toBe(false);
  });
});
