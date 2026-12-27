import type { TowerId } from '../data/types';
import type { Outcome, RunRecord } from '../save/runlog';
import type { Sim } from '../sim/sim';
import type { SimEvent } from '../sim/types';

declare const __APP_VERSION__: string | undefined;
/** The version in package.json, set by the build; 'dev' where nothing set it (the unit tests). */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/**
 * Watches one run and turns it into a run-log record when it ends (decision 51). It only listens: nothing here
 * reaches back into the simulation.
 */
export class RunTracker {
  private lost: number[] = [];
  private waveStarted = false;
  private spells = 0;
  private powers = 0;
  private champion = false;
  /** True once a record has been made, so an endless leg after a win is not counted as a second run. */
  done = false;

  constructor(private readonly resumed: boolean) {}

  on(events: readonly SimEvent[], sim: Sim): void {
    if (this.done) return;
    for (const e of events) {
      switch (e.type) {
        case 'waveStart': this.waveStarted = true; break;
        case 'leak': {
          const wave = e.waveIndex ?? sim.waveIndex;
          this.lost[wave] = (this.lost[wave] ?? 0) + e.v;
          break;
        }
        case 'spell': this.spells++; break;
        case 'powerUsed': this.powers++; break;
        case 'champion': this.champion = true; break;
        default: break;
      }
    }
  }

  /** Whether giving the run up now is worth a record: a wave has been started. */
  started(sim: Sim): boolean {
    return !this.done && (this.waveStarted || sim.waveIndex > 0 || sim.stats.kills > 0 || sim.stats.leaks > 0);
  }

  finish(outcome: Outcome, sim: Sim, at: string): RunRecord {
    this.done = true;
    const towers: Partial<Record<TowerId, number>> = {};
    let afloat = 0, tiers = 0;
    for (const t of sim.towers) {
      towers[t.def] = (towers[t.def] ?? 0) + 1;
      tiers += t.tier;
      if (t.water) afloat++;
    }
    const wave = outcome === 'won' ? sim.waveIndex : sim.waveIndex + 1;
    const lost = Array.from({ length: Math.max(wave, this.lost.length) }, (_, i) => this.lost[i] ?? 0);
    let boosts = 0;
    for (const n of Object.values(sim.config.boosts)) boosts += n ?? 0;
    return {
      at, app: APP_VERSION, world: sim.config.world as RunRecord['world'], difficulty: sim.config.difficulty, outcome, wave,
      lives: Math.max(0, sim.lives), maxLives: sim.maxLives, seconds: Math.round(sim.tick / 60), lost, towers, afloat, tiers,
      kills: sim.stats.kills, leaks: sim.stats.leaks, spells: this.spells, powers: this.powers, champion: this.champion, boosts,
      resumed: this.resumed,
    };
  }
}
