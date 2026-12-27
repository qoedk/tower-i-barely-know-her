import { defineConfig, devices } from '@playwright/test';
import { cpus } from 'node:os';
import { glLaunch, wslGpu } from './tools/lib/gl';

// LIVE_URL points the same tests at the deployed site for the smoke test (§19.5).
const liveUrl = process.env.LIVE_URL;
const all = process.env.E2E_ALL_BROWSERS === '1';
// A fixed default port, overridable so parallel checkouts on one machine never test each other's build.
const port = Number(process.env.E2E_PORT ?? 4173);
// Lets a machine with its own Chromium build (a cloud container) run the suite without a browser download.
const chromiumPath = process.env.E2E_CHROMIUM_PATH;
// Use the same headless graphics backend as the browser tools. Keep the lower worker count on shared Macs.
const gpu = !liveUrl && (wslGpu || (process.platform === 'darwin' && process.env.E2E_GPU !== '0'));
// Firefox and WebKit follow Mesa's driver setting, which the shell may already point at the card.
if (process.env.E2E_GPU === '0') process.env.GALLIUM_DRIVER = 'llvmpipe';

export default defineConfig({
  testDir: 'tests/e2e',
  // The suite draws WebGL in software and often shares its machine with other checkouts, so a test is given
  // room rather than a retry: generous time limits, and no more workers than the processor can keep drawing for.
  timeout: 240_000,
  expect: { timeout: 15_000 },
  workers: process.env.E2E_WORKERS
    ? Number(process.env.E2E_WORKERS)
    : Math.max(1, Math.floor(cpus().length / (gpu && wslGpu ? 1 : 2))),
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: liveUrl ?? new URL(process.env.BASE_PATH ?? './', `http://localhost:${port}/`).href,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: liveUrl
    ? undefined
    : // Ready when Vite prints its address. A `port` or `url` here makes Playwright first probe the port, and under
      // WSL's mirrored networking a connect to a closed 127.0.0.1 port gets no reply, so the probe hangs for ~130 s.
      // --strictPort makes a taken port fail the run instead.
      { command: `bun run preview --port ${port} --strictPort`, wait: { stdout: /Local:\s+http/ } },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { ...(gpu ? glLaunch() : {}), ...(chromiumPath ? { executablePath: chromiumPath } : {}) },
      },
    },
    ...(all
      ? [
          {
            name: 'firefox',
            use: {
              ...devices['Desktop Firefox'],
              // Headless Firefox on a machine without a graphics card refuses WebGL2 ("AllowWebgl2:false");
              // these prefs let it use its software renderer, as Chromium and WebKit already do.
              launchOptions: {
                // CI runs Firefox headed inside a virtual display, where its software WebGL works.
                headless: process.env.E2E_FIREFOX_HEADED !== '1',
                firefoxUserPrefs: {
                  'webgl.force-enabled': true,
                  'webgl.disabled': false,
                  'gfx.webrender.software': true,
                  // A scripted click is not always counted as the gesture that unlocks audio.
                  'media.autoplay.default': 0,
                  'media.autoplay.blocking_policy': 0,
                },
              },
            },
          },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],
});
