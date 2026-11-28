import { STARTER_TOWERS, TOWER_LIST } from '../data/towers';
import type { DifficultyId, WorldId } from '../data/types';
import { DIFFICULTY } from '../data/difficulty';
import type { StageResult } from '../app/store';
import { settings } from '../app/store';
import type { SaveBackend } from '../save/backend';
import type { RunSnapshot, StageConfig } from '../sim/types';

/**
 * Meta facade used by the app shell. Phase 2 keeps it minimal (one implicit profile, starter towers);
 * the meta and save systems replace the bodies in Phase 3 without changing these signatures.
 */
export class Meta {
  constructor(readonly backend: SaveBackend) {}

  /** Resolve unlocks and boosts into what the simulation needs. */
  stageConfig(world: WorldId, difficulty: DifficultyId, seed: number, endless = false): StageConfig {
    const all = DIFFICULTY[difficulty].allUnlocked;
    return {
      world, difficulty, seed, boosts: {}, towers: all ? TOWER_LIST.map((t) => t.id) : [...STARTER_TOWERS],
      spells: all ? ['gust', 'fallingStar', 'stillness'] : [], champion: all, autoStart: settings.value.autoStart, endless,
    };
  }

  saveRun(snap: RunSnapshot): void {
    this.backend.set('run', JSON.stringify(snap));
  }

  loadRun(): RunSnapshot | null {
    try {
      const raw = this.backend.get('run');
      return raw ? (JSON.parse(raw) as RunSnapshot) : null;
    } catch {
      return null;
    }
  }

  clearRun(): void {
    this.backend.remove('run');
  }

  /** Apply a finished stage to the profile and return the result with its rewards filled in. */
  applyResult(result: StageResult): StageResult {
    return result;
  }
}
