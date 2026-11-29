/**
 * Voice management (§15.4): at most 16 voices at once, a minimum gap between two plays of the same sound, and
 * (for the battle's repeated sounds) at most a few voices per family, so that a busy wave cannot pile up.
 * Pure bookkeeping; the mixer does the fading when a voice is stolen.
 */
export const MAX_VOICES = 16;

export interface VoiceSlot<T> { type: string; end: number; prio: number; handle: T; group: string | null }

export class VoiceLimiter<T = unknown> {
  private slots: VoiceSlot<T>[] = [];
  private lastPlayed = new Map<string, number>();

  constructor(readonly max = MAX_VOICES) {}

  get active(): number { return this.slots.length; }

  /** Voices of one group still sounding at `now`, or of every group if none is named. */
  count(now: number, group?: string): number {
    let n = 0;
    for (const s of this.slots) if (s.end > now && s.group !== null && (group === undefined || s.group === group)) n++;
    return n;
  }

  /**
   * Ask to play. Returns null if the sound must be dropped (too soon after its last play, or every voice
   * is busy with something at least as important); otherwise an object carrying any voice that has to be
   * cut short to make room. Times are in seconds, `gap` in milliseconds. A sound in a `group` also gives way
   * within it: once `groupMax` of that group are sounding, the one nearest its end is cut for the newcomer.
   */
  request(type: string, now: number, prio: number, gap: number, group: string | null = null, groupMax = Infinity): { stolen: T | null } | null {
    this.slots = this.slots.filter((s) => s.end > now);
    const last = this.lastPlayed.get(type);
    if (last !== undefined && now - last < gap / 1000 - 1e-9) return null;
    let stolen: T | null = null;
    const peers = group === null ? [] : this.slots.filter((s) => s.group === group);
    if (peers.length >= groupMax) {
      const victim = peers.reduce((a, b) => (b.end < a.end ? b : a));
      stolen = victim.handle;
      this.slots.splice(this.slots.indexOf(victim), 1);
    } else if (this.slots.length >= this.max) {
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
  add(type: string, end: number, prio: number, handle: T, group: string | null = null): void {
    this.slots.push({ type, end, prio, handle, group });
  }

  clear(): void {
    this.slots = [];
    this.lastPlayed.clear();
  }
}
