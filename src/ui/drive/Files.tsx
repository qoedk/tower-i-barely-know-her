import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/en';
import { FileConflict, cancelled, canSave, download, equalBytes, pickNew, readFile, type DriveHandle } from '../../save/drive/files';
import type { Snapshot } from '../../save/drive/format';
import type { DriveSession } from '../../save/drive/session';
import { Icon } from '../icons';

export function Status({ drive }: { drive: DriveSession }): JSX.Element {
  const key = drive.issue.value ?? (drive.writing.value ? 'busy' : drive.encrypting.value ? 'encrypting' : drive.dirty.value ? 'dirty' : 'savedHint');
  return (
    <p class="drive-status" data-testid="drive-status" role="status">
      <Icon name={drive.dirty.value ? 'save' : 'check'} size={18} />
      {t('drive.' + key)}
    </p>
  );
}

export function LinkFile({ drive }: { drive: DriveSession }): JSX.Element | null {
  if (!drive.linked.value || !navigator.locks || drive.issue.value === 'encryptFailed') return null;
  const on = drive.automatic.value;
  return (
    <div class="drive-section">
      <p class="note">{t(on ? 'drive.auto' : 'drive.autoHint')}</p>
      <button class="btn" type="button" disabled={drive.writing.value} data-testid="drive-auto" onClick={() => on ? drive.pause() : void drive.enable()}>
        {t(on ? 'drive.pause' : 'drive.allow')}
      </button>
      {on && drive.dirty.value && <button class="btn primary" disabled={drive.writing.value || drive.encrypting.value} data-testid="drive-update" onClick={() => void drive.update()}>{t('drive.update')}</button>}
    </div>
  );
}

/** The same save-and-check flow for setup, credential replacement and manual updates. */
export function Files({ drive, onVerified, busy, onBusy }: {
  drive: DriveSession; onVerified: () => void; busy: boolean; onBusy: (next: boolean) => void;
}): JSX.Element {
  const check = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const [pending, setPending] = useState<Snapshot | null>(null);
  const [error, fail] = useState('');
  useLayoutEffect(() => () => { mounted.current = false; }, []);
  const snapshot = drive.latest.value;
  const blocked = busy || drive.encrypting.value || drive.writing.value || drive.issue.value === 'encryptFailed';
  const verified = (handle: DriveHandle | null): void => {
    if (!mounted.current) return;
    if (snapshot !== drive.latest.peek() || drive.encrypting.peek()) { fail('drive.stale'); return; }
    drive.confirm(snapshot, handle);
    setPending(null);
    onVerified();
  };
  const save = async (): Promise<void> => {
    onBusy(true);
    fail('');
    try {
      verified(await pickNew(snapshot.bytes, () => mounted.current && snapshot === drive.latest.peek()));
    } catch (e) {
      if (!cancelled(e)) fail(e instanceof FileConflict ? 'drive.exists' : 'drive.writeFailed');
    } finally { if (mounted.current) onBusy(false); }
  };
  const exportCopy = (): void => {
    fail('');
    try { download(snapshot.bytes); setPending(snapshot); }
    catch { fail('drive.writeFailed'); }
  };
  const compare = async (input: HTMLInputElement): Promise<void> => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    onBusy(true);
    fail('');
    try {
      if (pending === snapshot && equalBytes(await readFile(file), snapshot.bytes)) verified(null);
      else fail('drive.wrongCopy');
    } catch { fail('drive.wrongCopy'); }
    finally { if (mounted.current) onBusy(false); }
  };
  return (
    <div class="drive-section">
      {canSave() && <button class="btn primary" disabled={blocked} data-testid="drive-save-new" onClick={() => void save()}><Icon name="save" size={18} />{t('drive.saveNew')}</button>}
      <button type="button" class={canSave() ? 'btn' : 'btn primary'} data-testid="drive-download" disabled={blocked} onClick={exportCopy}><Icon name="download" size={18} />{t('drive.download')}</button>
      {pending === snapshot && <>
        <p class="note" role="status">{t('drive.downloaded')}</p>
        <input ref={check} type="file" hidden data-testid="drive-check-file" onChange={e => void compare(e.currentTarget)} />
        <button class="btn primary" disabled={blocked} data-testid="drive-check" onClick={() => check.current?.click()}><Icon name="check" size={18} />{t('drive.verify')}</button>
      </>}
      {error && <p class="drive-error" role="alert">{t(error)}</p>}
    </div>
  );
}
