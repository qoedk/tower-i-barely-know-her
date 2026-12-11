import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy } from '../types';

/** Anything that stops a walker dead: a freeze, a stun or a spell that holds it. A slow is not a stop. */
function stopped(sim: Sim, e: Enemy): boolean {
  return sim.tick < e.frozenUntil || sim.tick < e.stunUntil || (e.c.held ?? 0) > sim.tick;
}

/**
 * The Runner in Armour comes off the mark. After the crouch (the wind-up, which a freeze or a stun cancels) he
 * sprints `tiles` at `speedMul` times his pace, past every slow, with his shield in front of him: for as long as
 * the sprint lasts he takes `taken` of the harm he would have.
 * params: tiles, speedMul, taken.
 */
export const raceStart: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + Math.ceil((a.params.tiles! / (e.baseSpeed * a.params.speedMul!)) * 60);
    e.speedMul = a.params.speedMul!;
    e.speedUntil = until;
    e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, until);
    e.wardMul = a.params.taken!;
    e.wardUntil = Math.max(e.wardUntil, until);
    // `v` is how long the sprint lasts, in seconds, for the view.
    sim.emit('fx', 'raceStart', e.id, (until - sim.tick) / 60, e.x, e.z);
  },
};

/**
 * The race in armour is two lengths of the track. At half his health he turns at the post and runs `back` tiles
 * the way he came, at `pace` tiles a second, then throws down his shield (the Armour goes) and comes again at
 * `speedMul` times his pace for good. While he runs back he is not coming on, and he can be hurt like anyone;
 * a freeze or a stun holds him where he is until it ends. He never runs back past the gate.
 * params: back, pace, speedMul.
 */
export const secondLength: AbilityImpl = {
  fire(sim, e, a, st) {
    st.n.to = Math.max(0.5, e.dist - a.params.back!);
    st.n.turning = 1;
    sim.emit('fx', 'secondLength', e.id, a.params.back!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    if (!st.n.turning) return;
    // He does not walk on while he is running back; two ticks at a time, so a save mid-run cannot strand him.
    e.haltUntil = Math.max(e.haltUntil, sim.tick + 2);
    if (stopped(sim, e)) return;
    e.dist = Math.max(st.n.to!, e.dist - a.params.pace! / 60);
    sim.map.posAt(e.route, e.dist, e);
    if (e.dist > st.n.to!) return;
    st.n.turning = 0;
    e.haltUntil = sim.tick;
    e.defence = 'none';
    e.baseSpeed *= a.params.speedMul!;
    sim.emit('fx', 'shieldDown', e.id, a.params.speedMul!, e.x, e.z);
  },
};

/** Who takes fright: whoever is on foot and has no title. A gadfly is afraid of nothing. */
export function shies(e: Enemy): boolean {
  return !e.dead && !e.flying && !e.boss;
}

/**
 * The Horse-Frightener haunts a turn of the road. A patch `radius` across, `ahead` tiles further along than it
 * stands, is haunted for `duration` seconds; whoever walks through it on foot takes fright and bolts at `speedMul`
 * times its pace, past every slow, until `bolt` seconds after it has left the patch. A freeze or a stun still
 * stops a bolter. The patch is a zone, so the view can show where it lies and for how long, and it is cleared
 * with the rest of the field when the wave ends. It lifts the moment the Frightener falls.
 * params: ahead, radius, duration, speedMul, bolt.
 */
export const hauntedTurn: AbilityImpl = {
  fire(sim, e, a) {
    const len = sim.map.routes[e.route]!.length;
    const at = { x: 0, y: 0, z: 0 };
    // Never on Her doorstep: the last two tiles are always walked at a walker's own pace.
    sim.map.posAt(e.route, Math.max(e.dist, Math.min(len - 2, e.dist + a.params.ahead!)), at);
    sim.addZone('haunt', null, at.x, at.z, a.params.radius!, a.params.duration!, 0, 0);
    // (x, z) is the Frightener, (x2, z2) the haunted turn; `v` is how long it stays haunted.
    sim.emit('fx', 'hauntedTurn', e.id, a.params.duration!, e.x, e.z, at.x, at.z);
  },
  tick(sim, _e, a) {
    const until = sim.tick + sec(a.params.bolt!);
    for (const zn of sim.zones) {
      if (zn.kind !== 'haunt' || sim.tick >= zn.until) continue;
      const r2 = zn.r * zn.r;
      for (const o of sim.enemies) {
        if (!shies(o) || (o.x - zn.x) ** 2 + (o.z - zn.z) ** 2 > r2) continue;
        // Said once as each one takes fright, not on every tick it spends in the patch.
        if ((o.c.fright ?? 0) <= sim.tick) sim.emit('fx', 'fright', o.id, a.params.bolt!, o.x, o.z);
        o.c.fright = until;
        o.speedMul = a.params.speedMul!;
        o.speedUntil = until;
        o.ignoreSlowUntil = Math.max(o.ignoreSlowUntil, until);
      }
    }
  },
};

/**
 * Loose colts bolt down the road behind the Frightener, each most of a tile after the last, and gallop at
 * `speedMul` times their pace past every slow for `duration` seconds.
 * params: role (index into the five roles), count, speedMul, duration.
 */
export const bolted: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!, until = sim.tick + sec(a.params.duration!);
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0.2, e.dist - 0.8 * (i + 1)));
      o.speedMul = a.params.speedMul!;
      o.speedUntil = until;
      o.ignoreSlowUntil = until;
    }
    sim.emit('fx', 'bolted', e.id, a.params.count!, e.x, e.z);
  },
};

/** Boss abilities introduced by Olympia, keyed by AbilityDef.type. */
export const olympiaAbilities: Record<string, AbilityImpl> = { raceStart, secondLength, hauntedTurn, bolted };
