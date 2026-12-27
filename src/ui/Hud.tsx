import type { JSX } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { FAVOUR } from '../data/economy';
import { RANKS } from '../data/ranks';
import { TOWERS } from '../data/towers';
import { SPELL_IDS, TARGETING, type PowerChoice, type SpellId, type TowerId, type UnitKind } from '../data/types';
import { WORLD_LIST } from '../data/worlds';
import { TUTORIAL_STEPS, currentTutorialStep } from '../meta';
import { t } from '../i18n/en';
import { Dialog, num } from './common';
import { Icon } from './icons';
import { lessonListOpen, soundTestOpen, stageSettings } from './nav';
import { SettingsBody } from './screens/Settings';
import { manageDrive } from './drive/Entry';
import { EnemyCard, LessonList, LessonPrompt, MarchBar, TileHintMark, TowerCard, YardPanel } from './Training';

const SPELL_KEYS: Record<SpellId | 'champion', string> = { gust: 'Z', fallingStar: 'C', stillness: 'V', champion: 'B' };

function openSettings(): void {
  S.paused.value = true;
  soundTestOpen.value = false;
  stageSettings.value = true;
}

function TopBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const waiting = h.phase === 'prepare' || h.phase === 'between';
  const low = h.lives <= h.maxLives * 0.25;
  if (h.practice) {
    // A practice stage has no lives to count, no purse to watch and no waves to start: the top bar says so and
    // carries the march controls and the way out instead.
    return (
      <div class="hud-top practice">
        <div class="stat-row">
          <div class="panel stat coins" title={t('training.hud.coins')}>
            <Icon name="coin" label={t('training.hud.coins')} />
            <span class="value" data-testid="coins" aria-hidden="true">∞</span>
          </div>
          <div class="panel stat safe" title={t('training.hud.safe')}>
            <Icon name="lives" label={t('training.hud.safe')} />
            <span class="value wide-only" data-testid="stage-name" aria-hidden="true">{t('training.name')}</span>
          </div>
        </div>
        <div class="wave"><MarchBar game={game} h={h} /></div>
        <div class="controls">
          <button class="btn round" data-testid="speed" onClick={() => s.cycleSpeed()} aria-label={t('hud.speed', { n: S.speed.value })} title={t('hud.speed', { n: S.speed.value })}>{S.speed.value}×</button>
          <button class="btn round" data-testid="pause" onClick={() => s.togglePause()} aria-label={S.paused.value ? t('hud.resume') : t('hud.pause')} title={S.paused.value ? t('hud.resume') : t('hud.pause')}><Icon name={S.paused.value ? 'play' : 'pause'} /></button>
          <button class="btn round" data-testid="hud-settings" onClick={openSettings} aria-label={t('ui.hud.settings')} title={t('ui.hud.settings')}><Icon name="settings" /></button>
          <button class="btn small leave" data-testid="leave-training" onClick={() => game.leaveTraining()} aria-label={t('training.hud.leaveHint')} title={t('training.hud.leaveHint')}><Icon name="back" size={16} /><span>{t('training.hud.leave')}</span></button>
        </div>
      </div>
    );
  }
  return (
    <div class="hud-top">
      <div class="stat-row">
        <div class={`panel stat ${low ? 'low' : ''}`} title={t('hud.resolve')}>
          <Icon name="lives" label={t('ui.hud.resolveOf', { n: h.lives, max: h.maxLives })} />
          <span class="value" data-testid="lives">{h.lives}</span>
          {low && <span class="low-mark" aria-hidden="true">!</span>}
        </div>
        <div class="panel stat coins" title={t('hud.coins')}>
          <Icon name="coin" label={t('hud.coins')} />
          <span class="value" data-testid="coins">{num(h.coins)}</span>
        </div>
      </div>
      <div class="wave">
        <div class="panel wave-card">
          <span class="wave-lead">
            <span class="label" data-testid="wave">{h.endless || h.endlessOn ? t('hud.waveEndless', { n: h.wave }) : t('hud.wave', { n: h.wave, of: h.waves })}</span>
            {/* The Endless switch (decision 35): on, the count loses its "of 10" and the stage carries on past it. */}
            <button class={`endless-switch ${h.endlessOn ? 'on' : ''}`} role="switch" aria-checked={h.endlessOn} data-testid="endless-switch" aria-label={t('ui.endless.label')} title={t(h.endlessOn ? 'ui.endless.hintOn' : 'ui.endless.hintOff')} onClick={() => s.setEndless(!h.endlessOn)}>
              <Icon name="endless" size={20} />{h.endlessOn && <Icon name="check" size={12} />}
            </button>
            {/* Seconds until the next wave sets out by itself: the hourglass says what the number counts. */}
            {h.countdown > 0 && <span class="count" data-testid="countdown" aria-live="polite" aria-label={t('hud.countdown', { n: h.countdown })} title={t('hud.countdown', { n: h.countdown })}><Icon name="hourglass" size={15} />{h.countdown}</span>}
          </span>
          {h.next.length > 0 ? <WavePreview next={h.next} /> : <span class="preview" aria-hidden="true" />}
          {waiting ? (
            <button class="btn primary small" data-testid="play" onClick={() => s.play()}><Icon name="play" size={16} />{t('hud.play')}</button>
          ) : h.intermission ? (
            <button class="btn small" data-testid="send-next" onClick={() => s.play()} title={t('hud.sendNext')} aria-label={t('hud.sendNext')}><Icon name="next" size={16} /><span class="wide-only">{t('hud.sendNext')}</span></button>
          ) : null}
        </div>
        {h.boss && !h.boss.parts && (
          <div class="panel bossbar" data-testid="bossbar" role="img" aria-label={t('ui.hud.bossHp', { name: t(`boss.${h.boss.id}.name`), hp: num(h.boss.hp), max: num(h.boss.max) })}>
            <div class="name"><span><Icon name={h.boss.kind} size={16} /> {t(`boss.${h.boss.id}.name`)}</span><span>{num(h.boss.hp)}</span></div>
            <div class="track">
              <div class="fill" style={{ width: `${(h.boss.hp / h.boss.max) * 100}%` }} />
              {h.boss.marks.map((m, i) => <div class="mark" key={i} style={{ left: `${m * 100}%` }} />)}
            </div>
          </div>
        )}
        {/* A boss in two bodies: one thin bar each, so it reads as one boss that has parted and not as a second boss. */}
        {h.boss?.parts && (
          <div class="panel bossbar parted" data-testid="bossbar" data-parts={h.boss.parts.length} role="img" aria-label={t('ui.hud.bossHpParts', { name: t(`boss.${h.boss.id}.name`), n: h.boss.parts.length, hp: num(h.boss.hp) })}>
            <div class="name"><span><Icon name={h.boss.kind} size={16} /> {t(`boss.${h.boss.id}.name`)} <i class="parts-note">{t('ui.hud.bossParts')}</i></span><span>{num(h.boss.hp)}</span></div>
            <div class="tracks">
              {h.boss.parts.map((p, i) => <div class="track" key={i} data-testid="boss-part"><div class="fill" style={{ width: `${Math.min(1, p.hp / p.max) * 100}%` }} /></div>)}
            </div>
          </div>
        )}
      </div>
      <div class="controls">
        <button class="btn round" data-testid="speed" onClick={() => s.cycleSpeed()} aria-label={t('hud.speed', { n: S.speed.value })} title={t('hud.speed', { n: S.speed.value })}>{S.speed.value}×</button>
        <button class="btn round" data-testid="pause" onClick={() => s.togglePause()} aria-label={S.paused.value ? t('hud.resume') : t('hud.pause')} title={S.paused.value ? t('hud.resume') : t('hud.pause')}><Icon name={S.paused.value ? 'play' : 'pause'} /></button>
        <button class="btn round quiet" data-testid="hud-settings" onClick={openSettings} aria-label={t('ui.hud.settings')} title={t('ui.hud.settings')}><Icon name="settings" /></button>
      </div>
    </div>
  );
}

