import { FAVOUR } from '../../src/data/economy';
import { ENEMIES } from '../../src/data/enemies';
import { TOWERS } from '../../src/data/towers';
import type { PowerChoice, TowerId } from '../../src/data/types';
import { Rng } from '../../src/sim/rng';
import type { Sim } from '../../src/sim/sim';
import type { Enemy, Tower } from '../../src/sim/types';
import type { Bot } from './runner';

export interface Spot { x: number; z: number; cover: number; high: boolean; water: boolean; byRoute: number[] }

/**
 * Buildable anchors for a footprint, scored by how many path points a range of `r` tiles would cover.
 * `weights` (one per ground route) lets a caller favour an entrance that is thinly defended on a two-entrance map.
 */
function spots(sim: Sim, id: TowerId, r: number, weights?: number[]): Spot[] {
  const fp = TOWERS[id].footprint;
  const off = (fp - 1) / 2;
  const out: Spot[] = [];
  for (let z = 0; z < sim.map.depth; z++)
    for (let x = 0; x < sim.map.width; x++) {
      // The bots keep to land: water forms (decision 39) are the player's to try, and the balance runs stay as pinned.
      if (sim.siteFor(id, x, z) !== 'land') continue;
      const high = sim.map.tile(x, z)!.type === 'HIGH';
      const rr = r * (high ? 1.15 : 1);
      let cover = 0;
      const byRoute = sim.map.groundRoutes.map((route, i) => {
        let n = 0;
        for (const p of route.points) if ((p.x - x - off) ** 2 + (p.z - z - off) ** 2 <= rr * rr) n++;
        cover += n * (weights?.[i] ?? 1);
        return n;
      });
      out.push({ x, z, cover, high, water: sim.map.besideWater(x, z, fp), byRoute });
    }
  return out.sort((a, b) => b.cover - a.cover);
}

/** One weight per ground route: routes that few damage towers can reach count for more. */
function routeWeights(sim: Sim): number[] {
  const routes = sim.map.groundRoutes;
  if (routes.length < 2) return routes.map(() => 1);
  const reach = routes.map((route) => {
    let n = 0;
    for (const t of sim.towers) {
      if (TOWERS[t.def].family === 'support') continue;
      const r = sim.towerRange(t);
      if (route.points.some((p) => (p.x - t.cx) ** 2 + (p.z - t.cz) ** 2 <= r * r)) n++;
    }
    return n;
  });
  const most = Math.max(...reach);
  return reach.map((n) => 1 + (most - n) / (most + 1));
}

/** The enemy closest to Her; ground enemies first when `groundOnly` is set and any exist. */
function leader(sim: Sim, groundOnly = false): Enemy | undefined {
  let lead: Enemy | undefined;
  for (const pass of groundOnly ? [true, false] : [false]) {
    for (const e of sim.enemies) {
      if (e.dead || (pass && e.flying)) continue;
      if (!lead || sim.remaining(e) < sim.remaining(lead)) lead = e;
    }
    if (lead) break;
  }
  return lead;
}

/** Centre of the densest knot of enemies within `radius`, as a player would aim an area spell. */
function densest(sim: Sim, radius: number): { x: number; z: number; n: number } | null {
  let best: { x: number; z: number; n: number } | null = null;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    let n = 0;
    for (const o of sim.enemies) if (!o.dead && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= radius * radius) n++;
    if (!best || n > best.n) best = { x: e.x, z: e.z, n };
  }
  return best;
}

function startIfWaiting(sim: Sim): void {
  if (sim.phase === 'prepare' || sim.phase === 'between') sim.apply({ type: 'StartWave' });
}

/** Tiles from Her at which the bot treats an enemy as about to get through. */
const DANGER_TILES = 5;
/** The Champion walks out from Her, so he is called once a boss is within this many tiles of Her. */
const CHAMPION_TILES = 16;

/**
 * Favour, as a player who has met a boss before would spend it. Early waves: Falling Star on a good knot. From the
 * wave before a boss, the meter is kept for the boss (a Falling Star on the mini-boss, the Champion for the boss),
 * and is otherwise spent only to stop a leak.
 */
