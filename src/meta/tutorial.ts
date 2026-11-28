/**
 * §14.4 tutorial: seven prompts in order, each waiting for one action. It only ever watches; it never stops
 * the player doing something else first. Prompt text lives in strings under `tutorial.<step>`.
 */
export const TUTORIAL_STEPS = ['place', 'play', 'countdown', 'upgrade', 'flyer', 'sell', 'fork'] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

/**
 * Sim events can be passed straight in (`type` and `s` are all that is read). Two extra events come from the
 * interface: 'forkAffordable' when a tower's superpower choice first becomes affordable, and 'skip'.
 */
export interface TutorialEvent { type: string; s?: string }

export interface TutorialState {
  /** Index into TUTORIAL_STEPS; equal to its length when finished. */
  index: number;
  /** Whether the current prompt should be on screen. Some steps stay hidden until their moment arrives. */
  visible: boolean;
  done: boolean;
}

interface StepRule { show?: (e: TutorialEvent) => boolean; done: (e: TutorialEvent) => boolean }

const is = (type: string, s?: string) => (e: TutorialEvent): boolean => e.type === type && (s === undefined || e.s === s);
const either = (...tests: ((e: TutorialEvent) => boolean)[]) => (e: TutorialEvent): boolean => tests.some((t) => t(e));

const RULES: Record<TutorialStep, StepRule> = {
  place: { done: is('towerPlaced') },
  play: { done: either(is('countdown'), is('waveStart')) },
  countdown: { done: is('waveStart') },
  upgrade: { done: is('towerUpgraded') },
  // Shown when the first Flyer appears; finished when one is dealt with, or slips past.
  flyer: { show: is('enemySpawn', 'flyer'), done: either(is('enemyDied', 'flyer'), is('leak', 'flyer')) },
  sell: { done: is('towerSold') },
  fork: { show: is('forkAffordable'), done: is('powerChosen') },
};

const FINISHED: TutorialState = { index: TUTORIAL_STEPS.length, visible: false, done: true };

function at(index: number): TutorialState {
  const step = TUTORIAL_STEPS[index];
  return step ? { index, visible: !RULES[step].show, done: false } : FINISHED;
}

export const tutorialStart = (): TutorialState => at(0);

export function currentTutorialStep(state: TutorialState): TutorialStep | null {
  return state.done ? null : (TUTORIAL_STEPS[state.index] ?? null);
}

/** Advance the tutorial by one event. Returns the same object when nothing changes. */
export function nextTutorialStep(state: TutorialState, event: TutorialEvent): TutorialState {
  if (state.done) return state;
  if (event.type === 'skip' || event.type === 'victory' || event.type === 'defeat') return FINISHED;
  const step = TUTORIAL_STEPS[state.index];
  if (!step) return FINISHED;
  const rule = RULES[step];
  if (!state.visible) return rule.show?.(event) ? { ...state, visible: true } : state;
  return rule.done(event) ? at(state.index + 1) : state;
}
