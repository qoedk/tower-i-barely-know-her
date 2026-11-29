import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { ENEMIES, ROLE_ORDER } from '../data/enemies';
import {
  GROW_MEASURES, LESSONS, LESSON_PARTS, LESSON_SECTIONS, MEASURE_UNIT, STAR_KEYS, lessonById, lessonParts, starKey,
  type LessonDef, type LessonPartNo, type LessonSection, type LessonStep,
} from '../data/lessons';
import { TOWER_MATCHUPS, roleFacts, towerFacts } from '../data/matchups';
import { PRACTICE } from '../data/practice';
import { practiceBoss, practiceBossesOf, type BossClass, type PracticeBoss } from '../data/practice/bosses';
import { TOWERS, towerStats } from '../data/towers';
import { TARGETING, TOUGHNESS, type Role, type TowerId } from '../data/types';
import { t } from '../i18n/en';
import { partOf, type LessonProgress } from '../meta';
import { bossFacts, mulLine } from './bossFacts';
import { Dialog, num } from './common';
import { Icon } from './icons';
import { lessonListOpen } from './nav';

const DEFENCE_ICON = { none: 'minus', armour: 'armour', ward: 'ward' } as const;
/** Trailing zeros off: 3.5, 5, 0.6. */
const short = (n: number): string => String(Math.round(n * 100) / 100);

function Roles({ roles }: { roles: Role[] }): JSX.Element {
  return (
    <span class="role-list">
      {roles.map((r) => <span key={r} class="role-chip"><Icon name={r} size={16} />{t(`role.${r}`)}</span>)}
    </span>
  );
}

/**
 * "What is what": the card for a tower on the tower bar. It is asked for (a resting mouse, a held finger, the I key,
 * or the "i" button and then a slot) and never comes from simply picking a tower. Every number is read from the
 * tower's data; the words are in the strings. It goes at the next press anywhere, at its own close button or at Esc.
 */
export function TowerCard({ id, practice, onDismiss, onClose }: { id: TowerId; practice: boolean; onDismiss: () => void; onClose: () => void }): JSX.Element {
  const def = TOWERS[id];
  const facts = towerFacts(def);
  const waterFacts = towerFacts({ ...def, base: towerStats(def, 0, true) });
  const match = TOWER_MATCHUPS[id];
  const name = t(`tower.${id}.name`);
  const support = def.family === 'support';
  return (
    <div class="panel infocard towercard" id="tower-card" data-testid="tower-card" data-tower={id} role="note" aria-label={t('card.label', { name })} onClick={onDismiss}>
      <div class="ic-head">
        <h2><Icon name={id} size={20} /> {name}</h2>
        <span class="ic-cost" data-testid="card-cost"><Icon name="coin" size={14} />{practice ? t('card.free') : t('card.cost', { n: def.cost })}</span>
        <button class="btn round ic-close" data-testid="card-close" aria-label={t('card.close')} title={t('card.close')} onClick={(e) => { e.stopPropagation(); onClose(); }}><Icon name="close" size={16} /></button>
      </div>
      <p class="ic-purpose" data-testid="card-purpose">{t(`card.purpose.${id}`)}</p>
      <ul class="ic-tags">
        <li data-testid="card-family"><Icon name={`family.${def.family}`} size={16} />{t(`family.${def.family}`)}</li>
        {def.element && <li data-testid="card-element"><Icon name={def.element} size={16} />{t(`element.${def.element}`)}</li>}
        {!support && <li data-testid="card-air"><Icon name={def.hitsAir ? 'air' : 'down'} size={16} />{def.hitsAir ? t('card.air') : t('card.ground')}</li>}
        {def.footprint === 2 && <li><Icon name="stop" size={16} />{t('card.size2')}</li>}
      </ul>
      <dl class="ic-facts">
        <dt>{t('card.range')}</dt><dd data-testid="card-range">{t('card.tiles', { n: short(facts.range) })}</dd>
        <dt>{t('card.speed')}</dt><dd data-testid="card-speed">{facts.beam ? t('card.beam') : facts.every ? t('card.every', { n: short(facts.every) }) : t('card.always')}</dd>
        <dt>{t('card.damage')}</dt><dd data-testid="card-damage">{!facts.damage ? t('card.none') : facts.beam ? t('card.perSecond', { a: short(facts.damage[0]), b: short(facts.damage[1]) }) : t('card.perHit', { n: short(facts.damage[0]) })}</dd>
      </dl>
      {support ? (
        <p class="ic-match good" data-testid="card-strong"><span class="ic-k"><Icon name="up" size={15} />{t('card.helps')}</span><span class="role-list"><span class="role-chip">{t('card.helpsWho')}</span></span><span class="ic-why">{t(`card.why.${id}.strong`)}</span></p>
      ) : (
        <>
          <p class="ic-match good" data-testid="card-strong"><span class="ic-k"><Icon name="up" size={15} />{t('card.strong')}</span><Roles roles={match.strong} /><span class="ic-why">{t(`card.why.${id}.strong`)}</span></p>
          <p class="ic-match bad" data-testid="card-weak"><span class="ic-k"><Icon name="down" size={15} />{t('card.weak')}</span><Roles roles={match.weak} /><span class="ic-why">{t(`card.why.${id}.weak`)}</span></p>
        </>
      )}
      {def.water && (
        <p class="ic-water" data-testid="card-water"><span class="ic-k"><Icon name="tide" size={15} />{t('card.water', { name: t(`tower.${id}.water.name`) })}</span><span class="ic-why">{t(`tower.${id}.water.card`)} {t('card.waterRange', { n: short(waterFacts.range) })}</span></p>
      )}
      <div class="ic-powers" data-testid="card-powers">
        <span class="eyebrow">{t('card.powers')}</span>
        <p><Icon name="favour" size={14} /><span><b>{t(`tower.${id}.active.name`)}</b> ({t('panel.active')}). {t(`tower.${id}.active.effect`)}</span></p>
        <p><Icon name="star" size={14} /><span><b>{t(`tower.${id}.alwaysOn.name`)}</b> ({t('panel.alwaysOn')}). {t(`tower.${id}.alwaysOn.effect`)}</span></p>
      </div>
    </div>
  );
}

