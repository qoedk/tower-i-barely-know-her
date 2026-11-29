import type { JSX } from 'preact';
import type { Game } from '../../app/game';
import { WORLD_IDS, type WorldId } from '../../data/types';
import { WORLDS } from '../../data/worlds';
import { t } from '../../i18n/en';
import { Page, Stars, latestWorld, profileName, worldName, worldTitle } from '../common';
import { Icon } from '../icons';
import { Island } from '../Island';
import { go, openAside, openBriefing } from '../nav';
import { TrainingEntry, TrainingOffer } from '../Training';
import { runLabel } from './Title';

const MODES = ['easy', 'medium', 'hard'] as const;

function IslandCard({ game, id, autofocus }: { game: Game; id: WorldId; autofocus: boolean }): JSX.Element {
  const built = !!WORLDS[id];
  const open = built && game.meta.worldUnlocked(id);
  const p = game.meta.profile.value;
  const stars = p?.stars[id];
  const eggs = WORLDS[id]?.eggs.filter((e) => p?.eggs.includes(e.id)).length ?? 0;
  const before = WORLD_IDS[WORLD_IDS.indexOf(id) - 1];
  const status = !built ? t('ui.map.comingSoon') : open ? (p?.cleared.includes(id) ? t('ui.map.cleared') : '') : t('ui.map.locked');
  const name = worldName(id), title = worldTitle(id);
  // Arrow keys walk the row, as they would a toolbar.
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const cards = [...document.querySelectorAll<HTMLElement>('.island-card')];
    const next = cards[cards.indexOf(e.currentTarget as HTMLElement) + (e.key === 'ArrowRight' ? 1 : -1)];
    if (next) { e.preventDefault(); next.focus(); next.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  };
  return (
    <li>
      <button
        class={`island-card ${open ? 'open' : 'shut'}`} data-testid={`world-${id}`} data-state={!built ? 'soon' : open ? 'open' : 'locked'} data-autofocus={autofocus ? true : undefined}
        aria-disabled={!built} aria-label={`${t('ui.map.open', { name, title })}${status ? `. ${status}` : ''}`} onKeyDown={onKey}
        onClick={() => { if (built) openBriefing(id); }}
      >
        <Island world={id} locked={!open} />
        <span class="island-name">{name}</span>
        <span class="island-title">{title}</span>
        {!built ? (
          <span class="island-state"><Icon name="hourglass" size={16} />{t('ui.map.comingSoon')}</span>
        ) : !open ? (
          <span class="island-state"><Icon name="lock" size={16} />{before ? t('ui.map.lockedHint', { world: worldName(before) }) : t('ui.map.locked')}</span>
        ) : (
          <span class="medals">
            {MODES.map((m) => (
              <span key={m} class="medal-row" title={t('ui.map.medals', { difficulty: t(`difficulty.${m}`), n: stars?.[m] ?? 0 })}>
                <span class="medal-mode">{t(`difficulty.${m}`)}</span>
                <Stars n={stars?.[m] ?? 0} size={14} label={t('ui.map.medals', { difficulty: t(`difficulty.${m}`), n: stars?.[m] ?? 0 })} />
              </span>
            ))}
            <span class="medal-row extras">
              <span class="egg-count" title={t('ui.map.eggs', { n: eggs })}><Icon name="egg" size={15} label={t('ui.map.eggs', { n: eggs })} />{eggs}/3</span>
              {p?.purist.includes(id) && <span title={t('ui.map.purist')}><Icon name="medal" size={15} label={t('ui.map.purist')} /></span>}
              {(p?.endless[id] ?? 0) > 0 && <span title={t('ui.map.endless', { n: p?.endless[id] ?? 0 })}><Icon name="endless" size={15} label={t('ui.map.endless', { n: p?.endless[id] ?? 0 })} />{p?.endless[id]}</span>}
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

export function WorldMap({ game }: { game: Game }): JSX.Element {
  const meta = game.meta;
  const p = meta.profile.value;
  const rank = meta.rank();
  const stars = meta.stars();
  const run = runLabel(game);
  const focusWorld = p && WORLDS[p.last.world] ? p.last.world : 'greece';
  return (
    <Page
      title={t('ui.map.heading')} world={latestWorld(meta)} onBack={() => go('title')} backLabel={t('ui.map.title')} testid="map" wide
      aside={(
        <button class="btn chip" data-testid="map-profile" onClick={() => go('profiles')} aria-label={`${t('ui.map.profile')}: ${profileName(p?.name)}`} title={t('ui.map.profile')}>
          <Icon name="user" size={16} /><span class="chip-text">{profileName(p?.name)}</span>
        </button>
      )}
    >
      <section class="panel map-status" aria-label={t(rank.title)}>
        <div class="rank-block">
          <span class="eyebrow">{t('ui.map.rank', { n: rank.rank })}</span>
          <span class="rank-title" data-testid="rank-title">{t(rank.title)}</span>
          <div class="meter" role="progressbar" aria-valuemin={0} aria-valuemax={rank.needed || 1} aria-valuenow={rank.needed ? rank.into : 1} aria-label={rank.needed ? t('ui.map.rankProgress', { into: rank.into, needed: rank.needed }) : t('ui.map.rankTop')}>
            <div style={{ width: `${rank.needed ? (rank.into / rank.needed) * 100 : 100}%` }} />
          </div>
          <span class="note">{rank.needed ? t('ui.map.rankProgress', { into: rank.into, needed: rank.needed }) : t('ui.map.rankTop')}</span>
        </div>
        <div class="star-block" data-testid="map-stars">
          <Icon name="star" size={20} />
          <span><b>{stars.earned}</b> {t('ui.map.starsLabel')}</span>
          <span class="note">{t('ui.map.stars', { free: stars.free, earned: stars.earned })}</span>
        </div>
        <nav class="map-nav" aria-label={t('ui.map.heading')}>
          <button class="btn" data-testid="open-shop" onClick={() => go('shop')}><Icon name="shop" size={18} />{t('ui.map.shop')}</button>
          <button class="btn" data-testid="open-codex" onClick={() => go('codex')}><Icon name="codex" size={18} />{t('ui.map.codex')}</button>
          <button class="btn" data-testid="open-achievements" onClick={() => go('achievements')}><Icon name="trophy" size={18} />{t('ui.map.achievements')}</button>
          <button class="btn" data-testid="open-settings" onClick={() => openAside('settings')}><Icon name="settings" size={18} />{t('ui.map.settings')}</button>
          <button class="btn" data-testid="open-credits" onClick={() => openAside('credits')}><Icon name="info" size={18} />{t('ui.map.credits')}</button>
        </nav>
      </section>
      {run && (
        <button class="btn primary tall run-chip" data-testid="map-continue" onClick={() => game.continueRun()}>
          <span>{t('ui.title.continue')}</span><span class="sub">{run}</span>
        </button>
      )}
      {/* Not an eighth island: the practice yard stands apart from the seven shores, above them. A new keeper is
          asked once whether to start there; after that the same place holds the plain way in. */}
      {meta.trainingOfferDue() ? <TrainingOffer game={game} /> : <TrainingEntry game={game} wide />}
      <p class="lede">{t('ui.map.hint')}</p>
      <ul class="islands" data-testid="islands">
        {WORLD_IDS.map((id) => <IslandCard key={id} game={game} id={id} autofocus={id === focusWorld} />)}
      </ul>
    </Page>
  );
}
