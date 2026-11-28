import type { JSX } from 'preact';
import type { Game } from '../../app/game';
import { t } from '../../i18n/en';
import { latestWorld, profileName, skyStyle, useAutoFocus, worldName } from '../common';
import { Icon } from '../icons';
import { Island } from '../Island';
import { go, openAside } from '../nav';

/** "Egypt · Medium · wave 6 of 10": what Continue would return to. */
export function runLabel(game: Game): string | null {
  const run = game.savedRun();
  if (!run) return null;
  const vars = { world: worldName(run.world), difficulty: t(`difficulty.${run.difficulty}`), n: run.wave, of: 10 };
  return run.endless ? t('ui.title.runEndless', vars) : t('ui.title.run', { ...vars, n: Math.min(run.wave, 10) });
}

export function Title({ game }: { game: Game }): JSX.Element {
  const ref = useAutoFocus<HTMLDivElement>();
  const profile = game.meta.profile.value;
  const run = runLabel(game);
  const world = latestWorld(game.meta);
  return (
    <div class="title" data-testid="title" style={skyStyle(world)} ref={ref}>
      <div class="title-art"><Island world={world} class="drift" /></div>
      <main class="title-main">
        <h1>{t('title')}</h1>
        <p class="tagline">{t('ui.title.tagline')}</p>
        <nav class="menu" aria-label={t('title')}>
          {run && (
            <button class="btn primary tall" data-testid="continue" data-autofocus onClick={() => { if (!game.continueRun()) go('map'); }}>
              <span>{t('ui.title.continue')}</span>
              <span class="sub" data-testid="continue-detail">{run}</span>
            </button>
          )}
          <button class={`btn ${run ? '' : 'primary'}`} data-testid="title-play" data-autofocus={run ? undefined : true} onClick={() => go('profiles')}><Icon name="play" size={16} />{t('ui.title.play')}</button>
          <button class="btn" data-testid="title-settings" onClick={() => openAside('settings')}><Icon name="settings" size={16} />{t('ui.title.settings')}</button>
          <button class="btn" data-testid="title-credits" onClick={() => openAside('credits')}><Icon name="info" size={16} />{t('ui.title.credits')}</button>
        </nav>
        {profile && <p class="tagline small">{t('ui.title.profile', { name: profileName(profile.name) })}</p>}
      </main>
    </div>
  );
}
