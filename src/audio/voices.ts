/**
 * Voice management (§15.4): at most 16 voices at once and a minimum gap between two plays of the same
 * sound. Pure bookkeeping; the engine does the fading when a voice is stolen.
 */
export const MAX_VOICES = 16;

export interface VoiceSlot<T> { type: string; end: number; prio: number; handle: T }

export class VoiceLimiter<T = unknown> {
  private slots: VoiceSlot<T>[] = [];
  private lastPlayed = new Map<string, number>();

  constructor(readonly max = MAX_VOICES) {}

  get active(): number { return this.slots.length; }

  /**
   * Ask to play. Returns null if the sound must be dropped (too soon after its last play, or every voice
   * is busy with something at least as important); otherwise an object carrying any voice that has to be
   * cut short to make room. Times are in seconds, `gap` in milliseconds.
   */
  request(type: string, now: number, prio: number, gap: number): { stolen: T | null } | null {
    this.slots = this.slots.filter((s) => s.end > now);
    const last = this.lastPlayed.get(type);
    if (last !== undefined && now - last < gap / 1000 - 1e-9) return null;
    let stolen: T | null = null;
    if (this.slots.length >= this.max) {
      // Steal the least important voice, and among equals the one closest to finishing.
      let victim = 0;
      for (let i = 1; i < this.slots.length; i++) {
        const a = this.slots[i]!;
        const b = this.slots[victim]!;
        if (a.prio < b.prio || (a.prio === b.prio && a.end < b.end)) victim = i;
      }
      if (this.slots[victim]!.prio > prio) return null;
      stolen = this.slots[victim]!.handle;
      this.slots.splice(victim, 1);
    }
    this.lastPlayed.set(type, now);
    return { stolen };
  }

  /** Record the voice that a granted request started. */
  add(type: string, end: number, prio: number, handle: T): void {
    this.slots.push({ type, end, prio, handle });
  }

  clear(): void {
    this.slots = [];
    this.lastPlayed.clear();
  }
}
