import { signal } from '@preact/signals';
import type { BonusId, DifficultyId, PlayId, PowerChoice, Role, SpellId, StageId, TargetingMode, TowerId, Toughness, UnitKind, WorldId } from '../data/types';
import type { Phase, RunStats } from '../sim/types';

/** UI-facing state. The session writes it a few times a second; components only read it. */
export type Screen = 'loading' | 'title' | 'profiles' | 'map' | 'briefing' | 'stage' | 'shop' | 'codex' | 'achievements' | 'settings' | 'credits';

export interface Settings {
  master: number; music: number; sfx: number; muted: boolean;
  theatre: 'full' | 'petals' | 'minimal'; reducedMotion: boolean; damageNumbers: boolean; autoStart: boolean; autoCast: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high'; colourBlind: boolean; textSize: number; captions: boolean; speed: number;
}

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8, music: 0.6, sfx: 0.8, muted: false, theatre: 'full',
  reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  // Auto-cast is on unless the player says otherwise (decision 34; the brief's §7.0 had it off).
  damageNumbers: false, autoStart: true, autoCast: true, quality: 'auto', colourBlind: false, textSize: 1, captions: false, speed: 1,
};

export interface TowerSlot { id: TowerId; cost: number; affordable: boolean; locked: boolean; affinity: -1 | 0 | 1; hotkey: string }

export interface SelectedTower {
  id: number; def: TowerId; tier: number; power: PowerChoice | null; targeting: TargetingMode; autoCast: boolean;
  nextCost: number; canAfford: boolean; sellValue: number; powerCd: number; powerMax: number; disabled: '' | 'silence' | 'frozen' | 'stun' | 'tide';
  stats: Record<string, number>; range: number; dealt: number; sx: number; sy: number;
  /** One step back: whether there is one, what it returns, and whether it is the superpower that would go. */
  canDowngrade: boolean; downgradeValue: number; downgradeFork: boolean;
  /** A water form (decision 39): the panel names it and describes its own tiers. */
  water: boolean;
}

/** More than one tower selected at once (decision 35): what the group panel shows and what each bulk action would do. */
export interface GroupState {
  count: number;
  /** Every tower on the map, and how many are of the kind the selection started from. */
  all: number; kind: TowerId | null; kindCount: number;
  /** True while the selection is only towers of `kind`. */
  kindOnly: boolean;
  /** Upgrade each by one: `can` of the `of` towers that have a tier left, cheapest first, for `cost`; `fork` wait for a choice. */
  upgrade: { cost: number; can: number; of: number; fork: number };
  downgrade: { n: number; refund: number };
  targeting: TargetingMode | 'mixed';
  /** Towers with an ACTIVE superpower, and how many of those cast it themselves. */
  powers: number; autoCast: number;
  sellValue: number;
  /** The outline of each selected tower's footprint and where its tick goes, in CSS pixels. */
  marks: { id: number; points: string; bx: number; by: number }[];
}

export interface HudState {
  world: StageId; difficulty: DifficultyId; phase: Phase; wave: number; waves: number; endless: boolean;
  /** The Endless switch (decision 35): the stage carries on past wave 10 while this is on. */
  endlessOn: boolean;
  coins: number; lives: number; maxLives: number; favour: number; countdown: number; intermission: boolean;
  /**
   * `parts` is present once a boss is in more than one body (the Vanishing Point): each body's health against what
   * it had when they parted, in a fixed order, with a fallen body left in at nothing. `hp` is then all of them.
   */
  boss: { id: string; kind: 'miniBoss' | 'boss'; hp: number; max: number; marks: number[]; parts?: { hp: number; max: number }[] } | null;
  slots: TowerSlot[]; selected: SelectedTower | null; group: GroupState | null; next: { unit: UnitKind; count: number }[];
  spells: { id: SpellId; cost: number; ready: boolean }[]; champion: { available: boolean; used: boolean; cost: number };
  eggs: number; dev: boolean; fps: number; /** Device pixels drawn per CSS pixel. */ res: number; drawCalls: number; canBuild: boolean;
  /** Present on a practice stage only (the Training Ground): what is marching. */
  practice?: { roles: Role[]; toughness: Toughness };
}

export interface StageResult {
  world: PlayId; difficulty: DifficultyId; won: boolean; lives: number; maxLives: number; seconds: number; wave: number;
  stats: RunStats; eggs: boolean[]; endless: boolean;
  /** Filled in by the meta layer after it has applied the result to the profile. */
  rewards?: { stars: number; newStars: number; xp: number; rankBefore: number; rankAfter: number; unlockedTowers: TowerId[]; unlockedWorld: WorldId | null; chapter: number | null; achievements: string[];
    /** Bonus stages this result opened, and (on a bonus stage) the best winning time so far in seconds. */
    unlockedBonus?: BonusId[]; bestSeconds?: number | null;
  };
}

