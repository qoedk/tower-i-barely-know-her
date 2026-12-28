import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { playWorld } from '../data/bonus';
import type { DifficultyId, Element, PlayId, WorldId } from '../data/types';
import { WORLD_IDS } from '../data/types';
import { WORLDS } from '../data/worlds';
import type { Meta } from '../meta';
import { t } from '../i18n/en';
import { Icon } from './icons';

export const num = (n: number): string => Math.round(n).toLocaleString('en-GB');

/** A string that may not exist yet (a world still being built): fall back to a second key. */
export function tOr(key: string, fallback: string, vars?: Record<string, string | number>): string {
  const s = t(key, vars);
  return s === key ? t(fallback, vars) : s;
}
/** A string some worlds have and others may not: null when it is missing. */
export function tMaybe(key: string, vars?: Record<string, string | number>): string | null {
  const s = t(key, vars);
  return s === key ? null : s;
}
export const worldName = (id: PlayId): string => tOr(`world.${id}.name`, `ui.world.${id}.name`);
export const worldTitle = (id: PlayId): string => tOr(`world.${id}.title`, `ui.world.${id}.title`);
export const profileName = (name: string | undefined | null): string => (name && name.trim() ? name : t('save.unnamed'));

/** The most recently opened world that is built: its sky and island sit behind the menus. */
export function latestWorld(meta: Meta): WorldId {
  let best: WorldId = 'greece';
  for (const id of WORLD_IDS) if (WORLDS[id] && meta.worldUnlocked(id)) best = id;
  return best;
}

export function skyStyle(world: PlayId): { background: string } {
  const sky = playWorld(world)?.palette.sky ?? ['#2E7F9F', '#9CC9D6', '#F4EFE6'];
  return { background: `linear-gradient(${sky.join(',')})` };
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Move keyboard focus into a freshly shown screen, so Tab starts from somewhere sensible. */
export function useAutoFocus<T extends HTMLElement>(): { current: T | null } {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus({ preventScroll: true });
  }, []);
  return ref;
}

/** A full-screen menu page: sky behind, a header with Back and a heading, and a scrolling body. Esc goes back. */
export function Page(props: { title: string; world: PlayId; onBack?: () => void; backLabel?: string; testid: string; aside?: ComponentChildren; children: ComponentChildren; wide?: boolean }): JSX.Element {
  const ref = useAutoFocus<HTMLDivElement>();
  // Listened for on the window: after Tab has run off the end of the page the focus rests on the document
  // itself, and Esc must still lead back from there. A dialog open over the page keeps Esc for itself.
  // Install alongside autofocus so Escape works before the first paint.
  const back = props.onBack;
  useLayoutEffect(() => {
    if (!back) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.overlay')) return;
      e.preventDefault();
      back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);
  return (
    <div class="page" style={skyStyle(props.world)} data-testid={props.testid} ref={ref}>
      <header class="page-head">
        {props.onBack && (
          <button class="btn round" data-testid="back" onClick={props.onBack} aria-label={props.backLabel ?? t('ui.back')} title={props.backLabel ?? t('ui.back')}><Icon name="back" /></button>
        )}
        <h1 class="page-title">{props.title}</h1>
        <div class="page-aside">{props.aside}</div>
      </header>
      <main class={`page-body ${props.wide ? 'wide' : ''}`}>{props.children}</main>
    </div>
  );
}

/**
 * A card over the screen. Focus moves in and (unless `modal` is false) is held there, Esc closes, and focus
 * returns to whatever opened it. A non-modal card leaves the stage beneath it clickable.
 * Key presses stop here so the stage's own hotkeys never fire from inside a dialog.
 */
export function Dialog(props: { title: string; onClose?: () => void; testid?: string; children: ComponentChildren; class?: string; modal?: boolean; attrs?: Record<string, string> }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const modal = props.modal !== false;
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current;
    (el?.querySelector<HTMLElement>('[data-autofocus]') ?? el?.querySelector<HTMLElement>(FOCUSABLE) ?? el)?.focus({ preventScroll: true });
    return () => { if (before && document.contains(before)) before.focus({ preventScroll: true }); };
  }, []);
  const onKey = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key === 'Escape' && props.onClose) { e.preventDefault(); props.onClose(); return; }
    if (e.key !== 'Tab' || !ref.current || !modal) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    const first = items[0], last = items[items.length - 1];
    if (!first || !last) { e.preventDefault(); return; }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <div class={`overlay ${modal ? '' : 'clear'}`} onClick={(e) => { if (e.target === e.currentTarget) props.onClose?.(); }}>
      <div class={`panel card ${props.class ?? ''}`} role="dialog" aria-modal={modal} aria-label={props.title} data-testid={props.testid} ref={ref} tabIndex={-1} onKeyDown={onKey} {...props.attrs}>
        <h2>{props.title}</h2>
        {props.children}
      </div>
    </div>
  );
}

