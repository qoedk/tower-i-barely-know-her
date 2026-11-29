import type { StageId, TowerId } from '../data/types';
import type { SimEvent } from '../sim/types';
import { barSeconds, bedBar } from './bed';
import {
  DUCK,
  LAYER_RULES,
  MusicDirector,
  ROTATION,
  nextInRotation,
  voicingFor,
  type LayerTargets,
} from './director';
import {
  ManifestSchema,
  SCENE_IDS,
  sceneInfo,
  trackFor,
  type BedId,
  type Manifest,
  type SceneId,
  type SceneInfo,
  type Track,
} from './manifest';
import { createMapContext, mapEvent, type SoundCall } from './mapping';
import { mulberry32 } from './scale';
import { SfxBus, buildMaster } from './sfx';
import { INTENSITY } from './sounds/worlds';
import { makeReverb, playPatch } from './synth';
import type { Voicing } from './types';

/** What the engine needs to know about a running stage; the Sim satisfies it. */
export interface StageView {
  config: { world: StageId };
  phase: string;
  waveIndex: number;
  lives: number;
  maxLives: number;
  tower(id: number): { def: TowerId } | undefined;
}

export interface Levels {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

/** Seconds of sound effects the Hourglass's "Yesterday" plays back in reverse. */
const YESTERDAY_SECONDS = 6;
const BED_FADE = 2;
const TENSION_FADE = 3;
/** Lives below this share of the maximum bring in the tension bed, if the world has one. */
const TENSION_LIVES = 0.3;

/** Which enemies the beat cares about: Brutes walk in time, and a living boss brings the drone and the tension bed. */
export function trackEnemies(e: SimEvent, bosses: Set<number>, brutes: Set<number>): void {
  switch (e.type) {
    case 'bossEnter':
      bosses.add(e.id);
      break;
    case 'bossDied':
      bosses.delete(e.id);
      break;
    case 'enemySpawn':
      if (e.s === 'brute') brutes.add(e.id);
      break;
    case 'enemyDied':
      brutes.delete(e.id);
      break;
    case 'leak':
      brutes.delete(e.id);
      bosses.delete(e.id);
      break;
    case 'waveCleared':
    case 'victory':
    case 'defeat':
      brutes.clear();
      bosses.clear();
      break;
  }
}

/** Brute footsteps: one per half note, a little heavier with more of them. */
export const bruteStep = (brutes: number): SoundCall => ({
  id: 'enemy.brute.step',
  gain: Math.min(1.4, 0.8 + 0.15 * brutes),
});

/** One sixteenth-note step of the intensity layers: the pulse on the beat, the shaker off it, the drone every two bars. */
export function playBeat(
  ctx: BaseAudioContext,
  layer: Record<keyof LayerTargets, AudioNode>,
  s: number,
  t: number,
  voicing: Voicing,
  on: LayerTargets,
  bar: number,
  rnd: () => number = Math.random,
): void {
  if (s % 4 === 0 && on.pulse) playPatch(ctx, layer.pulse, null, INTENSITY.pulse, t, { voicing });
  if (s % 4 === 2 && on.shaker)
    playPatch(ctx, layer.shaker, null, INTENSITY.shaker, t + rnd() * 0.008, {
      voicing,
      gain: 0.8 + rnd() * 0.4,
      pan: 0.25,
    });
  if (s % 32 === 0 && on.drone) playPatch(ctx, layer.drone, null, INTENSITY.drone(bar), t, { voicing });
}

/** One music source feeding a gain: a looping recording or the procedural bed. */
interface Bed {
  gain: GainNode;
  stop(fade: number): void;
}

/** The Training Ground's drift through the other beds: what is playing, what is being fetched, and when each step is due (audio-clock seconds). */
interface Rotation {
  queue: SceneId[];
  current: SceneId | null;
  file: string | null;
  next: SceneId | null;
  ready: AudioBuffer | null;
  prepareAt: number;
  advanceAt: number;
  count: number;
}

type AudioCtor = typeof AudioContext;

export class AudioEngine {
  ctx: AudioContext | null = null;
  readonly director = new MusicDirector();
  manifest: Manifest | null = null;
  scene: BedId | null = null;
  private unlocked = false;
  private levels: Levels = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };
  private master!: GainNode;
  private sfx!: SfxBus;
  private music!: GainNode;
  private duck!: GainNode;
  private sceneBus!: GainNode;
  private layer!: Record<keyof LayerTargets, GainNode>;
  private map = createMapContext();
  private bosses = new Set<number>();
  private brutes = new Set<number>();
  private calm: Bed | null = null;
  private tension: Bed | null = null;
  private tense = false;
  private preview: Bed | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private step = 0;
  private layerOffAt: Record<keyof LayerTargets, number> = { pulse: -1, shaker: -1, drone: -1 };
  private timer: ReturnType<typeof setInterval> | null = null;
  private sceneToken = 0;
  private baseUrl = './';
  /** Timings of the Training Ground's rotation; the browser tests shorten them. */
  readonly rotationTimes = { ...ROTATION };
  private rot: Rotation | null = null;

