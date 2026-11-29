import { signal } from '@preact/signals';
import * as S from '../app/store';
import type { WorldId } from '../data/types';

/** Interface-only state: which world the briefing shows, where Back leads, and what is open over a stage. */
export const briefingWorld = signal<WorldId>('greece');
/** The screen Settings and Credits return to. */
export const returnTo = signal<S.Screen>('title');
/** Settings opened from the pause menu sit over the stage, so the stage (and its music) stays where it is. */
export const stageSettings = signal(false);
export type CodexTab = 'towers' | 'enemies' | 'bosses' | 'worlds' | 'curiosities' | 'her';
export const codexTab = signal<CodexTab>('towers');
export const soundTestOpen = signal(false);
/** The Training Ground's lesson list, open over the stage. */
export const lessonListOpen = signal(false);

export function go(screen: S.Screen): void {
  S.screen.value = screen;
}

/** Open Settings or Credits and remember the way back. */
export function openAside(screen: 'settings' | 'credits'): void {
  const from = S.screen.value;
  if (from !== 'settings' && from !== 'credits') returnTo.value = from;
  if (screen === 'settings') soundTestOpen.value = false;
  S.screen.value = screen;
}

export function openBriefing(world: WorldId): void {
  briefingWorld.value = world;
  S.screen.value = 'briefing';
}
