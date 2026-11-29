// Render a handful of the game's synthesised effects to WAV through its own offline renderer
// (src/audio/offline.ts), the same path the audio tests use. Output: tools/promo/out/sfx/<id>.wav
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { SFX_IDS } from './timeline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out/sfx');
mkdirSync(out, { recursive: true });
const server = await createServer({ root: resolve(here, '../..'), server: { port: 0, strictPort: false }, logLevel: 'error', clearScreen: false });
await server.listen();
const exe = process.env.PROMO_CHROMIUM || process.env.E2E_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath: exe });
try {
  const page = await browser.newPage();
  await page.goto(`${server.resolvedUrls.local[0]}?debug=1`);
  await page.waitForFunction(() => '__game' in window, null, { timeout: 60000 });
  for (const id of SFX_IDS) {
    const b64 = await page.evaluate(async (sound) => {
      const { renderSound } = await import('/src/audio/offline.ts');
      const { buffer } = await renderSound(sound);
      const n = buffer.length;
      const ch = [buffer.getChannelData(0), buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0)];
      const bytes = new Uint8Array(44 + n * 4);
      const v = new DataView(bytes.buffer);
      const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true);
      v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, buffer.sampleRate, true);
      v.setUint32(28, buffer.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
      str(36, 'data'); v.setUint32(40, n * 4, true);
      for (let i = 0; i < n; i++)
        for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(s);
    }, id);
    writeFileSync(join(out, `${id}.wav`), Buffer.from(b64, 'base64'));
    console.log(`sfx: ${id}`);
  }
} finally {
  await browser.close();
  await server.close();
}