/** Stars as shapes as well as tone: earned ones are filled, the rest are outlines. */
export function Stars({ n, of = 3, size = 18, label }: { n: number; of?: number; size?: number; label?: string }): JSX.Element {
  return (
    <span class="stars" role="img" aria-label={label ?? t('ui.results.stars', { n })}>
      {Array.from({ length: of }, (_, i) => <span key={i} class={i < n ? 'on' : 'off'}><Icon name="star" size={size} /></span>)}
    </span>
  );
}

export function Toggle(props: { label: string; note?: string; checked: boolean; onChange: (on: boolean) => void; testid?: string }): JSX.Element {
  return (
    <div class="row-set">
      <div class="row-text"><span class="row-label">{props.label}</span>{props.note && <span class="note">{props.note}</span>}</div>
      <button class={`switch ${props.checked ? 'on' : ''}`} role="switch" aria-checked={props.checked} aria-label={props.label} data-testid={props.testid} onClick={() => props.onChange(!props.checked)}>
        <span class="knob" /><span class="switch-text" aria-hidden="true">{props.checked ? t('ui.on') : t('ui.off')}</span>
      </button>
    </div>
  );
}

export function Slider(props: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void; testid?: string }): JSX.Element {
  return (
    <label class="row-set">
      <span class="row-text"><span class="row-label">{props.label}</span></span>
      <span class="slider">
        <input type="range" min={props.min} max={props.max} step={props.step} value={props.value} data-testid={props.testid} aria-valuetext={props.show} onInput={(e) => props.onChange(Number((e.target as HTMLInputElement).value))} />
        <output>{props.show}</output>
      </span>
    </label>
  );
}

/** A small set of exclusive choices as native radio buttons, so arrow keys work without any help. */
export function Choice<T extends string>(props: { label: string; note?: string; name: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }): JSX.Element {
  return (
    <fieldset class="row-set choice">
      <legend class="row-text"><span class="row-label">{props.label}</span>{props.note && <span class="note">{props.note}</span>}</legend>
      <div class="seg">
        {props.options.map((o) => (
          <label key={o.id} class={props.value === o.id ? 'on' : ''}>
            <input type="radio" name={props.name} value={o.id} checked={props.value === o.id} data-testid={`${props.name}-${o.id}`} onChange={() => props.onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What a world shrugs off and fears (§6.7), with an arrow and a word for each so colour is never the only cue. */
export function Affinities({ world }: { world: PlayId }): JSX.Element {
  const w = playWorld(world);
  if (!w || (!w.shrugsOff && !w.fears)) return <p class="note">{t('ui.briefing.noAffinity')}</p>;
  const row = (kind: 'fears' | 'shrugsOff', el: Element): JSX.Element => (
    <li class={kind === 'fears' ? 'good' : 'bad'}>
      <Icon name={kind === 'fears' ? 'up' : 'down'} size={16} /><Icon name={el} size={20} />
      <span><b>{t(`ui.briefing.${kind}`)} {t(`element.${el}`)}</b><span class="note">{t(kind === 'fears' ? 'ui.briefing.fearsNote' : 'ui.briefing.shrugsNote', { element: t(`element.${el}`) })}</span></span>
    </li>
  );
  return <ul class="affinities">{w.fears && row('fears', w.fears)}{w.shrugsOff && row('shrugsOff', w.shrugsOff)}</ul>;
}

export const DIFFICULTY_ICON: Record<DifficultyId, string> = { superEasy: 'sandbox', easy: 'leaf', medium: 'lives', hard: 'armour' };