export interface Aim { kind: 'power' | 'spell'; towerId?: number; spell?: SpellId; path: boolean }
export interface BossCard { id: string; big: boolean; until: number }
export interface Caption { text: string; id: number }

export const screen = signal<Screen>('loading');
export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const hud = signal<HudState | null>(null);
export const placing = signal<TowerId | null>(null);
/**
 * "Many" on the One / Many switch beside the tower bar: the picked tower stays in hand and every tile click places
 * another. Set by the switch, or by a double click, double tap or double number key on a tower.
 */
export const placeLocked = signal(false);
/** The tower in hand may only go on water (decision 39): Shift with its number, or a right-click on its button. */
export const placeWater = signal(false);
/**
 * What the player last chose on the switch by hand. It outlives a stage (not the page), and is what the switch goes
 * back to when a tower is put away, so a "Many" that only came from a double press is dropped with the tower.
 */
export const placeManyPref = signal(false);
export const selected = signal<number>(-1);
/** The towers selected together (decision 35). Fewer than two means no group: `selected` is then the one tower, or -1. */
export const group = signal<number[]>([]);
/** The kind of the tower a group selection started from, for the "only this kind" switch. */
export const groupKind = signal<TowerId | null>(null);
/** True while the group is only towers of `groupKind`. */
export const groupKindOnly = signal(false);
/**
 * Until this moment (performance.now() time) the tower panel lets presses fall through to the stage. A tap selects
 * at once and the panel opens at once, but on a phone the panel opens over the island: without this the second
 * tap of a double tap would land on the panel instead of the tower.
 */
export const panelThrough = signal(0);
/** "Sell all" has been pressed once and waits for a second press (performance.now() time it lapses), else 0. */
export const sellAllArmed = signal(0);
/** The Marshal's last report, shown in the group panel until the selection changes. */
export const marshalNote = signal('');
export const paused = signal(false);
export const speed = signal(1);
export const aim = signal<Aim | null>(null);
export const pendingPlace = signal<{ tower: TowerId; x: number; z: number; sx: number; sy: number; ok: boolean } | null>(null);
export const bossCard = signal<BossCard | null>(null);
export const toast = signal<{ text: string; id: number } | null>(null);
export const captions = signal<Caption[]>([]);
export const result = signal<StageResult | null>(null);
export const devOpen = signal(false);
export const fork = signal<number>(-1);
/** A stage event is about to happen (Kanagawa's Wave): a short banner until `until` (performance.now() time). */
export const stageWarning = signal<{ text: string; until: number } | null>(null);

/**
 * The keyboard tile cursor, in CSS pixels for the overlay: the outline of the tile (or footprint) it sits on,
 * where its badge goes, and what the tile offers. Null while the pointer is in charge.
 */
export interface TileCursor { x: number; z: number; points: string; bx: number; by: number; state: 'build' | 'blocked' | 'tower' | 'plain' }
export const cursor = signal<TileCursor | null>(null);
/** The one polite live region: the latest thing a screen-reader user should hear. */
export const announcement = signal<{ text: string; id: number } | null>(null);

/**
 * The tower whose info card is showing. Picking a tower never opens it: a mouse resting on a slot does, a long
 * press does, the I key does, and so does a tap on a slot while info mode is on.
 */
export const cardTower = signal<TowerId | null>(null);
/** The "i" button beside the tower bar is pressed: a tap on a slot shows that tower's card instead of picking it. */
export const infoMode = signal(false);
/**
 * Practice stages: whose card is showing (a marching role, or with `boss` the boss of that id), and where (CSS
 * pixels) when it came from the stage. A `pinned` card was asked for with a button and stays until it is closed.
 */
export const enemyCard = signal<{ role: UnitKind; boss?: string; pinned?: boolean; x?: number; y?: number } | null>(null);
/**
 * Practice stages: the tile a lesson points at, as an outline in CSS pixels for the overlay (`points`), with
 * where its label goes and which tower it is for. Null when no lesson is pointing anywhere.
 */
export interface TileHint { x: number; z: number; tower: TowerId; points: string; lx: number; ly: number }
export const tileHint = signal<TileHint | null>(null);
/** Practice stages: the stretch of road a lesson is about, one outline per tile, with a word (`label`) at `lx`, `ly`. */
export interface TileZone { label: string; polys: string[]; lx: number; ly: number }
export const tileZone = signal<TileZone | null>(null);

let announceId = 0;
export function announce(text: string): void {
  announcement.value = { text, id: ++announceId };
}

let toastId = 0;
/** Show a brief line of text in the game's voice. */
export function say(text: string): void {
  toast.value = { text, id: ++toastId };
}
