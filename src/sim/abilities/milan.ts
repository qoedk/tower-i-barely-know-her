import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type AbilityState, type Enemy } from '../types';

/** Somebody the tram or the serpent can take: on foot, alive, without a title, and worth a life to Her. */
const walker = (e: Enemy): boolean => !e.dead && !e.flying && !e.boss && e.lifeCost > 0;

/** The walkers within `range` of a boss, nearest first; of two equally near, the one who came first. */
function nearest(sim: Sim, e: Enemy, range: number): Enemy[] {
  const out: { o: Enemy; d: number }[] = [];
  for (const o of sim.enemies) {
    if (!walker(o)) continue;
    const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
    if (d <= range * range) out.push({ o, d });
  }
  return out.sort((p, q) => p.d - q.d || p.o.id - q.o.id).map((p) => p.o);
}

/** How many are riding the tram, for the view and the tests. */
export function aboard(e: Enemy): number {
  return e.abilities.reduce((n, st) => n + (st.n.aboard ?? 0), 0);
}

/** Everybody off: each is set down behind the tram, a step apart, with the health they got on with. */
function setDown(sim: Sim, e: Enemy, st: AbilityState): void {
  const n = st.n.aboard ?? 0;
  if (!n) return;
  for (let i = 0; i < n; i++) {
    const o = sim.spawnEnemy(ROLE_ORDER[st.n[`k${i}`]!]!, e.route, Math.max(0, e.dist - 0.4 * (i + 1)));
    o.hp = Math.min(o.maxHp, st.n[`h${i}`]!);
    // They take a moment to find their feet.
    o.haltUntil = sim.tick + sec(0.5);
  }
  st.n.aboard = 0;
  sim.emit('fx', 'setDown', e.id, n, e.x, e.z);
}

/**
 * The tram rings its bell and stops, and the walkers nearest it get on: up to `count` at a stop and `seats` in
 * all. Whoever is aboard is off the road and out of every tower's reach, and rides at the tram's pace. They are set
 * down where it is wrecked, or `terminus` tiles short of Her if it gets that far. Freeze or stun it while the bell
 * rings and the doors stay shut (the engine's `cancelable`).
 * params: count, seats, range, terminus.
 */
const allAboard: AbilityImpl = {
  fire(sim, e, a, st) {
    const room = a.params.seats! - (st.n.aboard ?? 0);
    const on = nearest(sim, e, a.params.range!).slice(0, Math.max(0, Math.min(a.params.count!, room)));
    for (const o of on) {
      const i = st.n.aboard ?? 0;
      st.n[`k${i}`] = ROLE_ORDER.indexOf(o.kind as (typeof ROLE_ORDER)[number]);
      st.n[`h${i}`] = o.hp;
      st.n.aboard = i + 1;
      // Off the road: no bounty, no kill, nothing reaches Her. They are not gone, only riding.
      o.dead = true;
      sim.emit('fx', 'boarded', o.id, 0, o.x, o.z, e.x, e.z);
    }
    // v is how many got on at this stop; x2 how many are riding now.
    sim.emit('fx', 'allAboard', e.id, on.length, e.x, e.z, st.n.aboard ?? 0);
  },
  tick(sim, e, a, st) {
    if ((st.n.aboard ?? 0) > 0 && e.dist >= sim.map.routes[e.route]!.length - a.params.terminus!) setDown(sim, e, st);
  },
  onDeath(sim, e, _a, st) {
    setDown(sim, e, st);
    return false;
  },
};

/**
 * The serpent swallows the walker nearest it, whole, and `heal` of its own full health comes back. Nobody is paid
 * for what it eats. With nobody in reach it goes hungry and nothing is mended.
 * params: range, heal.
 */
const swallow: AbilityImpl = {
  fire(sim, e, a) {
    const meal = nearest(sim, e, a.params.range!)[0];
    if (!meal) {
      sim.emit('fx', 'swallow', e.id, 0, e.x, e.z);
      return;
    }
    meal.dead = true;
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * a.params.heal!);
    // v is what was mended; (x2, z2) is where the meal stood.
    sim.emit('fx', 'swallow', e.id, e.hp - before, e.x, e.z, meal.x, meal.z);
  },
};

