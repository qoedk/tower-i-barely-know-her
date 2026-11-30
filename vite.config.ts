import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { pwa } from './tools/pwa/plugin';
import pkg from './package.json';

// BASE_PATH lets the same build serve from GitHub Pages (/tower-i-barely-know-her/)
// or from a file-relative wrapper later (§4.4). Default is relative.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [preact(), pwa()],
  // The run log stamps each record with the version it was played on (decision 51).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2022', sourcemap: true },
});
