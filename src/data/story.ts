/**
 * §12.5 Her story. One chapter is revealed for each world cleared, in order; the words live in strings
 * under `story.<n>` (1-based).
 */
export const STORY = { chapters: 7 };

/** Chapters visible to a player who has cleared this many worlds. */
export function chaptersRevealed(worldsCleared: number): number {
  return Math.max(0, Math.min(STORY.chapters, worldsCleared));
}
