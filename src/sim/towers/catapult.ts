import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { living, worthCasting } from './autocast';

const near: Enemy[] = [];
const pos = { x: 0, y: 0, z: 0 };

function impact(sim: Sim, t: Tower, x: number, z: number, radius: number, damage: number, stun: number): void {
  sim.inRange(x, z, radius, false, near);
  for (const e of [...near]) {
    sim.damage(e, damage, 'physical', undefined, t);
    if (stun > 0) sim.stun(e, stun);
  }
}

export const catapult: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    // Mountainfall: a boulder rolling back towards the entrance along one route.
    if (t.s.rolling) {
      const P = sim.powerParams(t, 'active');
      t.s.bDist = Math.max(t.s.bEnd!, t.s.bDist! - P.rollSpeed! / 60);
      sim.map.posAt(t.s.bRoute!, t.s.bDist, pos);
      const zone = sim.zones.find((zn) => zn.id === t.s.bZone);
      if (zone) { zone.x = pos.x; zone.z = pos.z; }
      for (const e of sim.enemies) {
        if (e.dead || e.flying || e.c.boulder === t.s.bZone) continue;
        if ((e.x - pos.x) ** 2 + (e.z - pos.z) ** 2 > P.width! * P.width!) continue;
        e.c.boulder = t.s.bZone!;
        sim.damage(e, P.damage!, 'physical', undefined, t);
        sim.stun(e, P.stun!);
      }
      if (t.s.bDist <= t.s.bEnd!) {
        t.s.rolling = 0;
        if (zone) zone.until = sim.tick;
      }
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    const target = sim.pickTarget(t, sim.towerRange(t), false, s.minRange!);
    if (!target) { t.cd = 0; return; }
    // Lead the shot: aim where the target will be when the stone lands.
    const flight = Math.hypot(target.x - t.cx, target.z - t.cz) / s.shotSpeed!;
    sim.map.posAt(target.route, target.dist + sim.speedOf(target) * flight, pos);
    t.aim = Math.atan2(pos.x - t.cx, pos.z - t.cz);
    sim.spawnProjectile(t, 'stone', null, pos.x, pos.z, s.shotSpeed!, s.damage!);
    t.hasFired = true;
    t.cd += sec(s.interval!);
    sim.emit('fire', 'catapult', t.id, 0, pos.x, pos.z);
  },

  onProjectileHit(sim, p, t) {
    if (!t) return;
    const s = t.stats;
    impact(sim, t, p.x, p.z, s.radius!, p.damage, s.stun!);
    sim.emit('fx', 'stoneImpact', t.id, s.radius!, p.x, p.z);
    sim.noise(p.x, p.z, 3, 'impact');
    for (let i = 0; i < s.fragments!; i++) {
      const a = sim.rng.next() * Math.PI * 2;
      const fx = p.x + Math.cos(a) * 1.1, fz = p.z + Math.sin(a) * 1.1;
      impact(sim, t, fx, fz, s.fragmentRadius!, p.damage * s.fragmentMul!, 0);
      sim.emit('fx', 'fragment', t.id, s.fragmentRadius!, fx, fz);
    }
    if (t.power === 'alwaysOn') {
      const P = sim.powerParams(t);
      sim.addZone('rubble', t, p.x, p.z, s.radius!, P.duration!, P.slow!, P.dps!);
    }
  },

  usePower(sim, t, x, z) {
    const P = sim.powerParams(t, 'active');
    if (Math.hypot(x - t.cx, z - t.cz) > P.castRange!) return false;
    for (const r of sim.map.groundRoutes) {
      const ri = sim.map.routes.indexOf(r);
      const d = sim.map.nearestDist(ri, x, z, 0.8);
      if (d < 0) continue;
      t.s.rolling = 1;
      t.s.bRoute = ri;
      t.s.bDist = d;
      t.s.bEnd = Math.max(0, d - P.roll!);
      t.s.bZone = sim.addZone('boulder', t, x, z, P.width!, 30, 0, 0).id;
      sim.emit('fx', 'mountainfall', t.id, 0, x, z);
      sim.noise(x, z, 3, 'impact');
      return true;
    }
    return false;
  },

  autoCast(sim, t) {
    // Drop the boulder on whoever in reach has the most ground enemies on the stretch it would roll back over
    // (of equals, the one nearest Her).
    const P = sim.powerParams(t, 'active');
    const stretch = (e: Enemy): Enemy[] =>
      living(sim, near, (o) => !o.flying && o.route === e.route && o.dist <= e.dist && o.dist >= e.dist - P.roll!);
    let best: Enemy | null = null, most = 0;
    for (const e of sim.enemies) {
      if (e.dead || e.flying || Math.hypot(e.x - t.cx, e.z - t.cz) > P.castRange!) continue;
      const n = stretch(e).length;
      if (n > most || (n === most && best && sim.remaining(e) < sim.remaining(best))) { most = n; best = e; }
    }
    if (!best || !worthCasting(sim, stretch(best))) return false;
    return catapult.usePower!(sim, t, best.x, best.z);
  },
};
