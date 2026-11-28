import { ECONOMY } from '../data/economy';
import type { DifficultyId, WorldId } from '../data/types';
import { world } from '../data/worlds';
import { signal } from '@preact/signals';
import { t } from '../i18n/en';
import { Meta, currentTutorialStep, nextTutorialStep, tutorialStart, type TutorialState } from '../meta';
import { LocalStorageBackend } from '../save/backend';
import { Sim } from '../sim/sim';
import type { SimEvent, StageConfig } from '../sim/types';
import { StageView } from '../render/stage';
import { Session, autoQuality } from './session';
import * as S from './store';

type EventListener = (events: SimEvent[], sim: Sim) => void;

/** The app shell: owns the meta layer and the current stage session, and moves between screens. */
export class Game {
  readonly meta = new Meta(new LocalStorageBackend());
  session: Session | null = null;
  /** A stage that has been quit and is still playing its collapse. */
  private leaving: Session | null = null;
  devAnywhere = false;
  /** The §14.4 tutorial while it is running; null otherwise. The HUD shows the current prompt. */
  readonly tutorial = signal<TutorialState | null>(null);
  private pendingPurist = false;
  private listeners: EventListener[] = [];
  private last: { world: WorldId; difficulty: DifficultyId; endless: boolean; purist: boolean } | null = null;
  /** The title's backdrop (§14.1): a real stage with nobody on it. */
  private diorama: { view: StageView; world: WorldId; raf: number; stop: () => void } | null = null;
  /** True while the live diorama is on the canvas, so the title can step aside for it. */
  readonly dioramaOn = signal(false);

