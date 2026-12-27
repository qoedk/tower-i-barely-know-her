/**
 * The meta layer: everything that persists or progresses outside a single stage (§11.3, §11.4, §12, §17).
 *
 * Reactive state (signals, read-only for the interface):
 *   profile   the active Profile, or null before one is chosen
 *   slots     three SlotSummary | null, one per save slot. Check needsUpdate before offering a new profile.
 *   progressSaved   whether the last attempted progress write succeeded
 *   notices   things the player should be told (a restored or lost save, an import); show then dismissNotice(id)
 *   The store's `settings` signal is loaded from the save at construction and written back on every change.
 *
 * Methods:
 *   Profiles     selectProfile(slot) createProfile(slot, name) renameProfile(slot, name) deleteProfile(slot)
 *                resetProfile(slot?) dismissNotice(id) dispose()
 *   Progress     rank() stars() boostRank(id) setBoost(id, rank) chapters() hasSeen(key) markSeen(key)
 *   Unlocks      worldUnlocked(id, difficulty?) towersUnlocked(difficulty?) spellsUnlocked(difficulty?)
 *                championUnlocked(difficulty?) endlessUnlocked(id, difficulty?)
 *   Stage        stageConfig(world, difficulty, seed, endless?, purist?) onEvents(events, sim) applyResult(result, next?)
 *                saveRun(snap) loadRun() clearRun()
 *   Tutorial     tutorialDue(world, difficulty) completeTutorial()
 *   Bonus        bonusUnlocked(id, difficulty?) bonusRecord(id)
 *   Training     lessonsDone() lessonStars() completeLesson(id, part?) trainingOfferDue() answerTrainingOffer()
 *   Save data    exportSave() importPreview(json) importApply(json, slot?)
 *
 * The shell may call the stage methods before any profile exists; the first slot is then created quietly
 * with an empty name, so the game is always playable and always saved.
 */
import { effect, signal } from '@preact/signals';
import { screen, settings, type Settings, type StageResult } from '../app/store';
import { ACHIEVEMENTS } from '../data/achievements';
import { DIFFICULTY } from '../data/difficulty';
import { BOOSTS } from '../data/economy';
import { STAGE_WAVES, XP } from '../data/ranks';
import { chaptersRevealed } from '../data/story';
import { BONUS_STAGES, isBonus } from '../data/bonus';
import { isPractice, stageWorld } from '../data/practice';
import type { BonusId, BoostId, DifficultyId, PlayId, SpellId, TowerId, WorldId } from '../data/types';
import { WORLDS } from '../data/worlds';
import type { SaveBackend } from '../save/backend';
import { decodeProfile } from '../save/migrations';
import {
  ExportSchema, ImportRunSchema, IMPORT_LIMIT_BYTES, SAVE_VERSION, RUN_VERSION, SETTINGS_VERSION, SLOT_COUNT, NAME_MAX, SettingsFileSchema, SettingsSchema, freshProfile,
  type Ledger, type Profile, type SettingsFile,
} from '../save/schema';
import { appendRun, decodeRunLog, encodeRunLog, type RunRecord } from '../save/runlog';
import { KEYS, newerSave, readSave, replaceProfile, writeSave } from '../save/store';
import type { RunSnapshot, RunStats, SimEvent, StageConfig } from '../sim/types';
import { Sim } from '../sim/sim';
import * as R from './rules';

export * from './tutorial';
export * from './lessons';
export { rankFor, starsFor, type RankInfo } from './rules';
export type { Profile, ProfileStats } from '../save/schema';

export interface Notice { id: number; key: string; vars?: Record<string, string | number> }

export interface SlotSummary {
  slot: number; name: string; created: string; rank: number; title: string; stars: number; worldsCleared: number;
  last: { world: WorldId; difficulty: DifficultyId }; hasRun: boolean;
}

/** What an import would bring in, for the player to confirm before anything is overwritten. */
export interface ImportSummary { name: string; rank: number; title: string; stars: number; worldsCleared: number; created: string; exported: string }

export type BoostOutcome = 'ok' | 'noProfile' | 'inStage' | 'badRank' | 'stars';

type Rewards = NonNullable<StageResult['rewards']>;
export type BonusRecord = NonNullable<Profile['bonus'][BonusId]>;
const BLANK_BONUS: BonusRecord = { stars: { easy: 0, medium: 0, hard: 0 }, best: {}, cleared: false, eggs: [] };

/** A loadout can never cost more stars than have been earned; a save that says otherwise loses the loadout only. */
function decode(raw: unknown): Profile | null {
  const p = decodeProfile(raw);
  return p && R.starsSpent(p.boosts) > R.starsEarned(p) ? { ...p, boosts: {} } : p;
}

