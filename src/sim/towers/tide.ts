import type { Sim, TowerBehaviour } from '../sim';
import { AUTOCAST } from '../../data/towers/autocast';
import { sec, type Enemy, type Tower } from '../types';
import { living, worthCasting } from './autocast';

const near: Enemy[] = [];

/** Brutes and bosses are never swept; before Breaker only Runners are. */
const sweepable = (e: Enemy, all: boolean, below: number): boolean =>
  !e.boss && e.kind !== 'brute' && (all || e.kind === 'runner') && e.hp < e.maxHp * below;

function wave(sim: Sim, t: Tower, index: number): void {
  const s = t.stats;
  const range = sim.towerRange(t);
  for (const e of [...sim.inRange(t.cx, t.cz, range, false, near)]) {
    sim.damage(e, s.damage!, 'elemental', 'tide', t);
    if (e.dead) continue;
    if (sweepable(e, s.sweepAll! > 0, s.sweepBelow!)) { sim.sweep(e, t); continue; }
    if (s.push! > 0) sim.knockback(e, s.push!);
    sim.soak(e, s.soak!);
    if (s.soakSlow! > 0) sim.applySlow(e, 'undertow', s.soakSlow!, s.soak!, 'tide');
  }
  sim.emit('fire', 'tide', t.id, index, t.cx, t.cz, range);
}

export const tide: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    if (t.power === 'alwaysOn') {
      // High Tide. Time in the flood is counted once a tick however many floods overlap.
      const P = sim.powerParams(t);
      for (const e of [...sim.inRange(t.cx, t.cz, range, false, near)]) {
        sim.holdSlow(e, 'highTide', P.slow!);
        sim.soak(e, P.hold!);
        if (e.c.floodAt !== sim.tick) {
          e.c.floodAt = sim.tick;
          e.c.flood = (e.c.flood ?? 0) + 1;
        }
        if (e.c.flood! >= sec(P.dwell!) && sweepable(e, true, P.sweepBelow!)) sim.sweep(e, t);
      }
    }
    if (t.water) {
      // The Water wheel: everyone on the ground within reach stays Soaked for as long as they are there.
      for (const e of sim.inRange(t.cx, t.cz, range, false, near)) {
        sim.soak(e, s.hold!);
        if (s.soakSlow! > 0) sim.holdSlow(e, 'millrace', s.soakSlow!);
      }
    }
    if ((t.s.second ?? 0) > 0 && sim.tick >= t.s.second!) {
      t.s.second = 0;
      wave(sim, t, 1);
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    if (!sim.inRange(t.cx, t.cz, range, false, near).length) { t.cd = 0; return; }
    wave(sim, t, 0);
    if (s.waves! >= 2) t.s.second = sim.tick + sec(s.waveGap!);
    t.hasFired = true;
    t.cd += sec(s.interval!);
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    let any = false;
    for (let i = 0, n = sim.enemies.length; i < n; i++) {
      const e = sim.enemies[i]!;
      if (e.dead || e.flying) continue;
      any = true;
      sim.damage(e, P.damage!, 'elemental', 'tide', t);
      if (e.dead) continue;
      // The power states its own distances for the heavy, so control resistance is not applied on top.
      sim.knockback(e, e.boss ? P.carryBoss! : e.kind === 'brute' ? P.carryBrute! : P.carry!, false, true);
      sim.soak(e, P.soak!);
    }
    if (!any) return false;
    sim.emit('fx', 'tsunami', t.id, P.carry!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    // Only those who have come far enough to be carried a worthwhile way count.
    const far = sim.powerParams(t, 'active').carry! * AUTOCAST.minCarry;
    return worthCasting(sim, living(sim, near, (e) => !e.flying && e.dist >= far)) && tide.usePower!(sim, t, t.cx, t.cz);
  },
};