function spendFavour(sim: Sim, lead: Enemy): void {
  const spells = sim.config.spells;
  const star = spells.includes('fallingStar') && sim.favour >= FAVOUR.spells.fallingStar.cost;
  const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
  const danger = sim.remaining(lead) < DANGER_TILES;
  const championReady = sim.config.champion && !sim.championUsed && sim.favour >= FAVOUR.champion.cost;
  if (boss) {
    const near = sim.remaining(boss) < CHAMPION_TILES;
    if (championReady && (near || danger)) { sim.apply({ type: 'SummonChampion' }); return; }
    // Saving for the Champion: the final boss is worth the whole meter if the Champion is still to come.
    const saving = sim.config.champion && !sim.championUsed && boss.kind === 'boss' && !near;
    if (star && !saving) { sim.apply({ type: 'CastSpell', spell: 'fallingStar', x: boss.x, z: boss.z }); return; }
  }
  if (danger) {
    if (championReady && sim.lives <= lead.lifeCost) sim.apply({ type: 'SummonChampion' });
    else if (spells.includes('stillness') && sim.favour >= FAVOUR.spells.stillness.cost && sim.enemies.length >= 8) sim.apply({ type: 'CastSpell', spell: 'stillness' });
    else if (star && !lead.boss) sim.apply({ type: 'CastSpell', spell: 'fallingStar', x: lead.x, z: lead.z });
    else if (spells.includes('gust') && sim.favour >= FAVOUR.spells.gust.cost) sim.apply({ type: 'CastSpell', spell: 'gust', x: lead.x, z: lead.z });
    return;
  }
  // Holding the meter for the boss that the next wave (or this one) brings.
  const wave = sim.waveIndex + 1;
  if (boss || wave % 5 === 4 || wave % 5 === 0 || (sim.config.champion && !sim.championUsed && wave > 5)) return;
  if (star) {
    const knot = densest(sim, FAVOUR.spells.fallingStar.radius);
    if (knot && knot.n >= 5) sim.apply({ type: 'CastSpell', spell: 'fallingStar', x: knot.x, z: knot.z });
  }
}

/** Seconds a player takes to notice a bound tower and tap it. */
const TAP_REACTION = 0.8;

/**
 * Superpowers on cooldown, Favour spells where they pay, and a tap on any tower an enemy has silenced or frozen:
 * everything a player does during a wave besides building. The returned function keeps a little memory (when it
 * first saw each tower bound) so that taps come after a human reaction time, not on the same tick.
 */
function makeHands(): (sim: Sim) => void {
  const seen = new Map<number, number>();
  return (sim) => {
    if (sim.phase !== 'wave') return;
    for (const t of sim.towers) {
      if (sim.tick >= t.disabledUntil || (t.disabledKind !== 'silence' && t.disabledKind !== 'frozen')) { seen.delete(t.id); continue; }
      const since = seen.get(t.id);
      if (since === undefined) seen.set(t.id, sim.tick);
      else if (sim.tick - since >= TAP_REACTION * 60 && sim.apply({ type: 'TapTower', id: t.id })) seen.delete(t.id);
    }
    if (sim.enemies.length < 3 && sim.bossId < 0) return;
    const lead = leader(sim);
    if (!lead) return;
    const ground = leader(sim, true) ?? lead;
    for (const t of sim.towers) {
      if (t.power !== 'active' || t.powerCd > 0) continue;
      const aim = TOWERS[t.def].powers.active.aim === 'path' ? ground : lead;
      sim.apply({ type: 'UsePower', id: t.id, x: aim.x, z: aim.z });
    }
    spendFavour(sim, lead);
  };
}

/** Share of the casual player's builds that are simply the cheapest tower; the rest are any tower owned. */
const NAIVE_CHEAPEST = 0.5;
/** The casual player builds on any tile in this best-covering share of the tiles within reach of the path. */
const NAIVE_SPOT_SHARE = 0.5;
/** Chance per look (three looks a second) that the casual player notices a ready power or a full Favour meter. */
const NAIVE_NOTICE = 0.1;

