import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n/en';

interface Progress {
  saved: number;
  total: number;
  bytes: number;
  busy: boolean;
  failed: boolean;
}

type Action = 'music-status' | 'music-download' | 'music-stop' | 'music-clear';

/** The worker owns these public files across all tabs. No preference or identifier is stored. */
export function OfflineMusic(): JSX.Element | null {
  const [progress, update] = useState<Progress | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const send = useRef<(action: Action) => void>(() => {});
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let timer: number | undefined;
    let port: MessagePort | undefined;
    let supported = false;
    const stop = (): void => {
      clearTimeout(timer);
      port?.close();
    };
    const fail = (): void => {
      stop();
      // A client still using the previous release has no music controls until its worker updates.
      if (supported) setUnavailable(true);
    };
    const request = (action: Action): void => {
      stop();
      const worker = navigator.serviceWorker.controller;
      if (!worker || worker.scriptURL !== new URL('sw.js', location.href).href) return;
      const channel = new MessageChannel();
      port = channel.port1;
      port.onmessage = ({ data }: MessageEvent<Progress | { unavailable: true }>) => {
        stop();
        supported = true;
        if ('unavailable' in data) { fail(); return; }
        update(data);
        setUnavailable(false);
        if (data.busy) timer = window.setTimeout(refresh, 800);
      };
      timer = window.setTimeout(fail, 8000);
      try { worker.postMessage(action, [channel.port2]); } catch { fail(); }
    };
    const refresh = (): void => request('music-status');
    send.current = request;
    refresh();
    navigator.serviceWorker.addEventListener('controllerchange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      stop();
      navigator.serviceWorker.removeEventListener('controllerchange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  if (unavailable) return (
    <div class="row-set">
      <p class="note" role="status">{t('ui.offline.unavailable')}</p>
      <button class="btn small" onClick={() => send.current('music-status')}>{t('ui.offline.retry')}</button>
    </div>
  );
  if (!progress?.total) return null;
  const { saved, total, bytes, busy, failed } = progress;
  return (
    <div class="offline-music" data-testid="offline-music">
      <span class="row-label">{t('ui.offline.title')}</span>
      <p class="note">{t('ui.offline.hint')}</p>
      <p class="note" role="status" data-testid="offline-music-status">
        {t('ui.offline.progress', { saved, total })}
        {failed && saved < total && ' ' + t('ui.offline.interrupted')}
      </p>
      <div class="btn-row">
        {busy ? (
          <button class="btn small" data-testid="stop-music" onClick={() => send.current('music-stop')}>{t('ui.offline.stop')}</button>
        ) : (
          <>
            {saved < total && <button class="btn small" data-testid="download-music" onClick={() => send.current('music-download')}>{t('ui.offline.download', { size: (bytes / 1048576).toFixed(1) })}</button>}
            {saved > 0 && <button class="btn small" data-testid="clear-music" onClick={() => send.current('music-clear')}>{t('ui.offline.remove')}</button>}
          </>
        )}
      </div>
    </div>
  );
}