/** Where the serpent stands with the cross: before it, tasting at it, between its two visits, tasting again, done. */
const BEFORE = 0, FIRST = 1, BETWEEN = 2, SECOND = 3, DONE = 4;

/** True while a serpent is stopped at the arcade's cross, tasting the air. For the view. */
export function tasting(e: Enemy): boolean {
  return e.abilities.some((st) => st.n.stage === FIRST || st.n.stage === SECOND);
}

/**
 * The road crosses itself under the arcade's dome, and a serpent goes by its tongue. Each time it comes to the cross
 * it stops for `pause` seconds to taste the air.
 *
 * The first time, left in peace, it takes the short way: straight on to the cross's later visit, missing out the
 * castle and the stadium. Freeze it, stun it or set it back (a rewind) while it tastes, or take `harm` of its full health off it,
 * and it loses the scent and goes the long way round like anybody else.
 *
 * The second time it is the other way about: left in peace it goes on to Her; frozen, stunned or set back while it
 * tastes, it takes the wrong turning and goes round the castle and the stadium again. After that it has learnt.
 *
 * One set down on the road beyond a visit (a rewind never carries anything forward) simply walks on.
 * params: first, second (tiles along the road), pause, harm.
 */
const crossroads: AbilityImpl = {
  tick(sim, e, a, st) {
    const stage = st.n.stage ?? BEFORE;
    if (stage === DONE) return;
    const first = a.params.first!, second = a.params.second!;
    if (stage === BEFORE || stage === BETWEEN) {
      const at = stage === BEFORE ? first : second;
      if (e.dist < at) return;
      // Set down on the road beyond it: the cross is behind it.
      if (e.dist > at + 1) {
        st.n.stage = stage === BEFORE ? BETWEEN : DONE;
        return;
      }
      st.n.stage = stage === BEFORE ? FIRST : SECOND;
      st.n.until = sim.tick + sec(a.params.pause!);
      st.n.hp = e.hp;
      st.n.at = e.dist;
      e.haltUntil = Math.max(e.haltUntil, st.n.until);
      // A bound in full flight is called off: it has stopped.
      e.speedUntil = Math.min(e.speedUntil, sim.tick);
      sim.emit('bossTelegraph', 'crossroads', e.id, a.params.pause!, e.x, e.z);
      // v is which visit this is.
      sim.emit('fx', 'tasting', e.id, stage === BEFORE ? 1 : 2, e.x, e.z, a.params.pause!);
      return;
    }
    const stopped = sim.tick < e.frozenUntil || sim.tick < e.stunUntil || e.dist < st.n.at! - 0.01;
    const hurt = st.n.hp! - e.hp >= e.maxHp * a.params.harm!;
    if (stage === FIRST) {
      if (stopped || hurt) {
        st.n.stage = BETWEEN;
        e.haltUntil = Math.min(e.haltUntil, sim.tick);
        sim.emit('bossAbility', 'cancel:crossroads', e.id, 0, e.x, e.z);
        sim.emit('fx', 'longWay', e.id, 0, e.x, e.z);
      } else if (sim.tick >= st.n.until!) {
        st.n.stage = DONE;
        const from = { x: e.x, z: e.z };
        e.dist = second + Math.max(0, e.dist - first);
        sim.map.posAt(e.route, e.dist, e);
        sim.emit('bossAbility', 'crossroads', e.id, 0, e.x, e.z);
        // v is how many tiles of road it missed out.
        sim.emit('fx', 'shortCut', e.id, second - first, from.x, from.z, e.x, e.z);
      }
      return;
    }
    if (stopped) {
      st.n.stage = DONE;
      e.haltUntil = Math.min(e.haltUntil, sim.tick);
      const from = { x: e.x, z: e.z };
      e.dist = first + Math.max(0, e.dist - second);
      sim.map.posAt(e.route, e.dist, e);
      sim.emit('bossAbility', 'cancel:crossroads', e.id, 0, e.x, e.z);
      sim.emit('fx', 'wrongTurning', e.id, second - first, from.x, from.z, e.x, e.z);
    } else if (sim.tick >= st.n.until!) st.n.stage = DONE;
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const milanAbilities: Record<string, AbilityImpl> = { allAboard, swallow, crossroads };
