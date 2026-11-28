import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * Terracotta formation: clay soldiers (Soldier, Shieldbearer, Brute) near the General take less damage.
 * params: radius (tiles), taken (damage multiplier while covered).
 */
export const formation: AbilityImpl = {
  tick(sim, e, a) {
    // While he lies in pieces there is nobody to hold the line.
    if (sim.tick < (e.c.reformUntil ?? 0)) return;
    const r2 = a.params.radius! ** 2;
    for (const o of sim.enemies) {
      if (o.dead || o === e || (o.kind !== 'soldier' && o.kind !== 'shieldbearer' && o.kind !== 'brute')) continue;
      if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 > r2) continue;
      o.wardMul = a.params.taken!;
      o.wardUntil = sim.tick + 2;
    }
  },
};

/**
 * Re-form once: the first time he is destroyed he pulls himself back together at a fraction of his health
 * after a short delay, unless he was Soaked or Frozen when he fell (wet or frozen clay does not knit).
 * params: hp (fraction restored), delay (seconds in pieces).
 */
export const reform: AbilityImpl = {
  onDeath(sim, e, a, st) {
    if (st.n.used) return false;
    st.n.used = 1;
    if (sim.tick < e.soakedUntil || sim.isFrozen(e)) {
      sim.emit('fx', 'reformDenied', e.id, 0, e.x, e.z, 1.2);
      return false;
    }
    const until = sim.tick + sec(a.params.delay!);
    e.hp = e.maxHp * a.params.hp!;
    e.haltUntil = Math.max(e.haltUntil, until);
    // In pieces: there is nothing to hit until he stands again.
    e.wardMul = 0;
    e.wardUntil = until;
    e.c.reformUntil = until;
    // Treated as this ability's wind-up, so the view holds the fallen pose and the sim announces the rise.
    st.windupUntil = until;
    e.burnUntil = e.bleedUntil = 0;
    sim.emit('bossTelegraph', 'reform', e.id, a.params.delay!, e.x, e.z);
    return true;
  },
};

/**
 * Dread: towers near the Nian attack more slowly. Switched off while he burns.
 * params: radius (tiles), rate (attack-rate multiplier).
 */
export const dread: AbilityImpl = {
  tick(sim, e, a) {
    const burning = sim.tick < e.burnUntil;
    // The view reads this to drop the dread ring while he burns.
    e.c.dreadOff = burning ? 1 : 0;
    if (burning) return;
    const r2 = a.params.radius! ** 2;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      // Re-applied every tick with a two-tick life, so it lifts the moment he leaves or catches fire.
      t.rateMul = a.params.rate!;
      t.rateMulUntil = sim.tick + 2;
    }
  },
};

/**
 * The Nian flinches at noise: a bell or a Catapult impact stuns him, at most once per cooldown.
 * params: stun (seconds, not reduced by boss resistance), cooldown (seconds).
 */
export const flinch: AbilityImpl = {
  onNoise(sim, e, a, st, kind) {
    if (kind !== 'bell' && kind !== 'impact') return;
    if (sim.tick < (st.n.readyAt ?? 0)) return;
    st.n.readyAt = sim.tick + sec(a.params.cooldown!);
    sim.stun(e, a.params.stun!, true);
    sim.emit('bossAbility', 'flinch', e.id, a.params.stun!, e.x, e.z);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const chinaAbilities: Record<string, AbilityImpl> = { formation, reform, dread, flinch };
