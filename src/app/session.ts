import { audio } from '../audio';
import { FAVOUR } from '../data/economy';
import { MARSHAL } from '../data/marshal';
import { TOWERS } from '../data/towers';
import {
  SPELL_IDS,
  TARGETING,
  type PowerChoice,
  type Role,
  type SpellId,
  type TargetingMode,
  type Toughness,
  type TowerId,
  type UnitKind,
  type WorldId,
} from '../data/types';
import { effect } from '@preact/signals';
import { t } from '../i18n/en';
import { StageView, onPicture } from '../render/stage';
import { planMarshal } from '../sim/marshal';
import type { Sim } from '../sim/sim';
import type { Command, RunSnapshot, SimEvent, Tower } from '../sim/types';
import * as S from './store';

/** Two presses on the same tower within this window count as a double click or double tap. */
const DOUBLE_PRESS_MS = 400;
/** "Sell all" pressed once waits this long for the second press that means it. */
const SELL_ALL_CONFIRM_MS = 5000;

export interface SessionHooks {
  /** Every batch of simulation events, for audio and meta bookkeeping. */
  onEvents?(events: SimEvent[], sim: Sim): void;
  onAutosave?(snap: RunSnapshot): void;
  onEnd?(result: S.StageResult): void;
  /** Wave 10 cleared while the stage continues in endless mode. */
  onStageCleared?(result: S.StageResult): void;
}

const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/** Cursor keys in clockwise order from Up: the index is the quarter turn. */
const MOVE_KEYS: Record<string, number> = {
  arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3,
};
/** The four tile directions in the order they come round the screen, clockwise from the upper right. */
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/** One stage being played: owns the loop, the view and the input; the UI talks to it through its methods. */
export class Session {
  readonly view: StageView;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private frames = 0;
  private fpsT = 0;
  private fpsN = 0;
  private fps = 60;
  /** Half-seconds in a row that were slow, or quick; when resolution was last raised; the most it may be raised to. */
  private slow = 0;
  private quick = 0;
  private raisedAt = -Infinity;
  private ceiling = 1;
  /** Frames drawn since the stage was paused: a paused stage is drawn at a third of the rate. */
  private idle = 0;
  private realSeconds = 0;
  private ended = false;
  get finished(): boolean { return this.ended; }