  constructor(readonly canvas: HTMLCanvasElement) {
    this.onEvents((ev, sim) => this.meta.onEvents(ev, sim));
    this.onEvents((ev) => this.watch(ev));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.session && !S.result.value)
        this.meta.saveRun(this.session.sim.lastSnapshot);
    });
  }

  /** Subscribe to simulation events (audio, achievements). */
  onEvents(fn: EventListener): void {
    this.listeners.push(fn);
  }

  startStage(
    worldId: WorldId,
    difficulty: DifficultyId,
    opts: { seed?: number; endless?: boolean; purist?: boolean } = {},
  ): void {
    this.pendingPurist = opts.purist ?? false;
    const seed = opts.seed ?? (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
    this.begin(
      new Sim(
        this.meta.stageConfig(worldId, difficulty, seed, opts.endless ?? false, opts.purist ?? false),
        this.simOpts(worldId),
      ),
    );
  }

  /**
   * Put a world's island on the canvas with no interface and no simulation running: it assembles block by
   * block and then simply stands there, water moving and crown glowing, behind the title. Does nothing while a
   * stage is being played or is still falling away, and fails quietly where WebGL is not to be had (the title
   * then keeps its drawn vignette).
   */
  showDiorama(worldId: WorldId): void {
    if (this.session || this.leaving) return;
    if (this.diorama?.world === worldId) return;
    this.hideDiorama();
    try {
      const st = S.settings.value;
      const sim = new Sim(
        {
          world: worldId,
          difficulty: 'easy',
          seed: 1,
          boosts: {},
          towers: [],
          spells: [],
          champion: false,
          autoStart: false,
          endless: false,
        },
        { world: world(worldId) },
      );
      const view = new StageView(this.canvas, sim, {
        theatre: st.theatre,
        reducedMotion: st.reducedMotion,
        quality: st.quality === 'auto' ? autoQuality() : st.quality,
        damageNumbers: false,
        colourBlind: st.colourBlind,
      });
      const d = { view, world: worldId, raf: 0, stop: (): void => {} };
      let last = performance.now();
      const frame = (now: number): void => {
        d.raf = requestAnimationFrame(frame);
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        view.render(dt);
      };
      d.raf = requestAnimationFrame(frame);
      const onResize = (): void => view.resize();
      window.addEventListener('resize', onResize);
      d.stop = () => window.removeEventListener('resize', onResize);
      this.canvas.classList.add('diorama');
      this.diorama = d;
      this.dioramaOn.value = true;
    } catch {
      this.hideDiorama();
    }
  }

  hideDiorama(): void {
    const d = this.diorama;
    this.diorama = null;
    this.dioramaOn.value = false;
    this.canvas.classList.remove('diorama');
    if (!d) return;
    cancelAnimationFrame(d.raf);
    d.stop();
    d.view.dispose();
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
    this.hideDiorama();
    // A stage that is still collapsing gives the canvas up at once.
    this.leaving?.dispose();
    this.leaving = null;
    this.session?.dispose();
    const cfg: StageConfig = sim.config;
    this.last = {
      world: cfg.world,
      difficulty: cfg.difficulty,
      endless: cfg.endless,
      purist: this.pendingPurist,
    };
    this.pendingPurist = false;
    this.session = new Session(this.canvas, sim, {
      onEvents: (ev, s) => {
        for (const fn of this.listeners) fn(ev, s);
      },
      onAutosave: (snap) => this.meta.saveRun(snap),
      onEnd: (result) => {
        this.meta.clearRun();
        Object.assign(result, this.meta.applyResult(result));
      },
      onStageCleared: (result) => {
        this.meta.applyResult(result);
        S.say(t('ui.results.endlessCleared'));
      },
    });
    // A resumed run is past the point where being told how to place an Archer helps.
    this.tutorial.value =
      sim.waveIndex === 0 && this.meta.tutorialDue(cfg.world, cfg.difficulty) ? tutorialStart() : null;
    S.screen.value = 'stage';
    this.session.start();
  }

  /** Feed the tutorial and write the sound captions the session does not already write. */
  private watch(events: SimEvent[]): void {
    for (const e of events) {
      this.tutorialEvent(e);
      // A stage event (Kanagawa's Wave) announces itself a few seconds ahead; say so where it will be seen.
      if (e.type === 'stageEventWarn')
        S.stageWarning.value = { text: stageWarning(e.s), until: performance.now() + STAGE_WARNING_MS };
      const key = CAPTIONS[e.type];
      if (key && (e.type !== 'countdown' || e.v === ECONOMY.countdownSeconds)) this.caption(t(key));
    }
  }

  private tutorialEvent(e: { type: string; s?: string }): void {
    const now = this.tutorial.value;
    if (!now) return;
    const next = nextTutorialStep(now, e);
    if (next === now) return;
    this.tutorial.value = next.done ? null : next;
    if (next.done) this.meta.completeTutorial();
  }

  /** Auto-start is part of a stage's configuration, so a change made mid-stage has to be handed to it. */
  setAutoStart(on: boolean): void {
    this.session?.sim.apply({ type: 'SetAutoStart', on });
  }

  skipTutorial(): void {
    this.tutorialEvent({ type: 'skip' });
  }

  /**
   * Called as the HUD refreshes: the fork prompt waits for the first moment a superpower can be afforded,
   * which is a fact about coins rather than an event the simulation emits.
   */
  checkFork(): void {
    const state = this.tutorial.value;
    const sim = this.session?.sim;
    if (!state || !sim || state.visible || currentTutorialStep(state) !== 'fork') return;
    if (
      sim.towers.some(
        (tw) =>
          tw.tier === 4 &&
          !tw.power &&
          sim.coins >= Math.min(sim.nextCost(tw, 'active'), sim.nextCost(tw, 'alwaysOn')),
      )
    )
      this.tutorialEvent({ type: 'forkAffordable' });
  }

  private caption(text: string): void {
    if (!S.settings.value.captions) return;
    const id = performance.now() + Math.random();
    S.captions.value = [...S.captions.value.slice(-2), { text, id }];
    setTimeout(() => {
      S.captions.value = S.captions.value.filter((c) => c.id !== id);
    }, 3000);
  }

  /** The stage waiting behind Continue, for the title screen and the briefing's warning. */
  savedRun(): { world: WorldId; difficulty: DifficultyId; wave: number; endless: boolean } | null {
    const run = this.meta.profile.value?.run;
    return run
      ? {
          world: run.config.world,
          difficulty: run.config.difficulty,
          wave: run.waveIndex + 1,
          endless: run.config.endless && run.waveIndex >= 10,
        }
      : null;
  }

  /**
   * Carry a won run on into endless (§10.3): the same towers, coins, lives and curiosities, with wave 11
   * next. The win has already been banked, so the endless leg counts its own kills and coins from zero
   * rather than crediting the first ten waves a second time.
   */
  continueEndless(): boolean {
    const s = this.session;
    if (!s || s.sim.phase !== 'victory' || s.sim.config.endless) return false;
    const snap = s.sim.snapshot();
    snap.config = { ...snap.config, endless: true };
    const stats = snap.stats as unknown as Record<string, unknown>;
    for (const k of Object.keys(stats)) if (typeof stats[k] === 'number') stats[k] = 0;
    this.pendingPurist = this.last?.purist ?? false;
    try {
      this.begin(Sim.restore(snap, this.simOpts(snap.config.world)));
      return true;
    } catch {
      return false;
    }
  }

  restart(): void {
    if (this.last)
      this.startStage(this.last.world, this.last.difficulty, {
        endless: this.last.endless,
        purist: this.last.purist,
      });
  }

  /** Save and write a "Saved" toast (pause menu). */
  saveNow(): void {
    if (this.session) this.meta.saveRun(this.session.sim.lastSnapshot);
  }

  quit(to: S.Screen = 'title'): void {
    if (this.session && !S.result.value) this.meta.saveRun(this.session.sim.lastSnapshot);
    const leaving = this.session;
    this.session = null;
    S.result.value = null;
    S.paused.value = false;
    this.tutorial.value = null;
    S.stageWarning.value = null;
    if (!leaving) {
      S.screen.value = to;
      return;
    }
    // The island falls away block by block before the next screen appears (decision 14). The timeout
    // guards against a stalled frame loop (a hidden tab) leaving the player on an empty stage.
    this.leaving = leaving;
    const done = (): void => {
      if (this.leaving !== leaving) return;
      this.leaving = null;
      leaving.dispose();
      S.screen.value = to;
    };
    void Promise.race([leaving.view.collapse(), new Promise((r) => setTimeout(r, 2500))]).then(done, done);
  }
}

const STAGE_WARNING_MS = 3000;
/** The warning line for a stage event: its own if the strings have one, otherwise a general one. */
function stageWarning(id: string): string {
  const key = `ui.stageEvent.${id}`;
  const own = t(key);
  return own === key ? t('ui.stageEvent.generic') : own;
}

/** Sound captions (§14.6) for cues the session leaves unwritten. Keys into the strings. */
const CAPTIONS: Partial<Record<SimEvent['type'], string>> = {
  countdown: 'ui.caption.wave',
  waveStart: 'ui.caption.waveStart',
  leak: 'ui.caption.leak',
  egg: 'ui.caption.egg',
  bossTelegraph: 'ui.caption.telegraph',
  bossDied: 'ui.caption.bossDown',
  stageEventWarn: 'ui.caption.event',
  victory: 'ui.caption.victory',
  defeat: 'ui.caption.defeat',
  towerDisabled: 'ui.caption.disabled',
};
