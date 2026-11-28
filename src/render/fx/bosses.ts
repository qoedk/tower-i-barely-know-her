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
    const still = ctx.settings.reducedMotion, wrap = lin(WRAP);
    // Three bands of cloth circling him, loosening as they go.
    const d = f.scratch;
    for (let i = 0; i < 3; i++) {
      const a = (still ? 0 : ctx.time * 2.2) + i * 2.094, r = 0.45 + 0.9 * smooth(u) + i * 0.08;
      d.position.set(x + Math.cos(a) * r, y + 0.5 + i * 0.45 - 0.2 * u, z + Math.sin(a) * r);
      d.rotation.set(0, -a, 0.25);
      d.scale.set(2.2 * ctx.dyn, 1.4 * ctx.dyn, 1.2 * ctx.dyn);
      d.updateMatrix();
      ctx.fx.put(FX.ribbon, d.matrix, wrap);
    }
    d.rotation.set(0, 0, 0);
    if (!still && Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2;
      f.spawn(x, y + 0.6 + Math.random(), z, Math.cos(a) * 1.2, 0.6, Math.sin(a) * 1.2, 0.7, 0.8, wrap, K.ribbon);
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
    f.spawn(x + Math.cos(a) * 1.6, gy + 0.2 + Math.random() * 1.6, z + Math.sin(a) * 1.6, -Math.cos(a) * 1.4, 0.2, -Math.sin(a) * 1.4, 0.9, 0.6, lin(TINT.sand), K.mote);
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
    const d = f.scratch, r = e.x2 || 2.5;
    d.position.set(x, gy + 0.05, z);
    d.scale.setScalar(r * (0.96 + 0.04 * f.pulse(1.6)) * c.dyn);
    d.updateMatrix();
    c.soft.put(SOFT.ringThin, d.matrix, lin(c.pal.accent), 0.55 * (1 - u * u));
    if (!c.settings.reducedMotion && Math.random() < dt * 10) f.rise(x, gy + 0.1, z, 1, c.pal.accent, r * 0.8, 1.2, 0.8);
  });
});

// Aztec: the leap leaves dust where it began; the roar that follows rolls out in three rings.
registerFx('leap', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.2, 1.1, 0.45, TINT.dust, 0.6);
  fx.burst(e.x, y + 0.1, e.z, 8, TINT.dust, 1.6, 0.5, 0.9, K.chunk, 0.6);
});
registerFx('roar', (fx, ctx, e, y) => {
  for (let i = 0; i < 3; i++) fx.ring(e.x, y, e.z, 0.5, e.x2 || 3, 0.8, SIGNAL.vermilion, 0.55 - i * 0.12, i * 0.14, i ? SOFT.ringThin : SOFT.ring);
  ctx.kick(0.03);
});

// Norse: a wall of shields turns slowly round the one who called it for as long as it holds.
registerFx('shieldWall', (fx, _ctx, e, y) => {
  fx.ring(e.x, y, e.z, 0.4, e.x2 || 2, 0.6, TINT.icePale, 0.6);
  const n = 8;
  fx.during(Math.max(0.5, e.v), e.id, e.x, e.z, (f, c, x, gy, z, u) => {
    const d = f.scratch, r = (e.x2 || 2) * 0.8, wood = lin(c.pal.cliff);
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
      const a = Math.random() * Math.PI * 2, q = r * Math.sqrt(Math.random());
      f.spawn(x + Math.cos(a) * q, gy + 2.6, z + Math.sin(a) * q, 0.3, -1.6, 0.1, 1.5, 0.55, lin(TINT.icePale), K.mote);
    }
  });
});
