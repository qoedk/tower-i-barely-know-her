import type { DifficultyId, WorldId } from '../data/types';
import { world } from '../data/worlds';
import { Meta } from '../meta';
import { LocalStorageBackend } from '../save/backend';
import { Sim } from '../sim/sim';
import type { SimEvent, StageConfig } from '../sim/types';
import { Session } from './session';
import * as S from './store';

type EventListener = (events: SimEvent[], sim: Sim) => void;

/** The app shell: owns the meta layer and the current stage session, and moves between screens. */
export class Game {
  readonly meta = new Meta(new LocalStorageBackend());
  session: Session | null = null;
  devAnywhere = false;
  private pendingPurist = false;
  private listeners: EventListener[] = [];
  private last: { world: WorldId; difficulty: DifficultyId; endless: boolean; purist: boolean } | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.onEvents((ev, sim) => this.meta.onEvents(ev, sim));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.session && !S.result.value) this.meta.saveRun(this.session.sim.lastSnapshot);
    });
  }

  /** Subscribe to simulation events (audio, achievements). */
  onEvents(fn: EventListener): void {
    this.listeners.push(fn);
  }

  startStage(worldId: WorldId, difficulty: DifficultyId, opts: { seed?: number; endless?: boolean; purist?: boolean } = {}): void {
    this.pendingPurist = opts.purist ?? false;
    const seed = opts.seed ?? ((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
    this.begin(new Sim(this.meta.stageConfig(worldId, difficulty, seed, opts.endless ?? false, opts.purist ?? false), this.simOpts(worldId)));
  }

  /** Resume the saved run, if there is one. */
  continueRun(): boolean {
    const snap = this.meta.loadRun();
    if (!snap) return false;
    try {
      this.begin(Sim.restore(snap, this.simOpts(snap.config.world)));
      return true;
    } catch {
      this.meta.clearRun();
      return false;
    }
  }

  private simOpts(worldId: WorldId): { world: ReturnType<typeof world>; devEnabled?: boolean } {
    return { world: world(worldId), devEnabled: this.devAnywhere ? true : undefined };
  }

  private begin(sim: Sim): void {
    this.session?.dispose();
    const cfg: StageConfig = sim.config;
    this.last = { world: cfg.world, difficulty: cfg.difficulty, endless: cfg.endless, purist: this.pendingPurist };
    this.pendingPurist = false;
    this.session = new Session(this.canvas, sim, {
      onEvents: (ev, s) => { for (const fn of this.listeners) fn(ev, s); },
      onAutosave: (snap) => this.meta.saveRun(snap),
      onEnd: (result) => {
        this.meta.clearRun();
        Object.assign(result, this.meta.applyResult(result));
      },
      onStageCleared: (result) => { this.meta.applyResult(result); },
    });
    S.screen.value = 'stage';
    this.session.start();
  }

  restart(): void {
    if (this.last) this.startStage(this.last.world, this.last.difficulty, { endless: this.last.endless, purist: this.last.purist });
  }

  /** Save and write a "Saved" toast (pause menu). */
  saveNow(): void {
    if (this.session) this.meta.saveRun(this.session.sim.lastSnapshot);
  }

  quit(to: S.Screen = 'title'): void {
    if (this.session && !S.result.value) this.meta.saveRun(this.session.sim.lastSnapshot);
    this.session?.dispose();
    this.session = null;
    S.result.value = null;
    S.paused.value = false;
    S.screen.value = to;
  }
}
