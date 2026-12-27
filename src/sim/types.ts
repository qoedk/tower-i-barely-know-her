import type {
  AbilityDef, BoostId, BossDef, Defence, DifficultyId, PowerChoice, Role, SpellId, StageId, Stats, TargetingMode, TowerId, Toughness, UnitKind,
} from '../data/types';

export const TICKS = 60;
export const sec = (s: number): number => Math.round(s * TICKS);

export type Phase = 'prepare' | 'countdown' | 'wave' | 'intermission' | 'between' | 'victory' | 'defeat';

/** Everything the sim needs to start a stage. Meta systems resolve unlocks and boosts into this. */
export interface StageConfig {
  /** A campaign world, or a practice stage (which then also carries `practice`). */
  world: StageId;
  difficulty: DifficultyId;
  seed: number;
  /** A replay can exclude the last hiding places without changing the combat seed. */
  eggSpots?: readonly number[];
  /** Boost id to rank (1-based); absent or 0 means not owned. */
  boosts: Partial<Record<BoostId, number>>;
  towers: TowerId[];
  spells: SpellId[];
  champion: boolean;
  autoStart: boolean;
  /** Continue past wave 10 with generated waves. */
  endless: boolean;
  /**
   * Practice rules (the Training Ground, optional: added after the contract froze). When present the stage has no
   * waves, lives or purse: enemies of `roles` march in an endless loop, nothing that reaches Her costs anything,
   * coins never run out and the stage can be neither won nor lost. Absent on every campaign stage.
   */
  practice?: PracticeConfig;
}

/** What marches on a practice stage. The player changes it mid-stage with the `Practice` command. */
export interface PracticeConfig { roles: Role[]; toughness: Toughness }

export interface Slow { src: string; pct: number; until: number }

export interface AbilityState { next: number; windupUntil: number; hpIdx: number; n: Record<string, number> }

export interface Enemy {
  id: number; kind: UnitKind; route: number; dist: number;
  x: number; y: number; z: number;
  hp: number; maxHp: number; baseSpeed: number; defence: Defence; bounty: number; lifeCost: number;
  resist: number; flying: boolean; dead: boolean; spawnTick: number;
  slows: Slow[];
  frozenUntil: number; lastFreezeEnd: number; stunUntil: number; haltUntil: number;
  burnDps: number; burnUntil: number; burnJump: boolean;
  soakedUntil: number; sunderUntil: number; sunderWard: boolean; markedUntil: number;
  bleedDps: number; bleedUntil: number; hexUntil: number; hexPct: number;
  chillVuln: number; chillUntil: number;
  /** General "takes more damage" window (boss vents, Open Eye); multiplier applies while tick < vulnUntil. */
  vulnMul: number; vulnUntil: number;
  /** Tower-sourced damage amplification (Open Eye and the like); the strongest current value applies. */
  ampMul: number; ampUntil: number;
  /** Damage-taken multiplier below 1 from allied auras (Terracotta formation). */
  wardMul: number; wardUntil: number;
  speedMul: number; speedUntil: number; armourUntil: number; ignoreSlowUntil: number;
  /** Deflects physical projectiles while tick < parryUntil. */
  parryUntil: number;
  /** Ring buffer of route distance, sampled every 6 ticks, for rewinds (6 s). */
  hist: Float32Array; histHead: number;
  boss: BossDef | null; abilities: AbilityState[];
  /** Scratch values for tower and ability modules, keyed by module-chosen names. */
  c: Record<string, number>;
}

export interface Tower {
  id: number; def: TowerId; x: number; z: number; cx: number; cz: number;
  tier: number; power: PowerChoice | null; targeting: TargetingMode;
  /** Ticks until the next attack; counts down by the tower's rate multiplier. */
  cd: number;
  /** Ticks until the ACTIVE power is ready. */
  powerCd: number; powerMax: number;
  spent: number; placedWave: number; placedInPause: boolean; hasFired: boolean; autoCast: boolean;
  disabledUntil: number; disabledKind: '' | 'silence' | 'frozen' | 'stun' | 'tide';
  rangeMul: number; rangeMulUntil: number; rateMul: number; rateMulUntil: number;
  /**
   * Attack-rate multiplier from a boss's Dread while tick < dreadUntil. Kept apart from `rateMul` so a tower's
   * own timed boost and a boss's debuff cannot overwrite each other. Optional: added after the contract froze.
   */
  dread?: number; dreadUntil?: number;
  /** Aura inputs, reset every tick and written by support towers in their preUpdate. */
  auraRate: number; auraRange: number; auraDamage: number; auraCdRate: number;
  critNext: boolean; dealt: number; high: boolean; nearWater: boolean;
  stats: Stats;
  /** Behaviour scratch state. Cleared at every wave boundary so resumed runs match uninterrupted ones. */
  s: Record<string, number>;
  /** Facing or aim angle for the renderer. */
  aim: number;
  /**
   * What each step actually cost when it was bought: tiers 1 to 4 at indexes 0 to 3, the superpower at 4. A
   * downgrade refunds a share of the last entry. Optional: added after the contract froze (decision 35).
   */
  paid?: number[];
  /** True for a water form: the tower stands on open water (decision 39). Decided by the tile, never saved. Optional: added after the contract froze. */
  water?: boolean;
  /** Range aura from a Lantern raft, reset every tick like the other aura inputs; it adds to `auraRange`. Optional for the same reason. */
  auraLantern?: number;
}

