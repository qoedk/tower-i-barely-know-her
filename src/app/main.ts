import './validation';
import '@fontsource/jost/300.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '../ui/styles.css';
import '../ui/screens.css';
import '../ui/drive.css';
import '../ui/training.css';
import { initAudio } from '../audio';
import { playWorld } from '../data/bonus';
import { BONUS_IDS, DIFFICULTIES, WORLD_IDS, type DifficultyId, type PlayId } from '../data/types';
import { prepareArt } from '../render/art';
import { mount } from '../ui/App';
import { Game } from './game';
import { watchDrive } from './drive';
import { installHistory } from './history';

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
  // Never expose a drive session to the debug bridge, an embedding page or an insecure context.
  game.canDrive = window.isSecureContext && window.top === window && !game.devAnywhere && params.get('debug') !== '1' && import.meta.env.MODE !== 'test';
  if (params.get('debug') === '1' || import.meta.env.MODE === 'test') {
    // The test API can start any world and issue commands in the same JavaScript task.
    const [debug] = await Promise.all([import('./debug'), prepareArt('training')]);
    debug.installDebug(game);
  }
  if (game.canDrive) watchDrive(game);
  initAudio(game);
  mount(document.getElementById('ui')!, game, webgl2());
  // Jost is bundled; waiting for it (briefly) means the title never reflows from a fallback face.
  await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]);
  // Leaves a stage alone if a test or screenshot started one through the debug API while the font loaded.
  installHistory(game);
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
