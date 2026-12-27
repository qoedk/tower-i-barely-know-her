import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import { t } from '../../i18n/en';
import { DriveWorker } from '../../save/drive/client';
import { cancelled, canOpen, pickExisting, readFile, type DriveHandle } from '../../save/drive/files';
import { goodPassword, obviousPassword, MAX_PASSWORD, MIN_PASSWORD, type Proof, type Bytes } from '../../save/drive/format';
import { progressText } from '../../save/drive/progress';
import { DriveSession } from '../../save/drive/session';
import { profileName, worldName } from '../common';
import { Icon } from '../icons';

export type Mode = 'open' | 'setup' | 'change' | 'parked' | 'retry';
export interface Candidate { drive: DriveSession; recovery?: string }
const limits = { min: MIN_PASSWORD, max: MAX_PASSWORD };

function Privacy(): JSX.Element {
  const [shown, show] = useState(true);
  const details = useRef<HTMLElement>(null);
  return (
    <aside class="drive-privacy">
      {shown && <p class="note" data-testid="drive-privacy">{t('drive.privacy')}</p>}
      <details>
        <summary ref={details} tabIndex={0} data-testid="drive-details">{t('ui.profiles.privacy')}</summary>
        <p class="note">{t('drive.details')} {t('ui.profiles.privacyHost')}</p>
      </details>
      {shown && <button class="btn small" type="button" data-testid="drive-got-it" onClick={() => { show(false); details.current?.focus(); }}>{t('ui.profiles.understood')}</button>}
    </aside>
  );
}

export function Summary({ drive }: { drive: DriveSession }): JSX.Element {
  const meta = drive.meta;
  const p = meta.profile.value!;
  const run = p.run;
  return (
    <div class="drive-summary" data-testid="drive-summary">
      <Icon name="star" size={20} />
      <div>
        <p>{t('drive.progress', { rank: meta.rank().rank, stars: meta.stars().earned, n: p.cleared.length })}</p>
        {run && run.config.world !== 'training' && <p class="note">{t('drive.stage', {
          world: worldName(run.config.world), difficulty: t('difficulty.' + run.config.difficulty), wave: run.waveIndex + 1,
        })}</p>}
      </div>
    </div>
  );
}

