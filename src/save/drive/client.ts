import type { Commands, Reply } from './format';

type Waiter = { finish: (reply: Reply) => void; fail: () => void };

/** No global instance, credentials, timers or handle survive disposing the owning view/session. */
export class DriveWorker {
  private worker: Worker | null;
  private id = 0;
  private pending = new Map<number, Waiter>();

  constructor() {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Reply>) => {
      const job = this.pending.get(e.data.id);
      if (!job) return;
      this.pending.delete(e.data.id);
      if (e.data.result) job.finish(e.data);
      else job.fail();
    };
    this.worker.onmessageerror = () => this.close();
    this.worker.onerror = (e) => { e.preventDefault(); this.close(); };
  }

  run<T extends keyof Commands>(op: T, input: Commands[T]['input']): Promise<Commands[T]['result']> {
    return new Promise((resolve, reject) => {
      const fail = (): void => reject(new Error('drive'));
      if (!this.worker) { fail(); return; }
      const id = ++this.id;
      const timer = setTimeout(() => this.close(), 60_000);
      this.pending.set(id, {
        finish: (reply) => { clearTimeout(timer); resolve(reply.result as Commands[T]['result']); },
        fail: () => { clearTimeout(timer); fail(); },
      });
      try { this.worker.postMessage({ id, op, input }); }
      catch { this.close(); }
    });
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const job of this.pending.values()) job.fail();
    this.pending.clear();
  }
}
