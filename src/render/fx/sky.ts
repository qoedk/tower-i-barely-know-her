import type { Palette } from '../../data/types';
import type { SkyMotion, SkyShape } from '../worlds/types';
import type { ViewSettings } from './ctx';

/**
 * The sky behind the island: a CSS gradient with up to four parallax layers of shapes over it (DECISIONS 7, 37).
 * It costs no draw calls. Every shape belongs to a layer, and every layer moves: the whole backdrop sways
 * together on a slow tide, as if the viewer were drifting a little from side to side, the far layer least and
 * the front one most (a compositor animation of `translate`), and each layer follows the camera's pan and zoom
 * and a mouse by a few pixels more, from the stage's own frame (`transform`). So a mountain that has no motion
 * of its own still slides against the clouds in front of it and the sun behind it; nothing is pinned to the
 * screen. Shapes that drift by themselves (clouds, mist, birds, swell) add CSS animations of their own.
 */

const DEPTHS = 4;
/** Per depth, far to front. Share of the camera's pan (in pixels) that the layer follows, and its limit. */
const PAN = [0.02, 0.034, 0.06, 0.1];
const PAN_MAX = [7, 13, 22, 32];
/** Growth of the layer per unit of zoom past the default fit. */
const ZOOM = [0.006, 0.016, 0.032, 0.05];
/** Pixels of shift with the pointer at the edge of the window. */
const POINTER = [1, 2.5, 4.5, 7];
/**
 * The tide: pixels each layer sways either side of its place, and the seconds one swing takes. All four keep
 * the same time, so the backdrop reads as one scene seen from a slowly moving place, not as four sliding cards.
 */
const TIDE = [5, 9, 14, 20];
const TIDE_RISE = 0.22;
const TIDE_SECONDS = 17;

/** A data URL for a small SVG used as a CSS background; the drawing stretches to the tile. */
export const svgUrl = (body: string, w: number, h: number): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${body}</svg>`)}")`;

/**
 * One tile of a swell line, for `background: ${swell(colour)} 0 0/24vmin 2vmin repeat-x`. It meets itself at
 * the tile's edge, so a strip sliding by one tile shows no seam.
 */
export const swell = (stroke: string, width = 1.2): string =>
  svgUrl(
    `<path d='M0,7 C12,7 13,2 25,2 S38,7 50,7 S63,2 75,2 S88,7 100,7' fill='none' stroke='${stroke}' stroke-width='${width}' stroke-linecap='round' vector-effect='non-scaling-stroke'/>`,
    100,
    9,
  );

const frac = (n: number): number => n - Math.floor(n);

