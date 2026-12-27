import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import { t } from '../../i18n/en';
import { recoveryDigits } from '../../save/drive/format';
import type { DriveSession } from '../../save/drive/session';
import { Dialog } from '../common';
import { Icon } from '../icons';
import { Credentials, Summary, type Candidate, type Mode } from './Credentials';
import { Files, LinkFile, Status } from './Files';

function CheckKey({ secret, done }: { secret: string; done: () => void }): JSX.Element {
  const confirm = useRef<HTMLInputElement>(null);
  const [failed, fail] = useState(false);
  const check = (): void => {
    const field = confirm.current!;
    const digits = field.value;
    field.value = '';
    try {
      if (recoveryDigits(digits) === recoveryDigits(secret)) { done(); return; }
    } catch { /* do not identify which part was wrong */ }
    fail(true);
    field.focus();
  };
  return (
    <>
      <p class="note">{t('drive.keyHelp')}</p>
      <textarea class="drive-key" data-testid="drive-key" data-autofocus aria-label={t('drive.key')} readOnly rows={3}
        autocomplete="off" spellcheck={false} value={secret} onFocus={e => e.currentTarget.select()} />
      <p class="note">{t('drive.noReset')}</p>
      <form class="drive-section" autocomplete="off" onSubmit={e => { e.preventDefault(); check(); }}>
        <label for="drive-confirm">{t('drive.keyConfirm')}</label>
        <input ref={confirm} id="drive-confirm" class="field" data-testid="drive-confirm" type="password" maxLength={160} required autoComplete="off" spellcheck={false} autocapitalize="off" />
        {failed && <p class="drive-error" role="alert">{t('drive.keyError')}</p>}
        <button class="btn primary" type="submit" data-testid="drive-confirm-key">{t('drive.keyNext')}</button>
      </form>
    </>
  );
}

function Flow({ game, mode, cancel }: { game: Game; mode: Mode; cancel: () => void }): JSX.Element {
  const [step, show] = useState<'credentials' | 'key' | 'save' | 'preview'>('credentials');
  const [busy, setBusy] = useState(false);
  const candidate = useRef<Candidate | null>(null);
  const original = useRef(game.drive.peek()?.latest.peek());
  const change = mode === 'change';
  const creating = mode === 'setup' || change;
  const title = step === 'credentials' ? change ? 'rotate' : mode === 'setup' ? 'setup' : mode === 'retry' ? 'retry' : 'open'
    : step === 'key' ? 'keyTitle' : step === 'save' ? 'saveTitle' : creating ? 'saved' : 'preview';
  useLayoutEffect(() => () => { candidate.current?.drive.close(); }, []);
  const ready = (next: Candidate): void => {
    candidate.current = next;
    show(next.recovery ? 'key' : 'preview');
  };
  const stale = change && (game.drive.value?.latest.value !== original.current || game.drive.value?.encrypting.value);
  const activate = (resume: boolean): void => {
    if (stale) return;
    const drive = candidate.current!.drive;
    candidate.current = null;
    game.useDrive(drive);
    if (resume) game.continueRun();
  };
  const drive = candidate.current?.drive;
  return (
    <Dialog key={step} title={t('drive.' + title)} class="drive-card" testid="drive-dialog" onClose={busy ? undefined : cancel}>
      {step === 'credentials' && <Credentials game={game} mode={mode} onReady={ready} onRetry={cancel} />}
      {step === 'key' && <CheckKey secret={candidate.current!.recovery!} done={() => {
        delete candidate.current!.recovery;
        show('save');
      }} />}
      {step === 'save' && drive && <>
        <Summary drive={drive} />
        <p class="note">{t('drive.location')}</p>
        <Files drive={drive} busy={busy} onBusy={setBusy} onVerified={() => show('preview')} />
      </>}
      {step === 'preview' && drive && <>
        <Summary drive={drive} />
        {creating && <p class="note">{t('drive.waiting')}</p>}
        <p class="note">{t('drive.instructions')}</p>
        <LinkFile drive={drive} />
        {!drive.automatic.value && <p class="note">{t('drive.manualHint')}</p>}
        {drive.issue.value && <Status drive={drive} />}
        {stale && <p class="drive-error" role="alert">{t('drive.stale')}</p>}
        {!change && drive.meta.profile.value?.run && <button class="btn primary" disabled={drive.writing.value} data-testid="drive-resume" onClick={() => activate(true)}>{t('drive.resume')}</button>}
        <button class="btn primary" data-autofocus disabled={stale || drive.writing.value} data-testid="drive-play" onClick={() => activate(false)}>{t(change ? 'drive.activate' : 'drive.play')}</button>
      </>}
      <button class="btn" disabled={busy} data-testid="drive-cancel" onClick={cancel}>{t('ui.cancel')}</button>
    </Dialog>
  );
}

