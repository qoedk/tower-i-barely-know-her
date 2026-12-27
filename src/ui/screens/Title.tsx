import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Game } from '../../app/game';
import { t } from '../../i18n/en';
import { latestWorld, profileName, skyStyle, useAutoFocus, worldName } from '../common';
import { Icon } from '../icons';
import { WORLDS } from '../../data/worlds';
import { Island } from '../Island';
import { go, openAside } from '../nav';
import { TrainingEntry } from '../Training';

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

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
  // The most recently opened world's real island stands behind the name (§14.1). Where it cannot be drawn
  // (no WebGL, or a stage still falling away) the drawn vignette stays in its place.
  useEffect(() => {
    game.showDiorama(world);
    return () => game.hideDiorama();
  }, [world]);
  const live = game.dioramaOn.value;
  // The name is set in pale type on a dark sky and in ink on a pale one (Kanagawa's paper, a snowfield).
  const sky = WORLDS[world]?.palette.sky ?? [];
  const pale = luminance(sky[Math.min(1, sky.length - 1)] ?? '#2E7F9F') > 0.55;
  return (
    <div class={`title ${live ? 'live' : ''} ${pale ? 'on-pale' : ''}`} data-testid="title" style={live ? undefined : skyStyle(world)} ref={ref}>
      {!live && <div class="title-art"><Island world={world} class="drift" /></div>}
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
          <button class={`btn ${run ? '' : 'primary'}`} data-testid="title-play" data-autofocus={run ? undefined : true} onClick={() => go('profiles')}><Icon name={game.drive.value ? 'lock' : 'play'} size={16} />{t(game.drive.value ? 'drive.title' : 'ui.title.play')}</button>
          <TrainingEntry game={game} />
          <button class="btn" data-testid="title-settings" onClick={() => openAside('settings')}><Icon name="settings" size={16} />{t('ui.title.settings')}</button>
          <button class="btn" data-testid="title-credits" onClick={() => openAside('credits')}><Icon name="info" size={16} />{t('ui.title.credits')}</button>
        </nav>
        {profile && !game.drive.value && <p class="tagline small">{t('ui.title.profile', { name: profileName(profile.name) })}</p>}
      </main>
    </div>
  );
}
