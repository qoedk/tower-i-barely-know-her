import { ECONOMY } from '../data/economy';
import { STAGE_WAVES } from '../data/ranks';
import { LESSONS, lessonById, lessonPart, type LessonDef, type LessonPartNo } from '../data/lessons';
import { PRACTICE, isPractice, stageWorld } from '../data/practice';
import { TOWER_LIST } from '../data/towers';
import { ROLES, TARGETING, type DifficultyId, type PlayId, type PowerChoice, type StageId, type WorldId } from '../data/types';
import { world } from '../data/worlds';
import { batch, signal } from '@preact/signals';
import type { DriveSession } from '../save/drive/session';
import type { Bytes } from '../save/drive/format';
import { t } from '../i18n/en';
import {
  Meta, currentTutorialStep, lessonAdvance, lessonHint, lessonStart, lessonView, nextLesson, nextTutorialStep, partOf, tutorialStart,
  type LessonProgress, type TutorialState,
} from '../meta';
import { LocalStorageBackend } from '../save/backend';
import { eggSpots, Sim } from '../sim/sim';
import type { SimEvent, StageConfig } from '../sim/types';
import { artReady, prepareArt } from '../render/art';
import { StageView } from '../render/stage';
import { RunTracker } from './runTracker';
import { Session, autoQuality, watchSize } from './session';
import * as S from './store';

type EventListener = (events: SimEvent[], sim: Sim) => void;

/**
 * The Training Ground while it is open (null otherwise). `intro` is the welcome card; `lesson` is the lesson in
 * hand, which stays on show after it is finished until the player moves on.
 */
export interface TrainingState { intro: boolean; lesson: LessonProgress | null; tried?: PowerChoice }

/** The app shell: owns the meta layer and the current stage session, and moves between screens. */
export class Game {
  private local = new Meta(new LocalStorageBackend());
  readonly drive = signal<DriveSession | null>(null);
  readonly drivePanel = signal<'open' | 'setup' | 'manage' | 'parked' | 'discard' | null>(null);
  readonly parked = signal<Bytes | null>(null);
  readonly locking = signal(false);
  canDrive = false;
  get meta(): Meta { return this.drive.value?.meta ?? this.local; }
  session: Session | null = null;
  /** A stage that has been quit and is still playing its collapse. */
  private leaving: Session | null = null;
  devAnywhere = false;
  /** The §14.4 tutorial while it is running; null otherwise. The HUD shows the current prompt. */
  readonly tutorial = signal<TutorialState | null>(null);
  readonly training = signal<TrainingState | null>(null);
  /** Where Leave leads: the screen the Training Ground was opened from. */
  private trainingFrom: S.Screen = 'title';
  private pendingPurist = false;
  /** The run-log's watcher for the stage in play (decision 51); null on a practice stage. */
  private tracker: RunTracker | null = null;
  private listeners: EventListener[] = [];
  private last: { world: PlayId; difficulty: DifficultyId; endless: boolean; purist: boolean } | null = null;
  /** The title's backdrop (§14.1): a real stage with nobody on it. */
  private diorama: { view: StageView; world: WorldId; raf: number; stop: () => void } | null = null;
  /** True while the live diorama is on the canvas, so the title can step aside for it. */
  readonly dioramaOn = signal(false);
  private backdrop = 0;
  /** No extra history on disk. A checkpoint already knows how to reconstruct its own choices. */
  private lastSpots = new Map<PlayId, number[]>();
  private request = 0;
  readonly scenery = signal<'waiting' | 'failed' | null>(null);

