import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import { audio } from '../../audio';
import { BOOSTS } from '../../data/economy';
import { BOOST_IDS, type BoostId } from '../../data/types';
import { t } from '../../i18n/en';
import { Page, latestWorld } from '../common';
import { Icon } from '../icons';
import { go } from '../nav';

/** The value a rank gives, as the strings want it: whole per cent, or lives for Thick Walls. */
function describe(id: BoostId, rank: number): string {
  const v = BOOSTS[id].values[rank - 1] ?? 0;
  return t(`boost.${id}.desc`, { n: id === 'thickWalls' ? v : Math.round(v * 100) });
}

export function Shop({ game }: { game: Game }): JSX.Element {
  const meta = game.meta;
  const stars = meta.stars();
  const [message, setMessage] = useState('');
  const set = (id: BoostId, rank: number): void => {
    const outcome = meta.setBoost(id, rank);
    setMessage(outcome === 'ok' ? '' : t(`shop.outcome.${outcome}`));
    audio.ui(outcome === 'ok' ? 'click' : 'invalid');
  };
  const refundAll = (): void => { for (const id of BOOST_IDS) if (meta.boostRank(id) > 0) meta.setBoost(id, 0); setMessage(''); };
  return (
    <Page
      title={t('ui.shop.heading')} world={latestWorld(meta)} onBack={() => go('map')} testid="shop" wide
      aside={(
        <span class="panel star-pill" data-testid="shop-stars" data-free={stars.free} data-earned={stars.earned}>
          <Icon name="star" size={18} /><b>{t('ui.shop.free', { n: stars.free })}</b><span class="note">{t('ui.shop.earned', { n: stars.earned })}</span>
        </span>
      )}
    >
      <p class="lede">{stars.earned ? t('ui.shop.hint') : t('ui.shop.noStars')}</p>
      <p class="shop-message" role="status" data-testid="shop-message">{message}</p>
      <ul class="boosts">
        {BOOST_IDS.map((id) => {
          const def = BOOSTS[id];
          const rank = meta.boostRank(id);
          const max = def.costs.length;
          const cost = def.costs[rank] ?? 0;
          const name = t(`boost.${id}.name`);
          return (
            <li key={id} class={`panel boost ${rank > 0 ? 'owned' : ''}`} data-testid={`boost-${id}`} data-rank={rank}>
              <div class="boost-head">
                <h3>{name}</h3>
                <span class="pips" role="img" aria-label={rank ? t('ui.shop.rank', { n: rank, of: max }) : t('ui.shop.notOwned')}>
                  {def.costs.map((_, i) => <i key={i} class={i < rank ? 'on' : ''} />)}
                </span>
              </div>
              <p class="boost-desc">{describe(id, Math.max(1, rank))}</p>
              <p class="note">
                {rank === 0 ? t('ui.shop.notOwned') : t('ui.shop.rank', { n: rank, of: max })}
                {rank > 0 && rank < max ? `${t('ui.separator')}${t('ui.shop.next', { desc: describe(id, rank + 1) })}` : ''}
                {id === 'treasureNose' ? ` ${t('boost.treasureNose.shimmer')}` : ''}
              </p>
              <div class="boost-actions">
                <button class="btn small" data-testid={`refund-${id}`} disabled={rank === 0} aria-label={t('ui.shop.refundLabel', { name })} onClick={() => set(id, rank - 1)}><Icon name="minus" size={16} />{t('ui.shop.refund')}</button>
                {rank < max ? (
                  <button class="btn small primary" data-testid={`buy-${id}`} aria-disabled={cost > stars.free} aria-label={t('ui.shop.buyLabel', { name, n: cost })} onClick={() => set(id, rank + 1)}>
                    <Icon name="plus" size={16} />{t('ui.shop.buy', { n: cost })}<Icon name="star" size={14} />
                  </button>
                ) : <span class="stamp"><Icon name="check" size={14} />{t('ui.shop.maxed')}</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <div class="page-foot">
        <button class="btn" data-testid="refund-all" disabled={stars.spent === 0} onClick={refundAll}><Icon name="restart" size={16} />{t('ui.shop.refundAll')}</button>
      </div>
    </Page>
  );
}
