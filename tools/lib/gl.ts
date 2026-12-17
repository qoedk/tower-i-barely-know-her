// Chromium launch options that draw WebGL on the machine's graphics card, headless or not. Every tool and the browser
// tests use them. WSL (/dev/dxg) goes through Mesa's D3D12 driver, without WAYLAND_DISPLAY: when that is set, Chrome 150
// and later try WSLg's Wayland for EGL, find no usable config and lose the card
// (https://github.com/heygen-com/hyperframes/pull/5591). A machine
// without a card (CI) draws in software, as does E2E_GPU=0.
import { existsSync } from 'node:fs';

export interface GlLaunch { args: string[]; env?: Record<string, string> }

export const wslGpu = existsSync('/dev/dxg') && process.env.E2E_GPU !== '0';

export function glLaunch(): GlLaunch {
  if (process.platform === 'darwin' && process.env.E2E_GPU !== '0') return { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] };
  if (!wslGpu) return { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(process.env)) if (value !== undefined && name !== 'WAYLAND_DISPLAY') env[name] = value;
  return {
    args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-software-rasterizer'],
    env: { ...env, GALLIUM_DRIVER: 'd3d12', MESA_D3D12_DEFAULT_ADAPTER_NAME: 'NVIDIA' },
  };
}
