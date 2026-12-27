/** Where saves live. localStorage today; a native wrapper can swap this out later (§4.4). */
export interface SaveBackend {
  /** Distinguish a missing key from a denied read on browser storage. */
  readonly readFailed?: boolean;
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys(): string[];
}

const PREFIX = 'tibkh:';

export class LocalStorageBackend implements SaveBackend {
  readFailed = false;
  get(key: string): string | null {
    this.readFailed = false;
    try { return localStorage.getItem(PREFIX + key); }
    catch { this.readFailed = true; return null; }
  }
  set(key: string, value: string): void {
    try { localStorage.setItem(PREFIX + key, value); } catch { /* storage full or blocked: the game carries on unsaved */ }
  }
  remove(key: string): void {
    try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  }
  keys(): string[] {
    try {
      return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length));
    } catch { return []; }
  }
}

export class MemoryBackend implements SaveBackend {
  private m = new Map<string, string>();
  get(key: string): string | null { return this.m.get(key) ?? null; }
  set(key: string, value: string): void { this.m.set(key, value); }
  remove(key: string): void { this.m.delete(key); }
  keys(): string[] { return [...this.m.keys()]; }
}
