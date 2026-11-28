import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import * as S from '../app/store';
import { TOWERS } from '../data/towers';
import type { PowerChoice } from '../data/types';
import { t } from '../i18n/en';
import { Icon } from './icons';

const num = (n: number): string => Math.round(n).toLocaleString('en-GB');

function TopBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const waiting = h.phase === 'prepare' || h.phase === 'between';
  const low = h.lives <= h.maxLives * 0.25;
  return (
    <div class="hud-top">
      <div class="stat-row">
        <div class={`panel stat ${low ? 'low' : ''}`} title={t('hud.resolve')}>
          <Icon name="lives" label={t('hud.resolve')} />
          <span class="value" data-testid="lives">{h.lives}</span>
        </div>
        <div class="panel stat coins" title={t('hud.coins')}>
          <Icon name="coin" label={t('hud.coins')} />
          <span class="value" data-testid="coins">{num(h.coins)}</span>
        </div>
      </div>
      <div class="wave">
        <div class="panel wave-card">
          <span class="label" data-testid="wave">{h.endless ? t('hud.waveEndless', { n: h.wave }) : t('hud.wave', { n: h.wave, of: h.waves })}</span>
          {h.countdown > 0 && <span class="count" data-testid="countdown" aria-live="polite">{h.countdown}</span>}
          {h.next.length > 0 && (
            <span class="preview" aria-label={t('hud.next')}>
              {h.next.map((n) => (
                <span key={n.unit}><Icon name={n.unit} size={18} label={t(`role.${n.unit}`)} />{n.count}</span>
              ))}
            </span>
          )}
          {waiting ? (
            <button class="btn primary small" data-testid="play" onClick={() => s.play()}><Icon name="play" size={16} />{t('hud.play')}</button>
          ) : h.intermission ? (
            <button class="btn small" data-testid="send-next" onClick={() => s.play()} title={t('hud.sendNext')}><Icon name="next" size={16} />{t('hud.sendNext')}</button>
          ) : null}
        </div>
        {h.boss && (
          <div class="panel bossbar" data-testid="bossbar">
            <div class="name"><span>{t(`boss.${h.boss.id}.name`)}</span><span>{num(h.boss.hp)}</span></div>
            <div class="track">
              <div class="fill" style={{ width: `${(h.boss.hp / h.boss.max) * 100}%` }} />
              {h.boss.marks.map((m) => <div class="mark" key={m} style={{ left: `${m * 100}%` }} />)}
            </div>
          </div>
        )}
      </div>
      <div class="controls">
        <button class="btn round" data-testid="speed" onClick={() => s.cycleSpeed()} aria-label={t('hud.speed', { n: S.speed.value })} title={t('hud.speed', { n: S.speed.value })}>{S.speed.value}×</button>
        <button class="btn round" data-testid="pause" onClick={() => s.togglePause()} aria-label={t('hud.pause')}><Icon name={S.paused.value ? 'play' : 'pause'} /></button>
      </div>
    </div>
  );
}

function TowerBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  return (
    <div class="panel towerbar" role="toolbar" aria-label="Towers">
      {h.slots.map((slot) => (
        <button
          key={slot.id} class={`slot ${S.placing.value === slot.id ? 'on' : ''} ${slot.affordable ? '' : 'poor'} ${slot.locked ? 'locked' : ''}`}
          disabled={slot.locked} data-testid={`slot-${slot.id}`} onClick={() => s.pickTower(slot.id)}
          aria-label={`${t(`tower.${slot.id}.name`)}, ${slot.cost} ${t('hud.coins')}${slot.locked ? `, ${t('hud.locked')}` : ''}`} title={t(`tower.${slot.id}.name`)}
        >
          <span class="key">{slot.hotkey}</span>
          {slot.affinity !== 0 && <span class={`aff ${slot.affinity > 0 ? 'good' : 'bad'}`}><Icon name={slot.affinity > 0 ? 'up' : 'down'} size={13} label={slot.affinity > 0 ? 'Feared here' : 'Shrugged off here'} /></span>}
          <Icon name={slot.locked ? 'lock' : slot.id} size={24} />
          <span class="cost">{slot.cost}</span>
        </button>
      ))}
    </div>
  );
}

