import type { JSX } from 'preact';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { ECONOMY } from '../data/economy';
import { ENEMIES, ROLE_ORDER } from '../data/enemies';
import { LESSONS, lessonById, type LessonDef, type LessonStep } from '../data/lessons';
import { TOWER_MATCHUPS, roleFacts, towerFacts } from '../data/matchups';
import { PRACTICE } from '../data/practice';
import { TOWERS } from '../data/towers';
import { TOUGHNESS, type Role, type TowerId } from '../data/types';
import { t } from '../i18n/en';
import type { LessonProgress } from '../meta';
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
      <div class="ic-powers" data-testid="card-powers">
        <span class="eyebrow">{t('card.powers')}</span>
        <p><Icon name="favour" size={14} /><span><b>{t(`tower.${id}.active.name`)}</b> ({t('panel.active')}). {t(`tower.${id}.active.effect`)}</span></p>
        <p><Icon name="star" size={14} /><span><b>{t(`tower.${id}.alwaysOn.name`)}</b> ({t('panel.alwaysOn')}). {t(`tower.${id}.alwaysOn.effect`)}</span></p>
      </div>
    </div>
  );
}

/** Who is that: the card for a marching enemy, by role. Health follows the toughness in play. */
export function EnemyCard({ h }: { h: S.HudState }): JSX.Element | null {
  const card = S.enemyCard.value;
  if (!card || !h.practice) return null;
  const role = card.role;
  const def = ENEMIES[role];
  const facts = roleFacts(role);
  const line = (rows: { family: string; mul: number }[]): string => rows.map((r) => t('card.enemy.mul', { family: t(`family.${r.family}`), n: short(r.mul) })).join(t('ui.separator'));
  const resists = [line(facts.resists), def.controlResist > 0 ? t('card.enemy.control', { n: Math.round(def.controlResist * 100) }) : '', def.flying ? t('card.enemy.airOnly') : ''].filter(Boolean);
  // Beside the pointer when it came from the stage, kept inside the window; under the march bar when it came from a toggle.
  const at = card.x === undefined || card.y === undefined ? undefined : { left: `${Math.max(8, Math.min(window.innerWidth - 268, card.x + 18))}px`, top: `${Math.max(64, Math.min(window.innerHeight - 250, card.y + 18))}px` };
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
      <p class="ic-match good" data-testid="enemy-hurts"><span class="ic-k"><Icon name="target" size={15} />{t('card.enemy.hurts')}</span><span class="ic-why">{facts.hurts.length ? line(facts.hurts) : t('card.enemy.nothing')}</span></p>
    </div>
  );
}

/** Top of the screen on a practice stage: who marches, and how tough they are. */
export function MarchBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const p = h.practice;
  if (!p) return null;
  const show = (role: Role | null): void => {
    S.enemyCard.value = role ? { role } : null;
  };
  return (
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
      {p.roles.length === 0 && <span class="note march-note" role="status" data-testid="march-nobody">{t('training.hud.nobody')}</span>}
    </div>
  );
}

/**
 * Bottom left on a practice stage, where the Favour bar would be: the yard's own buttons. The tower count comes in
 * as a prop: a component here only draws again when a prop or a signal it read has changed.
 */
export function YardPanel({ game, towers }: { game: Game; towers: number }): JSX.Element {
  const s = game.session!;
  const done = game.meta.lessonsDone().filter((id) => lessonById(id)).length;
  return (
    <div class="panel yard" data-testid="yard">
      <button class="btn small" data-testid="open-lessons" onClick={() => { lessonListOpen.value = true; }} aria-label={t('training.hud.lessonsCount', { n: done, of: LESSONS.length })}>
        <Icon name="codex" size={16} />{t('training.hud.lessons')} <span class="count" data-testid="lessons-count">{done}/{LESSONS.length}</span>
      </button>
      <button class="btn small" data-testid="clear-all" disabled={towers === 0} onClick={() => s.clearAll()} title={t('training.hud.clearHint')} aria-label={`${t('training.hud.clear')}. ${t('training.hud.clearHint')}`}>
        <Icon name="trash" size={16} />{t('training.hud.clear')}
      </button>
    </div>
  );
}

function stepText(step: LessonStep, have: number): string {
  switch (step.kind) {
    case 'have':
      if (step.tower) return t(step.high ? 'training.step.haveHigh' : step.water ? 'training.step.haveWater' : 'training.step.have', { tower: t(`tower.${step.tower}.name`) });
      if (step.tier !== undefined) return t('training.step.tier', { n: step.tier });
      return t(step.power === 'active' ? 'training.step.powerActive' : step.power ? 'training.step.powerAny' : 'training.step.haveAny');
    case 'near': return t('training.step.near');
    case 'status': return t(`training.step.status.${step.status}`);
    case 'down': return step.n === 1 ? t('training.step.down1', { roles: t(`training.plural.${step.role}`) }) : t('training.step.down', { n: step.n, roles: t(`training.plural.${step.role}`), have: Math.min(have, step.n) });
    case 'event': return t(`training.step.event.${step.type === 'fx' ? (step.s ?? 'fx') : step.type}`);
  }
}