  /** Fetch the manifest. The game is silent of music until this returns, and plays in tune either way. */
  async loadManifest(baseUrl: string): Promise<void> {
    this.baseUrl = baseUrl;
    try {
      const r = await fetch(`${baseUrl}audio/manifest.json`);
      if (r.ok) this.manifest = ManifestSchema.parse(await r.json());
    } catch {
      this.manifest = null;
    }
    // Pick up the real key and any recording for a scene chosen before the manifest arrived.
    if (this.scene) {
      const s = this.scene;
      this.scene = null;
      this.setScene(s);
    }
  }

  /** True once sound can actually be heard: unlocked by a gesture and the context running. */
  get running(): boolean {
    return this.unlocked && this.ctx?.state === 'running';
  }

  /** Create or resume the context. Call from a user gesture; browsers refuse audio before one. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor: AudioCtor | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
        this.build(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }
    this.unlocked = true;
    // Anything but running: iOS also has "interrupted" (a call, Siri, another app's sound), which only a gesture lifts.
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
    if (this.scene && !this.calm) {
      const s = this.scene;
      this.scene = null;
      this.setScene(s);
    }
  }

  setSuspended(hidden: boolean): void {
    if (!this.ctx || !this.unlocked) return;
    if (hidden) void this.ctx.suspend().catch(() => undefined);
    else void this.ctx.resume().catch(() => undefined);
  }

  private build(ctx: AudioContext): void {
    this.master = buildMaster(ctx);
    this.sfx = new SfxBus(ctx, this.master);
    this.sfx.speed = this.gameSpeed;

    this.music = ctx.createGain();
    this.duck = ctx.createGain();
    this.sceneBus = ctx.createGain();
    this.sceneBus.connect(this.duck);
    this.duck.connect(this.music).connect(this.master);
    const mk = (): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.sceneBus);
      return g;
    };
    this.layer = { pulse: mk(), shaker: mk(), drone: mk() };
    this.applyLevels();
    this.timer = setInterval(() => this.tick(), 100);
  }

  setLevels(l: Levels): void {
    this.levels = l;
    this.applyLevels();
  }

  private applyLevels(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const l = this.levels;
    this.master.gain.setTargetAtTime(l.muted ? 0 : l.master, t, 0.03);
    this.music.gain.setTargetAtTime(l.music, t, 0.03);
    this.sfx.level.gain.setTargetAtTime(l.sfx, t, 0.03);
  }

  // ---- sound effects -----------------------------------------------------------------------------------

  /** Play one sound effect. Safe to call at any time; it does nothing until audio is unlocked. */
  play(call: SoundCall): void {
    if (!this.ctx || !this.unlocked) return;
    this.sfx.play(call, this.ctx.currentTime, this.director);
  }

  /** Game speed, 1 to 3: at higher speeds the battle's effects are thinned, not played faster and denser. */
  setSpeed(speed: number): void {
    this.gameSpeed = speed;
    if (this.ctx) this.sfx.speed = speed;
  }
  private gameSpeed = 1;

  /**
   * Hourglass "Yesterday": the last six seconds of sound effects, re-rendered offline from the record of
   * what was played and then reversed, so the battle is heard running backwards.
   */
  /** Why the last `yesterday()` did or did not play; for tests and bug reports. */
  yesterdayWhy = 'not asked';