/**
 * A casual player with no plan (§22.3's Naive): decides at random what to buy next, an upgrade for a random tower
 * or a new tower on a random tile near the path, then waits until the purse covers it. Half of the new towers are
 * the cheapest one; the others are any tower the player owns, because nobody leaves a newly unlocked toy in the
 * box. Ready superpowers and a full Favour meter are noticed late and aimed at whatever is in front.
 */
export function naiveBot(seed: number): Bot {
  const rng = new Rng(seed ^ 0xa5a5);
  let next: { upgrade: number } | { build: TowerId } | null = null;
  return (sim) => {
    startIfWaiting(sim);
    lazyHands(sim, rng);
    for (let guard = 0; guard < 3; guard++) {
      if (!next) {
        if (rng.chance(0.5) && sim.towers.length) next = { upgrade: sim.towers[rng.int(sim.towers.length)]!.id };
        else next = { build: rng.chance(NAIVE_CHEAPEST) ? cheapest(sim) : sim.config.towers[rng.int(sim.config.towers.length)]! };
      }
      if ('upgrade' in next) {
        const want = next.upgrade;
        const t = sim.towers.find((o) => o.id === want);
        if (!t || t.power) { next = null; continue; }
        const choice: PowerChoice | undefined = t.tier < 4 ? undefined : rng.chance(0.5) ? 'active' : 'alwaysOn';
        if (sim.coins < sim.nextCost(t, choice)) return;
        if (choice) sim.apply({ type: 'ChoosePower', id: t.id, choice });
        else sim.apply({ type: 'Upgrade', id: t.id });
        next = null;
      } else {
        let id = next.build;
        // Saving for a favourite stops the moment enemies are nearly through: then anything affordable goes up.
        const lead = leader(sim);
        const pressed = !!lead && sim.remaining(lead) < sim.map.routes[lead.route]!.length * PRESSED_SHARE;
        if (pressed && sim.coins < sim.price(TOWERS[id].cost, 'build')) id = cheapest(sim);
        if (sim.coins < sim.price(TOWERS[id].cost, 'build')) return;
        // Anywhere in the better half of the tiles in reach of the path: beside a bend, not out in a field.
        const near = spots(sim, id, TOWERS[id].base.range ?? TOWERS[id].base.aura ?? 3).filter((s) => s.cover > 0);
        const s = near[rng.int(Math.max(1, Math.ceil(near.length * NAIVE_SPOT_SHARE)))];
        if (s) sim.apply({ type: 'PlaceTower', tower: id, x: s.x, z: s.z });
        next = null;
      }
    }
  };
}

function cheapest(sim: Sim): TowerId {
  return [...sim.config.towers].sort((a, b) => TOWERS[a].cost - TOWERS[b].cost)[0]!;
}

/** The casual player's use of superpowers and Favour: late, and aimed at the enemy nearest Her. */
function lazyHands(sim: Sim, rng: Rng): void {
  if (sim.phase !== 'wave' || !rng.chance(NAIVE_NOTICE)) return;
  const lead = leader(sim);
  if (!lead) return;
  const ground = leader(sim, true) ?? lead;
  for (const t of sim.towers) {
    if (t.power !== 'active' || t.powerCd > 0) continue;
    const aim = TOWERS[t.def].powers.active.aim === 'path' ? ground : lead;
    sim.apply({ type: 'UsePower', id: t.id, x: aim.x, z: aim.z });
  }
  if (sim.favour < FAVOUR.max) return;
  if (sim.bossId >= 0 && sim.config.champion && !sim.championUsed) sim.apply({ type: 'SummonChampion' });
  else if (sim.config.spells.includes('fallingStar')) sim.apply({ type: 'CastSpell', spell: 'fallingStar', x: lead.x, z: lead.z });
}

