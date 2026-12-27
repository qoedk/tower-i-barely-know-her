import type { JSX } from 'preact';
import type { Game } from '../../app/game';
import { t } from '../../i18n/en';
import { Icon } from '../icons';
import { Status } from './Files';

export function manageDrive(game: Game): void {
  game.saveNow();
  game.drivePanel.value = 'manage';
}

export function DriveEntry({ game }: { game: Game }): JSX.Element {
  const drive = game.drive.value;
  const parked = !!game.parked.value;
  return (
    <section class="panel drive-entry" data-testid="drive-entry">
      <div class="drive-symbol"><Icon name="lock" size={22} /></div>
      <div class="drive-intro">
        <h2>{t(drive ? 'drive.title' : parked ? 'drive.parked' : 'drive.heading')}</h2>
        {drive ? <Status drive={drive} /> : <p class="note">{t(parked ? 'drive.retain' : 'drive.intro')}</p>}
      </div>
      <div class="drive-actions">
        {drive ? (
          <button class="btn primary" data-testid="drive-manage" onClick={() => manageDrive(game)}>{t('drive.manage')}</button>
        ) : parked ? <>
          <button class="btn primary" data-autofocus data-testid="drive-return" onClick={() => { game.drivePanel.value = 'parked'; }}>{t('drive.return')}</button>
          <button class="btn" data-testid="drive-discard" onClick={() => { game.drivePanel.value = 'discard'; }}>{t('drive.discard')}</button>
        </> : <>
          <button class="btn primary" data-autofocus data-testid="drive-open" onClick={() => { game.drivePanel.value = 'open'; }}>{t('drive.open')}</button>
          <button class="btn" data-testid="drive-setup" onClick={() => { game.drivePanel.value = 'setup'; }}>{t('drive.setup')}</button>
        </>}
      </div>
    </section>
  );
}
