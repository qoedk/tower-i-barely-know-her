import type { DifficultyId, TowerId, UnitKind, WorldId } from '../../src/data/types';
import { TOWER_LIST } from '../../src/data/towers';
import { world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { Command, Enemy, StageConfig, Tower } from '../../src/sim/types';

/** A sandbox stage with every tower, lots of coins and events recorded. */
export function sandbox(worldId: WorldId = 'greece', difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: worldId, difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: world(worldId), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

/** Place a tower and raise it to a tier and optional power. */
export function build(sim: Sim, id: TowerId, x: number, z: number, tier = 0, power?: 'active' | 'alwaysOn'): Tower {
  if (!sim.apply({ type: 'PlaceTower', tower: id, x, z })) throw new Error(`cannot place ${id} at ${x},${z}`);
  const t = sim.towers[sim.towers.length - 1]!;
  for (let i = 0; i < tier; i++) sim.apply({ type: 'Upgrade', id: t.id });
  if (power) sim.apply({ type: 'ChoosePower', id: t.id, choice: power });
  return t;
}

/** Put the sim into the wave phase with nothing queued and spawn one enemy at a distance along the first route. */
export function spawn(sim: Sim, kind: UnitKind, dist = 0): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

export function run(sim: Sim, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) sim.step();
}

/** Play a full stage from a command script keyed by tick; returns the final hash. */
export function replay(make: () => Sim, script: Map<number, Command[]>, maxTicks: number): string {
  const sim = make();
  for (let i = 0; i < maxTicks && sim.phase !== 'victory' && sim.phase !== 'defeat'; i++) {
    for (const c of script.get(i) ?? []) sim.apply(c);
    if (sim.phase === 'between') sim.apply({ type: 'StartWave' });
    sim.step();
  }
  return sim.hash();
}
