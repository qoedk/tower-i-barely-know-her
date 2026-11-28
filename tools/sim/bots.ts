import { TOWERS } from '../../src/data/towers';
import type { PowerChoice, TowerId } from '../../src/data/types';
import { Rng } from '../../src/sim/rng';
import type { Sim } from '../../src/sim/sim';
import type { Tower } from '../../src/sim/types';
import type { Bot } from './runner';

interface Spot { x: number; z: number; cover: number; high: boolean }

/** Buildable anchors for a footprint, scored by how many path points a range of `r` tiles would cover. */
function spots(sim: Sim, id: TowerId, r: number): Spot[] {
  const fp = TOWERS[id].footprint;
  const off = (fp - 1) / 2;
  const out: Spot[] = [];
  for (let z = 0; z < sim.map.depth; z++)
    for (let x = 0; x < sim.map.width; x++) {
      if (!sim.canPlace(id, x, z)) continue;
      const high = sim.map.tile(x, z)!.type === 'HIGH';
      const rr = r * (high ? 1.15 : 1);
      let cover = 0;
      for (const route of sim.map.groundRoutes)
        for (const p of route.points) if ((p.x - x - off) ** 2 + (p.z - z - off) ** 2 <= rr * rr) cover++;
      out.push({ x, z, cover, high });
    }
  return out.sort((a, b) => b.cover - a.cover);
}

function startIfWaiting(sim: Sim): void {
  if (sim.phase === 'prepare' || sim.phase === 'between') sim.apply({ type: 'StartWave' });
}

function usePowers(sim: Sim): void {
  if (sim.phase !== 'wave' || sim.enemies.length < 3) {
    if (sim.bossId < 0) return;
  }
  let lead = sim.enemies[0];
  for (const e of sim.enemies) if (!e.flying && (!lead || sim.remaining(e) < sim.remaining(lead) || lead.flying)) lead = e;
  if (!lead) return;
  for (const t of sim.towers)
    if (t.power === 'active' && t.powerCd <= 0) sim.apply({ type: 'UsePower', id: t.id, x: lead.x, z: lead.z });
  if (sim.favour >= 100 && !sim.championUsed && (sim.bossId >= 0 || sim.lives < sim.maxLives * 0.5)) sim.apply({ type: 'SummonChampion' });
  else if (sim.favour >= 50 && sim.remaining(lead) < 10) sim.apply({ type: 'CastSpell', spell: 'fallingStar', x: lead.x, z: lead.z });
}

/** Builds the cheapest tower on random valid tiles near the path and upgrades at random. */
export function naiveBot(seed: number): Bot {
  const rng = new Rng(seed ^ 0xa5a5);
  return (sim) => {
    startIfWaiting(sim);
    const cheapest = [...sim.config.towers].sort((a, b) => TOWERS[a].cost - TOWERS[b].cost)[0]!;
    if (rng.chance(0.5) && sim.towers.length) {
      const t = sim.towers[rng.int(sim.towers.length)]!;
      if (t.tier < 4) sim.apply({ type: 'Upgrade', id: t.id });
      else if (!t.power) sim.apply({ type: 'ChoosePower', id: t.id, choice: rng.chance(0.5) ? 'active' : 'alwaysOn' });
    } else if (sim.coins >= sim.price(TOWERS[cheapest].cost, 'build')) {
      const near = spots(sim, cheapest, 2.5).filter((s) => s.cover > 0);
      const s = near[rng.int(Math.max(1, near.length))];
      if (s) sim.apply({ type: 'PlaceTower', tower: cheapest, x: s.x, z: s.z });
    }
  };
}

export interface CompetentOptions {
  /** Force the power picked for one tower type, for the paired superpower runs of §22.3. */
  force?: { tower: TowerId; choice: PowerChoice };
  /** Shuffle preferences a little so different seeds field different builds. */
  jitter?: number;
}

