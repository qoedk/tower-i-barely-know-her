import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import { STARS } from '../../data/ranks';
import { WORLD_LIST } from '../../data/worlds';
import { t } from '../../i18n/en';
import type { SlotSummary } from '../../meta';
import { NAME_MAX } from '../../save/schema';
import { Dialog, Page, latestWorld, profileName } from '../common';
import { Icon } from '../icons';
import { DriveEntry } from '../drive/Entry';
import { go } from '../nav';

// Dismissal lasts for this visit only, without writing a cookie or a storage key.
let privacySeen = false;

function ProfilePrivacy(): JSX.Element {
  const [shown, show] = useState(!privacySeen);
  const [details, open] = useState(false);
  const info = useRef<HTMLButtonElement>(null);
  const acknowledge = (): void => {
    privacySeen = true;
    show(false);
    info.current?.focus({ preventScroll: true });
  };
  return (
    <aside class={shown ? 'panel profile-privacy' : 'profile-privacy'} aria-label={t('ui.profiles.privacy')}>
      {shown && <p class="note" data-testid="profile-privacy">{t('ui.profiles.privacyShort')}</p>}
      <button ref={info} class="btn small" data-testid="privacy-details" aria-haspopup="dialog" onClick={() => open(true)}>
        <Icon name="info" size={16} />{t('ui.profiles.privacy')}
      </button>
      {shown && <button class="btn small primary" data-testid="privacy-dismiss" onClick={acknowledge}>{t('ui.profiles.understood')}</button>}
      {details && (
        <Dialog title={t('ui.profiles.privacy')} testid="privacy-dialog" onClose={() => open(false)}>
          <div class="privacy-copy" tabIndex={0} role="region" aria-label={t('ui.profiles.privacy')}>
            <p>{t('ui.profiles.privacyShort')}</p>
            <p>{t('ui.profiles.privacyDetails')}</p>
            <p>{t('ui.profiles.privacyHost')}</p>
            <p>{t('ui.profiles.privacyFiles')}</p>
          </div>
          <button class="btn primary" data-autofocus onClick={() => { open(false); acknowledge(); }}>{t('ui.profiles.understood')}</button>
        </Dialog>
      )}
    </aside>
  );
}

function Filled({ game, s, current }: { game: Game; s: SlotSummary; current: boolean }): JSX.Element {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(s.name);
  const [deleting, setDeleting] = useState(false);
  const shown = profileName(s.name);
  const choose = (): void => { if (game.meta.selectProfile(s.slot)) go('map'); };
  return (
    <section class={`panel slot-card ${current ? 'current' : ''}`} data-testid={`profile-${s.slot}`} aria-label={t('ui.profiles.slot', { n: s.slot + 1 })}>
      <div class="slot-top">
        <span class="eyebrow">{t('ui.profiles.slot', { n: s.slot + 1 })}{current ? `${t('ui.separator')}${t('ui.profiles.current')}` : ''}</span>
        {renaming ? (
          <form class="name-form" onSubmit={(e) => { e.preventDefault(); if (game.meta.renameProfile(s.slot, name)) setRenaming(false); }}>
            <label class="sr-only" for={`rename-${s.slot}`}>{t('ui.profiles.nameLabel')}</label>
            <input id={`rename-${s.slot}`} class="field" value={name} maxLength={NAME_MAX} autocomplete="off" data-autofocus ref={(el) => el?.focus()} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <button class="btn small primary" type="submit">{t('ui.profiles.save')}</button>
          </form>
        ) : (
          <h2 class="slot-name">{shown}</h2>
        )}
        <p class="note">{t('ui.profiles.summary', { rank: s.rank, title: t(s.title) })}</p>
        <ul class="facts">
          <li><Icon name="star" size={16} />{t('ui.profiles.stars', { n: s.stars, of: WORLD_LIST.length * STARS.perDifficulty * 3 })}</li>
          <li><Icon name="map" size={16} />{t('ui.profiles.worlds', { n: s.worldsCleared, of: WORLD_LIST.length })}</li>
          {s.hasRun && <li><Icon name="save" size={16} />{t('ui.profiles.hasRun')}</li>}
        </ul>
      </div>
      <div class="slot-actions">
        <button class="btn primary" data-testid={`profile-play-${s.slot}`} data-autofocus={current ? true : undefined} onClick={choose}><Icon name="play" size={16} />{t('ui.profiles.choose')}</button>
        <button class="btn round" aria-label={`${t('ui.profiles.rename')}: ${shown}`} title={t('ui.profiles.rename')} onClick={() => { setName(s.name); setRenaming(!renaming); }}><Icon name="edit" size={18} /></button>
        <button class="btn round" data-testid={`profile-delete-${s.slot}`} aria-label={`${t('ui.profiles.delete')}: ${shown}`} title={t('ui.profiles.delete')} onClick={() => setDeleting(true)}><Icon name="trash" size={18} /></button>
      </div>
      {deleting && (
        <Dialog title={t('ui.profiles.deleteTitle')} onClose={() => setDeleting(false)} testid="confirm-delete">
          <p>{t('ui.profiles.deleteBody', { name: shown })}</p>
          <button class="btn" data-autofocus onClick={() => setDeleting(false)}>{t('ui.cancel')}</button>
          <button class="btn danger" data-testid="confirm-delete-yes" onClick={() => { if (game.meta.deleteProfile(s.slot)) setDeleting(false); }}>{t('ui.profiles.deleteConfirm')}</button>
        </Dialog>
      )}
    </section>
  );
}

