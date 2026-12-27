import { effect } from '@preact/signals';
import { playWorld } from '../data/bonus';
import { BONUS_IDS, WORLD_IDS, type PlayId } from '../data/types';
import { briefingWorld } from '../ui/nav';
import type { Game } from './game';
import * as S from './store';

/**
 * The address says where the player is (`?page=briefing&map=egypt`), so the browser's Back and Forward move
 * between screens. Each history entry carries the addresses that led to it: going to one of them again, by any
 * button in the game, steps back to it instead of adding another entry.
 */
const PAGES: readonly S.Screen[] = ['title', 'profiles', 'map', 'briefing', 'stage', 'shop', 'codex', 'achievements', 'settings', 'credits'];
const NEEDS_PROFILE: readonly S.Screen[] = ['map', 'briefing', 'stage', 'shop', 'codex', 'achievements'];

function address(game: Game): string {
  // A reload after protected play must never start the local player's stage. Keep map choices out of history.
  if (game.drive.value) return location.pathname + '?page=profiles';
  const screen = S.screen.value;
  const map = screen === 'briefing' ? briefingWorld.value : screen === 'stage' ? game.session?.sim.config.world : undefined;
  const url = new URL(location.href);
  url.searchParams.delete('page');
  url.searchParams.delete('map');
  if (screen !== 'title') url.searchParams.set('page', screen);
  if (map) url.searchParams.set('map', map);
  return url.pathname + url.search;
}

/** Put the game on the screen the address asks for, or the nearest one that can be shown. */
function show(game: Game): void {
  const params = new URLSearchParams(location.search);
  const map = params.get('map');
  let page = PAGES.find((p) => p === params.get('page')) ?? 'title';
  const world = ([...WORLD_IDS, ...BONUS_IDS] as readonly string[]).includes(map ?? '') && playWorld(map as PlayId) ? (map as PlayId) : null;

  if (page === 'stage' && map === 'training') {
    if (!game.session?.sim.practice) game.startTraining();
    return;
  }
  if (NEEDS_PROFILE.includes(page) && !game.meta.profile.value) page = 'title';
  if (page === 'stage') {
    if (game.session && game.session.sim.config.world === world) return;
    // A stage is only re-entered through its saved run; otherwise its briefing is the way in.
    if (world && game.savedRun()?.world === world && game.continueRun()) return;
    page = 'briefing';
  }
  if (page === 'briefing') {
    if (world) briefingWorld.value = world;
    else page = 'map';
  }
  if (game.session || S.screen.value !== page) game.quit(page);
}

/** Restore the screen in the address, then keep the two in step. Call once, when loading is over. */
export function installHistory(game: Game): void {
  const stack = (): string[] => (history.state as { stack?: string[] } | null)?.stack ?? [];
  const replace = (url: string): void => {
    const before = stack().slice(0, -1);
    history.replaceState({ stack: [...before, url] }, '', url);
  };
  /** True between asking the browser to step back and its saying that it has. */
  let stepping = false;
  /** True while the next screen change corrects the current entry rather than adding one. */
  let correcting = true;

  const sync = (): void => {
    if (S.screen.value === 'loading') return;
    const url = address(game);
    if (stepping) return;
    const trail = stack();
    if (correcting) {
      correcting = false;
      replace(url);
      return;
    }
    if (trail.at(-1) === url) return;
    const at = trail.lastIndexOf(url);
    if (at >= 0) {
      stepping = true;
      history.go(at - (trail.length - 1));
    } else history.pushState({ stack: [...trail, url] }, '', url);
  };

  window.addEventListener('popstate', () => {
    game.drivePanel.value = null;
    if (stepping) {
      stepping = false;
      sync();
      return;
    }
    if (game.scenery.peek()) game.cancelLoad(true);
    show(game);
    if (game.scenery.peek()) return;
    // A stage takes a moment to fall away: its entry is already right, and the screen will catch up with it.
    if (S.screen.value === 'stage' && new URLSearchParams(location.search).get('page') !== 'stage') return;
    replace(address(game));
  });

  if (S.screen.value === 'loading') {
    show(game);
    if (S.screen.peek() === 'loading' && !game.scenery.peek()) S.screen.value = 'title';
  }
  effect(sync);
}
