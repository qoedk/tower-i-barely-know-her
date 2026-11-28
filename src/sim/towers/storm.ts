import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

const struck = new Set<number>();

/** One chain: tower to `first`, then on to the nearest enemy not yet struck, losing `falloff` per jump. */
function chain(sim: Sim, t: Tower, first: Enemy, falloff: number): void {
  const s = t.stats;
  struck.clear();
  let fx = t.cx, fz = t.cz, dmg = s.damage!;
  let e: Enemy | null = first;
  for (let i = 0; i < s.chains! && e; i++) {
    struck.add(e.id);
    const ex = e.x, ez = e.z;
    sim.emit('fx', 'chain', e.id, i, fx, fz, ex, ez);
    sim.damage(e, dmg, 'elemental', 'storm', t);
    if (!e.dead && s.shockChance! > 0 && sim.rng.chance(s.shockChance!)) sim.stun(e, s.shockStun!);
    dmg *= 1 - falloff;
    fx = ex; fz = ez;
    e = null;
    let bd = s.jumpRange! * s.jumpRange!;
    for (const o of sim.enemies) {
      if (o.dead || struck.has(o.id)) continue;
      const d = (o.x - fx) ** 2 + (o.z - fz) ** 2;
      if (d <= bd) { bd = d; e = o; }
    }
  }
}

export const storm: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    // Heaven's Verdict: one bolt at a time on the strongest enemy this cast has not struck yet.
    if ((t.s.bolts ?? 0) > 0 && sim.tick >= t.s.boltNext!) {
      const P = sim.powerParams(t, 'active');
      const key = 'verdict' + t.id;
      t.s.bolts!--;
      t.s.boltNext = sim.tick + Math.max(1, Math.floor(sec(P.duration!) / P.targets!));
      let best: Enemy | null = null;
      for (const e of sim.enemies) if (!e.dead && e.c[key] !== t.s.boltCast && (!best || e.hp > best.hp)) best = e;
      if (best) {
        best.c[key] = t.s.boltCast!;
        sim.emit('fx', 'verdictBolt', best.id, 0, best.x, best.z);
        sim.damage(best, best.boss ? P.bossDamage! : P.damage!, 'elemental', 'storm', t);
      }
    }
    if (t.power === 'alwaysOn') {
      // Living Current: each enemy carries its own timer per spire, so a crowd is zapped one by one as it walks in.
      const P = sim.powerParams(t);
      const key = 'zap' + t.id, r2 = range * range;
      for (const e of sim.enemies) {
        if (e.dead || (e.c[key] ?? 0) > sim.tick || (e.x - t.cx) ** 2 + (e.z - t.cz) ** 2 > r2) continue;
        e.c[key] = sim.tick + sec(P.zapEvery!);
        sim.emit('fx', 'zap', e.id, 0, t.cx, t.cz, e.x, e.z);
        sim.damage(e, P.zap!, 'elemental', 'storm', t);
      }
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    const first = sim.pickTarget(t, range, true);
    if (!first) { t.cd = 0; return; }
    t.aim = Math.atan2(first.x - t.cx, first.z - t.cz);
    const falloff = t.power === 'alwaysOn' ? sim.powerParams(t).falloff! : s.falloff!;
    const x = first.x, z = first.z;
    // A forked cast starts its second chain on another enemy when there is one.
    const second = s.forks! >= 2 ? (sim.pickTarget(t, range, true, 0, (e) => e === first) ?? first) : null;
    chain(sim, t, first, falloff);
    if (second && !second.dead) chain(sim, t, second, falloff);
    t.hasFired = true;
    t.cd += sec(s.interval!);
    sim.emit('fire', 'storm', t.id, s.forks!, x, z);
  },

  usePower(sim, t) {
    if (!sim.enemies.some((e) => !e.dead)) return false;
    const P = sim.powerParams(t, 'active');
    t.s.bolts = P.targets!;
    t.s.boltNext = sim.tick;
    t.s.boltCast = sim.tick;
    sim.emit('fx', 'heavensVerdict', t.id, P.duration!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    let n = 0, boss = false;
    for (const e of sim.enemies) if (!e.dead) { n++; boss ||= e.kind === 'boss'; }
    return (n >= 5 || boss) && storm.usePower!(sim, t, t.cx, t.cz);
  },
};
