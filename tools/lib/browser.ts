// Shared by the screenshot and performance tools: a private Vite server on a free port and a Chromium that can
// draw WebGL without a display. The approach is that of tools/shot.mjs.
import { chromium, type Browser, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { createServer, preview } from 'vite';
import type { Planned } from '../sim/plan';

export interface Served { url: string; built: boolean; close(): Promise<void> }

/** Serve the game on a free port: the production build in dist/ when `preferBuild` and it exists, else the dev server. */
export async function serve(preferBuild = false): Promise<Served> {
  if (preferBuild && existsSync('dist/index.html')) {
    const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: 'error' });
    return { url: server.resolvedUrls!.local[0]!, built: true, close: () => new Promise<void>((ok) => server.httpServer.close(() => ok())) };
  }
  const server = await createServer({ server: { port: 0, strictPort: false, forwardConsole: false }, logLevel: 'error', clearScreen: false });
  await server.listen();
  return { url: server.resolvedUrls!.local[0]!, built: false, close: () => server.close() };
}

/** Launch Chromium; E2E_CHROMIUM_PATH points at a machine's own build. macOS needs Metal for WebGL, elsewhere software GL is the safe default. */
export function launch(extraArgs: string[] = []): Promise<Browser> {
  const mac = process.platform === 'darwin';
  return chromium.launch({
    executablePath: process.env.E2E_CHROMIUM_PATH || undefined,
    args: [
      ...(mac ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']),
      ...extraArgs,
    ],
  });
}

/** Collect console errors and page errors, ignoring the software GL driver's chatter. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** The slice of window.__game (src/app/debug.ts) the tools use. */
export interface DebugApi {
  start(world: string, difficulty: string, seed?: number): void;
  place(tower: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  choose(id: number, choice: string): boolean;
  play(): boolean;
  dev(action: string, n?: number, s?: string): boolean;
  advance(ticks: number): void;
  pause(on: boolean): void;
  setSpeed(n: number): void;
  drawCalls(): number;
  state(): { phase: string | null; wave: number; towers: { id: number; def: string; x: number; z: number }[]; enemies: { id: number; kind: string; hp: number; dist: number }[] };
}

/** Open the game with the debug API and wait until it is ready. */
export async function openGame(page: Page, url: string): Promise<void> {
  // tsx compiles with esbuild's keepNames, which wraps named functions in a helper the page does not have.
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.goto(`${url}?debug=1`);
  await page.waitForFunction(() => '__game' in window, null, { timeout: 60_000 });
}

/** Start a Super Easy stage (the only mode with dev actions) and stand a planned build on it. Returns how many towers stood. */
export function startWithBuild(page: Page, worldId: string, seed: number, plan: Planned[]): Promise<number> {
  return page.evaluate(async ([w, s, towers]) => {
    const g = (window as unknown as { __game: DebugApi }).__game;
    g.start(w, 'superEasy', s);
    await new Promise((ok) => setTimeout(ok, 400));
    g.dev('coins', 1_000_000);
    let stood = 0;
    for (const t of towers) {
      if (!g.place(t.def, t.x, t.z)) continue;
      stood++;
      const id = g.state().towers.find((o) => o.x === t.x && o.z === t.z)!.id;
      for (let i = 0; i < t.tier; i++) g.upgrade(id);
      if (t.power) g.choose(id, t.power);
    }
    return stood;
  }, [worldId, seed, plan] as const);
}
