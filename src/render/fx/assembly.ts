import { bump, clamp01, hash2, inCubic, inQuad, outBack, outCubic, smooth } from './ease';

export type StagePhase = 'hidden' | 'assembling' | 'ready' | 'collapsing' | 'gone';

/** How one block of the island is posed at a moment of the transition. */
export interface BlockPose {
  dy: number;
  s: number;
  sy: number;
  spin: number;
  mist: number;
}

// Assembly: a ripple of tiles spreading from Her tile, props popping once their tile has landed, Her last.
const SPREAD = 0.85,
  RISE = 0.5,
  PROP_AFTER = 0.4,
  PROP = 0.32,
  HER_AT = 1.0,
  HER = 0.6;
// Collapse: the same ripple run backwards, the rim first and Her tile last.
const C_SPREAD = 0.75,
  C_PROP = 0.2,
  C_LEAD = 0.1,
  C_FALL = 0.5;

export const ASSEMBLE_SECONDS = HER_AT + HER;
export const COLLAPSE_SECONDS = C_SPREAD + C_LEAD + C_FALL;
/** When the last tile has landed, so things that cannot be posed (world decorations) may appear. */
export const LANDED_SECONDS = SPREAD + RISE;

/**
 * The timing of the block-by-block stage transition (DECISIONS 14). It owns no geometry: given a tile it
 * answers how that tile, a prop standing on it, or Her should be posed at time `t` of the current phase.
 */
export class Assembly {
  phase: StagePhase = 'hidden';
  t = 0;

  constructor(
    private hx: number,
    private hz: number,
    private reach: number,
  ) {}

  /** 0 at Her tile, 1 at the tile furthest from her, with a little unevenness so the ripple is not a ruler line. */
  private order(x: number, z: number): number {
    return clamp01(Math.hypot(x - this.hx, z - this.hz) / this.reach + (hash2(x, z) - 0.5) * 0.07);
  }

  /** A tile column. Road tiles are laid from above; every other tile rises out of the mist. */
  tile(x: number, z: number, road: boolean, out: BlockPose): BlockPose {
    out.dy = 0;
    out.s = 1;
    out.sy = 1;
    out.spin = 0;
    out.mist = 0;
    if (this.phase === 'ready') return out;
    if (this.phase === 'hidden' || this.phase === 'gone') {
      out.s = 0;
      out.sy = 0;
      return out;
    }
    const h = hash2(z, x);
    if (this.phase === 'assembling') {
      const u = clamp01((this.t - this.order(x, z) * SPREAD) / RISE);
      if (u <= 0) {
        out.s = 0;
        out.sy = 0;
        return out;
      }
      const k = outBack(u, 1.3);
      out.dy = road ? (1 - k) * 1.5 : -(1 - k) * (2.4 + h * 1.2);
      out.s = out.sy = 0.5 + 0.5 * outCubic(Math.min(1, u * 1.5));
      out.mist = road ? 0 : 1 - smooth(Math.min(1, u * 1.7));
      return out;
    }
    const u = clamp01((this.t - (1 - this.order(x, z)) * C_SPREAD - C_LEAD) / C_FALL);
    if (u >= 1) {
      out.s = 0;
      out.sy = 0;
      return out;
    }
    out.dy = -inQuad(u) * 7;
    out.s = out.sy = 1 - 0.35 * u;
    out.spin = (h - 0.5) * 1.4 * u * u;
    out.mist = smooth(u);
    return out;
  }

  /** A prop, a tower or an egg on the tile at (x, z): it pops in once the tile has landed and leaves before it falls. */
  prop(x: number, z: number, out: BlockPose): BlockPose {
    this.tile(Math.round(x), Math.round(z), false, out);
    if (this.phase === 'assembling') {
      const u = clamp01((this.t - this.order(x, z) * SPREAD - PROP_AFTER) / PROP);
      out.s = out.sy = u <= 0 ? 0 : outBack(u, 1.8);
      out.dy = 0;
      out.mist = 0;
    } else if (this.phase === 'collapsing') {
      const u = clamp01((this.t - (1 - this.order(x, z)) * C_SPREAD) / C_PROP);
      out.s = out.sy = 1 - inCubic(u);
      out.mist = 0;
      out.spin = 0;
    }
    return out;
  }

  /** Her. She is set down last, from above, with a soft settle; when the stage falls she goes with her tile. */
  her(out: BlockPose): BlockPose {
    if (this.phase !== 'assembling') return this.tile(this.hx, this.hz, true, out);
    out.dy = 0;
    out.spin = 0;
    out.mist = 0;
    const u = clamp01((this.t - HER_AT) / HER);
    if (u <= 0) {
      out.s = 0;
      out.sy = 0;
      return out;
    }
    out.dy = (1 - outCubic(u)) * 4.5;
    out.s = outCubic(Math.min(1, u * 2.5));
    out.sy = out.s * (1 - 0.07 * bump((u - 0.72) / 0.28));
    return out;
  }

  /** True once in the assembly, at the moment Her touches down. */
  herLanded(prevT: number): boolean {
    const at = HER_AT + HER * 0.8;
    return this.phase === 'assembling' && prevT < at && this.t >= at;
  }
}
