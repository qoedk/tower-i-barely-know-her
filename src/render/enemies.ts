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
  /** 0..2 picks the headgear shape; -1 leaves the head bare for the features to dress. */ head: number;
  /**
   * One to three small signature details that make the skin the creature it is named after (a Satyrling's
   * horns, a Cyclops's eye, a Kappa's dish). They sit on the head and back and never change the role's outline class.
   */
  features?: Feature[];
  /** Colour of eyes and tusks; defaults to a pale tone. */
  pale?: string;
  /** Shieldbearers only: a standing slab instead of the round disc. */
  slab?: boolean;
}

export type Feature =
  | 'horns'
  | 'bullHorns'
  | 'ears'
  | 'snout'
  | 'longSnout'
  | 'beak'
  | 'tail'
  | 'plumeTail'
  | 'crest'
  | 'gills'
  | 'tusks'
  | 'eye'
  | 'eyes'
  | 'nemes'
  | 'topknot'
  | 'dish'
  | 'claws'
  | 'stalks'
  | 'scarf'
  | 'mandibles'
  | 'shell'
  | 'glow'
  | 'tiles'
  | 'pawn'
  | 'door'
  | 'fold'
  | 'bands';

export function defaultSkin(pal: Palette): Skin {
  return { body: pal.enemy, trim: pal.enemyTrim, prop: pal.cliff, head: 0 };
}

function headgear(g: Geo, y: number, r: number, skin: Skin): void {
  if (skin.head < 0) return;
  if (skin.head === 1) g.cone(0, y, 0, r * 1.1, r * 1.3, skin.trim, 6);
  else if (skin.head === 2) g.box(0, y, 0, r * 2.2, r * 0.35, r * 2.2, skin.trim);
  else g.box(0, y, 0, r * 0.5, r * 0.7, r * 1.8, skin.trim);
}

/** Where a role's head and back are, so one set of feature builders dresses all five figurines. */
interface Anchor {
  /** Head centre and radius. */ y: number;
  z: number;
  r: number;
  /** A point low on the back, for tails and shells. */ by: number;
  bz: number;
}

const PALE = '#F3EEDC';
const INK = '#2B2B33';

