import { FAVOUR } from '../data/economy';
import { TOWERS } from '../data/towers';
import {
  SPELL_IDS,
  TARGETING,
  type PowerChoice,
  type SpellId,
  type TowerId,
  type UnitKind,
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
  private stopSettings: () => void = () => {};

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
    S.placeLocked.value = false;
    S.aim.value = null;
    S.result.value = null;
    S.pendingPlace.value = null;
    S.fork.value = -1;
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
      world: sim.config.world,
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
    // One press arms a single placement. A second press on the same tower straight after locks it in, so every
    // tile click places another (decision 22b). A later press on the armed or locked tower puts it away.
    const now = performance.now();
    const again = id !== null && S.placing.value === id;
    if (again && !S.placeLocked.value && now - this.pickedAt < DOUBLE_PRESS_MS) {
      S.placeLocked.value = true;
      return;
    }
    this.pickedAt = now;
    S.placeLocked.value = false;
    S.placing.value = again ? null : id;
    S.aim.value = null;
    S.pendingPlace.value = null;
    if (S.placing.value) S.selected.value = -1;
    this.view.setPlacing(S.placing.value);
  }

  place(x: number, z: number, keep: boolean): boolean {
    const id = S.placing.value;
    if (!id) return false;
    const ok = this.build({ type: 'PlaceTower', tower: id, x, z });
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
    S.selected.value = id;
    S.fork.value = -1;
    this.updateHud();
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
    this.send({ type: 'SummonChampion' });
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
        const tile = this.view.pickTile(e.clientX, e.clientY);
        this.view.hover = tile;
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
      () => {
        if (!S.pendingPlace.value) this.view.hover = null;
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
    const id = tile ? this.sim.towerAt(tile.x, tile.z) : -1;
    if (id >= 0) {
      const tw = this.sim.tower(id)!;
      if (this.sim.tick < tw.disabledUntil && (tw.disabledKind === 'silence' || tw.disabledKind === 'frozen'))
        this.send({ type: 'TapTower', id });
      this.select(id);
    } else this.select(-1);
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
      if (id) this.pickTower(id);
      return;
    }
    switch (k) {
      case ' ':
        e.preventDefault();
        if (this.sim.phase === 'prepare' || this.sim.phase === 'between') this.play();
        else this.togglePause();
        break;
      case 'escape':
        if (
          S.placing.value ||
          S.aim.value ||
          S.fork.value >= 0 ||
          S.selected.value >= 0 ||
          S.pendingPlace.value
        )
          this.cancel();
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
        this.send({ type: 'StartWave' });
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
        this.view.panBy(40, 0);
        break;
      case 'arrowright':
        this.view.panBy(-40, 0);
        break;
      case 'arrowup':
        this.view.panBy(0, 40);
        break;
      case 'arrowdown':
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

  // ───────────────────────────── HUD snapshot ─────────────────────────────

  updateHud(): void {
    const sim = this.sim;
    const sel = sim.tower(S.selected.value);
    if (!sel && S.selected.value >= 0) S.selected.value = -1;
    const boss = sim.bossId >= 0 ? sim.enemy(sim.bossId) : undefined;
    const upcoming = sim.phase === 'wave' ? sim.waveIndex + 1 : sim.waveIndex;
    const next: { unit: UnitKind; count: number }[] = [];
    if (upcoming < 10 || sim.config.endless)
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
            hp: Math.max(0, boss.hp),
            max: boss.maxHp,
            marks: boss.boss.abilities.flatMap((a) => a.atHp ?? []),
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
    };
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
  }
}

/** A cheap guess at the quality tier from the device; the settings screen can override it (§4.3). */
export function autoQuality(): 'low' | 'medium' | 'high' {
  const cores = navigator.hardwareConcurrency ?? 4;
  const small = Math.min(window.innerWidth, window.innerHeight) < 500;
  if (cores <= 2 || (small && cores <= 4)) return 'low';
  return cores >= 8 && !small ? 'high' : 'medium';
}
