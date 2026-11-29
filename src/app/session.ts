import { FAVOUR } from '../data/economy';
import { TOWERS } from '../data/towers';
import {
  SPELL_IDS,
  TARGETING,
  type PowerChoice,
  type Role,
  type SpellId,
  type Toughness,
  type TowerId,
  type UnitKind,
  type WorldId,
} from '../data/types';
import { effect } from '@preact/signals';
import { t } from '../i18n/en';
import { StageView } from '../render/stage';
import type { Sim } from '../sim/sim';
import type { Command, RunSnapshot, SimEvent } from '../sim/types';
import * as S from './store';

/** Two presses on the same tower within this window count as a double click or double tap. */
const DOUBLE_PRESS_MS = 400;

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
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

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
  private realSeconds = 0;
  private ended = false;
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; type: string }>();
  private pinch = 0;
  private panning = false;
  private abort = new AbortController();
  private lowLivesSaid = false;
  private pickedAt = -1e9;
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
    });
    S.paused.value = false;
    S.speed.value = st.speed;
    S.selected.value = -1;
    S.placing.value = null;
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

  start(): void {
    this.last = performance.now();
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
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
    this.flush();
    this.view.selected = S.selected.value;
    this.view.render(S.paused.value ? 0 : dt);
    this.fpsT += dt;
    this.fpsN++;
    if (this.fpsT >= 0.5) {
      this.fps = this.fpsN / this.fpsT;
      this.fpsT = 0;
      this.fpsN = 0;
    }
    if (this.frames++ % 6 === 0) this.updateHud();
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
      endless: sim.config.endless,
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

  private send(cmd: Command): boolean {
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

  pickTower(id: TowerId | null): void {
    if (id && !this.sim.config.towers.includes(id)) return;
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
    S.aim.value = null;
    S.pendingPlace.value = null;
    if (S.placing.value) {
      S.selected.value = -1;
      S.cardTower.value = null;
    }
    this.view.setPlacing(S.placing.value);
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
    const ok = this.build({ type: 'PlaceTower', tower: id, x, z });
    if (ok) S.announce(t('ui.announce.placed', { name: t(`tower.${id}.name`), x: x + 1, z: z + 1 }));
    else S.announce(t('ui.announce.cannot', { why: why ?? t('ui.cursor.why.ground') }));
    if (ok && !keep && !S.placeLocked.value) this.pickTower(null);
    else this.view.setPlacing(S.placing.value);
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
    S.selected.value = -1;
  }

  select(id: number): void {
    const tw = id !== S.selected.value ? this.sim.tower(id) : undefined;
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
    const tw = this.sim.tower(S.selected.value);
    if (!tw) return;
    if (tw.tier < 4) this.build({ type: 'Upgrade', id: tw.id });
    else if (!tw.power) S.fork.value = tw.id;
  }

  choosePower(choice: PowerChoice): void {
    const id = S.fork.value >= 0 ? S.fork.value : S.selected.value;
    if (this.build({ type: 'ChoosePower', id, choice })) {
      S.fork.value = -1;
      if (choice === 'active' && S.settings.value.autoCast) this.send({ type: 'SetAutoCast', id, on: true });
    }
  }

  sell(): void {
    if (this.build({ type: 'Sell', id: S.selected.value })) S.selected.value = -1;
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
        if (this.pointers.size === 2) this.pinch = this.spread();
        if (this.pointers.size === 4 && this.sim.devEnabled) S.devOpen.value = !S.devOpen.value;
      },
      o,
    );
    c.addEventListener(
      'pointermove',
      (e) => {
        const p = this.pointers.get(e.pointerId);
        if (p && (this.panning || this.pointers.size === 2)) {
          if (this.pointers.size === 2) {
            this.view.panBy((e.clientX - p.x) / 2, (e.clientY - p.y) / 2);
            p.x = e.clientX;
            p.y = e.clientY;
            const s = this.spread();
            if (this.pinch > 0) this.view.zoomBy(s / this.pinch);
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
      if (!p || multi || e.button !== 0) return;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 8)
        this.click(e.clientX, e.clientY, e.shiftKey, e.pointerType !== 'mouse');
    };
    c.addEventListener('pointerup', up, o);
    c.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId), o);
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
        if (e.ctrlKey) this.view.zoomBy(Math.exp(-e.deltaY * 0.01));
        else if (notch) this.view.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
        else if (this.view.zoomed) this.view.panBy(-e.deltaX, -e.deltaY);
      },
      { passive: false, signal: this.abort.signal },
    );
    window.addEventListener('resize', () => this.view.resize(), o);
    window.addEventListener('keydown', (e) => this.key(e), o);
  }

  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private setPending(tower: TowerId, x: number, z: number): void {
    const off = (TOWERS[tower].footprint - 1) / 2;
    const s = this.view.toScreen(x + off, this.view.groundY(x, z) + 1.6, z + off);
    S.pendingPlace.value = { tower, x, z, sx: s.x, sy: s.y, ok: this.sim.canPlace(tower, x, z) };
    this.view.hover = { x, z };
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
    if (egg >= 0 && this.send({ type: 'ClickEgg', index: egg })) return;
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
      this.select(id);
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
    const slot = HOTKEYS.indexOf(k);
    if (slot >= 0) {
      const id = this.sim.config.towers[slot];
      if (!id) return;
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
          S.pendingPlace.value
        )
          this.cancel();
        else if (this.cur) this.cursorOff();
        else this.togglePause();
        break;
      case 'u':
        this.upgrade();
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
   * One tile in the direction pressed, as the screen shows it. The camera looks down the diagonal, so Up lies
   * exactly between two tile directions; turning the wanted direction a touch clockwise settles it the same
   * way for all four keys, and every tile stays reachable.
   */
  private moveCursor(quarter: number): void {
    const c = this.cur;
    if (!c) return;
    const v = this.view,
      o = v.toScreen(0, 0, 0),
      ax = v.toScreen(1, 0, 0),
      az = v.toScreen(0, 0, 1);
    const ang = (quarter * Math.PI) / 2 + 0.2,
      wx = Math.sin(ang),
      wy = -Math.cos(ang);
    let best: readonly [number, number] = STEPS[0],
      bd = -Infinity;
    for (const st of STEPS) {
      const d = (st[0] * (ax.x - o.x) + st[1] * (az.x - o.x)) * wx + (st[0] * (ax.y - o.y) + st[1] * (az.y - o.y)) * wy;
      if (d > bd) {
        bd = d;
        best = st;
      }
    }
    const m = this.sim.map;
    const x = Math.max(0, Math.min(m.width - 1, c.x + best[0])),
      z = Math.max(0, Math.min(m.depth - 1, c.z + best[1]));
    this.cur = { x, z };
    this.keepInView();
    this.updateHud();
    S.announce(this.tileText());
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

  private towerText(id: number): string {
    const tw = this.sim.tower(id);
    if (!tw) return '';
    const off =
      this.sim.tick < tw.disabledUntil && (tw.disabledKind === 'silence' || tw.disabledKind === 'frozen')
        ? ` ${t(tw.disabledKind === 'silence' ? 'panel.silenced' : 'panel.frozen')}`
        : '';
    return t('ui.cursor.tower', { name: t(`tower.${tw.def}.name`), n: tw.tier }) + off;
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
    if (!sim.practice && (upcoming < 10 || sim.config.endless))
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
      };
    }
    S.hud.value = {
      world: sim.config.world,
      difficulty: sim.config.difficulty,
      phase: sim.phase,
      wave: Math.min(sim.waveIndex + 1, sim.config.endless ? 9999 : 10),
      waves: 10,
      endless: sim.config.endless && sim.waveIndex >= 10,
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
            d.element && sim.world.fears === d.element
              ? 1
              : d.element && sim.world.shrugsOff === d.element
                ? -1
                : 0,
        };
      }),
      selected,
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
    S.tileZone.value = null;
  }
}

/** A cheap guess at the quality tier from the device; the settings screen can override it (§4.3). */
export function autoQuality(): 'low' | 'medium' | 'high' {
  const cores = navigator.hardwareConcurrency ?? 4;
  const small = Math.min(window.innerWidth, window.innerHeight) < 500;
  if (cores <= 2 || (small && cores <= 4)) return 'low';
  return cores >= 8 && !small ? 'high' : 'medium';
}
