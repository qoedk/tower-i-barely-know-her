import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import { ENEMIES, ROLE_ORDER, WORLD_SCALING } from '../../data/enemies';
import { STORY } from '../../data/story';
import { STARTER_TOWERS, TOWER_LIST } from '../../data/towers';
import { WORLD_IDS, type BossDef, type TowerDef, type TowerId, type WorldId } from '../../data/types';
import { WORLD_LIST, WORLDS } from '../../data/worlds';
import { t } from '../../i18n/en';
import { Affinities, Page, latestWorld, num, tMaybe, worldName, worldTitle } from '../common';
import { Icon } from '../icons';
import { Island } from '../Island';
import { codexTab, go, type CodexTab } from '../nav';

const TABS: { id: CodexTab; icon: string }[] = [
  { id: 'towers', icon: 'archer' }, { id: 'enemies', icon: 'soldier' }, { id: 'bosses', icon: 'boss' },
  { id: 'worlds', icon: 'map' }, { id: 'curiosities', icon: 'egg' }, { id: 'her', icon: 'her' },
];
const STAT_ROWS: [string, string, (v: number) => string][] = [
  ['damage', 'panel.damage', (v) => num(v)], ['interval', 'panel.rate', (v) => `${v.toFixed(1)}s`], ['range', 'panel.range', (v) => v.toFixed(1)], ['aura', 'panel.range', (v) => v.toFixed(1)],
];

function Unseen(): JSX.Element {
  return <div class="unseen"><Icon name="eye" size={22} /><b>{t('ui.codex.unseen')}</b><span class="note">{t('ui.codex.unseenHint')}</span></div>;
}

function unlockNote(id: TowerId): string {
  if (STARTER_TOWERS.includes(id)) return t('ui.codex.starter');
  const from = WORLD_LIST.find((w) => w.unlocks.includes(id));
  return from ? t('ui.codex.unlocksAt', { world: worldName(from.id) }) : t('ui.codex.unseen');
}

