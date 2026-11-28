import { SIGNAL } from '../color';

const SLOTS = 18;

/**
 * Optional floating damage numbers (a settings toggle, off by default). A small fixed pool of DOM labels
 * over the canvas: numbers rise and fade on a CSS transition, so they cost nothing while the option is off
 * and never allocate while it is on.
 */
export class DamageNumbers {
  private els: HTMLSpanElement[] = [];
  private head = 0;
  private last = new Map<number, number>();
  private layer: HTMLDivElement;

  constructor(canvas: HTMLCanvasElement) {
    this.layer = document.createElement('div');
    this.layer.setAttribute('aria-hidden', 'true');
    this.layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;';
    canvas.parentElement!.insertBefore(this.layer, canvas.nextSibling);
    for (let i = 0; i < SLOTS; i++) {
      const el = document.createElement('span');
      el.style.cssText = `position:absolute;left:0;top:0;font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;color:${SIGNAL.ink};text-shadow:0 0 3px ${SIGNAL.paper},0 0 3px ${SIGNAL.paper};opacity:0;will-change:transform,opacity;`;
      this.layer.appendChild(el);
      this.els.push(el);
    }
  }

  /** Show `amount` at a screen point. At most one label per enemy every quarter of a second. */
  show(id: number, amount: number, sx: number, sy: number, now: number, still: boolean): void {
    if (amount < 1 || now - (this.last.get(id) ?? -1) < 0.25) return;
    this.last.set(id, now);
    if (this.last.size > 400) this.last.clear();
    const el = this.els[this.head]!;
    this.head = (this.head + 1) % SLOTS;
    el.textContent = String(Math.round(amount));
    el.style.transition = 'none';
    el.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-50%)`;
    el.style.opacity = '1';
    // Reading a layout property commits the start state so the transition below runs from it.
    void el.offsetWidth;
    el.style.transition = 'transform 700ms cubic-bezier(.2,.7,.3,1), opacity 700ms ease-in';
    el.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy - (still ? 0 : 26))}px) translate(-50%,-50%)`;
    el.style.opacity = '0';
  }

  dispose(): void {
    this.layer.remove();
  }
}
