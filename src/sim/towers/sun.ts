import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { living, worthCasting } from './autocast';

const near: Enemy[] = [];
/** Ticks between applications of the beam. Damage is scaled to match, so the total per second is unchanged. */
const STEP = 6;

function scorch(sim: Sim, t: Tower, e: Enemy, dps: number): void {
  const s = t.stats;
  // Burn goes on first so that a kill by the beam still lets Kindle's fire jump.
  sim.burn(e, s.burnDps!, s.burnDuration!, s.burnJump! > 0);
  sim.damage(e, (dps * STEP) / 60, 'elemental', 'sun', t, 0, true);
}

export const sun: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    const day = t.power === 'alwaysOn';
    const beat = (sim.tick + t.id) % STEP === 0;
    // Supernova: the sweep runs from Her back to each entrance, so the leaders are caught first.
    if ((t.s.novaUntil ?? 0) > 0) {
      const P = sim.powerParams(t, 'active');
      const start = t.s.novaStart!, key = 'nova' + t.id;
      const f = Math.min(1, (sim.tick - start) / (t.s.novaUntil! - start));
      for (let i = 0, n = sim.enemies.length; i < n; i++) {
        const e = sim.enemies[i]!;
        if (e.dead || e.c[key] === start || e.dist < sim.map.routes[e.route]!.length * (1 - f)) continue;
        e.c[key] = start;
        sim.emit('fx', 'supernovaHit', e.id, 0, e.x, e.z);
        sim.burn(e, P.burnDps!, P.burnDuration!, s.burnJump! > 0);
        sim.damage(e, P.damage!, 'elemental', 'sun', t);
      }
      if (sim.tick >= t.s.novaUntil!) t.s.novaUntil = 0;
    }
    if (day && beat) {
      const P = sim.powerParams(t);
      for (const e of sim.inRange(t.cx, t.cz, range, true, near)) sim.burn(e, P.burnDps!, P.burnDuration!, s.burnJump! > 0);
    }
    // The beam stays on its target until it dies or leaves; only then does the targeting mode choose again.
    let target = sim.enemy(t.s.target ?? -1);
    if (target && (target.x - t.cx) ** 2 + (target.z - t.cz) ** 2 > range * range) target = undefined;
    if (!target) {
      target = sim.pickTarget(t, range, true) ?? undefined;
      t.s.target = target ? target.id : -1;
      if (!day) t.s.ramp = 0;
    }
    const step = sim.towerRate(t) / sec(s.rampTime!);
    if (!target) {
      // Daybreak keeps the ramp across targets; with nothing to burn it cools as fast as it warmed.
      t.s.ramp = day ? Math.max(0, (t.s.ramp ?? 0) - step) : 0;
      return;
    }
    t.s.ramp = Math.min(1, (t.s.ramp ?? 0) + step);
    t.aim = Math.atan2(target.x - t.cx, target.z - t.cz);
    if (!beat) return;
    const dps = (s.dpsMin! + (s.dpsMax! - s.dpsMin!) * t.s.ramp) * sim.towerRate(t);
    const x = target.x, z = target.z;
    const second = s.beams! >= 2 ? sim.pickTarget(t, range, true, 0, (e) => e === target) : null;
    scorch(sim, t, target, dps);
    if (second) {
      sim.emit('fx', 'beamSplit', second.id, t.s.ramp, second.x, second.z);
      scorch(sim, t, second, dps * s.splitMul!);
    }
    t.hasFired = true;
    sim.emit('fire', 'sun', t.id, t.s.ramp, x, z);
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    t.s.novaStart = sim.tick;
    t.s.novaUntil = sim.tick + sec(P.duration!);
    sim.emit('fx', 'supernova', t.id, P.duration!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    return worthCasting(sim, living(sim, near)) && sun.usePower!(sim, t, t.cx, t.cz);
  },
};