function features(g: Geo, skin: Skin, a: Anchor): void {
  const { y, z, r, by, bz } = a;
  const pale = skin.pale ?? PALE;
  for (const f of skin.features ?? []) {
    switch (f) {
      case 'horns':
        for (const s of [-1, 1])
          g.push()
            .at(s * r * 0.62, y + r * 0.55, z)
            .rotZ(-s * 0.35)
            .cone(0, 0, 0, r * 0.3, r * 1.5, skin.prop, 5)
            .pop();
        break;
      case 'bullHorns':
        for (const s of [-1, 1]) {
          g.box(s * r * 1.25, y + r * 0.2, z, r * 1.0, r * 0.32, r * 0.32, skin.prop);
          g.cone(s * r * 1.75, y + r * 0.4, z, r * 0.24, r * 1.1, skin.prop, 5);
        }
        break;
      case 'ears':
        for (const s of [-1, 1])
          g.pyramid(s * r * 0.62, y + r * 0.6, z - r * 0.25, r * 0.7, r * 1.0, r * 0.5, skin.trim);
        break;
      case 'snout':
        g.box(0, y - r * 0.75, z + r * 1.05, r * 1.0, r * 0.75, r * 1.0, skin.body);
        g.box(0, y - r * 0.2, z + r * 1.45, r * 0.4, r * 0.25, r * 0.25, INK);
        break;
      case 'longSnout':
        g.box(0, y - r * 0.7, z + r * 1.5, r * 1.0, r * 0.55, r * 2.2, skin.body);
        for (const s of [-1, 1])
          g.box(s * r * 0.4, y - r * 0.85, z + r * 2.2, r * 0.16, r * 0.2, r * 0.5, pale);
        break;
      case 'beak':
        g.push()
          .at(0, y - r * 0.15, z + r * 0.75)
          .rotX(Math.PI / 2)
          .cone(0, 0, 0, r * 0.5, r * 1.5, skin.prop, 4)
          .pop();
        break;
      case 'tail':
        g.box(0, by, bz - 0.07, 0.05, 0.05, 0.16, skin.body);
        g.box(0, by + 0.05, bz - 0.19, 0.045, 0.1, 0.05, skin.trim);
        break;
      case 'plumeTail':
        for (const s of [-1, 0, 1])
          g.box(s * 0.045, by + 0.02 * Math.abs(s), bz - 0.26, 0.035, 0.02, 0.5, s ? skin.prop : skin.trim);
        break;
      case 'crest':
        g.box(0, y + r * 0.75, z - r * 0.15, r * 0.4, r * 1.25, r * 2.0, skin.trim);
        break;
      case 'gills':
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            g.box(
              s * r * (1.1 + i * 0.12),
              y - r * 0.5 + i * r * 0.55,
              z - r * 0.3,
              r * 0.75,
              r * 0.2,
              r * 0.25,
              skin.prop,
            );
        break;
      case 'tusks':
        for (const s of [-1, 1]) g.cone(s * r * 0.55, y - r * 0.75, z + r * 0.95, r * 0.2, r * 0.9, pale, 4);
        break;
      case 'eye':
        g.box(0, y - r * 0.2, z + r * 0.9, r * 1.1, r * 0.75, r * 0.2, pale);
        g.box(0, y - r * 0.05, z + r * 1.0, r * 0.4, r * 0.45, r * 0.12, INK);
        break;
      case 'eyes':
        for (const s of [-1, 1])
          g.box(s * r * 0.45, y - r * 0.05, z + r * 0.92, r * 0.36, r * 0.3, r * 0.16, pale);
        break;
      case 'nemes':
        g.box(0, y + r * 0.35, z - r * 0.1, r * 2.3, r * 0.7, r * 2.1, skin.trim);
        for (const s of [-1, 1])
          g.box(s * r * 1.0, y - r * 1.5, z + r * 0.1, r * 0.45, r * 1.9, r * 1.3, skin.trim);
        break;
      case 'topknot':
        g.sphere(0, y + r * 1.2, z - r * 0.3, r * 0.45, skin.trim, 5);
        break;
      case 'dish':
        g.cyl(0, y + r * 0.8, z, r * 1.25, r * 1.05, r * 0.28, skin.prop, 8, pale);
        break;
      case 'claws':
        for (const s of [-1, 1]) {
          g.box(s * 0.3, 0.26, 0.2, 0.1, 0.1, 0.16, skin.body);
          g.pyramid(s * 0.3, 0.36, 0.26, 0.14, 0.2, 0.12, skin.prop);
        }
        break;
      case 'stalks':
        for (const s of [-1, 1]) {
          g.box(s * r * 0.5, y + r * 0.8, z + r * 0.3, r * 0.2, r * 0.9, r * 0.2, skin.body);
          g.sphere(s * r * 0.5, y + r * 1.85, z + r * 0.3, r * 0.3, INK, 5);
        }
        break;
      case 'scarf':
        g.box(0, y - r * 0.9, z, r * 2.3, r * 0.5, r * 2.3, skin.trim);
        g.box(r * 0.5, y - r * 0.7, z - r * 2.1, r * 0.5, r * 0.22, r * 2.2, skin.trim);
        break;
      case 'mandibles':
        for (const s of [-1, 1])
          g.box(s * r * 0.65, y - r * 0.7, z + r * 1.3, r * 0.28, r * 0.28, r * 1.1, skin.prop);
        break;
      case 'shell':
        g.dome(0, by + 0.02, bz + 0.02, 0.13, skin.prop, 6, 2, 0.8);
        break;
      case 'glow':
        g.box(0, y - r * 0.35, z + r * 0.85, r * 1.1, r * 0.8, r * 0.3, pale);
        break;
      // The five below dress the Impossible Stair's creatures (v1.2).
      case 'tiles':
        // Square plates up the spine, each a step narrower: a lizard that is partly staircase.
        for (let i = 0; i < 3; i++)
          g.box(0, by + 0.02 + i * 0.07, bz + 0.03 - i * 0.015, 0.15 - i * 0.03, 0.05, 0.11, i % 2 ? skin.trim : skin.prop);
        break;
      case 'pawn':
        // A turned collar and a knob: a head with no face on it at all.
        g.cyl(0, y - r * 1.3, z, r * 1.55, r * 1.3, r * 0.35, skin.trim, 8);
        g.sphere(0, y + r * 1.05, z, r * 0.36, skin.trim, 5);
        break;
      case 'door':
        // Panels, a lintel and a knob on the slab the Shieldbearer carries.
        for (const s of [-1, 1]) {
          g.box(s * 0.13, 0.38, 0.236, 0.2, 0.18, 0.012, skin.trim);
          g.box(s * 0.13, 0.08, 0.236, 0.2, 0.14, 0.012, skin.trim);
        }
        g.box(0, 0.62, 0.2, 0.64, 0.05, 0.1, skin.trim);
        g.sphere(0.21, 0.31, 0.25, 0.03, pale, 5);
        break;
      case 'fold':
        // Creases left from the paving it unfolded out of: a sharp crest and a fan of a tail.
        for (const s of [-1, 1]) {
          g.tri(0, y + r * 0.5, z, s * r * 0.05, y + r * 2.1, z - r * 1.3, 0, y + r * 0.5, z - r * 1.7, skin.trim);
          g.tri(0, by + 0.02, bz, s * 0.16, by + 0.09, bz - 0.26, 0, by + 0.02, bz - 0.2, skin.prop);
          g.tri(0, by + 0.02, bz - 0.2, s * 0.16, by + 0.09, bz - 0.26, 0, by + 0.02, bz, skin.prop);
        }
        break;
      case 'bands':
        // Plates round the body like a woodlouse, and the hump it rolls up under.
        for (let i = 0; i < 3; i++) g.box(0, 0.34 + i * 0.16, 0, 0.66, 0.06, 0.44, skin.trim);
        g.dome(0, 0.8, -0.1, 0.27, skin.trim, 7, 2, 0.7);
        break;
    }
  }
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
      features(g, skin, { y: 0.42, z: 0, r: 0.09, by: 0.16, bz: -0.07 });
      g.pop();
      g.box(-0.05, 0, -0.06, 0.05, 0.14, 0.05, t).box(0.05, 0, 0.08, 0.05, 0.14, 0.05, t);
      break;
    case 'soldier':
      g.box(-0.06, 0, 0, 0.07, 0.2, 0.08, t).box(0.06, 0, 0, 0.07, 0.2, 0.08, t);
      g.box(0, 0.2, 0, 0.24, 0.3, 0.16, b);
      g.sphere(0, 0.6, 0, 0.1, b, 6);
      headgear(g, 0.69, 0.09, skin);
      features(g, skin, { y: 0.6, z: 0, r: 0.1, by: 0.24, bz: -0.08 });
      g.box(0.18, 0.05, 0.05, 0.03, 0.95, 0.03, skin.prop);
      g.pyramid(0.18, 1.0, 0.05, 0.08, 0.16, 0.08, t);
      break;
    case 'shieldbearer':
      g.box(-0.08, 0, 0, 0.09, 0.18, 0.1, t).box(0.08, 0, 0, 0.09, 0.18, 0.1, t);
      g.box(0, 0.18, 0, 0.34, 0.32, 0.2, b);
      g.sphere(0, 0.6, 0, 0.1, b, 6);
      headgear(g, 0.69, 0.09, skin);
      features(g, skin, { y: 0.6, z: 0, r: 0.1, by: 0.24, bz: -0.1 });
      if (skin.slab) {
        g.box(0, 0.02, 0.2, 0.56, 0.6, 0.06, skin.prop);
        g.box(0, 0.26, 0.235, 0.56, 0.08, 0.02, t);
      } else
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
      features(g, skin, { y: 0.42, z: 0.16, r: 0.08, by: 0.34, bz: -0.15 });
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
      features(g, skin, { y: 0.92, z: 0.02, r: 0.14, by: 0.4, bz: -0.2 });
      g.box(-0.4, 0.3, 0, 0.16, 0.46, 0.18, b).box(0.4, 0.3, 0, 0.16, 0.46, 0.18, b);
      g.box(0.4, 0.2, 0.2, 0.14, 0.14, 0.34, skin.prop);
      break;
  }
  return g;
}
