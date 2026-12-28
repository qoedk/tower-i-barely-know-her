import type { StageId } from '../data/types';
import { hexToLinear, shift, TOP_LIGHTEN, type RGB } from './color';
import type { Chunk } from './fx/batch';
import type { Geo } from './geo';

/** Fraction of linear RGB removed in full shade. Sky, water and signal colours have separate renderers. */
const shadows: Partial<Record<StageId, RGB>> = {
  egypt: [0.24, 0.315, 0.29],
  greece: [0.34, 0.29, 0.19],
  japan: [0.26, 0.36, 0.19],
  norse: [0.31, 0.24, 0.135],
  aztec: [0.34, 0.27, 0.24],
  china: [0.3, 0.25, 0.19],
  kanagawa: [0.22, 0.19, 0.13],
  saintmichel: [0.3, 0.27, 0.2],
  venice: [0.3, 0.31, 0.22],
  faroe: [0.33, 0.26, 0.19],
  india: [0.25, 0.34, 0.21],
  atlantis: [0.31, 0.2, 0.13],
  copenhagen: [0.32, 0.28, 0.21],
  barcelona: [0.28, 0.32, 0.25],
  paris: [0.3, 0.29, 0.22],
  vienna: [0.31, 0.29, 0.23],
  budapest: [0.29, 0.3, 0.2],
  milan: [0.3, 0.28, 0.22],
  oslo: [0.28, 0.26, 0.17],
  hamburg: [0.3, 0.25, 0.18],
  strasbourg: [0.29, 0.27, 0.19],
  helsingor: [0.32, 0.27, 0.2],
  tromso: [0.3, 0.24, 0.14],
  capetown: [0.32, 0.3, 0.23],
};

export function shadowTint(id: StageId): RGB | undefined {
  return shadows[id];
}

/** Models are cached, so bake the gradient once, before batching or instancing. */
export function shadeModel(model: Geo | Chunk, tint: RGB | undefined): void {
  if (!tint) return;
  const { pos, col } = 'raw' in model ? model.raw() : model;
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) {
    lo = Math.min(lo, pos[i]!);
    hi = Math.max(hi, pos[i]!);
  }
  if (hi - lo < 0.09) return;
  for (let i = 0; i < pos.length; i += 3) {
    const h = (pos[i + 1]! - lo) / (hi - lo);
    for (let c = 0; c < 3; c++) col[i + c] = col[i + c]! * (1 + tint[c]! * (0.86 * h - 0.7));
  }
}

// Parallel rays from the upper left. The light's x,z coordinates stay constant along a ray.
const DX = -0.46,
  DZ = 0.23,
  SCALE = 12;

/**
 * Temporary light-space height buffer, discarded before the first frame. Rasterise the buildings and
 * trees once. Only tile tops touched by their silhouettes need extra vertices for a soft edge.
 */
export class Sunlight {
  private readonly stride: number;
  private readonly depth: Float32Array;
  private readonly samples: Float32Array;
  private readonly steps: number;

  constructor(
    width: number,
    height: number,
    readonly tint: RGB,
    quality: 'low' | 'medium' | 'high' = 'high',
  ) {
    // Phone tiers use fewer triangles on shadowed tiles. Clear tiles always cost two.
    this.steps = quality === 'low' ? 3 : quality === 'medium' ? 4 : 5;
    this.samples = new Float32Array((this.steps + 1) ** 2);
    this.stride = (width + 8) * SCALE;
    this.depth = new Float32Array(this.stride * (height + 8) * SCALE).fill(-Infinity);
  }

  cast({ pos }: Chunk): void {
    const width = this.stride,
      height = this.depth.length / width;
    for (let i = 0; i < pos.length; i += 9) {
      const ay = pos[i + 1]!,
        by = pos[i + 4]!,
        cy = pos[i + 7]!;
      const ax = (pos[i]! + 4 - DX * ay) * SCALE,
        az = (pos[i + 2]! + 4 - DZ * ay) * SCALE;
      const bx = (pos[i + 3]! + 4 - DX * by) * SCALE,
        bz = (pos[i + 5]! + 4 - DZ * by) * SCALE;
      const cx = (pos[i + 6]! + 4 - DX * cy) * SCALE,
        cz = (pos[i + 8]! + 4 - DZ * cy) * SCALE;
      const det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (Math.abs(det) < 0.001) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        x1 = Math.min(width - 1, Math.max(ax, bx, cx));
      const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))),
        z1 = Math.min(height - 1, Math.max(az, bz, cz));
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / det;
          const v = ((z - az) * (bx - ax) - (x - ax) * (bz - az)) / det;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const k = z * width + x;
          this.depth[k] = Math.max(this.depth[k]!, ay + u * (by - ay) + v * (cy - ay));
        }
      }
    }
  }

  private shade(x: number, y: number, z: number): number {
    const ix = Math.round((x + 4 - DX * y) * SCALE);
    const iz = Math.round((z + 4 - DZ * y) * SCALE);
    let count = 0;
    for (let j = -1; j <= 1; j++) {
      const k = (iz + j) * this.stride + ix;
      for (let i = -1; i <= 1; i++) if (this.depth[k + i]! > y + 0.04) count++;
    }
    return count / 9;
  }

  /** Let the existing cliff faces deepen towards their foot, tapering out in the mist. */
  walls(g: Geo, first: number, top: number): void {
    const { pos, col, alpha } = g.raw();
    for (let i = first; i < g.count; i++) {
      const depth = Math.min(1, (top - pos[3 * i + 1]!) / 2);
      const amount = (0.15 + 0.28 * depth) * (alpha?.[i] ?? 1);
      for (let c = 0; c < 3; c++) col[3 * i + c] = col[3 * i + c]! * (1 - this.tint[c]! * amount);
    }
  }

  /** Emit the top directly into the column's Geo so it follows assembly, fades and picking. */
  surface(g: Geo, x: number, y: number, z: number, hex: string): void {
    const base = shift(hexToLinear(hex), TOP_LIGHTEN),
      { pos, col } = g.raw();
    const steps = this.steps;
    let shaded = false;
    for (let j = 0; j <= steps; j++) {
      for (let i = 0; i <= steps; i++) {
        const s = this.shade(x + i / steps, y, z + j / steps);
        this.samples[j * (steps + 1) + i] = s;
        if (s) shaded = true;
      }
    }
    const step = shaded ? 1 : steps;
    const vertex = (i: number, j: number): void => {
      const px = x + i / steps,
        pz = z + j / steps;
      const light = 1 + 0.055 * Math.sin(px * 0.41 + pz * 0.32);
      const s = this.samples[j * (steps + 1) + i]!;
      pos.push(px, y, pz);
      for (let c = 0; c < 3; c++) col.push(base[c]! * (light - this.tint[c]! * s));
    };
    // Merge equally lit spans. A little shade at one corner needn't subdivide the whole tile.
    for (let j = 0; j < steps; j += step) {
      const row = j * (steps + 1),
        next = (j + step) * (steps + 1);
      for (let i = 0; i < steps;) {
        let end = i + step;
        while (
          end < steps &&
          this.samples[row + i] === this.samples[row + end] &&
          this.samples[row + i] === this.samples[row + end + 1] &&
          this.samples[next + i] === this.samples[next + end] &&
          this.samples[next + i] === this.samples[next + end + 1]
        )
          end++;
        vertex(i, j + step);
        vertex(end, j + step);
        vertex(end, j);
        vertex(i, j + step);
        vertex(end, j);
        vertex(i, j);
        i = end;
      }
    }
  }
}
