import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { pwa } from './tools/pwa/plugin';

// BASE_PATH lets the same build serve from GitHub Pages (/tower-i-barely-know-her/)
// or from a file-relative wrapper later (§4.4). Default is relative.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [preact(), pwa()],
  build: { target: 'es2022', sourcemap: true },
});