export class Sky {
  readonly el: HTMLDivElement;
  private layers: (HTMLDivElement | null)[] = [];
  private applied: string[] = [];
  private still = false;
  private low = false;
  /** Pointer position, -1..1 from the middle of the window, and the eased value the layers follow. */
  private aimX = 0;
  private aimY = 0;
  private ptrX = 0;
  private ptrY = 0;
  private last = 0;
  /** Scales every pixel amount so that a phone's sky moves in proportion to its size. */
  private unit = 1;
  private fine = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  private onPointer = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    this.aimX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.aimY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  };
  private onVisibility = (): void => {
    this.el.classList.toggle('paused', document.hidden);
  };

  constructor(
    before: HTMLElement,
    pal: Palette,
    shapes: readonly SkyShape[],
    private settings: ViewSettings,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'sky';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.style.background = `linear-gradient(${pal.sky.join(',')})`;
    // Phases are taken from the page's clock, not from the moment the sky was built, so the title's diorama
    // and the stage that replaces it show the same sky in the same place: nothing jumps when a stage opens.
    const now = performance.now() / 1000;
    shapes.forEach((shape, i) => {
      const depth = shape.depth ?? (shape.drift ? 2 : 0);
      const d = document.createElement('div');
      d.className = 'sky-shape';
      d.style.cssText = `position:absolute;${shape.css}`;
      if (shape.name) d.dataset.name = shape.name;
      const motions = shape.motion ? (Array.isArray(shape.motion) ? shape.motion : [shape.motion]) : [];
      if (shape.drift && !motions.length) motions.push({ kind: 'sway', period: shape.drift, x: 5 });
      if (motions.length) this.animate(d, shape.css, motions, i, now);
      this.layer(depth).appendChild(d);
    });
    before.parentElement!.insertBefore(this.el, before);
    if (this.fine) window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize(window.innerWidth, window.innerHeight);
    this.sync();
  }

  private layer(depth: number): HTMLDivElement {
    let l = this.layers[depth];
    if (!l) {
      l = document.createElement('div');
      l.className = 'sky-layer';
      l.dataset.depth = String(depth);
      this.layers[depth] = l;
      this.applied[depth] = '';
      // The tide keeps the page's time, like the shapes: the title's sky and a stage's are in the same place.
      const cycle = TIDE_SECONDS * 2;
      l.style.animationDelay = `${(-frac(performance.now() / 1000 / cycle) * cycle).toFixed(2)}s`;
      // Keep the layers in depth order whatever order the shapes came in.
      let next: HTMLDivElement | null = null;
      for (let k = depth + 1; k < DEPTHS && !next; k++) next = this.layers[k] ?? null;
      this.el.insertBefore(l, next);
    }
    return l;
  }

  private animate(d: HTMLDivElement, css: string, motions: SkyMotion[], index: number, now: number): void {
    const parts: string[] = [];
    let moved = false;
    const v = (name: string, value: string): void => d.style.setProperty(name, value);
    // A golden-ratio step keeps neighbouring shapes out of step with one another.
    const seed = frac((index + 1) * 0.618);
    for (const m of motions) {
      const p = Math.max(1, m.period);
      let name: string,
        timing = 'ease-in-out',
        cycle = p * 2,
        phase = seed,
        direction = 'alternate';
      if (m.kind === 'breathe') {
        const drawn = parseFloat(d.style.opacity || '1');
        v('--lo', String(+(drawn * (1 - Math.min(0.6, m.amount ?? 0.3))).toFixed(3)));
        name = 'sky-breathe';
      } else if (m.kind === 'bob') {
        v('--bx', `${m.x ?? 0}vmin`);
        v('--by', `${m.y ?? 1}vmin`);
        name = 'sky-bob';
      } else if (moved) {
        continue;
      } else if (m.kind === 'slide') {
        v('--tx', `${m.x ?? 0}vmin`);
        v('--ty', `${m.y ?? 0}vmin`);
        name = 'sky-slide';
        timing = 'linear';
        cycle = p;
        direction = 'normal';
        moved = true;
      } else {
        const left = m.kind === 'cross' ? /(?:^|;)\s*left\s*:\s*(-?[\d.]+)(?:%|vw)/.exec(css) : null;
        moved = true;
        if (left) {
          v('--l', `${left[1]}vw`);
          name = 'sky-cross';
          timing = 'linear';
          cycle = p;
          direction = (m.x ?? 1) < 0 ? 'reverse' : 'normal';
          // At the page's first moment the shape is near where it was drawn.
          const at = Math.min(0.95, Math.max(0.05, (parseFloat(left[1]!) + 12) / 130));
          phase = direction === 'reverse' ? 1 - at : at;
        } else {
          // A passing shape with no left edge to measure from hangs and sways instead.
          v('--ax', `${m.kind === 'sway' ? (m.x ?? 5) : 5}vmin`);
          v('--ay', `${m.kind === 'sway' ? (m.y ?? 0) : 0}vmin`);
          name = 'sky-sway';
          // A quarter or three quarters of the way round is the middle of the swing: where it was drawn.
          phase = index % 2 ? 0.75 : 0.25;
        }
      }
      const delay = -frac(now / cycle + phase) * cycle;
      parts.push(`${name} ${p}s ${timing} ${delay.toFixed(2)}s infinite ${direction}`);
    }
    if (!parts.length) return;
    d.style.animation = parts.join(',');
    d.dataset.motion = motions.map((m) => m.kind).join(' ');
    d.classList.add('moving');
  }

  /**
   * `foot` is the height in pixels of the band along the bottom that the interface's bars cover on this screen.
   * Shapes may stand on it with `var(--foot)`: a horizon placed at `bottom:calc(var(--foot) + 10vmin)` is
   * clear of the bars on a phone held upright and on a desktop alike.
   */
  resize(w: number, h: number, foot = 90): void {
    this.unit = Math.max(0.5, Math.min(1.25, Math.min(w, h) / 720));
    this.el.style.setProperty('--foot', `${Math.round(foot)}px`);
    this.layers.forEach((l, i) => {
      if (!l) return;
      l.style.setProperty('--tide-x', `${(TIDE[i]! * this.unit).toFixed(1)}px`);
      l.style.setProperty('--tide-y', `${(TIDE[i]! * this.unit * TIDE_RISE).toFixed(1)}px`);
    });
  }

  /** Follow the live settings: reduced motion holds everything still, the low tier drops the front layer. */
  private sync(): void {
    const still = this.settings.reducedMotion,
      low = this.settings.quality === 'low';
    if (still !== this.still) {
      this.still = still;
      this.el.classList.toggle('still', still);
    }
    if (low !== this.low) {
      this.low = low;
      this.el.classList.toggle('low', low);
    }
  }

  /**
   * Called once a frame by the stage. `panX`, `panY` are the camera's pan in CSS pixels (right and up
   * positive) and `zoom` is 1 at the default fit. Styles are only written when a layer has moved by a tenth
   * of a pixel, so a resting sky costs nothing here: the tide is the compositor's.
   */
  update(panX: number, panY: number, zoom: number): void {
    this.sync();
    const t = performance.now() / 1000,
      dt = Math.min(0.1, this.last ? t - this.last : 0);
    this.last = t;
    const live = !this.still,
      point = live && !this.low && this.fine,
      k = 1 - Math.exp(-dt * 2.5);
    this.ptrX += ((point ? this.aimX : 0) - this.ptrX) * k;
    this.ptrY += ((point ? this.aimY : 0) - this.ptrY) * k;
    const u = this.unit,
      z = Math.max(0, Math.min(2.4, zoom - 1));
    for (let i = 0; i < DEPTHS; i++) {
      const l = this.layers[i];
      if (!l) continue;
      let css = '';
      if (live) {
        const max = PAN_MAX[i]! * u;
        // tanh follows the pan closely at first and settles at the limit, so a long pan never bares an edge.
        const x = -Math.tanh((panX * PAN[i]!) / max) * max - this.ptrX * POINTER[i]! * u,
          y = Math.tanh((panY * PAN[i]!) / max) * max - this.ptrY * POINTER[i]! * u * 0.6,
          s = 1 + z * ZOOM[i]!;
        css = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      }
      if (css !== this.applied[i]) {
        this.applied[i] = css;
        l.style.transform = css;
      }
    }
  }

  dispose(): void {
    window.removeEventListener('pointermove', this.onPointer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.el.remove();
  }
}
