import type { AbilityImpl } from '../sim';
import { theCurrent } from '../events/atlantis';
import { sec } from '../types';

/**
 * The Lanternjaw's false light. Its lure swings out over the road ahead and leaves a soldier made of light
 * standing there: it cannot walk, costs no lives and pays nothing, but it is further along the road than the
 * fish is, so every tower that shoots at whoever is First shoots at it until it is put out or its time is up.
 * params: ahead (tiles further along the road), duration, hp (share of the fish's own full health), keep (never
 * closer to Her than this many tiles).
 */
const falseLight: AbilityImpl = {
  fire(sim, e, a, st) {
    const len = sim.map.routes[e.route]!.length;
    const at = Math.min(len - a.params.keep!, e.dist + a.params.ahead!);
    if (at < e.dist + 1) return;
    const until = sim.tick + sec(a.params.duration!);
    const light = sim.spawnEnemy('soldier', e.route, at);
    light.hp = light.maxHp = e.maxHp * a.params.hp!;
    light.bounty = 0;
    light.lifeCost = 0;
    light.defence = 'none';
    // It is not there to be pushed about, frozen or held: nothing moves a light.
    light.resist = 1;
    light.haltUntil = until + 2;
    light.c.lure = until;
    st.n.light = light.id;
    // (x, z) is the fish, (x2, z2) where the light stands.
    sim.emit('fx', 'falseLight', light.id, a.params.duration!, e.x, e.z, light.x, light.z);
  },
  tick(sim, _e, _a, st) {
    if (!st.n.light) return;
    const light = sim.enemy(st.n.light);
    if (!light || light.dead) {
      st.n.light = 0;
      return;
    }
    if (sim.tick < light.c.lure!) return;
    // Out it goes: no bounty, no kill, nothing reaches Her.
    light.dead = true;
    st.n.light = 0;
    sim.emit('fx', 'lureOut', light.id, 0, light.x, light.z, 0.45);
  },
};

/** The Drowned Colossus turns the sea: the current runs with the march, out of turn. */
const riptide: AbilityImpl = {
  fire(sim) {
    theCurrent.trigger(sim);
  },
};

/**
 * Nothing sets him back. He is far too heavy for the water to argue with, so a current that runs against the
 * march does not slow him (the stage event reads `c.unmoved`); and whatever would carry him back down the road,
 * a rewind as much as a shove, finds that he has not moved: he is put back where he had got to.
 */
const unmoved: AbilityImpl = {
  tick(sim, e, _a, st) {
    e.c.unmoved = sim.tick + 2;
    const far = st.n.far ?? 0;
    if (e.dist < far) {
      e.dist = far;
      sim.map.posAt(e.route, e.dist, e);
    } else st.n.far = e.dist;
  },
};

/**
 * The coral that holds him together grows over his wounds as he walks: `heal` of his full health comes back at
 * the end of the wind-up. Coral does not grow in fire: if he is burning when the wind-up ends, nothing is mended.
 * params: heal (share of full health).
 */
const coralMend: AbilityImpl = {
  fire(sim, e, a) {
    if (sim.tick < e.burnUntil) {
      sim.emit('fx', 'mendDenied', e.id, 0, e.x, e.z, 1.2);
      return;
    }
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * a.params.heal!);
    sim.emit('fx', 'coralMend', e.id, e.hp - before, e.x, e.z, 1.4);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const atlantisAbilities: Record<string, AbilityImpl> = { falseLight, riptide, unmoved, coralMend };
