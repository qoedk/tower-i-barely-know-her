import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { worthCasting } from './autocast';

const near: Enemy[] = [];

/** Enemies Unmaking would touch: `out` gets the strongest non-boss enemies, the return value is a boss in range. */
function doomed(sim: Sim, t: Tower, out: Enemy[]): Enemy | null {
  const P = sim.powerParams(t, 'active');
  let boss: Enemy | null = null;
  out.length = 0;
  for (const e of sim.inRange(t.cx, t.cz, sim.towerRange(t), true, near)) {
    if (e.boss) boss = boss && boss.kind === 'boss' ? boss : e;
    else out.push(e);
  }
  out.sort((a, b) => b.hp - a.hp || a.id - b.id);
  if (out.length > P.targets!) out.length = P.targets!;
  return boss;
}

const victims: Enemy[] = [];

export const arcane: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    if (t.power === 'alwaysOn') {
      // Open Eye: both effects are held for a moment and renewed every tick, so they end when the enemy leaves.
      const P = sim.powerParams(t);
      for (const e of sim.inRange(t.cx, t.cz, range, true, near)) {
        sim.sunder(e, P.hold!, true);
        sim.amplify(e, P.amp!, P.hold!);
      }
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    const target = sim.pickTarget(t, range, true);
    if (!target) { t.cd = 0; return; }
    t.aim = Math.atan2(target.x - t.cx, target.z - t.cz);
    const p = sim.spawnProjectile(t, 'orb', target, 0, 0, s.orbSpeed!, s.damage!);
    p.a = s.pierce!;
    p.b = p.c = -1;
    t.hasFired = true;
    t.cd += sec(s.interval!);
    sim.emit('fire', 'arcane', t.id, 0, target.x, target.z);
  },

  onProjectileHit(sim, p, t, e) {
    if (!e || !t) return;
    const s = t.stats;
    // Hex first, so the bolt that kills also sets off the burst; Sunder last, so this bolt still bites Armour.
    if (s.hexPct! > 0) sim.hex(e, s.hexPct!, s.hexDuration!);
    sim.emit('fx', 'orbHit', e.id, 0, e.x, e.z);
    sim.damage(e, p.damage, 'arcane', undefined, t);
    sim.sunder(e, s.sunder!, s.sunderWard! > 0);
    if (p.a <= 0) return;
    let next: Enemy | null = null, bd = Infinity;
    for (const o of sim.inRange(e.x, e.z, s.pierceRange!, true, near)) {
      if (o === e || o.id === p.b || o.id === p.c) continue;
      const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
      if (d < bd) { bd = d; next = o; }
    }
    if (!next) return;
    const q = sim.spawnProjectile(t, 'orb', next, 0, 0, p.speed, p.damage);
    q.x = e.x; q.z = e.z; q.a = p.a - 1; q.b = p.c; q.c = e.id;
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    const boss = doomed(sim, t, victims);
    if (!boss && !victims.length) return false;
    sim.emit('fx', 'unmaking', t.id, victims.length, t.cx, t.cz, sim.towerRange(t));
    for (const e of victims) {
      sim.emit('fx', 'unmade', e.id, 0, e.x, e.z);
      t.dealt += e.hp;
      sim.kill(e, t);
    }
    if (boss && !boss.dead) {
      // A flat share of maximum health: no table, affinity or status changes it.
      const loss = boss.maxHp * P.bossPct!;
      sim.emit('fx', 'unmade', boss.id, 1, boss.x, boss.z);
      boss.hp -= loss;
      t.dealt += loss;
      if (boss.hp <= 0) sim.kill(boss, t);
    }
    return true;
  },

  autoCast(sim, t) {
    const boss = doomed(sim, t, victims);
    if (boss) victims.push(boss);
    return worthCasting(sim, victims) && arcane.usePower!(sim, t, t.cx, t.cz);
  },
};