  /** Keep drawing the collapse, without ticks, input or a pending result card. */
  leave(): void {
    this.ended = true;
    this.abort.abort();
  }
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; type: string }>();
  private pinch = 0;
  /** True once the finger now down has dragged the zoomed view, so its lift is not a tap. */
  private dragged = false;
  private panning = false;
  private abort = new AbortController();
  private lowLivesSaid = false;
  private pickedAt = -1e9;
  /** The placed tower last pressed on the stage, and when: a second press on it in time selects every tower. */
  private pressed = { id: -1, at: -1e9 };
  /** A boss that has become several bodies: who they are and what each had when they parted (for the boss bar). */
  private split: { ids: number[]; max: number } | null = null;
  private stopSettings: () => void = () => {};
  /** The keyboard tile cursor, or null while the pointer is in charge. */
  private cur: { x: number; z: number } | null = null;
  private lastMove = { x: -1, y: -1 };
  /** Practice stages: the tile (and tower) the current lesson suggests; drawn as an outline over the stage. */
  hint: { tower: TowerId; x: number; z: number } | null = null;
  /** Practice stages: the stretch of road the current lesson is about (tiles and a label key), outlined likewise. */
  zone: { label: string; tiles: readonly (readonly [number, number])[] } | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly sim: Sim,
    private hooks: SessionHooks,
  ) {
    const st = S.settings.value;
    const quality = st.quality === 'auto' ? autoQuality() : st.quality;
    this.view = new StageView(canvas, sim, {
      theatre: st.theatre,
      reducedMotion: st.reducedMotion,
      quality,
      damageNumbers: st.damageNumbers,
      colourBlind: st.colourBlind,
    }, () => S.paused.peek() || this.ended);
    S.paused.value = false;
    S.speed.value = st.speed;
    S.selected.value = -1;
    this.dropGroup();
    S.placing.value = null;
    S.placeWater.value = false;
    S.placeLocked.value = S.placeManyPref.value;
    S.infoMode.value = false;
    S.aim.value = null;
    S.result.value = null;
    S.pendingPlace.value = null;
    S.fork.value = -1;
    S.cursor.value = null;
    S.announcement.value = null;
    S.cardTower.value = null;
    S.enemyCard.value = null;
    S.tileHint.value = null;
    S.tileZone.value = null;
    this.bind();
    this.updateHud();
    // The view reads its settings live, so a change made in the in-stage settings sheet shows at once.
    // Quality is the exception: the particle pools and antialiasing are fixed when the stage is built, so
    // only its resolution follows straight away and the rest waits for the next stage.
    // A compact tower tray is one row while the towers won, and one tile for the rest, fit in four places
    // (ui/Hud.tsx, `trayRows`): the camera frames the island above whichever it is.
    const all = Object.keys(TOWERS).length,
      open = Object.values(TOWERS).filter((d) => sim.config.towers.includes(d.id)).length;
    this.view.setTrayRows(open + (open < all ? 1 : 0) <= 4 ? 1 : 2);
    const stopPicture = onPicture((lost) => this.picture(lost));
    this.abort.signal.addEventListener('abort', stopPicture, { once: true });
    let first = true;
    this.stopSettings = effect(() => {
      const now = S.settings.value;
      if (first) {
        first = false;
        return;
      }
      const vs = this.view.settings;
      vs.theatre = now.theatre;
      vs.reducedMotion = now.reducedMotion;
      vs.damageNumbers = now.damageNumbers;
      vs.colourBlind = now.colourBlind;
      const q = now.quality === 'auto' ? autoQuality() : now.quality;
      if (q !== vs.quality) {
        vs.quality = q;
        this.view.resize();
      }
    });
  }

  /**
   * The browser took the picture away (a phone short of memory, or a long spell in the background): the stage
   * stops and says so, so nothing marches on unseen. When the picture is back it is drawn afresh; the player
   * resumes when ready.
   */
  private picture(lost: boolean): void {
    if (lost) {
      if (!this.ended) S.paused.value = true;
      S.stageWarning.value = { text: t('ui.hud.pictureLost'), until: performance.now() + 3_600_000 };
      S.announce(t('ui.hud.pictureLost'));
    } else {
      S.stageWarning.value = null;
      this.view.resize();
      S.announce(t('ui.hud.pictureBack'));
    }
  }

  start(): void {
    this.last = performance.now();
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      // Paused, the island only breathes: two frames in three are skipped, which is most of the work a phone
      // would otherwise do (and most of the heat) while the player reads the pause menu or has put it down.
      if (S.paused.value && !this.ended && this.idle++ % 3 !== 0) return;
      if (!S.paused.value) this.idle = 0;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tickFrame(dt);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private tickFrame(dt: number): void {
    if (!S.paused.value && !this.ended) {
      this.realSeconds += dt;
      this.acc += dt * S.speed.value;
      let steps = 0;
      while (this.acc >= 1 / 60 && steps++ < 16) {
        this.sim.step();
        this.acc -= 1 / 60;
      }
      if (this.acc > 0.2) this.acc = 0;
    }
    if (this.abort.signal.aborted) {
      this.view.render(dt);
      return;
    }
    this.flush();
    // The moment nothing is selected the island starts back; it does not wait for the panel to leave the page.
    if (S.selected.value < 0 && S.group.value.length < 2) this.view.stepAside(0, 0);
    this.view.selected = S.selected.value;
    this.view.render(S.paused.value ? 0 : dt);
    this.fpsT += dt;
    this.fpsN++;
    if (this.fpsT >= 0.5) {
      this.fps = this.fpsN / this.fpsT;
      this.fpsT = 0;
      this.fpsN = 0;
      this.pace();
    }
    // A paused stage is drawn a third as often, so its interface is refreshed every second frame instead.
    if (this.frames++ % (S.paused.value ? 2 : 6) === 0) this.updateHud();
  }

  /**
   * Called twice a second with a fresh frame rate. On "auto" quality the stage gives up resolution when frames
   * come slowly (two seconds under 45 a second: one step of 15%, down to 60%), and takes it back after ten good
   * seconds. If a step back up is followed by slowness again within six seconds, that step is not tried again
   * on this stage, so the picture does not pump. Only the surplus above one device pixel per CSS pixel is ever
   * given up (`StageView.pixelRatio`), so on a plain desktop screen this changes nothing.
   */
  private pace(): void {
    if (S.settings.value.quality !== 'auto' || S.paused.value || document.hidden || this.realSeconds < 3) {
      this.slow = this.quick = 0;
      return;
    }
    this.slow = this.fps < PACE.slowFps ? this.slow + 1 : 0;
    this.quick = this.fps > PACE.quickFps ? this.quick + 1 : 0;
    const scale = this.view.resolution.scale;
    if (this.slow >= PACE.slowHalves && scale > PACE.floor) {
      const next = Math.max(PACE.floor, scale * PACE.step);
      if (this.realSeconds - this.raisedAt < PACE.regret) this.ceiling = next;
      this.view.setResolutionScale(next);
      this.slow = 0;
    } else if (this.quick >= PACE.quickHalves && scale < this.ceiling) {
      this.view.setResolutionScale(Math.min(this.ceiling, scale / PACE.step));
      this.raisedAt = this.realSeconds;
      this.quick = 0;
    }
  }

  /** Deliver pending simulation events to the view, the UI and the hooks. */
  flush(): void {
    const events = this.sim.drainEvents();
    if (!events.length) return;
    this.view.handle(events);
    this.hooks.onEvents?.(events, this.sim);
    for (const e of events) this.onEvent(e);
  }

  private onEvent(e: SimEvent): void {
    switch (e.type) {
      case 'bossEnter':
        S.bossCard.value = { id: e.s, big: e.v === 1, until: performance.now() + (e.v ? 3000 : 1800) };
        this.caption(t('hud.bossApproaching'));
        S.announce(t('ui.announce.boss', { name: t(`boss.${e.s}.name`), caption: t('hud.bossApproaching') }));
        break;
      case 'waveStart':
        S.announce(t('ui.announce.wave', { n: e.v }));
        break;
      case 'leak':
        if (this.sim.lives > 0 && this.sim.lives <= this.sim.maxLives * 0.25 && !this.lowLivesSaid) {
          this.lowLivesSaid = true;
          S.say(t('hud.lowLives'));
        } else S.say(t('hud.leak'));
        break;
      case 'egg':
        S.say(t('hud.egg'));
        break;
      case 'fx':
        // The Vanishing Point is meant to become two: say so, or the second boss looks like a mistake.
        if (e.s === 'twoPlaces') {
          S.say(t('hud.twoPlaces'));
          this.caption(t('ui.caption.twoPlaces'));
          S.announce(t('ui.announce.twoPlaces'));
        }
        break;
      case 'powerReady':
        this.caption(t('hud.powerReady'));
        break;
      case 'autosave':
        this.hooks.onAutosave?.(this.sim.lastSnapshot);
        break;
      case 'victory':
        if (e.s === 'endless') this.hooks.onStageCleared?.(this.makeResult(true));
        else this.finish(true);
        break;
      case 'defeat':
        this.finish(false);
        break;
    }
  }

  private caption(text: string): void {
    if (!S.settings.value.captions) return;
    const id = performance.now();
    S.captions.value = [...S.captions.value.slice(-2), { text, id }];
    setTimeout(() => {
      S.captions.value = S.captions.value.filter((c) => c.id !== id);
    }, 3000);
  }

  private makeResult(won: boolean): S.StageResult {
    const sim = this.sim;
    return {
      // A practice stage never ends, so a result is always a campaign world's.
      world: sim.config.world as WorldId,
      difficulty: sim.config.difficulty,
      won,
      lives: sim.lives,
      maxLives: sim.maxLives,
      seconds: sim.tick / 60,
      wave: sim.waveIndex + (won ? 0 : 1),
      stats: { ...sim.stats, towerTypes: [...sim.stats.towerTypes] },
      eggs: [...sim.eggsFound],
      // Past wave 10 the run is an endless leg whatever the switch says now (turning it off is how such a leg ends).
      endless: sim.config.endless || sim.waveIndex > 10 || (!won && sim.waveIndex >= 10),
    };
  }

  private finish(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    const result = this.makeResult(won);
    this.hooks.onEnd?.(result);
    // Leave a beat for the boss's death or Her last flash before the results card (skippable by any click).
    const show = () => {
      if (!S.result.value) S.result.value = result;
    };
    const wait = won && !S.settings.value.reducedMotion ? 2600 : 900;
    const timer = setTimeout(show, wait);
    // A stage restarted or left inside that beat must not have this card appear over whatever follows.
    this.abort.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    this.canvas.addEventListener(
      'pointerdown',
      () => {
        clearTimeout(timer);
        show();
      },
      { once: true, signal: this.abort.signal },
    );
  }

  // ───────────────────────────── actions the UI calls ─────────────────────────────

  canBuild(): boolean {
    return !(S.paused.value && !this.sim.diff.buildWhilePaused);
  }

  findEgg(index: number): boolean {
    return !S.paused.peek() && this.send({ type: 'ClickEgg', index });
  }

  private send(cmd: Command): boolean {
    if (this.ended) return false;
    const ok = this.sim.apply(cmd);
    this.flush();
    this.updateHud();
    return ok;
  }

  private build(cmd: Command): boolean {
    if (!this.canBuild()) {
      S.say(t('hud.noBuildPaused'));
      return false;
    }
    return this.send(cmd);
  }

  /** Practice: the towers whose water form has already been pointed out this visit. */
  private toldAfloat = new Set<TowerId>();

  pickTower(id: TowerId | null, waterOnly = false): void {
    if (id && !this.sim.config.towers.includes(id)) return;
    if (id && waterOnly) {
      // Water only (decision 39): the tower is taken in hand, or kept there, and only open water is offered. Asked
      // for again it lifts the limit. A tower that cannot float, or a map with no water, says so and picks as usual.
      const floats = !!TOWERS[id].water;
      if (!floats || !this.sim.map.tiles.some((tl) => this.sim.map.floatable(tl.x, tl.z, 1))) {
        S.say(t(floats ? 'ui.water.noWater' : 'ui.water.noForm', { name: t(`tower.${id}.name`) }));
        if (S.placing.value !== id) this.pickTower(id);
        return;
      }
      const limit = !(S.placing.value === id && S.placeWater.value);
      if (S.placing.value !== id) this.pickTower(id);
      S.placeWater.value = limit;
      S.pendingPlace.value = null;
      this.view.setPlacing(id, limit);
      const line = t(limit ? 'ui.water.only' : 'ui.water.anywhere', { name: t(`tower.${id}.name`), form: t(`tower.${id}.water.name`) });
      S.say(line);
      S.announce(line);
      return;
    }
    // One press takes the tower in hand; whether it is put down once or many times is the One / Many switch
    // (decisions 22b and 32). A second press on the same tower straight after is a shortcut that turns the switch
    // to Many for as long as this tower is held. A later press on the tower in hand puts it away.
    const now = performance.now();
    const again = id !== null && S.placing.value === id;
    if (again && now - this.pickedAt < DOUBLE_PRESS_MS) {
      S.placeLocked.value = true;
      return;
    }
    this.pickedAt = now;
    // Whenever a tower is taken up or put away the switch goes back to what the player set by hand.
    S.placeLocked.value = S.placeManyPref.value;
    S.placing.value = again ? null : id;
    S.placeWater.value = false;
    S.aim.value = null;
    S.pendingPlace.value = null;
    if (S.placing.value) {
      S.selected.value = -1;
      this.dropGroup();
      S.cardTower.value = null;
      // The Training Ground has a pond: the first time a tower that can float is taken up there, say so (decision 39).
      const held = S.placing.value;
      if (this.sim.practice && TOWERS[held].water && !this.toldAfloat.has(held) && this.sim.map.tiles.some((tl) => this.sim.siteFor(held, tl.x, tl.z) === 'water')) {
        this.toldAfloat.add(held);
        S.say(t('training.water.hint', { name: t(`tower.${held}.name`), form: t(`tower.${held}.water.name`) }));
      }
    }
    this.view.setPlacing(S.placing.value, S.placeWater.value);
  }

  /** The One / Many switch, set by hand: it applies at once to a tower in hand and is kept for later stages. */
  setPlaceMany(on: boolean): void {
    S.placeManyPref.value = on;
    S.placeLocked.value = on;
    S.announce(t(on ? 'ui.announce.many' : 'ui.announce.one'));
  }

  /** The I key: the card of the tower slot in focus, else the tower in hand, else the selected tower's kind. */
  toggleCard(): void {
    if (S.cardTower.value) {
      S.cardTower.value = null;
      return;
    }
    const el = document.activeElement;
    const focused = el instanceof HTMLElement ? el.dataset.tower : undefined;
    const id =
      focused && focused in TOWERS
        ? (focused as TowerId)
        : (S.placing.value ?? this.sim.tower(S.selected.value)?.def ?? null);
    if (!id) {
      S.announce(t('ui.announce.noCard'));
      return;
    }
    S.cardTower.value = id;
    S.announce(`${t('card.label', { name: t(`tower.${id}.name`) })}. ${t(`card.purpose.${id}`)}`);
  }

  place(x: number, z: number, keep: boolean): boolean {
    const id = S.placing.value;
    if (!id) return false;
    // Asked before the build, which changes the answer: the tile is taken afterwards.
    const why = this.whyNot(id, x, z);
    const wet = this.waterWhy(id, x, z);
    // The tile decides (decision 39): on open water the tower is built as its water form, and is named as one.
    const afloat = this.sim.siteFor(id, x, z) === 'water';
    const ok = !wet && this.build({ type: 'PlaceTower', tower: id, x, z });
    if (ok) S.announce(t('ui.announce.placed', { name: t(`tower.${id}${afloat ? '.water' : ''}.name`), x: x + 1, z: z + 1 }));
    else {
      S.announce(t('ui.announce.cannot', { why: why ?? t('ui.cursor.why.ground') }));
      // A refusal that is about water is said where a sighted player sees it too: the rule is new to them.
      if (wet) S.say(t('ui.water.refused', { why: wet }));
    }
    if (ok && !keep && !S.placeLocked.value) this.pickTower(null);
    else this.view.setPlacing(S.placing.value, S.placeWater.value);
    return ok;
  }

  confirmPending(): void {
    const p = S.pendingPlace.value;
    if (p) this.place(p.x, p.z, false);
    S.pendingPlace.value = null;
  }

  cancel(): void {
    S.pendingPlace.value = null;
    if (S.fork.value >= 0) {
      S.fork.value = -1;
      return;
    }
    if (S.aim.value) {
      S.aim.value = null;
      return;
    }
    if (S.placing.value) {
      this.pickTower(null);
      return;
    }
    if (S.group.value.length) {
      this.select(-1);
      S.announce(t('ui.group.announce.deselected'));
      return;
    }
    S.selected.value = -1;
  }

  /** Put down whatever is in hand or selected. The pause menu steps aside while anything is, so this brings it back. */
  letGo(): void {
    S.pendingPlace.value = null;
    S.aim.value = null;
    if (S.placing.value) this.pickTower(null);
    if (S.selected.value >= 0 || S.group.value.length) this.select(-1);
  }

  select(id: number): void {
    const tw = id !== S.selected.value ? this.sim.tower(id) : undefined;
    this.dropGroup();
    S.selected.value = id;
    S.fork.value = -1;
    this.updateHud();
    if (tw) S.announce(t('ui.announce.selected', { what: this.towerText(tw.id) }));
  }

  /** Step the selection through the placed towers, in the order they were built. */
  cycleSelection(by: 1 | -1): void {
    const all = this.sim.towers;
    if (!all.length) return;
    if (S.placing.value) this.pickTower(null);
    const at = all.findIndex((o) => o.id === S.selected.value);
    const tw = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]!;
    if (this.cur) {
      this.cur = { x: tw.x, z: tw.z };
      this.keepInView();
    }
    this.select(tw.id);
  }

  upgrade(): void {
    if (S.group.value.length) {
      this.upgradeAll();
      return;
    }
    const tw = this.sim.tower(S.selected.value);
    if (!tw) return;
    if (tw.tier < 4) this.build({ type: 'Upgrade', id: tw.id });
    else if (!tw.power) S.fork.value = tw.id;
  }

  choosePower(choice: PowerChoice): void {
    const id = S.fork.value >= 0 ? S.fork.value : S.selected.value;
    if (this.build({ type: 'ChoosePower', id, choice })) {
      S.fork.value = -1;
      // On the Training Ground she waits to be asked: the lessons teach the Unleash button, and auto-cast would press it first.
      if (choice === 'active' && S.settings.value.autoCast && !this.sim.practice) this.send({ type: 'SetAutoCast', id, on: true });
    }
  }

  sell(): void {
    if (S.group.value.length) {
      this.sellAll();
      return;
    }
    if (this.build({ type: 'Sell', id: S.selected.value })) S.selected.value = -1;
  }

  /**
   * One step back for the selected tower (or for each tower of a group): the superpower if she has one, which
   * reopens the fork, else a tier. Half of what that step cost comes back (decision 35).
   */
  downgrade(): void {
    if (S.group.value.length) {
      this.downgradeAll();
      return;
    }
    const sim = this.sim,
      tw = sim.tower(S.selected.value);
    if (!tw) return;
    if (!sim.canDowngrade(tw)) {
      S.announce(t('ui.group.announce.noDowngrade'));
      return;
    }
    const name = t(`tower.${tw.def}.name`),
      gaveUp = tw.power !== null,
      n = sim.downgradeValue(tw);
    if (!this.build({ type: 'Downgrade', id: tw.id })) return;
    S.fork.value = -1;
    this.sound('tower.downgrade');
    S.announce(
      gaveUp
        ? t(sim.practice ? 'ui.group.announce.gaveUpFree' : 'ui.group.announce.gaveUp', { name, n })
        : t(sim.practice ? 'ui.group.announce.downgradedFree' : 'ui.group.announce.downgraded', { name, tier: tw.tier, n }),
    );
  }

  // ───────────────────────────── many towers at once (decision 35) ─────────────────────────────

  /** Play a sound that may not exist yet: an id the engine does not know is simply silent. */
  private sound(id: string): void {
    try {
      if (audio.listSounds().some((s) => s.id === id)) audio.playSound(id);
    } catch {
      // No audio is never a reason to stop the game.
    }
  }

  private dropGroup(): void {
    if (S.group.value.length) S.group.value = [];
    S.groupKindOnly.value = false;
    S.sellAllArmed.value = 0;
    if (S.marshalNote.value) S.marshalNote.value = '';
  }

  /** The towers a bulk action applies to, in the order they were built; empty when no group is selected. */
  private groupTowers(): Tower[] {
    const ids = S.group.value;
    return ids.length > 1 ? this.sim.towers.filter((o) => ids.includes(o.id)) : [];
  }

  /**
   * Select every tower on the map, or every tower of one kind. Also reached by a double click or double tap on a
   * placed tower, the "Select all" button in a tower's panel, and Ctrl or Cmd with A.
   */
  selectAll(kind: TowerId | null = null): void {
    const sim = this.sim;
    if (S.placing.value) this.pickTower(null);
    const from = sim.tower(S.selected.value)?.def ?? S.groupKind.value ?? sim.towers[0]?.def ?? null;
    const ids = sim.towers.filter((o) => !kind || o.def === kind).map((o) => o.id);
    if (!ids.length) {
      S.announce(t('ui.group.announce.none'));
      return;
    }
    if (ids.length < 2) {
      this.select(ids[0]!);
      return;
    }
    this.dropGroup();
    S.groupKind.value = kind ?? from;
    S.groupKindOnly.value = kind !== null;
    S.group.value = ids;
    S.selected.value = -1;
    S.fork.value = -1;
    S.aim.value = null;
    this.updateHud();
    S.announce(
      kind
        ? t('ui.group.announce.selectedKind', { n: ids.length, name: t(`tower.${kind}.name`) })
        : t('ui.group.announce.selected', { n: ids.length }),
    );
  }

  /** Which towers "Upgrade each" would reach: those with a tier left, cheapest first, as far as the coins go. */
  private upgradePlan(all: Tower[]): { order: Tower[]; can: number; cost: number; fork: number } {
    const sim = this.sim;
    const order = all.filter((o) => o.tier < 4).sort((a, b) => sim.nextCost(a) - sim.nextCost(b) || a.id - b.id);
    let can = 0,
      cost = 0;
    for (const tw of order) {
      const c = sim.nextCost(tw);
      // A practice stage's purse never runs dry.
      if (!sim.practice && cost + c > sim.coins) break;
      can++;
      cost += c;
    }
    return { order, can, cost, fork: all.filter((o) => o.tier === 4 && !o.power).length };
  }

  /** Raise each tower of the group one tier, cheapest first, until the coins run out. Towers at the fork wait for a choice. */
  upgradeAll(): void {
    const all = this.groupTowers();
    if (!all.length) return;
    if (!this.canBuild()) {
      S.say(t('hud.noBuildPaused'));
      return;
    }
    const sim = this.sim,
      plan = this.upgradePlan(all);
    let done = 0,
      cost = 0;
    for (const tw of plan.order.slice(0, plan.can)) {
      const c = sim.nextCost(tw);
      if (!sim.apply({ type: 'Upgrade', id: tw.id })) break;
      done++;
      cost += c;
    }
    this.flush();
    this.updateHud();
    const said = !plan.order.length
      ? t('ui.group.announce.upgradeNone')
      : done === 0
        ? t('ui.group.announce.upgradePoor')
        : t(sim.practice ? 'ui.group.announce.upgradedFree' : 'ui.group.announce.upgraded', { n: done, of: plan.order.length, cost });
    S.announce(plan.fork ? `${said} ${t('ui.group.forkNote', { n: plan.fork })}` : said);
  }

  /** Take each tower of the group that has a step to give one step back, in the order they were built. */
  downgradeAll(): void {
    const all = this.groupTowers();
    if (!all.length) return;
    if (!this.canBuild()) {
      S.say(t('hud.noBuildPaused'));
      return;
    }
    const sim = this.sim;
    let done = 0,
      back = 0;
    for (const tw of all) {
      if (!sim.canDowngrade(tw)) continue;
      const n = sim.downgradeValue(tw);
      if (!sim.apply({ type: 'Downgrade', id: tw.id })) continue;
      done++;
      back += n;
    }
    this.flush();
    this.updateHud();
    if (done) this.sound('tower.downgrade');
    S.announce(
      done
        ? t(sim.practice ? 'ui.group.announce.downgradedAllFree' : 'ui.group.announce.downgradedAll', { n: done, coins: back })
        : t('ui.group.announce.noDowngrade'),
    );
  }

  /** Set the targeting mode of the selected tower, or of every tower in the group. */
  setTargeting(mode: TargetingMode): void {
    const all = this.groupTowers();
    if (all.length) {
      for (const tw of all) this.sim.apply({ type: 'SetTargeting', id: tw.id, mode });
      this.flush();
      this.updateHud();
      S.announce(t('ui.group.announce.targetAll', { n: all.length, mode: t(`targeting.${mode}`) }));
      return;
    }
    const tw = this.sim.tower(S.selected.value);
    if (tw && this.send({ type: 'SetTargeting', id: tw.id, mode }))
      S.announce(t('ui.group.announce.target', { mode: t(`targeting.${mode}`) }));
  }

  /** Auto-cast on or off for every tower of the group that has an ACTIVE superpower. */
  setAutoCastAll(on: boolean): void {
    const all = this.groupTowers().filter((o) => o.power === 'active');
    if (!all.length) return;
    for (const tw of all) this.sim.apply({ type: 'SetAutoCast', id: tw.id, on });
    this.flush();
    this.updateHud();
    S.announce(t(on ? 'ui.group.announce.autoOn' : 'ui.group.announce.autoOff', { n: all.length }));
  }

  /**
   * Sell every tower of the group. Too much to lose to a slip: a finger must hold the button (which calls this
   * with `sure`), and a click or the X key must be given twice.
   */
  sellAll(sure = false): void {
    const all = this.groupTowers();
    if (!all.length) return;
    if (!this.canBuild()) {
      S.say(t('hud.noBuildPaused'));
      return;
    }
    const sim = this.sim,
      now = performance.now();
    if (!sure && now > S.sellAllArmed.value) {
      S.sellAllArmed.value = now + SELL_ALL_CONFIRM_MS;
      S.announce(t(sim.practice ? 'ui.group.announce.sellArmFree' : 'ui.group.announce.sellArm', { n: all.length, coins: all.reduce((sum, o) => sum + sim.sellValue(o), 0) }));
      return;
    }
    let done = 0,
      coins = 0;
    for (const tw of all) {
      const v = sim.sellValue(tw);
      if (!sim.apply({ type: 'Sell', id: tw.id })) continue;
      done++;
      coins += v;
    }
    this.select(-1);
    this.flush();
    this.updateHud();
    S.announce(t(sim.practice ? 'ui.group.announce.soldAllFree' : 'ui.group.announce.soldAll', { n: done, coins }));
  }

  /**
   * The Marshal: set the targeting of the group (or, with no group, of every tower) to the spread plan of
   * `planMarshal`. Free and without a cooldown: it only presses buttons the player could press.
   */
  marshal(): void {
    const sim = this.sim,
      grp = this.groupTowers(),
      towers = grp.length ? grp : sim.towers;
    if (!towers.length) {
      S.say(t('ui.marshal.none'));
      S.announce(t('ui.marshal.none'));
      return;
    }
    const her = sim.map.monument;
    const plan = planMarshal(towers.map((o) => ({ id: o.id, def: o.def, toHer: Math.hypot(o.cx - her.x, o.cz - her.z), water: !!o.water })));
    let moved = 0;
    for (const tw of [...towers]) {
      const mode = plan.modes.get(tw.id);
      if (mode && mode !== tw.targeting && sim.apply({ type: 'SetTargeting', id: tw.id, mode })) moved++;
    }
    this.flush();
    this.updateHud();
    const summary = MARSHAL.modes
      .filter((m) => plan.counts[m]! > 0)
      .map((m) => `${plan.counts[m]} ${t(`targeting.${m}`)}`)
      .join(', ');
    const idle = plan.aimless ? ` ${t('ui.marshal.aimless', { n: plan.aimless })}` : '';
    const text = !moved ? t('ui.marshal.same') : summary ? t('ui.marshal.done', { summary }) + idle : t('ui.marshal.doneIdle', { n: plan.aimless });
    S.marshalNote.value = grp.length ? text : '';
    S.say(text);
    S.announce(text);
  }

  unleash(): void {
    const tw =
      this.sim.tower(S.selected.value) ?? this.sim.towers.find((o) => o.power === 'active' && o.powerCd <= 0);
    if (!tw || tw.power !== 'active' || tw.powerCd > 0) return;
    const aimKind = TOWERS[tw.def].powers.active.aim;
    if (aimKind === 'none') this.send({ type: 'UsePower', id: tw.id });
    else S.aim.value = { kind: 'power', towerId: tw.id, path: aimKind === 'path' };
  }

  cycleTargeting(): void {
    const all = this.groupTowers();
    if (all.length) {
      // A group that agrees moves on together; one that does not starts again from the first mode.
      const same = all.every((o) => o.targeting === all[0]!.targeting);
      this.setTargeting(same ? TARGETING[(TARGETING.indexOf(all[0]!.targeting) + 1) % TARGETING.length]! : TARGETING[0]);
      return;
    }
    const tw = this.sim.tower(S.selected.value);
    if (tw)
      this.send({
        type: 'SetTargeting',
        id: tw.id,
        mode: TARGETING[(TARGETING.indexOf(tw.targeting) + 1) % TARGETING.length]!,
      });
  }

  setAutoCast(on: boolean): void {
    this.send({ type: 'SetAutoCast', id: S.selected.value, on });
  }

  /** The "Auto-cast superpowers" setting was changed mid-stage: every tower that has an ACTIVE power follows it. */
  setAutoCastEvery(on: boolean): void {
    for (const tw of this.sim.towers) if (tw.power === 'active') this.sim.apply({ type: 'SetAutoCast', id: tw.id, on });
    this.updateHud();
  }

  play(): void {
    if (S.paused.value) {
      this.togglePause();
      return;
    }
    this.send({ type: 'StartWave' });
  }

  togglePause(): void {
    if (this.ended) return;
    S.paused.value = !S.paused.value;
    this.updateHud();
  }

  /**
   * The Endless switch (decision 35), at any time in a campaign or bonus stage. On: clearing wave 10 banks the win
   * and play runs straight on. Off again past wave 10: the wave in progress is the last, and the results follow it.
   */
  setEndless(on: boolean): void {
    const sim = this.sim;
    if (sim.practice || this.ended || !this.send({ type: 'SetEndless', on })) return;
    const text = t(on ? 'ui.endless.on' : sim.waveIndex >= 10 ? 'ui.endless.offLast' : 'ui.endless.off');
    S.say(text);
    S.announce(text);
  }

  cycleSpeed(): void {
    S.speed.value = (S.speed.value % 3) + 1;
    S.settings.value = { ...S.settings.value, speed: S.speed.value };
  }

  castSpell(spell: SpellId): void {
    if (this.sim.favour < FAVOUR.spells[spell].cost || !this.sim.config.spells.includes(spell)) return;
    if (spell === 'stillness') this.send({ type: 'CastSpell', spell });
    else S.aim.value = { kind: 'spell', spell, path: false };
  }

  champion(): void {
    if (this.sim.practice) return;
    this.send({ type: 'SummonChampion' });
  }

  // ───────────────────────────── practice stages ─────────────────────────────

  /** Switch one role of the endless march on or off. */
  toggleRole(role: Role): void {
    const p = this.sim.practice;
    if (!p) return;
    const on = !p.roles.includes(role);
    this.send({ type: 'Practice', roles: on ? [...p.roles, role] : p.roles.filter((r) => r !== role) });
    S.enemyCard.value = null;
    S.announce(t(on ? 'training.announce.roleOn' : 'training.announce.roleOff', { role: t(`role.${role}`) }));
  }

  /** Choose exactly who marches and how sturdy they are (a lesson does this when it starts). */
  setMarch(roles: Role[], toughness: Toughness): void {
    if (!this.sim.practice) return;
    this.send({ type: 'Practice', roles, toughness });
    S.enemyCard.value = null;
  }

  setToughness(toughness: Toughness): void {
    if (!this.sim.practice) return;
    this.send({ type: 'Practice', toughness });
    S.enemyCard.value = null;
    S.announce(t('training.announce.toughness', { level: t(`training.toughness.${toughness}`) }));
  }

  /** Send one boss from the practice roster down the road. False (and nothing happens) while one is already there. */
  sendBoss(id: string, say = true, recharge = false): boolean {
    if (!this.sim.practice || !this.send({ type: 'Practice', boss: id, recharge })) return false;
    S.enemyCard.value = null;
    if (say) S.announce(t('training.announce.bossSent', { name: t(`boss.${id}.name`) }));
    return true;
  }

  /** The boss on the road of a practice stage, if there is one. */
  get practiceBoss(): string | null {
    return (this.sim.practice && this.sim.enemies.find((e) => !e.dead && e.boss)?.boss?.id) || null;
  }

  /**
   * Practice: put a tower with a superpower back at the fork, so the other one can be tried. Uses the sim's own
   * way back when this build has one (asked for by trying it, quietly); otherwise the tower is rebuilt on the
   * spot at tier 4. Every ACTIVE power is made ready again either way.
   */
  backToFork(id: number): number {
    const sim = this.sim, was = sim.tower(id);
    if (!sim.practice || !was) return -1;
    const { def, x, z, targeting } = was;
    const mark = sim.events.length;
    if (!sim.apply({ type: 'Downgrade', id } as unknown as Command)) sim.events.length = mark;
    let now = sim.tower(id);
    if (!now || now.tier !== 4 || now.power) {
      if (now) sim.apply({ type: 'Sell', id: now.id });
      sim.apply({ type: 'PlaceTower', tower: def, x, z });
      now = sim.tower(sim.towerAt(x, z));
      if (!now) return -1;
      for (let n = now.tier; n < 4; n++) sim.apply({ type: 'Upgrade', id: now.id });
      sim.apply({ type: 'SetTargeting', id: now.id, mode: targeting });
    }
    S.fork.value = -1;
    S.aim.value = null;
    this.send({ type: 'Practice', recharge: true });
    this.select(now.id);
    return now.id;
  }

  /** Whether this build can select every tower at once and give them their orders together (the lessons ask, never assume). */
  get hasGroupCommand(): boolean {
    const me = this as unknown as Record<string, unknown>;
    const has = (names: string[]): boolean => names.some((n) => typeof me[n] === 'function');
    return has(['selectAll', 'selectAllTowers', 'selectEvery']) && has(['marshal', 'marshalTowers', 'marshalSelected', 'marshalAll']);
  }

  /** Remove every tower from the yard, and the boss with them. */
  clearAll(say = true): void {
    if (!this.sim.practice || (!this.sim.towers.length && !this.practiceBoss)) return;
    this.pickTower(null);
    S.selected.value = -1;
    this.dropGroup();
    S.fork.value = -1;
    S.aim.value = null;
    this.send({ type: 'Practice', clear: true });
    if (say) S.announce(t('training.announce.cleared'));
  }

  dev(action: Extract<Command, { type: 'Dev' }>['action'], n?: number, s?: string): boolean {
    return this.send({ type: 'Dev', action, n, s });
  }

  // ───────────────────────────── input ─────────────────────────────

  private bind(): void {
    const c = this.canvas,
      o = { signal: this.abort.signal };
    c.addEventListener(
      'pointerdown',
      (e) => {
        this.pointers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          sx: e.clientX,
          sy: e.clientY,
          type: e.pointerType,
        });
        this.cursorOff();
        // A touch on the stage puts the tower card away, so it never sits over the tile being chosen.
        S.cardTower.value = null;
        if (e.button === 1) {
          this.panning = true;
          e.preventDefault();
        }
        // A finger that slides off the canvas onto a bar is still the same drag.
        if (e.pointerType !== 'mouse') {
          try {
            c.setPointerCapture(e.pointerId);
          } catch {
            /* a synthetic pointer has nothing to capture */
          }
        }
        this.dragged = false;
        if (this.pointers.size === 2) this.pinch = this.spread();
        if (this.pointers.size === 4 && this.sim.devEnabled) S.devOpen.value = !S.devOpen.value;
      },
      o,
    );
    c.addEventListener(
      'pointermove',
      (e) => {
        const p = this.pointers.get(e.pointerId);
        // One finger drags the view once it is zoomed in, unless that finger is carrying a tower or an aim.
        const drag =
          !!p &&
          p.type !== 'mouse' &&
          this.pointers.size === 1 &&
          this.view.zoomed &&
          !S.placing.value &&
          !S.aim.value &&
          !S.pendingPlace.value &&
          (this.dragged || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) >= TAP_SLOP.touch);
        if (drag) this.dragged = true;
        if (p && (this.panning || drag || this.pointers.size === 2)) {
          if (this.pointers.size === 2) {
            this.view.panBy((e.clientX - p.x) / 2, (e.clientY - p.y) / 2);
            p.x = e.clientX;
            p.y = e.clientY;
            const s = this.spread();
            // The pinch zooms about the point between the fingers, so what is under them stays under them.
            if (this.pinch > 0 && s > 0) {
              const [a, b] = [...this.pointers.values()];
              this.view.zoomBy(s / this.pinch, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
            }
            this.pinch = s;
          } else {
            this.view.panBy(e.clientX - p.x, e.clientY - p.y);
            p.x = e.clientX;
            p.y = e.clientY;
          }
          return;
        }
        if (p) {
          p.x = e.clientX;
          p.y = e.clientY;
        }
        // Browsers replay a mouse move when the page under a resting mouse changes; only a real one takes over.
        const moved = Math.hypot(e.clientX - this.lastMove.x, e.clientY - this.lastMove.y) > 2;
        if (moved) {
          this.lastMove = { x: e.clientX, y: e.clientY };
          this.cursorOff();
        } else if (this.cur) return;
        const tile = this.view.pickTile(e.clientX, e.clientY);
        this.view.hover = tile;
        if (this.sim.practice && e.pointerType === 'mouse') this.inspect(e.clientX, e.clientY);
        const pend = S.pendingPlace.value;
        if (pend && p && e.pointerType !== 'mouse' && tile) this.setPending(pend.tower, tile.x, tile.z);
        c.style.cursor =
          S.placing.value || S.aim.value
            ? 'crosshair'
            : tile && this.sim.towerAt(tile.x, tile.z) >= 0
              ? 'pointer'
              : this.view.pickEgg(e.clientX, e.clientY) >= 0
                ? 'pointer'
                : 'default';
      },
      o,
    );
    const up = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      const multi = this.pointers.size > 1;
      this.pointers.delete(e.pointerId);
      if (e.button === 1) {
        this.panning = false;
        return;
      }
      if (this.pointers.size < 2) this.pinch = 0;
      // The finger left behind by a pinch carries on from where it is, and its lift is not a tap.
      if (multi) for (const q of this.pointers.values()) q.sx = q.sy = Infinity;
      if (!p || multi || this.dragged || e.button !== 0) return;
      const touch = e.pointerType !== 'mouse';
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (touch ? TAP_SLOP.touch : TAP_SLOP.mouse))
        this.click(e.clientX, e.clientY, e.shiftKey, touch);
    };
    c.addEventListener('pointerup', up, o);
    c.addEventListener(
      'pointercancel',
      (e) => {
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.pinch = 0;
        if (this.pointers.size === 0) this.panning = false;
      },
      o,
    );
    // iOS Safari has its own pinch and double-tap zoom that `touch-action` does not always stop.
    for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'] as const)
      c.addEventListener(type, (e) => e.preventDefault(), { passive: false, signal: this.abort.signal });
    c.addEventListener(
      'pointerleave',
      (e) => {
        if (!S.pendingPlace.value && !this.cur) this.view.hover = null;
        // A finger "leaves" the moment it lifts, so only a mouse going away puts the enemy card back.
        if (e.pointerType === 'mouse' && !S.enemyCard.value?.pinned) S.enemyCard.value = null;
      },
      o,
    );
    c.addEventListener(
      'contextmenu',
      (e) => {
        e.preventDefault();
        this.cancel();
      },
      o,
    );
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        // A pinch (ctrlKey) or a real wheel notch zooms. A two-finger trackpad scroll only pans, and only once
        // zoomed in, so resting fingers on the trackpad never shifts the fitted view (owner feedback).
        const notch = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50);
        if (e.ctrlKey) this.view.zoomBy(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
        else if (notch) this.view.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY);
        else if (this.view.zoomed) this.view.panBy(-e.deltaX, -e.deltaY);
      },
      { passive: false, signal: this.abort.signal },
    );
    watchSize(c, () => this.view.resize(), this.abort.signal);
    window.addEventListener('keydown', (e) => this.key(e), o);
  }

  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private setPending(tower: TowerId, x: number, z: number): void {
    const off = (TOWERS[tower].footprint - 1) / 2;
    const s = this.view.toScreen(x + off, this.view.groundY(x, z) + 1.6, z + off);
    const wet = this.waterWhy(tower, x, z);
    S.pendingPlace.value = { tower, x, z, sx: s.x, sy: s.y, ok: !wet && this.sim.canPlace(tower, x, z) };
    this.view.hover = { x, z };
    if (wet) {
      S.say(t('ui.water.refused', { why: wet }));
      S.announce(t('ui.announce.cannot', { why: wet }));
    }
  }

  /** A click or tap on the stage, in priority order: aiming, placing, easter eggs, towers. */
  click(clientX: number, clientY: number, shift: boolean, touch: boolean): void {
    const tile = this.view.pickTile(clientX, clientY);
    const a = S.aim.value;
    if (a) {
      if (!tile) return;
      const ok =
        a.kind === 'power'
          ? this.send({ type: 'UsePower', id: a.towerId!, x: tile.x, z: tile.z })
          : this.send({ type: 'CastSpell', spell: a.spell!, x: tile.x, z: tile.z });
      if (ok) S.aim.value = null;
      return;
    }
    if (S.placing.value) {
      if (!tile) return;
      if (touch) this.setPending(S.placing.value, tile.x, tile.z);
      else this.place(tile.x, tile.z, shift);
      return;
    }
    const egg = this.view.pickEgg(clientX, clientY);
    if (egg >= 0 && this.findEgg(egg)) return;
    // Practice: a tap on somebody marching says who they are (a mouse only has to point).
    if (this.sim.practice && this.inspect(clientX, clientY)) {
      const who = S.enemyCard.value!;
      if (touch) S.announce(who.boss ? t('training.announce.bossInfo', { name: t(`boss.${who.boss}.name`) }) : t('training.announce.enemy', { role: t(`role.${who.role}`) }));
      this.select(-1);
      return;
    }
    const id = tile ? this.sim.towerAt(tile.x, tile.z) : -1;
    if (id >= 0) {
      const tw = this.sim.tower(id)!;
      if (this.sim.tick < tw.disabledUntil && (tw.disabledKind === 'silence' || tw.disabledKind === 'frozen'))
        this.send({ type: 'TapTower', id });
      // The first press selects at once, so one tower never waits on the clock; a second press on the same
      // tower in time widens the selection to every tower on the map (decision 35).
      const now = performance.now();
      if (this.pressed.id === id && now - this.pressed.at < DOUBLE_PRESS_MS) {
        this.pressed = { id: -1, at: -1e9 };
        if (S.selected.value !== id) this.select(id);
        this.selectAll();
      } else {
        this.pressed = { id, at: now };
        S.panelThrough.value = now + DOUBLE_PRESS_MS;
        this.select(id);
      }
    } else this.select(-1);
  }

  /** Practice: show the card of whoever is marching under this point. Returns whether anybody was there. */
  private inspect(clientX: number, clientY: number): boolean {
    const who = S.placing.value || S.aim.value ? null : this.view.pickEnemy(clientX, clientY);
    const role = who ? who.kind : null;
    const boss = who?.boss?.id;
    const was = S.enemyCard.value;
    if (!role) {
      if (was && !was.pinned) S.enemyCard.value = null;
      return false;
    }
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left,
      y = clientY - rect.top;
    if (!was || was.role !== role || was.boss !== boss || was.pinned || Math.hypot((was.x ?? 0) - x, (was.y ?? 0) - y) > 6) S.enemyCard.value = { role, boss, x, y };
    return true;
  }

  private key(e: KeyboardEvent): void {
    // Ctrl or Cmd with A: every tower at once. (A alone belongs to the tile cursor and the camera.)
    if (
      (e.ctrlKey || e.metaKey) &&
      !e.altKey &&
      e.key.toLowerCase() === 'a' &&
      !S.result.value &&
      !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
    ) {
      e.preventDefault();
      this.selectAll();
      return;
    }
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (S.result.value) return;
    const k = e.key.toLowerCase();
    // Shift with a tower's number takes it for water only (decision 39). With Shift held the key no longer reads
    // as a digit, so the slot comes from the physical key.
    const digit = e.shiftKey ? /^Digit(\d)$/.exec(e.code)?.[1] : undefined;
    const slot = HOTKEYS.indexOf(digit ?? k);
    if (slot >= 0) {
      const id = this.sim.config.towers[slot];
      if (!id) return;
      if (digit !== undefined) {
        this.pickTower(id, true);
        if (S.placing.value) this.cursorOn(false);
        this.updateHud();
        return;
      }
      const held = S.placing.value === id;
      this.pickTower(id);
      // A tower picked from the keyboard needs somewhere to go: bring out the tile cursor with it.
      if (S.placing.value) {
        this.cursorOn(false);
        if (held) S.announce(t('ui.announce.locked'));
        else
          S.announce(
            t('ui.announce.picked', { name: t(`tower.${id}.name`), where: this.tileText() }) +
              (S.placeLocked.value ? ` ${t('ui.announce.locked')}` : ''),
          );
      }
      this.updateHud();
      return;
    }
    const move = MOVE_KEYS[k];
    if (move !== undefined && (this.cur || S.placing.value || S.aim.value)) {
      e.preventDefault();
      if (this.cur) this.moveCursor(move);
      else this.cursorOn(true);
      return;
    }
    if (this.cur && (k === 'enter' || (k === ' ' && (S.placing.value || S.aim.value)))) {
      e.preventDefault();
      this.cursorAct();
      return;
    }
    switch (k) {
      case 'g':
        if (this.cur) this.cursorOff();
        else this.cursorOn(true);
        break;
      case '[':
        this.cycleSelection(-1);
        break;
      case ']':
        this.cycleSelection(1);
        break;
      case ' ':
        e.preventDefault();
        if (this.sim.phase === 'prepare' || this.sim.phase === 'between') this.play();
        else this.togglePause();
        break;
      case 'i':
        this.toggleCard();
        break;
      case 'escape':
        // The card and info mode are let go of first: they are the last thing the player asked for.
        if (S.cardTower.value || S.infoMode.value) {
          S.cardTower.value = null;
          S.infoMode.value = false;
        } else if (
          S.placing.value ||
          S.aim.value ||
          S.fork.value >= 0 ||
          S.selected.value >= 0 ||
          S.group.value.length > 0 ||
          S.pendingPlace.value
        )
          this.cancel();
        else if (this.cur) this.cursorOff();
        else this.togglePause();
        break;
      case 'u':
        this.upgrade();
        break;
      case 'j':
        this.downgrade();
        break;
      case 'e':
        this.setEndless(!this.sim.config.endless);
        break;
      case 'm':
        this.marshal();
        break;
      case 'x':
        this.sell();
        break;
      case 'q':
        this.unleash();
        break;
      case 't':
        this.cycleTargeting();
        break;
      case 'f':
        this.cycleSpeed();
        break;
      case 'n':
        if (!this.sim.practice) this.send({ type: 'StartWave' });
        break;
      case 'z':
        this.castSpell('gust');
        break;
      case 'c':
        this.castSpell('fallingStar');
        break;
      case 'v':
        this.castSpell('stillness');
        break;
      case 'b':
        this.champion();
        break;
      case '`':
        if (this.sim.devEnabled) S.devOpen.value = !S.devOpen.value;
        break;
      case 'arrowleft':
      case 'a':
        this.view.panBy(40, 0);
        break;
      case 'arrowright':
      case 'd':
        this.view.panBy(-40, 0);
        break;
      case 'arrowup':
      case 'w':
        this.view.panBy(0, 40);
        break;
      case 'arrowdown':
      case 's':
        this.view.panBy(0, -40);
        break;
      case '=':
      case '+':
        this.view.zoomBy(1.15);
        break;
      case '-':
        this.view.zoomBy(1 / 1.15);
        break;
    }
  }

  // ───────────────────────────── keyboard tile cursor ─────────────────────────────

  private cursorOn(say: boolean): void {
    if (!this.cur) {
      const sel = this.sim.tower(S.selected.value);
      // With a lesson's tower in hand, the cursor starts on the tile the lesson suggests.
      const hinted = this.hint && S.placing.value === this.hint.tower && this.sim.towerAt(this.hint.x, this.hint.z) < 0 ? this.hint : null;
      this.cur = sel ? { x: sel.x, z: sel.z } : hinted ? { x: hinted.x, z: hinted.z } : this.view.hover ? { ...this.view.hover } : this.startTile();
      // A button left in focus would answer Enter itself; the stage takes the keys while the cursor is out.
      const el = document.activeElement;
      if (el instanceof HTMLElement && el !== document.body) el.blur();
    }
    this.keepInView();
    this.updateHud();
    if (say) S.announce(this.tileText());
  }

  private cursorOff(): void {
    if (!this.cur) return;
    this.cur = null;
    this.view.hover = null;
    S.cursor.value = null;
  }

  /** Where the cursor first appears: the free building tile nearest the middle of the island. */
  private startTile(): { x: number; z: number } {
    const m = this.sim.map,
      cx = (m.width - 1) / 2,
      cz = (m.depth - 1) / 2;
    let best = { x: Math.round(cx), z: Math.round(cz) },
      bd = Infinity;
    for (const tl of m.tiles) {
      if (!m.buildable(tl.x, tl.z, 1) || this.sim.towerAt(tl.x, tl.z) >= 0) continue;
      const d = (tl.x - cx) ** 2 + (tl.z - cz) ** 2;
      if (d < bd) {
        bd = d;
        best = { x: tl.x, z: tl.z };
      }
    }
    return best;
  }

  /**
   * One tile in the direction pressed, as the screen shows it. The four arrows are dealt the four tile directions
   * as a set (the pairing whose steps point most nearly where the arrows do), so at any camera angle each arrow
   * has its own direction, opposite arrows undo each other and every tile stays reachable. On the diagonal Up
   * lies exactly between two tile directions; a touch of clockwise turn settles it the same way for all four.
   */
  private moveCursor(quarter: number): void {
    const c = this.cur;
    if (!c) return;
    const v = this.view,
      o = v.toScreen(0, 0, 0),
      ax = v.toScreen(1, 0, 0),
      az = v.toScreen(0, 0, 1);
    const along = (st: readonly [number, number], q: number): number => {
      const ang = (q * Math.PI) / 2 + 0.02;
      let sx = st[0] * (ax.x - o.x) + st[1] * (az.x - o.x),
        sy = st[0] * (ax.y - o.y) + st[1] * (az.y - o.y);
      const len = Math.hypot(sx, sy) || 1;
      sx /= len;
      sy /= len;
      return sx * Math.sin(ang) - sy * Math.cos(ang);
    };
    // The tile directions in turn round the compass; arrow q takes the one `turn` places on. Four pairings.
    const ring = STEPS;
    let turn = 0,
      bd = -Infinity;
    for (let k = 0; k < 4; k++) {
      let d = 0;
      for (let q = 0; q < 4; q++) d += along(ring[(q + k) % 4]!, q);
      if (d > bd) {
        bd = d;
        turn = k;
      }
    }
    const best = ring[(quarter + turn) % 4]!;
    const m = this.sim.map;
    const x = Math.max(0, Math.min(m.width - 1, c.x + best[0])),
      z = Math.max(0, Math.min(m.depth - 1, c.z + best[1]));
    this.cur = { x, z };
    this.keepInView();
    this.updateHud();
    S.announce(this.tileText());
  }

  /**
   * The tower panel and the group panel lie over part of the island on a small screen. While one is open the
   * island steps aside for it: just far enough to show the one selected tower clear of the panel, or, for a
   * group, as far as there is free room to give. It never moves a zoomed view (the player put that where it is),
   * and waits out the double-press window so that a second tap still finds the tower under the finger.
   */
  private makeRoom(): void {
    const v = this.view;
    const chosen = S.selected.value >= 0 || S.group.value.length >= 2;
    const panel = this.ended || !chosen ? null : document.querySelector<HTMLElement>('.hud .tpanel');
    if (!panel || v.zoomed) {
      v.stepAside(0, 0);
      return;
    }
    if (performance.now() < S.panelThrough.value) return;
    const r = panel.getBoundingClientRect(),
      { island, free } = v.restBox(),
      now = v.asideNow;
    const one = S.group.value.length < 2 ? this.sim.towers.find((tw) => tw.id === S.selected.value) : undefined;
    let at: { x: number; y: number } | null = null;
    if (one) {
      const off = (TOWERS[one.def].footprint - 1) / 2;
      const p = v.toScreen(one.x + off, v.groundY(one.x, one.z) + 0.8, one.z + off);
      at = { x: p.x - now.x, y: p.y - now.y };
    }
    const MARGIN = 44;
    let dx = 0,
      dy = 0;
    if (r.width > window.innerWidth * 0.6) {
      // A sheet across the bottom: the island goes up.
      const room = Math.max(0, island.top - free.top);
      if (at) dy = -Math.max(0, Math.min(at.y + MARGIN - r.top, Math.max(room, at.y - free.top - MARGIN * 2)));
      else dy = -Math.min(Math.max(0, island.bottom - r.top), room);
    } else if (r.left > window.innerWidth / 2) {
      // A panel down the right-hand side: the island goes left.
      const room = Math.max(0, island.left - free.left);
      if (at) {
        const need = at.x + MARGIN - r.left,
          under = at.y > r.top - MARGIN && at.y < r.bottom + MARGIN;
        if (under) dx = -Math.max(0, Math.min(need, Math.max(room, at.x - free.left - MARGIN * 2)));
      } else dx = -Math.min(Math.max(0, island.right - r.left), room);
    }
    v.stepAside(Math.round(dx), Math.round(dy));
  }

  /** When zoomed in, slide the view so the cursor stays clear of the edges and the bars. */
  private keepInView(): void {
    const c = this.cur;
    if (!c || !this.view.zoomed) return;
    const p = this.view.toScreen(c.x, this.view.groundY(c.x, c.z), c.z);
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    const mx = Math.min(120, w * 0.2),
      top = Math.min(150, h * 0.25),
      bottom = Math.min(200, h * 0.3);
    const dx = p.x < mx ? mx - p.x : p.x > w - mx ? w - mx - p.x : 0;
    const dy = p.y < top ? top - p.y : p.y > h - bottom ? h - bottom - p.y : 0;
    if (dx || dy) this.view.panBy(dx, dy);
  }

  /** Enter on the cursor's tile: aim there, build there, or take up the tower standing there. */
  private cursorAct(): void {
    const c = this.cur;
    if (!c) return;
    const a = S.aim.value;
    if (a) {
      const ok =
        a.kind === 'power'
          ? this.send({ type: 'UsePower', id: a.towerId!, x: c.x, z: c.z })
          : this.send({ type: 'CastSpell', spell: a.spell!, x: c.x, z: c.z });
      if (ok) S.aim.value = null;
      return;
    }
    if (S.placing.value) {
      this.place(c.x, c.z, false);
      return;
    }
    const id = this.sim.towerAt(c.x, c.z);
    if (id < 0) {
      this.select(-1);
      S.announce(this.tileText());
      return;
    }
    const tw = this.sim.tower(id)!;
    if (this.sim.tick < tw.disabledUntil && (tw.disabledKind === 'silence' || tw.disabledKind === 'frozen'))
      this.send({ type: 'TapTower', id });
    if (S.selected.value === id) S.announce(t('ui.announce.selected', { what: this.towerText(id) }));
    else this.select(id);
  }

  /** Why the tower in hand cannot go on this tile, in words; null when it can. */
  private whyNot(id: TowerId, x: number, z: number): string | null {
    const sim = this.sim,
      m = sim.map,
      fp = TOWERS[id].footprint;
    if (!this.canBuild()) return t('hud.noBuildPaused');
    const wet = this.waterWhy(id, x, z);
    if (wet) return wet;
    if (sim.siteFor(id, x, z) === 'water') {
      const cost = sim.price(TOWERS[id].cost, 'build');
      return sim.coins < cost ? t('ui.cursor.why.coins', { n: cost }) : null;
    }
    for (let dz = 0; dz < fp; dz++)
      for (let dx = 0; dx < fp; dx++) {
        const tl = m.tile(x + dx, z + dz);
        if (!tl || tl.type === 'VOID') return t('ui.cursor.why.outside');
        if (sim.towerAt(x + dx, z + dz) >= 0) return t('ui.cursor.why.taken');
        if (tl.type !== 'BUILD' && tl.type !== 'HIGH') return t(`ui.cursor.why.${tl.type}`);
        if (!m.buildable(x + dx, z + dz, 1)) return t('ui.cursor.why.bridge');
      }
    if (!m.buildable(x, z, fp)) return t('ui.cursor.why.uneven');
    const cost = sim.price(TOWERS[id].cost, 'build');
    if (sim.coins < cost) return t('ui.cursor.why.coins', { n: cost });
    return null;
  }

  /**
   * Why the tower in hand cannot go here, where the reason is about water (decision 39); null when water has nothing
   * to do with it. Asked of the tile under the tower's anchor: on water, a tower with no water form, a footprint
   * that is not all open water, water that comes and goes, or a deck overhead; on land, a tower held for water only.
   */
  private waterWhy(id: TowerId, x: number, z: number): string | null {
    const sim = this.sim, m = sim.map, def = TOWERS[id], at = m.tile(x, z);
    if (!at || at.type === 'VOID') return null;
    if (at.type !== 'WATER') return S.placeWater.value && S.placing.value === id ? t('ui.water.why.waterOnly') : null;
    if (!def.water) return t('ui.water.why.noForm', { name: t(`tower.${id}.name`) });
    for (let dz = 0; dz < def.footprint; dz++)
      for (let dx = 0; dx < def.footprint; dx++) {
        const tl = m.tile(x + dx, z + dz);
        if (sim.towerAt(x + dx, z + dz) >= 0) return null;
        if (!tl || tl.type !== 'WATER') return t('ui.water.why.shore');
        if (tl.tide) return t('ui.water.why.tide');
        if (m.mooredAt(x + dx, z + dz)) return t('ui.cursor.why.SCENERY');
        if (!m.floatable(x + dx, z + dz, 1)) return t('ui.cursor.why.bridge');
      }
    return m.floatable(x, z, def.footprint) ? null : t('ui.cursor.why.uneven');
  }

  private towerText(id: number): string {
    const tw = this.sim.tower(id);
    if (!tw) return '';
    const off =
      this.sim.tick < tw.disabledUntil && (tw.disabledKind === 'silence' || tw.disabledKind === 'frozen')
        ? ` ${t(tw.disabledKind === 'silence' ? 'panel.silenced' : 'panel.frozen')}`
        : '';
    return t('ui.cursor.tower', { name: t(`tower.${tw.def}${tw.water ? '.water' : ''}.name`), n: tw.tier }) + off;
  }

  /** What the cursor is on, for the live region. */
  private tileText(): string {
    const c = this.cur;
    if (!c) return '';
    const sim = this.sim,
      id = S.placing.value;
    const tw = sim.towerAt(c.x, c.z);
    const tl = sim.map.tile(c.x, c.z);
    let what = tw >= 0 ? this.towerText(tw) : t(`ui.cursor.tile.${tl?.type ?? 'VOID'}`);
    // A door says which door it is and where it leads; the dotted line on the stage says the same to the eye.
    const door = sim.map.doorAt(c.x, c.z);
    if (door) what = `${what}. ${t(door.end === 'from' ? 'ui.door.goesIn' : 'ui.door.comesOut', { mark: t(`ui.door.${door.portal.mark ?? 'sun'}`) })}`;
    if (id) {
      const why = this.whyNot(id, c.x, c.z);
      what = why ? t('ui.cursor.cannot', { what, why }) : t('ui.cursor.can', { what });
    }
    return t('ui.cursor.at', { x: c.x + 1, z: c.z + 1, what });
  }

  /** Lay the cursor's outline over its tile as the camera now stands. */
  private syncCursor(): void {
    const c = this.cur;
    if (!c) {
      if (S.cursor.value) S.cursor.value = null;
      return;
    }
    const sim = this.sim,
      v = this.view,
      id = S.placing.value;
    const tw = id ? undefined : sim.tower(sim.towerAt(c.x, c.z));
    const fp = id ? TOWERS[id].footprint : tw ? TOWERS[tw.def].footprint : 1;
    const x = tw ? tw.x : c.x,
      z = tw ? tw.z : c.z,
      y = v.groundY(c.x, c.z) + 0.04;
    const corners = [
      v.toScreen(x - 0.5, y, z - 0.5),
      v.toScreen(x + fp - 0.5, y, z - 0.5),
      v.toScreen(x + fp - 0.5, y, z + fp - 0.5),
      v.toScreen(x - 0.5, y, z + fp - 0.5),
    ];
    const low = corners.reduce((p, q) => (q.y > p.y ? q : p));
    const points = corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const state: S.TileCursor['state'] = id
      ? this.whyNot(id, c.x, c.z)
        ? 'blocked'
        : 'build'
      : tw
        ? 'tower'
        : 'plain';
    v.hover = c;
    const was = S.cursor.value;
    if (was && was.points === points && was.state === state) return;
    S.cursor.value = { x: c.x, z: c.z, points, bx: low.x, by: low.y, state };
  }

  // ───────────────────────────── HUD snapshot ─────────────────────────────

  updateHud(): void {
    const sim = this.sim;
    this.syncCursor();
    const sel = sim.tower(S.selected.value);
    if (!sel && S.selected.value >= 0) S.selected.value = -1;
    this.makeRoom();
    const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
    // A boss in two bodies gets two thin bars, each against what that body had when they parted.
    if (!boss) this.split = null;
    else if (boss.c.half && !this.split) {
      const halves = sim.enemies.filter((o) => !o.dead && o.boss?.id === boss.boss?.id && o.c.half);
      this.split = { ids: halves.map((o) => o.id), max: Math.max(1, ...halves.map((o) => o.hp)) };
    }
    const parts = this.split?.ids.map((id) => ({ hp: Math.max(0, sim.enemy(id)?.hp ?? 0), max: this.split!.max }));
    const upcoming = sim.phase === 'wave' ? sim.waveIndex + 1 : sim.waveIndex;
    const next: { unit: UnitKind; count: number }[] = [];
    if (!sim.practice && (upcoming < 10 || (sim.config.endless && sim.phase !== 'victory')))
      for (const g of sim.waveDef(upcoming).groups) {
        const row = next.find((r) => r.unit === g.unit);
        if (row) row.count += g.count;
        else next.push({ unit: g.unit, count: g.count });
      }
    let selected: S.SelectedTower | null = null;
    if (sel) {
      const p = this.view.toScreen(sel.cx, this.view.groundY(sel.x, sel.z) + 1.4, sel.cz);
      const nextCost = sim.nextCost(sel);
      selected = {
        id: sel.id,
        def: sel.def,
        tier: sel.tier,
        power: sel.power,
        targeting: sel.targeting,
        autoCast: sel.autoCast,
        water: !!sel.water,
        nextCost,
        canAfford: nextCost > 0 && sim.coins >= nextCost,
        sellValue: sim.sellValue(sel),
        powerCd: sel.powerCd / 60,
        powerMax: sel.powerMax / 60,
        disabled: sim.tick < sel.disabledUntil ? sel.disabledKind : '',
        stats: sel.stats,
        range: sim.towerRange(sel, sel.stats.range ?? sel.stats.aura ?? 0),
        dealt: Math.round(sel.dealt),
        sx: p.x,
        sy: p.y,
        canDowngrade: sim.canDowngrade(sel),
        downgradeValue: sim.downgradeValue(sel),
        downgradeFork: sel.power !== null,
      };
    }
    const group = this.groupState();
    S.hud.value = {
      world: sim.config.world,
      difficulty: sim.config.difficulty,
      phase: sim.phase,
      wave: sim.phase === 'victory' ? sim.waveIndex : sim.config.endless || sim.waveIndex >= 10 ? sim.waveIndex + 1 : Math.min(sim.waveIndex + 1, 10),
      waves: 10,
      endless: sim.waveIndex >= 10 && (sim.config.endless || sim.phase !== 'victory' || sim.waveIndex > 10),
      endlessOn: sim.config.endless,
      coins: sim.coins,
      lives: sim.lives,
      maxLives: sim.maxLives,
      favour: Math.floor(sim.favour),
      countdown: sim.phase === 'countdown' ? Math.ceil(sim.timer / 60) : 0,
      intermission: sim.phase === 'intermission' || sim.phase === 'countdown',
      boss: boss?.boss
        ? {
            id: boss.boss.id,
            kind: boss.kind as 'miniBoss' | 'boss',
            hp: parts ? parts.reduce((n, p) => n + p.hp, 0) : Math.max(0, boss.hp),
            max: boss.maxHp,
            marks: boss.boss.abilities.flatMap((a) => a.atHp ?? []),
            parts,
          }
        : null,
      slots: Object.values(TOWERS).map((d, i) => {
        const cost = sim.price(d.cost, 'build');
        return {
          id: d.id,
          cost,
          affordable: sim.coins >= cost,
          locked: !sim.config.towers.includes(d.id),
          hotkey: HOTKEYS[i] ?? '',
          affinity:
            d.element && sim.fears() === d.element
              ? 1
              : d.element && sim.world.shrugsOff === d.element
                ? -1
                : 0,
        };
      }),
      selected,
      group,
      next,
      spells: SPELL_IDS.filter((id) => sim.config.spells.includes(id)).map((id) => ({
        id,
        cost: FAVOUR.spells[id].cost,
        ready: sim.favour >= FAVOUR.spells[id].cost && sim.phase !== 'prepare' && sim.phase !== 'between',
      })),
      champion: { available: sim.config.champion, used: sim.championUsed, cost: FAVOUR.champion.cost },
      eggs: sim.eggsFound.filter(Boolean).length,
      dev: sim.devEnabled,
      fps: Math.round(this.fps),
      res: Math.round(this.view.resolution.dpr * 100) / 100,
      drawCalls: this.view.drawCalls,
      canBuild: this.canBuild(),
      practice: sim.practice ? { roles: [...sim.practice.roles], toughness: sim.practice.toughness } : undefined,
    };
    this.syncHint();
    this.syncZone();
  }

  /** Lay the lesson's stretch of road over the stage: one outline per tile and where its word goes. */
  private syncZone(): void {
    const zn = this.zone;
    if (!zn?.tiles.length) {
      if (S.tileZone.value) S.tileZone.value = null;
      return;
    }
    const v = this.view;
    let lx = 0, ly = Infinity;
    const polys = zn.tiles.map(([x, z]) => {
      const y = v.groundY(x, z) + 0.04;
      const c = [v.toScreen(x - 0.5, y, z - 0.5), v.toScreen(x + 0.5, y, z - 0.5), v.toScreen(x + 0.5, y, z + 0.5), v.toScreen(x - 0.5, y, z + 0.5)];
      return c.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
    });
    // The word sits over the middle tile of the stretch.
    const [mx, mz] = zn.tiles[Math.floor(zn.tiles.length / 2)]!;
    const mid = v.toScreen(mx, v.groundY(mx, mz) + 0.04, mz);
    lx = mid.x;
    ly = mid.y;
    const was = S.tileZone.value;
    if (was && was.label === zn.label && was.polys.length === polys.length && was.polys[0] === polys[0] && was.polys[polys.length - 1] === polys[polys.length - 1]) return;
    S.tileZone.value = { label: zn.label, polys, lx, ly };
  }

  /** What the group panel shows, and where each selected tower's outline goes as the camera now stands. */
  private groupState(): S.GroupState | null {
    const sim = this.sim,
      v = this.view,
      all = this.groupTowers();
    if (S.group.value.length && all.length !== S.group.value.length) {
      // Towers of the group have gone (sold, or the yard was cleared): what is left is still the group, if it is one.
      if (all.length < 2) this.dropGroup();
      else S.group.value = all.map((o) => o.id);
    }
    if (all.length < 2) return null;
    const plan = this.upgradePlan(all);
    const down = all.filter((o) => sim.canDowngrade(o));
    const powers = all.filter((o) => o.power === 'active');
    const kind = S.groupKind.value;
    return {
      count: all.length,
      all: sim.towers.length,
      kind,
      kindCount: kind ? sim.towers.filter((o) => o.def === kind).length : 0,
      kindOnly: S.groupKindOnly.value,
      upgrade: { cost: plan.cost, can: plan.can, of: plan.order.length, fork: plan.fork },
      downgrade: { n: down.length, refund: down.reduce((sum, o) => sum + sim.downgradeValue(o), 0) },
      targeting: all.every((o) => o.targeting === all[0]!.targeting) ? all[0]!.targeting : 'mixed',
      powers: powers.length,
      autoCast: powers.filter((o) => o.autoCast).length,
      sellValue: all.reduce((sum, o) => sum + sim.sellValue(o), 0),
      marks: all.map((o) => {
        const fp = TOWERS[o.def].footprint,
          y = v.groundY(o.x, o.z) + 0.04;
        const corners = [
          v.toScreen(o.x - 0.5, y, o.z - 0.5),
          v.toScreen(o.x + fp - 0.5, y, o.z - 0.5),
          v.toScreen(o.x + fp - 0.5, y, o.z + fp - 0.5),
          v.toScreen(o.x - 0.5, y, o.z + fp - 0.5),
        ];
        const low = corners.reduce((p, q) => (q.y > p.y ? q : p));
        return { id: o.id, points: corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), bx: low.x, by: low.y };
      }),
    };
  }

  /** Lay the lesson's suggested tile over the stage as the camera now stands. */
  private syncHint(): void {
    const h = this.hint;
    if (!h || this.sim.towerAt(h.x, h.z) >= 0) {
      if (S.tileHint.value) S.tileHint.value = null;
      return;
    }
    const v = this.view,
      fp = TOWERS[h.tower].footprint,
      y = v.groundY(h.x, h.z) + 0.04;
    const corners = [
      v.toScreen(h.x - 0.5, y, h.z - 0.5),
      v.toScreen(h.x + fp - 0.5, y, h.z - 0.5),
      v.toScreen(h.x + fp - 0.5, y, h.z + fp - 0.5),
      v.toScreen(h.x - 0.5, y, h.z + fp - 0.5),
    ];
    const top = corners.reduce((p, q) => (q.y < p.y ? q : p));
    const points = corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const was = S.tileHint.value;
    if (was && was.points === points && was.tower === h.tower) return;
    S.tileHint.value = { x: h.x, z: h.z, tower: h.tower, points, lx: top.x, ly: top.y };
  }

  /** Seconds of wall-clock play, excluding pauses. */
  get playedSeconds(): number {
    return this.realSeconds;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.stopSettings();
    this.abort.abort();
    this.view.dispose();
    S.hud.value = null;
    S.bossCard.value = null;
    S.cursor.value = null;
    S.cardTower.value = null;
    S.infoMode.value = false;
    S.enemyCard.value = null;
    S.tileHint.value = null;
    this.dropGroup();
    S.tileZone.value = null;
  }
}

