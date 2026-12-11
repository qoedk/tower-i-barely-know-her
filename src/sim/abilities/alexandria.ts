import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl } from '../sim';
import { sec, type Enemy } from '../types';

/** True while an enemy is wrapped in the Aeolipile's steam. The Lamp reads it: light does not carry through steam. */
export function steamed(e: Enemy, tick: number): boolean {
  return (e.c.steamed ?? 0) > tick;
}

/**
 * The Aeolipile lets off steam. Everything on the ground within `radius` of it, itself included, is wrapped in it
 * for `duration` seconds and takes only `wardMul` of the harm that reaches it; whoever is wrapped carries the steam
 * along. A freeze, stun or shove during the wind-up drops the pressure (`cancelable`). Flyers are above it.
 * params: radius, duration, wardMul.
 */
export const steamVent: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    let n = 0;
    for (const o of sim.enemies) {
      if (o.dead || o.flying || (o.x - e.x) ** 2 + (o.z - e.z) ** 2 > r * r) continue;
      // A stronger ward from something else is left alone while it lasts.
      if (!(sim.tick < o.wardUntil && o.wardMul < a.params.wardMul!)) o.wardMul = a.params.wardMul!;
      o.wardUntil = Math.max(o.wardUntil, until);
      o.c.steamed = until;
      sim.emit('fx', 'steamed', o.id, a.params.duration!, o.x, o.z);
      n++;
    }
    // `v` is how many it wrapped, the engine among them; (x2, z2) carries the radius for the picture.
    sim.emit('fx', 'steamVent', e.id, n, e.x, e.z, r);
  },
};

/** Which shape Proteus wears: 0 the Old Man, 1 the lion, 2 the boar. Kept in `c.form` for the view. */
export const FORMS = ['oldMan', 'lion', 'boar'] as const;

/**
 * Proteus changes shape. Each change sheds whatever had hold of him (slows, frost, stuns, fire, bleeding, marks):
 * that is what the changing is for. The lion is bare and quick (`lionSpeed` times his own pace); the boar is
 * armoured and slow (`boarSpeed` times it). The first tick says which shape he arrives in, so the view never has
 * to guess.
 * params: lionSpeed, boarSpeed.
 */
export const shapeShift: AbilityImpl = {
  tick(sim, e, _a, st) {
    if (st.n.said) return;
    st.n.said = 1;
    st.n.pace = e.baseSpeed;
    e.c.form = 0;
    sim.emit('fx', 'proteusForm', e.id, 0, e.x, e.z);
  },
  fire(sim, e, a, st) {
    const form = Math.min(FORMS.length - 1, (e.c.form ?? 0) + 1);
    e.c.form = form;
    e.defence = form === 2 ? 'armour' : 'none';
    e.baseSpeed = (st.n.pace ?? e.baseSpeed) * (form === 1 ? a.params.lionSpeed! : a.params.boarSpeed!);
    e.slows.length = 0;
    e.frozenUntil = e.stunUntil = e.burnUntil = e.bleedUntil = e.markedUntil = e.hexUntil = e.chillUntil = e.sunderUntil = 0;
    sim.emit('fx', 'proteusForm', e.id, form, e.x, e.z);
  },
};

/**
 * Proteus whistles and `count` of his flock haul out of the harbour behind him, each most of a tile after the last,
 * and shake themselves before they move.
 * params: role (index into the five roles), count.
 */
export const sealHerd: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0.2, e.dist - 0.8 * (i + 1)));
      o.haltUntil = sim.tick + sec(0.5 + i * 0.15);
    }
    sim.emit('fx', 'sealHerd', e.id, a.params.count!, e.x, e.z);
  },
};

/** Boss abilities introduced by the Lighthouse of Alexandria, keyed by AbilityDef.type. */
export const alexandriaAbilities: Record<string, AbilityImpl> = { steamVent, shapeShift, sealHerd };
