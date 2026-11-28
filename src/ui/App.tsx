import { Component, render, type ComponentChildren, type JSX } from 'preact';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { t } from '../i18n/en';
import { Hud } from './Hud';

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
    <div class="error">
      <div class="panel card">
        <h2>{t('error.title')}</h2>
        <p>{message ?? ''}</p>
        {details && <button class="btn" onClick={() => void navigator.clipboard?.writeText(details)}>{t('error.copy')}</button>}
        <button class="btn primary" onClick={() => location.reload()}>{t('error.reload')}</button>
      </div>
    </div>
  );
}

function Title({ game }: { game: Game }): JSX.Element {
  const run = game.meta.loadRun();
  return (
    <div class="title" data-testid="title">
      <h1>{t('title')}</h1>
      <div class="menu">
        {run && <button class="btn primary" data-testid="continue" onClick={() => game.continueRun()}>Continue</button>}
        <button class={`btn ${run ? '' : 'primary'}`} data-testid="play-greece" onClick={() => game.startStage('greece', 'medium')}>Play</button>
        <button class="btn" data-testid="play-sandbox" onClick={() => game.startStage('greece', 'superEasy')}>{t('difficulty.superEasy')}</button>
      </div>
    </div>
  );
}

function Root({ game, webgl }: { game: Game; webgl: boolean }): JSX.Element {
  if (!webgl) return <ErrorScreen message={t('error.webgl')} />;
  const screen = S.screen.value;
  return (
    <Boundary>
      {screen === 'stage' ? <Hud game={game} /> : screen === 'loading' ? null : <Title game={game} />}
    </Boundary>
  );
}

export function mount(el: HTMLElement, game: Game, webgl: boolean): void {
  window.addEventListener('error', (e) => console.error(e.error ?? e.message));
  render(<Root game={game} webgl={webgl} />, el);
}