export interface CompetentOptions {
  /**
   * Force the power picked for one tower type, for the paired superpower runs of §22.3. The bot also builds that
   * tower early and upgrades it first, so that the pair of runs really does differ in the power taken.
   */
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
  const usePowers = makeHands();
  return (sim) => {
    startIfWaiting(sim);
    usePowers(sim);
    if (taste.size === 0) for (const id of sim.config.towers) taste.set(id, 1 + (rng.next() - 0.5) * 2 * jitter);
    const wave = sim.waveIndex + 1;
    for (let guard = 0; guard < 4; guard++) {
      const dmg = sim.towers.filter((t) => TOWERS[t.def].family !== 'support');
      const air = sim.towers.filter((t) => TOWERS[t.def].hitsAir && TOWERS[t.def].family !== 'support').length;
      const want = Math.min(16, 3 + wave);
      // Finish towers we have started before spreading thinner; save for a power once one is at tier 4.
      const pet = (t: Tower): number => (opts.force?.tower === t.def ? 1 : 0);
      const ready = sim.towers.filter((t) => t.tier === 4 && !t.power).sort((a, b) => pet(b) - pet(a) || b.dealt - a.dealt)[0];
      if (ready && wave >= 5) {
        let choice = pick.get(ready.id);
        if (!choice) {
          choice = opts.force && opts.force.tower === ready.def ? opts.force.choice : rng.chance(0.5) ? 'active' : 'alwaysOn';
          pick.set(ready.id, choice);
        }
        if (sim.coins >= sim.nextCost(ready, choice)) { sim.apply({ type: 'ChoosePower', id: ready.id, choice }); continue; }
        if (sim.towers.length >= 4) return;
      }
      const upg = sim.towers.filter((t) => t.tier < 4).sort((a, b) => (wave >= 3 ? pet(b) - pet(a) : 0) || value(sim, b) - value(sim, a))[0];
      // Once everything standing is finished, spare coins go into more towers.
      const needBuild = sim.towers.length < want || (air === 0 && wave >= 2) || (!upg && !ready);
      if (needBuild) {
        const owed = opts.force && sim.towers.length >= 2 && sim.config.towers.includes(opts.force.tower) && !sim.towers.some(pet);
        let id = owed ? opts.force!.tower : chooseType(sim, taste, air, dmg.length);
        // A tower worth waiting for is one nearly paid for, and only while nothing is about to get through;
        // otherwise put up the best thing the purse covers now.
        const lead = leader(sim);
        const pressed = !!lead && sim.remaining(lead) < sim.map.routes[lead.route]!.length * PRESSED_SHARE;
        if (id && !owed && sim.coins < sim.price(TOWERS[id].cost, 'build') * (dmg.length >= 2 && !pressed ? WAIT_SHARE : 1)) id = chooseType(sim, taste, air, dmg.length, true) ?? id;
        const cost = id ? sim.price(TOWERS[id].cost, 'build') : Infinity;
        if (id && sim.coins >= cost) {
          const s = bestSpot(sim, id, rng);
          if (s && sim.apply({ type: 'PlaceTower', tower: id, x: s.x, z: s.z })) continue;
        }
        // Cannot afford the build yet: upgrade only if clearly cheap (or if enemies are getting through), otherwise wait.
        if (upg && sim.nextCost(upg) <= sim.coins * (pressed ? 1 : 0.5) && sim.towers.length >= 2) { sim.apply({ type: 'Upgrade', id: upg.id }); continue; }
        return;
      }
      if (upg && sim.coins >= sim.nextCost(upg)) { sim.apply({ type: 'Upgrade', id: upg.id }); continue; }
      return;
    }
  };
}

/** Once the leading enemy has this share of its route or less to go, the bot stops saving and spends. */
const PRESSED_SHARE = 0.4;
/** Damage towers the bot wants standing before it buys its first support tower. */
const SUPPORT_AFTER = 5;
/** The bot saves for its first choice of tower only once it holds this share of the price. */
const WAIT_SHARE = 0.75;

/** Rough worth of upgrading a tower: how much it has already been doing, per coin of the next step. */
function value(sim: Sim, t: Tower): number {
  return (t.dealt + 50 + t.tier * 40) / Math.max(1, sim.nextCost(t));
}