function FavourBar({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  if (!h.spells.length && !h.champion.available) return null;
  return (
    <div class="panel favour">
      <h3>{t('hud.favour')} {h.favour}</h3>
      <div class="meter" role="progressbar" aria-valuenow={h.favour} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${h.favour}%` }} /></div>
      <div class="row">
        {h.spells.map((sp) => (
          <button key={sp.id} class="btn" disabled={!sp.ready} onClick={() => s.castSpell(sp.id)} aria-label={`${t(`spell.${sp.id}`)}, ${sp.cost}`} title={t(`spell.${sp.id}`)} data-testid={`spell-${sp.id}`}>
            <Icon name={sp.id} size={18} />{sp.cost}
          </button>
        ))}
        {h.champion.available && (
          <button class="btn" disabled={h.champion.used || h.favour < h.champion.cost || h.phase === 'prepare'} onClick={() => s.champion()} aria-label={`${t('spell.champion')}, ${h.champion.cost}`} title={t('spell.champion')} data-testid="champion">
            <Icon name="champion" size={18} />{h.champion.cost}
          </button>
        )}
      </div>
    </div>
  );
}

/** Sell button: a click sells with the mouse; on touch it must be held, so a stray tap cannot sell (§14.3). */
function HoldButton({ label, onDone, testid }: { label: string; onDone: () => void; testid: string }): JSX.Element {
  const timer = useRef(0);
  const touch = useRef(false);
  const start = (e: PointerEvent) => {
    touch.current = e.pointerType !== 'mouse';
    if (touch.current) timer.current = window.setTimeout(onDone, 450);
  };
  const stop = () => clearTimeout(timer.current);
  return (
    <button class="btn small" data-testid={testid} title={t('panel.holdToSell')} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onClick={() => { if (!touch.current) onDone(); }}>
      <Icon name="sell" size={16} />{label}
    </button>
  );
}

function TowerPanel({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const sel = h.selected;
  if (!sel) return null;
  const def = TOWERS[sel.def];
  const key = `tower.${sel.def}`;
  const st = sel.stats;
  const rows: [string, string][] = [];
  if (st.damage) rows.push([t('panel.damage'), num(st.damage)]);
  if (st.interval) rows.push([t('panel.rate'), `${st.interval.toFixed(1)}s`]);
  if (sel.range) rows.push([t('panel.range'), sel.range.toFixed(1)]);
  const ready = sel.power === 'active' && sel.powerCd <= 0;
  return (
    <div class="panel tpanel" data-testid="tower-panel">
      <div class="head">
        <h2>{t(`${key}.name`)}</h2>
        <button class="btn round" onClick={() => s.select(-1)} aria-label="Close"><Icon name="close" size={16} /></button>
      </div>
      <div class="tiers" aria-label={t('panel.tier', { n: sel.tier })}>
        {[0, 1, 2, 3].map((i) => <i key={i} class={sel.tier > i ? 'on' : ''} />)}
        <i class={sel.power === 'active' ? 'gold' : sel.power === 'alwaysOn' ? 'star' : ''} />
      </div>
      <div class="note">{t(`family.${def.family}`)}{def.element ? ` · ${t(`element.${def.element}`)}` : ''} · {def.hitsAir ? t('panel.air') : t('panel.ground')}</div>
      <dl>{rows.map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={`${k}v`}>{v}</dd>])}</dl>
      {sel.disabled && <div class="note" data-testid="disabled">{sel.disabled === 'silence' ? t('panel.silenced') : sel.disabled === 'frozen' ? t('panel.frozen') : t('panel.disabled')}</div>}
      {sel.tier < 4 && (
        <div class="nextup">
          <b>{t(`${key}.upgrades.${sel.tier}.name`)}</b>
          {t(`${key}.upgrades.${sel.tier}.effect`)}
        </div>
      )}
      {sel.power && (
        <div class="nextup">
          <b>{t(`${key}.${sel.power}.name`)} · {t(`panel.${sel.power}`)}</b>
          {t(`${key}.${sel.power}.effect`)}
          {sel.power === 'active' && sel.powerMax > 0 && <div class="cool" style={{ marginTop: '6px' }}><div style={{ width: `${(1 - sel.powerCd / sel.powerMax) * 100}%` }} /></div>}
        </div>
      )}
      <div class="actions">
        {sel.tier < 4 && (
          <button class="btn primary small" data-testid="upgrade" disabled={!sel.canAfford || !h.canBuild} onClick={() => s.upgrade()}><Icon name="up" size={16} />{t('panel.upgrade')} <span>{sel.nextCost}</span></button>
        )}
        {sel.tier === 4 && !sel.power && (
          <button class="btn primary small" data-testid="open-fork" onClick={() => s.upgrade()}><Icon name="star" size={16} />{t('panel.choose')}</button>
        )}
        {sel.power === 'active' && (
          <button class="btn gold small" data-testid="unleash" disabled={!ready} onClick={() => s.unleash()}>{ready ? t('panel.unleash') : `${Math.ceil(sel.powerCd)}s`}</button>
        )}
      </div>
      <div class="actions">
        <button class="btn small" data-testid="targeting" onClick={() => s.cycleTargeting()}><Icon name="target" size={16} />{t(`targeting.${sel.targeting}`)}</button>
        <HoldButton label={t('panel.sellFor', { n: sel.sellValue })} onDone={() => s.sell()} testid="sell" />
      </div>
      {sel.power === 'active' && (
        <label class="note" style={{ display: 'flex', gap: '8px', alignItems: 'center', minHeight: '44px', pointerEvents: 'auto' }}>
          <input type="checkbox" checked={sel.autoCast} onChange={(e) => s.setAutoCast((e.target as HTMLInputElement).checked)} />{t('panel.autoCast')}
        </label>
      )}
    </div>
  );
}

function Fork({ game, h }: { game: Game; h: S.HudState }): JSX.Element | null {
  const s = game.session!;
  const id = S.fork.value;
  const tw = id >= 0 ? s.sim.tower(id) : undefined;
  if (!tw) return null;
  const def = TOWERS[tw.def];
  const card = (choice: PowerChoice) => {
    const cost = s.sim.nextCost(tw, choice);
    return (
      <button class={`choice ${choice === 'active' ? 'active' : 'always'}`} data-testid={`choose-${choice}`} disabled={h.coins < cost || !h.canBuild} onClick={() => s.choosePower(choice)}>
        <span class="tag">{t(`panel.${choice}`)}</span>
        <h3>{t(`tower.${tw.def}.${choice}.name`)}</h3>
        <span>{t(`tower.${tw.def}.${choice}.effect`)}</span>
        {choice === 'active' && <span class="note">{t('panel.cooldown', { n: Math.round(def.powers.active.cooldown * s.sim.diff.cooldownMul) })}</span>}
        <span class="cost"><Icon name="coin" size={14} /> {cost}</span>
      </button>
    );
  };
  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget) s.cancel(); }}>
      <div class="panel card" role="dialog" aria-label={t('panel.choose')}>
        <h2>{t('panel.choose')}</h2>
        <div class="fork">{card('active')}{card('alwaysOn')}</div>
        <div class="note">{t('panel.permanent')}</div>
        <button class="btn" onClick={() => s.cancel()}>{t('panel.cancel')}</button>
      </div>
    </div>
  );
}

function PauseMenu({ game }: { game: Game }): JSX.Element {
  const [saved, setSaved] = useState(false);
  const s = game.session!;
  return (
    <div class="overlay" style={{ background: 'rgba(43,43,51,0.12)', pointerEvents: 'none' }}>
      <div class="panel card" role="dialog" aria-label={t('hud.paused')} data-testid="pause-menu">
        <h2>{t('hud.paused')}</h2>
        <button class="btn primary" data-testid="resume" onClick={() => s.togglePause()}><Icon name="play" size={16} />{t('pauseMenu.resume')}</button>
        <button class="btn" data-testid="save-now" onClick={() => { game.saveNow(); setSaved(true); setTimeout(() => setSaved(false), 1600); }}><Icon name="save" size={16} />{saved ? t('hud.saved') : t('pauseMenu.save')}</button>
        <button class="btn" data-testid="restart" onClick={() => game.restart()}><Icon name="restart" size={16} />{t('pauseMenu.restart')}</button>
        <button class="btn" data-testid="open-settings" onClick={() => { S.screen.value = 'settings'; }}><Icon name="settings" size={16} />{t('pauseMenu.settings')}</button>
        <button class="btn" data-testid="quit" onClick={() => game.quit('map')}><Icon name="home" size={16} />{t('pauseMenu.quit')}</button>
      </div>
    </div>
  );
}

/** Minimal results card; the full results screen replaces it via the `results` slot in App. */
export function ResultsCard({ game, r }: { game: Game; r: S.StageResult }): JSX.Element {
  const mins = Math.floor(r.seconds / 60), secs = Math.floor(r.seconds % 60);
  return (
    <div class="overlay">
      <div class="panel card results" role="dialog" data-testid="results" data-won={r.won ? '1' : '0'}>
        <h2>{r.won ? t('results.victory') : t('results.defeat')}</h2>
        <dl>
          <dt>{t('results.lives')}</dt><dd>{r.lives} / {r.maxLives}</dd>
          <dt>{t('results.time')}</dt><dd>{mins}:{String(secs).padStart(2, '0')}</dd>
          <dt>{t('results.coins')}</dt><dd>{num(r.stats.coinsEarned)}</dd>
          <dt>{t('results.eggs')}</dt><dd>{r.eggs.filter(Boolean).length} / 3</dd>
        </dl>
        <button class="btn primary" data-testid="replay" onClick={() => game.restart()}>{t('results.replay')}</button>
        <button class="btn" data-testid="to-map" onClick={() => game.quit('map')}>{t('results.map')}</button>
      </div>
    </div>
  );
}

function DevPanel({ game, h }: { game: Game; h: S.HudState }): JSX.Element {
  const s = game.session!;
  const [wave, setWave] = useState(5);
  const b = (label: string, fn: () => void, wide = false) => <button class={`btn ${wide ? 'wide' : ''}`} onClick={fn} data-testid={`dev-${label.replace(/\W+/g, '-').toLowerCase()}`}>{label}</button>;
  return (
    <div class="panel dev" data-testid="dev-panel">
      <div class="wide">{h.fps} fps · {h.drawCalls} draw calls · seed {s.sim.config.seed}</div>
      {b('+1,000 coins', () => s.dev('coins', 1000))}
      {b('Lives 100', () => s.dev('lives', 100))}
      {b('Skip wave', () => s.dev('skipWave'))}
      {b('Kill all', () => s.dev('killAll'))}
      {b('Invulnerable', () => s.dev('invulnerable'))}
      {b('Recharge powers', () => s.dev('recharge'))}
      {b('Fill Favour', () => s.dev('favour'))}
      {b('Stage event', () => s.dev('stageEvent'))}
      <label class="wide" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        Wave <input type="number" min={1} max={10} value={wave} style={{ width: '60px', minHeight: '32px' }} onInput={(e) => setWave(Number((e.target as HTMLInputElement).value))} />
        {b('Jump', () => s.dev('jumpWave', wave))}
      </label>
      {(['runner', 'soldier', 'shieldbearer', 'flyer', 'brute', 'miniBoss', 'boss'] as const).map((k) => b(`Spawn ${k}`, () => s.dev('spawn', 0, k)))}
    </div>
  );
}

export function Hud({ game, results }: { game: Game; results?: (r: S.StageResult) => JSX.Element }): JSX.Element | null {
  const h = S.hud.value;
  const card = S.bossCard.value;
  const [, force] = useState(0);
  useEffect(() => {
    if (!card) return;
    const id = setTimeout(() => { S.bossCard.value = null; force((n) => n + 1); }, Math.max(0, card.until - performance.now()));
    return () => clearTimeout(id);
  }, [card]);
  if (!h || !game.session) return null;
  const s = game.session;
  const r = S.result.value;
  const pend = S.pendingPlace.value;
  const aiming = S.aim.value;
  const tst = S.toast.value;
  return (
    <div class="hud" data-testid="hud" data-phase={h.phase}>
      {card?.big && <div class="vignette" />}
      <TopBar game={game} h={h} />
      {h.phase === 'prepare' && !r && <div class="panel banner" data-testid="prepare-banner">{t('hud.prepare')}</div>}
      {tst && <div class="toast" key={tst.id} role="status">{tst.text}</div>}
      {card && (
        <div class="bosscard" data-testid="boss-card">
          <div class="panel inner"><h2>{t(`boss.${card.id}.name`)}</h2><div class="epithet">{t(`boss.${card.id}.epithet`)}</div></div>
        </div>
      )}
      <div class="captions" aria-live="polite">{S.captions.value.map((c) => <div key={c.id}>{c.text}</div>)}</div>
      <FavourBar game={game} h={h} />
      <TowerBar game={game} h={h} />
      {S.devOpen.value && h.dev ? <DevPanel game={game} h={h} /> : null}
      <TowerPanel game={game} h={h} />
      {aiming && (
        <div class="panel aimhint" data-testid="aim-hint">{t('panel.aim')}<button class="btn small" onClick={() => s.cancel()}>{t('panel.cancel')}</button></div>
      )}
      {pend && (
        <div class="pending" style={{ left: `${pend.sx}px`, top: `${pend.sy}px` }}>
          <button class="btn primary round" data-testid="confirm-place" disabled={!pend.ok} onClick={() => s.confirmPending()} aria-label={t('panel.confirm')}><Icon name="check" /></button>
          <button class="btn round" data-testid="cancel-place" onClick={() => s.cancel()} aria-label={t('panel.cancel')}><Icon name="close" /></button>
        </div>
      )}
      <Fork game={game} h={h} />
      {S.paused.value && !r && S.fork.value < 0 && <PauseMenu game={game} />}
      {r && (results ? results(r) : <ResultsCard game={game} r={r} />)}
    </div>
  );
}