/** The whole of the next wave, opened from the "+N" at the end of a preview that did not fit. */
const previewOpen = signal(false);
/** The list of towers still locked, opened from the lock tile of a compact tower bar. */
const rosterOpen = signal(false);

/**
 * Who marches next. Every kind is drawn whole, icon and count together, or not at all: when the strip is too narrow
 * for them all, the last place is given to a "+N" that opens the full list. Nothing is ever cut in half.
 */
function WavePreview({ next }: { next: { unit: UnitKind; count: number }[] }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState(next.length);
  const key = next.map((n) => `${n.unit}${n.count}`).join(',');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const items = [...el.querySelectorAll<HTMLElement>('.kind')];
      const gap = parseFloat(getComputedStyle(el).columnGap) || 6;
      const label = el.querySelector<HTMLElement>('.preview-label');
      const lead = label && label.offsetWidth ? label.offsetWidth + gap : 0;
      const room = el.clientWidth - lead;
      const widths = items.map((i) => i.offsetWidth);
      const all = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, widths.length - 1);
      if (all <= room + 0.5) return setFit(widths.length);
      // Not everything fits: keep room for the "+N" (44 px, a finger's width) and show the kinds that do.
      let used = 44,
        n = 0;
      for (const w of widths) {
        if (used + gap + w > room) break;
        used += gap + w;
        n++;
      }
      setFit(n);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // Measured on the next frame: changing what is shown inside the observer's own callback makes the browser
    // report a loop.
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [key]);
  const label = `${t('ui.hud.nextWave')}: ${next.map((n) => `${n.count} ${t(`role.${n.unit}`)}`).join(', ')}`;
  const more = next.length - fit;
  return (
    <span class="preview" role="group" aria-label={label} data-testid="next-wave" ref={ref}>
      <span class="preview-label" aria-hidden="true">{t('hud.next')}</span>
      {next.map((n, i) => (
        <span key={n.unit} aria-hidden="true" class={`kind ${n.unit === 'boss' || n.unit === 'miniBoss' ? 'big' : ''} ${i >= fit ? 'over' : ''}`} title={t(`role.${n.unit}`)}><Icon name={n.unit} size={18} />{n.count}</span>
      ))}
      {more > 0 && <button class="more" data-testid="next-wave-more" aria-haspopup="dialog" aria-label={t('ui.hud.nextWaveMore', { n: more })} onClick={() => { previewOpen.value = true; }}>+{more}</button>}
    </span>
  );
}

/** The whole of the next wave, one kind to a line. */
function WaveList({ h }: { h: S.HudState }): JSX.Element {
  return (
    <Dialog title={t('ui.hud.nextWave')} onClose={() => { previewOpen.value = false; }} testid="next-wave-all" class="roster">
      <ul class="roster-list">
        {h.next.map((n) => <li key={n.unit}><span class="entry-icon"><Icon name={n.unit} size={22} /></span><span><b>{n.count}</b> {t(`role.${n.unit}`)}</span></li>)}
      </ul>
      <button class="btn" data-autofocus onClick={() => { previewOpen.value = false; }}>{t('ui.close')}</button>
    </Dialog>
  );
}

/** The island whose first clear hands a tower over, or undefined if nothing does. */
const unlockedBy = (id: TowerId): string | undefined => WORLD_LIST.find((w) => w.unlocks.includes(id))?.id;

/** The towers not yet won, each with what wins it. Opened from the lock tile. */
function LockedRoster({ h }: { h: S.HudState }): JSX.Element {
  const locked = h.slots.filter((sl) => sl.locked);
  return (
    <Dialog title={t('ui.hud.lockedTitle', { n: locked.length })} onClose={() => { rosterOpen.value = false; }} testid="locked-roster" class="roster">
      <ul class="roster-list">
        {locked.map((sl) => {
          const by = unlockedBy(sl.id);
          return (
            <li key={sl.id} data-tower={sl.id}>
              <span class="entry-icon"><Icon name={sl.id} size={22} /></span>
              <span><b>{t(`tower.${sl.id}.name`)}</b><span class="note">{by ? t('ui.hud.unlockBy', { world: t(`world.${by}.name`) }) : t('ui.hud.locked')}</span></span>
            </li>
          );
        })}
      </ul>
      <button class="btn" data-autofocus onClick={() => { rosterOpen.value = false; }}>{t('ui.close')}</button>
    </Dialog>
  );
}

/** A mouse resting on a slot this long is asking what it is; sweeping across the bar is not. */
const HOVER_MS = 400;
/** A finger held on a slot this long, without straying further than the slop, opens the card instead of picking. */
const LONG_PRESS_MS = 450;
const PRESS_SLOP = 8;
/** The tower whose card a resting mouse opened: that card goes when the mouse leaves; any other waits to be closed. */
let hoverCard: TowerId | null = null;

function closeCard(leaveInfoMode = false): void {
  hoverCard = null;
  S.cardTower.value = null;
  if (leaveInfoMode) S.infoMode.value = false;
}

/**
 * The tower bar. A click or tap on a slot only ever picks the tower (decision 32). What a tower is can be asked
 * four ways, none of which picks it: rest the mouse on the slot, hold a finger on it, press I, or press the "i"
 * button and then the slot. The One / Many switch beside it is the visible state of `S.placeLocked`.
 */
/**
 * How many rows a compact tower bar needs: one while the towers that can be built and the lock tile fit in four
 * places beside the two tools, otherwise two. The camera frames the island by the same count (`Session.updateHud`).
 */
export function trayRows(h: { slots: { locked: boolean }[] }): 1 | 2 {
  const open = h.slots.filter((sl) => !sl.locked).length;
  return open + (open < h.slots.length ? 1 : 0) <= 4 ? 1 : 2;
}

function TowerBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const hover = useRef(0);
  const press = useRef<{ timer: number; id: TowerId; x: number; y: number; fired: boolean } | null>(null);
  /** The lift after a long press may or may not arrive as a click, depending on the browser: either way it picks nothing. */
  const swallowUntil = useRef(0);
  const rightDown = useRef(0);
  const endPress = (): void => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => () => { clearTimeout(hover.current); endPress(); }, []);
  const enter = (id: TowerId, e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(hover.current);
    hover.current = window.setTimeout(() => { hoverCard = id; S.cardTower.value = id; }, HOVER_MS);
  };
  const leave = (id: TowerId, e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') { endPress(); return; }
    clearTimeout(hover.current);
    if (hoverCard === id && S.cardTower.value === id) closeCard();
  };
  const down = (id: TowerId, e: PointerEvent): void => {
    endPress();
    // A new press is never the tail of the last one.
    swallowUntil.current = 0;
    // A mouse's right button asks for water only (decision 39); a held finger's context menu never does.
    if (e.pointerType === 'mouse' && e.button === 2) rightDown.current = performance.now();
    if (e.pointerType === 'mouse') return;
    const p = { timer: 0, id, x: e.clientX, y: e.clientY, fired: false };
    p.timer = window.setTimeout(() => {
      p.fired = true;
      hoverCard = null;
      S.cardTower.value = id;
      S.announce(`${t('card.label', { name: t(`tower.${id}.name`) })}. ${t(`card.purpose.${id}`)}`);
    }, LONG_PRESS_MS);
    press.current = p;
  };
  const move = (e: PointerEvent): void => {
    const p = press.current;
    if (p && !p.fired && Math.hypot(e.clientX - p.x, e.clientY - p.y) > PRESS_SLOP) endPress();
  };
  const up = (): void => {
    if (press.current?.fired) swallowUntil.current = performance.now() + 700;
    endPress();
  };
  const click = (id: TowerId): void => {
    clearTimeout(hover.current);
    endPress();
    if (performance.now() < swallowUntil.current) { swallowUntil.current = 0; return; }
    if (S.infoMode.value) { hoverCard = null; S.cardTower.value = id; return; }
    closeCard();
    s.pickTower(id);
  };
  const many = S.placeLocked.value;
  const info = S.infoMode.value;
  const lockedCount = h.slots.filter((sl) => sl.locked).length;
  const toggleInfo = (): void => {
    S.infoMode.value = !info;
    closeCard();
    S.announce(t(info ? 'ui.announce.infoOff' : 'ui.announce.infoOn'));
  };
  return (
    <div class={`panel towerbar ${info ? 'asking' : ''} ${trayRows(h) === 1 ? 'one-row' : ''}`} role="toolbar" aria-label={t('ui.hud.towers')} data-rows={trayRows(h)}>
      {h.slots.map((slot) => {
        const name = t(`tower.${slot.id}.name`);
        const picked = S.placing.value === slot.id;
        const label = [
          name, slot.locked ? t('ui.hud.locked') : h.practice ? t('training.hud.free') : t('ui.hud.cost', { n: slot.cost }), slot.hotkey ? t('ui.hud.key', { k: slot.hotkey }) : '',
          slot.affinity > 0 ? t('ui.hud.feared') : slot.affinity < 0 ? t('ui.hud.resisted') : '', picked ? t('ui.hud.inHand') : '',
        ].filter(Boolean).join(', ');
        return (
          <button
            key={slot.id} class={`slot ${picked ? 'on' : ''} ${slot.affordable ? '' : 'poor'} ${slot.locked ? 'locked' : ''}`}
            disabled={slot.locked} aria-pressed={picked} data-testid={`slot-${slot.id}`} data-tower={slot.id} onClick={() => click(slot.id)} aria-label={label}
            onPointerEnter={(e) => enter(slot.id, e)} onPointerLeave={(e) => leave(slot.id, e)} onPointerDown={(e) => down(slot.id, e)} onPointerMove={move} onPointerUp={up} onPointerCancel={endPress}
            onContextMenu={(e) => { e.preventDefault(); if (performance.now() - rightDown.current < 1500 && !S.infoMode.value) { rightDown.current = 0; clearTimeout(hover.current); closeCard(); s.pickTower(slot.id, true); } }}
            aria-describedby={S.cardTower.value === slot.id ? 'tower-card' : undefined} title={slot.locked ? `${name}: ${t('ui.hud.locked')}` : undefined}
          >
            <span class="key" aria-hidden="true">{slot.hotkey}</span>
            {/* The way out of a tower in hand is on the tower itself, not floating over the island. */}
            {picked && <span class="put-away" data-testid="slot-cancel" aria-hidden="true"><Icon name="close" size={11} /></span>}
            {slot.affinity !== 0 && !slot.locked && <span class={`aff ${slot.affinity > 0 ? 'good' : 'bad'}`} title={slot.affinity > 0 ? t('ui.hud.feared') : t('ui.hud.resisted')}><Icon name={slot.affinity > 0 ? 'up' : 'down'} size={13} /></span>}
            <Icon name={slot.locked ? 'lock' : slot.id} size={24} />
            <span class="cost">{slot.locked ? '' : h.practice ? t('training.hud.free') : slot.cost}</span>
          </button>
        );
      })}
      {/* A compact bar shows the towers that can be built and gives every lock one tile between them (decision 43). */}
      {lockedCount > 0 && (
        <button class="slot lock-tile" data-testid="locked-towers" aria-label={t('ui.hud.lockedTile', { n: lockedCount })} title={t('ui.hud.lockedTile', { n: lockedCount })} onClick={() => { closeCard(); rosterOpen.value = true; }}>
          <Icon name="lock" size={22} />
          <span class="cost">{lockedCount}</span>
        </button>
      )}
      <div class="bar-tools">
        <button
          class={`bar-tool pick-mode ${many ? 'on' : ''}`} role="switch" aria-checked={many} data-testid="place-mode" data-mode={many ? 'many' : 'one'}
          aria-label={t('ui.hud.placeMode', { mode: t(many ? 'ui.hud.many' : 'ui.hud.one') })} title={t(many ? 'ui.hud.manyHint' : 'ui.hud.oneHint')} onClick={() => s.setPlaceMany(!many)}
        >
          <Icon name={many ? 'many' : 'one'} size={22} />
          <span class="tool-label" aria-hidden="true">{t(many ? 'ui.hud.many' : 'ui.hud.one')}</span>
        </button>
        <button class={`bar-tool ask ${info ? 'on' : ''}`} aria-pressed={info} data-testid="tower-info" aria-label={t('ui.hud.info')} title={t('ui.hud.infoHint')} onClick={toggleInfo}>
          <Icon name="info" size={24} />
        </button>
      </div>
    </div>
  );
}

/**
 * The Marshal (decision 35): a fifth power beside the spells that costs no Favour and has no cooldown, because it
 * only sets targeting the player could set by hand. Also in the group panel, which is where a practice stage finds it.
 */
function MarshalButton({ game, h, spell = false }: { game: Game; h: S.HudState; spell?: boolean }): JSX.Element {
  const who = h.group ? t('ui.marshal.whoGroup', { n: h.group.count }) : t('ui.marshal.whoAll');
  return (
    <button class={spell ? 'btn spell marshal' : 'btn small marshal'} data-testid={spell ? 'marshal' : 'group-marshal'} onClick={() => game.session!.marshal()} aria-label={t('ui.marshal.label', { who })} title={t('ui.marshal.hint', { who })}>
      {spell && <span class="key" aria-hidden="true">M</span>}
      <Icon name="marshal" size={spell ? 18 : 16} />{spell ? <span class="free">{t('ui.marshal.free')}</span> : <>{t('ui.marshal.short')}<kbd>M</kbd></>}
    </button>
  );
}

function FavourBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const fighting = h.phase !== 'prepare' && h.phase !== 'between';
  return (
    <div class="panel favour" data-testid="favour">
      <h3><Icon name="favour" size={15} /> {t('hud.favour')} <span class="value" data-testid="favour-value">{h.favour}</span></h3>
      <div class="meter" role="progressbar" aria-label={t('ui.hud.favourOf', { n: h.favour })} aria-valuenow={h.favour} aria-valuemin={0} aria-valuemax={FAVOUR.max}>
        <div style={{ width: `${h.favour}%` }} />
        {SPELL_IDS.map((id) => <i key={id} style={{ left: `${FAVOUR.spells[id].cost}%` }} />)}
      </div>
      <div class="row">
        {SPELL_IDS.map((id) => {
          const have = h.spells.find((sp) => sp.id === id);
          const cost = FAVOUR.spells[id].cost;
          const name = t(`spell.${id}`);
          // Three states that look and answer differently: locked (a rank to reach), not yet affordable, ready.
          // (A spell that could be paid for but has no wave to be cast on waits: a fourth answer, not a fourth look.)
          const state = !have ? 'locked' : h.favour < cost ? 'poor' : have.ready ? 'ready' : 'wait';
          const why = state === 'locked' ? t('ui.hud.spellLocked', { name, n: RANKS.spells[id] }) : state === 'poor' ? t('ui.hud.spellPoor', { name, cost, have: h.favour }) : state === 'wait' ? t('ui.hud.spellWait', { name }) : '';
          return (
            <button
              key={id} class={`btn spell ${state}`} aria-disabled={!!why} data-state={state} data-testid={`spell-${id}`}
              onClick={() => { if (why) { S.say(why); S.announce(why); } else s.castSpell(id); }}
              aria-label={have ? t('ui.hud.spellLabel', { name, cost, k: SPELL_KEYS[id] }) : `${name}, ${t('ui.hud.locked')}, ${t('ui.map.rank', { n: RANKS.spells[id] })}`}
              title={have ? name : `${name}: ${t('ui.map.rank', { n: RANKS.spells[id] })}`}
            >
              <span class="key" aria-hidden="true">{SPELL_KEYS[id]}</span>
              <Icon name={have ? id : 'lock'} size={18} />{cost}
            </button>
          );
        })}
        {(() => {
          const name = t('spell.champion'), c = h.champion;
          const why = !c.available ? t('ui.hud.spellLocked', { name, n: RANKS.champion }) : c.used ? t('ui.hud.championUsed') : h.favour < c.cost ? t('ui.hud.spellPoor', { name, cost: c.cost, have: h.favour }) : !fighting ? t('ui.hud.spellWait', { name }) : '';
          const state = !c.available ? 'locked' : c.used ? 'used' : h.favour < c.cost ? 'poor' : why ? 'wait' : 'ready';
          return (
            <button
              class={`btn spell ${state}`} aria-disabled={!!why} data-state={state} data-testid="champion"
              onClick={() => { if (why) { S.say(why); S.announce(why); } else s.champion(); }}
              aria-label={!c.available ? `${name}, ${t('ui.hud.locked')}, ${t('ui.map.rank', { n: RANKS.champion })}` : c.used ? t('ui.hud.championUsed') : t('ui.hud.spellLabel', { name, cost: c.cost, k: SPELL_KEYS.champion })}
              title={c.available ? (c.used ? t('ui.hud.championUsed') : name) : `${name}: ${t('ui.map.rank', { n: RANKS.champion })}`}
            >
              <span class="key" aria-hidden="true">{SPELL_KEYS.champion}</span>
              <Icon name={!c.available ? 'lock' : c.used ? 'check' : 'champion'} size={18} />{c.cost}
            </button>
          );
        })()}
        <MarshalButton game={game} h={h} spell />
      </div>
    </div>
  );
}

/**
 * Sell button: a click or key press sells at once; on touch it must be held, so a stray tap cannot sell (§14.3).
 * The fill that sweeps across while holding is the confirmation.
 */
function HoldButton({ label, onDone, testid, onPress, title }: { label: string; onDone: () => void; testid: string; onPress?: () => void; title?: string }): JSX.Element {
  const timer = useRef(0);
  const touch = useRef(false);
  const [holding, setHolding] = useState(false);
  const start = (e: PointerEvent): void => {
    touch.current = e.pointerType !== 'mouse';
    if (!touch.current) return;
    setHolding(true);
    timer.current = window.setTimeout(() => { setHolding(false); onDone(); }, 450);
  };
  const stop = (): void => { clearTimeout(timer.current); setHolding(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      class={`btn small hold ${holding ? 'holding' : ''}`} data-testid={testid} title={title ?? t('panel.holdToSell')} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()} onClick={() => { if (!touch.current) (onPress ?? onDone)(); touch.current = false; }}
    >
      <Icon name="sell" size={16} />{label}
    </button>
  );
}