  constructor(readonly canvas: HTMLCanvasElement) {
    this.onEvents((ev, sim) => this.meta.onEvents(ev, sim));
    this.onEvents((ev) => this.watch(ev));
    this.onEvents((ev, sim) => this.tracker?.on(ev, sim));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveNow();
    });
  }

  /** A verified drive profile replaces only the playing session. Password changes retain the paused stage. */
  useDrive(next: DriveSession): void {
    const old = this.drive.peek();
    if (old) old.close();
    else {
      this.local.dispose();
      this.lastSpots.clear();
      this.last = null;
    }
    batch(() => {
      this.drive.value = next;
      this.parked.value = null;
      this.drivePanel.value = null;
      if (!old) S.screen.value = 'map';
    });
  }

  /** Drop every reference to the running stage. A pending encrypted checkpoint can be unlocked again in this tab. */
  lockDrive(keep: boolean): void {
    const current = this.drive.peek();
    if (!current) return;
    this.cancelLoad(true);
    current.close();
    this.leaving?.dispose();
    this.leaving = null;
    this.session?.dispose();
    this.session = null;
    this.tracker = null;
    this.last = null;
    this.lastSpots.clear();
    batch(() => {
      this.drivePanel.value = null;
      this.parked.value = keep ? current.latest.peek().bytes : null;
      this.local = new Meta(new LocalStorageBackend());
      this.drive.value = null;
      this.training.value = null;
      this.tutorial.value = null;
      S.stageWarning.value = S.announcement.value = S.toast.value = S.result.value = null;
      S.captions.value = [];
      S.paused.value = false;
      S.screen.value = 'profiles';
      this.locking.value = false;
    });
  }

  /** Subscribe to simulation events (audio, achievements). */
  onEvents(fn: EventListener): void {
    this.listeners.push(fn);
  }

  /** Wait before changing a profile, ledger or active stage. Back can cancel a slow load. */
  private waitForArt(id: StageId, ready: () => void): boolean {
    if (artReady(id)) return false;
    const token = ++this.request;
    const from = S.screen.peek();
    this.scenery.value = 'waiting';
    void prepareArt(id).then(() => {
      if (token !== this.request) return;
      this.scenery.value = null;
      if (S.screen.peek() === from) ready();
    }, () => {
      if (token === this.request) this.scenery.value = 'failed';
    });
    return true;
  }

  cancelLoad(navigating = false): void {
    this.request++;
    this.scenery.value = null;
    // A popstate already has a destination. Avoid replacing it with the title URL during boot.
    if (!navigating && S.screen.peek() === 'loading') S.screen.value = 'title';
  }

  startStage(
    worldId: PlayId,
    difficulty: DifficultyId,
    opts: { seed?: number; endless?: boolean; purist?: boolean } = {},
  ): void {
    if (this.waitForArt(worldId, () => this.startStage(worldId, difficulty, opts))) return;
    this.pendingPurist = opts.purist ?? false;
    const seed = opts.seed ?? (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
    const config = this.meta.stageConfig(worldId, difficulty, seed, opts.endless ?? false, opts.purist ?? false);
    const saved = this.meta.profile.value?.run?.config;
    const world = stageWorld(worldId);
    const previous = this.lastSpots.get(worldId) ??
      (saved?.world === worldId ? saved.eggSpots ?? eggSpots(world, saved.seed) : undefined);
    // Explicit seeds, including test runs, remain exactly reproducible.
    if (previous && opts.seed === undefined) config.eggSpots = eggSpots(world, seed, previous);
    this.begin(new Sim(config, this.simOpts(worldId)));
  }

  /**
   * Open the Training Ground (v1.1): a practice stage outside the campaign. It is built here rather than through
   * `meta.stageConfig` so that the meta layer never hears of it: no ledger, no saved run, no stars, XP, codex
   * entries or achievements. Every tower is available, no boosts apply, and the seed is fixed.
   */
  startTraining(): void {
    if (this.waitForArt('training', () => this.startTraining())) return;
    const from = S.screen.value;
    if (from !== 'stage' && from !== 'loading') this.trainingFrom = from === 'map' ? 'map' : 'title';
    this.pendingPurist = false;
    // Having found the way in, the player needs no "New here?" on the map.
    this.meta.answerTrainingOffer();
    this.begin(
      new Sim(
        {
          world: 'training', difficulty: PRACTICE.difficulty, seed: 1, boosts: {}, towers: TOWER_LIST.map((d) => d.id), spells: [],
          champion: false, autoStart: false, endless: false, practice: { roles: [...ROLES], toughness: 'normal' },
        },
        { world: stageWorld('training'), devEnabled: false },
      ),
    );
  }

  /** Leave the Training Ground for wherever it was opened from. The island falls away as any stage does. */
  leaveTraining(): void {
    this.quit(this.trainingFrom);
  }

  /**
   * Begin a lesson, or one of a tower lesson's three parts (from the list, the welcome card, "Next" or the part
   * marks): the matching enemies, and the boss if the lesson has one, set out at once.
   */
  startLesson(id: string, part: LessonPartNo = 1): void {
    const def = lessonById(id);
    const unit = def && lessonPart(def, part);
    const s = this.session;
    if (!def || !unit || !s?.sim.practice) return;
    // Most lessons begin with an empty yard, so that what happens next is plainly the new tower's doing.
    if (!unit.keep) s.clearAll(false);
    s.setMarch(unit.roles, unit.toughness);
    if (unit.boss) s.sendBoss(unit.boss, false, true);
    this.training.value = { intro: false, lesson: lessonStart(def, part) };
    const title = t(`training.lesson.${def.id}.title`);
    S.announce(part === 1 ? `${title}. ${this.lessonWhy(def, 1)}` : t('training.announce.part', { name: title, part: t(`training.part.${part}`), why: this.lessonWhy(def, part) }));
    this.pollLesson([]);
  }

  /** The paragraph a lesson's card opens with, for the part in hand. */
  lessonWhy(def: LessonDef, part: LessonPartNo): string {
    if (part === 2) return t(`training.place.${def.id}`);
    if (part === 3) return t('training.grow.why');
    return t(`training.lesson.${def.id}.why`, { n: def.id === 'targeting' ? TARGETING.length : Math.round(ECONOMY.highGroundRange * 100), modes: TARGETING.map((m) => t(`targeting.${m}`)).join(', ') });
  }

  /**
   * Part 3, once a superpower has been tried: the tower goes back to the fork and the part runs again from there,
   * so the other one can be chosen. The star already earned stays earned.
   */
  tryOther(): void {
    const state = this.training.value, s = this.session;
    const def = state?.lesson ? lessonById(state.lesson.id) : undefined;
    if (!state?.lesson || state.lesson.part !== 3 || !def?.tower || !s?.sim.practice) return;
    const tw = s.sim.towers.find((o) => o.def === def.tower && o.power) ?? s.sim.towers.find((o) => o.def === def.tower);
    const tried = tw?.power ?? state.tried;
    if (!tw || s.backToFork(tw.id) < 0) return;
    // The four upgrades are standing already: tick them quietly, so that the one thing said is where we are.
    this.training.value = { intro: false, lesson: lessonAdvance(def, lessonStart(def, 3), lessonView(s.sim), []), tried };
    this.pollLesson([]);
    S.announce(t('training.announce.otherWay'));
  }

  /** The next unfinished lesson of the tour, or the first one again when all are done. */
  nextLessonId(): string {
    const now = this.training.value?.lesson?.id ?? null;
    return (nextLesson(now, this.meta.lessonsDone()) ?? LESSONS[0]!).id;
  }

  /** Put the tour away and let everybody march again. Lessons already finished stay finished. */
  freePlay(): void {
    const s = this.session;
    if (!s?.sim.practice || !this.training.value) return;
    const had = !!this.training.value.lesson;
    this.training.value = { intro: false, lesson: null };
    s.hint = null;
    s.zone = null;
    if (had) s.setMarch([...ROLES], 'normal');
    s.updateHud();
  }

  /** Called as the HUD refreshes, so a lesson notices things that came with no event (an aura taking hold). */
  checkLesson(): void {
    if (this.training.value?.lesson) this.pollLesson([]);
  }

  /** Look at the yard on the lesson's behalf: tick off what has happened and move the tile hint. */
  private pollLesson(events: readonly SimEvent[]): void {
    const state = this.training.value;
    const s = this.session;
    const def: LessonDef | undefined = state?.lesson ? lessonById(state.lesson.id) : undefined;
    if (!state?.lesson || !def || !s) return;
    const view = lessonView(s.sim), unit = partOf(def, state.lesson);
    const next = lessonAdvance(def, state.lesson, view, events);
    s.hint = lessonHint(def, next, view);
    s.zone = next.done ? null : (unit.zone ?? null);
    // A boss that has walked off before the lesson was learned comes round again, with every power ready.
    if (unit.boss && !next.done && !s.practiceBoss) s.sendBoss(unit.boss, false, true);
    if (next === state.lesson) return;
    this.training.value = { ...state, lesson: next };
    // Part 3 says what each upgrade changed as it is taken.
    if (next.part === 3 && def.tower)
      unit.steps.forEach((step, i) => {
        if (step.kind === 'have' && step.tier && next.met[i] && !state.lesson!.met[i] && !next.met[i + 1])
          S.announce(t('training.announce.upgraded', { name: t(`tower.${def.tower}.upgrades.${step.tier - 1}.name`), effect: t(`tower.${def.tower}.upgrades.${step.tier - 1}.effect`) }));
      });
    if (next.done) {
      const title = t(`training.lesson.${def.id}.title`);
      this.meta.completeLesson(def.id, next.part);
      S.say(t(next.part === 1 ? 'training.learned' : 'training.starred'));
      S.announce(next.part === 1 ? t('training.announce.learned', { name: title }) : t('training.announce.starred', { name: title, part: t(`training.part.${next.part}`) }));
    }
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
    if (!artReady(worldId)) {
      const current = this.backdrop;
      // The title already has the illustrated island as a fallback.
      void prepareArt(worldId).then(() => {
        if (current === this.backdrop && S.screen.peek() === 'title') this.showDiorama(worldId);
      }).catch(() => {});
      return;
    }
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
      const sized = new AbortController();
      watchSize(this.canvas, () => view.resize(), sized.signal);
      d.stop = () => sized.abort();
      this.canvas.classList.add('diorama');
      this.diorama = d;
      this.dioramaOn.value = true;
    } catch {
      this.hideDiorama();
    }
  }

  hideDiorama(): void {
    this.backdrop++;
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
    const run = this.savedRun();
    if (run && this.waitForArt(run.world, () => {
      if (!this.continueRun() && S.screen.peek() === 'loading') S.screen.value = 'title';
    })) return true;
    const snap = this.meta.loadRun();
    if (!snap) return false;
    try {
      const sim = Sim.restore(snap, this.simOpts(snap.config.world));
      const l = this.meta.profile.value?.ledger;
      this.pendingPurist = !!l && l.seed === snap.config.seed && l.world === snap.config.world && l.difficulty === snap.config.difficulty && l.purist;
      this.begin(sim);
      return true;
    } catch {
      // Preserve the original for export and recovery.
      this.meta.reportUnreadableRun();
      return false;
    }
  }

  private simOpts(worldId: StageId): { world: ReturnType<typeof stageWorld>; devEnabled?: boolean } {
    return { world: stageWorld(worldId), devEnabled: this.devAnywhere ? true : undefined };
  }

  private begin(sim: Sim): void {
    this.hideDiorama();
    // A stage that is still collapsing gives the canvas up at once.
    this.leaving?.dispose();
    this.leaving = null;
    this.session?.dispose();
    const cfg: StageConfig = sim.config;
    const practice = !!cfg.practice || isPractice(cfg.world);
    // Restart only ever restarts a campaign stage; a practice stage has nothing to restart.
    this.last = isPractice(cfg.world)
      ? null
      : { world: cfg.world, difficulty: cfg.difficulty, endless: cfg.endless, purist: this.pendingPurist };
    if (!isPractice(cfg.world)) this.lastSpots.set(cfg.world, [...sim.eggSpot]);
    this.pendingPurist = false;
    this.training.value = practice ? { intro: true, lesson: null } : null;
    // A run picked up from a save has already played some of its waves unseen by this tracker.
    const tracker = (this.tracker = practice ? null : new RunTracker(sim.tick > 0));
    if (tracker && sim.waveIndex >= STAGE_WAVES) tracker.done = true;
    const log = (won: boolean): void => {
      if (tracker && !tracker.done) this.meta.logRun(tracker.finish(won ? 'won' : 'lost', sim, new Date().toISOString()));
    };
    this.session = new Session(this.canvas, sim, {
      onEvents: (ev, s) => {
        for (const fn of this.listeners) fn(ev, s);
      },
      onAutosave: () => { this.saveNow(); },
      onEnd: (result) => {
        if (practice) return;
        Object.assign(result, this.meta.applyResult(result));
        log(result.won);
      },
      onStageCleared: (result) => {
        if (practice) return;
        this.meta.applyResult(result, sim.lastSnapshot);
        log(true);
        S.say(t('ui.results.endlessCleared'));
      },
    });
    // A resumed run is past the point where being told how to place an Archer helps.
    this.tutorial.value =
      !isPractice(cfg.world) && sim.waveIndex === 0 && this.meta.tutorialDue(cfg.world, cfg.difficulty)
        ? tutorialStart()
        : null;
    S.screen.value = 'stage';
    this.session.start();
    if (this.drive.peek()) this.saveNow();
  }

  /** Feed the tutorial and write the sound captions the session does not already write. */
  private watch(events: SimEvent[]): void {
    if (this.training.value) this.pollLesson(events);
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

  /** The auto-cast setting is the default for new powers; changed mid-stage it also sets the towers already there. */
  setAutoCast(on: boolean): void {
    this.session?.setAutoCastEvery(on);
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
  savedRun(): { world: PlayId; difficulty: DifficultyId; wave: number; endless: boolean } | null {
    const run = this.meta.profile.value?.run;
    return run && !isPractice(run.config.world)
      ? {
          world: run.config.world,
          difficulty: run.config.difficulty,
          wave: run.waveIndex + 1,
          endless: run.waveIndex >= STAGE_WAVES,
        }
      : null;
  }

  /**
   * Carry a won run on into endless (§10.3): the same towers, coins, lives and curiosities, with wave 11
   * next. Keep absolute totals together with the already credited values, including elapsed time.
   */
  continueEndless(): boolean {
    const s = this.session;
    if (!s || s.sim.phase !== 'victory' || s.sim.config.endless) return false;
    const snap = s.sim.snapshot();
    snap.config = { ...snap.config, endless: true };
    this.pendingPurist = this.last?.purist ?? false;
    try {
      const sim = Sim.restore(snap, this.simOpts(snap.config.world));
      this.meta.saveRun(sim.lastSnapshot);
      this.begin(sim);
      return true;
    } catch {
      return false;
    }
  }

  restart(): void {
    // Giving a stage up part-way says something about how hard it was: the run log keeps it (decision 51).
    const sim = this.session?.sim;
    if (sim && this.tracker?.started(sim) && !S.result.value) this.meta.logRun(this.tracker.finish('restarted', sim, new Date().toISOString()));
    if (this.last)
      this.startStage(this.last.world, this.last.difficulty, {
        endless: this.last.endless,
        purist: this.last.purist,
      });
  }

  /** A planning edit can be captured directly. Mid-wave saves resume from the last boundary. */
  saveNow(): boolean {
    const s = this.session;
    if (!s || s.finished || s.sim.practice) return false;
    const sim = s.sim;
    if (sim.phase === 'victory' || sim.phase === 'defeat') return false;
    this.meta.saveRun(sim.phase === 'prepare' || sim.phase === 'between' ? sim.snapshot() : sim.lastSnapshot);
    return this.meta.progressSaved.value;
  }

  quit(to: S.Screen | (() => void) = 'title'): void {
    this.request++;
    this.scenery.value = null;
    this.saveNow();
    const leaving = this.session;
    leaving?.leave();
    const navigate = (): void => {
      if (typeof to === 'function') to();
      else S.screen.value = to;
    };
    this.training.value = null;
    this.session = null;
    S.result.value = null;
    S.paused.value = false;
    this.tutorial.value = null;
    S.stageWarning.value = null;
    if (!leaving) {
      // A second request while a stage is still falling away wins over the first.
      this.leaving?.dispose();
      this.leaving = null;
      navigate();
      return;
    }
    // The island falls away block by block before the next screen appears (decision 14). The timeout
    // guards against a stalled frame loop (a hidden tab) leaving the player on an empty stage.
    this.leaving = leaving;
    const done = (): void => {
      if (this.leaving !== leaving) return;
      this.leaving = null;
      leaving.dispose();
      if (S.screen.value === 'stage') navigate();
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
