import { TOWERS } from '../../data/towers';
import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { living, worthCasting } from './autocast';

const near: Enemy[] = [];
const taken = new Set<number>();
/** Scratch keys for the rest timers of cranes that have come home. */
const REST = Array.from({ length: 16 }, (_, i) => 'rest' + i);
/** Ticks between applications of the two crane powers; damage is scaled to match. */
const STEP = 6;

/** Count this loft's cranes in the air and note which enemies they are already diving at. */
function aloft(sim: Sim, t: Tower): number {
  let n = 0;
  taken.clear();
  for (const p of sim.projectiles) {
    if (p.dead || p.owner !== t.id || p.kind !== 'crane') continue;
    n++;
    if (p.b === 0 && p.target >= 0) taken.add(p.target);
  }
  return n;
}

/** Flyers first, and spread out: a crane only doubles up when every enemy in range already has one. */
function pick(sim: Sim, t: Tower): Enemy | null {
  const r = sim.towerRange(t);
  return (
    sim.pickTarget(t, r, true, 0, (e) => !e.flying || taken.has(e.id)) ??
    sim.pickTarget(t, r, true, 0, (e) => taken.has(e.id)) ??
    sim.pickTarget(t, r, true, 0, (e) => !e.flying) ??
    sim.pickTarget(t, r, true)
  );
}

function launch(sim: Sim, t: Tower, target: Enemy, x: number, z: number): void {
  const p = sim.spawnProjectile(t, 'crane', target, 0, 0, t.stats.speed!, t.stats.damage!);
  p.x = x; p.z = z;
}

function home(sim: Sim, t: Tower, x: number, z: number): void {
  const p = sim.spawnProjectile(t, 'crane', null, t.cx, t.cz, t.stats.speed!, 0);
  p.x = x; p.z = z; p.b = 1;
}

/** Lofts that hold Paper Wards right now. One that is silenced, frozen or stunned does not count: its crane rests. */
function wardLofts(sim: Sim): number {
  let n = 0;
  for (const t of sim.towers) if (t.def === 'crane' && t.power === 'alwaysOn' && sim.tick >= t.disabledUntil) n++;
  return n;
}

/**
 * Great cranes circling Her: two for the first loft with Paper Wards and one more for each further loft. Counted
 * afresh from the towers that hold the power now, so it needs no saving and follows a sale or a lost power at once.
 * The view draws this many.
 */
export function greatCranes(sim: Sim): number {
  const n = wardLofts(sim);
  if (n === 0) return 0;
  const P = TOWERS.crane.powers.alwaysOn.params;
  return P.cranesFirst! + (n - 1) * P.cranesEach!;
}

export const crane: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    if ((t.s.swarmUntil ?? 0) > sim.tick && (sim.tick + t.id) % STEP === 0) {
      const P = sim.powerParams(t, 'active');
      for (let i = 0, n = sim.enemies.length; i < n; i++) {
        const e = sim.enemies[i]!;
        if (e.dead) continue;
        sim.mark(e, P.mark!);
        sim.damage(e, ((e.flying ? P.dps! * P.flyerMul! : P.dps!) * STEP) / 60, 'physical', undefined, t, 0, true);
      }
    }
    if (t.power === 'alwaysOn') {
      const P = sim.powerParams(t);
      for (const e of sim.enemies) if (!e.dead && e.flying) sim.mark(e, P.mark!);
      if ((sim.tick + t.id) % STEP === 0) {
        const m = sim.map.monument;
        // The flock is everybody's: each loft that holds the power carries an equal part of its damage, so the total
        // follows the number of great cranes whichever loft was built or upgraded first.
        const flock = wardLofts(sim);
        const dps = (greatCranes(sim) * P.dpsPerCrane!) / Math.max(1, flock);
        const share = (dps * STEP) / 60 / Math.max(1, sim.inRange(m.x, m.z, P.radius!, true, near).length);
        for (const e of [...near]) sim.damage(e, share, 'physical', undefined, t, 0, true);
      }
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0 || !sim.enemies.length) return;
    let busy = aloft(sim, t);
    for (let i = 0; i < REST.length; i++) if ((t.s[REST[i]!] ?? 0) > sim.tick) busy++;
    if (busy >= s.cranes!) return;
    const target = pick(sim, t);
    if (!target) return;
    t.aim = Math.atan2(target.x - t.cx, target.z - t.cz);
    launch(sim, t, target, t.cx, t.cz);
    t.hasFired = true;
    t.cd = sec(s.launchGap!);
    sim.emit('fire', 'crane', t.id, target.flying ? 1 : 0, target.x, target.z);
  },

  onProjectileHit(sim, p, t, e) {
    if (!t) return;
    const s = t.stats;
    if (p.b === 1) {
      // Home again: rest on a free perch before the next flight.
      for (let i = 0; i < REST.length; i++)
        if ((t.s[REST[i]!] ?? 0) <= sim.tick) {
          t.s[REST[i]!] = sim.tick + Math.ceil(sec(s.relaunch!) / sim.towerRate(t));
          break;
        }
      return;
    }
    if (!e) {
      // The target died on the way out: dive at something else rather than fly home empty.
      aloft(sim, t);
      const next = pick(sim, t);
      if (next) launch(sim, t, next, p.x, p.z);
      else home(sim, t, p.x, p.z);
      return;
    }
    sim.emit('fx', 'craneHit', e.id, 0, e.x, e.z);
    // The dive lands first; the Mark it leaves is for whatever hits next.
    sim.damage(e, e.flying ? p.damage * s.flyerMul! : p.damage, 'physical', undefined, t);
    sim.mark(e, s.mark!);
    if (s.bleedDps! > 0) sim.bleed(e, s.bleedDps!, s.bleedDuration!);
    home(sim, t, p.x, p.z);
  },

  usePower(sim, t) {
    if (!sim.enemies.some((e) => !e.dead)) return false;
    const P = sim.powerParams(t, 'active');
    t.s.swarmUntil = sim.tick + sec(P.duration!);
    sim.emit('fx', 'murmuration', t.id, P.duration!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    return worthCasting(sim, living(sim, near)) && crane.usePower!(sim, t, t.cx, t.cz);
  },
};
