import type { AbilityImpl, Sim } from '../sim';
import { applyClouds, throwColour } from '../events/india';
import { charge } from './greece';
import type { Tower } from '../types';

/**
 * At home the stage event keeps every cloud working. Away from home (the Training Ground has no festival) the
 * boss that threw the colour keeps its own clouds working for as long as it lives.
 */
function tend(sim: Sim): void {
  if (sim.world.stageEvent !== 'theColours') applyClouds(sim);
}

/**
 * The Jewelled Peacock stops, fans its tail and shakes it out: a cloud of colour hangs where it stood. Towers
 * inside see less far; whoever follows it through is dusted, the Peacock too until it has walked out.
 * params: radius, duration (seconds the cloud hangs).
 */
const shakeOut: AbilityImpl = {
  tick: tend,
  fire(sim, e, a) {
    throwColour(sim, e.x, e.z, a.params.radius!, a.params.duration!);
    sim.emit('fx', 'shakeOut', e.id, a.params.duration!, e.x, e.z, a.params.radius!);
  },
};

/**
 * The Brass Tusker draws colour up its trunk and sprays it over the tower that has done the most harm within
 * `range`: the cloud hangs on that tower, and on its neighbours inside `radius`, for `duration` seconds.
 */
const colourSpray: AbilityImpl = {
  tick: tend,
  fire(sim, e, a) {
    const r = a.params.range!;
    let pick: Tower | null = null;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      if (!pick || t.dealt > pick.dealt) pick = t;
    }
    if (!pick) return;
    throwColour(sim, pick.cx, pick.cz, a.params.radius!, a.params.duration!);
    sim.emit('fx', 'colourSpray', pick.id, a.params.duration!, e.x, e.z, pick.cx, pick.cz);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
/**
 * The Tusker's charge is the Minotaur's (a sprint of `tiles` past every slow, cancelled by control during the
 * wind-up), under its own name because his comes at health thresholds and reads differently on his card.
 */
const stampede: AbilityImpl = charge;

export const indiaAbilities: Record<string, AbilityImpl> = { shakeOut, colourSpray, stampede };
