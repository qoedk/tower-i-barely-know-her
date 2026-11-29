import { SIGNAL } from '../color';
import { TINT } from './ctx';
import { K, registerFx } from './effects';
import { bump, smooth } from './ease';
import { lin } from './pool';
import { FX, SOFT } from './shapes';

/**
 * Pictures for the fx events that boss abilities emit, one registration per event name. To add a world's
 * boss effect, register its name here: instant things call the emitters (ring, burst, rise, bolt), and
 * things that last through a wind-up use `during`, which calls back every frame with progress 0..1.
 */
const WRAP = '#EDE3CF';
const SCARAB = '#3E4A59';

// Egypt, the Vizier: his wrappings unwind in a widening spiral and scarabs spill out as the wind-up ends.
registerFx('unravel', (fx, _ctx, e) => {
  fx.during(Math.max(0.4, e.v), e.id, e.x, e.z, (f, ctx, x, y, z, u, dt) => {
    const still = ctx.settings.reducedMotion,
      wrap = lin(WRAP);
    // Three bands of cloth circling him, loosening as they go.
    const d = f.scratch;
    for (let i = 0; i < 3; i++) {
      const a = (still ? 0 : ctx.time * 2.2) + i * 2.094,
        r = 0.45 + 0.9 * smooth(u) + i * 0.08;
      d.position.set(x + Math.cos(a) * r, y + 0.5 + i * 0.45 - 0.2 * u, z + Math.sin(a) * r);
      d.rotation.set(0, -a, 0.25);
      d.scale.set(2.2 * ctx.dyn, 1.4 * ctx.dyn, 1.2 * ctx.dyn);
      d.updateMatrix();
      ctx.fx.put(FX.ribbon, d.matrix, wrap);
    }
    d.rotation.set(0, 0, 0);
    if (!still && Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2;
      f.spawn(
        x,
        y + 0.6 + Math.random(),
        z,
        Math.cos(a) * 1.2,
        0.6,
        Math.sin(a) * 1.2,
        0.7,
        0.8,
        wrap,
        K.ribbon,
      );
    }
    if (u > 0.7 && Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2;
      f.spawn(x, y + 0.15, z, Math.cos(a) * 1.6, 1.2, Math.sin(a) * 1.6, 0.6, 0.7, lin(SCARAB), K.chunk);
    }
  });
});

// Egypt, the Sphinx: sand gathers round her while the riddle is posed.
registerFx('riddle', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, e.x2 || 2, 0.5, Math.max(0.4, e.v), TINT.sand, 0.6);
  fx.during(Math.max(0.4, e.v), e.id, e.x, e.z, (f, ctx, x, gy, z, _u, dt) => {
    if (ctx.settings.reducedMotion || Math.random() > dt * 16) return;
    const a = Math.random() * Math.PI * 2;
    f.spawn(
      x + Math.cos(a) * 1.6,
      gy + 0.2 + Math.random() * 1.6,
      z + Math.sin(a) * 1.6,
      -Math.cos(a) * 1.4,
      0.2,
      -Math.sin(a) * 1.4,
      0.9,
      0.6,
      lin(TINT.sand),
      K.mote,
    );
  });
});

// The towers she has chosen each carry a mark overhead and a closing ring until the riddle binds them.
registerFx('riddleMark', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 1.3, e.x2 || 0.7, Math.max(0.4, e.v), TINT.sand, 0.7);
  fx.during(Math.max(0.4, e.v), -1, e.x, e.z, (f, ctx, x, gy, z, u) => {
    const top = ctx.towerTop(e.id);
    if (Number.isNaN(top)) return;
    const bob = ctx.settings.reducedMotion ? 0 : Math.sin(ctx.time * 3) * 0.05;
    f.card(FX.reticle, x, top + 0.55 + bob, z, 1.3 + 0.3 * bump(u), TINT.sand);
    f.card(FX.chevron, x, top + 0.2 + bob, z, 1.6, TINT.sand);
    const d = f.scratch;
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar((e.x2 || 0.7) * ctx.dyn);
    d.updateMatrix();
    ctx.soft.put(SOFT.ringThin, d.matrix, lin(TINT.sand), 0.3 + 0.5 * u);
  });
});

// Aztec: a rallying call. A band in the world's accent keeps pace with the caller and motes lift inside it.
registerFx('rally', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2 || 2.5, 0.7, ctx.pal.accent, 0.6);
  fx.during(Math.max(0.5, e.v), e.id, e.x, e.z, (f, c, x, gy, z, u, dt) => {
    const d = f.scratch,
      r = e.x2 || 2.5;
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar(r * (0.96 + 0.04 * f.pulse(1.6)) * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.ringThin, d.matrix, lin(c.pal.accent), 0.55 * (1 - u * u));
    if (!c.settings.reducedMotion && Math.random() < dt * 10)
      f.rise(x, gy + 0.1, z, 1, c.pal.accent, r * 0.8, 1.2, 0.8);
  });
});

