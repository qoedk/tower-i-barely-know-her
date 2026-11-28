import '@fontsource/jost/300.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '../ui/styles.css';
import { initAudio } from '../audio';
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
  S.screen.value = 'title';
  document.documentElement.dataset.booted = '1';
}

void boot();
