import type { TowerId } from '../../data/types';
import { SIGNAL } from '../color';
import type { Geo } from '../geo';
import { ACROSS, crown, pennant, tri2 } from './parts';
import { stone, type TowerModel } from './types';

/**
 * The four water forms (decision 39). Local space as for any tower, except that y = 0 is the water's surface:
 * a hull sits a little below it and the view lets the whole model ride the swell.
 */
const WOOD = '#A98560';
const WOOD_DARK = '#6B4F35';
const ROPE = '#D9CBA8';
const FOAM = '#F2FAFB';
const GLOW = '#F6D27A';
const BRONZE = '#B5832E';

/** A plank hull lying along x: a long middle, two shorter and narrower ends, and a deck. */
function hull(g: Geo, len: number, beam: number, hex: string, deck: string): void {
  g.box(0, -0.08, 0, len * 0.72, 0.22, beam, hex);
  for (const side of [-1, 1]) {
    g.box(side * len * 0.4, -0.05, 0, len * 0.14, 0.2, beam * 0.72, hex);
    g.box(side * len * 0.48, 0, 0, len * 0.06, 0.18, beam * 0.4, hex);
  }
  g.box(0, 0.14, 0, len * 0.7, 0.03, beam * 0.86, deck);
}

/** Ballista barge: a flat barge with a great crossbow on a post. Bolt crate, second bow, mast and pennant, bright cord. */
const barge: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.push().rotY(ACROSS);
  hull(g, 0.82, 0.46, WOOD_DARK, WOOD);
  for (const z of [-0.24, 0.24]) g.box(0, 0.08, z, 0.6, 0.05, 0.03, s.trim);
  g.pop();
  // The engine: a post, a long stock across the view and a bow lying flat on it.
  g.box(0, 0.17, 0, 0.12, 0.2, 0.12, s.trim);
  const y = 0.37;
  g.push().at(0, y, 0).rotY(ACROSS);
  g.box(0, 0, 0, 0.7, 0.06, 0.08, WOOD_DARK);
  const bow = (x: number, yy: number, span: number) => {
    g.box(x, yy, 0, 0.06, 0.05, span, s.roof);
    for (const side of [-1, 1]) g.box(x - 0.07, yy, (side * span) / 2, 0.14, 0.045, 0.05, s.roof);
    g.box(x - 0.15, yy + 0.01, 0, 0.015, 0.02, span, tier >= 4 ? SIGNAL.starlight : ROPE);
  };
  bow(0.22, 0.06, 0.62);
  if (tier >= 2) bow(0.12, 0.13, 0.5);
  // The bolt lying in its groove, head towards +x.
  g.box(0.06, tier >= 2 ? 0.19 : 0.11, 0, 0.56, 0.03, 0.03, s.trim);
  g.box(0.36, tier >= 2 ? 0.18 : 0.1, 0, 0.08, 0.05, 0.05, tier >= 4 ? SIGNAL.starlight : s.wall);
  g.pop();
  if (tier >= 1) {
    g.push().rotY(ACROSS).at(-0.27, 0.17, 0);
    g.box(0, 0, 0, 0.14, 0.12, 0.2, WOOD);
    for (const z of [-0.06, 0, 0.06]) g.box(0, 0.12, z, 0.02, 0.14, 0.02, s.wall);
    g.pop();
  }
  if (tier >= 3) {
    g.push().rotY(ACROSS).at(0.3, 0.17, 0).rotY(-ACROSS);
    pennant(g, 0, 0, 0, 0.9, s.accent, WOOD_DARK);
    g.pop();
  }
  if (tier >= 4) g.push().rotY(ACROSS).box(0, 0.165, 0, 0.6, 0.02, 0.42, SIGNAL.starlight).pop();
  if (power === 'active') g.push().rotY(ACROSS).box(0, 0.02, 0, 0.64, 0.045, 0.5, SIGNAL.gold).pop();
  if (power === 'alwaysOn') crown(g, tier >= 3 ? 1.12 : 0.7);
};