// Aztec: the leap leaves dust where it began; the roar that follows rolls out in three rings.
registerFx('leap', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 1.1, 0.45, TINT.dust, 0.6);
  fx.burst(e.x, y + 0.1, e.z, 8, TINT.dust, 1.6, 0.5, 0.9, K.chunk, 0.6);
});
registerFx('roar', (fx, ctx, e, y) => {
  for (let i = 0; i < 3; i++)
    fx.ring(
      e.x,
      y,
      e.z,
      0.5,
      e.x2 || 3,
      0.8,
      SIGNAL.vermilion,
      0.55 - i * 0.12,
      i * 0.14,
      i ? SOFT.ringThin : SOFT.ring,
    );
  ctx.kick(0.03);
});

// Norse: a wall of shields turns slowly round the one who called it for as long as it holds.
registerFx('shieldWall', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2 || 2, 0.6, TINT.icePale, 0.6);
  const n = 8;
  fx.during(Math.max(0.5, e.v), e.id, e.x, e.z, (f, c, x, gy, z, u) => {
    const d = f.scratch,
      r = (e.x2 || 2) * 0.8,
      wood = lin(c.pal.cliff);
    const grow = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);
    for (let i = 0; i < n; i++) {
      const a = (c.settings.reducedMotion ? 0 : c.time * 0.6) + (i * Math.PI * 2) / n;
      d.position.set(x + Math.sin(a) * r, gy + 0.42, z + Math.cos(a) * r);
      d.rotation.set(0, a, 0);
      d.scale.setScalar(0.8 * grow * c.dyn);
      d.updateMatrix();
      c.fx.put(FX.shield, d.matrix, wood);
    }
    d.rotation.set(0, 0, 0);
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar(r * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.ringThin, d.matrix, lin(TINT.icePale), 0.5 * grow);
  });
});

// Norse: a blizzard. Snow falls inside its reach and a pale ring shows how far the cold goes.
registerFx('blizzard', (fx, _ctx, e, y) => {
  const r = e.x2 || 3;
  fx.ring(e.x, y, e.z, 0.5, r, 0.9, TINT.icePale, 0.7);
  fx.during(Math.max(0.5, e.v), -1, e.x, e.z, (f, c, x, gy, z, u, dt) => {
    const d = f.scratch;
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar(r * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.disc, d.matrix, lin(TINT.icePale), 0.12 * (1 - u));
    c.soft.put(SOFT.ringThin, d.matrix, lin(TINT.ice), 0.6 * (1 - u));
    if (c.settings.reducedMotion) return;
    for (let i = Math.random() < dt * 40 ? 2 : 0; i > 0; i--) {
      const a = Math.random() * Math.PI * 2,
        q = r * Math.sqrt(Math.random());
      f.spawn(
        x + Math.cos(a) * q,
        gy + 2.6,
        z + Math.sin(a) * q,
        0.3,
        -1.6,
        0.1,
        1.5,
        0.55,
        lin(TINT.icePale),
        K.mote,
      );
    }
  });
});

// China, the Nian: he flinches at noise. Stars are shaken out of him and the sound rolls past as pale rings.
registerFx('ability:flinch', (fx, _ctx, e, y) => {
  for (let i = 0; i < 2; i++) fx.ring(e.x, y, e.z, 2.2, 0.5, 0.5, TINT.sunCore, 0.6, i * 0.12, SOFT.ringThin);
  fx.burst(e.x, y + 1.6, e.z, 9, TINT.sunCore, 2, 0.6, 0.9, K.spark, 0.5);
});

// China, the terracotta general: his pieces draw back together before he stands again.
registerFx('telegraph:reform', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 2.4, 0.4, Math.max(0.4, e.v), TINT.sand, 0.6);
  fx.during(Math.max(0.4, e.v), -1, e.x, e.z, (f, c, x, gy, z, u, dt) => {
    if (c.settings.reducedMotion || Math.random() > dt * 22) return;
    const a = Math.random() * Math.PI * 2,
      r = 1.8 * (1 - u) + 0.5;
    f.spawn(
      x + Math.cos(a) * r,
      gy + 0.1,
      z + Math.sin(a) * r,
      -Math.cos(a) * 1.6,
      1.4 + u,
      -Math.sin(a) * 1.6,
      0.55,
      1,
      lin(c.pal.enemy),
      K.chunk,
    );
  });
});
registerFx('reformDenied', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, e.x2 || 1.2, 0.6, TINT.dust, 0.6);
  fx.burst(e.x, y + 0.3, e.z, 16, ctx.pal.enemy, 1.4, 0.9, 1.2, K.chunk, 0.4);
});

