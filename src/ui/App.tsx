import { Component, render, type ComponentChildren, type JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { audio } from '../audio';
import { t } from '../i18n/en';
import { Hud } from './Hud';
import { DrivePanel } from './drive/Panel';
import { Dialog } from './common';
import { Icon } from './icons';
import { go, returnTo } from './nav';
import { Achievements, Credits } from './screens/Achievements';
import { Briefing } from './screens/Briefing';
import { Codex } from './screens/Codex';
import { Profiles } from './screens/Profiles';
import { Results } from './screens/Results';
import { Settings } from './screens/Settings';
import { Shop } from './screens/Shop';
import { Title } from './screens/Title';
import { WorldMap } from './screens/WorldMap';

/** Calm error screen with a "copy details" button (§18.5). */
class Boundary extends Component<{ children: ComponentChildren }, { error: string | null }> {
  override state = { error: null as string | null };
  override componentDidCatch(e: unknown): void {
    this.setState({ error: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) });
  }
  render(): ComponentChildren {
    if (!this.state.error) return this.props.children;
    return <ErrorScreen details={this.state.error} />;
  }
}

function ErrorScreen({ details, message }: { details?: string; message?: string }): JSX.Element {
  return (
    <div class="error" role="alert">
      <div class="panel card">
        <h2>{t('error.title')}</h2>
        <p>{message ?? ''}</p>
        {details && <button class="btn" onClick={() => void navigator.clipboard?.writeText(details)}>{t('error.copy')}</button>}
        <button class="btn primary" onClick={() => location.reload()}>{t('error.reload')}</button>
      </div>
    </div>
  );
}

function Loading(): JSX.Element {
  return (
    <div class="title loading" data-testid="loading" role="status">
      <h1>{t('title')}</h1>
      <p class="tagline">{t('ui.loading')}</p>
    </div>
  );
}

/** Things the save layer wants the player to know (a restored save, an import). Each stays until dismissed. */
function Notices({ game }: { game: Game }): JSX.Element | null {
  const list = game.meta.notices.value;
  if (!list.length) return null;
  return (
    <div class="notices" role="region" aria-label={t('ui.notice.label')} aria-live="polite">
      {list.map((n) => (
        <div key={n.id} class="panel notice" data-testid="notice">
          <Icon name="info" size={18} /><span>{t(n.key, n.vars)}</span>
          <button class="btn small" onClick={() => game.meta.dismissNotice(n.id)}>{t('ui.dismiss')}</button>
        </div>
      ))}
    </div>
  );
}

/** Settings that restyle the whole interface live on the root element, where the stylesheet can see them. */
function useRootSettings(): void {
  const s = S.settings.value;
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--scale', String(Math.min(1.3, Math.max(0.9, s.textSize))));
    root.dataset.reduced = s.reducedMotion ? '1' : '0';
    root.dataset.cb = s.colourBlind ? '1' : '0';
  }, [s.textSize, s.reducedMotion, s.colourBlind]);
}

/** Quiet interface feedback: one click sound for anything pressed in a menu. Stage actions have their own. */
function useUiSounds(): void {
  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      const el = (e.target as HTMLElement | null)?.closest?.('button, [role="tab"], input[type="radio"], input[type="checkbox"]');
      if (!el || (el as HTMLButtonElement).disabled || el.closest('.towerbar, .tpanel, .dev, .soundtest, .boosts')) return;
      audio.ui(el.getAttribute('aria-disabled') === 'true' ? 'invalid' : 'click');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}

function Screen({ game }: { game: Game }): JSX.Element | null {
  switch (S.screen.value) {
    case 'loading': return <Loading />;
    case 'stage': return <Hud game={game} results={(r) => <Results game={game} r={r} />} />;
    case 'profiles': return <Profiles game={game} />;
    case 'map': return <WorldMap game={game} />;
    case 'briefing': return <Briefing game={game} />;
    case 'shop': return <Shop game={game} />;
    case 'codex': return <Codex game={game} />;
    case 'achievements': return <Achievements game={game} />;
    case 'settings': return <Settings game={game} />;
    case 'credits': return <Credits game={game} onBack={() => go(returnTo.value)} />;
    default: return <Title game={game} />;
  }
}

function Root({ game, webgl }: { game: Game; webgl: boolean }): JSX.Element {
  useRootSettings();
  useUiSounds();
  if (!webgl) return <ErrorScreen message={t('error.webgl')} />;
  const screen = S.screen.value;
  return (
    <Boundary>
      <div class="screen" key={screen} data-screen={screen} inert={!!game.drivePanel.value || game.locking.value}><Screen game={game} /></div>
      {!game.drivePanel.value && <Notices game={game} />}
      {game.canDrive && <DrivePanel game={game} />}
      {game.scenery.value && (
        <Dialog title={t(game.scenery.value === 'waiting' ? 'ui.loadingStage' : 'ui.missingStage')} testid="stage-loading" onClose={() => game.cancelLoad()}>
          {game.scenery.value === 'failed' && <p>{t('ui.loadingHelp')}</p>}
          <button class="btn" data-autofocus onClick={() => game.cancelLoad()}>{t('ui.back')}</button>
        </Dialog>
      )}
    </Boundary>
  );
}

export function mount(el: HTMLElement, game: Game, webgl: boolean): void {
  window.addEventListener('error', (e) => console.error(e.error ?? e.message));
  render(<Root game={game} webgl={webgl} />, el);
}