/** Fishing boat: a small boat with a mast and a net drying on its boom. Bigger net, floats, a sail, an iced net. */
const boat: TowerModel = ({ body: g, tier, power, pal }) => {
  const s = stone(pal);
  g.push().rotY(ACROSS);
  hull(g, 0.76, 0.36, WOOD, ROPE);
  g.box(0.36, 0.14, 0, 0.05, 0.14, 0.1, WOOD_DARK);
  g.box(-0.36, 0.14, 0, 0.05, 0.1, 0.1, WOOD_DARK);
  g.pop();
  const mast = tier >= 3 ? 1.0 : 0.78;
  g.box(0, 0.14, 0, 0.045, mast, 0.045, WOOD_DARK);
  // The boom reaches out across the view with the net hanging from it, gathered to a point above the water.
  const net = (side: number, w: number, hex: string) => {
    const top = 0.14 + mast * 0.72;
    g.push().rotY(-ACROSS);
    g.box(side * 0.2, top, 0, 0.42, 0.03, 0.03, WOOD_DARK);
    g.push()
      .at(side * 0.36, top, 0)
      .rotX(Math.PI)
      .pyramid(0, 0, 0, w, 0.42, w, hex)
      .pop();
    if (tier >= 2) for (const dx of [-w / 2, w / 2]) g.sphere(side * 0.36 + dx, top + 0.02, 0, 0.035, s.accent, 5);
    g.pop();
  };
  const cord = tier >= 4 ? SIGNAL.starlight : ROPE;
  net(1, tier >= 1 ? 0.3 : 0.22, cord);
  if (tier >= 2) net(-1, 0.22, cord);
  if (tier >= 3) {
    g.push().rotY(ACROSS);
    tri2(g, [0.03, 0.14 + mast, 0], [0.03, 0.42, 0], [0.34, 0.42, 0], s.roof);
    g.pop();
    g.box(0, 0.14 + mast, 0, 0.09, 0.03, 0.09, s.trim);
  }
  if (tier >= 4) {
    g.sphere(0, 0.14 + mast + 0.09, 0, 0.06, SIGNAL.starlight, 6);
    g.push().rotY(ACROSS).box(0, 0.165, 0, 0.5, 0.02, 0.3, SIGNAL.starlight).pop();
  }
  if (power === 'active') g.push().rotY(ACROSS).box(0, 0.02, 0, 0.6, 0.045, 0.4, SIGNAL.gold).pop();
  if (power === 'alwaysOn') crown(g, 0.14 + mast + (tier >= 4 ? 0.22 : 0.08));
};

