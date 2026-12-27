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

/**
 * A finger on an element: down, held for `hold` ms (optionally straying `stray` pixels sideways first), then lifted.
 * The events are made by hand so that the same press runs in every browser; `click` adds the click that some
 * browsers send when the finger lifts, which the game has to cope with either way.
 */
export async function press(page: Page, testid: string, hold: number, opts: { stray?: number; click?: boolean } = {}): Promise<void> {
  const el = page.getByTestId(testid);
  // Schedule both timers in the page. A slow Playwright round trip must not turn a short tap into a hold.
  await el.evaluate(async (button, { hold, stray, click }) => {
    const b = button.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, pointerType: 'touch', pointerId: 7, isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 };
    button.dispatchEvent(new PointerEvent('pointerdown', at));
    if (stray) button.dispatchEvent(new PointerEvent('pointermove', { ...at, clientX: at.clientX + stray }));
    await new Promise((resolve) => setTimeout(resolve, hold));
    button.dispatchEvent(new PointerEvent('pointerup', at));
    if (click) button.dispatchEvent(new MouseEvent('click', at));
  }, { hold, ...opts });
}

/** Load the game afresh on its title. A plain reload stays on the screen the address names. */
export async function reopen(page: Page): Promise<void> {
  const url = new URL(page.url());
  url.searchParams.delete('page');
  url.searchParams.delete('map');
  await page.goto(url.href);
}
