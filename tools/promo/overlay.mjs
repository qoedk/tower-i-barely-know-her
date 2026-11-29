// Render the caption track (tools/promo/overlay.html) as transparent PNG frames.
//   node tools/promo/overlay.mjs              1920x1080 into tools/promo/out/overlay
//   node tools/promo/overlay.mjs --vertical   1080x1920 into tools/promo/out/overlay-v
import { chromium } from '@playwright/test';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as T from './timeline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const vertical = process.argv.includes('--vertical');
const out = join(here, 'out', vertical ? 'overlay-v' : 'overlay');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const exe = process.env.PROMO_CHROMIUM || process.env.E2E_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: vertical ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(here, 'overlay.html')).href);
await page.evaluate(([t, v]) => window.init(t, v), [{ CAPTIONS: T.CAPTIONS, PLACES: T.PLACES, END: T.END }, vertical]);
const n = Math.round(T.DURATION * T.FPS);
let blank = '';
for (let i = 0; i < n; i++) {
  const file = join(out, `${String(i).padStart(5, '0')}.png`);
  const any = await page.evaluate((t) => window.setTime(t), i / T.FPS);
  if (!any && blank) copyFileSync(blank, file);
  else {
    await page.screenshot({ path: file, omitBackground: true });
    if (!any) blank = file;
  }
}
await browser.close();
console.log(`overlay: ${n} frames in ${out}`);