function Empty({ game, slot, first }: { game: Game; slot: number; first: boolean }): JSX.Element {
  const [name, setName] = useState('');
  const create = (e: Event): void => {
    e.preventDefault();
    if (game.meta.createProfile(slot, name)) go('map');
  };
  return (
    <section class="panel slot-card empty" data-testid={`profile-${slot}`} aria-label={t('ui.profiles.slot', { n: slot + 1 })}>
      <form class="slot-top" onSubmit={create}>
        <span class="eyebrow">{t('ui.profiles.slot', { n: slot + 1 })}{t('ui.separator')}{t('ui.profiles.empty')}</span>
        <label class="row-label" for={`name-${slot}`}>{t('ui.profiles.nameLabel')}</label>
        <input id={`name-${slot}`} class="field" data-testid={`profile-name-${slot}`} data-autofocus={first ? true : undefined} value={name} maxLength={NAME_MAX} placeholder={t('ui.profiles.namePlaceholder')} autocomplete="off" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <button class="btn primary" type="submit" data-testid={`profile-create-${slot}`}><Icon name="plus" size={16} />{t('ui.profiles.create')}</button>
      </form>
    </section>
  );
}

export function Profiles({ game }: { game: Game }): JSX.Element {
  if (game.drive.value) return (
    <Page title={t('drive.title')} world={latestWorld(game.meta)} onBack={() => go('map')} testid="profiles">
      <DriveEntry game={game} />
      <p class="note">{t('drive.instructions')}</p>
      <button class="btn" data-testid="drive-to-map" onClick={() => go('map')}>{t('results.map')}</button>
    </Page>
  );
  const slots = game.meta.slots.value;
  const active = game.meta.profile.value;
  const anyFilled = slots.some((s) => s);
  const currentSlot = active ? (game.meta.activeSlot ?? -1) : -1;
  const firstEmpty = slots.findIndex((s, i) => !s && !game.meta.needsUpdate(i));
  return (
    <Page title={t('ui.profiles.heading')} world={latestWorld(game.meta)} onBack={() => go('title')} testid="profiles">
      <ProfilePrivacy />
      {game.canDrive && <DriveEntry game={game} />}
      <p class="lede">{t('ui.profiles.hint')}</p>
      <div class="slot-grid">
        {slots.map((s, i) => (s
          ? <Filled key={`${i}-${s.created}`} game={game} s={s} current={i === currentSlot} />
          : game.meta.needsUpdate(i)
            ? <section key={i} class="panel slot-card"><span class="eyebrow">{t('ui.profiles.slot', { n: i + 1 })}</span><p>{t('ui.profiles.newer')}</p></section>
            : <Empty key={`${i}-empty`} game={game} slot={i} first={!anyFilled && i === firstEmpty} />))}
      </div>
    </Page>
  );
}
