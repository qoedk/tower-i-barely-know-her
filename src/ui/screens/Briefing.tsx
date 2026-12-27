import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { prepareArt } from '../../render/art';
import type { Game } from '../../app/game';
import { DIFFICULTY } from '../../data/difficulty';
import { stageTier } from '../../data/balance';
import { BONUS_AFTER, isBonus, isWonder, playWorld } from '../../data/bonus';
import { startCoins } from '../../data/economy';
import { DIFFICULTIES, WORLD_IDS, type DifficultyId } from '../../data/types';
import { t } from '../../i18n/en';
import { Affinities, DIFFICULTY_ICON, Page, Stars, Toggle, num, tMaybe, worldName, worldTitle } from '../common';
import { Icon } from '../icons';
import { Island } from '../Island';
import { briefingWorld, go } from '../nav';
import { runLabel } from './Title';

const NOTE: Record<DifficultyId, string> = { superEasy: 'ui.briefing.sandboxNote', easy: 'ui.briefing.easyNote', medium: 'ui.briefing.mediumNote', hard: 'ui.briefing.hardNote' };

export function Briefing({ game }: { game: Game }): JSX.Element | null {
  const id = briefingWorld.value;
  // Warm the next stage while its briefing is read. Start handles any actual load failure.
  useEffect(() => { void prepareArt(id).catch(() => {}); }, [id]);
  const w = playWorld(id);
  const bonus = isBonus(id);
  const meta = game.meta;
  const p = meta.profile.value;
  const open = meta.stageUnlocked(id);
  const last = p?.last.world === id ? p.last.difficulty : 'medium';
  const [difficulty, setDifficulty] = useState<DifficultyId>(open ? last : 'superEasy');
  const [purist, setPurist] = useState(false);
  const [endless, setEndless] = useState(false);
  if (!w) return null;
  const before = isBonus(id) ? BONUS_AFTER[id] : WORLD_IDS[WORLD_IDS.indexOf(id) - 1];
  const canEndless = meta.endlessUnlocked(id, difficulty);
  const run = runLabel(game);
  const towers = meta.towersUnlocked(difficulty);
  const boosts = Object.keys(p?.boosts ?? {}).length;
  const bare = purist && difficulty === 'hard';
  const start = (): void => game.startStage(id, difficulty, { endless: endless && canEndless, purist: bare });
  // Arrow keys move between the four modes, as they would in a radio group.
  const onKey = (e: KeyboardEvent, i: number): void => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    for (let n = 1; n <= DIFFICULTIES.length; n++) {
      const next = DIFFICULTIES[(i + step * n + DIFFICULTIES.length * n) % DIFFICULTIES.length]!;
      if (open || DIFFICULTY[next].allUnlocked) {
        setDifficulty(next);
        document.querySelector<HTMLElement>(`[data-testid="difficulty-${next}"]`)?.focus();
        return;
      }
    }
  };
  return (
    <Page title={worldName(id)} world={id} onBack={() => go('map')} testid="briefing" wide>
      <div class="briefing">
        <section class="panel brief-hero">
          <Island world={id} />
          <div>
            <span class="eyebrow">{worldName(id)}</span>
            <h2 class="epithet-title" data-testid="briefing-title">{worldTitle(id)}</h2>
            {tMaybe(`world.${id}.blurb`) && <p>{tMaybe(`world.${id}.blurb`)}</p>}
            {bonus && <p class="note" data-testid="bonus-note">{t(isWonder(id) ? 'ui.briefing.wonderNote' : 'ui.briefing.bonusNote')}</p>}
            <h3>{t('ui.briefing.affinities')}</h3>
            <Affinities world={id} />
            {(w?.map.portals ?? []).some((pt) => (pt.kind ?? 'door') === 'door') && (<><h3>{t('ui.briefing.doors')}</h3><p class="note">{t('ui.briefing.doorsNote')}</p></>)}
          </div>
        </section>

        <section class="panel brief-block">
          <h3>{t('ui.briefing.bosses')}</h3>
          <ul class="bosses">
            {(['miniBoss', 'boss'] as const).map((k) => (
              <li key={k}>
                <span class="boss-icon"><Icon name={k} size={26} /></span>
                <span>
                  <span class="eyebrow">{t(`ui.briefing.${k}`)}{t('ui.separator')}{t(`ui.codex.${k}`)}</span>
                  <b>{t(`boss.${w[k].id}.name`)}</b>
                  <i class="note">{t(`boss.${w[k].id}.epithet`)}</i>
                  {/* A bonus stage has no codex page, so what its bosses do is said here (the Vanishing Point's second body is meant). */}
                  {bonus && tMaybe(`boss.${w[k].id}.ability`) && <span class="note boss-does" data-testid={`boss-does-${k}`}>{tMaybe(`boss.${w[k].id}.ability`)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section class="panel brief-block wide">
          <h3 id="difficulty-label">{t('ui.briefing.difficulty')}</h3>
          <div class="modes" role="radiogroup" aria-labelledby="difficulty-label">
            {DIFFICULTIES.map((d, i) => {
              const def = DIFFICULTY[d];
              const locked = !open && !def.allUnlocked;
              const best = d === 'superEasy' ? 0 : isBonus(id) ? meta.bonusRecord(id).stars[d] : (p?.stars[id]?.[d] ?? 0);
              return (
                <button
                  key={d} class={`mode ${difficulty === d ? 'on' : ''}`} role="radio" aria-checked={difficulty === d} disabled={locked} tabIndex={difficulty === d ? 0 : -1}
                  data-testid={`difficulty-${d}`} data-autofocus={difficulty === d ? true : undefined} onClick={() => setDifficulty(d)} onKeyDown={(e) => onKey(e, i)}
                >
                  <span class="mode-head"><Icon name={locked ? 'lock' : DIFFICULTY_ICON[d]} size={18} /><b>{t(`difficulty.${d}`)}</b>{difficulty === d && <Icon name="check" size={16} />}</span>
                  <span class="note">{locked && before ? t('ui.briefing.lockedNote', { world: worldName(before) }) : t(NOTE[d])}</span>
                  <span class="mode-facts">
                    <span><Icon name="lives" size={14} />{t('ui.briefing.lives', { n: def.lives })}</span>
                    <span><Icon name="coin" size={14} />{t('ui.briefing.coins', { n: num(startCoins(def, stageTier(id), id)) })}</span>
                  </span>
                  {def.stars ? <Stars n={best} size={15} label={best ? t('ui.briefing.best', { n: best }) : t('ui.briefing.noStars')} /> : <span class="stamp">{t('ui.results.sandbox')}</span>}
                </button>
              );
            })}
          </div>
          <div class="brief-options">
            {difficulty === 'hard' && !bonus && <Toggle label={t('ui.briefing.purist')} note={t('ui.briefing.puristNote')} checked={purist} onChange={setPurist} testid="purist" />}
            {canEndless && <Toggle label={t('ui.briefing.endless')} note={t('ui.briefing.endlessNote')} checked={endless} onChange={setEndless} testid="endless" />}
          </div>
          <div class="brief-foot">
            <div class="loadout">
              <span class="eyebrow">{t('ui.briefing.towers')}</span>
              <span class="tower-row">{towers.map((tw) => <span key={tw} title={t(`tower.${tw}.name`)}><Icon name={tw} size={20} label={t(`tower.${tw}.name`)} /></span>)}</span>
              <span class="note">{bare || !boosts ? t('ui.briefing.noBoosts') : t('ui.briefing.boosts', { n: boosts })}</span>
            </div>
            <div class="start-col">
              {run && <p class="note" data-testid="replaces">{t('ui.briefing.replaces', { run })}</p>}
              <button class="btn primary big" data-testid="start" onClick={start}><Icon name="play" size={18} />{endless && canEndless ? t('ui.briefing.startEndless') : t('ui.briefing.start')}</button>
            </div>
          </div>
        </section>
      </div>
    </Page>
  );
}