function Manage({ game, drive, cancel }: { game: Game; drive: DriveSession; cancel: () => void }): JSX.Element {
  const [action, setAction] = useState<'change' | 'lock' | 'retry' | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  if (action === 'change' || action === 'retry') return <Flow game={game} mode={action} cancel={() => setAction(null)} />;
  if (action === 'lock') return (
    <Dialog title={t('drive.unsaved')} class="drive-card" testid="drive-unsaved" onClose={() => setAction(null)}>
      {drive.issue.value === 'encryptFailed' && <p class="drive-error">{t('drive.partial')}</p>}
      <p>{t('drive.retain')}</p>
      <button class="btn primary" data-autofocus onClick={() => setAction(null)}>{t('ui.back')}</button>
      <button class="btn" data-testid="drive-keep" onClick={() => game.lockDrive(true)}>{t('drive.keep')}</button>
    </Dialog>
  );
  const blocked = busy || drive.encrypting.value || drive.writing.value;
  return (
    <Dialog title={t('drive.manage')} class="drive-card" testid="drive-manager" onClose={busy ? undefined : cancel}>
      <Summary drive={drive} />
      <Status drive={drive} />
      {checked && !drive.dirty.value && <p class="note" role="status">{t('drive.waiting')}</p>}
      {game.session && <p class="note">{t('drive.timing')}</p>}
      <LinkFile drive={drive} />
      {drive.issue.value === 'encryptFailed' && <button class="btn primary" data-testid="drive-retry" onClick={() => setAction('retry')}>{t('drive.retry')}</button>}
      {!drive.automatic.value && drive.issue.value !== 'encryptFailed' && <>
        {drive.dirty.value && <p class="note">{t('drive.manualHint')}</p>}
        <Files drive={drive} onVerified={() => setChecked(true)} busy={busy} onBusy={setBusy} />
      </>}
      <button class="btn" data-testid="drive-change" disabled={blocked || drive.issue.value === 'encryptFailed'} onClick={() => { drive.pause(); setAction('change'); }}>{t('drive.change')}</button>
      <button class="btn" data-testid="drive-lock" disabled={blocked} onClick={() => {
        if (drive.dirty.peek()) setAction('lock'); else game.lockDrive(false);
      }}><Icon name="lock" size={16} />{t('drive.lock')}</button>
      <button class="btn" data-testid="drive-close" disabled={busy} onClick={cancel}>{t('ui.back')}</button>
    </Dialog>
  );
}

export function DrivePanel({ game }: { game: Game }): JSX.Element | null {
  const mode = game.drivePanel.value;
  const cancel = (): void => { game.drivePanel.value = null; };
  if (game.locking.value) return <Dialog title={t('drive.lockBusy')} class="drive-card" testid="drive-locking">{null}</Dialog>;
  if (!mode) return null;
  if (mode === 'manage') return game.drive.value ? <Manage game={game} drive={game.drive.value} cancel={cancel} /> : null;
  if (mode === 'discard') return (
    <Dialog title={t('drive.discardTitle')} class="drive-card" testid="drive-forget" onClose={cancel}>
      <p>{t('drive.discardBody')}</p>
      <button class="btn" data-autofocus onClick={cancel}>{t('ui.cancel')}</button>
      <button class="btn danger" data-testid="drive-discard-confirm" onClick={() => { game.parked.value = null; cancel(); }}>{t('drive.discard')}</button>
    </Dialog>
  );
  return <Flow key={mode} game={game} mode={mode} cancel={cancel} />;
}
