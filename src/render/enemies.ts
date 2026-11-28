import type { Palette, Role } from '../data/types';
import { Geo } from './geo';

/**
 * The five role figurines (§5.5), 6 to 12 primitives each, facing +z, feet at y = 0. They must read by
 * silhouette alone: Runner small and leaning, Soldier upright with a spear, Shieldbearer wide behind a
 * disc, Flyer winged, Brute twice the size and blocky. Skins change palette, headgear and prop only.
 */
export interface Skin {
  body: string;
  trim: string;
  prop: string;
  /** 0..2 picks the headgear shape. */ head: number;
}

export function defaultSkin(pal: Palette): Skin {
  return { body: pal.enemy, trim: pal.enemyTrim, prop: pal.cliff, head: 0 };
}

function headgear(g: Geo, y: number, r: number, skin: Skin): void {
  if (skin.head === 1) g.cone(0, y, 0, r * 1.1, r * 1.3, skin.trim, 6);
  else if (skin.head === 2) g.box(0, y, 0, r * 2.2, r * 0.35, r * 2.2, skin.trim);
  else g.box(0, y, 0, r * 0.5, r * 0.7, r * 1.8, skin.trim);
}

export function buildRole(role: Role, skin: Skin): Geo {
  const g = new Geo();
  const b = skin.body,
    t = skin.trim;
  switch (role) {
    case 'runner':
      g.push().rotX(0.45);
      g.box(0, 0.12, 0, 0.16, 0.22, 0.14, b);
      g.sphere(0, 0.42, 0, 0.09, b, 6);
      headgear(g, 0.5, 0.07, skin);
      g.pop();
      g.box(-0.05, 0, -0.06, 0.05, 0.14, 0.05, t).box(0.05, 0, 0.08, 0.05, 0.14, 0.05, t);
      break;
    case 'soldier':
      g.box(-0.06, 0, 0, 0.07, 0.2, 0.08, t).box(0.06, 0, 0, 0.07, 0.2, 0.08, t);
      g.box(0, 0.2, 0, 0.24, 0.3, 0.16, b);
      g.sphere(0, 0.6, 0, 0.1, b, 6);
      headgear(g, 0.69, 0.09, skin);
      g.box(0.18, 0.05, 0.05, 0.03, 0.95, 0.03, skin.prop);
      g.pyramid(0.18, 1.0, 0.05, 0.08, 0.16, 0.08, t);
      break;
    case 'shieldbearer':
      g.box(-0.08, 0, 0, 0.09, 0.18, 0.1, t).box(0.08, 0, 0, 0.09, 0.18, 0.1, t);
      g.box(0, 0.18, 0, 0.34, 0.32, 0.2, b);
      g.sphere(0, 0.6, 0, 0.1, b, 6);
      headgear(g, 0.69, 0.09, skin);
      g.push()
        .at(0, 0.36, 0.2)
        .rotX(Math.PI / 2)
        .cyl(0, 0, 0, 0.36, 0.36, 0.06, skin.prop, 10, t)
        .pop();
      break;
    case 'flyer':
      g.box(0, 0.3, 0, 0.14, 0.14, 0.3, b);
      g.sphere(0, 0.42, 0.16, 0.08, b, 6);
      headgear(g, 0.48, 0.06, skin);
      for (const s of [-1, 1]) {
        g.tri(0.06 * s, 0.4, 0.1, 0.5 * s, 0.52, 0, 0.06 * s, 0.4, -0.12, t);
        g.tri(0.06 * s, 0.4, -0.12, 0.5 * s, 0.52, 0, 0.06 * s, 0.4, 0.1, t);
      }
      g.tri(0, 0.36, -0.15, 0.08, 0.4, -0.34, -0.08, 0.4, -0.34, t);
      break;
    case 'brute':
      g.box(-0.16, 0, 0, 0.18, 0.3, 0.2, t).box(0.16, 0, 0, 0.18, 0.3, 0.2, t);
      g.box(0, 0.3, 0, 0.62, 0.5, 0.4, b);
      g.box(0, 0.8, 0.02, 0.3, 0.24, 0.26, b);
      headgear(g, 1.04, 0.13, skin);
      g.box(-0.4, 0.3, 0, 0.16, 0.46, 0.18, b).box(0.4, 0.3, 0, 0.16, 0.46, 0.18, b);
      g.box(0.4, 0.2, 0.2, 0.14, 0.14, 0.34, skin.prop);
      break;
  }
  return g;
}