/** A phone held upright has no room beside a finger: cards asked for on the island dock above the bars instead. */
const upright = (): boolean => window.innerWidth <= 620 && window.innerHeight > window.innerWidth;

/** Who is that, for a boss sent on request: what it resists, what hurts it, and each thing it does with its answer. */
function BossInfo({ id, h, at, pinned }: { id: string; h: S.HudState; at?: Record<string, string>; pinned: boolean }): JSX.Element | null {
  const b = practiceBoss(id);
  // A card asked for with a button, or docked on a phone, goes at the next press anywhere else.
  useEffect(() => {
    if (!pinned && !upright()) return;
    const away = (e: PointerEvent): void => {
      if (!(e.target instanceof Element && e.target.closest('#enemy-card, [data-testid="boss-info"]'))) S.enemyCard.value = null;
    };
    // Esc puts the card away and does nothing else: it is caught on the way down, before the stage hears it.
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      S.enemyCard.value = null;
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); };
  }, [id, pinned]);
  if (!b || !h.practice) return null;
  const f = bossFacts(b, h.practice.toughness);
  const name = t(`boss.${id}.name`);
  return (
    <div class={`panel infocard enemycard bossinfo ${at ? 'at' : 'docked'} ${pinned ? 'pinned' : ''}`} style={at} id="enemy-card" data-testid="enemy-card" data-role={b.kind} data-boss={id} role="note" aria-label={t('card.boss.label', { name })}>
      <div class="ic-head">
        <h2><Icon name={b.kind} size={20} /> {name}</h2>
        <button class="btn round ic-close" data-testid="boss-card-close" aria-label={t('card.boss.close')} title={t('card.boss.close')} onClick={() => { S.enemyCard.value = null; }}><Icon name="close" size={16} /></button>
      </div>
      <ul class="ic-tags">
        <li><Icon name={b.kind} size={16} />{t(`card.boss.kind.${b.kind}`)}</li>
        <li><Icon name="map" size={16} />{t('card.boss.from', { world: t(`world.${b.home}.name`) })}</li>
      </ul>
      <dl class="ic-facts">
        <dt>{t('card.enemy.health')}</dt><dd data-testid="enemy-health">{num(f.health)}</dd>
        <dt>{t('card.enemy.speed')}</dt><dd>{t('card.enemy.tilesPerSecond', { n: short(f.speed) })}</dd>
        <dt>{t('card.enemy.defence')}</dt><dd data-testid="enemy-defence"><Icon name={DEFENCE_ICON[b.def.defence]} size={15} /> {t(`defence.${b.def.defence}`)}</dd>
      </dl>
      <p class="ic-match bad" data-testid="enemy-resists"><span class="ic-k"><Icon name="armour" size={15} />{t('card.enemy.resists')}</span><span class="ic-why">{f.resists.join(t('ui.separator'))}</span></p>
      <p class="ic-match good" data-testid="enemy-hurts"><span class="ic-k"><Icon name="target" size={15} />{t('card.enemy.hurts')}</span><span class="ic-why">{f.hurts || t('card.enemy.nothing')}</span></p>
      <div class="ic-powers" data-testid="boss-abilities">
        <span class="eyebrow">{t('card.boss.does')}</span>
        <ul class="ic-does">{f.abilities.map((a) => <li key={a.type} data-ability={a.type}>{a.line}</li>)}</ul>
        {f.missing.map((a) => <p key={a.type} class="ic-missing" data-testid="boss-missing" data-ability={a.type}><Icon name="home" size={14} /><span><b>{t('card.boss.missing')}.</b> {a.line}</span></p>)}
      </div>
    </div>
  );
}

