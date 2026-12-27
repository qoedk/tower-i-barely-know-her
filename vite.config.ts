import { defineConfig } from 'vite';
import prefresh from '@prefresh/vite';
import { pwa } from './tools/pwa/plugin.ts';
import pkg from './package.json' with { type: 'json' };

// BASE_PATH lets the same build serve from GitHub Pages (/tower-i-barely-know-her/)
// or from a file-relative wrapper later (§4.4). Default is relative.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  // Vite handles Preact JSX directly. Keep live component updates and the debugger for development
  // without loading a prerendering pipeline into a game that always runs in the browser.
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  optimizeDeps: { include: ['preact', 'preact/jsx-runtime', 'preact/jsx-dev-runtime', 'preact/debug'] },
  plugins: [
    prefresh(),
    {
      name: 'preact-debug',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler: () => [{ tag: 'script', attrs: { type: 'module' }, children: "import 'preact/debug'", injectTo: 'head-prepend' }],
      },
    },
    pwa(),
  ],
  // The run log stamps each record with the version it was played on (decision 51).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2022', sourcemap: true },
});