/** Lantern raft: lashed logs, a gallows post and a paper lantern that turns on its hook. Bigger lantern, bowl, small lanterns, rings of light. */
const raft: TowerModel = ({ body: g, float: f, tier, power, pal }) => {
  const s = stone(pal);
  g.push().rotY(ACROSS);
  for (let i = 0; i < 4; i++) g.box(-0.27 + i * 0.18, -0.07, 0, 0.16, 0.16, 0.74 - (i % 2) * 0.08, i % 2 ? WOOD : WOOD_DARK);
  for (const z of [-0.24, 0.24]) g.box(0, 0.09, z, 0.74, 0.03, 0.05, ROPE);
  g.pop();
  const ph = tier >= 4 ? 1.05 : 0.86;
  for (const x of [-0.2, 0.2]) g.box(x, 0.09, 0, 0.05, ph, 0.05, WOOD_DARK);
  g.box(0, 0.09 + ph, 0, 0.52, 0.05, 0.08, s.trim);
  g.pyramid(0, 0.14 + ph, 0, 0.3, 0.14, 0.2, s.roof);
  // The lantern hangs in the frame; being in `float` it bobs and turns a little, as a lantern on a hook does.
  const r = tier >= 1 ? 0.15 : 0.11,
    h = tier >= 1 ? 0.3 : 0.22,
    top = 0.06 + ph;
  f.box(0, top - 0.06, 0, 0.02, 0.07, 0.02, s.trim);
  f.cyl(0, top - 0.08, 0, r * 0.6, r * 0.6, 0.03, s.trim, 8);
  f.cyl(0, top - 0.08 - h, 0, r, r, h, GLOW, 8);
  f.cyl(0, top - 0.11 - h, 0, r * 0.6, r * 0.6, 0.03, s.trim, 8);
  if (tier >= 2) {
    g.push().rotY(ACROSS).at(0, 0.09, 0.3);
    g.cyl(0, 0, 0, 0.05, 0.08, 0.06, BRONZE, 6);
    g.cyl(0, 0.06, 0, 0.06, 0.06, 0.025, SIGNAL.gold, 6);
    g.pop();
  }
  if (tier >= 3) {
    for (const x of [-0.31, 0.31]) {
      g.box(x, top - 0.12, 0, 0.015, 0.14, 0.015, s.trim);
      g.cyl(x, top - 0.24, 0, 0.055, 0.055, 0.12, GLOW, 6);
    }
    pennant(g, 0, 0.26 + ph, 0, 0.3, s.accent, s.trim);
  }
  if (tier >= 4) {
    g.disc(0, 0.2, 0, 0.42, SIGNAL.starlight, 12, 0.38);
    g.disc(0, top - 0.3, 0, 0.3, SIGNAL.starlight, 12, 0.27);
  }
  if (power === 'active') {
    g.push().rotY(ACROSS).box(0, 0.02, 0, 0.78, 0.04, 0.78, SIGNAL.gold).pop();
    g.box(0, 0.115 + ph, 0, 0.55, 0.03, 0.1, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, 0.3 + ph + (tier >= 3 ? 0.34 : 0));
};

/** The Water wheel's paddles: the view draws them itself so that the wheel can turn. */
export const WHEEL = { paddles: 8, long: 0.28, thick: 0.06, wide: 0.5, hex: WOOD } as const;
/** The wheel's radius and the height of its axle above the water at a tier. */
export const wheelShape = (tier: number): { R: number; cy: number } => {
  const R = tier >= 2 ? 0.72 : 0.54;
  return { R, cy: R * 0.62 };
};

/** Water wheel (2×2): a paddle wheel slung between two pontoons. Chutes, a bigger wheel and foam, a wave-crest ornament, twin spouts. */
const wheel: TowerModel = ({ body: g, tier, power, pal, bare }) => {
  const s = stone(pal);
  for (const z of [-0.6, 0.6]) {
    g.box(0, -0.08, z, 1.5, 0.26, 0.34, WOOD_DARK);
    g.box(0, 0.18, z, 1.4, 0.03, 0.28, WOOD);
    for (const x of [-0.78, 0.78]) g.box(x, -0.04, z, 0.1, 0.2, 0.24, WOOD_DARK);
  }
  for (const x of [-0.6, 0.6]) g.box(x, 0.1, 0, 0.1, 0.08, 1.3, WOOD);
  // The wheel dips into the water between the pontoons, its face towards the viewer's left.
  const { R, cy } = wheelShape(tier);
  for (const z of [-0.6, 0.6]) {
    g.box(-0.14, 0.2, z, 0.08, cy - 0.12, 0.08, s.trim);
    g.box(0.14, 0.2, z, 0.08, cy - 0.12, 0.08, s.trim);
    g.box(0, cy + 0.02, z, 0.4, 0.08, 0.1, s.trim);
  }
  g.box(0, cy - 0.04, 0, 0.08, 0.08, 1.3, WOOD_DARK);
  g.push().at(0, cy, 0);
  g.push()
    .rotX(Math.PI / 2)
    .cyl(0, -0.08, 0, R * 0.45, R * 0.45, 0.16, WOOD_DARK, 8)
    .pop();
  if (!bare)
    for (let i = 0; i < WHEEL.paddles; i++)
      g.push()
        .rotZ((i * Math.PI * 2) / WHEEL.paddles + 0.2)
        .box(R - WHEEL.long / 2, -WHEEL.thick / 2, 0, WHEEL.long, WHEEL.thick, WHEEL.wide, WOOD)
        .pop();
  g.pop();
  g.box(0.5, -0.02, 0, 0.3, 0.05, 0.4, FOAM);
  if (tier >= 1)
    for (const z of [-0.6, 0.6]) {
      g.box(0.5, 0.21, z, 0.4, 0.1, 0.2, s.wall);
      g.box(0.5, 0.31, z, 0.34, 0.03, 0.12, pal.water);
    }
  if (tier >= 2) {
    g.box(-0.52, -0.02, 0.08, 0.26, 0.05, 0.3, FOAM);
    g.box(0.8, -0.03, -0.1, 0.16, 0.04, 0.22, FOAM);
  }
  if (tier >= 3) {
    g.box(-0.62, 0.21, -0.6, 0.08, 0.95, 0.08, s.wall);
    g.push().at(-0.62, 1.16, -0.6).rotY(ACROSS);
    g.box(0.06, 0, 0, 0.36, 0.1, 0.08, s.accent);
    g.box(0.16, 0.1, 0, 0.22, 0.1, 0.08, s.accent);
    g.box(0.24, 0.2, 0, 0.12, 0.08, 0.08, s.accent);
    g.box(0.14, 0.26, 0, 0.12, 0.06, 0.08, s.accent);
    g.pop();
  }
  if (tier >= 4)
    for (const x of [-0.45, 0.45]) {
      g.box(x, 0.21, 0.62, 0.16, 0.26, 0.16, s.wall);
      g.box(x, 0.36, 0.72, 0.1, 0.08, 0.1, s.roof);
      g.box(x, -0.02, 0.76, 0.07, 0.4, 0.03, SIGNAL.starlight);
    }
  if (power === 'active') {
    for (const z of [-0.6, 0.6]) g.box(0, 0.02, z, 1.54, 0.045, 0.38, SIGNAL.gold);
    g.box(0, cy - 0.06, 0.68, 0.12, 0.12, 0.04, SIGNAL.gold);
  }
  if (power === 'alwaysOn') crown(g, cy + R + 0.18, 0.1);
};

/** Water-form model per tower id; a tower without a water form has none. */
export const WATER_MODELS: Partial<Record<TowerId, TowerModel>> = { archer: barge, frost: boat, bell: raft, tide: wheel };