// Japan: the parry stance. Two pale blades sweep round the guard for as long as it is held.
registerFx('parryStance', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.3, e.x2 || 0.8, 0.4, '#DFE3E6', 0.7, 0, SOFT.ringThin);
  fx.during(Math.max(0.3, e.v), e.id, e.x, e.z, (f, c, x, gy, z) => {
    const d = f.scratch,
      steel = lin('#DFE3E6');
    for (let i = 0; i < 2; i++) {
      const a = (c.settings.reducedMotion ? 0.8 : c.time * 5) + i * Math.PI;
      d.position.set(x + Math.cos(a) * 0.75, gy + 0.9 + i * 0.25, z + Math.sin(a) * 0.75);
      d.rotation.set(0, -a, 0.15);
      d.scale.set(2.6 * c.dyn, 0.8 * c.dyn, 0.5 * c.dyn);
      d.updateMatrix();
      c.fx.put(FX.ribbon, d.matrix, steel);
    }
    d.rotation.set(0, 0, 0);
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar(0.85 * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.ringThin, d.matrix, steel, 0.6);
  });
});

// Japan: a skeleton climbs out of the bone pile.
registerFx('boneRise', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.1, e.x2 || 0.5, 0.45, TINT.paper, 0.7, 0, SOFT.ringThin);
  fx.burst(e.x, y + 0.05, e.z, 6, TINT.paper, 1.1, 0.5, 0.8, K.chunk, 1.2);
});

// Kanagawa, the Ink Octopus: a blot spreads, and each tower it reaches drips ink for as long as it is blinded.
const INK = '#2F3A4F';
registerFx('inkCloud', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2 || 3, 0.8, INK, 0.6);
  fx.burst(e.x, y + 0.8, e.z, 14, INK, 2.4, 0.8, 1, K.drop, 0.8);
});
registerFx('inked', (fx, _ctx, e) => {
  fx.during(Math.max(0.3, e.v), -1, e.x, e.z, (f, c, x, _gy, z, u, dt) => {
    const top = c.towerTop(e.id);
    if (Number.isNaN(top)) return;
    const d = f.scratch;
    d.position.set(x, top + 0.1, z);
    d.scale.setScalar(0.34 * Math.min(1, (1 - u) * 6) * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.glow, d.matrix, lin(INK), 0.7);
    if (!c.settings.reducedMotion && Math.random() < dt * 5)
      f.spawn(
        x + (Math.random() - 0.5) * 0.4,
        top,
        z + (Math.random() - 0.5) * 0.4,
        0,
        -0.4,
        0,
        0.6,
        0.9,
        lin(INK),
        K.drop,
      );
  });
});

// Kanagawa, Umibozu: the pier is slammed. Water leaps and the blow rolls out.
registerFx('capsize', (fx, ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.5, e.x2 || 3, 0.7, TINT.foam, 0.7);
  fx.ring(e.x, y, e.z, 0.3, (e.x2 || 3) * 0.8, 0.7, ctx.pal.water, 0.5, 0.1);
  fx.burst(e.x, y + 0.2, e.z, 18, TINT.foam, 2.8, 0.7, 1, K.drop, 1.2);
  ctx.kick(0.035);
});

/**
 * Kanagawa, The Wave. For the whole swell the low tiles it will reach brim with water: a tint that deepens,
 * and a pale band that crosses them again and again, faster as the break comes. When it breaks, spray leaps
 * from every one of them.
 */