/** Who is that: the card for a marching enemy, by role, or for a visiting boss. Health follows the toughness in play. */
export function EnemyCard({ h }: { h: S.HudState }): JSX.Element | null {
  const card = S.enemyCard.value;
  if (!card || !h.practice) return null;
  const wide = card.boss ? 330 : 268, tall = card.boss ? 420 : 250;
  // Beside the pointer when it came from the stage, kept inside the window; under the march bar when it came from a button.
  const at = card.x === undefined || card.y === undefined || (card.boss && upright()) ? undefined
    : { left: `${Math.max(8, Math.min(window.innerWidth - wide, card.x + 18))}px`, top: `${Math.max(64, Math.min(window.innerHeight - tall, card.y + 18))}px` };
  if (card.boss) return <BossInfo id={card.boss} h={h} at={at} pinned={!!card.pinned} />;
  if (card.role === 'boss' || card.role === 'miniBoss') return null;
  const role = card.role;
  const def = ENEMIES[role];
  const facts = roleFacts(role);
  const resists = [mulLine(facts.resists), def.controlResist > 0 ? t('card.enemy.control', { n: Math.round(def.controlResist * 100) }) : '', def.flying ? t('card.enemy.airOnly') : ''].filter(Boolean);
  return (
    <div class={`panel infocard enemycard ${at ? 'at' : 'docked'}`} style={at} id="enemy-card" data-testid="enemy-card" data-role={role} role="note" aria-label={t('card.enemy.label', { role: t(`role.${role}`) })}>
      <div class="ic-head"><h2><Icon name={role} size={20} /> {t(`role.${role}`)}</h2></div>
      <p class="ic-purpose">{t(`card.enemy.note.${role}`)}</p>
      <dl class="ic-facts">
        <dt>{t('card.enemy.health')}</dt><dd data-testid="enemy-health">{num(def.health * PRACTICE.toughness[h.practice.toughness])}</dd>
        <dt>{t('card.enemy.speed')}</dt><dd>{t('card.enemy.tilesPerSecond', { n: short(def.speed) })}</dd>
        <dt>{t('card.enemy.defence')}</dt><dd data-testid="enemy-defence"><Icon name={DEFENCE_ICON[def.defence]} size={15} /> {t(`defence.${def.defence}`)}</dd>
      </dl>
      <p class="ic-match bad" data-testid="enemy-resists"><span class="ic-k"><Icon name="armour" size={15} />{t('card.enemy.resists')}</span><span class="ic-why">{resists.length ? resists.join(t('ui.separator')) : t('card.enemy.nothing')}</span></p>
      <p class="ic-match good" data-testid="enemy-hurts"><span class="ic-k"><Icon name="target" size={15} />{t('card.enemy.hurts')}</span><span class="ic-why">{facts.hurts.length ? mulLine(facts.hurts) : t('card.enemy.nothing')}</span></p>
    </div>
  );
}

/** Which boss each of the two buttons sends next: they take the roster in turn unless the picker says otherwise. */
export const bossTurn = signal<Record<BossClass, number>>({ miniBoss: 0, boss: 0 });
const pickerOpen = signal(false);
const BOSS_CLASSES: readonly BossClass[] = ['miniBoss', 'boss'];

/** Send this boss if the road is free, and line up the one after it; otherwise just make it the next to go. */
function sendOrQueue(game: Game, b: PracticeBoss): void {
  const s = game.session;
  if (!s) return;
  const list = practiceBossesOf(b.kind), i = list.indexOf(b);
  const name = t(`boss.${b.id}.name`);
  if (s.practiceBoss || !s.sendBoss(b.id)) {
    bossTurn.value = { ...bossTurn.value, [b.kind]: i };
    S.announce(t('training.announce.bossNext', { name }));
    return;
  }
  bossTurn.value = { ...bossTurn.value, [b.kind]: (i + 1) % list.length };
}