/** Read secrets only on submit. Inputs have no name or network submission path. Do not retain them in component state. */
export function Credentials({ game, mode, onReady, onRetry }: { game: Game; mode: Mode; onReady: (candidate: Candidate) => void; onRetry: () => void }): JSX.Element {
  const setup = mode === 'setup';
  const change = mode === 'change';
  const protect = setup || change;
  const profile = setup ? game.meta.profile.value : null;
  const [copy, setCopy] = useState(!!profile);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [picked, choose] = useState<{ bytes: Bytes; handle: DriveHandle | null } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const old = useRef<HTMLInputElement>(null);
  const fresh = useRef<HTMLInputElement>(null);
  const again = useRef<HTMLInputElement>(null);
  const worker = useRef<DriveWorker | null>(null);
  const alive = useRef(true);
  const clear = (): void => {
    for (const field of [old, fresh, again]) if (field.current) field.current.value = '';
  };
  useLayoutEffect(() => () => {
    alive.current = false;
    worker.current?.close();
    clear();
  }, []);
  useLayoutEffect(() => {
    if (picked && !busy) old.current?.focus();
  }, [picked, busy]);
  const select = async (file?: File): Promise<void> => {
    if (busy) return;
    clear();
    setBusy(true);
    fail('');
    choose(null);
    try {
      const result = file ? { bytes: await readFile(file), handle: null } : await pickExisting();
      if (alive.current) choose(result);
    } catch (e) {
      if (!cancelled(e)) fail('drive.readFailed');
    } finally { if (alive.current) setBusy(false); }
  };
  const submit = async (): Promise<void> => {
    if (busy) return;
    const pass = fresh.current?.value ?? '';
    const proof: Proof = { method: recovery ? 'recovery' : 'password', secret: old.current?.value ?? '' };
    const repeated = again.current?.value;
    clear();
    if (mode === 'open' && !picked) { fail('drive.missing'); return; }
    if (protect && !goodPassword(pass)) { fail('drive.length'); fresh.current?.focus(); return; }
    if (protect && obviousPassword(pass)) { fail('drive.weak'); fresh.current?.focus(); return; }
    if (protect && pass !== repeated) { fail('drive.mismatch'); fresh.current?.focus(); return; }
    setBusy(true);
    fail('');
    try {
      const client = worker.current = new DriveWorker();
      let candidate: Candidate;
      if (protect) {
        const source = change
          ? { bytes: game.drive.peek()!.latest.peek().bytes, proof }
          : { progress: progressText(copy && profile ? profile : undefined) };
        const data = await client.run('setup', { password: pass, source });
        if (!alive.current) return;
        candidate = { drive: new DriveSession(client, data.progress, data.snapshot, null), recovery: data.recovery };
      } else if (mode === 'retry') {
        const current = game.drive.peek()!;
        const data = await client.run('open', { bytes: current.latest.peek().bytes, proof });
        if (!alive.current) return;
        current.recover(client, data.progress);
        worker.current = null;
        onRetry();
        return;
      } else {
        const bytes = mode === 'parked' ? game.parked.peek()! : picked!.bytes;
        const data = await client.run('open', { bytes, proof });
        if (!alive.current) return;
        candidate = { drive: new DriveSession(client, data.progress, { bytes, head: data.head }, picked?.handle ?? null, mode === 'parked') };
      }
      worker.current = null;
      onReady(candidate);
    } catch {
      worker.current?.close();
      worker.current = null;
      if (alive.current) fail(setup ? 'drive.setupFailed' : 'drive.failed');
    } finally { if (alive.current) setBusy(false); }
  };

  return (
    <>
      {mode === 'retry' ? <p>{t('drive.retryHint')}</p> : !change && <Privacy />}
      {change && <p class="note">{t('drive.oldCopies')}</p>}
      {mode === 'open' && (
        <div class="drive-section">
          <p class="note" role="status">{t(picked ? 'drive.chosen' : 'drive.file')}</p>
          {/* Some mobile providers hide unknown extensions when given a filter. Validate the bytes in all cases. */}
          <input ref={input} hidden type="file" data-testid="drive-file" onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void select(file);
          }} />
          <button class="btn" type="button" disabled={busy} data-autofocus data-testid="drive-select" onClick={() => canOpen() ? void select() : input.current?.click()}>
            <Icon name={picked ? 'check' : 'upload'} size={18} />{t(picked ? 'drive.replace' : 'drive.select')}
          </button>
          {canOpen() && <button class="drive-text" disabled={busy} type="button" data-testid="drive-manual" onClick={() => input.current?.click()}>{t('drive.manual')}</button>}
        </div>
      )}
      <form class="drive-section" autocomplete="off" onSubmit={e => { e.preventDefault(); void submit(); }}>
        {profile && <>
          <select class="field" aria-label={t('drive.setup')} data-testid="drive-source" value={copy ? 'copy' : 'new'} onChange={e => setCopy(e.currentTarget.value === 'copy')} disabled={busy}>
            <option value="copy">{t('drive.copy', { name: profileName(profile.name), n: game.meta.activeSlot! + 1 })}</option>
            <option value="new">{t('drive.new')}</option>
          </select>
          {copy && <>
            <p class="note">{t('drive.progress', { rank: game.meta.rank().rank, stars: game.meta.stars().earned, n: profile.cleared.length })}</p>
            <p class="note">{t('drive.copyHint')}</p>
          </>}
        </>}
        {!setup && <>
          <label for="drive-secret">{t(recovery ? 'drive.key' : change ? 'drive.old' : 'drive.password')}</label>
          <input id="drive-secret" class="field" data-testid="drive-secret" data-autofocus={mode !== 'open' || undefined} ref={old} type="password" maxLength={MAX_PASSWORD * 2}
            autocomplete={recovery ? 'off' : 'current-password'} spellcheck={false} autocapitalize="off" disabled={busy} required />
          <button class="drive-text" type="button" data-testid="drive-method" disabled={busy} onClick={() => {
            if (old.current) old.current.value = '';
            setRecovery(!recovery); fail(''); old.current?.focus();
          }}>{t(recovery ? 'drive.usePassword' : 'drive.useKey')}</button>
          {recovery && !change && <p class="note">{t('drive.recoveryHelp')}</p>}
        </>}
        {protect && <>
          <label for="drive-new">{t('drive.fresh')}</label>
          <input id="drive-new" class="field" data-testid="drive-new" data-autofocus={setup || undefined} type="password" ref={fresh} maxLength={MAX_PASSWORD * 2}
            autocomplete="new-password" spellcheck={false} autocapitalize="off" disabled={busy} required aria-describedby="drive-help" />
          <p class="note" id="drive-help">{t('drive.help', limits)}</p>
          <label for="drive-again">{t('drive.repeat')}</label>
          <input id="drive-again" class="field" data-testid="drive-again" type="password" ref={again} maxLength={MAX_PASSWORD * 2}
            autocomplete="new-password" spellcheck={false} autocapitalize="off" disabled={busy} required />
        </>}
        {error && <p class="drive-error" role="alert">{t(error, limits)}</p>}
        <button class="btn primary" type="submit" data-testid="drive-submit" disabled={busy} aria-live="polite">
          <Icon name="lock" size={18} />{t(busy ? 'drive.working' : protect ? 'drive.protect' : 'drive.unlock')}
        </button>
      </form>
    </>
  );
}
