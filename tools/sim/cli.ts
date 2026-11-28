// npm run sim -- --world greece --difficulty medium --bot competent --seeds 10
import type { DifficultyId, WorldId } from '../../src/data/types';
import { competentBot, explorerBot, naiveBot } from './bots';
import { makeConfig, runStage } from './runner';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const worldId = arg('world', 'greece') as WorldId;
const difficulty = arg('difficulty', 'medium') as DifficultyId;
const botName = arg('bot', 'competent');
const seeds = Number(arg('seeds', '10'));
const make = botName === 'naive' ? naiveBot : botName === 'explorer' ? explorerBot : competentBot;
const t0 = performance.now();
let wins = 0, ticks = 0;
for (let s = 1; s <= seeds; s++) {
  const r = runStage(makeConfig(worldId, difficulty, s), make(s));
  ticks += r.ticks;
  if (r.won) wins++;
  const build = r.towers.map((t) => `${t.def}${t.tier}${t.power ? (t.power === 'active' ? 'A' : 'S') : ''}`).join(' ');
  console.log(`seed ${s}: ${r.won ? 'WIN ' : 'LOSS'} wave ${r.wave} lives ${r.lives}/${r.maxLives} ${r.minutes.toFixed(1)} min coins ${r.coinsEarned} | ${build}`);
}
const secs = (performance.now() - t0) / 1000;
console.log(`${botName} on ${worldId}/${difficulty}: ${wins}/${seeds} wins. ${(ticks / 60 / secs).toFixed(0)}x real time.`);
