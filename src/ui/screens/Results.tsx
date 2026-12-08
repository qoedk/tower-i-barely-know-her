import type { JSX } from 'preact';
import type { Game } from '../../app/game';
import type { StageResult } from '../../app/store';
import { DIFFICULTY } from '../../data/difficulty';
import { RANKS } from '../../data/ranks';
import { isBonus, isWonder } from '../../data/bonus';
import { SPELL_IDS, WORLD_IDS, type WorldId } from '../../data/types';
import { WORLDS } from '../../data/worlds';
import { t } from '../../i18n/en';
import { Dialog, Stars, num, worldName, worldTitle } from '../common';
import { Icon } from '../icons';
import { openBriefing } from '../nav';

function nextWorld(game: Game, r: StageResult): WorldId | null {
  if (isBonus(r.world)) return null;
  const next = WORLD_IDS[WORLD_IDS.indexOf(r.world) + 1];
  return next && WORLDS[next] && game.meta.worldUnlocked(next, r.difficulty) ? next : null;
}

/** §14.1 results: stars, lives, time, coins, XP with rank progress, curiosities, what was unlocked, and where to go next. */
export function Results({ game, r }: { game: Game; r: StageResult }): JSX.Element {
  const mins = Math.floor(r.seconds / 60), secs = Math.floor(r.seconds % 60);
  const rw = r.rewards;
  const sandbox = !DIFFICULTY[r.difficulty].stars;
  const bonus = isBonus(r.world);
  const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const rank = game.meta.rank();
  const next = r.won ? nextWorld(game, r) : null;
  const rankedUp = !!rw && rw.rankAfter > rw.rankBefore;
  const reveals: { icon: string; text: string; body?: string }[] = [];
  if (rw) {
    for (const tw of rw.unlockedTowers) reveals.push({ icon: tw, text: t('ui.results.tower', { name: t(`tower.${tw}.name`) }), body: t(`tower.${tw}.blurb`) });
    if (rw.unlockedWorld) reveals.push({ icon: 'map', text: t('ui.results.world', { name: worldName(rw.unlockedWorld) }), body: worldTitle(rw.unlockedWorld) });
    // The wonders open together, as one chapter: one line for all of them, not a door apiece.
    const opened = rw.unlockedBonus ?? [], wonders = opened.filter(isWonder);
    for (const b of opened) if (!isWonder(b)) reveals.push({ icon: 'map', text: t('ui.results.bonus', { name: worldName(b) }), body: worldTitle(b) });
    if (wonders.length) reveals.push({ icon: 'map', text: t('ui.results.wonders'), body: wonders.map((w) => worldName(w)).join(', ') });
    if (rankedUp && !sandbox) {
      for (const s of SPELL_IDS) if (rw.rankBefore < RANKS.spells[s] && rw.rankAfter >= RANKS.spells[s]) reveals.push({ icon: s, text: t('ui.results.spell', { name: t(`spell.${s}`) }) });
      if (rw.rankBefore < RANKS.champion && rw.rankAfter >= RANKS.champion) reveals.push({ icon: 'champion', text: t('ui.results.champion') });
    }
    if (rw.chapter) reveals.push({ icon: 'her', text: t('ui.results.chapter'), body: t(`story.${rw.chapter}`) });
    for (const a of rw.achievements) reveals.push({ icon: 'trophy', text: t('ui.results.achievement', { name: t(`achievement.${a}.name`) }), body: t(`achievement.${a}.desc`) });
  }
  const canEndless = r.won && !r.endless && game.meta.endlessUnlocked(r.world, r.difficulty);
  return (
    <Dialog title={r.won ? t('results.victory') : t('results.defeat')} testid="results" class="results" attrs={{ 'data-won': r.won ? '1' : '0' }}>
      <p class="eyebrow">{worldName(r.world)}{t('ui.separator')}{t(`difficulty.${r.difficulty}`)}{r.endless || !r.won ? `${t('ui.separator')}${t('ui.results.reached', { n: r.wave })}` : ''}</p>
      {/* An endless leg that was called to a halt: the stage's stars were given when wave 10 fell. */}
      {r.won && !(r.endless && r.wave > 10) && (sandbox ? (
        <div class="stamp big" data-testid="sandbox-stamp" title={t('ui.results.sandboxNote')}><Icon name="sandbox" size={18} />{t('ui.results.sandbox')}</div>
      ) : (
        <div class="result-stars" data-testid="result-stars" data-stars={rw?.stars ?? 0}>
          <Stars n={rw?.stars ?? 0} size={34} />
          {!!rw?.newStars && <span class="note">{t('ui.results.newStars', { n: rw.newStars })}</span>}
        </div>
      ))}
      <dl>
        <dt><Icon name="lives" size={16} />{t('results.lives')}</dt><dd>{r.lives} / {r.maxLives}</dd>
        <dt><Icon name="hourglass" size={16} />{t('results.time')}</dt><dd>{mins}:{String(secs).padStart(2, '0')}</dd>
        <dt><Icon name="coin" size={16} />{t('results.coins')}</dt><dd>{num(r.stats.coinsEarned)}</dd>
        <dt><Icon name="egg" size={16} />{t('results.eggs')}</dt><dd data-testid="result-eggs">{t('ui.results.eggs', { n: r.eggs.filter(Boolean).length })}</dd>
        {bonus
          ? r.won && !sandbox && typeof rw?.bestSeconds === 'number' && (<><dt><Icon name="hourglass" size={16} />{t('ui.results.bestTime')}</dt><dd data-testid="result-best">{clock(rw.bestSeconds)}{Math.abs(rw.bestSeconds - r.seconds) < 0.01 ? ` (${t('ui.results.newBest')})` : ''}</dd></>)
          : (<><dt><Icon name="favour" size={16} />{t('results.xp')}</dt><dd data-testid="result-xp">{t('ui.results.xpGained', { n: num(rw?.xp ?? 0) })}</dd></>)}
      </dl>
      {bonus ? <p class="note" data-testid="bonus-note">{t(isWonder(r.world) ? 'ui.results.wonderNote' : 'ui.results.bonusNote')}</p> : <div class={`rank-block ${rankedUp ? 'up' : ''}`} data-testid="result-rank">
        <span class="rank-title">{rankedUp ? t('ui.results.rankUp', { n: rank.rank, title: t(rank.title) }) : t('ui.results.rank', { n: rank.rank, title: t(rank.title) })}</span>
        <div class="meter" role="progressbar" aria-valuemin={0} aria-valuemax={rank.needed || 1} aria-valuenow={rank.needed ? rank.into : 1} aria-label={rank.needed ? t('ui.results.rankProgress', { into: rank.into, needed: rank.needed }) : t('ui.results.rankTop')}>
          <div style={{ width: `${rank.needed ? (rank.into / rank.needed) * 100 : 100}%` }} />
        </div>
        <span class="note">{rank.needed ? t('ui.results.rankProgress', { into: num(rank.into), needed: num(rank.needed) }) : t('ui.results.rankTop')}</span>
      </div>}
      {reveals.length > 0 && (
        <section class="reveals" data-testid="reveals" aria-label={t('ui.results.unlocked')}>
          <h3>{t('ui.results.unlocked')}</h3>
          <ul>
            {reveals.map((v, i) => (
              <li key={i} style={{ animationDelay: `${0.25 + i * 0.18}s` }}>
                <span class="reveal-icon"><Icon name={v.icon} size={22} /></span>
                <span><b>{v.text}</b>{v.body && <span class="note">{v.body}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div class="result-actions">
        {next && <button class="btn primary" data-testid="next-world" data-autofocus onClick={() => { game.quit('map'); openBriefing(next); }}><Icon name="forward" size={16} />{t('results.next')}</button>}
        <button class={`btn ${next ? '' : 'primary'}`} data-testid="replay" data-autofocus={next ? undefined : true} onClick={() => game.restart()}><Icon name="restart" size={16} />{t('results.replay')}</button>
        {canEndless && <button class="btn" data-testid="play-endless" onClick={() => { if (!game.continueEndless()) game.startStage(r.world, r.difficulty, { endless: true }); }}><Icon name="endless" size={16} />{t('ui.results.endless')}</button>}
        <button class="btn" data-testid="to-map" onClick={() => game.quit('map')}><Icon name="map" size={16} />{t('results.map')}</button>
      </div>
    </Dialog>
  );
}