function TowerEntry({ def }: { def: TowerDef }): JSX.Element {
  const key = `tower.${def.id}`;
  return (
    <article class="panel entry" data-testid={`codex-tower-${def.id}`}>
      <header class="entry-head">
        <span class="entry-icon"><Icon name={def.id} size={28} /></span>
        <div>
          <h2>{t(`${key}.name`)}</h2>
          <span class="note">{t(`family.${def.family}`)}{def.element ? `${t('ui.separator')}${t(`element.${def.element}`)}` : ''}{t('ui.separator')}{def.hitsAir ? t('panel.air') : t('panel.ground')}{t('ui.separator')}{t('ui.codex.footprint', { n: def.footprint })}</span>
        </div>
        <span class="cost-tag"><Icon name="coin" size={15} />{def.cost}</span>
      </header>
      <p class="nickname" data-testid="nickname">{t(`${key}.codex`)}</p>
      <p>{t(`${key}.blurb`)}</p>
      <dl class="stat-grid">
        {STAT_ROWS.filter(([k]) => def.base[k]).map(([k, label, fmt]) => [<dt key={k}>{t(label)}</dt>, <dd key={`${k}v`}>{fmt(def.base[k] ?? 0)}</dd>])}
      </dl>
      <ol class="tiers-list">
        {def.upgrades.map((u, i) => (
          <li key={i}>
            <span class="eyebrow">{t('ui.codex.tier', { n: i + 1 })}</span>
            <b>{t(`${key}.upgrades.${i}.name`)}</b>
            <span>{t(`${key}.upgrades.${i}.effect`)}</span>
            <span class="cost-tag"><Icon name="coin" size={14} />{u.cost}</span>
          </li>
        ))}
      </ol>
      <div class="powers">
        {(['active', 'alwaysOn'] as const).map((c) => (
          <div key={c} class={`power ${c}`}>
            <span class="tag"><Icon name={c === 'active' ? 'favour' : 'star'} size={14} />{t(`panel.${c}`)}</span>
            <b>{t(`${key}.${c}.name`)}</b>
            <span>{t(`${key}.${c}.effect`)}</span>
            <span class="note">{c === 'active' ? `${t('panel.cooldown', { n: def.powers.active.cooldown })}${t('ui.separator')}` : ''}{t('ui.codex.cost', { n: def.powers[c].cost })}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function Towers({ game }: { game: Game }): JSX.Element {
  const have = new Set(game.meta.towersUnlocked());
  const known = (id: TowerId): boolean => have.has(id) || game.meta.hasSeen(`tower.${id}`);
  const [pick, setPick] = useState<TowerId>('archer');
  const def = TOWER_LIST.find((d) => d.id === pick) ?? TOWER_LIST[0]!;
  return (
    <div class="master">
      <ul class="picker" aria-label={t('ui.codex.tabs.towers')}>
        {TOWER_LIST.map((d) => (
          <li key={d.id}>
            <button class={`pick ${pick === d.id ? 'on' : ''}`} aria-current={pick === d.id ? 'true' : undefined} data-testid={`codex-pick-${d.id}`} onClick={() => setPick(d.id)}>
              <Icon name={known(d.id) ? d.id : 'lock'} size={20} />
              <span>{known(d.id) ? t(`tower.${d.id}.name`) : t('ui.codex.unseen')}</span>
            </button>
          </li>
        ))}
      </ul>
      {known(def.id) ? <TowerEntry def={def} /> : <article class="panel entry"><Unseen /><p class="note">{unlockNote(def.id)}</p></article>}
    </div>
  );
}

const defenceIcon = (d: string): string => (d === 'none' ? 'runner' : d);

function Enemies({ game }: { game: Game }): JSX.Element {
  return (
    <div class="stack">
      {WORLD_LIST.map((w) => (
        <section key={w.id} class="codex-world">
          <h2>{worldName(w.id)}</h2>
          <ul class="cards">
            {ROLE_ORDER.map((role) => {
              const e = ENEMIES[role];
              const seen = game.meta.hasSeen(`enemy.${w.id}.${role}`);
              return (
                <li key={role} class="panel mini" data-seen={seen ? '1' : '0'}>
                  {seen ? (
                    <>
                      <header class="entry-head"><span class="entry-icon"><Icon name={role} size={24} /></span><div><h3>{t(`enemy.${w.id}.${role}`)}</h3><span class="note">{t(`role.${role}`)}</span></div></header>
                      {tMaybe(`enemyCodex.${w.id}.${role}`) && <p>{tMaybe(`enemyCodex.${w.id}.${role}`)}</p>}
                      <dl class="stat-grid">
                        <dt>{t('ui.codex.health')}</dt><dd>{num(e.health * WORLD_SCALING.health ** WORLD_IDS.indexOf(w.id))}</dd>
                        <dt>{t('ui.codex.defence')}</dt><dd>{e.defence !== 'none' && <Icon name={defenceIcon(e.defence)} size={14} />} {t(`defence.${e.defence}`)}</dd>
                        <dt>{t('ui.codex.lifeCost')}</dt><dd>{t('ui.codex.lives', { n: e.lifeCost })}</dd>
                      </dl>
                      {e.flying && <p class="note"><Icon name="air" size={14} /> {t('ui.codex.flies')}</p>}
                      {e.controlResist > 0 && <p class="note">{t('ui.codex.controlResist', { n: Math.round(e.controlResist * 100) })}</p>}
                    </>
                  ) : <Unseen />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function BossCard({ game, world, def, kind }: { game: Game; world: WorldId; def: BossDef; kind: 'miniBoss' | 'boss' }): JSX.Element {
  const seen = game.meta.hasSeen(`boss.${def.id}`);
  const abilities = [...new Set(def.abilities.map((a) => tMaybe(`ability.${a.type}.name`)).filter((n): n is string => !!n))];
  return (
    <li class="panel mini" data-seen={seen ? '1' : '0'}>
      {seen ? (
        <>
          <header class="entry-head"><span class="entry-icon"><Icon name={kind} size={26} /></span><div><h3>{t(`boss.${def.id}.name`)}</h3><span class="note">{worldName(world)}{t('ui.separator')}{t(`ui.codex.${kind}`)}</span></div></header>
          <p><i>{t(`boss.${def.id}.epithet`)}</i></p>
          {tMaybe(`boss.${def.id}.codex`) && <p>{tMaybe(`boss.${def.id}.codex`)}</p>}
          {abilities.length > 0 && <p class="note">{t('ui.codex.abilities')}{': '}{abilities.join(', ')}</p>}
          <h4>{t('ui.codex.counters')}</h4>
          <ul class="plain">
            <li>{def.defence !== 'none' && <Icon name={def.defence} size={14} />} {t(`ui.codex.counter.${def.defence}`)}</li>
            {def.immuneFrost && <li>{t('ui.codex.counter.immuneFrost')}</li>}
            {def.immuneKnockback && <li>{t('ui.codex.counter.immuneKnockback')}</li>}
            {tMaybe(`boss.${def.id}.counters`) && <li>{tMaybe(`boss.${def.id}.counters`)}</li>}
          </ul>
        </>
      ) : <Unseen />}
    </li>
  );
}

function Bosses({ game }: { game: Game }): JSX.Element {
  return (
    <ul class="cards two">
      {WORLD_LIST.flatMap((w) => [
        <BossCard key={`${w.id}-m`} game={game} world={w.id} def={w.miniBoss} kind="miniBoss" />,
        <BossCard key={`${w.id}-b`} game={game} world={w.id} def={w.boss} kind="boss" />,
      ])}
    </ul>
  );
}

function Worlds({ game }: { game: Game }): JSX.Element {
  return (
    <ul class="cards two">
      {WORLD_IDS.map((id) => {
        const known = !!WORLDS[id] && (game.meta.worldUnlocked(id) || game.meta.hasSeen(`world.${id}`));
        return (
          <li key={id} class="panel mini world-entry" data-seen={known ? '1' : '0'}>
            <Island world={id} locked={!known} />
            <div>
              <h3>{worldName(id)}</h3>
              <span class="note">{worldTitle(id)}</span>
              {known && tMaybe(`world.${id}.blurb`) && <p>{tMaybe(`world.${id}.blurb`)}</p>}
              {known && tMaybe(`world.${id}.her`) && <p class="note">{t('ui.codex.her')}{': '}{tMaybe(`world.${id}.her`)}</p>}
              {known ? <Affinities world={id} /> : <p class="note">{WORLDS[id] ? t('ui.codex.unseen') : t('ui.map.comingSoonHint')}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Curiosities({ game }: { game: Game }): JSX.Element {
  const found = game.meta.profile.value?.eggs ?? [];
  const total = WORLD_IDS.length * 3;
  return (
    <div class="stack">
      <p class="lede" data-testid="curiosity-count">{t('ui.codex.found', { n: found.length, of: total })}{t('ui.separator')}{t('ui.codex.curiositiesHint')}</p>
      <ul class="eggs">
        {WORLD_IDS.flatMap((id) => [0, 1, 2].map((i) => {
          const egg = WORLDS[id]?.eggs[i];
          const got = !!egg && found.includes(egg.id);
          const label = got ? (tMaybe(`egg.${egg.id}.name`) ?? t('ui.codex.curiosity', { n: i + 1 })) : t('ui.codex.notFound');
          const note = got ? tMaybe(`egg.${egg.id}.note`) : null;
          return (
            <li key={`${id}-${i}`} class={`panel egg ${got ? 'got' : ''}`} data-found={got ? '1' : '0'}>
              <span class="egg-icon"><Icon name={got ? 'egg' : 'lock'} size={24} /></span>
              <span class="eyebrow">{worldName(id)}</span>
              <span>{label}</span>
              {note && <span class="note">{note}</span>}
            </li>
          );
        }))}
      </ul>
    </div>
  );
}

function Her({ game }: { game: Game }): JSX.Element {
  const revealed = game.meta.chapters();
  return (
    <div class="stack story" data-testid="her-story" data-chapters={revealed}>
      <p class="lede">{revealed < STORY.chapters ? t('story.locked') : t('ui.codex.storyHint')}</p>
      <ol class="chapters">
        {Array.from({ length: STORY.chapters }, (_, i) => (
          <li key={i} class={`panel chapter ${i < revealed ? '' : 'shut'}`}>
            <span class="eyebrow">{i < revealed ? t('ui.codex.chapter', { n: i + 1 }) : t('ui.codex.chapterLocked', { n: i + 1 })}</span>
            {i < revealed ? <p>{t(`story.${i + 1}`)}</p> : <p class="note"><Icon name="lock" size={14} /> {worldName(WORLD_IDS[i]!)}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Codex({ game }: { game: Game }): JSX.Element {
  const tab = codexTab.value;
  const onKey = (e: KeyboardEvent): void => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex((x) => x.id === tab) + step + TABS.length) % TABS.length]!;
    codexTab.value = next.id;
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <Page title={t('ui.codex.heading')} world={latestWorld(game.meta)} onBack={() => go('map')} testid="codex" wide>
      <div class="tabs" role="tablist" aria-label={t('ui.codex.heading')} onKeyDown={onKey}>
        {TABS.map((x) => (
          <button key={x.id} id={`tab-${x.id}`} class={`tab ${tab === x.id ? 'on' : ''}`} role="tab" aria-selected={tab === x.id} tabIndex={tab === x.id ? 0 : -1} data-autofocus={tab === x.id ? true : undefined} data-testid={`tab-${x.id}`} onClick={() => { codexTab.value = x.id; }}>
            <Icon name={x.icon} size={18} /><span>{t(`ui.codex.tabs.${x.id}`)}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${tab}`} class="tabpanel" data-testid={`panel-${tab}`}>
        {tab === 'towers' ? <Towers game={game} /> : tab === 'enemies' ? <Enemies game={game} /> : tab === 'bosses' ? <Bosses game={game} /> : tab === 'worlds' ? <Worlds game={game} /> : tab === 'curiosities' ? <Curiosities game={game} /> : <Her game={game} />}
      </div>
    </Page>
  );
}
