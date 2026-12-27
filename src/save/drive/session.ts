import { effect, signal, untracked } from '@preact/signals';
import type { Meta } from '../../meta';
import type { DriveWorker } from './client';
import { FileConflict, replaceFile, type DriveHandle } from './files';
import type { Snapshot } from './format';
import { openProgress, progressText } from './progress';

export type SaveIssue = 'changed' | 'permission' | 'writeFailed' | 'encryptFailed';

/** Protected progress never uses the browser profile backend. Only encrypted snapshots can leave this session. */
export class DriveSession {
  readonly meta: Meta;
  readonly dirty = signal(false);
  readonly encrypting = signal(false);
  readonly writing = signal(false);
  readonly automatic = signal(false);
  readonly linked = signal(false);
  readonly issue = signal<SaveIssue | null>(null);
  readonly latest;
  private active = true;
  private stop: () => void;
  private timer?: ReturnType<typeof setTimeout>;
  private revision = 0;
  private encoded: string;
  private file: DriveHandle | null;
  private verified: Snapshot;

  constructor(
    private client: DriveWorker, progress: string, snapshot: Snapshot,
    handle: DriveHandle | null, unsaved = false,
  ) {
    this.meta = openProgress(progress);
    this.encoded = progress;
    this.latest = signal(snapshot);
    this.verified = snapshot;
    this.file = handle;
    this.linked.value = !!handle;
    this.unverified = unsaved;
    this.dirty.value = unsaved;
    let initial = true;
    this.stop = effect(() => {
      const p = this.meta.profile.value;
      if (initial) { initial = false; return; }
      if (p) untracked(() => this.capture());
    });
  }

  /** A terminated worker can be replaced only by authenticating the last encrypted snapshot again. */
  recover(client: DriveWorker, progress: string): void {
    if (!this.active || this.issue.peek() !== 'encryptFailed' || progress !== this.encoded) throw new Error('stale');
    this.client.close();
    this.client = client;
    this.capture();
  }

  private capture(): void {
    this.revision++;
    this.dirty.value = true;
    if (!this.encrypting.peek()) void this.flush();
  }

  private async flush(): Promise<void> {
    this.encrypting.value = true;
    try {
      // Coalesce a burst of gameplay changes and never publish an older reply over a newer checkpoint.
      while (this.active) {
        const revision = this.revision;
        const text = progressText(this.meta.profile.peek()!);
        if (text !== this.encoded) {
          openProgress(text).dispose();
          const snapshot = await this.client.run('write', { progress: text, parent: this.verified.head });
          if (!this.active) return;
          if (revision !== this.revision) continue;
          this.latest.value = snapshot;
          this.encoded = text;
        }
        if (this.issue.peek() === 'encryptFailed') this.issue.value = null;
        this.dirty.value = this.latest.peek() !== this.verified || this.unverified;
        if (this.dirty.peek()) this.schedule();
        return;
      }
    } catch {
      this.issue.value = 'encryptFailed';
      this.pause();
    } finally { this.encrypting.value = false; }
  }

  /** An idle lock can hold the encrypted bytes in this tab without a confirmed file on disk. */
  private unverified = false;

  /** Re-check the current bytes on every write, including the first after the permission prompt. */
  async enable(): Promise<void> {
    const file = this.file;
    if (!file || this.writing.peek() || !this.active) return;
    this.writing.value = true;
    try {
      if (!navigator.locks || (file.requestPermission && await file.requestPermission({ mode: 'readwrite' }) !== 'granted')) {
        this.issue.value = 'permission';
        return;
      }
      if (!this.active || file !== this.file || this.issue.peek() === 'encryptFailed') return;
      this.automatic.value = true;
      if (this.issue.peek() === 'permission') this.issue.value = null;
    } catch { this.issue.value = 'permission'; }
    finally { this.writing.value = false; }
    await this.update();
  }

  private schedule(): void {
    if (!this.automatic.peek() || !this.active || this.timer !== undefined || this.writing.peek()) return;
    this.timer = setTimeout(() => { this.timer = undefined; void this.update(); }, 600);
  }

  async update(): Promise<void> {
    const file = this.file;
    if (!this.active || !file || !this.automatic.peek() || this.writing.peek() || !this.dirty.peek() ||
        this.encrypting.peek() || this.issue.peek() === 'encryptFailed') return;
    const latest = this.latest.peek();
    this.writing.value = true;
    try {
      if (file.queryPermission && await file.queryPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('permission');
      await replaceFile(file, this.verified.bytes, latest.bytes, () => this.active && this.automatic.peek() && file === this.file);
      if (!this.active) return;
      this.verified = latest;
      this.dirty.value = this.encrypting.peek() || latest !== this.latest.peek() || this.issue.peek() === 'encryptFailed';
      if (this.issue.peek() !== 'encryptFailed') this.issue.value = null;
    } catch (e) {
      this.pause();
      this.file = null;
      this.linked.value = false;
      if (this.issue.peek() !== 'encryptFailed') this.issue.value = e instanceof FileConflict ? 'changed' : 'writeFailed';
    } finally {
      this.writing.value = false;
      if (this.dirty.peek()) this.schedule();
    }
  }

  pause(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.automatic.value = false;
  }

  /** Downloads have to be selected and compared too. Keep newer changes dirty during a slow file picker. */
  confirm(snapshot: Snapshot, handle: DriveHandle | null): void {
    this.pause();
    this.file = handle;
    this.linked.value = !!handle;
    this.verified = snapshot;
    this.unverified = false;
    this.dirty.value = this.encrypting.peek() || snapshot !== this.latest.peek() || this.issue.peek() === 'encryptFailed';
    if (this.issue.peek() !== 'encryptFailed') this.issue.value = null;
  }

  close(): void {
    this.active = false;
    this.pause();
    this.stop();
    this.file = null;
    this.meta.dispose();
    this.client.close();
  }
}
