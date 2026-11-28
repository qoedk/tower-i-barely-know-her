import type { JSX } from 'preact';
import type { Game } from '../../app/game';
import { ACHIEVEMENTS } from '../../data/achievements';
import { t } from '../../i18n/en';
import { Page, latestWorld, num } from '../common';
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
    </Page>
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