/** The small picker: both classes, every boss by name and home, one press to send (or to line up while the road is taken). */
function BossPicker({ game }: { game: Game }): JSX.Element | null {
  if (!pickerOpen.value || !game.session) return null;
  const close = (): void => { pickerOpen.value = false; };
  const busy = game.session.practiceBoss;
  return (
    <Dialog title={t('training.hud.pickTitle')} onClose={close} testid="boss-picker" class="sheet boss-sheet">
      <p class="note">{busy ? t('training.hud.bossBusy', { name: t(`boss.${busy}.name`) }) : t('training.hud.pickHint')}</p>
      <div class="sheet-body boss-cols">
        {BOSS_CLASSES.map((kind) => {
          const list = practiceBossesOf(kind), next = list[bossTurn.value[kind] % list.length]!;
          return (
            <section key={kind}>
              <h3><Icon name={kind} size={18} /> {t(`training.hud.pickClass.${kind}`)}</h3>
              <ul class="lesson-list">
                {list.map((b) => {
                  const name = t(`boss.${b.id}.name`), world = t(`world.${b.home}.name`);
                  return (
                    <li key={b.id}>
                      <button
                        class={`lesson-row boss-row ${b === next ? 'now' : ''}`} data-testid={`pick-${b.id}`} data-next={b === next ? '1' : '0'}
                        aria-label={busy ? t('training.hud.pickQueue', { name }) : t('training.hud.pickSend', { name, world })}
                        onClick={() => { close(); sendOrQueue(game, b); }}
                      >
                        <span class="lesson-title">{name}<span class="boss-home">{world}</span></span>
                        {b === next && <span class="lesson-state"><Icon name="forward" size={14} />{t('training.hud.pickNext')}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div class="lesson-actions"><button class="btn primary" data-testid="boss-picker-close" data-autofocus onClick={close}><Icon name="check" size={16} />{t('training.list.close')}</button></div>
    </Dialog>
  );
}

/** Top of the screen on a practice stage: who marches, the two boss buttons, and how tough they all are. */
export function MarchBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  // The signals read here can wake this component once more as the stage is being left: nothing to draw by then.
  const s = game.session;
  const p = h.practice;
  if (!p || !s) return null;
  const show = (role: Role | null): void => {
    if (S.enemyCard.value?.pinned) return;
    S.enemyCard.value = role ? { role } : null;
  };
  const busy = s.practiceBoss;
  const lessonBoss = !!game.training.value?.lesson && !!busy;
  return (
    <div class="march-wrap">
      <div class="panel march" data-testid="march-bar">
        <div class="march-group" role="group" aria-label={t('training.hud.march')}>
          <span class="eyebrow">{t('training.hud.march')}</span>
          {ROLE_ORDER.map((role) => {
            const on = p.roles.includes(role);
            return (
              <button
                key={role} class={`btn round role ${on ? 'on' : 'off'}`} aria-pressed={on} data-testid={`role-${role}`} title={t(`role.${role}`)}
                aria-label={t(on ? 'training.hud.roleOn' : 'training.hud.roleOff', { role: t(`role.${role}`) })}
                aria-describedby={S.enemyCard.value?.role === role ? 'enemy-card' : undefined}
                onClick={() => s.toggleRole(role)} onMouseEnter={() => show(role)} onMouseLeave={() => show(null)} onFocus={() => show(role)} onBlur={() => show(null)}
              >
                <Icon name={role} size={20} />
                {/* Off is said by a stroke through the icon as well as by the paler tone. */}
                {!on && <span class="strike" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div class="march-group boss-group" role="group" aria-label={t('training.hud.bosses')}>
          {BOSS_CLASSES.map((kind) => {
            const list = practiceBossesOf(kind), next = list[bossTurn.value[kind] % list.length]!;
            const label = busy ? t('training.hud.bossBusy', { name: t(`boss.${busy}.name`) }) : t(`training.hud.send.${kind}`, { name: t(`boss.${next.id}.name`) });
            return (
              <button
                key={kind} class={`btn round role bossbtn ${busy ? 'busy' : ''}`} data-testid={`send-${kind}`} data-next={next.id} data-busy={busy ? '1' : '0'}
                aria-disabled={!!busy} aria-label={label} title={label}
                onClick={() => { if (busy) S.announce(label); else sendOrQueue(game, next); }}
              >
                <Icon name={kind} size={22} />
                {/* Busy is said by the hourglass on the corner as well as by the paler tone. */}
                {busy && <span class="busy-mark" aria-hidden="true"><Icon name="hourglass" size={11} /></span>}
              </button>
            );
          })}
          <button class="btn round role pick" data-testid="boss-pick" aria-haspopup="dialog" aria-expanded={pickerOpen.value} aria-label={t('training.hud.pick')} title={t('training.hud.pick')} onClick={() => { pickerOpen.value = true; }}>
            <Icon name="down" size={16} />
          </button>
        </div>
        <fieldset class="march-group tough">
          <legend class="eyebrow">{t('training.hud.toughness')}</legend>
          <div class="seg">
            {TOUGHNESS.map((level) => (
              <label key={level} class={p.toughness === level ? 'on' : ''}>
                <input type="radio" name="toughness" value={level} checked={p.toughness === level} data-testid={`toughness-${level}`} onChange={() => s.setToughness(level)} />
                <span>{t(`training.toughness.${level}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {p.roles.length === 0 && !busy && !lessonBoss && <span class="note march-note" role="status" data-testid="march-nobody">{t('training.hud.nobody')}</span>}
      </div>
      {h.boss && (
        <div class={`panel bossbar yardboss ${h.boss.parts ? 'parted' : ''}`} data-testid="bossbar" data-boss={h.boss.id} data-parts={h.boss.parts?.length}>
          <div class="name">
            <span role="img" aria-label={t('ui.hud.bossHp', { name: t(`boss.${h.boss.id}.name`), hp: num(h.boss.hp), max: num(h.boss.max) })}><Icon name={h.boss.kind} size={16} /> {t(`boss.${h.boss.id}.name`)}{h.boss.parts && <i class="parts-note"> {t('ui.hud.bossParts')}</i>}</span>
            <span aria-hidden="true">{num(h.boss.hp)}</span>
            <button
              class="btn round boss-about" data-testid="boss-info" aria-label={t('training.hud.bossInfo', { name: t(`boss.${h.boss.id}.name`) })} title={t('training.hud.bossInfo', { name: t(`boss.${h.boss.id}.name`) })}
              aria-expanded={S.enemyCard.value?.boss === h.boss.id && !!S.enemyCard.value.pinned}
              onClick={() => { const open = S.enemyCard.value; S.enemyCard.value = open?.pinned && open.boss === h.boss!.id ? null : { role: h.boss!.kind, boss: h.boss!.id, pinned: true }; }}
            ><Icon name="info" size={16} /></button>
          </div>
          {h.boss.parts
            ? <div class="tracks">{h.boss.parts.map((part, i) => <div class="track" key={i} data-testid="boss-part"><div class="fill" style={{ width: `${Math.min(1, part.hp / part.max) * 100}%` }} /></div>)}</div>
            : <div class="track"><div class="fill" style={{ width: `${(h.boss.hp / h.boss.max) * 100}%` }} />{h.boss.marks.map((m, i) => <div class="mark" key={i} style={{ left: `${m * 100}%` }} />)}</div>}
        </div>
      )}
      <BossPicker game={game} />
    </div>
  );
}

/**
 * Bottom left on a practice stage, where the Favour bar would be: the yard's own two buttons. One press of Clear
 * map removes every tower and the boss; nothing asks first, because nothing here costs anything.
 */
export function YardPanel({ game, towers }: { game: Game; towers: number }): JSX.Element | null {
  const s = game.session;
  if (!s) return null;
  const done = game.meta.lessonsDone().filter((id) => lessonById(id)).length;
  // Reading the HUD signal keeps the button in step with a boss arriving and leaving.
  const empty = towers === 0 && !S.hud.value?.boss && !s.practiceBoss;
  return (
    <div class="panel yard" data-testid="yard">
      <button class="btn small" data-testid="open-lessons" onClick={() => { lessonListOpen.value = true; }} aria-label={t('training.hud.lessonsCount', { n: done, of: LESSONS.length })}>
        <Icon name="codex" size={16} />{t('training.hud.lessons')} <span class="count" data-testid="lessons-count">{done}/{LESSONS.length}</span>
      </button>
      <button class="btn small" data-testid="clear-all" disabled={empty} onClick={() => s.clearAll()} title={t('training.hud.clearHint')} aria-label={`${t('training.hud.clear')}. ${t('training.hud.clearHint')}`}>
        <Icon name="trash" size={16} />{t('training.hud.clear')}
      </button>
    </div>
  );
}

function stepText(def: LessonDef, part: LessonPartNo, step: LessonStep, have: number, detail: boolean): string {
  const tower = 'tower' in step && step.tower ? t(`tower.${step.tower}.name`) : '';
  switch (step.kind) {
    case 'have':
      if (step.tower && step.tier !== undefined) {
        const up = `tower.${step.tower}.upgrades.${step.tier - 1}`;
        return part === 3 ? t(detail ? 'training.step.grow' : 'training.step.growShort', { n: step.tier, name: t(`${up}.name`), effect: t(`${up}.effect`) }) : t('training.step.tierOf', { tower, n: step.tier, name: t(`${up}.name`) });
      }
      if (step.tower && step.power) return step.power === 'any' ? t('training.step.forkAny') : t('training.step.powerOf', { name: t(`tower.${step.tower}.${step.power}.name`) });
      if (step.tower) return t(step.on ? (step.high ? 'training.step.haveOnHigh' : 'training.step.haveOn') : step.high ? 'training.step.haveHigh' : step.water ? 'training.step.haveWater' : 'training.step.have', { tower });
      if (step.tier !== undefined) return t('training.step.tier', { n: step.tier });
      return t(step.power === 'active' ? 'training.step.powerActive' : step.power ? 'training.step.powerAny' : 'training.step.haveAny');
    case 'near': return step.n ? t('training.step.nearN', { n: step.n, have: Math.min(have, step.n) }) : t('training.step.near');
    case 'status': return t(`training.step.status.${step.status}`);
    case 'down': return step.n === 1 ? t('training.step.down1', { roles: t(`training.plural.${step.role}`) }) : t('training.step.down', { n: step.n, roles: t(`training.plural.${step.role}`), have: Math.min(have, step.n) });
    case 'event': return t(`training.step.event.${step.type === 'fx' || step.type === 'bossAbility' ? (step.s ?? 'fx') : step.type}`);
    case 'dealt': return t(step.at ? 'training.step.dealtAt' : 'training.step.dealt', { tower, n: step.n, have: Math.min(have, step.n) });
    case 'reach': return t('training.step.reach', { n: step.n, have, was: step.was });
    case 'splash': return t('training.step.splash', { n: step.n, have: Math.min(have, step.n) });
    case 'modes': return t('training.step.modes', { n: step.n, have: Math.min(have, step.n) });
    case 'mixed': return t('training.step.mixed');
    case 'window': return t('training.step.window', { n: step.n, have: Math.min(have, step.n) });
    case 'used': return t('training.step.used', { n: step.seconds });
  }
}

function Steps({ def, p }: { def: LessonDef; p: LessonProgress }): JSX.Element {
  const steps = partOf(def, p).steps;
  const first = p.met.indexOf(false);
  return (
    <ul class={`steps ${steps.length > 5 ? 'compact' : ''}`} data-testid="lesson-steps">
      {steps.map((step, i) => (
        <li key={i} class={`${p.met[i] ? 'met' : 'todo'} ${i === first ? 'next' : ''} ${first >= 0 && i > first + 1 ? 'later' : ''}`} data-met={p.met[i] ? '1' : '0'} data-kind={step.kind}>
          <span class="tick" aria-hidden="true">{p.met[i] && <Icon name="check" size={13} />}</span>
          <span>{stepText(def, p.part, step, p.counts[i] ?? 0, i === first)}</span>
          <span class="sr">, {t(p.met[i] ? 'training.step.done' : 'training.step.todo')}</span>
        </li>
      ))}
    </ul>
  );
}

/** Part 3: the numbers that the upgrades move, read off the lesson's tower as it stands (or off its card before it is built). */
function Measure({ game, tower }: { game: Game; tower: TowerId }): JSX.Element {
  const sim = game.session?.sim;
  const tw = sim?.towers.find((o) => o.def === tower);
  const stats = tw?.stats ?? TOWERS[tower].base;
  const value = (key: string): string => {
    const raw = key === 'range' && tw && sim ? sim.towerRange(tw) : (stats[key] ?? 0);
    const unit = MEASURE_UNIT[key];
    return t(`training.measure.${unit ?? 'plain'}`, { n: unit === 'percent' ? Math.round(raw * 100) : short(Math.round(raw * 10) / 10) });
  };
  return (
    <dl class="measure" data-testid="lesson-measure" data-tier={tw?.tier ?? -1} aria-label={t('training.prompt.now')}>
      {GROW_MEASURES[tower].map((key) => <div key={key} data-stat={key}><dt>{t(`training.measure.${key}`)}</dt><dd>{value(key)}</dd></div>)}
    </dl>
  );
}

/**
 * The tour's card: the welcome, or the lesson in hand with why, what to do and how far along it is. It sits to
 * one side and never takes focus or blocks a click; every button on it is optional.
 */
export function LessonPrompt({ game }: { game: Game }): JSX.Element | null {
  const state = game.training.value;
  if (!state) return null;
  const done = game.meta.lessonsDone();
  const stars = game.meta.lessonStars();
  const learned = LESSONS.filter((l) => done.includes(l.id)).length;
  if (state.intro) {
    return (
      <div class="panel lesson intro" data-testid="training-intro" role="region" aria-label={t('training.intro.title')}>
        <h2>{t('training.intro.title')}</h2>
        <p>{t('training.intro.body')}</p>
        <p class="note">{t('training.intro.hint')}</p>
        <div class="lesson-actions">
          <button class="btn small primary" data-testid="tour-start" onClick={() => game.startLesson(game.nextLessonId())}>
            <Icon name="play" size={16} />{t(learned === 0 ? 'training.intro.tour' : learned >= LESSONS.length ? 'training.intro.again' : 'training.intro.resume')}
          </button>
          <button class="btn small" data-testid="tour-free" onClick={() => game.freePlay()}>{t('training.intro.free')}</button>
        </div>
      </div>
    );
  }
  const p = state.lesson;
  const def = p ? lessonById(p.id) : undefined;
  const s = game.session;
  if (!p || !def || !s) return null;
  const index = LESSONS.indexOf(def);
  const allDone = learned >= LESSONS.length;
  const parts = lessonParts(def);
  const partDone = (n: LessonPartNo): boolean => (n === 1 ? done.includes(def.id) : stars.includes(starKey(def.id, n)));
  const title = t(`training.lesson.${def.id}.title`);
  const steps = partOf(def, p).steps;
  const first = p.met.indexOf(false);
  const atFork = p.part === 3 && !!def.tower && first >= 0 && steps[first]!.kind === 'have' && (steps[first] as { power?: string }).power === 'any';
  const more = p.part === 1 ? t(`training.lesson.${def.id}.more`) : '';
  const aim = p.part === 3 && def.tower ? t(`training.grow.aim.${def.tower}`, { modes: TARGETING.map((m) => t(`targeting.${m}`)).join(', ') }) : '';
  const following = parts.find((n) => n > p.part);
  const power = def.tower ? s.sim.towers.find((o) => o.def === def.tower && o.power)?.power : undefined;
  return (
    <div class={`panel lesson ${p.done ? 'done' : ''} ${first !== 0 ? 'underway' : ''}`} data-testid="lesson" data-lesson={def.id} data-part={p.part} data-done={p.done ? '1' : '0'} role="region" aria-label={parts.length > 1 ? `${title}. ${t(`training.part.${p.part}`)}` : title}>
      <div class="lesson-head">
        <span class="eyebrow">{t('training.prompt.label', { n: index + 1, of: LESSONS.length })}</span>
        {p.done && <span class="learned" data-testid="lesson-learned"><Icon name="check" size={14} />{t(p.part === 1 ? 'training.prompt.done' : 'training.prompt.starred')}</span>}
        {/* Always there, never in the way: every lesson, and the way out of the tour. */}
        <span class="lesson-util">
          <button class="btn round" data-testid="lesson-list" aria-label={t('training.prompt.list')} title={t('training.prompt.list')} onClick={() => { lessonListOpen.value = true; }}><Icon name="codex" size={16} /></button>
          <button class="btn round" data-testid="lesson-stop" aria-label={t('training.prompt.stop')} title={t('training.prompt.stop')} onClick={() => game.freePlay()}><Icon name="close" size={16} /></button>
        </span>
      </div>
      <h2>{def.tower ? <Icon name={def.tower} size={20} /> : def.boss ? <Icon name={practiceBoss(def.boss)?.kind ?? 'boss'} size={20} /> : null} {title}</h2>
      {parts.length > 1 && (
        <div class="part-tabs" role="group" aria-label={t('training.prompt.parts')} data-testid="lesson-parts">
          {parts.map((n) => {
            const state = n === p.part ? 'now' : partDone(n) ? 'done' : 'todo';
            return (
              <button
                key={n} class={`part-tab ${n === p.part ? 'now' : ''} ${partDone(n) ? 'done' : ''}`} data-testid={`part-${n}`} data-done={partDone(n) ? '1' : '0'} aria-current={n === p.part ? 'step' : undefined}
                aria-label={t('training.prompt.partGo', { n, name: t(`training.part.${n}`), state: t(`training.prompt.partState.${partDone(n) && n === p.part ? 'done' : state}`) })}
                onClick={() => { if (n !== p.part) game.startLesson(def.id, n); }}
              >
                <span class="part-n" aria-hidden="true">{partDone(n) ? <Icon name="check" size={12} /> : n}</span>
                <span class="part-name">{t(`training.part.${n}`)}</span>
              </button>
            );
          })}
        </div>
      )}
      <p class="why" data-testid="lesson-why">{game.lessonWhy(def, p.part)}</p>
      {more && !more.startsWith('training.') && !p.done && <p class="note more" data-testid="lesson-more">{more}</p>}
      {def.id === 'team' && s.hasGroupCommand && <p class="note more" data-testid="lesson-group">{t('training.lesson.team.group')}</p>}
      {p.part === 3 && def.tower && <Measure game={game} tower={def.tower} />}
      <Steps def={def} p={p} />
      {atFork && def.tower && (
        <div class="fork-lines" data-testid="lesson-fork" role="note" aria-label={t('training.prompt.fork')}>
          {(['active', 'alwaysOn'] as const).map((choice) => (
            <p key={choice} class={state.tried === choice ? 'tried' : ''} data-choice={choice}>
              <Icon name={choice === 'active' ? 'favour' : 'star'} size={14} />
              <span>{t(`training.grow.${choice}`, { name: t(`tower.${def.tower}.${choice}.name`), effect: t(`tower.${def.tower}.${choice}.effect`) })}{state.tried === choice && <i> {t('training.prompt.tried')}</i>}</span>
            </p>
          ))}
        </div>
      )}
      {aim && !aim.startsWith('training.') && !p.done && first > 5 && <p class="note more" data-testid="lesson-aim">{aim}</p>}
      {p.done && allDone && <p class="note">{t('training.prompt.allDone')}</p>}
      <div class="lesson-actions">
        {p.done && p.part === 3 && power && (
          <button class="btn small" data-testid="lesson-other" title={t('training.prompt.otherHint')} onClick={() => game.tryOther()}>
            <Icon name="restart" size={16} />{t('training.prompt.other')}
          </button>
        )}
        {p.done && following && <button class="btn small" data-testid="lesson-next-part" onClick={() => game.startLesson(def.id, following)}><Icon name="down" size={16} />{t('training.prompt.nextPart', { n: following, name: t(`training.part.${following}`) })}</button>}
        {p.done && !allDone && <button class="btn small primary" data-testid="lesson-next" onClick={() => game.startLesson(game.nextLessonId())}><Icon name="forward" size={16} />{t('training.prompt.next')}</button>}
      </div>
    </div>
  );
}

/** Every lesson, by section, to jump to in any order; a tower's three parts are three small marks beside it. */
export function LessonList({ game }: { game: Game }): JSX.Element | null {
  if (!lessonListOpen.value || !game.training.value) return null;
  const done = game.meta.lessonsDone();
  const stars = game.meta.lessonStars();
  const inHand = game.training.value.lesson;
  const now = inHand?.id ?? null;
  const close = (): void => { lessonListOpen.value = false; };
  const section = (kind: LessonSection): JSX.Element => (
    <section key={kind} data-testid={`lesson-section-${kind}`}>
      <h3>{t(`training.list.${kind}`)}</h3>
      {kind === 'tower' && <p class="note parts-key" data-testid="parts-key">{LESSON_PARTS.map((n) => `${n} ${t(`training.part.${n}`)}`).join(t('ui.separator'))}</p>}
      <ul class="lesson-list">
        {LESSONS.filter((l) => l.section === kind).map((l) => {
          const learned = done.includes(l.id);
          const title = t(`training.lesson.${l.id}.title`);
          const status = l.id === now ? t('training.list.inHand') : learned ? t('training.list.learned') : t('training.list.notYet');
          const parts = lessonParts(l);
          return (
            <li key={l.id} class={parts.length > 1 ? 'with-parts' : ''}>
              <button
                class={`lesson-row ${learned ? 'learned' : ''} ${l.id === now ? 'now' : ''}`} data-testid={`lesson-row-${l.id}`} data-learned={learned ? '1' : '0'}
                aria-label={`${t('training.list.start', { name: title })}. ${status}`} onClick={() => { close(); game.startLesson(l.id); }}
              >
                <span class="num" aria-hidden="true">{LESSONS.indexOf(l) + 1}</span>
                <Icon name={l.tower ?? (l.boss ? (practiceBoss(l.boss)?.kind ?? 'boss') : 'star')} size={20} />
                <span class="lesson-title">{title}</span>
                {parts.length === 1 && <span class="lesson-state"><Icon name={learned ? 'check' : l.id === now ? 'play' : 'minus'} size={14} />{status}</span>}
              </button>
              {parts.length > 1 && (
                <span class="part-marks" role="group" aria-label={t('training.list.partsOf', { name: title })}>
                  {parts.map((n) => {
                    const got = n === 1 ? learned : stars.includes(starKey(l.id, n));
                    const here = l.id === now && inHand?.part === n;
                    return (
                      <button
                        key={n} class={`part-mark ${got ? 'done' : ''} ${here ? 'now' : ''}`} data-testid={`lesson-part-${l.id}-${n}`} data-done={got ? '1' : '0'} title={t(`training.part.${n}`)}
                        aria-label={t('training.prompt.partGo', { n, name: t(`training.part.${n}`), state: t(`training.prompt.partState.${got ? 'done' : here ? 'now' : 'todo'}`) })}
                        onClick={() => { close(); game.startLesson(l.id, n); }}
                      >
                        <span aria-hidden="true">{n}</span>{got && <Icon name="check" size={12} />}
                      </button>
                    );
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
  const extra = STAR_KEYS.filter((k) => stars.includes(k)).length;
  return (
    <Dialog title={t('training.list.title')} onClose={close} testid="lesson-dialog" class="sheet lessons-sheet">
      <p class="note">{t('training.list.hint')}</p>
      <p class="note list-count" data-testid="lesson-totals">{t('training.list.totals', { n: LESSONS.filter((l) => done.includes(l.id)).length, of: LESSONS.length, stars: extra, ofStars: STAR_KEYS.length })}</p>
      <div class="sheet-body">{LESSON_SECTIONS.map(section)}</div>
      <div class="lesson-actions">
        <button class="btn" data-testid="lessons-free" onClick={() => { close(); game.freePlay(); S.announce(t('training.announce.free')); }}>{t('training.list.free')}</button>
        <button class="btn primary" data-testid="lessons-close" data-autofocus onClick={close}><Icon name="check" size={16} />{t('training.list.close')}</button>
      </div>
    </Dialog>
  );
}

/** The tile a lesson suggests, outlined over the stage with a labelled marker: a dashed line, an arrow and a word. */
export function TileHintMark(): JSX.Element | null {
  const h = S.tileHint.value;
  const zone = S.tileZone.value;
  if (!h && !zone) return null;
  return (
    <>
      {zone && (
        <div class="tilehint tilezone" data-testid="tile-zone" data-label={zone.label} data-tiles={zone.polys.length}>
          <svg aria-hidden="true">{zone.polys.map((points, i) => <polygon key={i} class="zone" points={points} />)}</svg>
          <span class="zone-word" style={{ left: `${zone.lx}px`, top: `${zone.ly}px` }} role="note">{t(`training.zone.${zone.label}`)}</span>
        </div>
      )}
      {h && (
        <div class="tilehint" data-testid="tile-hint" data-x={h.x} data-z={h.z} data-tower={h.tower}>
          <svg aria-hidden="true"><polygon class="edge" points={h.points} /><polygon class="line" points={h.points} /></svg>
          <span class="here" style={{ left: `${h.lx}px`, top: `${h.ly}px` }} role="note" aria-label={t('training.prompt.hereFor', { tower: t(`tower.${h.tower}.name`) })}>
            <Icon name={h.tower} size={14} />{t('training.prompt.here')}<Icon name="down" size={13} />
          </span>
        </div>
      )}
    </>
  );
}

/** The way in, on the title and on the world map. Deliberately not an island card: it is not one of the seven. */
export function TrainingEntry({ game, wide = false }: { game: Game; wide?: boolean }): JSX.Element {
  const done = game.meta.lessonsDone().filter((id) => lessonById(id)).length;
  const progress = t('training.entry.progress', { n: done, of: LESSONS.length });
  if (!wide) {
    return (
      <button class="btn" data-testid="title-training" onClick={() => game.startTraining()} aria-label={t('training.entry.open', { progress })}>
        <Icon name="target" size={16} />{t('training.entry.title')}
      </button>
    );
  }
  return (
    <button class="panel training-entry" data-testid="map-training" onClick={() => game.startTraining()} aria-label={t('training.entry.open', { progress })}>
      <span class="te-icon"><Icon name="target" size={28} /></span>
      <span class="te-text"><b>{t('training.entry.title')}</b><span class="note">{t('training.entry.sub')}</span></span>
      <span class="te-progress note" data-testid="map-training-progress">{progress}</span>
      <Icon name="forward" size={18} />
    </button>
  );
}

/** "New here?": made once, on the map, to a profile that has not cleared anything. Either answer ends it. */
export function TrainingOffer({ game }: { game: Game }): JSX.Element | null {
  // Reading the profile signal keeps this in step with the answer.
  void game.meta.profile.value;
  if (!game.meta.trainingOfferDue()) return null;
  return (
    <section class="panel training-offer" data-testid="training-offer" role="region" aria-label={t('training.offer.title')}>
      <span class="te-icon"><Icon name="target" size={24} /></span>
      <div class="te-text"><b>{t('training.offer.title')}</b><span>{t('training.offer.body')}</span></div>
      <div class="offer-actions">
        <button class="btn primary" data-testid="offer-play" onClick={() => game.startTraining()}><Icon name="play" size={16} />{t('training.offer.play')}</button>
        <button class="btn" data-testid="offer-later" onClick={() => game.meta.answerTrainingOffer()}>{t('training.offer.later')}</button>
      </div>
    </section>
  );
}