function TowerPanel({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const sel = h.selected;
  if (!sel) return null;
  const def = TOWERS[sel.def];
  // A water form is the same tower under its own name, with its own words for what each tier and power does.
  const key = `tower.${sel.def}${sel.water ? '.water' : ''}`;
  const st = sel.stats;
  const rows: [string, string][] = [];
  if (st.damage) rows.push([t('panel.damage'), num(st.damage)]);
  if (st.interval) rows.push([t('panel.rate'), `${st.interval.toFixed(1)}s`]);
  if (sel.range) rows.push([t('panel.range'), sel.range.toFixed(1)]);
  if (st.lantern) rows.push([t('ui.water.lantern'), t('ui.water.lanternValue', { n: Math.round((sel.power === 'alwaysOn' ? def.powers.alwaysOn.params.lantern ?? st.lantern : st.lantern) * 100) })]);
  if (sel.dealt) rows.push([t('ui.hud.dealt'), num(sel.dealt)]);
  const ready = sel.power === 'active' && sel.powerCd <= 0;
  const free = !!h.practice;
  const downLabel = !sel.canDowngrade
    ? t('ui.group.downgradeOneNone')
    : sel.downgradeFork
      ? t(free ? 'ui.group.giveUpLabelFree' : 'ui.group.giveUpLabel', { n: sel.downgradeValue })
      : t(free ? 'ui.group.downgradeOneLabelFree' : 'ui.group.downgradeOneLabel', { tier: sel.tier - 1, n: sel.downgradeValue });
  return (
    <div class={`panel tpanel ${S.panelThrough.value > performance.now() ? 'through' : ''}`} data-testid="tower-panel" role="region" aria-label={t(`${key}.name`)}>
      <div class="head">
        <h2><Icon name={sel.def} size={20} /> <span>{t(`${key}.name`)}</span></h2>
        <button class="btn small all" data-testid="select-all" onClick={() => s.selectAll()} title={t('ui.group.selectAllHint')} aria-label={t('ui.group.selectAll')}><Icon name="many" size={16} /><span class="txt">{t('ui.group.selectAll')}</span></button>
        <button class="btn round" data-testid="close-panel" onClick={() => s.select(-1)} aria-label={t('ui.close')} title={t('ui.close')}><Icon name="close" size={16} /></button>
      </div>
      {/*
        Upgrade and Downgrade are two boxes that never move or change size (owner request): the row is pinned to
        the panel's fixed edge (its top on a desktop, its bottom on a phone) and everything that varies lives in
        the scrolling body. Only the words and the price inside a box change.
      */}
      <div class="steps" data-testid="steps">
        {sel.tier < 4 ? (
          <button class="btn primary small step" data-slot="upgrade" data-testid="upgrade" disabled={!sel.canAfford || !h.canBuild} onClick={() => s.upgrade()}><span class="what"><Icon name="up" size={16} />{t('panel.upgrade')}</span><span class="coinv"><Icon name="coin" size={13} />{free ? t('training.hud.free') : sel.nextCost}<kbd>U</kbd></span></button>
        ) : !sel.power ? (
          <button class="btn primary small step" data-slot="upgrade" data-testid="open-fork" onClick={() => s.upgrade()} aria-label={t('panel.choose')}><span class="what"><Icon name="star" size={16} />{t('ui.group.choose')}</span><span class="coinv">{t('ui.hud.superpower')}<kbd>U</kbd></span></button>
        ) : (
          <button class="btn primary small step" data-slot="upgrade" data-testid="upgrade" disabled><span class="what"><Icon name="check" size={16} />{t('panel.maxed')}</span><span class="coinv">{t(`panel.${sel.power}`)}</span></button>
        )}
        <button class="btn small step" data-slot="downgrade" data-testid="downgrade" aria-disabled={!sel.canDowngrade || !h.canBuild} aria-label={downLabel} title={downLabel} onClick={() => s.downgrade()}>
          <span class="what"><Icon name="down" size={16} />{sel.downgradeFork ? t('ui.group.giveUp') : t('ui.group.downgradeOne')}</span>
          <span class="coinv">{!sel.canDowngrade ? t('panel.tier', { n: 0 }) : free ? t('training.hud.free') : <><Icon name="coin" size={13} />+{sel.downgradeValue}</>}<kbd>J</kbd></span>
        </button>
      </div>
      <div class="body">
      <div class="tiers" role="img" aria-label={`${t('ui.hud.tierLabel', { n: sel.tier })}${sel.power ? `, ${t(`panel.${sel.power}`)}` : ''}`}>
        {[0, 1, 2, 3].map((i) => <i key={i} class={sel.tier > i ? 'on' : ''} />)}
        <i class={sel.power === 'active' ? 'gold' : sel.power === 'alwaysOn' ? 'star' : 'power'} />
        <span class="note" aria-hidden="true">{sel.tier < 4 ? t('panel.tier', { n: sel.tier }) : sel.power ? t(`panel.${sel.power}`) : t('panel.maxed')}</span>
      </div>
      {sel.water && <div class="note afloat" data-testid="water-form"><Icon name="tide" size={14} /> {t('ui.water.formOf', { name: t(`tower.${sel.def}.name`) })}</div>}
      <div class="note">{t(`family.${def.family}`)}{def.element ? `${t('ui.separator')}${t(`element.${def.element}`)}` : ''}{t('ui.separator')}{def.hitsAir ? t('panel.air') : t('panel.ground')}</div>
      <dl>{rows.map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={`${k}v`}>{v}</dd>])}</dl>
      {sel.disabled && <div class="note warn" data-testid="disabled" role="status"><Icon name="lock" size={14} /> {sel.disabled === 'silence' ? t('panel.silenced') : sel.disabled === 'frozen' ? t('panel.frozen') : t('panel.disabled')}</div>}
      {sel.tier < 4 && (
        <div class="nextup">
          <b>{t(`${key}.upgrades.${sel.tier}.name`)}</b>
          {t(`${key}.upgrades.${sel.tier}.effect`)}
        </div>
      )}
      {sel.power && (
        <div class="nextup">
          <b>{t(`${key}.${sel.power}.name`)}{t('ui.separator')}{t(`panel.${sel.power}`)}</b>
          {t(`${key}.${sel.power}.effect`)}
          {sel.power === 'active' && sel.powerMax > 0 && <div class="cool" role="progressbar" aria-label={t('panel.cooldown', { n: Math.ceil(sel.powerCd) })} aria-valuemin={0} aria-valuemax={Math.round(sel.powerMax)} aria-valuenow={Math.round(sel.powerMax - sel.powerCd)}><div style={{ width: `${(1 - sel.powerCd / sel.powerMax) * 100}%` }} /></div>}
        </div>
      )}
      {sel.power === 'active' && (
        <div class="actions">
          <button class="btn gold small" data-testid="unleash" disabled={!ready} onClick={() => s.unleash()}>{ready ? t('panel.unleash') : `${Math.ceil(sel.powerCd)}s`}<kbd>Q</kbd></button>
          {/* Beside Unleash, not under the fold: on a phone the panel is short and its last row was out of sight. */}
            <button class={`btn small auto-cast${sel.autoCast ? ' on' : ''}`} role="switch" aria-checked={sel.autoCast} aria-label={t('panel.autoCast')} title={t('panel.autoCastNote')} data-testid="auto-cast" onClick={() => s.setAutoCast(!sel.autoCast)}>{t(sel.autoCast ? 'panel.autoOn' : 'panel.autoOff')}</button>
        </div>
      )}
      <div class="actions">
        <button class="btn small" data-testid="targeting" onClick={() => s.cycleTargeting()} aria-label={`${t('panel.targeting')}: ${t(`targeting.${sel.targeting}`)}`}><Icon name="target" size={16} />{t(`targeting.${sel.targeting}`)}<kbd>T</kbd></button>
        <HoldButton label={h.practice ? t('panel.sell') : t('panel.sellFor', { n: sel.sellValue })} onDone={() => s.sell()} testid="sell" />
      </div>
      </div>
    </div>
  );
}

/**
 * More than one tower selected (decision 35): the same panel in the same place, with the bulk actions. "Upgrade
 * each" and "Downgrade each" sit in the same two fixed boxes as a single tower's Upgrade and Downgrade.
 */
