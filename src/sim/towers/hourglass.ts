import type { TowerBehaviour } from '../sim';
import { sec, type Enemy } from '../types';

const near: Enemy[] = [];
const chosen: Enemy[] = [];

export const hourglass: TowerBehaviour = {
  preUpdate(sim, t) {
    if (t.power !== 'alwaysOn') return;
    // Slow Hour quickens every tower in range, this one included. Strongest aura wins; they never add up.
    const P = sim.powerParams(t);
    const r = sim.towerRange(t), r2 = r * r;
    for (const o of sim.towers) {
      if ((o.cx - t.cx) ** 2 + (o.cz - t.cz) ** 2 > r2) continue;
      o.auraRate = Math.max(o.auraRate, P.rate!);
      o.auraCdRate = Math.max(o.auraCdRate, P.rate!);
    }
  },

  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    if (t.power === 'alwaysOn') {
      const P = sim.powerParams(t);
      for (const e of sim.inRange(t.cx, t.cz, range, true, near)) sim.holdSlow(e, 'slowHour', P.slow!);
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    chosen.length = 0;
    for (let i = 0; i < s.targets!; i++) {
      const e = sim.pickTarget(t, range, true, 0, (o) => chosen.includes(o));
      if (!e) break;
      chosen.push(e);
    }
    if (!chosen.length) { t.cd = 0; return; }
    const lead = chosen[0]!;
    t.aim = Math.atan2(lead.x - t.cx, lead.z - t.cz);
    sim.emit('fire', 'hourglass', t.id, chosen.length, lead.x, lead.z);
    for (const e of chosen) {
      if (s.entropy! > 0) {
        // Entropy takes a share of what is left, so it can weaken but never finish an enemy.
        const loss = e.hp * (e.boss ? s.entropyBoss! : s.entropy!);
        e.hp -= loss;
        t.dealt += loss;
      }
      sim.emit('fx', 'rewind', e.id, s.rewind!, e.x, e.z);
      sim.knockback(e, s.rewind!, true);
      if (s.daze! > 0) sim.applySlow(e, 'daze', s.daze!, s.dazeDuration!);
      sim.damage(e, s.damage!, 'arcane', undefined, t);
    }
    t.hasFired = true;
    t.cd += sec(s.interval!);
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    let any = false;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      any = true;
      sim.rewindTo(e, e.boss ? P.bossSeconds! : P.seconds!);
    }
    if (!any) return false;
    sim.emit('fx', 'yesterday', t.id, P.seconds!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    let n = 0;
    for (const e of sim.enemies) if (!e.dead) n++;
    return n >= 5 && hourglass.usePower!(sim, t, t.cx, t.cz);
  },
};
