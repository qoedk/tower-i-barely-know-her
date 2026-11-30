import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { APP_VERSION } from '../../app/runTracker';
import type { Game } from '../../app/game';
import { ACHIEVEMENTS } from '../../data/achievements';
import { BONUS_IDS, WORLD_IDS } from '../../data/types';
import { exportRuns, summarise } from '../../save/runlog';
import { t } from '../../i18n/en';
import { Page, latestWorld, num, worldName } from '../common';
import { Icon } from '../icons';
import { go, openAside } from '../nav';

export function Achievements({ game }: { game: Game }): JSX.Element {
  const p = game.meta.profile.value;
  const have = new Set(p?.achievements ?? []);
  const s = p?.stats;
  const minutes = Math.floor((s?.secondsPlayed ?? 0) / 60);
  const stats: [string, string][] = s ? [
    ['kills', num(s.kills)], ['stagesWon', num(s.stagesWon)], ['stagesLost', num(s.stagesLost)], ['towersBuilt', num(s.towersBuilt)], ['wavesCleared', num(s.wavesCleared)],
    ['coinsEarned', num(s.coinsEarned)], ['eggsFound', num(s.eggsFound)], ['powersUsed', num(s.powersUsed)], ['spellsCast', num(s.spellsCast)],
    ['time', t('ui.achievements.hours', { h: Math.floor(minutes / 60), m: minutes % 60 })],
  ] : [];
  return (
    <Page
      title={t('ui.achievements.heading')} world={latestWorld(game.meta)} onBack={() => go('map')} testid="achievements" wide
      aside={<span class="panel star-pill" data-testid="achievement-count"><Icon name="trophy" size={18} /><b>{t('ui.achievements.count', { n: have.size, of: ACHIEVEMENTS.length })}</b></span>}
    >
      <ul class="cards three">
        {ACHIEVEMENTS.map((a) => {
          const got = have.has(a.id);
          return (
            <li key={a.id} class={`panel achievement ${got ? 'got' : ''}`} data-earned={got ? '1' : '0'}>
              <span class="entry-icon"><Icon name={got ? 'trophy' : 'lock'} size={22} /></span>
              <div>
                <h3>{t(`achievement.${a.id}.name`)}</h3>
                <p>{t(`achievement.${a.id}.desc`)}</p>
                <span class="stamp">{got && <Icon name="check" size={14} />}{got ? t('ui.achievements.earned') : t('ui.achievements.notEarned')}</span>
              </div>
            </li>
          );
        })}
      </ul>
      {stats.length > 0 && (
        <section class="panel passing">
          <h2>{t('ui.achievements.stats')}</h2>
          <dl class="stat-grid wide">{stats.map(([k, v]) => [<dt key={k}>{t(`ui.achievements.stat.${k}`)}</dt>, <dd key={`${k}v`}>{v}</dd>])}</dl>
        </section>
      )}
      <RunLog game={game} />
    </Page>
  );
}

const STAGES = [...WORLD_IDS, ...BONUS_IDS];
const pct = (x: number): string => t('ui.achievements.runs.percent', { n: Math.round(x * 100) });

/** The run log as a table (decision 51): what has been easy and what has not, from this player's own stages. */
function RunLog({ game }: { game: Game }): JSX.Element | null {
  const runs = game.meta.runs.value;
  if (!game.meta.profile.value) return null;
  const rows = summarise(runs, STAGES);
  const R = 'ui.achievements.runs';
  // Menus have no toast line (that belongs to the stage), so the outcome is said beside the button.
  const [told, tell] = useState('');
  const copy = (): void => {
    const json = exportRuns(runs, APP_VERSION, new Date().toISOString());
    const asFile = (): void => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'tower-stats.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      tell(t(`${R}.saved`));
    };
    // The clipboard is refused on some phones and on any page not served securely: a file does instead.
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(json).then(() => tell(t(`${R}.copied`)), asFile);
    else asFile();
  };
  return (
    <section class="panel passing runlog" data-testid="runlog">
      <h2>{t(`${R}.heading`)}</h2>
      <p class="note">{t(`${R}.note`)}</p>
      {rows.length === 0 ? <p data-testid="runlog-empty">{t(`${R}.empty`)}</p> : (
        <div class="runlog-scroll">
          <table class="runlog-table">
            <thead>
              <tr>{(['stage', 'won', 'lives', 'time', 'worst', 'afloat'] as const).map((k) => <th key={k} scope="col">{t(`${R}.${k}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.world}/${r.difficulty}`} data-testid={`runlog-${r.world}-${r.difficulty}`}>
                  <th scope="row">{t(`${R}.row`, { world: worldName(r.world), difficulty: t(`difficulty.${r.difficulty}`) })}</th>
                  <td>
                    {t(`${R}.wonOf`, { won: r.won, runs: r.runs, pct: Math.round(r.winRate * 100) })}
                    {r.restarted > 0 && <small>{t(`${R}.restarts`, { n: r.restarted })}</small>}
                  </td>
                  <td>{r.livesKept === null ? t(`${R}.none`) : pct(r.livesKept)}</td>
                  <td>{r.minutes === null ? t(`${R}.none`) : t(`${R}.minutes`, { m: Math.round(r.minutes) })}</td>
                  <td>{r.worstWave === null ? t(`${R}.none`) : t(`${R}.wave`, { n: r.worstWave })}</td>
                  <td>{r.afloat === null ? t(`${R}.none`) : pct(r.afloat)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div class="runlog-copy">
        <button class="btn" data-testid="runlog-copy" disabled={runs.length === 0} onClick={copy}><Icon name="download" size={16} />{t(`${R}.copy`)}</button>
        <span role="status" data-testid="runlog-told">{told}</span>
      </div>
    </section>
  );
}

const CREDITS = ['design', 'build', 'type', 'sound', 'art', 'thanks'] as const;

export function Credits({ game, onBack }: { game: Game; onBack: () => void }): JSX.Element {
  return (
    <Page title={t('ui.credits.heading')} world={latestWorld(game.meta)} onBack={onBack} testid="credits">
      <section class="panel credits">
        <p class="lede">{t('ui.credits.made')}</p>
        <dl>
          {CREDITS.map((k) => [<dt key={k}>{t(`ui.credits.${k}`)}</dt>, <dd key={`${k}b`}>{t(`ui.credits.${k}Body`)}</dd>])}
        </dl>
        <p class="note">{t('ui.credits.licence')}</p>
        <button class="btn" data-testid="credits-settings" onClick={() => openAside('settings')}><Icon name="settings" size={16} />{t('ui.title.settings')}</button>
      </section>
    </Page>
  );
}
