import { drawScene, type ArtStyle, type ArtUpgrades, type Pose } from '../render/bikeArt';
import type { TipPart } from '../game/orders';

export interface Snap {
  pose: Pose;
  item: string;
  shop: string;
  icon: string;
  customer: string;
  address: string;
  town: string;
  tip: number;
  onTime: boolean;
  /** 1..3 */
  stars: number;
  parts: TipPart[];
  parcel: string;
  sky: [string, string];
}

/**
 * The polaroid that pops up after a delivery: the courier in a pose, what was
 * delivered to whom, and the receipt of what it paid.
 */
export class SnapshotCard {
  private root = document.getElementById('snap')!;
  private canvas = document.getElementById('snap-art') as HTMLCanvasElement;
  private queue: Snap[] = [];
  private current: Snap | null = null;
  private t0 = 0;
  private hideTimer = 0;
  private raf = 0;
  /** called when a card goes away (the coins fly to the wallet then) */
  onClose: ((s: Snap) => void) | null = null;
  onShow: ((s: Snap) => void) | null = null;

  get isOpen() {
    return !!this.current;
  }

  constructor(private style: () => ArtStyle, private upgrades: () => ArtUpgrades) {
    this.root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      // ignore the very first moment so a held finger doesn't skip it
      if (performance.now() - this.t0 > 600) this.next();
    });
  }

  show(s: Snap) {
    this.queue.push(s);
    if (!this.current) this.next();
  }

  private next() {
    clearTimeout(this.hideTimer);
    if (this.current) this.onClose?.(this.current);
    const s = this.queue.shift();
    if (!s) {
      this.current = null;
      this.root.classList.remove('show');
      cancelAnimationFrame(this.raf);
      return;
    }
    this.current = s;
    this.fill(s);
    this.root.classList.remove('show');
    void this.root.offsetWidth;
    this.root.classList.add('show');
    this.t0 = performance.now();
    cancelAnimationFrame(this.raf);
    const loop = () => {
      this.paint();
      if (this.current) this.raf = requestAnimationFrame(loop);
    };
    loop();
    this.onShow?.(s);
    this.hideTimer = window.setTimeout(() => this.next(), this.queue.length ? 2400 : 3400);
  }

  private fill(s: Snap) {
    const $ = (id: string) => document.getElementById(id)!;
    this.root.classList.toggle('late', !s.onTime);
    $('snap-title').textContent = s.onTime ? (s.stars === 3 ? 'Perfect delivery!' : 'Delivered!') : 'Delivered… late';
    $('snap-stars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < s.stars ? '' : 'off'}" style="animation-delay:${0.55 + i * 0.14}s">★</i>`).join('');
    $('snap-item').textContent = `${s.icon} ${s.item}`;
    $('snap-route').textContent = `${s.shop} → ${s.customer}, ${s.address}`;
    $('snap-caption').textContent = s.town;
    const list = $('snap-parts');
    list.innerHTML = '';
    s.parts.forEach((p, i) => {
      const li = document.createElement('li');
      li.style.animationDelay = `${0.7 + i * 0.12}s`;
      const a = document.createElement('span');
      a.textContent = p.label;
      const b = document.createElement('b');
      b.textContent = `${p.amount >= 0 ? '+' : '−'}${Math.abs(p.amount).toFixed(2)}`;
      if (p.amount < 0) b.className = 'neg';
      li.append(a, b);
      list.append(li);
    });
    // the total counts up once the receipt has been read out
    const total = $('snap-total');
    const delay = 0.75 + s.parts.length * 0.12;
    total.style.animationDelay = `${delay}s`;
    total.textContent = '+0.00 €';
    const start = performance.now() + delay * 1000;
    const tick = () => {
      if (this.current !== s) return;
      const k = Math.max(0, Math.min(1, (performance.now() - start) / 700));
      const e = 1 - Math.pow(1 - k, 3);
      total.textContent = `+${(s.tip * e).toFixed(2)} €`;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private paint() {
    const s = this.current;
    if (!s) return;
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || 200;
    const h = c.clientHeight || 130;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = ((performance.now() - this.t0) / 1600) % 1;
    drawScene(ctx, w, h, { pose: s.pose, style: this.style(), up: this.upgrades(), t, parcel: s.parcel, sky: s.sky });
  }
}

/** Renders a still snapshot into any canvas (the journal in the logbook). */
export function paintStill(c: HTMLCanvasElement, s: Pick<Snap, 'pose' | 'parcel' | 'sky'>, style: ArtStyle, up: ArtUpgrades, t = 0.3) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth || 160;
  const h = c.clientHeight || 104;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(ctx, w, h, { pose: s.pose, style, up, t, parcel: s.parcel, sky: s.sky, fx: false });
}