function GroupPanel({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const g = h.group;
  if (!g) return null;
  const free = !!h.practice;
  const armed = S.sellAllArmed.value > performance.now();
  const note = S.marshalNote.value;
  const up = g.upgrade;
  const upLabel = up.of === 0 ? t('ui.group.upgradeNone') : free ? t('ui.group.upgradeLabelFree', { of: up.of }) : t('ui.group.upgradeLabel', { can: up.can, of: up.of, cost: up.cost });
  const downLabel = g.downgrade.n === 0 ? t('ui.group.downgradeNone') : t(free ? 'ui.group.downgradeLabelFree' : 'ui.group.downgradeLabel', { n: g.downgrade.n, coins: g.downgrade.refund });
  const allAuto = g.powers > 0 && g.autoCast === g.powers;
  return (
    <div class="panel tpanel gpanel" data-testid="group-panel" role="region" aria-label={t('ui.group.title', { n: g.count })}>
      <div class="head">
        <h2><Icon name="many" size={20} /> <span data-testid="group-count" data-count={g.count}>{t('ui.group.title', { n: g.count })}</span></h2>
        <button class="btn small all" data-testid="deselect" onClick={() => s.select(-1)} aria-label={t('ui.group.deselect')} title={t('ui.group.deselect')}><Icon name="close" size={14} /><span class="txt">{t('ui.group.deselect')}</span></button>
      </div>
      <div class="steps" data-testid="steps">
        <button class="btn primary small step" data-slot="upgrade" data-testid="upgrade-all" disabled={up.can === 0 || !h.canBuild} aria-label={upLabel} title={upLabel} onClick={() => s.upgradeAll()}>
          <span class="what"><Icon name="up" size={16} />{t('ui.group.upgrade')}</span>
          <span class="coinv">{up.of === 0 ? t('panel.maxed') : <>{!free && <><Icon name="coin" size={13} /><span data-testid="upgrade-all-cost">{up.cost}</span>{t('ui.separator')}</>}<span data-testid="upgrade-all-count">{t('ui.group.upgradeCount', { can: up.can, of: up.of })}</span></>}<kbd>U</kbd></span>
        </button>
        <button class="btn small step" data-slot="downgrade" data-testid="downgrade-all" aria-disabled={g.downgrade.n === 0 || !h.canBuild} aria-label={downLabel} title={downLabel} onClick={() => s.downgradeAll()}>
          <span class="what"><Icon name="down" size={16} />{t('ui.group.downgrade')}</span>
          <span class="coinv">{g.downgrade.n === 0 ? t('panel.tier', { n: 0 }) : free ? t('training.hud.free') : <><Icon name="coin" size={13} />+<span data-testid="downgrade-all-refund">{g.downgrade.refund}</span></>}<kbd>J</kbd></span>
        </button>
      </div>
      <div class="body">
        {g.kind && g.kindCount >= 2 && g.kindCount < g.all && (
          <div class="scope" role="group" aria-label={t('ui.group.scope')}>
            <button class={`btn small pick ${g.kindOnly ? '' : 'on'}`} aria-pressed={!g.kindOnly} data-testid="scope-all" onClick={() => s.selectAll()}>{!g.kindOnly && <Icon name="check" size={14} />}{t('ui.group.scopeAll', { n: g.all })}</button>
            <button class={`btn small pick ${g.kindOnly ? 'on' : ''}`} aria-pressed={g.kindOnly} data-testid="scope-kind" onClick={() => s.selectAll(g.kind)}>{g.kindOnly && <Icon name="check" size={14} />}<Icon name={g.kind} size={16} />{t('ui.group.scopeKind', { name: t(`tower.${g.kind}.name`), n: g.kindCount })}</button>
          </div>
        )}
        {up.fork > 0 && <div class="note fork-note" data-testid="group-fork-note">{t('ui.group.forkNote', { n: up.fork })}</div>}
        <div class="note target-now" data-testid="group-target" data-mode={g.targeting}><Icon name="target" size={14} /> {t('ui.group.targetNow', { mode: g.targeting === 'mixed' ? t('ui.group.mixed') : t(`targeting.${g.targeting}`) })} <kbd>T</kbd></div>
        <div class="targets" role="group" aria-label={t('ui.group.target')}>
          {TARGETING.map((m) => (
            <button key={m} class={`btn small pick ${g.targeting === m ? 'on' : ''}`} aria-pressed={g.targeting === m} data-testid={`target-all-${m}`} onClick={() => s.setTargeting(m)}>{g.targeting === m && <Icon name="check" size={14} />}{t(`targeting.${m}`)}</button>
          ))}
        </div>
        {g.powers > 0 && (
          <label class="check">
            <input type="checkbox" checked={allAuto} ref={(el) => { if (el) el.indeterminate = g.autoCast > 0 && !allAuto; }} data-testid="auto-cast-all" onChange={(e) => s.setAutoCastAll((e.target as HTMLInputElement).checked)} />{t('ui.group.autoCast', { n: g.powers })}
          </label>
        )}
        <div class="actions">
          <MarshalButton game={game} h={h} />
          <HoldButton label={armed ? t('ui.group.sellSure') : free ? t('ui.group.sellAllFree') : t('ui.group.sellAll', { coins: g.sellValue })} onDone={() => s.sellAll(true)} onPress={() => s.sellAll()} testid="sell-all" title={t('ui.group.sellHint')} />
        </div>
        {note && <div class="note marshal-note" data-testid="marshal-note">{note}</div>}
      </div>
    </div>
  );
}

/** Every tower of a group selection wears a dashed outline and a tick, so the selection is never told by colour alone. */
function GroupMarks({ g }: { g: S.GroupState }): JSX.Element {
  return (
    <div class="groupmarks" data-testid="group-marks" data-count={g.marks.length} role="img" aria-label={t('ui.group.marks', { n: g.marks.length })}>
      <svg aria-hidden="true">{g.marks.map((m) => <g key={m.id}><polygon class="edge" points={m.points} /><polygon class="line" points={m.points} /></g>)}</svg>
      {g.marks.map((m) => <span key={m.id} class="badge" aria-hidden="true" style={{ left: `${m.bx}px`, top: `${m.by}px` }}><Icon name="check" size={12} /></span>)}
    </div>
  );
}

function Fork({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const id = S.fork.value;
  const tw = id >= 0 ? s.sim.tower(id) : undefined;
  if (!tw) return null;
  const def = TOWERS[tw.def];
  const card = (choice: PowerChoice): JSX.Element => {
    const cost = s.sim.nextCost(tw, choice);
    return (
      <button class={`choice ${choice === 'active' ? 'active' : 'always'}`} data-testid={`choose-${choice}`} disabled={h.coins < cost || !h.canBuild} onClick={() => s.choosePower(choice)}>
        <span class="tag"><Icon name={choice === 'active' ? 'favour' : 'star'} size={14} /> {t(`panel.${choice}`)}</span>
        <h3>{t(`tower.${tw.def}.${choice}.name`)}</h3>
        <span>{t(`tower.${tw.def}.${choice}.effect`)}</span>
        {choice === 'active' && <span class="note">{t('panel.cooldown', { n: Math.round(def.powers.active.cooldown * s.sim.diff.cooldownMul) })}</span>}
        {choice === 'active' && <span class="note" data-testid="fork-auto">{t(S.settings.value.autoCast && !S.hud.value?.practice ? 'panel.forkAuto' : 'panel.forkManual')}</span>}
        <span class="cost"><Icon name="coin" size={14} /> {h.practice ? t('training.hud.free') : cost}</span>
      </button>
    );
  };
  return (
    <Dialog title={t('panel.choose')} onClose={() => s.cancel()} testid="fork">
      <div class="fork">{card('active')}{card('alwaysOn')}</div>
      <div class="note">{t('panel.permanent')}</div>
      <button class="btn" data-testid="fork-cancel" onClick={() => s.cancel()}>{t('panel.cancel')}</button>
    </Dialog>
  );
}

function PauseMenu({ game }: { game: Game }): JSX.Element {
  const [saved, setSaved] = useState<boolean | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const save = (): void => {
    clearTimeout(timer.current);
    const ok = game.saveNow();
    setSaved(ok);
    if (ok) timer.current = window.setTimeout(() => setSaved(null), 1600);
  };
  const [confirm, setConfirm] = useState(false);
  const s = game.session!;
  // Building is allowed while paused (except on Hard), so the menu steps aside the moment a tower is in hand.
  // A practice stage has nothing to save, restart or lose, and its way out is already in the top bar: pausing
  // there is only ever the pill, so the whole yard stays in view to be studied and built on.
  if (s.sim.practice || S.placing.value || S.selected.value >= 0 || S.group.value.length > 0 || S.aim.value || S.pendingPlace.value) {
    return (
      <div class="panel paused-pill" data-testid="pause-pill" role="status">
        <Icon name="pause" size={16} /><span>{s.sim.practice ? t('training.hud.paused') : t('hud.paused')}</span>
        <button class="btn small primary" data-testid="resume" onClick={() => s.togglePause()}><Icon name="play" size={16} />{t('pauseMenu.resume')}</button>
        {/* Late in a long run a tower is nearly always selected, and the pill alone would leave no way to the map. */}
        {!s.sim.practice && <button class="btn small" data-testid="pause-menu-open" onClick={() => s.letGo()}><Icon name="map" size={16} />{t('pauseMenu.menu')}</button>}
      </div>
    );
  }
  if (confirm) {
    return (
      <Dialog title={t('ui.pause.restartTitle')} onClose={() => setConfirm(false)} testid="confirm-restart">
        <p>{t('ui.pause.restartBody')}</p>
        <button class="btn" data-autofocus onClick={() => setConfirm(false)}>{t('ui.cancel')}</button>
        <button class="btn primary" data-testid="confirm-restart-yes" onClick={() => game.restart()}>{t('ui.pause.restartConfirm')}</button>
      </Dialog>
    );
  }
  return (
    <Dialog title={t('hud.paused')} onClose={() => s.togglePause()} testid="pause-menu" modal={false} class="pause-card">
      <button class="btn primary" data-testid="resume" data-autofocus onClick={() => s.togglePause()}><Icon name="play" size={16} />{t('pauseMenu.resume')}</button>
      {game.drive.value
        ? <button class="btn" data-testid="save-now" onClick={() => manageDrive(game)}><Icon name="lock" size={16} />{t('drive.title')}</button>
        : <button class="btn" data-testid="save-now" onClick={save}><Icon name={saved ? 'check' : 'save'} size={16} /><span role="status">{saved === null ? t('pauseMenu.save') : saved ? t('hud.saved') : t('save.failed')}</span></button>}
      <button class="btn" data-testid="restart" onClick={() => setConfirm(true)}><Icon name="restart" size={16} />{t('pauseMenu.restart')}</button>
      <button class="btn" data-testid="open-settings" onClick={openSettings}><Icon name="settings" size={16} />{t('pauseMenu.settings')}</button>
      <button class="btn" data-testid="quit" onClick={() => game.quit('map')}><Icon name="map" size={16} />{t('pauseMenu.quit')}</button>
      <p class="note">{t(game.drive.value ? 'drive.timing' : !game.meta.progressSaved.value ? 'ui.pause.quitUnsaved' : S.hud.value?.phase === 'prepare' || S.hud.value?.phase === 'between' ? 'ui.pause.quitPlanning' : 'ui.pause.quitBody')}</p>
    </Dialog>
  );
}

function StageSettings({ game }: { game: Game }): JSX.Element {
  const sub = soundTestOpen.value;
  const close = (): void => { if (sub) soundTestOpen.value = false; else stageSettings.value = false; };
  return (
    <Dialog key={sub ? 'sound' : 'main'} title={sub ? t('ui.soundTest.heading') : t('ui.settings.heading')} onClose={close} testid="stage-settings" class="sheet">
      <div class="sheet-body"><SettingsBody game={game} inStage /></div>
      <button class="btn primary" data-testid="close-settings" data-autofocus onClick={close}><Icon name={sub ? 'back' : 'check'} size={16} />{sub ? t('ui.back') : t('ui.close')}</button>
    </Dialog>
  );
}

/** §14.4: the current tutorial prompt. It sits out of the way and never takes focus or blocks a click. */
function TutorialPrompt({ game }: { game: Game }): JSX.Element | null {
  const state = game.tutorial.value;
  const step = state ? currentTutorialStep(state) : null;
  if (!state || !step || !state.visible) return null;
  return (
    <div class="panel tutorial" data-testid="tutorial" data-step={step} role="status">
      <span class="eyebrow">{t('ui.tutorial.label', { n: state.index + 1, of: TUTORIAL_STEPS.length })}</span>
      <p>{t(`tutorial.${step}`)}</p>
      <button class="btn small" data-testid="skip-tutorial" onClick={() => game.skipTutorial()}>{t('tutorial.skip')}</button>
    </div>
  );
}

function DevPanel({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const [wave, setWave] = useState(5);
  const b = (label: string, fn: () => void, wide = false): JSX.Element => <button class={`btn ${wide ? 'wide' : ''}`} onClick={fn} data-testid={`dev-${label.replace(/\W+/g, '-').toLowerCase()}`}>{label}</button>;
  return (
    <div class="panel dev" data-testid="dev-panel">
      <div class="wide">{h.fps} fps · {h.res}× · {h.drawCalls} draw calls · seed {s.sim.config.seed}</div>
      {b('+1,000 coins', () => s.dev('coins', 1000))}
      {b('Lives 100', () => s.dev('lives', 100))}
      {b('Skip wave', () => s.dev('skipWave'))}
      {b('Kill all', () => s.dev('killAll'))}
      {b('Invulnerable', () => s.dev('invulnerable'))}
      {b('Recharge powers', () => s.dev('recharge'))}
      {b('Fill Favour', () => s.dev('favour'))}
      {b('Stage event', () => s.dev('stageEvent'))}
      <label class="wide" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        Wave <input type="number" min={1} max={10} value={wave} style={{ width: '60px', minHeight: '32px' }} onInput={(e) => setWave(Number((e.target as HTMLInputElement).value))} />
        {b('Jump', () => s.dev('jumpWave', wave))}
      </label>
      {(['runner', 'soldier', 'shieldbearer', 'flyer', 'brute', 'miniBoss', 'boss'] as const).map((k) => b(`Spawn ${k}`, () => s.dev('spawn', 0, k)))}
    </div>
  );
}

export function Hud({ game, results }: { game: Game; results: (r: S.StageResult) => JSX.Element }): JSX.Element | null {
  const h = S.hud.value;
  const card = S.bossCard.value;
  const [, force] = useState(0);
  useEffect(() => {
    if (!card) return;
    const id = setTimeout(() => { S.bossCard.value = null; force((n) => n + 1); }, Math.max(0, card.until - performance.now()));
    return () => clearTimeout(id);
  }, [card]);
  useEffect(() => { game.checkFork(); game.checkLesson(); }, [h, game]);
  const warning = S.stageWarning.value;
  useEffect(() => {
    if (!warning) return;
    const id = setTimeout(() => { S.stageWarning.value = null; }, Math.max(0, warning.until - performance.now()));
    return () => clearTimeout(id);
  }, [warning]);
  useEffect(() => () => { stageSettings.value = false; lessonListOpen.value = false; }, []);
  // Notices hang just under the top bar, however many rows it has wrapped to on this screen (owner's phone: three).
  const root = useRef<HTMLDivElement>(null);
  const live = !!h && !!game.session;
  useEffect(() => {
    const el = root.current, top = el?.querySelector<HTMLElement>('.hud-top');
    if (!el || !top || typeof ResizeObserver === 'undefined') return;
    const set = (): void => el.style.setProperty('--top-h', `${Math.round(top.offsetTop + top.offsetHeight)}px`);
    const ro = new ResizeObserver(set);
    ro.observe(top);
    set();
    return () => ro.disconnect();
  }, [live]);
  // A tap or the start of a swipe sends the opening notice away for the rest of the stage.
  const [bannerGone, setBannerGone] = useState(false);
  if (!h || !game.session) return null;
  const s = game.session;
  const r = S.result.value;
  const pend = S.pendingPlace.value;
  const aiming = S.aim.value;
  const tst = S.toast.value;
  const cur = S.cursor.value;
  const said = S.announcement.value;
  const settingsOpen = stageSettings.value && !r;
  const cardTower = S.cardTower.value;
  // The card goes at the next press anywhere but on itself; whatever was pressed still gets the press.
  useEffect(() => {
    if (!cardTower) return;
    const away = (e: PointerEvent): void => {
      if (!(e.target instanceof Element && e.target.closest('#tower-card'))) closeCard();
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [cardTower]);
  const listOpen = lessonListOpen.value && !!h.practice;
  // A button that has keyboard focus should answer to Space itself, not hand it to the stage as "pause".
  const onKey = (e: KeyboardEvent): void => {
    const el = e.target as HTMLElement;
    if ((e.key === ' ' || e.key === 'Enter') && (el.tagName === 'BUTTON' || el.tagName === 'INPUT') && el.matches(':focus-visible')) e.stopPropagation();
  };
  return (
    <div class={`hud ${h.practice ? 'yard-stage' : 'play-stage'}`} ref={root} data-testid="hud" data-phase={h.phase} onKeyDown={onKey}>
      {card?.big && <div class="vignette" />}
      <TopBar game={game} h={h} />
      {(h.phase === 'prepare' || h.phase === 'between') && !h.practice && !r && !S.placing.value && !bannerGone && <div class="panel banner" data-testid={h.phase === 'prepare' ? 'prepare-banner' : 'resume-banner'} title={t('ui.hud.dismiss')} onPointerDown={(e) => { e.stopPropagation(); setBannerGone(true); }}>{t(h.phase === 'prepare' ? 'hud.prepare' : 'ui.hud.resume')}</div>}
      {warning && !r && <div class="panel warning" data-testid="stage-warning" role="status" title={t('ui.hud.dismiss')} onPointerDown={(e) => { e.stopPropagation(); S.stageWarning.value = null; }}><Icon name="tide" size={18} />{warning.text}</div>}
      {tst && <div class="toast" key={tst.id} role="status">{tst.text}</div>}
      {card && (
        <div class="bosscard" data-testid="boss-card">
          <div class="panel inner"><h2>{t(`boss.${card.id}.name`)}</h2><div class="epithet">{t(`boss.${card.id}.epithet`)}</div></div>
        </div>
      )}
      {cur && !r && (
        <div class={`tilecursor ${cur.state}`} data-testid="tile-cursor" data-x={cur.x} data-z={cur.z} data-state={cur.state} aria-hidden="true">
          <svg><polygon class="edge" points={cur.points} /><polygon class="line" points={cur.points} /></svg>
          {cur.state !== 'plain' && <span class="badge" style={{ left: `${cur.bx}px`, top: `${cur.by}px` }}><Icon name={cur.state === 'build' ? 'check' : cur.state === 'blocked' ? 'close' : 'target'} size={14} /></span>}
        </div>
      )}
      {/* The one live region (§14.6). The sound captions below are for eyes, so they stay out of it. */}
      <div class="sr" aria-live="polite" role="status" data-testid="announcer">{said && <span key={said.id}>{said.text}</span>}</div>
      {h.group && !r && <GroupMarks g={h.group} />}
      {h.practice && <TileHintMark />}
      <div class="captions" data-testid="captions">{S.captions.value.map((c) => <div key={c.id}>{c.text}</div>)}</div>
      <div class="hud-bottom">
        {!r && <TutorialPrompt game={game} />}
        {aiming && (
          <div class="panel aimhint" data-testid="aim-hint">{t('panel.aim')}<button class="btn small" onClick={() => s.cancel()}>{t('panel.cancel')}</button></div>
        )}
        <div class="bars">
          {h.practice ? <YardPanel game={game} towers={s.sim.towers.length} /> : <FavourBar game={game} h={h} />}
          <TowerBar game={game} h={h} />
        </div>
      </div>
      {cardTower && !r && <TowerCard id={cardTower} practice={!!h.practice} onDismiss={() => closeCard()} onClose={() => closeCard(true)} />}
      {h.practice && <LessonPrompt game={game} />}
      {h.practice && <EnemyCard h={h} />}
      {S.devOpen.value && h.dev ? <DevPanel game={game} h={h} /> : null}
      <TowerPanel game={game} h={h} />
      <GroupPanel game={game} h={h} />
      {pend && (
        <div class="pending" style={{ left: `${pend.sx}px`, top: `${pend.sy}px` }}>
          <button class="btn primary round" data-testid="confirm-place" disabled={!pend.ok} onClick={() => s.confirmPending()} aria-label={t('panel.confirm')}><Icon name="check" /></button>
          <button class="btn round" data-testid="cancel-place" onClick={() => s.cancel()} aria-label={t('panel.cancel')}><Icon name="close" /></button>
        </div>
      )}
      <Fork game={game} h={h} />
      {S.paused.value && !r && S.fork.value < 0 && !settingsOpen && !listOpen && <PauseMenu game={game} />}
      {listOpen && <LessonList game={game} />}
      {rosterOpen.value && !r && <LockedRoster h={h} />}
      {previewOpen.value && !r && h.next.length > 0 && <WaveList h={h} />}
      {settingsOpen && <StageSettings game={game} />}
      {r && results(r)}
    </div>
  );
}