export interface Projectile {
  id: number; owner: number; kind: string;
  x: number; y: number; z: number; tx: number; tz: number; target: number;
  speed: number; damage: number; radius: number;
  /** Free numbers for the owning behaviour (bounces left, flags, …). */
  a: number; b: number; c: number;
  dead: boolean;
}

/** Timed area on the ground: rubble, ink clouds, and other lingering effects. */
export interface Zone {
  id: number; kind: string; owner: number; x: number; z: number; r: number; until: number;
  slow: number; dps: number; a: number;
}

export interface Champion { dist: number; route: number; x: number; y: number; z: number; until: number; cd: number; held: number[] }

export type Command =
  | { type: 'PlaceTower'; tower: TowerId; x: number; z: number }
  | { type: 'Upgrade'; id: number }
  /** One step back: give up the superpower if there is one (the fork reopens), else drop a tier. Part of the cost returns. */
  | { type: 'Downgrade'; id: number }
  | { type: 'ChoosePower'; id: number; choice: PowerChoice }
  | { type: 'Sell'; id: number }
  | { type: 'SetTargeting'; id: number; mode: TargetingMode }
  | { type: 'SetAutoCast'; id: number; on: boolean }
  | { type: 'SetAutoStart'; on: boolean }
  /** The Endless switch (decision 35): on, the stage carries on past wave 10; turned off past wave 10, the wave in progress is the last. */
  | { type: 'SetEndless'; on: boolean }
  | { type: 'StartWave' }
  | { type: 'UsePower'; id: number; x?: number; z?: number }
  | { type: 'CastSpell'; spell: SpellId; x?: number; z?: number }
  | { type: 'SummonChampion' }
  | { type: 'ClickEgg'; index: number }
  | { type: 'TapTower'; id: number }
  | { type: 'Dev'; action: DevAction; n?: number; s?: string }
  /**
   * Practice stages only: remove every tower and the boss (`clear`), choose what marches (`roles`, `toughness`),
   * send one boss from the practice roster down the road (`boss`: its id; refused while one is already there),
   * or make every ACTIVE power ready again (`recharge`). The fields are applied in that order.
   */
  | { type: 'Practice'; roles?: Role[]; toughness?: Toughness; clear?: boolean; boss?: string; recharge?: boolean };

export type DevAction =
  | 'coins' | 'lives' | 'jumpWave' | 'skipWave' | 'spawn' | 'killAll' | 'invulnerable' | 'recharge' | 'favour' | 'stageEvent';

export type EventType =
  | 'towerPlaced' | 'towerUpgraded' | 'towerSold' | 'powerChosen' | 'powerUsed' | 'powerReady'
  | 'fire' | 'hit' | 'status' | 'enemySpawn' | 'enemyDied' | 'leak' | 'coins'
  | 'countdown' | 'waveStart' | 'waveCleared' | 'autosave'
  | 'bossEnter' | 'bossTelegraph' | 'bossAbility' | 'bossDied'
  | 'towerDisabled' | 'towerFreed' | 'spell' | 'champion' | 'championEnd' | 'egg'
  | 'stageEventWarn' | 'stageEvent' | 'victory' | 'defeat' | 'secondWind' | 'fx' | 'invalid';

/**
 * Flat event record for the renderer, audio and UI. `s` is a sub-kind (tower id, fx name, status name),
 * `id` an entity id, `v` a number (damage, coins, seconds), and the two points are world positions.
 */
export interface SimEvent { waveIndex?: number; type: EventType; s: string; id: number; v: number; x: number; z: number; x2: number; z2: number }

export interface RunStats {
  kills: number; miniBossKills: number; bossKills: number; leaks: number; coinsEarned: number; wavesCleared: number;
  towersBuilt: number; towerTypes: TowerId[]; powersActive: number; powersAlwaysOn: number; eggs: number;
}

/** Wave-boundary save of a run (§17). */
export interface RunSnapshot {
  v: 1; config: StageConfig; tick: number; rng: number; waveIndex: number; coins: number; lives: number; favour: number;
  championUsed: boolean; secondWindUsed: boolean; eggsFound: boolean[]; stats: RunStats;
  nextId: number;
  towers: {
    id: number; def: TowerId; x: number; z: number; tier: number; power: PowerChoice | null; targeting: TargetingMode;
    powerCd: number; spent: number; autoCast: boolean; dealt: number;
    /** Absent in saves made before downgrading existed; rebuilt from today's prices then. */
    paid?: number[];
    /** Bought in this planning phase, with no attack since purchase. Older snapshots default to false. */
    refundable?: boolean;
  }[];
}

export type { AbilityDef };