function Steps({ def, p }: { def: LessonDef; p: LessonProgress }): JSX.Element {
  return (
    <ul class="steps" data-testid="lesson-steps">
      {def.steps.map((step, i) => (
        <li key={i} class={p.met[i] ? 'met' : 'todo'} data-met={p.met[i] ? '1' : '0'}>
          <span class="tick" aria-hidden="true">{p.met[i] && <Icon name="check" size={13} />}</span>
          <span>{stepText(step, p.counts[i] ?? 0)}</span>
          <span class="sr">, {t(p.met[i] ? 'training.step.done' : 'training.step.todo')}</span>
        </li>
      ))}
    </ul>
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
  if (!p || !def) return null;
  const index = LESSONS.indexOf(def);
  const allDone = learned >= LESSONS.length;
  return (
    <div class={`panel lesson ${p.done ? 'done' : ''}`} data-testid="lesson" data-lesson={def.id} data-done={p.done ? '1' : '0'} role="region" aria-label={t(`training.lesson.${def.id}.title`)}>
      <div class="lesson-head">
        <span class="eyebrow">{t('training.prompt.label', { n: index + 1, of: LESSONS.length })}</span>
        {p.done && <span class="learned" data-testid="lesson-learned"><Icon name="check" size={14} />{t('training.prompt.done')}</span>}
      </div>
      <h2>{def.tower && <Icon name={def.tower} size={20} />} {t(`training.lesson.${def.id}.title`)}</h2>
      <p class="why" data-testid="lesson-why">{t(`training.lesson.${def.id}.why`, { n: Math.round(ECONOMY.highGroundRange * 100) })}</p>
      <Steps def={def} p={p} />
      {p.done && allDone && <p class="note">{t('training.prompt.allDone')}</p>}
      <div class="lesson-actions">
        {p.done && !allDone && <button class="btn small primary" data-testid="lesson-next" onClick={() => game.startLesson(game.nextLessonId())}><Icon name="forward" size={16} />{t('training.prompt.next')}</button>}
        <button class="btn small" data-testid="lesson-list" onClick={() => { lessonListOpen.value = true; }}><Icon name="codex" size={16} />{t('training.prompt.list')}</button>
        <button class="btn small" data-testid="lesson-stop" onClick={() => game.freePlay()}><Icon name="close" size={16} />{t('training.prompt.stop')}</button>
      </div>
    </div>
  );
}

/** Every lesson, to jump to in any order. */
export function LessonList({ game }: { game: Game }): JSX.Element | null {
  if (!lessonListOpen.value || !game.training.value) return null;
  const done = game.meta.lessonsDone();
  const now = game.training.value.lesson?.id ?? null;
  const close = (): void => { lessonListOpen.value = false; };
  const group = (kind: LessonDef['group']): JSX.Element => (
    <section>
      <h3>{t(`training.list.${kind}`)}</h3>
      <ul class="lesson-list">
        {LESSONS.filter((l) => l.group === kind).map((l) => {
          const learned = done.includes(l.id);
          const title = t(`training.lesson.${l.id}.title`);
          const status = l.id === now ? t('training.list.inHand') : learned ? t('training.list.learned') : t('training.list.notYet');
          return (
            <li key={l.id}>
              <button
                class={`lesson-row ${learned ? 'learned' : ''} ${l.id === now ? 'now' : ''}`} data-testid={`lesson-row-${l.id}`} data-learned={learned ? '1' : '0'}
                aria-label={`${t('training.list.start', { name: title })}. ${status}`} onClick={() => { close(); game.startLesson(l.id); }}
              >
                <span class="num" aria-hidden="true">{LESSONS.indexOf(l) + 1}</span>
                <Icon name={l.tower ?? 'star'} size={20} />
                <span class="lesson-title">{title}</span>
                <span class="lesson-state"><Icon name={learned ? 'check' : l.id === now ? 'play' : 'minus'} size={14} />{status}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
  return (
    <Dialog title={t('training.list.title')} onClose={close} testid="lesson-dialog" class="sheet lessons-sheet">
      <p class="note">{t('training.list.hint')}</p>
      <div class="sheet-body">{group('tower')}{group('together')}</div>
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
  if (!h) return null;
  const name = t(`tower.${h.tower}.name`);
  return (
    <div class="tilehint" data-testid="tile-hint" data-x={h.x} data-z={h.z} data-tower={h.tower}>
      <svg aria-hidden="true"><polygon class="edge" points={h.points} /><polygon class="line" points={h.points} /></svg>
      <span class="here" style={{ left: `${h.lx}px`, top: `${h.ly}px` }} role="note" aria-label={t('training.prompt.hereFor', { tower: name })}>
        <Icon name={h.tower} size={14} />{t('training.prompt.here')}<Icon name="down" size={13} />
      </span>
    </div>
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
