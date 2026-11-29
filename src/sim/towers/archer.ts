import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Projectile, type Tower } from '../types';
import { worthCasting } from './autocast';

const near: Enemy[] = [];

function loose(sim: Sim, t: Tower, target: Enemy, mul: number): void {
  const s = t.stats;
  let dmg = s.damage! * mul;
  if (s.critChance! > 0 && sim.rng.chance(s.critChance!)) dmg *= s.critMul!;
  const p = sim.spawnProjectile(t, t.water ? 'bolt' : 'arrow', target, 0, 0, s.arrowSpeed!, dmg);
  p.a = t.power === 'alwaysOn' ? sim.powerParams(t).bounces! : 0;
  p.b = s.armourPierce!;
  p.c = -1;
}

export const archer: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    // Arrowstorm: arrows keep falling on the chosen circle for its duration.
    if ((t.s.stormUntil ?? 0) > sim.tick && sim.tick >= (t.s.stormNext ?? 0)) {
      const P = sim.powerParams(t, 'active');
      t.s.stormNext = sim.tick + Math.max(1, Math.floor(sec(P.duration!) / P.arrows!));
      sim.inRange(t.s.sx!, t.s.sz!, P.radius!, true, near);
      const a = sim.rng.next() * Math.PI * 2, r = Math.sqrt(sim.rng.next()) * P.radius!;
      let x = t.s.sx! + Math.cos(a) * r, z = t.s.sz! + Math.sin(a) * r;
      if (near.length) {
        const e = near[sim.rng.int(near.length)]!;
        x = e.x; z = e.z;
        sim.damage(e, P.damage!, 'physical', undefined, t, s.armourPierce!);
      }
      sim.emit('fx', 'arrowstormHit', t.id, 0, x, z);
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    const first = sim.pickTarget(t, sim.towerRange(t), true);
    if (!first) { t.cd = 0; return; }
    t.aim = Math.atan2(first.x - t.cx, first.z - t.cz);
    loose(sim, t, first, 1);
    if (s.arrows! >= 2) loose(sim, t, sim.pickTarget(t, sim.towerRange(t), true, 0, (e) => e === first) ?? first, s.secondMul!);
    t.hasFired = true;
    const speed = t.power === 'alwaysOn' ? 1 + sim.powerParams(t).speedBonus! : 1;
    t.cd += sec(s.interval!) / speed;
    sim.emit('fire', 'archer', t.id, s.arrows!, first.x, first.z);
  },

  onProjectileHit(sim, p: Projectile, t, e) {
    if (!e || !t) return;
    sim.damage(e, p.damage, 'physical', undefined, t, p.b);
    if (p.a <= 0) return;
    const P = sim.powerParams(t, 'alwaysOn');
    sim.inRange(e.x, e.z, P.bounceRange!, true, near);
    let next: Enemy | null = null, bd = Infinity;
    for (const o of near) {
      if (o === e || o.id === p.c) continue;
      const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
      if (d < bd) { bd = d; next = o; }
    }
    if (!next) return;
    const q = sim.spawnProjectile(t, p.kind, next, 0, 0, p.speed, p.damage * P.bounceMul!);
    q.x = e.x; q.z = e.z; q.a = p.a - 1; q.b = p.b; q.c = e.id;
  },

  usePower(sim, t, x, z) {
    t.s.stormUntil = sim.tick + sec(sim.powerParams(t, 'active').duration!);
    t.s.stormNext = sim.tick;
    t.s.sx = x; t.s.sz = z;
    sim.emit('fx', 'arrowstorm', t.id, sim.powerParams(t, 'active').radius!, x, z);
    return true;
  },

  autoCast(sim, t) {
    // Aim at the thickest knot of enemies: the circle centred on whoever has the most company, and of equals the
    // one nearest Her.
    const P = sim.powerParams(t, 'active');
    let best: Enemy | null = null, most = 0;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const n = sim.inRange(e.x, e.z, P.radius!, true, near).length;
      if (n > most || (n === most && best && sim.remaining(e) < sim.remaining(best))) { most = n; best = e; }
    }
    if (!best || !worthCasting(sim, sim.inRange(best.x, best.z, P.radius!, true, near))) return false;
    return archer.usePower!(sim, t, best.x, best.z);
  },
};
