import type { JSX } from 'preact';

/** One original single-weight line icon set (§5.8). 24×24 grid, stroke 1.6, no fills. */
const PATHS: Record<string, string> = {
  lives: 'M8 21V9l4-5 4 5v12M6 21h12M10 13h4M12 9v1',
  coin: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v8M9.5 10h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3H15',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  fast: 'M4 6l8 6-8 6zM12 6l8 6-8 6z',
  next: 'M5 5l9 7-9 7zM18 5v14',
  settings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  up: 'M12 19V6M6 11l6-6 6 6',
  down: 'M12 5v13M6 13l6 6 6-6',
  sell: 'M4 12l8-8h8v8l-8 8zM16 8h.01',
  target: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 9a3 3 0 100 6 3 3 0 000-6zM12 2v4M12 18v4M2 12h4M18 12h4',
  lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  star: 'M12 4l2.4 5.2 5.6.6-4.2 3.9 1.2 5.6L12 16.6 7 19.3l1.2-5.6L4 9.8l5.6-.6z',
  favour: 'M12 3l2 6 6 1-4.5 4 1.5 6-5-3.5L7 20l1.5-6L4 10l6-1z',
  armour: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
  ward: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7l4 5-4 5-4-5z',
  air: 'M3 14c4-6 8-6 9-2 1-4 5-4 9 2M12 12v6',
  runner: 'M14 5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM8 21l3-6-2-3 3-3 3 3 3 1M11 15l4 2 1 4',
  soldier: 'M10 4a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM10 8v7M7 21l3-6 3 6M7 11h6M17 3v18M15.5 5.5L17 3l1.5 2.5',
  shieldbearer: 'M12 6a6 6 0 100 12 6 6 0 000-12zM12 10v4M7 3a1.3 1.3 0 100 2.6A1.3 1.3 0 007 3zM5 21l1-3M19 21l-1-3',
  flyer: 'M2 9c4 0 7 2 10 6 3-4 6-6 10-6-2 5-5 8-10 9-5-1-8-4-10-9zM12 9v3',
  brute: 'M7 9h10v8H7zM9 9V5h6v4M4 10v6M20 10v6M9 17v4M15 17v4',
  miniBoss: 'M6 20V10l6-6 6 6v10zM9 13h.01M15 13h.01M10 17h4',
  boss: 'M4 20V9l4 3 4-8 4 8 4-3v11zM9 15h.01M15 15h.01M10 18h4',
  archer: 'M6 4c6 3 6 13 0 16M6 4v16M4 12h14M15 9l3 3-3 3',
  catapult: 'M4 19h16M6 19l6-9 6 9M12 10L18 4M16 3h3v3',
  frost: 'M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2',
  storm: 'M13 3L6 13h5l-1 8 8-11h-5z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  arcane: 'M12 3l8 5v8l-8 5-8-5V8zM12 9a3 3 0 100 6 3 3 0 000-6z',
  bell: 'M6 17c1-2 1-4 1-7a5 5 0 0110 0c0 3 0 5 1 7zM10 20a2 2 0 004 0M12 3v2',
  tide: 'M3 9c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 15c2-3 4-3 6 0s4 3 6 0 4-3 6 0',
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  crane: 'M3 16l7-4 2-8 3 7 6-3-5 8-6 1zM10 12l5 5',
  gust: 'M3 9h10a3 3 0 10-3-3M3 14h14a3 3 0 11-3 3M3 19h6',
  fallingStar: 'M14 10l2-6 2 6 4 2-4 2-2 4-2-4-4-2zM3 21l7-7M5 15l3-3',
  stillness: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9v6M15 9v6',
  champion: 'M12 3a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM7 21v-7l-2-3 4-2h6l4 2-2 3v7M19 5v12',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  restart: 'M5 12a7 7 0 107-7H8M8 2L5 5l3 3',
};

export function Icon({ name, size = 20, label }: { name: string; size?: number; label?: string }): JSX.Element {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role={label ? 'img' : 'presentation'} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <path d={PATHS[name] ?? PATHS.close} />
    </svg>
  );
}

export const hasIcon = (name: string): boolean => name in PATHS;
