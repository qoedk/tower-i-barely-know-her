import { expect, type Page } from '@playwright/test';

/** Shape of window.__game used by the journeys (see src/app/debug.ts). */
export interface GameState {
  screen: string; phase: string | null; wave: number; coins: number; lives: number; maxLives: number; tick: number; hash: string;
  towers: { id: number; def: string; x: number; z: number; tier: number; power: string | null; powerCd: number; spent: number }[];
  enemies: { id: number; kind: string; hp: number }[]; eggs: boolean[]; result: { won: boolean } | null;
}

/** Open the game with the debug API and collect console errors and warnings. */
export async function boot(page: Page, query = ''): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (m) => {
    // Headless Chromium's software GL logs driver performance notes when Playwright reads pixels; those are not ours.
    if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver Message')) problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${String(e)}`));
  await page.goto(`./?debug=1${query}`);
  await expect(page.locator('html[data-booted="1"]')).toBeAttached({ timeout: 60_000 });
  await page.waitForFunction(() => '__game' in window, null, { timeout: 60_000 });
  return problems;
}

export const state = (page: Page): Promise<GameState> => page.evaluate(() => (window as never as { __game: { state(): GameState } }).__game.state());

/** Call a method on window.__game. */
export function call<T = unknown>(page: Page, method: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(([m, a]) => {
    const g = (window as never as { __game: Record<string, (...x: unknown[]) => unknown> }).__game;
    return g[m as string]!(...(a as unknown[])) as never;
  }, [method, args] as const) as Promise<T>;
}

/** Advance the simulation in chunks until a predicate on the state holds. */
export async function advanceUntil(page: Page, pred: (s: GameState) => boolean, maxTicks = 60 * 60 * 20): Promise<GameState> {
  let s = await state(page);
  for (let done = 0; done < maxTicks && !pred(s); done += 300) {
    await call(page, 'advance', 300);
    s = await state(page);
  }
  expect(pred(s), `state never satisfied predicate; ended in phase ${s.phase} wave ${s.wave}`).toBe(true);
  return s;
}
