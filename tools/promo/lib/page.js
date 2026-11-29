// Runs inside the game page before anything else (Playwright init script). Two jobs:
//  1. a virtual clock: once frozen, performance.now, requestAnimationFrame and timers only move when
//     the capture steps them, so every frame of footage is rendered at an exact time however slow the
//     software renderer is. CSS and Web animations are paused and set to the same clock.
//  2. staging helpers on window.__promo that drive window.__game (src/app/debug.ts).
(() => {
  const P = (window.__promo = {});
  const realNow = performance.now.bind(performance);
  const R = {
    raf: window.requestAnimationFrame.bind(window),
    caf: window.cancelAnimationFrame.bind(window),
    st: window.setTimeout.bind(window),
    ct: window.clearTimeout.bind(window),
    si: window.setInterval.bind(window),
    ci: window.clearInterval.bind(window),
  };
  let virt = null;
  let seq = 1 << 28;
  const rafs = new Map();
  const timers = new Map();
  performance.now = () => (virt === null ? realNow() : virt);
  window.requestAnimationFrame = (cb) => (virt === null ? R.raf(cb) : (rafs.set(++seq, cb), seq));
  window.cancelAnimationFrame = (id) => void (rafs.delete(id) || R.caf(id));
  const later =
    (every) =>
    (cb, ms = 0, ...a) => {
      if (virt === null || typeof cb !== 'function') return (every ? R.si : R.st)(cb, ms, ...a);
      timers.set(++seq, { cb, a, due: virt + (ms || 0), every: every ? Math.max(1, ms || 0) : 0 });
      return seq;
    };
  window.setTimeout = later(false);
  window.setInterval = later(true);
  window.clearTimeout = (id) => void (timers.delete(id) || R.ct(id));
  window.clearInterval = (id) => void (timers.delete(id) || R.ci(id));

  const seen = new WeakMap();
  const syncAnimations = () => {
    for (const a of document.getAnimations()) {
      let at = seen.get(a);
      if (at === undefined) {
        at = virt;
        seen.set(a, at);
        try {
          a.pause();
        } catch {
          /* an animation that cannot be paused is left alone */
        }
      }
      try {
        a.currentTime = virt - at;
      } catch {
        /* as above */
      }
    }
  };
  const runTimers = () => {
    for (let guard = 0; guard < 200; guard++) {
      const due = [...timers].filter(([, t]) => t.due <= virt).sort((a, b) => a[1].due - b[1].due);
      if (!due.length) return;
      for (const [id, t] of due) {
        if (t.every) t.due += t.every;
        else timers.delete(id);
        try {
          t.cb(...t.a);
        } catch (e) {
          console.error(e);
        }
      }
    }
  };
  P.freeze = () => {
    if (virt === null) virt = realNow();
    syncAnimations();
  };
  P.now = () => virt;
  /** Advance the page by `ms` and draw one frame. */
  P.step = async (ms) => {
    virt += ms;
    runTimers();
    const q = [...rafs.values()];
    rafs.clear();
    for (const cb of q) {
      try {
        cb(virt);
      } catch (e) {
        console.error(e);
      }
    }
    await Promise.resolve();
    await Promise.resolve();
    runTimers();
    await Promise.resolve();
    syncAnimations();
  };

  // ── staging ──────────────────────────────────────────────────────────────────────────────────
  const G = () => window.__game;
  const ALL = ['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane'];
  /** Start a seeded stage with every tower available and a deep purse. */
  P.start = (world, seed = 7, difficulty = 'medium') => {
    const g = G();
    g.settings({ muted: true, autoStart: true, theatre: true, reducedMotion: false, quality: 'high', captions: false });
    g.start(world, difficulty, seed);
    g.game.tutorial.value = null;
    g.sim.config.towers = [...ALL];
    g.sim.devEnabled = true;
    g.dev('coins', 900000);
  };
  /** A good-looking spread of all ten towers along the road. `powers` forks the tier-4 ones alternately. */
  P.defence = (tier = 3, powers = false) => {
    const order = ['archer', 'frost', 'catapult', 'storm', 'crane', 'sun', 'bell', 'arcane', 'tide', 'hourglass', 'archer', 'storm'];
    const at = [0.1, 0.19, 0.28, 0.37, 0.45, 0.53, 0.61, 0.68, 0.76, 0.84, 0.91, 0.96];
    return P.build(order.map((t, i) => ({ t, at: at[i], tier, power: powers === 'active' ? 'active' : powers ? (i % 2 ? 'alwaysOn' : 'active') : undefined })));
  };
  /** Step the simulation (no drawing) until `pred(sim)` holds; returns the ticks taken. */
  P.until = (pred, max = 6000) => {
    const g = G();
    let n = 0;
    while (n < max && !pred(g.sim)) {
      g.advance(5);
      n += 5;
    }
    return n;
  };
  /** Push in from the whole-island view (u = 0) towards a tile (u = 1). */
  P.push = (u, x, z, zoom0, zoom1, lift = 0.6) => {
    const v = G().game.session.view;
    const c = v.centre;
    const y = v.groundY(Math.round(x), Math.round(z)) + lift;
    v.focus(P.lerp(c.x, x, u), P.lerp(c.y, y, u), P.lerp(c.z, z, u), Math.max(1.0001, P.lerp(zoom0, zoom1, u)));
  };
  /** Glide between two framings: [x, z, zoom] to [x, z, zoom]. */
  P.glide = (u, a, b, lift = 0.6) => G().focus(P.lerp(a[0], b[0], u), P.lerp(a[1], b[1], u), P.lerp(a[2], b[2], u), lift);
  /**
   * Build a defence. Each entry: { t: tower id, at: share of the first ground road (0 gate .. 1 Her) or
   * [x, z], tier: 0..4, power: 'active' | 'alwaysOn' | undefined }. The nearest free tile that takes
   * the tower is used, so plans survive small map changes.
   */
  P.build = (plan) => {
    const g = G();
    const sim = g.sim;
    const map = sim.map;
    const route = map.groundRoutes[0];
    const ri = map.routes.indexOf(route);
    const out = [];
    for (const p of plan) {
      let tx, tz;
      if (Array.isArray(p.at)) [tx, tz] = p.at;
      else {
        const pos = map.posAt(ri, p.at * route.length, { x: 0, y: 0, z: 0 });
        tx = pos.x;
        tz = pos.z;
      }
      const cands = map.tiles
        .map((tl) => ({ x: tl.x, z: tl.z, d: Math.hypot(tl.x - tx, tl.z - tz) }))
        .filter((c) => c.d < 7)
        .sort((a, b) => a.d - b.d);
      let id = -1;
      for (const c of cands) {
        if (g.place(p.t, c.x, c.z)) {
          id = sim.towers[sim.towers.length - 1].id;
          break;
        }
      }
      if (id < 0) {
        out.push(null);
        continue;
      }
      for (let i = 0; i < (p.tier ?? 4); i++) g.upgrade(id);
      if (p.power) g.choose(id, p.power);
      out.push(id);
    }
    g.dev('recharge');
    return out;
  };
  /** The first living enemy of a kind ('boss', 'miniBoss' or a role), or null. */
  P.find = (kind) => {
    const e = G().sim.enemies.find((en) => en.kind === kind && !en.dead);
    return e ? { x: e.x, z: e.z, dist: e.dist, id: e.id } : null;
  };
  P.cam = (x, z, zoom, lift = 0.6) => G().focus(x, z, zoom, lift);
  /**
   * How much of the interface a shot shows. 'none' is a clean plate; 'min' keeps Her resolve, the game's own
   * lines and boss cards; 'say' only the lines; 'boss' only the boss card and bar; 'win' the results card.
   */
  P.hud = (mode) => {
    let st = document.getElementById('promo-style');
    if (!st) {
      st = document.createElement('style');
      st.id = 'promo-style';
      document.head.appendChild(st);
    }
    const ui = document.getElementById('ui');
    if (ui) ui.style.visibility = mode === 'none' ? 'hidden' : '';
    const off = (sel) => `${sel}{display:none!important}`;
    st.textContent =
      off('.panel.dev') +
      '.toast{font-size:3rem!important;top:8%!important;background:rgba(250,247,242,.93);padding:14px 44px;border-radius:22px;box-shadow:0 8px 34px rgba(43,43,51,.16);text-shadow:none!important}' +
      '.stat-row{zoom:2.2}.bosscard{bottom:30%!important;font-size:1.9rem}.bosscard h2{font-size:2.4rem!important}.bosscard .epithet{font-size:1.5rem!important}' +
      (mode === 'win' ? off('.result-actions,.reveals,.rank-block,.bosscard,.panel.bossbar') + '.results{zoom:1.6}' : '') +
      (mode !== 'full' && mode !== 'none' ? off('.hud-bottom,.panel.tutorial,.panel.tpanel,.controls,.panel.banner,.panel.favour,.panel.stat.coins,.panel.wave-card,.badge') : '') +
      (mode === 'boss' ? off('.stat-row,.toast') : '') +
      (mode === 'say' || mode === 'win' ? off('.stat-row') : '');
  };
  P.ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
  P.lerp = (a, b, u) => a + (b - a) * u;
  P.store = {};
})();
