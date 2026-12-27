/** Decoded recordings are much larger than the downloads. Playing and fading sources hold
 * their own references, so eviction here never interrupts a live source. */
export class RecordingCache<T extends Pick<AudioBuffer, 'length' | 'numberOfChannels'> = AudioBuffer> {
  private ready = new Map<string, T>();
  private pending = new Map<string, Promise<T | null>>();
  private bytes = 0;

  // Room for about two of the campaign recordings at 44.1 kHz.
  constructor(private readonly limit = 80 * 1024 * 1024) {}

  get size(): number { return this.ready.size + this.pending.size; }
  get decodedBytes(): number { return this.bytes; }

  private cost(buffer: T): number {
    return buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
  }

  load(file: string, fetchBuffer: () => Promise<T | null>): Promise<T | null> {
    const cached = this.ready.get(file);
    if (cached) {
      this.ready.delete(file);
      this.ready.set(file, cached);
      return Promise.resolve(cached);
    }
    const running = this.pending.get(file);
    if (running) return running;
    // A failed request can be retried on the next visit. An old load cannot replace a newer one.
    const task = Promise.resolve().then(fetchBuffer).catch(() => null).then((buffer) => {
      if (this.pending.get(file) !== task) return buffer;
      this.pending.delete(file);
      if (!buffer || this.cost(buffer) > this.limit) return buffer;
      this.ready.set(file, buffer);
      this.bytes += this.cost(buffer);
      for (const key of this.ready.keys()) {
        if (this.bytes <= this.limit) break;
        this.delete(key);
      }
      return buffer;
    });
    this.pending.set(file, task);
    return task;
  }

  delete(file: string): void {
    this.pending.delete(file);
    const cached = this.ready.get(file);
    if (cached) this.bytes -= this.cost(cached);
    this.ready.delete(file);
  }

  clear(): void {
    this.pending.clear();
    this.ready.clear();
    this.bytes = 0;
  }
}
