import type { DifficultyId, PlayId, PowerChoice, SpellId, TowerId } from '../data/types';
import type { Command } from '../sim/types';
import type { Game } from './game';
import * as S from './store';

/** The `window.__game` test and playtest hooks (§14.8). Only loaded with ?debug=1 or in test builds. */
export function installDebug(game: Game): void {
  const sim = () => game.session?.sim;
  const send = (cmd: Command): boolean => {
    const s = game.session;
    if (!s) return false;
    const ok = s.sim.apply(cmd);
    s.flush();
    s.updateHud();
    return ok;
  };
  const api = {
    game,
    get sim() {
      return sim();
    },
    state() {
      const s = sim();
      if (!s) return { screen: S.screen.value, phase: null };
      return {
        screen: S.screen.value,
        phase: s.phase,
        wave: s.waveIndex + 1,
        coins: s.coins,
        lives: s.lives,
        maxLives: s.maxLives,
        favour: s.favour,
        tick: s.tick,
        world: s.config.world,
        difficulty: s.config.difficulty,
        seed: s.config.seed,
        endless: s.config.endless,
        paused: S.paused.value,
        speed: S.speed.value,
        hash: s.hash(),
        towers: s.towers.map((t) => ({
          id: t.id,
          def: t.def,
          x: t.x,
          z: t.z,
          tier: t.tier,
          power: t.power,
          powerCd: t.powerCd,
          spent: t.spent,
          targeting: t.targeting,
          autoCast: t.autoCast,
          water: !!t.water,
        })),
        enemies: s.enemies.map((e) => ({ id: e.id, kind: e.kind, hp: e.hp, dist: e.dist, x: e.x, z: e.z })),
        eggs: [...s.eggsFound],
        stats: s.stats,
        result: S.result.value,
      };
    },
    start(world: PlayId, difficulty: DifficultyId, seed?: number, endless = false) {
      game.startStage(world, difficulty, { seed, endless });
    },
    place: (tower: TowerId, x: number, z: number) => send({ type: 'PlaceTower', tower, x, z }),
    upgrade: (id: number) => send({ type: 'Upgrade', id }),
    choose: (id: number, choice: PowerChoice) => send({ type: 'ChoosePower', id, choice }),
    sell: (id: number) => send({ type: 'Sell', id }),
    downgrade: (id: number) => send({ type: 'Downgrade', id }),
    setEndless: (on: boolean) => game.session?.setEndless(on),
    /** The ids of the towers selected together (empty unless two or more are). */
    group: () => [...S.group.value],
    selectAll: () => game.session?.selectAll(),
    marshal: () => game.session?.marshal(),
    play: () => send({ type: 'StartWave' }),
    usePower: (id: number, x?: number, z?: number) => send({ type: 'UsePower', id, x, z }),
    cast: (spell: SpellId, x?: number, z?: number) => send({ type: 'CastSpell', spell, x, z }),
    champion: () => send({ type: 'SummonChampion' }),
    clickEgg: (index: number) => game.session?.findEgg(index) ?? false,
    tap: (id: number) => send({ type: 'TapTower', id }),
    dev: (action: Extract<Command, { type: 'Dev' }>['action'], n?: number, s?: string) =>
      send({ type: 'Dev', action, n, s }),
    setSpeed(n: number) {
      S.speed.value = n;
    },
    pause(on: boolean) {
      S.paused.value = on;
    },
    /** Step the simulation by hand, delivering events as it goes. */
    advance(ticks: number) {
      const s = game.session;
      if (!s) return;
      for (let i = 0; i < ticks; i++) {
        s.sim.step();
        if (i % 30 === 0) s.flush();
      }
      s.flush();
      s.updateHud();
    },
    /** Screen position of a tile centre, for tests that click through the real interface. */
    tileScreen(x: number, z: number) {
      const v = game.session?.view;
      return v ? v.toScreen(x, v.groundY(x, z), z) : null;
    },
    /** The first `n` empty buildable tiles, so tests do not depend on a map's exact layout. */
    freeTiles(n: number) {
      const sm = sim();
      if (!sm) return [];
      return sm.map.tiles.filter((tl) => tl.type === 'BUILD' && sm.towerAt(tl.x, tl.z) < 0).slice(0, n).map((tl) => ({ x: tl.x, z: tl.z }));
    },
    /** Up to `n` anchors on open water where this tower could float as its water form (decision 39), nearest the road first. */
    waterTiles(tower: TowerId, n: number) {
      const sm = sim();
      if (!sm) return [];
      const road = sm.map.tiles.filter((tl) => tl.type === 'PATH');
      const near = (tl: { x: number; z: number }): number => Math.min(...road.map((p) => (p.x - tl.x) ** 2 + (p.z - tl.z) ** 2));
      return sm.map.tiles.filter((tl) => sm.siteFor(tower, tl.x, tl.z) === 'water').sort((a, b) => near(a) - near(b)).slice(0, n).map((tl) => ({ x: tl.x, z: tl.z }));
    },
    /** The keyboard tile cursor: its tile, where its badge is drawn and what it reports, or null when hidden. */
    cursor() {
      const c = S.cursor.value;
      return c ? { x: c.x, z: c.z, sx: c.bx, sy: c.by, state: c.state } : null;
    },
    announced: () => S.announcement.value?.text ?? '',
    /** Jump to a menu screen (journeys and screenshots). Leaves any stage first. */
    goto(screen: S.Screen) {
      if (game.session) game.quit(screen);
      else S.screen.value = screen;
    },
    /** Make sure a profile exists and is active; returns its slot. */
    profile(name = 'Tester', slot = 0) {
      if (!game.meta.selectProfile(slot)) game.meta.createProfile(slot, name);
      return slot;
    },
    settings: (patch: Partial<S.Settings>) => {
      S.settings.value = { ...S.settings.value, ...patch };
    },
    /** Zoom the stage camera onto a tile (screenshots of bosses, Her and skins). Zoom 1 resets. */
    focus(x: number, z: number, zoom = 3, lift = 0.6) {
      const v = game.session?.view;
      if (v) v.focus(x, v.groundY(Math.round(x), Math.round(z)) + lift, z, zoom);
    },
    /** Hide or show the interface layer, for clean art captures. */
    hud(on: boolean) {
      const ui = document.getElementById('ui');
      if (ui) ui.style.visibility = on ? '' : 'hidden';
    },
    eggScreen: (i: number) => game.session?.view.eggScreen(i) ?? null,
    drawCalls: () => game.session?.view.drawCalls ?? 0,
  };
  (window as unknown as { __game: typeof api }).__game = api;
}
