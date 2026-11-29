import { DIFFICULTY } from '../data/difficulty';
import { BOOSTS } from '../data/economy';
import { RANKS, STARS, XP } from '../data/ranks';
import { STARTER_TOWERS, TOWERS, TOWER_LIST } from '../data/towers';
import { BONUS_AFTER } from '../data/bonus';
import { BONUS_IDS, BOOST_IDS, SPELL_IDS, WORLD_IDS, type BonusId, type BoostId, type DifficultyId, type SpellId, type TowerId, type WorldId } from '../data/types';
import { WORLDS } from '../data/worlds';
import type { Profile } from '../save/schema';

/** Pure progression rules (§11, §12). Everything here is a function of plain data. */

export interface RankInfo { rank: number; title: string; into: number; needed: number }

/** XP to go from `rank` to the next one. */
export const rankCost = (rank: number): number => RANKS.base + RANKS.perRank * rank;

/** Rank for a total XP. `title` is a string key; `needed` is 0 at the top rank. */
export function rankFor(xp: number): RankInfo {
  let rank = 1;
  let left = Math.max(0, xp);
  while (rank < RANKS.max && left >= rankCost(rank)) left -= rankCost(rank++);
  return { rank, title: `rank.${rank}`, into: rank >= RANKS.max ? 0 : left, needed: rank >= RANKS.max ? 0 : rankCost(rank) };
}

/** §11.4. Super Easy gives none. */
export function starsFor(won: boolean, lives: number, maxLives: number, difficulty: DifficultyId): number {
  if (!won || !DIFFICULTY[difficulty].stars || maxLives <= 0) return 0;
  const share = lives / maxLives + 1e-9;
  return share >= STARS.three ? 3 : share >= STARS.two ? 2 : 1;
}

export function starsEarned(p: Profile): number {
  let n = 0;
  for (const s of Object.values(p.stars)) if (s) n += s.easy + s.medium + s.hard;
  return n;
}

/** Stars a boost costs in total at a rank (ranks are bought in order, so the costs add up). */
export function boostCost(id: BoostId, rank: number): number {
  let n = 0;
  for (let i = 0; i < rank; i++) n += BOOSTS[id].costs[i] ?? 0;
  return n;
}

export function starsSpent(boosts: Profile['boosts']): number {
  let n = 0;
  for (const id of BOOST_IDS) n += boostCost(id, boosts[id] ?? 0);
  return n;
}

/** Stage-clear XP before the difficulty multiplier: +10% per world after the first. */
export function clearXp(world: WorldId, difficulty: DifficultyId): number {
  return XP.clear[difficulty] * (1 + XP.clearPerWorld * WORLD_IDS.indexOf(world));
}

const sandbox = (d?: DifficultyId): boolean => !!d && DIFFICULTY[d].allUnlocked;

/** The first world is always open; each later one needs the world before it cleared on Easy or above. */
export function worldUnlocked(p: Profile | null, id: WorldId, difficulty?: DifficultyId): boolean {
  if (!WORLDS[id]) return false;
  if (sandbox(difficulty)) return true;
  const i = WORLD_IDS.indexOf(id);
  return i === 0 || (!!p && p.cleared.includes(WORLD_IDS[i - 1]!));
}

/** A bonus stage opens once the campaign world before it has been cleared on Easy or above; Super Easy is always open. */
export function bonusUnlocked(p: Profile | null, id: BonusId, difficulty?: DifficultyId): boolean {
  return sandbox(difficulty) || (!!p && p.cleared.includes(BONUS_AFTER[id]));
}

/** Bonus stages that a first clear of this world opens. */
export function bonusFrom(world: WorldId): BonusId[] {
  return BONUS_IDS.filter((b) => BONUS_AFTER[b] === world);
}

/** Towers in tower-bar order. Only towers that are registered are ever returned. */
export function towersUnlocked(p: Profile | null, difficulty?: DifficultyId): TowerId[] {
  if (sandbox(difficulty)) return TOWER_LIST.map((t) => t.id);
  const have = new Set<TowerId>(STARTER_TOWERS);
  for (const w of p?.cleared ?? []) for (const t of WORLDS[w]?.unlocks ?? []) have.add(t);
  return TOWER_LIST.map((t) => t.id).filter((id) => have.has(id));
}

export function spellsUnlocked(p: Profile | null, difficulty?: DifficultyId): SpellId[] {
  if (sandbox(difficulty)) return [...SPELL_IDS];
  const rank = rankFor(p?.xp ?? 0).rank;
  return SPELL_IDS.filter((s) => rank >= RANKS.spells[s]);
}

export function championUnlocked(p: Profile | null, difficulty?: DifficultyId): boolean {
  return sandbox(difficulty) || rankFor(p?.xp ?? 0).rank >= RANKS.champion;
}

export function endlessUnlocked(p: Profile | null, id: WorldId, difficulty?: DifficultyId): boolean {
  return sandbox(difficulty) || (!!p && p.cleared.includes(id));
}

/** Towers a first clear of this world hands over that the player does not already have. */
export function newTowersFrom(p: Profile | null, world: WorldId): TowerId[] {
  const have = new Set(towersUnlocked(p));
  return (WORLDS[world]?.unlocks ?? []).filter((t) => !!TOWERS[t] && !have.has(t));
}

/** The world after this one, if it exists and is built. */
export function nextWorld(world: WorldId): WorldId | null {
  const next = WORLD_IDS[WORLD_IDS.indexOf(world) + 1];
  return next && WORLDS[next] ? next : null;
}

/** The loadout as the sim wants it: owned ranks only. */
export function ownedBoosts(p: Profile): Partial<Record<BoostId, number>> {
  const out: Partial<Record<BoostId, number>> = {};
  for (const id of BOOST_IDS) { const r = p.boosts[id] ?? 0; if (r > 0) out[id] = r; }
  return out;
}