function chooseType(sim: Sim, taste: Map<TowerId, number>, air: number, damageTowers: number, affordableOnly = false): TowerId | null {
  let best: TowerId | null = null, bestScore = -Infinity;
  const counts = new Map<TowerId, number>();
  for (const t of sim.towers) counts.set(t.def, (counts.get(t.def) ?? 0) + 1);
  const coming = defencesAhead(sim);
  const cheapest = Math.min(...sim.config.towers.map((id) => TOWERS[id].cost));
  for (const id of sim.config.towers) {
    const def = TOWERS[id];
    if (affordableOnly && sim.coins < sim.price(def.cost, 'build')) continue;
    const n = counts.get(id) ?? 0;
    let score = taste.get(id) ?? 1;
    if (def.element && sim.world.fears === def.element) score *= 1.6;
    if (def.element && sim.world.shrugsOff === def.element) score *= 0.4;
    // Answer what is coming: arcane cracks armour, physical cracks wards (§6.5).
    if (def.family === 'arcane') score *= 1 + coming.armour - coming.ward * 0.5;
    if (def.family === 'physical') score *= 1 + coming.ward - coming.armour * 0.5;
    // A support tower earns its keep once there is a defence for it to support.
    if (def.family === 'support') score *= damageTowers >= SUPPORT_AFTER && n === 0 ? 1.5 : 0.1;
    if (!def.hitsAir && air === 0) score *= 0.5;
    if (def.hitsAir && def.family !== 'support' && air === 0) score *= 2;
    // Open with damage per coin: the first two towers have to hold wave 1 on a Hard purse.
    if (damageTowers < 2) score *= def.family === 'support' ? 0 : (cheapest / def.cost) ** 2;
    score /= 1 + n * 0.9;
    score *= 1 - Math.min(0.5, def.cost / Math.max(def.cost, sim.coins) - 1 + 0.5);
    if (score > bestScore) { bestScore = score; best = id; }
  }
  return best;
}

/** Share of the health in this wave and the next two that sits behind armour and behind wards. */
function defencesAhead(sim: Sim): { armour: number; ward: number } {
  let armour = 0, ward = 0, total = 0;
  for (let w = sim.waveIndex; w < Math.min(sim.world.waves.length, sim.waveIndex + 3); w++)
    for (const g of sim.world.waves[w]!.groups) {
      if (g.unit === 'boss' || g.unit === 'miniBoss') continue;
      const hp = ENEMIES[g.unit].health * g.count;
      total += hp;
      if (ENEMIES[g.unit].defence === 'armour') armour += hp;
      else if (ENEMIES[g.unit].defence === 'ward') ward += hp;
    }
  return total ? { armour: armour / total, ward: ward / total } : { armour: 0, ward: 0 };
}

/** Spots within this share of the best score count as equally good; the bot's seed picks among them. */
const SPOT_TOLERANCE = 0.9;

/**
 * Where the Competent bot would put a tower of this type right now. With `rng`, any spot scoring within
 * `SPOT_TOLERANCE` of the best may be taken, so that different seeds field different layouts, as different
 * players would; without it the answer is the single best spot.
 */
export function bestSpot(sim: Sim, id: TowerId, rng?: Rng): Spot | undefined {
  const def = TOWERS[id];
  const r = def.base.range ?? def.base.aura ?? 3;
  const list = spots(sim, id, r, routeWeights(sim));
  // Support towers stand where the most damage towers are within the aura. The Tide Engine is stronger beside
  // water (§7.8), so it takes that when it costs little coverage.
  const score = (s: Spot): number =>
    def.family === 'support' ? nearTowers(sim, s, r) : id === 'tide' ? s.cover * (s.water ? 1.15 : 1) : s.cover;
  list.sort((a, b) => score(b) - score(a));
  const best = list[0];
  if (!best || !rng) return best;
  const good = list.filter((s) => score(s) >= score(best) * SPOT_TOLERANCE);
  return good[rng.int(good.length)];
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
  const usePowers = makeHands();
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

export const BOT_NAMES = ['naive', 'competent', 'explorer'] as const;
export type BotName = (typeof BOT_NAMES)[number];

/** Make one of the three §22.3 players by name. */
export function makeBot(name: BotName, seed: number, opts: CompetentOptions = {}): Bot {
  return name === 'naive' ? naiveBot(seed) : name === 'explorer' ? explorerBot(seed) : competentBot(seed, opts);
}