registerFx('stageEventWarn:wave', (fx, ctx, e) => {
  const tiles = ctx.map.tiles.filter((t) => t.tide === true);
  fx.during(Math.max(0.5, e.v), -1, 0, 0, (f, c, _x, _y, _z, u) => {
    const d = f.scratch,
      water = lin(c.pal.water),
      foam = lin(TINT.foam);
    const sweep = c.settings.reducedMotion ? 0.5 : (c.time * (0.5 + u)) % 1;
    d.rotation.set(0, 0, 0);
    for (const t of tiles) {
      const band = Math.max(0, 1 - Math.abs((((t.x + t.z) * 0.09 + sweep) % 1) - 0.5) * 6);
      d.position.set(t.x, t.y + 0.03 + 0.05 * u, t.z);
      d.scale.set(0.98 * c.dyn, 1, 0.98 * c.dyn);
      d.updateMatrix();
      c.soft.put(SOFT.quad, d.matrix, water, 0.2 + 0.45 * u);
      if (band > 0.05) {
        d.position.y += 0.004;
        d.updateMatrix();
        c.soft.put(SOFT.quad, d.matrix, foam, 0.55 * band);
      }
    }
  });
});
registerFx('waveBreak', (fx, ctx) => {
  const c = lin(TINT.foam);
  for (const t of ctx.map.tiles) {
    if (t.tide !== true) continue;
    for (let i = 0; i < 2; i++)
      fx.spawn(
        t.x + (Math.random() - 0.5) * 0.8,
        t.y + 0.05,
        t.z + (Math.random() - 0.5) * 0.8,
        0,
        2 + Math.random() * 1.5,
        0,
        0.7,
        1,
        c,
        K.drop,
      );
  }
  ctx.kick(0.03);
});
registerFx('waveWash', (fx, ctx, e, y) => {
  fx.burst(e.x, y + 0.2, e.z, 5, ctx.pal.water, 1.6, 0.5, 0.9, K.drop);
});
// The swell and the gathering sea are drawn by the warning above and by the world's own great wave.
registerFx('waveSwell', () => undefined);
registerFx('waveGather', () => undefined);

// The Impossible Stair. A walker through a door: a small ring where it went in and scraps of paper where it comes out.
registerFx('door', (fx, ctx, e, y) => {
  fx.ring(e.x, y + 0.03, e.z, 0.42, 0.12, 0.35, ctx.pal.accent, 0.5, 0, SOFT.ringThin);
  const oy = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x2, oy + 0.03, e.z2, 0.12, 0.45, 0.4, ctx.pal.accent, 0.5, 0, SOFT.ringThin);
  if (!ctx.settings.reducedMotion) fx.burst(e.x2, oy + 0.3, e.z2, 2, TINT.paper, 0.7, 0.4, 0.5, K.paper, 0.5);
});
// The Doorman's pocket door: he folds away here and unfolds there, with a line of rings between the two.
registerFx('pocketDoor', (fx, ctx, e, y) => {
  const oy = ctx.groundY(e.x2, e.z2);
  fx.ring(e.x, y + 0.03, e.z, 1.1, 0.15, 0.5, SIGNAL.ink, 0.5);
  fx.burst(e.x, y + 0.6, e.z, 8, TINT.paper, 1.4, 0.6, 0.8, K.paper, 0.7);
  fx.ring(e.x2, oy + 0.03, e.z2, 0.15, 1.3, 0.6, ctx.pal.accent, 0.7);
  fx.ring(e.x2, oy + 0.03, e.z2, 0.15, 0.9, 0.6, SIGNAL.ink, 0.5, 0.1, SOFT.ringThin);
  fx.rise(e.x2, oy + 0.1, e.z2, 8, TINT.paper, 0.5, 1.4, 0.8);
  ctx.kick(0.02);
});
// The Vanishing Point in two places: a seam of paper between the two bodies.
registerFx('twoPlaces', (fx, ctx, e, y) => {
  for (let i = 0; i <= 4; i++) {
    const u = i / 4, x = e.x + (e.x2 - e.x) * u, z = e.z + (e.z2 - e.z) * u;
    fx.burst(x, ctx.groundY(x, z) + 0.8, z, 4, TINT.paper, 1.2, 0.7, 0.8, K.paper, 0.8);
  }
  fx.ring(e.x, y + 0.03, e.z, 0.3, 1.8, 0.7, SIGNAL.ink, 0.5, 0, SOFT.ringThin);
  fx.ring(e.x2, ctx.groundY(e.x2, e.z2) + 0.03, e.z2, 0.3, 1.8, 0.7, SIGNAL.ink, 0.5, 0.1, SOFT.ringThin);
  ctx.kick(0.03);
});
// Up is down: every tower on high ground is ringed for as long as it sees half as far (the ring shrinks, not by colour alone).
registerFx('upsideDown', (fx, ctx, e) => {
  for (const t of ctx.sim.towers) {
    if (!t.high) continue;
    const y = ctx.groundY(t.cx, t.cz);
    for (let i = 0; i < 3; i++) fx.ring(t.cx, y + 0.05, t.cz, 1.5, 0.5, Math.max(0.6, e.v / 3), SIGNAL.ink, 0.55, (i * e.v) / 3, SOFT.ringThin);
    fx.burst(t.cx, y + 1.2, t.cz, 3, TINT.paper, 0.8, 0.8, 0.6, K.paper, -0.6);
  }
});
