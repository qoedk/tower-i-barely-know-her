import { TOWER_LIST } from '../../src/data/towers';
import { ROLES, type StageId } from '../../src/data/types';
import { stageWorld } from '../../src/data/practice';
import { Sim } from '../../src/sim/sim';

/**
 * A fixed, bot-free playthrough used to pin a stage's behaviour: towers on a fixed walk through the build tiles,
 * another tower and an upgrade every ten seconds, auto-start on, Medium. Returns the state fingerprints at the
 * hundred-second mark and at the end (victory, defeat or the tick limit) with the final tick. Nothing here may
 * change once a pin has been recorded: the pins in paradox.test.ts were taken on v1.1.0, before the bonus stage.
 */
export function pinnedRun(world: StageId, seed: number, maxTicks = 30000): string {
  const practice = world === 'training';
  const sim = new Sim(
    {
      world, difficulty: 'medium', seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false, autoStart: true, endless: false,
      ...(practice ? { practice: { roles: [...ROLES], toughness: 'normal' as const } } : {}),
    },
    { world: stageWorld(world), recordEvents: false },
  );
  const free = sim.map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
  const kinds = ['archer', 'catapult', 'frost', 'archer', 'storm', 'arcane'] as const;
  let next = 0, mid = '';
  for (let i = 0; i < maxTicks && sim.phase !== 'victory' && sim.phase !== 'defeat'; i++) {
    if (i % 600 === 0) {
      for (let k = 0; k < (i === 0 ? 4 : 1) && next < free.length; k++, next += 7) sim.apply({ type: 'PlaceTower', tower: kinds[next % kinds.length]!, x: free[next]!.x, z: free[next]!.z });
      const t = sim.towers[(i / 600) % Math.max(1, sim.towers.length)];
      if (t) sim.apply({ type: 'Upgrade', id: t.id });
      if (sim.phase === 'prepare' || sim.phase === 'between') sim.apply({ type: 'StartWave' });
    }
    sim.step();
    if (i === 6000) mid = sim.hash();
  }
  return `${mid}:${sim.hash()}:${sim.tick}`;
}