/** How the stage trades resolution for frame rate on "auto" quality (see `Session.pace`). */
const PACE = { slowFps: 45, quickFps: 57, slowHalves: 4, quickHalves: 20, step: 0.85, floor: 0.6, regret: 6 } as const;

/** How far a press may stray, in CSS pixels, and still be a tap: a fingertip rolls further than a mouse slips. */
const TAP_SLOP = { mouse: 8, touch: 12 } as const;

/**
 * Call `fn` whenever the space the canvas has changes: a window resize, a phone turned on its side, a mobile
 * browser's toolbar sliding in or out (which resizes the visual viewport without always sending `resize`), or
 * the canvas's own box changing. Calls are gathered into one per frame.
 */
export function watchSize(canvas: HTMLCanvasElement, fn: () => void, signal: AbortSignal): void {
  let queued = 0;
  const ask = (): void => {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      fn();
    });
  };
  const o = { signal };
  window.addEventListener('resize', ask, o);
  window.addEventListener('orientationchange', ask, o);
  window.visualViewport?.addEventListener('resize', ask, o);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(ask);
    ro.observe(canvas);
    signal.addEventListener('abort', () => ro.disconnect(), { once: true });
  }
  signal.addEventListener('abort', () => cancelAnimationFrame(queued), { once: true });
}

/** A cheap guess at the quality tier from the device; the settings screen can override it (§4.3). */
export function autoQuality(): 'low' | 'medium' | 'high' {
  const cores = navigator.hardwareConcurrency ?? 4;
  const small = Math.min(window.innerWidth, window.innerHeight) < 500;
  if (cores <= 2 || (small && cores <= 4)) return 'low';
  return cores >= 8 && !small ? 'high' : 'medium';
}
