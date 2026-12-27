import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../../app/game';
import * as S from '../../app/store';
import { audio } from '../../audio';
import { t } from '../../i18n/en';
import type { ImportSummary } from '../../meta';
import { IMPORT_LIMIT_BYTES } from '../../save/schema';
import { Choice, Dialog, Page, Slider, Toggle, latestWorld, profileName, tOr } from '../common';
import { Icon } from '../icons';
import { DriveEntry } from '../drive/Entry';
import { OfflineMusic } from '../OfflineMusic';
import { openAside, returnTo, soundTestOpen, go } from '../nav';

const set = (patch: Partial<S.Settings>): void => { S.settings.value = { ...S.settings.value, ...patch }; };
const pct = (v: number): string => t('ui.settings.percent', { n: Math.round(v * 100) });

/** §15.6: every sound effect and music bed by name, so the owner can audition the lot in a few minutes. */
export function SoundTest(): JSX.Element {
  const [playing, setPlaying] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => () => audio.stopTrack(), []);
  const groups = new Map<string, string[]>();
  for (const s of audio.listSounds()) groups.set(s.group, [...(groups.get(s.group) ?? []), s.id]);
  const tracks = audio.listTracks();
  return (
    <div class="soundtest" data-testid="sound-test">
      <p class="lede">{t('ui.soundTest.hint')}</p>
      <section class="panel set-block">
        <h2>{t('ui.soundTest.music')}</h2>
        <ul class="sound-list" data-testid="track-list">
          {tracks.map((tr) => {
            const name = tOr(`track.${tr.id}`, 'ui.soundTest.music');
            const on = playing === tr.id;
            return (
              <li key={tr.id}>
                <button class={`btn small sound ${on ? 'on' : ''}`} data-testid={`track-${tr.id}`} aria-pressed={on} aria-label={on ? t('ui.soundTest.stop') : t('ui.soundTest.play', { name })} onClick={() => { if (on) { audio.stopTrack(); setPlaying(null); } else { audio.playTrack(tr.id); setPlaying(tr.id); } }}>
                  <Icon name={on ? 'stop' : 'music'} size={16} /><span>{name}</span><span class="note">{tOr(`trackSource.${tr.source}`, 'trackSource.procedural')}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p class="note" role="status">{playing ? `${t('ui.soundTest.playing')}: ${tOr(`track.${playing}`, 'ui.soundTest.music')}` : ''}</p>
      </section>
      <section class="panel set-block">
        <h2>{t('ui.soundTest.effects')}</h2>
        {[...groups.entries()].map(([group, ids]) => (
          <div key={group} class="sound-group">
            <h3>{tOr(`soundGroup.${group}`, 'ui.soundTest.effects')}</h3>
            <ul class="sound-list">
              {ids.map((id) => {
                const name = tOr(`sound.${id}`, 'sound.ui.fx');
                return (
                  <li key={id}>
                    <button class={`btn small sound ${last === id ? 'last' : ''}`} data-testid={`sound-${id}`} aria-label={t('ui.soundTest.play', { name })} onClick={() => { audio.playSound(id); setLast(id); }}>
                      <Icon name="sound" size={16} /><span>{name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

function SaveBlock({ game }: { game: Game }): JSX.Element {
  const meta = game.meta;
  const p = meta.profile.value;
  const file = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const selection = useRef(0);
  const [resetting, setResetting] = useState(false);
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState<{ json: string; summary: ImportSummary } | null>(null);
  const word = t('ui.settings.resetWord');

  const doExport = (): void => {
    const out = meta.exportSave();
    if (!out) { setStatus(t('ui.settings.noProfile')); return; }
    const url = URL.createObjectURL(new Blob([out.json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = out.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatus(t('ui.settings.exported', { file: out.filename }));
  };
  const onFile = async (e: Event): Promise<void> => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    // A slow file provider can finish after the player has selected a different save.
    const request = ++selection.current;
    setPending(null);
    setStatus('');
    if (f.size > IMPORT_LIMIT_BYTES) { setStatus(t('save.tooLarge')); return; }
    try {
      const json = await f.text();
      if (request !== selection.current) return;
      const summary = meta.importPreview(json);
      if (summary) setPending({ json, summary });
    } catch {
      if (request === selection.current) setStatus(t('save.unreadable'));
    }
  };
  return (
    <section class="panel set-block" data-testid="save-block">
      <h2>{t('ui.settings.save')}</h2>
      <p class="note">{t('ui.settings.saveNote')}</p>
      <div class="btn-row">
        <button class="btn" data-testid="export-save" onClick={doExport}><Icon name="download" size={16} />{t('ui.settings.export')}</button>
        <button class="btn" data-testid="import-save" onClick={() => file.current?.click()}><Icon name="upload" size={16} />{t('ui.settings.import')}</button>
        <button class="btn danger" data-testid="reset-profile" disabled={!p} onClick={() => { setTyped(''); setResetting(true); }}><Icon name="trash" size={16} />{t('ui.settings.reset')}</button>
        <input ref={file} type="file" accept="application/json,.json" class="sr-only" tabIndex={-1} aria-hidden="true" data-testid="import-file" onChange={(e) => void onFile(e)} />
      </div>
      <p class="note" role="status" data-testid="save-status">{status}</p>
      {resetting && p && (
        <Dialog title={t('ui.settings.resetTitle', { name: profileName(p.name) })} onClose={() => setResetting(false)} testid="reset-dialog">
          <p>{t('ui.settings.resetBody', { word })}</p>
          <label class="sr-only" for="reset-word">{t('ui.settings.resetLabel', { word })}</label>
          <input id="reset-word" class="field" data-testid="reset-word" data-autofocus value={typed} autocomplete="off" autocapitalize="off" placeholder={word} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} />
          <button class="btn" onClick={() => setResetting(false)}>{t('ui.cancel')}</button>
          <button class="btn danger" data-testid="reset-confirm" disabled={typed.trim().toLowerCase() !== word} onClick={() => { meta.resetProfile(); setResetting(false); setStatus(''); }}>{t('ui.settings.resetConfirm')}</button>
        </Dialog>
      )}
      {pending && (
        <Dialog title={t('ui.settings.importTitle')} onClose={() => setPending(null)} testid="import-dialog">
          <p data-testid="import-summary">{t('save.importSummary', { name: profileName(pending.summary.name), rank: pending.summary.rank, stars: pending.summary.stars, worlds: pending.summary.worldsCleared, date: pending.summary.exported.slice(0, 10) })}</p>
          <p>{t('save.importConfirm')}</p>
          <button class="btn" data-autofocus onClick={() => setPending(null)}>{t('ui.cancel')}</button>
          <button class="btn primary" data-testid="import-confirm" onClick={() => { meta.importApply(pending.json); setPending(null); }}>{t('ui.settings.import')}</button>
        </Dialog>
      )}
    </section>
  );
}

/** The settings themselves, shared by the full page and by the sheet that opens over a paused stage. */
export function SettingsBody({ game, inStage }: { game: Game; inStage: boolean }): JSX.Element {
  const s = S.settings.value;
  if (soundTestOpen.value) return <SoundTest />;
  return (
    <div class="settings" data-testid="settings-body">
      <section class="panel set-block">
        <h2>{t('ui.settings.sound')}</h2>
        <Slider label={t('ui.settings.master')} value={s.master} min={0} max={1} step={0.05} show={pct(s.master)} onChange={(v) => set({ master: v })} testid="set-master" />
        <Slider label={t('ui.settings.music')} value={s.music} min={0} max={1} step={0.05} show={pct(s.music)} onChange={(v) => set({ music: v })} testid="set-music" />
        <Slider label={t('ui.settings.sfx')} value={s.sfx} min={0} max={1} step={0.05} show={pct(s.sfx)} onChange={(v) => { set({ sfx: v }); audio.ui('click'); }} testid="set-sfx" />
        <Toggle label={t('ui.settings.mute')} checked={s.muted} onChange={(v) => set({ muted: v })} testid="set-muted" />
        <Toggle label={t('ui.settings.captions')} note={t('ui.settings.captionsNote')} checked={s.captions} onChange={(v) => set({ captions: v })} testid="set-captions" />
        <div class="row-set">
          <div class="row-text"><span class="row-label">{t('ui.settings.soundTest')}</span><span class="note">{t('ui.settings.soundTestNote')}</span></div>
          <button class="btn small" data-testid="open-sound-test" onClick={() => { soundTestOpen.value = true; }}><Icon name="music" size={16} />{t('ui.settings.soundTest')}</button>
        </div>
        {!inStage && <OfflineMusic />}
      </section>

      <section class="panel set-block">
        <h2>{t('ui.settings.display')}</h2>
        <Slider label={t('ui.settings.textSize')} value={s.textSize} min={0.9} max={1.3} step={0.05} show={pct(s.textSize)} onChange={(v) => set({ textSize: v })} testid="set-text-size" />
        <Choice label={t('ui.settings.theatre')} note={t('ui.settings.theatreNote')} name="theatre" value={s.theatre} onChange={(v) => set({ theatre: v })} options={(['full', 'petals', 'minimal'] as const).map((id) => ({ id, label: t(`ui.settings.theatreLevel.${id}`) }))} />
        <Choice label={t('ui.settings.quality')} note={t('ui.settings.qualityNote')} name="quality" value={s.quality} onChange={(v) => set({ quality: v })} options={(['auto', 'low', 'medium', 'high'] as const).map((id) => ({ id, label: t(`ui.settings.qualityLevel.${id}`) }))} />
        <Toggle label={t('ui.settings.reducedMotion')} note={t('ui.settings.reducedMotionNote')} checked={s.reducedMotion} onChange={(v) => set({ reducedMotion: v })} testid="set-reduced-motion" />
        <Toggle label={t('ui.settings.colourBlind')} note={t('ui.settings.colourBlindNote')} checked={s.colourBlind} onChange={(v) => set({ colourBlind: v })} testid="set-colour-blind" />
        <Toggle label={t('ui.settings.damageNumbers')} checked={s.damageNumbers} onChange={(v) => set({ damageNumbers: v })} testid="set-damage-numbers" />
      </section>

      <section class="panel set-block">
        <h2>{t('ui.settings.play')}</h2>
        <Toggle label={t('ui.settings.autoStart')} note={t('ui.settings.autoStartNote')} checked={s.autoStart} onChange={(v) => { set({ autoStart: v }); game.setAutoStart(v); }} testid="set-auto-start" />
        <Toggle label={t('ui.settings.autoCast')} note={t('ui.settings.autoCastNote')} checked={s.autoCast} onChange={(v) => { set({ autoCast: v }); game.setAutoCast(v); }} testid="set-auto-cast" />
        <div class="row-set keys">
          <div class="row-text"><span class="row-label"><Icon name="keyboard" size={16} /> {t('ui.settings.keys')}</span><span class="note">{t('ui.settings.keysNote')}</span></div>
        </div>
      </section>

      {game.canDrive && (!inStage || game.drive.value) && <DriveEntry game={game} />}
      {!inStage && !game.drive.value && <SaveBlock game={game} />}
      {!inStage && (
        <div class="page-foot">
          <button class="btn" data-testid="settings-credits" onClick={() => openAside('credits')}><Icon name="info" size={16} />{t('ui.settings.credits')}</button>
        </div>
      )}
    </div>
  );
}

export function Settings({ game }: { game: Game }): JSX.Element {
  const sub = soundTestOpen.value;
  const back = (): void => { if (sub) soundTestOpen.value = false; else go(returnTo.value); };
  return (
    <Page key={sub ? 'sound-test' : 'main'} title={sub ? t('ui.soundTest.heading') : t('ui.settings.heading')} world={latestWorld(game.meta)} onBack={back} testid="settings">
      <SettingsBody game={game} inStage={false} />
    </Page>
  );
}
