import '@fontsource/jost/300.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '../ui/styles.css';
import '../ui/screens.css';
import '../ui/training.css';
import { initAudio } from '../audio';
import { playWorld } from '../data/bonus';
import { BONUS_IDS, DIFFICULTIES, WORLD_IDS, type DifficultyId, type PlayId } from '../data/types';
import { mount } from '../ui/App';
import { Game } from './game';
import * as S from './store';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('stage') as HTMLCanvasElement;

function webgl2(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

async function boot(): Promise<void> {
  const game = new Game(canvas);
  game.devAnywhere = params.get('dev') === '1';
  if (params.get('debug') === '1' || import.meta.env.MODE === 'test') (await import('./debug')).installDebug(game);
  initAudio(game);
  mount(document.getElementById('ui')!, game, webgl2());
  // Jost is bundled; waiting for it (briefly) means the title never reflows from a fallback face.
  await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]);
  // A test or screenshot may already have started a stage through the debug API while the font loaded.
  if (S.screen.value === 'loading') S.screen.value = 'title';
  // Tests and screenshots may ask for a stage directly: ?debug=1&world=greece&difficulty=superEasy&seed=3
  const world = params.get('world');
  if (params.get('debug') === '1' && world && ([...WORLD_IDS, ...BONUS_IDS] as readonly string[]).includes(world) && playWorld(world as PlayId)) {
    const difficulty = params.get('difficulty') ?? 'superEasy';
    const seed = params.get('seed');
    game.startStage(world as PlayId, (DIFFICULTIES as readonly string[]).includes(difficulty) ? (difficulty as DifficultyId) : 'superEasy', seed ? { seed: Number(seed) } : {});
  }
  document.documentElement.dataset.booted = '1';
}

void boot();