/** Greedy and sensible: covers the path, uses high ground, answers affinities and defences, saves for tier five. */
export function competentBot(seed: number, opts: CompetentOptions = {}): Bot {
  const rng = new Rng(seed ^ 0x51ed);
  const taste = new Map<TowerId, number>();
  const jitter = opts.jitter ?? 0.35;
  const pick = new Map<number, PowerChoice>();
  return (sim) => {
    startIfWaiting(sim);
    usePowers(sim);
    if (taste.size === 0) for (const id of sim.config.towers) taste.set(id, 1 + (rng.next() - 0.5) * 2 * jitter);
    const wave = sim.waveIndex + 1;
    for (let guard = 0; guard < 4; guard++) {
      const dmg = sim.towers.filter((t) => TOWERS[t.def].family !== 'support');
      const air = sim.towers.filter((t) => TOWERS[t.def].hitsAir && TOWERS[t.def].family !== 'support').length;
      const want = Math.min(14, 2 + Math.floor(wave * 0.9));
      // Finish towers we have started before spreading thinner; save for a power once one is at tier 4.
      const ready = sim.towers.filter((t) => t.tier === 4 && !t.power).sort((a, b) => b.dealt - a.dealt)[0];
      if (ready && wave >= 5) {
        let choice = pick.get(ready.id);
        if (!choice) {
          choice = opts.force && opts.force.tower === ready.def ? opts.force.choice : rng.chance(0.5) ? 'active' : 'alwaysOn';
          pick.set(ready.id, choice);
        }
        if (sim.coins >= sim.nextCost(ready, choice)) { sim.apply({ type: 'ChoosePower', id: ready.id, choice }); continue; }
        if (sim.towers.length >= 4) return;
      }
      const upg = sim.towers.filter((t) => t.tier < 4).sort((a, b) => value(sim, b) - value(sim, a))[0];
      const needBuild = sim.towers.length < want || (air === 0 && wave >= 2);
      if (needBuild) {
        const id = chooseType(sim, taste, air, dmg.length);
        const cost = id ? sim.price(TOWERS[id].cost, 'build') : Infinity;
        if (id && sim.coins >= cost) {
          const s = bestSpot(sim, id);
          if (s && sim.apply({ type: 'PlaceTower', tower: id, x: s.x, z: s.z })) continue;
        }
        // Cannot afford the build yet: upgrade only if clearly cheap, otherwise wait.
        if (upg && sim.nextCost(upg) <= sim.coins * 0.5 && sim.towers.length >= 2) { sim.apply({ type: 'Upgrade', id: upg.id }); continue; }
        return;
      }
      if (upg && sim.coins >= sim.nextCost(upg)) { sim.apply({ type: 'Upgrade', id: upg.id }); continue; }
      return;
    }
  };
}

/** Rough worth of upgrading a tower: how much it has already been doing, per coin of the next step. */
function value(sim: Sim, t: Tower): number {
  return (t.dealt + 50 + t.tier * 40) / Math.max(1, sim.nextCost(t));
}

function chooseType(sim: Sim, taste: Map<TowerId, number>, air: number, damageTowers: number): TowerId | null {
  let best: TowerId | null = null, bestScore = -Infinity;
  const counts = new Map<TowerId, number>();
  for (const t of sim.towers) counts.set(t.def, (counts.get(t.def) ?? 0) + 1);
  for (const id of sim.config.towers) {
    const def = TOWERS[id];
    const n = counts.get(id) ?? 0;
    let score = taste.get(id) ?? 1;
    if (def.element && sim.world.fears === def.element) score *= 1.6;
    if (def.element && sim.world.shrugsOff === def.element) score *= 0.4;
    if (def.family === 'support') score *= damageTowers >= 3 && n === 0 ? 1.5 : 0.1;
    if (!def.hitsAir && air === 0) score *= 0.5;
    if (def.hitsAir && def.family !== 'support' && air === 0) score *= 2;
    score /= 1 + n * 0.9;
    score *= 1 - Math.min(0.5, def.cost / Math.max(def.cost, sim.coins) - 1 + 0.5);
    if (score > bestScore) { bestScore = score; best = id; }
  }
  return best;
}

function bestSpot(sim: Sim, id: TowerId): Spot | undefined {
  const def = TOWERS[id];
  const r = def.base.range ?? def.base.aura ?? 3;
  const list = spots(sim, id, r);
  if (def.family === 'support') {
    // Stand where the most damage towers are within the aura.
    return list.sort((a, b) => nearTowers(sim, b, r) - nearTowers(sim, a, r))[0];
  }
  // Prefer later stretches slightly, so leaks get a second look.
  return list[0];
}

function nearTowers(sim: Sim, s: Spot, r: number): number {
  let n = 0;
  for (const t of sim.towers) if ((t.cx - s.x) ** 2 + (t.cz - s.z) ** 2 <= r * r) n++;
  return n;
}

/** Randomised build orders, to hunt for degenerate strategies. */
export function explorerBot(seed: number): Bot {
  const rng = new Rng(seed ^ 0xe791);
  const order = (ids: TowerId[]) => [...ids].sort(() => rng.next() - 0.5);
  let favourites: TowerId[] = [];
  return (sim) => {
    startIfWaiting(sim);
    usePowers(sim);
    if (!favourites.length) favourites = order(sim.config.towers).slice(0, 1 + rng.int(3));
    for (let guard = 0; guard < 3; guard++) {
      const roll = rng.next();
      if (roll < 0.45 || sim.towers.length === 0) {
        const id = favourites[rng.int(favourites.length)]!;
        if (sim.coins < sim.price(TOWERS[id].cost, 'build')) return;
        const list = spots(sim, id, TOWERS[id].base.range ?? 3).slice(0, 6);
        const s = list[rng.int(Math.max(1, list.length))];
        if (!s || !sim.apply({ type: 'PlaceTower', tower: id, x: s.x, z: s.z })) return;
      } else {
        const t = sim.towers[rng.int(sim.towers.length)]!;
        if (t.tier < 4) { if (!sim.apply({ type: 'Upgrade', id: t.id })) return; }
        else if (!t.power) { if (!sim.apply({ type: 'ChoosePower', id: t.id, choice: rng.chance(0.5) ? 'active' : 'alwaysOn' })) return; }
      }
    }
  };
}
