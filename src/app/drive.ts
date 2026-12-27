import { effect } from '@preact/signals';
import type { Game } from './game';
import * as S from './store';

const IDLE_MS = 10 * 60_000;

/** Keep only the last encrypted snapshot on idle. Timers may be suspended while the tab is hidden. */
export function watchDrive(game: Game): void {
  let touched = Date.now();
  let timer: ReturnType<typeof setTimeout>;
  const active = (): boolean => !!game.drive.peek() || !!game.drivePanel.peek();
  const check = (): void => {
    clearTimeout(timer);
    if (!active() || game.locking.peek()) return;
    const remaining = IDLE_MS - (Date.now() - touched);
    if (remaining > 0) { timer = setTimeout(check, remaining); return; }
    lock();
  };
  const lock = (): void => {
    game.drivePanel.value = null;
    const drive = game.drive.peek();
    if (!drive || game.locking.peek()) return;
    game.locking.value = true;
    if (game.session) S.paused.value = true;
    game.saveNow();
    drive.pause();
    const finish = (): void => {
      if (game.drive.peek() !== drive) return;
      if (drive.encrypting.peek()) { setTimeout(finish, 50); return; }
      game.lockDrive(drive.dirty.peek() || drive.writing.peek());
    };
    finish();
  };
  const touch = (): void => {
    if (!active()) return;
    if (Date.now() - touched >= IDLE_MS) { check(); return; }
    touched = Date.now();
  };
  effect(() => {
    const open = !!game.drive.value || !!game.drivePanel.value;
    clearTimeout(timer);
    if (open) { touched = Date.now(); timer = setTimeout(check, IDLE_MS); }
  });
  for (const name of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(name, touch, { capture: true, passive: true });
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
  // A page in the back-forward cache still has a live JS heap. Close the worker and any credential form.
  window.addEventListener('pagehide', lock);
  window.addEventListener('pageshow', check);

  const warn = (e: BeforeUnloadEvent): void => { e.preventDefault(); e.returnValue = true; };
  effect(() => {
    const drive = game.drive.value;
    if (!game.parked.value && !(drive && (drive.dirty.value || drive.writing.value || S.screen.value === 'stage'))) return;
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });
}
