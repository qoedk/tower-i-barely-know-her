import { effect } from '@preact/signals';
import type { Game } from '../app/game';
import { screen, settings, speed } from '../app/store';
import type { StageId } from '../data/types';
import { AudioEngine } from './engine';
import type { BattleReport, BattleSpec } from './lab';
import { SCENE_IDS, type BedId } from './manifest';
import type { SoundReport } from './measure';
import { renderBed, renderSound, type RenderStats } from './offline';
import { SOUNDS, listSounds } from './sounds';

/**
 * Audio entry point. `initAudio(game)` wires the engine to the simulation's events and to the settings;
 * the `audio` object is what the interface calls. Everything is safe to call before the player has
 * touched the page, or in a browser with no Web Audio at all: it simply does nothing yet.
 *
 * How it works, and where each sound's parameters live: .claude/rules/audio.md.
 */
const engine = new AudioEngine();
let started = false;

export const audio = {
  /** Every sound effect, for the Sound Test screen. Names are under `sound.<id>` in the strings. */
  listSounds,
  /** Play a sound effect by id with its demonstration parameters. */
  playSound(id: string): void {
    engine.unlock();
    engine.play({ id, own: true });
  },
  /** Every music bed, for the Sound Test screen. Names are under `track.<id>`; `source` says whether it is a recording or procedural. */
  listTracks: (): { id: string; world: string; role: string; source: string }[] => engine.listTracks(),
  /** Audition a music bed. The current scene's music steps aside until `stopTrack`. */
  playTrack(id: string): void {
    engine.unlock();
    engine.playTrack(id);
  },
  stopTrack(): void {
    engine.stopTrack();
  },
  /** Choose the music: the menu theme, a world's bed, or null for none. Stages set their own world. */
  setScene(scene: 'menu' | StageId | null): void {
    engine.setScene(scene);
  },
  /** Interface feedback: hover, click, place, invalid, coin, tick, star, rankUp, unlock, egg and so on (`ui.<name>`). */
  ui(name: string): void {
    engine.play({ id: `ui.${name}`, own: true });
  },
  /** The MusicDirector, for anything that wants a note in the current key. */
  director: engine.director,
};

/** Hooks for the browser tests, which listen with numbers because nobody here has ears (§15.6). */
export interface AudioDebug {
  sounds(): string[];
  scenes(): string[];
  renderSound(id: string): Promise<RenderStats>;
  renderBed(scene: BedId): Promise<RenderStats>;
  state(): { context: string; scene: string | null; manifest: boolean; tracks: number };
  api: typeof audio;
  /** Play the last six seconds of effects backwards, as the Hourglass does; resolves true if anything played. */
  yesterday(): Promise<boolean>;
  /** Why the last `yesterday()` did or did not play. */
  yesterdayWhy(): string;
  /** The Training Ground's rotation through the other beds: what is playing, how many changes so far, how many recordings are held; given timings, sets them. */
  rotation(times?: { lead?: number; hold?: number; fade?: number; preload?: number }): {
    bed: string | null;
    count: number;
    held: number;
  };
  /** One effect as heard through the effects bus: level, length, brightness and attack. */
  analyse(id: string): Promise<SoundReport>;
  /** A busy battle replayed offline through the engine's mixer, with music: stems, ratio and voices. */
  battle(spec: BattleSpec): Promise<BattleReport>;
}

export function initAudio(game: Game): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  const unlock = (): void => engine.unlock();
  // Browsers only allow sound after a gesture. Keep listening: a context can be suspended again later.
  // iOS Safari only counts the end of a touch (or a click) as the gesture; the start of one is not enough there.
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const)
    window.addEventListener(type, unlock, { capture: true, passive: true });
  const unlockLate = (): void => {
    if (!engine.running) engine.unlock();
  };
  for (const type of ['pointerup', 'touchend', 'click'] as const)
    window.addEventListener(type, unlockLate, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => engine.setSuspended(document.hidden));

  effect(() => {
    const s = settings.value;
    engine.setLevels({ master: s.master, music: s.music, sfx: s.sfx, muted: s.muted });
  });
  effect(() => engine.setSpeed(speed.value));
  // Outside a stage the menu theme plays; inside one the stage's own events choose the world.
  effect(() => {
    const s = screen.value;
    if (s === 'stage') {
      const w = game.session?.sim.config.world;
      if (w) engine.setScene(w);
    } else {
      engine.endStage();
      if (s !== 'loading') engine.setScene('menu');
    }
  });
  game.onEvents((events, sim) => engine.handle(events, sim));
  void engine.loadManifest(import.meta.env.BASE_URL);

  if (new URLSearchParams(location.search).get('debug') === '1') {
    const debug: AudioDebug = {
      sounds: () => Object.keys(SOUNDS),
      scenes: () => [...SCENE_IDS],
      renderSound: async (id) => (await renderSound(id)).stats,
      renderBed: async (scene) => (await renderBed(scene)).stats,
      api: audio,
      yesterday: () => engine.yesterday(),
      yesterdayWhy: () => engine.yesterdayWhy,
      rotation: (times) => engine.rotation(times),
      analyse: async (id) => (await import('./lab')).analyseSound(id),
      battle: async (spec) => (await import('./lab')).analyseBattle(spec),
      state: () => ({
        context: engine.ctx?.state ?? 'none',
        scene: engine.scene,
        manifest: !!engine.manifest,
        tracks: engine.listTracks().length,
      }),
    };
    (window as unknown as { __audio: AudioDebug }).__audio = debug;
  }
}
