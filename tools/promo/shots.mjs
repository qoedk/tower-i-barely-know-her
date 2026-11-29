// The shot list (docs/promo/STORYBOARD.md). Each shot starts a seeded stage, stages it through the
// debug API and is then stepped one frame at a time by capture.mjs. `setup`, `afterPre` and `frame`
// run inside the page with (P, g) = (window.__promo, window.__game); they cannot see this file's scope.
//
//   world, seed, difficulty   the stage ('medium' by default; dev commands are switched on for it)
//   hud                       'none' (clean plate), 'min', 'say', 'boss', 'win' or 'full' (see P.hud)
//   assembly                  keep the island's assembly in the shot instead of stepping past it
//   setup                     build, jump to a wave, press Play
//   pre                       ticks to run undrawn before the shot (enemies on the road)
//   frame(P, g, i, n)         called before each frame: camera moves and timed actions
import { framesFor } from './timeline.mjs';

const shot = (id, o) => ({ id, frames: framesFor(id), ...o });

export const SHOTS = [
  shot('open', {
    world: 'greece',
    assembly: true,
    frame: (P, g, i) => {
      const view = g.game.session.view;
      const canvas = document.querySelector('canvas');
      if (i === 0) canvas.style.opacity = '0';
      if (i === 62) {
        canvas.style.opacity = '1';
        void view.begin('assembling', 5);
      }
      if (i > 150) P.push(P.ease((i - 150) / 110) * 0.55, 10, 2, 1, 2.4, 1.6);
    },
  }),
  shot('her', {
    world: 'greece',
    frame: (P, g, i, n) => P.glide(i / n, [10.4, 2.6, 3.3], [10, 2, 4.1], 2.0),
  }),
  shot('greece', {
    world: 'greece',
    setup: (P, g) => {
      P.defence(0);
      g.dev('invulnerable');
      g.dev('jumpWave', 7);
      g.play();
    },
    pre: 1500,
    frame: (P, g, i, n) => P.glide(i / n, [12, 7.5, 1.25], [11.5, 7, 1.45]),
  }),
  shot('egypt', {
    world: 'egypt',
    setup: (P, g) => {
      P.defence(2);
      g.dev('jumpWave', 7);
      g.play();
    },
    pre: 1900,
    frame: (P, g, i, n) => P.glide(i / n, [10.5, 7, 1.9], [10, 5.5, 2.3]),
  }),
  shot('aztec', {
    world: 'aztec',
    setup: (P, g) => {
      P.defence(4, 'active');
      g.dev('invulnerable');
      g.dev('jumpWave', 8);
      g.play();
    },
    pre: 1500,
    frame: (P, g, i, n) => P.glide(i / n, [11, 8, 1.7], [9, 7.5, 2.0]),
  }),
  shot('norse', {
    world: 'norse',
    setup: (P, g) => {
      P.defence(3, 'active');
      g.dev('invulnerable');
      g.dev('jumpWave', 8);
      g.play();
    },
    pre: 1500,
    frame: (P, g, i, n) => P.glide(i / n, [12, 7.5, 1.5], [13, 6, 1.9]),
  }),
  shot('china', {
    world: 'china',
    hud: 'boss',
    setup: (P, g) => {
      P.defence(2);
      g.dev('invulnerable');
      g.dev('jumpWave', 10);
      g.play();
      P.until((sim) => sim.enemies.some((e) => e.kind === 'boss'));
    },
    warm: 2,
    frame: (P, g, i, n) => {
      const b = P.find('boss');
      if (b) P.cam(b.x + 1.2, b.z + 0.6, 2.3 + 0.5 * (i / n), 1.0);
    },
  }),
  shot('jaguar', {
    world: 'aztec',
    hud: 'boss',
    setup: (P, g) => {
      P.defence(2);
      g.dev('invulnerable');
      g.dev('jumpWave', 10);
      g.play();
      P.until((sim) => sim.enemies.some((e) => e.kind === 'boss'));
    },
    pre: 420,
    frame: (P, g, i, n) => {
      const b = P.find('boss');
      if (b) P.cam(b.x, b.z, 2.6 + 0.3 * (i / n), 1.0);
    },
  }),
  shot('japan', {
    world: 'japan',
    hud: 'boss',
    setup: (P, g) => {
      P.defence(2);
      g.dev('invulnerable');
      g.dev('jumpWave', 10);
      g.play();
      P.until((sim) => sim.enemies.some((e) => e.kind === 'boss'));
    },
    warm: 2,
    frame: (P, g, i, n) => {
      const b = P.find('boss');
      if (b) P.cam(b.x - 1.5, b.z, 2.2 + 0.5 * (i / n), 1.2);
    },
  }),
  shot('kanagawa', {
    world: 'kanagawa',
    hud: 'boss',
    setup: (P, g) => {
      P.defence(3);
      g.dev('invulnerable');
      g.dev('jumpWave', 5);
      g.play();
      P.until((sim) => sim.enemies.some((e) => e.kind === 'miniBoss'));
    },
    pre: 500,
    frame: (P, g, i, n) => {
      if (i === 12) g.dev('stageEvent');
      P.glide(i / n, [9, 7, 1.35], [8, 7, 1.6]);
    },
  }),
  shot('leak', {
    world: 'greece',
    hud: 'min',
    seed: 11,
    setup: (P, g) => {
      P.build([{ t: 'archer', at: 0.3, tier: 0 }, { t: 'frost', at: 0.6, tier: 0 }]);
      g.dev('jumpWave', 6);
      g.play();
      const len = g.sim.map.groundRoutes[0].length;
      P.until((sim) => sim.enemies.some((e) => e.kind !== 'flyer' && e.dist > len - 4.5));
    },
    frame: (P, g, i, n) => P.glide(i / n, [10.5, 3.2, 2.3], [10.2, 2.6, 2.7], 1.2),
  }),
  shot('power', {
    world: 'norse',
    setup: (P, g) => {
      const ids = P.build([
        { t: 'storm', at: 0.42, tier: 4, power: 'active' },
        { t: 'sun', at: 0.55, tier: 4, power: 'active' },
        { t: 'frost', at: 0.3, tier: 2 },
        { t: 'archer', at: 0.2, tier: 1 },
        { t: 'crane', at: 0.7, tier: 2 },
        { t: 'bell', at: 0.48, tier: 2 },
      ]);
      P.store.ids = ids;
      g.dev('invulnerable');
      g.dev('jumpWave', 9);
      g.play();
    },
    pre: 1700,
    frame: (P, g, i, n) => {
      if (i === 18) g.usePower(P.store.ids[0]);
      if (i === 50) g.usePower(P.store.ids[1]);
      P.glide(i / n, [11.5, 7.5, 1.35], [11.5, 7, 1.55]);
    },
  }),
  shot('win', {
    world: 'japan',
    hud: 'full',
    setup: (P, g) => {
      P.defence(3, false);
      g.dev('jumpWave', 10);
      g.play();
      P.until((sim) => sim.enemies.some((e) => e.kind === 'boss'));
    },
    pre: 200,
    afterPre: (P, g) => {
      P.hud('win');
      g.dev('skipWave');
    },
    warm: 68,
  }),
  shot('egg', {
    world: 'china',
    hud: 'say',
    frame: (P, g, i, n) => {
      if (i === 26) g.clickEgg(0);
      P.glide(i / n, [4.2, 2.2, 3.0], [3.2, 1.6, 3.9], 1.4);
    },
  }),
  shot('end', {
    world: 'kanagawa',
    frame: (P, g, i, n) => P.glide(i / n, [13, 7, 1.5], [12, 7, 1.25]),
  }),
];
