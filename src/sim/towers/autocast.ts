import { AUTOCAST } from '../../data/towers/autocast';
import type { Sim } from '../sim';
import type { Enemy } from '../types';

/**
 * The one rule every tower's auto-cast shares (§7.0, decision 34). `affected` is who the power would touch right
 * now. It is worth casting for a crowd, for a boss or mini-boss, or for anyone about to reach Her.
 */
export function worthCasting(sim: Sim, affected: readonly Enemy[]): boolean {
  if (!affected.length) return false;
  if (affected.length >= (sim.practice ? AUTOCAST.practiceCrowd : AUTOCAST.crowd)) return true;
  for (const e of affected) if (e.kind === 'boss' || e.kind === 'miniBoss' || sim.remaining(e) <= AUTOCAST.lastStand) return true;
  return false;
}

/** Every living enemy that passes `keep`, into `out`. */
export function living(sim: Sim, out: Enemy[], keep?: (e: Enemy) => boolean): Enemy[] {
  out.length = 0;
  for (const e of sim.enemies) if (!e.dead && (!keep || keep(e))) out.push(e);
  return out;
}

/** Whether some tower that attacks has this enemy within its reach: powers that only help towers wait for that. */
export function engaged(sim: Sim, e: Enemy): boolean {
  for (const t of sim.towers) {
    const range = t.stats.range;
    if (!range || sim.tick < t.disabledUntil || (e.flying && !sim.towerDef(t).hitsAir)) continue;
    const r = sim.towerRange(t);
    if ((e.x - t.cx) ** 2 + (e.z - t.cz) ** 2 <= r * r) return true;
  }
  return false;
}