function decodeSettingsFile(raw: unknown): SettingsFile | null {
  const parsed = SettingsFileSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const gain = (now: number, was: number): number => Math.max(0, now - was);

export class Meta {
  readonly profile = signal<Profile | null>(null);
  readonly slots = signal<(SlotSummary | null)[]>([]);
  readonly notices = signal<Notice[]>([]);
  /** The active profile's run log (decision 51): every stage finished or given up, oldest first. */
  readonly runs = signal<RunRecord[]>([]);

  /** Whether the last progress change made it to the backing store. */
  readonly progressSaved = signal(true);
  private profiles: (Profile | null)[] = [];
  private readonly original: (string | null)[] = [];
  private readonly readOnly = new Set<number>();
  private readonly needsNewerGame = new Set<number>();
  private settingsReadOnly = false;
  /** Only the matching wave-ten result can offer a continuation. */
  private continuation: Ledger | null = null;
  private active: number | null = null;
  private seen = new Set<string>();
  private noticeId = 0;
  /** The slot whose run log is loaded, so it is read once per profile and not on every save. */
  private loggedSlot: number | null = null;
  /** A stage that has been configured but has not yet reported anything. */
  private pending: { world: WorldId; difficulty: DifficultyId; seed: number; purist: boolean } | null = null;
  private runSeed: number | null = null;
  /** Counts from events that are not worth a write each; folded in at the next save. */
  private tally = { powersUsed: 0, spellsCast: 0, championsSummoned: 0 };
  private readonly stopSettings: () => void;

  constructor(readonly backend: SaveBackend, private readonly now: () => Date = () => new Date()) {
    backend.remove('run'); // the single unprofiled run key used before profiles existed

    const file = readSave(backend, KEYS.settings, decodeSettingsFile, SETTINGS_VERSION);
    this.settingsReadOnly = file.status === 'newer' || file.status === 'unavailable';
    if (this.settingsReadOnly) this.notifyOnce('notice.' + file.status);
    if (file.status === 'restored') this.notify('notice.settingsRestored');
    if (file.status === 'lost') this.notify('notice.settingsReset');
    // Decision 34: auto-cast became the default. A settings file from before then switches over once, and so do the
    // towers of a run saved before then, or the player would continue a stage in which nothing fires by itself.
    const autoCastOn = !!file.value && !file.value.autoCastRev;
    if (file.value) settings.value = autoCastOn ? { ...file.value.settings, autoCast: true } : file.value.settings;

    for (let slot = 0; slot < SLOT_COUNT; slot++) {
      const read = readSave(backend, KEYS.profile(slot), decode, SAVE_VERSION, RUN_VERSION);
      if (read.status === 'newer' || read.status === 'unavailable') {
        this.readOnly.add(slot);
        if (read.status === 'newer') this.needsNewerGame.add(slot);
        this.notifyOnce('notice.' + read.status);
      }
      this.original[slot] = read.original;
      this.profiles[slot] = read.value;
      if (autoCastOn && read.value?.run?.towers.some((tw) => tw.power === 'active' && !tw.autoCast)) {
        for (const tw of read.value.run.towers) if (tw.power === 'active') tw.autoCast = true;
        if (!this.readOnly.has(slot)) this.persist(slot, read.value, 'progress');
      }
      if (read.status === 'restored') this.notify('notice.restored', { slot: slot + 1 });
      if (read.status === 'lost') {
        // §17: both copies were unreadable, so the slot starts again and the player is told.
        const fresh = freshProfile('', this.now().toISOString());
        this.profiles[slot] = fresh;
        backend.remove(KEYS.runs(slot));
        this.persist(slot, fresh, 'progress');
        this.notify('notice.fresh', { slot: slot + 1 });
      }
    }
    const wanted = file.value?.active ?? null;
    if (wanted !== null && this.readOnly.has(wanted)) this.settingsReadOnly = true;
    this.active = wanted !== null && this.profiles[wanted] ? wanted : null;
    this.publish();
    this.stopSettings = effect(() => { this.writeSettings(settings.value); });
  }

  /** Index of the active profile's slot, or null when nobody has been chosen. Changes with `profile`. */
  get activeSlot(): number | null {
    return this.active;
  }

  /** Stop saving settings changes (tests, hot reload). */
  dispose(): void {
    this.stopSettings();
  }

  // ───────────────────────────── profiles ─────────────────────────────

  /** A future save occupies the slot even when this build cannot display its summary. */
  needsUpdate(slot: number): boolean {
    return this.needsNewerGame.has(slot);
  }

  selectProfile(slot: number): boolean {
    if (!this.profiles[slot]) return false;
    if (this.active !== slot) this.forgetRun();
    this.active = slot;
    this.pending = null;
    this.runSeed = null;
    this.writeSettings(settings.value);
    this.publish();
    return true;
  }

  /** Create a profile in an empty slot and make it the active one. */
  createProfile(slot: number, name: string): boolean {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT || this.profiles[slot]) return false;
    if (this.needsUpdate(slot)) { this.notifyOnce('notice.newer'); return false; }
    if (!this.current(slot) && !this.readOnly.has(slot) && !this.backend.readFailed) {
      this.notifyOnce('notice.changed');
      return false;
    }
    // Storage may be disabled. Keep a memory-only profile playable, with an explicit warning.
    this.commit(freshProfile(name, this.now().toISOString()), slot, 'create');
    return this.selectProfile(slot);
  }

  renameProfile(slot: number, name: string): boolean {
    const p = this.profiles[slot];
    if (!p) return false;
    return this.commit({ ...p, name: name.trim().slice(0, NAME_MAX) }, slot, 'rename');
  }

  deleteProfile(slot: number): boolean {
    if (!this.profiles[slot]) return false;
    if (!this.current(slot)) {
      this.notifyOnce(this.readOnly.has(slot) || this.backend.readFailed ? 'notice.unavailable' : 'notice.changed');
      return false;
    }
    if (!replaceProfile(this.backend, slot, this.original[slot] ?? null, null)) {
      this.notifyOnce('notice.unavailable');
      return false;
    }
    this.original[slot] = null;
    this.profiles[slot] = null;
    if (this.active === slot) this.forgetRun();
    if (this.active === slot) { this.active = null; this.writeSettings(settings.value); }
    this.publish();
    return true;
  }

  /** Add a finished run to the active profile's log. Kept in its own key, so a full store costs the log and never the profile. */
  logRun(rec: RunRecord): void {
    if (this.active === null || !this.current(this.active)) return;
    this.runs.value = appendRun(this.runs.value, rec);
    this.backend.set(KEYS.runs(this.active), encodeRunLog(this.runs.value));
  }

  /** Wipe a profile's progress but keep its slot and name. The interface asks for the typed confirmation. */
  resetProfile(slot: number | null = this.active): boolean {
    const p = slot === null ? null : this.profiles[slot];
    if (slot === null || !p) return false;
    if (!this.commit(freshProfile(p.name, this.now().toISOString()), slot, 'replace')) return false;
    this.notify('notice.reset');
    return true;
  }

  dismissNotice(id: number): void {
    this.notices.value = this.notices.value.filter((n) => n.id !== id);
  }

  // ───────────────────────────── progress ─────────────────────────────

  rank(): R.RankInfo {
    return R.rankFor(this.profile.value?.xp ?? 0);
  }

  /** Stars are never lost: `spent` is only what the current loadout ties up. */
  stars(): { earned: number; spent: number; free: number } {
    const p = this.profile.value;
    const earned = p ? R.starsEarned(p) : 0;
    const spent = p ? R.starsSpent(p.boosts) : 0;
    return { earned, spent, free: earned - spent };
  }

  boostRank(id: BoostId): number {
    return this.profile.value?.boosts[id] ?? 0;
  }

  /** Set a boost to a rank (0 refunds it). Buying up and refunding down are both free, outside a stage only. */
  setBoost(id: BoostId, rank: number): BoostOutcome {
    const p = this.profile.value;
    if (!p) return 'noProfile';
    if (screen.value === 'stage') return 'inStage';
    if (!BOOSTS[id] || !Number.isInteger(rank) || rank < 0 || rank > BOOSTS[id].costs.length) return 'badRank';
    const boosts = { ...p.boosts, [id]: rank };
    if (rank === 0) delete boosts[id];
    if (R.starsSpent(boosts) > R.starsEarned(p)) return 'stars';
    const next = { ...p, boosts };
    this.commit(this.earn(next, null, 0, false)[0]);
    return 'ok';
  }

  /** How many chapters of Her story are revealed (strings `story.1` … `story.<n>`). */
  chapters(): number {
    return chaptersRevealed(this.profile.value?.cleared.length ?? 0);
  }

  hasSeen(key: string): boolean {
    return this.seen.has(key);
  }

  /** Record a codex entry as seen ('tower.archer', 'enemy.greece.runner', 'boss.talos', 'world.egypt'). */
  markSeen(key: string): void {
    if (this.seen.has(key)) return;
    const p = this.ensure();
    this.commit({ ...p, codex: [...p.codex, key] });
  }

  // ───────────────────────────── unlocks ─────────────────────────────
  // Pass the difficulty when asking about a particular stage: on Super Easy everything is open (§11.3).

  worldUnlocked(id: WorldId, difficulty?: DifficultyId): boolean { return R.worldUnlocked(this.profile.value, id, difficulty); }
  towersUnlocked(difficulty?: DifficultyId): TowerId[] { return R.towersUnlocked(this.profile.value, difficulty); }
  spellsUnlocked(difficulty?: DifficultyId): SpellId[] { return R.spellsUnlocked(this.profile.value, difficulty); }
  championUnlocked(difficulty?: DifficultyId): boolean { return R.championUnlocked(this.profile.value, difficulty); }
  endlessUnlocked(id: PlayId, difficulty?: DifficultyId): boolean { return !isBonus(id) && R.endlessUnlocked(this.profile.value, id, difficulty); }
  bonusUnlocked(id: BonusId, difficulty?: DifficultyId): boolean { return R.bonusUnlocked(this.profile.value, id, difficulty); }
  /** Whether a stage with a briefing may be started: a campaign world or a bonus stage. */
  stageUnlocked(id: PlayId, difficulty?: DifficultyId): boolean { return isBonus(id) ? this.bonusUnlocked(id, difficulty) : this.worldUnlocked(id, difficulty); }
  /** What the profile remembers of a bonus stage: stars, best times, curiosities. */
  bonusRecord(id: BonusId): BonusRecord { return this.profile.value?.bonus[id] ?? BLANK_BONUS; }

  // ───────────────────────────── stage ─────────────────────────────

  /**
   * Resolve unlocks and boosts into what the simulation needs. `purist` only means something on Hard, where
   * it switches the loadout off for this stage.
   */
  stageConfig(world: PlayId, difficulty: DifficultyId, seed: number, endless = false, purist = false): StageConfig {
    const p = this.profile.value;
    this.continuation = null;
    const bare = purist && difficulty === 'hard';
    // A bonus stage keeps no ledger: it pays no XP and banks no statistics.
    this.pending = isBonus(world) ? null : { world, difficulty, seed, purist: bare };
    this.runSeed = seed;
    return {
      world, difficulty, seed, boosts: p && !bare ? R.ownedBoosts(p) : {}, towers: this.towersUnlocked(difficulty),
      spells: this.spellsUnlocked(difficulty), champion: this.championUnlocked(difficulty), autoStart: settings.value.autoStart, endless,
    };
  }

  /** Bookkeeping during play: codex entries as things appear, curiosities as they are found. Cheap to call every frame. */
  onEvents(events: readonly SimEvent[], sim: { config: StageConfig }): void {
    // A practice stage leaves the profile exactly as it found it: no codex entries, no tallies, no ledger.
    if (events.length === 0 || sim.config.practice || isPractice(sim.config.world)) return;
    const { difficulty, seed } = sim.config;
    if (isBonus(sim.config.world)) { this.bonusEvents(events, sim.config.world); return; }
    const world: WorldId = sim.config.world;
    let found: number[] | null = null;
    let codex: string[] | null = null;
    const see = (key: string): void => {
      if (this.seen.has(key) || codex?.includes(key)) return;
      (codex ??= []).push(key);
    };
    see(`world.${world}`);
    for (const e of events) {
      switch (e.type) {
        case 'enemySpawn': see(`enemy.${world}.${e.s}`); break;
        case 'bossEnter': see(`boss.${e.s}`); break;
        case 'towerPlaced': see(`tower.${e.s}`); break;
        case 'egg': (found ??= []).push(e.id); break;
        case 'powerUsed': this.tally.powersUsed++; break;
        case 'spell': this.tally.spellsCast++; break;
        case 'champion': this.tally.championsSummoned++; break;
        default: break;
      }
    }
    if (!found && !codex) return;
    let p = this.ensure();
    this.runSeed = seed;
    if (codex) p = { ...p, codex: [...p.codex, ...codex] };
    if (found) {
      let ledger = this.ledgerFor(p, world, difficulty, seed);
      for (const index of found) [p, ledger] = this.grantEgg(p, ledger, index);
      // Achievements wait for the results screen, which is where they are announced.
      p = { ...p, ledger };
    }
    this.commit(p);
  }

  /** Apply a finished stage to the profile and return the result with its rewards filled in. */
  applyResult(result: StageResult, next?: RunSnapshot): StageResult {
    if (isBonus(result.world)) return this.applyBonus(result, result.world, next);
    const { difficulty } = result;
    const world: WorldId = result.world;
    const mode = DIFFICULTY[difficulty];
    const sandbox = mode.allUnlocked;
    let p = this.flushTally(this.ensure());
    let ledger = this.ledgerFor(p, world, difficulty, this.runSeed);
    const rewards: Rewards = { stars: 0, newStars: 0, xp: 0, rankBefore: ledger.rankStart, rankAfter: 1, unlockedTowers: [], unlockedWorld: null, chapter: null, achievements: [] };

    [p, ledger] = this.credit(p, ledger, result.stats, result.seconds);
    result.eggs.forEach((got, index) => { if (got) [p, ledger] = this.grantEgg(p, ledger, index); });

    const codex = [`world.${world}`];
    if (result.won && !ledger.cleared) {
      let xp = R.clearXp(world, difficulty);
      p = { ...p, stats: { ...p.stats, stagesWon: p.stats.stagesWon + 1 } };
      if (!sandbox) {
        const key = difficulty as Exclude<DifficultyId, 'superEasy'>;
        const best = p.stars[world] ?? { easy: 0, medium: 0, hard: 0 };
        rewards.stars = R.starsFor(true, result.lives, result.maxLives, difficulty);
        rewards.newStars = gain(rewards.stars, best[key]);
        xp += rewards.newStars * XP.star;
        if (!p.cleared.includes(world)) {
          rewards.unlockedTowers = R.newTowersFrom(p, world);
          rewards.unlockedWorld = R.nextWorld(world);
          rewards.unlockedBonus = R.bonusFrom(world);
          rewards.chapter = chaptersRevealed(p.cleared.length + 1) > chaptersRevealed(p.cleared.length) ? p.cleared.length + 1 : null;
          p = { ...p, cleared: [...p.cleared, world] };
          for (const t of rewards.unlockedTowers) codex.push(`tower.${t}`);
        }
        p = { ...p, stars: { ...p.stars, [world]: { ...best, [key]: Math.max(best[key], rewards.stars) } } };
        if (ledger.purist && !p.purist.includes(world)) p = { ...p, purist: [...p.purist, world] };
      }
      const earned = Math.round(xp * mode.xpMul);
      p = { ...p, xp: p.xp + earned };
      ledger = { ...ledger, cleared: true, xp: ledger.xp + earned };
    } else if (!result.won && !ledger.cleared && !(result.endless && result.wave > STAGE_WAVES)) {
      // A fall past wave 10 is the end of an endless leg, not a lost stage: the stage itself was already won,
      // and a won run that was carried on into endless has had its ledger closed by then.
      p = { ...p, stats: { ...p.stats, stagesLost: p.stats.stagesLost + 1 } };
    }
    if (result.endless && !sandbox && result.wave > STAGE_WAVES && result.wave > (p.endless[world] ?? 0)) p = { ...p, endless: { ...p.endless, [world]: result.wave } };
    const fresh = codex.filter((k) => !p.codex.includes(k));
    if (fresh.length) p = { ...p, codex: [...p.codex, ...fresh] };
    p = { ...p, last: { world, difficulty } };

    [p, rewards.achievements] = this.earn(p, result, rewards.stars, ledger.purist);
    rewards.xp = ledger.xp;
    rewards.rankAfter = R.rankFor(p.xp).rank;

    // Live endless carries on immediately. A regular win can also continue from its Results screen.
    const atClear = result.won && result.wave === STAGE_WAVES;
    const carriesOn = atClear && result.endless;
    const paid = { ...ledger, xp: 0, rankStart: rewards.rankAfter };
    this.continuation = atClear && !result.endless ? paid : null;
    // The clear and the first endless checkpoint belong in one profile write.
    this.commit({ ...p, run: carriesOn ? (next ?? null) : null, ledger: carriesOn ? paid : null });
    if (!carriesOn) this.runSeed = null;
    return { ...result, rewards };
  }

  /** Save the run in progress into the active profile, banking what it has earned so far. */
  saveRun(snap: RunSnapshot): void {
    // A practice stage is never saved: there is nothing in it to lose.
    if (snap.config.practice || isPractice(snap.config.world)) return;
    const { difficulty, seed, endless } = snap.config;
    if (isBonus(snap.config.world)) {
      // The run itself is kept so that Continue works; nothing it has earned is banked anywhere.
      this.commit({ ...this.ensure(), run: snap });
      return;
    }
    const world: WorldId = snap.config.world;
    let p = this.flushTally(this.ensure());
    const paid = this.continuation;
    this.continuation = null;
    let ledger = paid && endless && snap.waveIndex === STAGE_WAVES && paid.world === world && paid.difficulty === difficulty && paid.seed === seed
      ? paid : this.ledgerFor(p, world, difficulty, seed);
    this.runSeed = seed;
    [p, ledger] = this.credit(p, ledger, snap.stats, snap.tick / 60);
    if (endless && !DIFFICULTY[difficulty].allUnlocked && snap.waveIndex > STAGE_WAVES && snap.waveIndex > (p.endless[world] ?? 0)) p = { ...p, endless: { ...p.endless, [world]: snap.waveIndex } };
    this.commit({ ...p, run: snap, ledger, last: { world, difficulty } });
  }

  loadRun(): RunSnapshot | null {
    const run = this.profile.value?.run ?? null;
    if (run) { this.pending = null; this.runSeed = run.config.seed; }
    return run;
  }

  reportUnreadableRun(): void {
    this.notify('notice.runInvalid');
  }

  clearRun(): void {
    const p = this.profile.value;
    if (p?.run) this.commit({ ...p, run: null });
  }

  // ───────────────────────────── bonus stages ─────────────────────────────
  // A bonus stage stands outside the campaign: its stars, best times and curiosities live in `profile.bonus` and
  // nothing else in the profile moves. No XP, no statistics, no codex entries, no achievements, no `last`.

  private bonusEvents(events: readonly SimEvent[], id: BonusId): void {
    let p: Profile | null = null;
    for (const e of events) {
      if (e.type !== 'egg') continue;
      const egg = BONUS_STAGES[id].eggs[e.id]?.id;
      p ??= this.ensure();
      const rec: BonusRecord = p.bonus[id] ?? BLANK_BONUS;
      if (egg && !rec.eggs.includes(egg)) p = { ...p, bonus: { ...p.bonus, [id]: { ...rec, eggs: [...rec.eggs, egg] } } };
    }
    if (p && p !== this.profile.value) this.commit(p);
  }

  private applyBonus(result: StageResult, id: BonusId, next?: RunSnapshot): StageResult {
    const { difficulty } = result;
    let p = this.ensure();
    const rank = R.rankFor(p.xp).rank;
    let rec: BonusRecord = p.bonus[id] ?? BLANK_BONUS;
    const rewards: Rewards = { stars: 0, newStars: 0, xp: 0, rankBefore: rank, rankAfter: rank, unlockedTowers: [], unlockedWorld: null, chapter: null, achievements: [], bestSeconds: null };
    const eggs = [...rec.eggs];
    result.eggs.forEach((got, index) => {
      const egg = BONUS_STAGES[id].eggs[index]?.id;
      if (got && egg && !eggs.includes(egg)) eggs.push(egg);
    });
    rec = { ...rec, eggs };
    if (result.won && difficulty !== 'superEasy') {
      const best = rec.best[difficulty];
      rewards.stars = R.starsFor(true, result.lives, result.maxLives, difficulty);
      rewards.newStars = gain(rewards.stars, rec.stars[difficulty]);
      rec = {
        ...rec, cleared: true, stars: { ...rec.stars, [difficulty]: Math.max(rec.stars[difficulty], rewards.stars) },
        best: { ...rec.best, [difficulty]: best === undefined ? result.seconds : Math.min(best, result.seconds) },
      };
      rewards.bestSeconds = rec.best[difficulty] ?? null;
    }
    p = { ...p, bonus: { ...p.bonus, [id]: rec } };
    this.commit({ ...p, run: next ?? null });
    this.runSeed = null;
    return { ...result, rewards };
  }

  // ───────────────────────────── tutorial ─────────────────────────────

  /** §14.4: Greece, first play only, never on Super Easy. */
  tutorialDue(world: PlayId, difficulty: DifficultyId): boolean {
    return world === 'greece' && !DIFFICULTY[difficulty].allUnlocked && !(this.profile.value?.tutorialDone ?? false);
  }

  /** Call when the tutorial finishes or is skipped. */
  completeTutorial(): void {
    const p = this.ensure();
    if (!p.tutorialDone) this.commit({ ...p, tutorialDone: true });
  }

  // ───────────────────────────── the Training Ground ─────────────────────────────

  /** Ids of the lessons this profile has finished, in the order they were finished. */
  lessonsDone(): readonly string[] {
    return this.profile.value?.training.lessons ?? [];
  }

  /** The optional parts finished (`archer:2`: where to put it, `archer:3`: growing it), in the order they were finished. */
  lessonStars(): readonly string[] {
    return this.profile.value?.training.stars ?? [];
  }

  /**
   * Remember a finished lesson, or with `part` 2 or 3 one of its optional parts. Part 1 is what makes a lesson
   * learned, exactly as before there were parts. Nothing else about the profile changes: no XP, no stars, no codex.
   */
  completeLesson(id: string, part: 1 | 2 | 3 = 1): void {
    const p = this.profile.value;
    if (!p) return;
    const list = part === 1 ? 'lessons' : 'stars', key = part === 1 ? id : `${id}:${part}`;
    if (!p.training[list].includes(key)) this.commit({ ...p, training: { ...p.training, [list]: [...p.training[list], key] } });
  }

  /** "New here?": offered once, to a profile that has not yet cleared anything or finished a lesson. */
  trainingOfferDue(): boolean {
    const p = this.profile.value;
    return !!p && !p.training.offered && p.cleared.length === 0 && p.training.lessons.length === 0;
  }

  /** Play or Not now: either way the offer is never made again. */
  answerTrainingOffer(): void {
    const p = this.profile.value;
    if (p && !p.training.offered) this.commit({ ...p, training: { ...p.training, offered: true } });
  }

  // ───────────────────────────── export, import ─────────────────────────────

  /** The active profile and the settings as a dated JSON string, with a file name to download it under. */
  exportSave(): { filename: string; json: string } | null {
    const p = this.profile.value;
    if (!p) return null;
    const exported = this.now().toISOString();
    // Names in download lists are visible before anyone opens the file.
    return {
      filename: `tower-save-${exported.slice(0, 10)}.json`,
      json: JSON.stringify({ app: 'tower-i-barely-know-her', exported, profile: p, settings: settings.value }, null, 2),
    };
  }

  /** Validate an exported save and describe it. Returns null (and posts a notice) if it cannot be used. */
  importPreview(json: string): ImportSummary | null {
    const data = this.readExport(json);
    if (!data) { this.notify('notice.importInvalid'); return null; }
    const p = data.profile;
    const rank = R.rankFor(p.xp);
    return { name: p.name, rank: rank.rank, title: rank.title, stars: R.starsEarned(p), worldsCleared: p.cleared.length, created: p.created, exported: data.exported };
  }

  /** Overwrite a slot (the active one by default) with an exported save, once the player has confirmed the preview. */
  importApply(json: string, slot: number | null = this.active): boolean {
    const data = this.readExport(json);
    const target = slot ?? this.profiles.findIndex((p, i) => !p && !this.readOnly.has(i));
    if (!data || !Number.isInteger(target) || target < 0 || target >= SLOT_COUNT) { this.notify('notice.importInvalid'); return false; }
    if (!this.commit(data.profile, target, 'replace')) return false;
    if (data.settings) settings.value = data.settings;
    this.selectProfile(target);
    this.notify('notice.imported');
    return true;
  }

  // ───────────────────────────── internals ─────────────────────────────

  private readExport(json: string): { profile: Profile; settings: Settings | null; exported: string } | null {
    try {
      if (json.length > IMPORT_LIMIT_BYTES || new TextEncoder().encode(json).byteLength > IMPORT_LIMIT_BYTES) return null;
      const file = ExportSchema.safeParse(JSON.parse(json));
      if (!file.success) return null;
      if (newerSave(JSON.stringify(file.data.profile), SAVE_VERSION, RUN_VERSION)) return null;
      const profile = decode(file.data.profile);
      if (!profile) return null;
      const raw = file.data.profile;
      if (raw && typeof raw === 'object' && 'run' in raw && raw.run != null && !profile.run) return null;
      if (raw && typeof raw === 'object' && 'ledger' in raw && raw.ledger != null && !profile.ledger) return null;
      if (profile.run) {
        if (profile.run.config.practice) return null;
        const parsed = ImportRunSchema.safeParse(profile.run);
        if (!parsed.success) return null;
        const run = parsed.data;
        const ledger = profile.ledger;
        const cfg = run.config;
        if (new Set(cfg.towers).size !== cfg.towers.length || new Set(cfg.spells).size !== cfg.spells.length) return null;
        if (run.towers.some(t => !cfg.towers.includes(t.def))) return null;
        if (!isBonus(cfg.world) && ledger && (ledger.world !== cfg.world || ledger.difficulty !== cfg.difficulty || ledger.seed !== cfg.seed)) return null;
        // Decoding the profile alone cannot tell whether its footprints still fit the map.
        Sim.restore(run, { world: stageWorld(cfg.world), recordEvents: false });
        profile.run = run;
      }
      const parsed = file.data.settings === undefined ? null : SettingsSchema.safeParse(file.data.settings);
      return { profile, settings: parsed?.success ? parsed.data : null, exported: file.data.exported };
    } catch {
      return null;
    }
  }

  private notifyOnce(key: string): void {
    if (!this.notices.value.some(n => n.key === key)) this.notify(key);
  }

  private notify(key: string, vars?: Notice['vars']): void {
    this.notices.value = [...this.notices.value, { id: ++this.noticeId, key, vars }];
  }

  private writeSettings(value: Settings): void {
    if (this.settingsReadOnly) return;
    const original = this.backend.get(KEYS.settings);
    if (this.backend.readFailed || newerSave(original, SETTINGS_VERSION)) return;
    writeSave<SettingsFile>(this.backend, KEYS.settings, { version: SETTINGS_VERSION, active: this.active, settings: value, autoCastRev: 1 }, decodeSettingsFile, original);
  }

  /** The active profile, choosing or creating one if the shell got here before the player did. */
  private ensure(): Profile {
    if (this.active === null) {
      let slot = this.profiles.findIndex((p) => p);
      if (slot < 0) {
        slot = this.profiles.findIndex((_, i) => !this.readOnly.has(i));
        if (slot < 0) slot = 0; // Memory only if all slots are protected.
        this.commit(freshProfile('', this.now().toISOString()), slot, 'create');
      }
      this.active = slot;
      this.writeSettings(settings.value);
      this.publish();
    }
    return this.profiles[this.active]!;
  }

  private forgetRun(): void {
    this.pending = null;
    this.runSeed = null;
    this.continuation = null;
    this.tally = { powersUsed: 0, spellsCast: 0, championsSummoned: 0 };
  }

  /** Best effort stale-tab check. LocalStorage has no atomic cross-tab compare and swap. */
  private current(slot: number): boolean {
    if (this.readOnly.has(slot)) return false;
    const raw = this.backend.get(KEYS.profile(slot));
    return !this.backend.readFailed && raw === this.original[slot];
  }

  private persist(slot: number, p: Profile, mode: 'progress' | 'replace'): boolean {
    const current = this.current(slot);
    const expected = this.original[slot] ?? null;
    const ok = current && (mode === 'replace'
      ? replaceProfile(this.backend, slot, expected, JSON.stringify(p))
      : writeSave(this.backend, KEYS.profile(slot), p, decode, expected));
    if (ok) this.original[slot] = JSON.stringify(p);
    else this.notifyOnce(current || this.backend.readFailed || this.readOnly.has(slot) ? 'notice.unavailable' : 'notice.changed');
    this.progressSaved.value = ok;
    return ok;
  }

  private commit(p: Profile, slot: number | null = this.active, action: 'progress' | 'rename' | 'replace' | 'create' = 'progress'): boolean {
    if (slot === null) return false;
    const replace = action === 'replace' || action === 'create';
    const ok = this.persist(slot, p, replace ? 'replace' : 'progress');
    if (!ok && (action === 'replace' || action === 'rename')) return false;
    if (replace && this.active === slot) {
      this.forgetRun();
      this.runs.value = [];
    }
    this.profiles[slot] = p;
    this.publish();
    return ok;
  }

  private publish(): void {
    const p = this.active === null ? null : (this.profiles[this.active] ?? null);
    this.seen = new Set(p?.codex ?? []);
    if (this.loggedSlot !== this.active) {
      this.loggedSlot = this.active;
      this.runs.value = this.active === null || !this.current(this.active) ? [] : decodeRunLog(this.backend.get(KEYS.runs(this.active)));
    }
    this.profile.value = p;
    this.slots.value = Array.from({ length: SLOT_COUNT }, (_, slot) => {
      const s = this.profiles[slot];
      if (!s) return null;
      const rank = R.rankFor(s.xp);
      return { slot, name: s.name, created: s.created, rank: rank.rank, title: rank.title, stars: R.starsEarned(s), worldsCleared: s.cleared.length, last: s.last, hasRun: !!s.run };
    });
  }

  private flushTally(p: Profile): Profile {
    const t = this.tally;
    if (!t.powersUsed && !t.spellsCast && !t.championsSummoned) return p;
    this.tally = { powersUsed: 0, spellsCast: 0, championsSummoned: 0 };
    return { ...p, stats: { ...p.stats, powersUsed: p.stats.powersUsed + t.powersUsed, spellsCast: p.stats.spellsCast + t.spellsCast, championsSummoned: p.stats.championsSummoned + t.championsSummoned } };
  }

  /** The ledger for this run: a new one for a stage that has just been configured, otherwise the one in the profile. */
  private ledgerFor(p: Profile, world: WorldId, difficulty: DifficultyId, seed: number | null): Ledger {
    const blank = { world, difficulty, cleared: false, rankStart: R.rankFor(p.xp).rank, xp: 0, eggs: [], milestones: 0, kills: 0, miniBossKills: 0, bossKills: 0, wavesCleared: 0, coinsEarned: 0, leaks: 0, towersBuilt: 0, seconds: 0 };
    const next = this.pending;
    if (next && next.world === world && next.difficulty === difficulty && (seed === null || next.seed === seed)) {
      this.pending = null;
      return { ...blank, seed: next.seed, purist: next.purist };
    }
    const l = p.ledger;
    if (l && l.world === world && l.difficulty === difficulty && (seed === null || l.seed === seed)) return l;
    return { ...blank, seed: seed ?? 0, purist: false };
  }

  /** Pay the profile the difference between a run's totals and what the ledger says it has already had. */
  private credit(p: Profile, l: Ledger, stats: RunStats, seconds: number): [Profile, Ledger] {
    const kills = gain(stats.kills, l.kills), mini = gain(stats.miniBossKills, l.miniBossKills), boss = gain(stats.bossKills, l.bossKills);
    const waves = gain(stats.wavesCleared, l.wavesCleared), coins = gain(stats.coinsEarned, l.coinsEarned), leaks = gain(stats.leaks, l.leaks);
    const built = gain(stats.towersBuilt, l.towersBuilt), time = gain(seconds, l.seconds);
    const milestones = gain(Math.floor(Math.max(0, stats.wavesCleared - STAGE_WAVES) / XP.endlessEvery), l.milestones);
    const xp = Math.round((kills * XP.kill + mini * XP.miniBoss + boss * XP.boss + waves * XP.wave + milestones * XP.endlessAward) * DIFFICULTY[l.difficulty].xpMul);
    const s = p.stats;
    return [
      {
        ...p, xp: p.xp + xp,
        stats: {
          ...s, kills: s.kills + kills, miniBossKills: s.miniBossKills + mini, bossKills: s.bossKills + boss, wavesCleared: s.wavesCleared + waves,
          coinsEarned: s.coinsEarned + coins, leaks: s.leaks + leaks, towersBuilt: s.towersBuilt + built, secondsPlayed: s.secondsPlayed + time,
        },
      },
      {
        ...l, xp: l.xp + xp, milestones: l.milestones + milestones, kills: l.kills + kills, miniBossKills: l.miniBossKills + mini, bossKills: l.bossKills + boss,
        wavesCleared: l.wavesCleared + waves, coinsEarned: l.coinsEarned + coins, leaks: l.leaks + leaks, towersBuilt: l.towersBuilt + built, seconds: l.seconds + time,
      },
    ];
  }

  /** §12.3: a curiosity pays well the first time it is ever found and a little on later runs; once per run. */
  private grantEgg(p: Profile, l: Ledger, index: number): [Profile, Ledger] {
    const id = WORLDS[l.world]?.eggs[index]?.id;
    if (!id || l.eggs.includes(index)) return [p, l];
    const first = !p.eggs.includes(id);
    const xp = Math.round((first ? XP.eggFirst : XP.eggRepeat) * DIFFICULTY[l.difficulty].xpMul);
    return [
      { ...p, xp: p.xp + xp, eggs: first ? [...p.eggs, id] : p.eggs, stats: { ...p.stats, eggsFound: p.stats.eggsFound + 1 } },
      { ...l, xp: l.xp + xp, eggs: [...l.eggs, index] },
    ];
  }

  /** Add any achievements this state newly satisfies. */
  private earn(p: Profile, result: StageResult | null, stars: number, purist: boolean): [Profile, string[]] {
    const ctx = {
      result, profile: p, stars, purist, sandbox: !!result && DIFFICULTY[result.difficulty].allUnlocked,
      rank: R.rankFor(p.xp).rank, starsEarned: R.starsEarned(p), starsSpent: R.starsSpent(p.boosts),
    };
    const got = ACHIEVEMENTS.filter((a) => !p.achievements.includes(a.id) && a.test(ctx)).map((a) => a.id);
    return [got.length ? { ...p, achievements: [...p.achievements, ...got] } : p, got];
  }
}