  async yesterday(): Promise<boolean> {
    const ctx = this.ctx;
    if (!ctx || typeof OfflineAudioContext === 'undefined') {
      this.yesterdayWhy = 'no audio context';
      return false;
    }
    const now = ctx.currentTime;
    const from = now - YESTERDAY_SECONDS;
    const events = this.sfx.recent.filter((p) => p.t >= from && p.t < now);
    if (!events.length) {
      const ts = this.sfx.recent
        .map((p) => (p.t - now).toFixed(2))
        .slice(-6)
        .join(', ');
      this.yesterdayWhy = `nothing in the last ${YESTERDAY_SECONDS} s: ${this.sfx.recent.length} on record, most recent at ${ts || 'none'} s from now`;
      return false;
    }
    this.yesterdayWhy = 'played';
    try {
      const off = new OfflineAudioContext(2, Math.ceil(YESTERDAY_SECONDS * ctx.sampleRate), ctx.sampleRate);
      for (const p of events.slice(-48))
        playPatch(off, off.destination, null, p.patch, p.t - from, {
          voicing: p.voicing,
          gain: p.gain,
          pan: p.pan,
          shift: p.shift,
          cents: p.cents,
          rng: mulberry32(p.seed),
        });
      const buf = await off.startRendering();
      for (let c = 0; c < buf.numberOfChannels; c++) buf.getChannelData(c).reverse();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      // A fixed width: a filter whose input changes between mono and stereo can click (Firefox warns of it).
      lp.channelCount = 2;
      lp.channelCountMode = 'explicit';
      lp.type = 'lowpass';
      lp.frequency.value = 3500;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      // The original was already heard at full level; its echo comes back softer and a little duller.
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.6, t + 0.05);
      g.gain.setValueAtTime(0.6, t + YESTERDAY_SECONDS - 0.3);
      g.gain.linearRampToValueAtTime(0, t + YESTERDAY_SECONDS);
      // Through the combat bus, like the battle it echoes.
      src.connect(lp).connect(g).connect(this.sfx.combat);
      g.connect(this.sfx.combatSend);
      src.start(t);
      src.onended = () => g.disconnect();
      return true;
    } catch (err) {
      this.yesterdayWhy = `render failed: ${String(err)}`;
      // A failed offline render only costs the flourish.
      return false;
    }
  }

  // ---- simulation events -------------------------------------------------------------------------------

  handle(events: SimEvent[], sim: StageView): void {
    this.map.towerOf = (id) => sim.tower(id)?.def ?? null;
    if (this.scene !== sim.config.world) this.setScene(sim.config.world);
    for (const e of events) {
      trackEnemies(e, this.bosses, this.brutes);
      if (e.type === 'bossEnter') this.duckMusic(e.v === 1 ? DUCK.boss : DUCK.miniBoss);
      if (e.type === 'powerUsed' && e.s === 'hourglass') void this.yesterday();
      for (const call of mapEvent(e, this.map)) this.play(call);
    }
    const d = this.director;
    d.wave = sim.waveIndex + 1;
    d.inBattle =
      sim.phase === 'countdown' ||
      sim.phase === 'wave' ||
      sim.phase === 'intermission' ||
      sim.phase === 'between';
    d.bossAlive = this.bosses.size > 0;
    this.setTension(d.inBattle && (d.bossAlive || sim.lives < sim.maxLives * TENSION_LIVES));
  }

  /** Leaving a stage: silence the battle layers and forget its enemies. */
  endStage(): void {
    this.bosses.clear();
    this.brutes.clear();
    this.map = createMapContext();
    this.director.inBattle = false;
    this.director.bossAlive = false;
    this.setTension(false);
  }

  private duckMusic(d: { db: number; seconds: number }): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(10 ** (-d.db / 20), t, 0.08);
    this.duck.gain.setTargetAtTime(1, t + d.seconds, 0.4);
  }

  // ---- the beat: intensity layers and Brute footsteps ----------------------------------------------------

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const d = this.director;
    const now = ctx.currentTime;
    if (this.rot) this.rotate(this.rot, now);
    const targets = d.targets;
    for (const k of ['pulse', 'shaker', 'drone'] as const) {
      const on = targets[k];
      // Each layer fades across about three seconds (§15.4 asks for two to four).
      this.layer[k].gain.setTargetAtTime(on ? 1 : 0, now, LAYER_RULES.fadeSeconds / 3);
      if (on) this.layerOffAt[k] = -1;
      else if (this.layerOffAt[k] < 0) this.layerOffAt[k] = now + LAYER_RULES.fadeSeconds + 1;
    }
    const sounding = (k: keyof LayerTargets): boolean => targets[k] || now < this.layerOffAt[k];
    const six = d.sixteenth;
    const first = Math.ceil((now + 0.02 - d.origin) / six);
    if (this.step < first) this.step = first;
    const voicing = d.voicing;
    for (; d.origin + this.step * six < now + 0.3; this.step++) {
      const t = d.origin + this.step * six;
      const s = this.step;
      playBeat(
        ctx,
        this.layer,
        s,
        t,
        voicing,
        { pulse: sounding('pulse'), shaker: sounding('shaker'), drone: targets.drone },
        barSeconds(d.info),
      );
      // Brutes walk in half notes: heavy and slow.
      if (s % 8 === 0 && this.brutes.size > 0 && d.inBattle) this.play(bruteStep(this.brutes.size));
    }
  }

  // ---- music beds --------------------------------------------------------------------------------------

  /** Change the music: the menu, a world, or silence. Loads that world's bed the first time it is needed. */
  setScene(scene: BedId | null): void {
    if (scene === this.scene) return;
    this.scene = scene;
    const token = ++this.sceneToken;
    this.calm?.stop(BED_FADE);
    this.tension?.stop(BED_FADE);
    this.calm = this.tension = null;
    this.tense = false;
    this.rot = null;
    if (!scene) return;
    const info = sceneInfo(this.manifest, scene);
    const ctx = this.ctx;
    this.director.setScene(info, ctx ? ctx.currentTime + 0.1 : 0);
    this.step = 0;
    if (!ctx || !this.unlocked) return;
    // The procedural bed starts at once; a recording replaces it when (and if) it has loaded.
    this.calm = this.proceduralBed(scene, info, this.sceneBus);
    this.fadeTo(this.calm.gain, 1, BED_FADE);
    if (scene === 'training') {
      const t = ctx.currentTime,
        T = this.rotationTimes;
      this.rot = {
        queue: [],
        current: null,
        file: null,
        next: null,
        ready: null,
        prepareAt: t + Math.max(0, T.lead - T.preload),
        advanceAt: t + T.lead,
        count: 0,
      };
    }
    const calmTrack = trackFor(this.manifest, scene, false);
    const tensionTrack = trackFor(this.manifest, scene, true);
    if (calmTrack?.file) {
      void this.loadBuffer(calmTrack.file).then((buf) => {
        if (!buf || token !== this.sceneToken) return;
        const old = this.calm;
        this.calm = this.loopBed(buf, calmTrack.loopOverlap, this.sceneBus);
        this.fadeTo(this.calm.gain, this.tense && this.tension ? 0 : 1, BED_FADE);
        old?.stop(BED_FADE);
      });
    }
    if (tensionTrack?.file) {
      void this.loadBuffer(tensionTrack.file).then((buf) => {
        if (!buf || token !== this.sceneToken) return;
        this.tension = this.loopBed(buf, tensionTrack.loopOverlap, this.sceneBus);
        if (this.tense) this.applyTension();
      });
    }
  }

  private setTension(on: boolean): void {
    if (on === this.tense) return;
    this.tense = on;
    this.applyTension();
  }

  /** Crossfade between the calm and tension beds. Without a tension bed the calm one simply stays. */
  private applyTension(): void {
    if (!this.tension || !this.calm) return;
    this.fadeTo(this.calm.gain, this.tense ? 0 : 1, TENSION_FADE);
    this.fadeTo(this.tension.gain, this.tense ? 1 : 0, TENSION_FADE);
  }

  private fadeTo(g: GainNode, value: number, seconds: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Whatever was scheduled (a cross-fade's ramps) gives way: hold the level it has reached and ease from there.
    const held = g.gain.value;
    try {
      g.gain.cancelScheduledValues(0);
      g.gain.setValueAtTime(held, t);
      g.gain.setTargetAtTime(value, t, seconds / 3);
    } catch {
      // A browser that will not take events on this parameter right now still gets the right end state.
      try {
        g.gain.cancelScheduledValues(0);
      } catch {
        /* nothing scheduled */
      }
      g.gain.value = value;
    }
  }

  // ---- the Training Ground's rotation ------------------------------------------------------------------

  /**
   * One step of the rotation, called from the beat's timer (so it sleeps with the audio context). Shortly before
   * a bed's turn its recording is fetched; at its turn it fades in over the bed before it with an equal-power
   * cross-fade. A world with no recording, or one that has not arrived in time, plays its procedural bed.
   * The effects follow: the director takes each bed's key, scale and tempo as it comes in.
   */
  private rotate(r: Rotation, now: number): void {
    const ctx = this.ctx!;
    const T = this.rotationTimes;
    if (!r.next && now >= r.prepareAt) {
      const next = nextInRotation(SCENE_IDS, r.queue, r.current);
      r.next = next;
      r.ready = null;
      const file = trackFor(this.manifest, next, false)?.file;
      if (file)
        void this.loadBuffer(file).then((buf) => {
          if (this.rot === r && r.next === next) r.ready = buf;
        });
    }
    if (!r.next || now < r.advanceAt) return;
    const world = r.next;
    const track = trackFor(this.manifest, world, false);
    const info = sceneInfo(this.manifest, world);
    const bed =
      r.ready && track
        ? this.loopBed(r.ready, track.loopOverlap, this.sceneBus)
        : this.proceduralBed(world, info, this.sceneBus);
    const from = this.calm;
    const N = 24,
      at = now + 0.05;
    // Short ramps, not one value curve: Firefox refuses any later event on a parameter while a curve is running,
    // and leaving the Training Ground in the middle of a cross-fade must still be able to fade this bed out.
    bed.gain.gain.setValueAtTime(0, now);
    for (let i = 1; i < N; i++)
      bed.gain.gain.linearRampToValueAtTime(
        Math.sin((i / (N - 1)) * Math.PI * 0.5),
        at + (i / (N - 1)) * T.fade,
      );
    if (from) {
      const g = from.gain.gain,
        level = g.value;
      g.cancelScheduledValues(0);
      g.setValueAtTime(level, now);
      g.setValueAtTime(level, at);
      for (let i = 1; i < N; i++)
        g.linearRampToValueAtTime(
          level * Math.cos((i / (N - 1)) * Math.PI * 0.5),
          at + (i / (N - 1)) * T.fade,
        );
      setTimeout(() => from.stop(0.2), (T.fade + 0.3) * 1000);
    }
    // Only the bed that is playing and the one being fetched are ever held decoded.
    const old = r.file;
    if (old && old !== track?.file)
      setTimeout(
        () => {
          if (this.rot?.file !== old) this.buffers.delete(old);
        },
        (T.fade + 1) * 1000,
      );
    this.calm = bed;
    r.current = world;
    r.file = track?.file ?? null;
    r.next = null;
    r.ready = null;
    r.count++;
    this.director.setScene(info, ctx.currentTime + 0.1);
    this.step = 0;
    r.advanceAt = now + T.hold;
    r.prepareAt = now + Math.max(0, T.hold - T.preload);
  }

  /** What the rotation is doing, and (for the browser tests) new timings, which take effect at once. */
  rotation(times?: Partial<typeof ROTATION>): { bed: string | null; count: number; held: number } {
    if (times) {
      Object.assign(this.rotationTimes, times);
      const r = this.rot,
        T = this.rotationTimes;
      if (r && this.ctx) {
        r.advanceAt = this.ctx.currentTime + (r.count ? T.hold : T.lead);
        r.prepareAt = r.advanceAt - T.preload;
      }
    }
    return {
      bed: this.rot ? (this.rot.current ?? 'training') : null,
      count: this.rot?.count ?? 0,
      held: this.buffers.size,
    };
  }

  private loadBuffer(file: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(file);
    if (!p) {
      p = (async () => {
        try {
          const r = await fetch(`${this.baseUrl}audio/${file}`);
          if (!r.ok || !this.ctx) return null;
          return await this.ctx.decodeAudioData(await r.arrayBuffer());
        } catch {
          return null;
        }
      })();
      this.buffers.set(file, p);
    }
    return p;
  }

  /** The procedural bed, scheduled a bar at a time just ahead of the clock. */
  private proceduralBed(scene: BedId, info: SceneInfo, dest: AudioNode): Bed {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(dest);
    const send = ctx.createGain();
    send.connect(makeReverb(ctx, 2.2)).connect(gain);
    const bar = barSeconds(info);
    const t0 = ctx.currentTime + 0.1;
    const voicing = voicingFor(info);
    let next = 0;
    const schedule = (): void => {
      if (ctx.state !== 'running') return;
      // A context that slept (hidden tab) must not come back with a burst of missed bars.
      next = Math.max(next, Math.floor((ctx.currentTime - t0) / bar));
      while (t0 + next * bar < ctx.currentTime + 1.5) {
        playPatch(ctx, gain, send, bedBar(scene, info, next), Math.max(ctx.currentTime, t0 + next * bar), {
          voicing,
          rng: mulberry32(next + 1),
        });
        next++;
      }
    };
    schedule();
    const timer = setInterval(schedule, 400);
    return {
      gain,
      stop: (fade) => {
        clearInterval(timer);
        this.fadeTo(gain, 0, fade);
        setTimeout(() => gain.disconnect(), (fade * 2 + 1) * 1000);
      },
    };
  }

  /**
   * A looping recording: each pass overlaps the next by `overlap` seconds with an equal-power crossfade,
   * which hides the gap MP3 encoding leaves at the ends of a file (§15.5).
   */
  private loopBed(buffer: AudioBuffer, overlap: number, dest: AudioNode): Bed {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(dest);
    const ov = Math.max(0.05, Math.min(overlap, buffer.duration / 3));
    const period = buffer.duration - ov;
    const N = 64;
    const up = Float32Array.from({ length: N }, (_, i) => Math.sin((i / (N - 1)) * Math.PI * 0.5));
    const down = Float32Array.from({ length: N }, (_, i) => Math.cos((i / (N - 1)) * Math.PI * 0.5));
    let nextStart = ctx.currentTime + 0.1;
    const sources = new Set<AudioBufferSourceNode>();
    const schedule = (): void => {
      if (ctx.state !== 'running') return;
      if (nextStart < ctx.currentTime) nextStart = ctx.currentTime + 0.05;
      while (nextStart < ctx.currentTime + 3) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const g = ctx.createGain();
        g.gain.setValueCurveAtTime(up, nextStart, ov);
        g.gain.setValueCurveAtTime(down, nextStart + period, ov);
        src.connect(g).connect(gain);
        src.start(nextStart);
        sources.add(src);
        src.onended = () => {
          sources.delete(src);
          g.disconnect();
        };
        nextStart += period;
      }
    };
    schedule();
    const timer = setInterval(schedule, 1000);
    return {
      gain,
      stop: (fade) => {
        clearInterval(timer);
        this.fadeTo(gain, 0, fade);
        setTimeout(
          () => {
            for (const s of sources) {
              try {
                s.stop();
              } catch {
                /* already ended */
              }
            }
            gain.disconnect();
          },
          (fade * 2 + 1) * 1000,
        );
      },
    };
  }

  // ---- Sound Test --------------------------------------------------------------------------------------

  listTracks(): { id: string; world: string; role: string; source: string }[] {
    const tracks: Pick<Track, 'id' | 'world' | 'role' | 'source'>[] =
      this.manifest?.tracks ??
      SCENE_IDS.map((s) => ({
        id: s === 'menu' ? 'menu-theme' : `${s}-calm`,
        world: s,
        role: s === 'menu' ? ('theme' as const) : ('calm' as const),
        source: 'procedural' as const,
      }));
    return tracks.map((t) => ({ id: t.id, world: t.world, role: t.role, source: t.source }));
  }

  /** Audition one bed by id. The scene's own music steps aside until `stopTrack`. */
  playTrack(id: string): void {
    const ctx = this.ctx;
    const entry = this.listTracks().find((t) => t.id === id);
    if (!ctx || !this.unlocked || !entry) return;
    this.preview?.stop(0.5);
    this.preview = null;
    this.fadeTo(this.sceneBus, 0, 0.5);
    const scene = entry.world as SceneId;
    const track = this.manifest?.tracks.find((t) => t.id === id) ?? null;
    const info: SceneInfo = track
      ? { key: track.key, scale: track.scale, tempo: track.tempo }
      : sceneInfo(this.manifest, scene);
    const start = (bed: Bed): void => {
      this.preview = bed;
      this.fadeTo(bed.gain, 1, 0.5);
    };
    if (track?.file) {
      const token = ++this.previewToken;
      void this.loadBuffer(track.file).then((buf) => {
        if (token !== this.previewToken) return;
        start(
          buf ? this.loopBed(buf, track.loopOverlap, this.duck) : this.proceduralBed(scene, info, this.duck),
        );
      });
    } else {
      ++this.previewToken;
      start(this.proceduralBed(scene, info, this.duck));
    }
  }
  private previewToken = 0;

  stopTrack(): void {
    ++this.previewToken;
    this.preview?.stop(0.5);
    this.preview = null;
    if (this.ctx) this.fadeTo(this.sceneBus, 1, 1);
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
