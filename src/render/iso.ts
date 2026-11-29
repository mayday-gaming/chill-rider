/**
 * Isometric ("Zomboid-style") upright objects.
 *
 * The ground is drawn by the regular renderer under an isometric transform;
 * everything that stands up (houses, shops, trees, people, the rider, cars,
 * buses, poles, landmarks) is drawn here as simple extruded volumes,
 * depth-sorted back to front. Objects in front of the rider fade out so you
 * never lose sight of yourself.
 */

import type { RGB } from '../game/math';
import { hash } from '../game/math';

export type Pt = [number, number];

export interface IsoCtx {
  ctx: CanvasRenderingContext2D;
  ppm: number;
  /** world (x, y, height) → screen pixels */
  P(x: number, y: number, z?: number): Pt;
  night: number;
}

export interface Drawable {
  /** world footprint */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** height in meters (for the fade test) */
  h: number;
  /** the rider: everything drawn after it that covers it fades */
  isRider?: boolean;
  draw(): void;
}

// ------------------------------------------------------------------ colour
export function rgb(c: RGB, f = 1, a = 1) {
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return a >= 1 ? `rgb(${k(c[0])},${k(c[1])},${k(c[2])})` : `rgba(${k(c[0])},${k(c[1])},${k(c[2])},${a})`;
}

export function hexRgb(h: string): RGB {
  if (h.startsWith('rgb')) {
    const m = h.match(/[\d.]+/g)!.map(Number);
    return [m[0], m[1], m[2]];
  }
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** face brightness by its outward normal: light comes from the north-west */
function faceShade(nx: number, ny: number) {
  // +y faces (south, towards the viewer's left) are brighter than +x faces
  return 0.78 + 0.16 * ny - 0.06 * nx;
}

// ------------------------------------------------------------------ shapes
function poly(I: IsoCtx, pts: Pt[]) {
  const { ctx } = I;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** a vertical extrusion of a ground polygon (any winding) */
export function prism(I: IsoCtx, pts: Pt[], z0: number, z1: number, col: RGB, top: RGB | null = col, edge = true) {
  const { ctx } = I;
  // make the winding counter-clockwise in world space (y down → use signed area)
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const ring = area < 0 ? [...pts].reverse() : pts;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    // outward normal for a positive-area (clockwise on screen) ring
    const nx = b[1] - a[1];
    const ny = -(b[0] - a[0]);
    const len = Math.hypot(nx, ny) || 1;
    if (nx + ny <= 0) continue; // faces away from the camera
    ctx.fillStyle = rgb(col, faceShade(nx / len, ny / len));
    poly(I, [I.P(a[0], a[1], z0), I.P(b[0], b[1], z0), I.P(b[0], b[1], z1), I.P(a[0], a[1], z1)]);
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = rgb(col, 0.6, 0.35);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (top) {
    ctx.fillStyle = rgb(top, 1.04);
    poly(I, ring.map((p) => I.P(p[0], p[1], z1)));
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = rgb(top, 0.7, 0.4);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

export function box(I: IsoCtx, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, col: RGB, top: RGB | null = col, edge = true) {
  prism(I, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, col, top, edge);
}

/** an oriented box: centre, half length along `a`, half width */
export function obox(I: IsoCtx, cx: number, cy: number, a: number, hl: number, hw: number, z0: number, z1: number, col: RGB, top: RGB | null = col, edge = true) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pt = (u: number, v: number): Pt => [cx + c * u - s * v, cy + s * u + c * v];
  prism(I, [pt(-hl, -hw), pt(hl, -hw), pt(hl, hw), pt(-hl, hw)], z0, z1, col, top, edge);
}

export function cylinder(I: IsoCtx, cx: number, cy: number, r: number, z0: number, z1: number, col: RGB, top: RGB | null = col, sides = 14) {
  const pts: Pt[] = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  prism(I, pts, z0, z1, col, top, false);
}

/** a quad painted on a wall between two ground points */
export function wallQuad(I: IsoCtx, ax: number, ay: number, bx: number, by: number, z0: number, z1: number, fill: string) {
  I.ctx.fillStyle = fill;
  poly(I, [I.P(ax, ay, z0), I.P(bx, by, z0), I.P(bx, by, z1), I.P(ax, ay, z1)]);
  I.ctx.fill();
}

/** a hip roof over a rectangle */
export function hipRoof(I: IsoCtx, x0: number, y0: number, x1: number, y1: number, z: number, rise: number, col: RGB, over = 0.35) {
  x0 -= over;
  y0 -= over;
  x1 += over;
  y1 += over;
  const w = x1 - x0;
  const h = y1 - y0;
  const zt = z + rise;
  const { ctx } = I;
  let faces: { pts: Pt[]; f: number; order: number }[];
  if (w >= h) {
    const r0: Pt = [x0 + h / 2, (y0 + y1) / 2];
    const r1: Pt = [x1 - h / 2, (y0 + y1) / 2];
    faces = [
      { pts: [I.P(x0, y0, z), I.P(x1, y0, z), I.P(r1[0], r1[1], zt), I.P(r0[0], r0[1], zt)], f: 0.72, order: 0 }, // north
      { pts: [I.P(x0, y0, z), I.P(r0[0], r0[1], zt), I.P(x0, y1, z)], f: 0.8, order: 1 }, // west
      { pts: [I.P(x1, y0, z), I.P(x1, y1, z), I.P(r1[0], r1[1], zt)], f: 0.88, order: 2 }, // east
      { pts: [I.P(x0, y1, z), I.P(r0[0], r0[1], zt), I.P(r1[0], r1[1], zt), I.P(x1, y1, z)], f: 1.06, order: 3 }, // south
    ];
  } else {
    const r0: Pt = [(x0 + x1) / 2, y0 + w / 2];
    const r1: Pt = [(x0 + x1) / 2, y1 - w / 2];
    faces = [
      { pts: [I.P(x0, y0, z), I.P(r0[0], r0[1], zt), I.P(r1[0], r1[1], zt), I.P(x0, y1, z)], f: 0.8, order: 0 }, // west
      { pts: [I.P(x0, y0, z), I.P(x1, y0, z), I.P(r0[0], r0[1], zt)], f: 0.72, order: 1 }, // north
      { pts: [I.P(x0, y1, z), I.P(r1[0], r1[1], zt), I.P(x1, y1, z)], f: 1.06, order: 2 }, // south
      { pts: [I.P(x1, y0, z), I.P(x1, y1, z), I.P(r1[0], r1[1], zt), I.P(r0[0], r0[1], zt)], f: 0.9, order: 3 }, // east
    ];
  }
  for (const fc of faces) {
    ctx.fillStyle = rgb(col, fc.f);
    poly(I, fc.pts);
    ctx.fill();
    ctx.strokeStyle = rgb(col, 0.55, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // roof tile lines on the front (south) slope
  if (w >= h) {
    ctx.strokeStyle = rgb(col, 0.82, 0.5);
    ctx.lineWidth = 1;
    const rows = Math.max(2, Math.round(h / 1.4));
    for (let k = 1; k < rows / 2; k++) {
      const t = k / rows;
      const aa = I.P(x0 + t * h, y1 - t * h, z + rise * t * 2);
      const bb = I.P(x1 - t * h, y1 - t * h, z + rise * t * 2);
      ctx.beginPath();
      ctx.moveTo(aa[0], aa[1]);
      ctx.lineTo(bb[0], bb[1]);
      ctx.stroke();
    }
  }
}

/** a pyramid over a polygon to an apex */
export function pyramid(I: IsoCtx, pts: Pt[], z: number, apex: [number, number, number], col: RGB) {
  const { ctx } = I;
  const top = I.P(apex[0], apex[1], apex[2]);
  // back faces first
  const faces = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return { a, b, d: a[0] + a[1] + b[0] + b[1] };
  }).sort((p, q) => p.d - q.d);
  for (const { a, b } of faces) {
    const nx = b[1] - a[1];
    const ny = -(b[0] - a[0]);
    const len = Math.hypot(nx, ny) || 1;
    ctx.fillStyle = rgb(col, 0.8 + 0.2 * Math.abs((nx + ny) / len / 1.41));
    poly(I, [I.P(a[0], a[1], z), I.P(b[0], b[1], z), top]);
    ctx.fill();
    ctx.strokeStyle = rgb(col, 0.6, 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** a filled ellipse lying on a horizontal plane */
export function disc(I: IsoCtx, cx: number, cy: number, r: number, z: number, fill: string) {
  const pts: Pt[] = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    pts.push(I.P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  I.ctx.fillStyle = fill;
  poly(I, pts);
  I.ctx.fill();
}

/** a circle standing up in the vertical plane along direction (dx, dy) */
export function ring(I: IsoCtx, cx: number, cy: number, cz: number, dx: number, dy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  for (let k = 0; k <= 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    pts.push(I.P(cx + dx * Math.cos(a) * r, cy + dy * Math.cos(a) * r, cz + Math.sin(a) * r));
  }
  return pts;
}

function line(I: IsoCtx, pts: Pt[], w: number, col: string) {
  const { ctx } = I;
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1, w);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.stroke();
}

function dot(I: IsoCtx, p: Pt, r: number, fill: string) {
  I.ctx.fillStyle = fill;
  I.ctx.beginPath();
  I.ctx.arc(p[0], p[1], Math.max(0.8, r), 0, Math.PI * 2);
  I.ctx.fill();
}

// ------------------------------------------------------------------ houses
export interface HouseLook {
  wall: RGB;
  roof: RGB;
  storeys: number;
  door: string;
  shop?: { awning: RGB; awning2: RGB; name: string; open: boolean; waiting: boolean; icon: string };
  number?: number;
  litWindows: boolean;
  target?: boolean;
  time: number;
}

/** windows along a wall between two corners, on every storey */
function windowsOn(I: IsoCtx, ax: number, ay: number, bx: number, by: number, storeys: number, lit: boolean, skipAt: number | null, seed: number) {
  const L = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.floor(L / 2.6));
  const ux = (bx - ax) / L;
  const uy = (by - ay) / L;
  for (let s = 0; s < storeys; s++) {
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) * (L / n);
      if (s === 0 && skipAt !== null && Math.abs(c - skipAt) < 1.4) continue;
      const on = lit && hash(seed * 13 + s * 7 + k) < 0.6;
      const glass = on ? '#ffd98a' : I.night > 0.3 ? '#3a3f5a' : '#9fc4dd';
      const z0 = s * 3 + 1.0;
      wallQuad(I, ax + ux * (c - 0.55), ay + uy * (c - 0.55), ax + ux * (c + 0.55), ay + uy * (c + 0.55), z0, z0 + 1.2, 'rgba(255,255,255,0.75)');
      wallQuad(I, ax + ux * (c - 0.45), ay + uy * (c - 0.45), ax + ux * (c + 0.45), ay + uy * (c + 0.45), z0 + 0.1, z0 + 1.1, glass);
      // sill
      wallQuad(I, ax + ux * (c - 0.6), ay + uy * (c - 0.6), ax + ux * (c + 0.6), ay + uy * (c + 0.6), z0 - 0.12, z0, 'rgba(255,255,255,0.9)');
    }
  }
}

export function house(I: IsoCtx, b: { id: number; x: number; y: number; w: number; h: number; doorX: number; doorY: number; nx: number; ny: number }, look: HouseLook) {
  const { x, y, w, h } = b;
  const H = look.storeys * 3 + 0.4;
  const x1 = x + w;
  const y1 = y + h;
  // foundation, walls
  box(I, x, y, x1, y1, 0, 0.35, [150, 140, 140], null, false);
  box(I, x, y, x1, y1, 0.35, H, look.wall, null);
  // visible walls are the south (y1) and east (x1) ones
  const doorOnSouth = b.ny > 0;
  const doorOnEast = b.nx > 0;
  windowsOn(I, x, y1, x1, y1, look.storeys, look.litWindows, doorOnSouth ? b.doorX - x : null, b.id);
  windowsOn(I, x1, y1, x1, y, look.storeys, look.litWindows, doorOnEast ? y1 - b.doorY : null, b.id + 5);
  // the door, if it faces us
  if (doorOnSouth || doorOnEast) {
    const ux = doorOnSouth ? 1 : 0;
    const uy = doorOnSouth ? 0 : 1;
    const dx = b.doorX;
    const dy = b.doorY;
    wallQuad(I, dx - ux * 0.7, dy - uy * 0.7, dx + ux * 0.7, dy + uy * 0.7, 0.35, 2.4, 'rgba(255,255,255,0.85)');
    wallQuad(I, dx - ux * 0.55, dy - uy * 0.55, dx + ux * 0.55, dy + uy * 0.55, 0.35, 2.25, look.door);
    dot(I, I.P(dx + ux * 0.35, dy + uy * 0.35, 1.3), I.ppm * 0.07, '#f2c14e');
    // a lamp over the door at night
    if (I.night > 0.3) dot(I, I.P(dx, dy, 2.6), I.ppm * 0.14, '#fff1b8');
  }
  if (look.shop) {
    const s = look.shop;
    // shopfront: big windows and a striped awning on the street side
    const front: [number, number, number, number] | null = doorOnSouth ? [x, y1, x1, y1] : doorOnEast ? [x1, y1, x1, y] : null;
    if (front) {
      const [ax, ay, bx, by] = front;
      const L = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / L;
      const uy = (by - ay) / L;
      const nx = doorOnSouth ? 0 : 1;
      const ny = doorOnSouth ? 1 : 0;
      // awning stripes leaning out
      const stripes = Math.max(4, Math.round(L / 0.8));
      for (let k = 0; k < stripes; k++) {
        const c0 = (k / stripes) * L;
        const c1 = ((k + 1) / stripes) * L;
        I.ctx.fillStyle = rgb(k % 2 ? s.awning2 : s.awning, s.open ? 1 : 0.7);
        poly(I, [
          I.P(ax + ux * c0, ay + uy * c0, 3.0),
          I.P(ax + ux * c1, ay + uy * c1, 3.0),
          I.P(ax + ux * c1 + nx * 1.2, ay + uy * c1 + ny * 1.2, 2.5),
          I.P(ax + ux * c0 + nx * 1.2, ay + uy * c0 + ny * 1.2, 2.5),
        ]);
        I.ctx.fill();
      }
    }
  }
  // roof
  hipRoof(I, x, y, x1, y1, H, Math.min(w, h) * 0.32, look.roof);
  if (look.shop) {
    // the sign on the roof ridge, readable
    const s = look.shop;
    const p = I.P(x + w / 2, y + h / 2, H + Math.min(w, h) * 0.32 + 0.8);
    const { ctx } = I;
    const fs = Math.max(10, Math.round(I.ppm * 0.62));
    ctx.font = `700 ${fs}px Outfit, system-ui, sans-serif`;
    const tw = ctx.measureText(s.name).width + fs * 1.6;
    ctx.fillStyle = s.open ? 'rgba(255,250,240,0.96)' : 'rgba(200,190,200,0.9)';
    ctx.beginPath();
    ctx.roundRect(p[0] - tw / 2, p[1] - fs * 0.85, tw, fs * 1.7, fs * 0.5);
    ctx.fill();
    ctx.strokeStyle = rgb(s.awning, 1);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = s.open ? '#4a2d4a' : '#7a6a7a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${s.icon} ${s.name}${s.open ? '' : ' · closed'}`, p[0], p[1] + 1);
    if (s.waiting && s.open) {
      // an order is ready: a bobbing parcel bubble
      const bob = Math.sin(look.time * 4) * fs * 0.25;
      const q: Pt = [p[0], p[1] - fs * 1.9 + bob];
      ctx.fillStyle = '#fff1b8';
      ctx.beginPath();
      ctx.arc(q[0], q[1], fs * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${fs}px sans-serif`;
      ctx.fillText('📦', q[0], q[1] + 1);
    }
  } else if (look.number !== undefined) {
    // a little house number plate by the door
    const dx = b.doorX + b.nx * 0.05;
    const dy = b.doorY + b.ny * 0.05;
    if (b.nx > 0 || b.ny > 0) {
      const p = I.P(dx + (b.ny ? 1 : 0), dy + (b.nx ? -1 : 0), 2.2);
      const { ctx } = I;
      const fs = Math.max(8, Math.round(I.ppm * 0.42));
      ctx.font = `700 ${fs}px Outfit, system-ui, sans-serif`;
      ctx.fillStyle = look.target ? '#fff1b8' : 'rgba(255,250,240,0.9)';
      ctx.beginPath();
      ctx.roundRect(p[0] - fs * 0.9, p[1] - fs * 0.65, fs * 1.8, fs * 1.3, fs * 0.3);
      ctx.fill();
      ctx.fillStyle = '#4a2d4a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(look.number), p[0], p[1] + 1);
    }
  }
  if (look.target) {
    // a pulsing marker over the house waiting for a parcel
    const p = I.P(x + w / 2, y + h / 2, H + Math.min(w, h) * 0.32 + 1.6 + Math.sin(look.time * 4) * 0.3);
    const { ctx } = I;
    const s = Math.max(7, I.ppm * 0.5);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#4a2d4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1] + s);
    ctx.lineTo(p[0] - s * 0.7, p[1] - s * 0.2);
    ctx.lineTo(p[0] + s * 0.7, p[1] - s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ trees
export function tree(I: IsoCtx, t: { x: number; y: number; r: number; kind: number }, base: RGB, time: number) {
  const sway = Math.sin(time * 1.3 + t.x * 0.7) * 0.06;
  const trunkH = 1.4 + t.r * 0.5;
  const top = I.P(t.x + sway, t.y + sway, trunkH);
  line(I, [I.P(t.x, t.y, 0), top], I.ppm * 0.28, '#7a5a48');
  const { ctx } = I;
  if (t.kind === 1) {
    // pine: stacked cones
    for (let k = 0; k < 3; k++) {
      const z = trunkH * 0.6 + k * t.r * 0.8;
      const rr = t.r * (1.1 - k * 0.28);
      const c = I.P(t.x + sway * (k + 1), t.y + sway * (k + 1), z);
      const tip = I.P(t.x + sway * (k + 2), t.y + sway * (k + 2), z + t.r * 1.4);
      ctx.fillStyle = rgb(base, 0.82 + k * 0.1);
      ctx.beginPath();
      ctx.moveTo(c[0] - rr * I.ppm * 0.9, c[1]);
      ctx.lineTo(tip[0], tip[1]);
      ctx.lineTo(c[0] + rr * I.ppm * 0.9, c[1]);
      ctx.quadraticCurveTo(c[0], c[1] + rr * I.ppm * 0.35, c[0] - rr * I.ppm * 0.9, c[1]);
      ctx.fill();
    }
    return;
  }
  // round canopy: a few overlapping blobs, darker at the bottom
  const cz = trunkH + t.r * 0.7;
  const blobs: [number, number, number, number][] = [
    [-0.35, 0.2, -0.1, 0.72],
    [0.35, 0.15, 0.05, 0.75],
    [0, -0.1, 0.35, 0.8],
    [0, 0.3, 0.6, 0.6],
  ];
  for (const [ox, oy, oz, rr] of blobs) {
    const c = I.P(t.x + ox * t.r + sway, t.y + oy * t.r * 0.3 + sway, cz + oz * t.r);
    ctx.fillStyle = rgb(base, 0.85 + oz * 0.3);
    ctx.beginPath();
    ctx.arc(c[0], c[1], rr * t.r * I.ppm * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
  // highlight
  const hl = I.P(t.x - t.r * 0.25 + sway, t.y + sway, cz + t.r * 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(hl[0], hl[1], t.r * I.ppm * 0.35, 0, Math.PI * 2);
  ctx.fill();
  if (t.kind === 2) {
    // blossom dots
    for (let k = 0; k < 9; k++) {
      const p = I.P(t.x + (hash(k + t.x) - 0.5) * t.r * 1.4, t.y + (hash(k * 3 + t.y) - 0.5) * t.r * 0.5, cz + (hash(k * 7) - 0.3) * t.r);
      dot(I, p, I.ppm * 0.12, '#ffd1dc');
    }
  }
}

// ------------------------------------------------------------------ people
export interface PersonLook {
  shirt: string;
  hair: string;
  pants?: string;
  wave?: number;
}

/** a little 3D person standing at (x, y) facing `a`, walking with `phase` */
export function person(I: IsoCtx, x: number, y: number, a: number, phase: number, look: PersonLook, scale = 1) {
  const d: Pt = [Math.cos(a), Math.sin(a)];
  const s: Pt = [-d[1], d[0]];
  const sw = Math.sin(phase * 2) * 0.28 * scale;
  const k = scale;
  const hip = (side: number): [number, number, number] => [x + s[0] * 0.1 * side * k, y + s[1] * 0.1 * side * k, 0.85 * k];
  const foot = (side: number, swing: number): [number, number, number] => [x + s[0] * 0.12 * side * k + d[0] * swing, y + s[1] * 0.12 * side * k + d[1] * swing, 0.02];
  const legs = [
    { side: -1, swing: sw },
    { side: 1, swing: -sw },
  ].sort((p, q) => (s[0] + s[1]) * p.side - (s[0] + s[1]) * q.side);
  const pants = look.pants ?? '#5a5470';
  for (const l of legs) {
    const h = hip(l.side);
    const f = foot(l.side, l.swing);
    line(I, [I.P(h[0], h[1], h[2]), I.P(f[0], f[1], f[2])], I.ppm * 0.17 * k, pants);
  }
  // body
  const sh = I.P(x, y, 1.45 * k);
  const hp = I.P(x, y, 0.85 * k);
  line(I, [hp, sh], I.ppm * 0.4 * k, look.shirt);
  // arms
  const arm = (side: number, swing: number, up: number) => {
    const sp = I.P(x + s[0] * 0.2 * side * k, y + s[1] * 0.2 * side * k, 1.4 * k);
    const hd = I.P(x + s[0] * 0.24 * side * k + d[0] * swing, y + s[1] * 0.24 * side * k + d[1] * swing, (0.9 + up) * k);
    line(I, [sp, hd], I.ppm * 0.12 * k, look.shirt);
  };
  arm(-1, -sw * 0.6, 0);
  arm(1, sw * 0.6, look.wave ? 0.95 + Math.sin(look.wave * 10) * 0.12 : 0);
  // head
  const head = I.P(x, y, 1.68 * k);
  dot(I, head, I.ppm * 0.2 * k, '#f2c4a0');
  const hair = I.P(x - d[0] * 0.04, y - d[1] * 0.04, 1.76 * k);
  I.ctx.fillStyle = look.hair;
  I.ctx.beginPath();
  I.ctx.arc(hair[0], hair[1], I.ppm * 0.17 * k, Math.PI, Math.PI * 2);
  I.ctx.fill();
}

export function dog(I: IsoCtx, x: number, y: number, a: number, color: string, wag: number) {
  const c = hexRgb(color);
  obox(I, x, y, a, 0.32, 0.12, 0.18, 0.42, c, c, false);
  const hx = x + Math.cos(a) * 0.36;
  const hy = y + Math.sin(a) * 0.36;
  dot(I, I.P(hx, hy, 0.5), I.ppm * 0.13, color);
  const tx = x - Math.cos(a) * 0.32;
  const ty = y - Math.sin(a) * 0.32;
  line(I, [I.P(tx, ty, 0.42), I.P(tx - Math.cos(a) * 0.15, ty - Math.sin(a) * 0.15 + Math.sin(wag) * 0.1, 0.62)], I.ppm * 0.06, color);
}

// ------------------------------------------------------------------ bikes
export interface BikeLook {
  frame: string;
  shirt: string;
  pants: string;
  beanie: string;
  scarf: string;
  hair?: string;
  cargo: string[];
  helmet?: boolean;
  basket?: boolean;
}

/** a rider on a bike, properly in 3D so it turns with the heading */
export function cyclist(I: IsoCtx, x: number, y: number, heading: number, crank: number, lean: number, look: BikeLook, fallen = 0, fallSide = 1) {
  const d: Pt = [Math.cos(heading), Math.sin(heading)];
  const s0: Pt = [-d[1], d[0]];
  // lean the whole thing sideways; a fall lays it nearly flat
  const tilt = fallen > 0 ? fallSide * Math.min(1.35, fallen * 1.35) : lean * 0.35;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  // (u along the bike, v sideways, w up) → world
  const W = (u: number, v: number, w: number): Pt => {
    const vv = v * ct - w * st;
    const ww = v * st + w * ct;
    return I.P(x + d[0] * u + s0[0] * vv, y + d[1] * u + s0[1] * vv, Math.max(0, ww));
  };
  const near = s0[0] + s0[1] > 0 ? 1 : -1; // which side of the bike faces the camera
  const R = 0.34;
  const wheel = (u: number) => {
    const pts: Pt[] = [];
    for (let k = 0; k <= 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      pts.push(W(u + Math.cos(a) * R, 0, R + Math.sin(a) * R));
    }
    line(I, pts, I.ppm * 0.09, '#2a2233');
    dot(I, W(u, 0, R), I.ppm * 0.05, '#b9b0c6');
  };
  const bb = W(-0.05, 0, 0.34);
  const seat = W(-0.24, 0, 0.98);
  const bars = W(0.42, 0, 1.06);
  const pedal = (side: number, ph: number) => W(-0.05 + Math.cos(ph) * 0.16, side * 0.12, 0.34 + Math.sin(ph) * 0.16);
  const hip = W(-0.22, 0, 1.06);
  const shoulder = W(0.08, 0, 1.55);
  const headP = W(0.14, 0, 1.78);
  const knee = (side: number, ph: number) => {
    const p = pedal(side, ph);
    const hipS = W(-0.22, side * 0.1, 1.04);
    return [hipS, W(0.12, side * 0.13, 0.78 + Math.sin(ph) * 0.08), p] as Pt[];
  };
  const legCol = look.pants;
  // far leg and arm first
  line(I, knee(-near, crank + Math.PI), I.ppm * 0.16, legCol);
  line(I, [W(0.06, -near * 0.17, 1.5), W(0.28, -near * 0.2, 1.22), W(0.42, -near * 0.24, 1.06)], I.ppm * 0.11, look.shirt);
  // bike
  wheel(-0.56);
  wheel(0.56);
  const frame = look.frame;
  line(I, [W(-0.56, 0, R), bb, W(0.38, 0, 0.9)], I.ppm * 0.09, frame);
  line(I, [W(-0.56, 0, R), W(-0.22, 0, 0.9), W(0.38, 0, 0.92)], I.ppm * 0.09, frame);
  line(I, [W(-0.22, 0, 0.9), bb], I.ppm * 0.09, frame);
  line(I, [W(0.38, 0, 0.92), W(0.56, 0, R)], I.ppm * 0.08, frame);
  line(I, [W(0.38, 0, 0.92), bars], I.ppm * 0.07, '#4b4a5a');
  line(I, [W(0.42, -0.24, 1.06), W(0.42, 0.24, 1.06)], I.ppm * 0.07, '#4b4a5a');
  line(I, [W(-0.3, 0, 1.0), W(-0.16, 0, 1.0)], I.ppm * 0.12, '#3a2a40');
  void seat;
  // rear rack with the parcels, front basket
  if (look.cargo.length) {
    look.cargo.slice(0, 4).forEach((c, i) => {
      const u = -0.5;
      const z = 0.95 + i * 0.22;
      const col = hexRgb(c);
      const p0 = W(u - 0.18, -0.17, z);
      const p1 = W(u + 0.18, -0.17, z);
      const p2 = W(u + 0.18, 0.17, z);
      const p3 = W(u - 0.18, 0.17, z);
      const q0 = W(u - 0.18, -0.17, z + 0.2);
      const q1 = W(u + 0.18, -0.17, z + 0.2);
      const q2 = W(u + 0.18, 0.17, z + 0.2);
      const q3 = W(u - 0.18, 0.17, z + 0.2);
      I.ctx.fillStyle = rgb(col, 0.8);
      poly(I, [p0, p1, q1, q0]);
      I.ctx.fill();
      I.ctx.fillStyle = rgb(col, 0.9);
      poly(I, [p1, p2, q2, q1]);
      I.ctx.fill();
      poly(I, [p2, p3, q3, q2]);
      I.ctx.fill();
      I.ctx.fillStyle = rgb(col, 1.08);
      poly(I, [q0, q1, q2, q3]);
      I.ctx.fill();
    });
  }
  if (look.basket) {
    I.ctx.fillStyle = '#c8935d';
    poly(I, [W(0.52, -0.16, 0.95), W(0.78, -0.16, 0.95), W(0.78, 0.16, 0.95), W(0.52, 0.16, 0.95)]);
    I.ctx.fill();
  }
  // torso, scarf
  line(I, [hip, shoulder], I.ppm * 0.36, look.shirt);
  const flap = Math.sin(crank * 2.3) * 0.05;
  line(I, [W(0.1, 0, 1.6), W(-0.25, 0.05 + flap, 1.62), W(-0.5, 0.08 - flap, 1.55)], I.ppm * 0.13, look.scarf);
  // near leg and arm
  line(I, knee(near, crank), I.ppm * 0.17, legCol);
  line(I, [pedal(near, crank), pedal(near, crank)], I.ppm * 0.12, '#3a2a40');
  line(I, [W(0.06, near * 0.17, 1.5), W(0.28, near * 0.2, 1.22), W(0.42, near * 0.24, 1.06)], I.ppm * 0.12, look.shirt);
  // head and hat
  dot(I, headP, I.ppm * 0.21, '#f2c4a0');
  const hat = W(0.11, 0, 1.86);
  I.ctx.fillStyle = look.helmet ? '#2f3540' : look.beanie;
  I.ctx.beginPath();
  I.ctx.arc(hat[0], hat[1], I.ppm * 0.2, Math.PI * 0.95, Math.PI * 2.05);
  I.ctx.fill();
  if (!look.helmet) dot(I, W(0.06, 0, 2.06), I.ppm * 0.08, look.beanie);
}

// ------------------------------------------------------------------ vehicles
export function car(I: IsoCtx, x: number, y: number, a: number, half: number, width: number, color: string, lights: boolean, braking: boolean) {
  const col = hexRgb(color);
  const hw = width / 2;
  // wheels / skirt
  obox(I, x, y, a, half * 0.96, hw * 0.96, 0.08, 0.35, [40, 36, 48], null, false);
  obox(I, x, y, a, half, hw, 0.3, 0.95, col, col);
  // the cabin, set a little back
  const cx = x - Math.cos(a) * half * 0.12;
  const cy = y - Math.sin(a) * half * 0.12;
  obox(I, cx, cy, a, half * 0.52, hw * 0.86, 0.95, 1.45, [110, 140, 170], col);
  lamps(I, x, y, a, half, hw, 0.7, lights, braking);
}

function lamps(I: IsoCtx, x: number, y: number, a: number, half: number, hw: number, z: number, lights: boolean, braking: boolean) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (const side of [-1, 1]) {
    const fx = x + c * half - s * hw * 0.7 * side;
    const fy = y + s * half + c * hw * 0.7 * side;
    dot(I, I.P(fx, fy, z), I.ppm * 0.1, lights ? '#fff6d0' : 'rgba(255,250,230,0.9)');
    const bx = x - c * half - s * hw * 0.7 * side;
    const by = y - s * half + c * hw * 0.7 * side;
    dot(I, I.P(bx, by, z), I.ppm * 0.09, braking ? '#ff4b4b' : 'rgba(200,60,60,0.85)');
  }
}

export function van(I: IsoCtx, x: number, y: number, a: number, half: number, width: number, color: string, lights: boolean, braking: boolean) {
  const col = hexRgb(color);
  const hw = width / 2;
  obox(I, x, y, a, half * 0.96, hw * 0.96, 0.08, 0.35, [40, 36, 48], null, false);
  // cargo box at the back, lower cab at the front
  const c = Math.cos(a);
  const s = Math.sin(a);
  obox(I, x - c * half * 0.25, y - s * half * 0.25, a, half * 0.75, hw, 0.3, 2.1, col, col);
  obox(I, x + c * half * 0.72, y + s * half * 0.72, a, half * 0.28, hw, 0.3, 1.4, col, col);
  obox(I, x + c * half * 0.78, y + s * half * 0.78, a, half * 0.16, hw * 0.85, 1.05, 1.38, [110, 140, 170], null, false);
  lamps(I, x, y, a, half, hw, 0.7, lights, braking);
}

export function bus(I: IsoCtx, x: number, y: number, a: number, half: number, width: number, route: string, lights: boolean, braking: boolean) {
  const hw = width / 2;
  const red: RGB = [216, 38, 46];
  obox(I, x, y, a, half * 0.97, hw * 0.97, 0.1, 0.45, [40, 36, 48], null, false);
  obox(I, x, y, a, half, hw, 0.4, 4.3, red, [200, 30, 38]);
  // window bands on both decks, painted on the visible sides
  const c = Math.cos(a);
  const s = Math.sin(a);
  const corners = (hl: number, hwid: number): Pt[] => [
    [x + c * -hl - s * -hwid, y + s * -hl + c * -hwid],
    [x + c * hl - s * -hwid, y + s * hl + c * -hwid],
    [x + c * hl - s * hwid, y + s * hl + c * hwid],
    [x + c * -hl - s * hwid, y + s * -hl + c * hwid],
  ];
  const cs = corners(half + 0.01, hw + 0.01);
  const glass = lights ? '#ffe2a0' : '#3c4658';
  for (let i = 0; i < 4; i++) {
    const p = cs[i];
    const q = cs[(i + 1) % 4];
    const nx = q[1] - p[1];
    const ny = -(q[0] - p[0]);
    // corners are clockwise in world space (y down) → this normal points outwards
    if (nx + ny <= 0) continue;
    for (const [z0, z1] of [[1.5, 2.4], [2.95, 3.9]]) {
      wallQuad(I, p[0] + (q[0] - p[0]) * 0.04, p[1] + (q[1] - p[1]) * 0.04, p[0] + (q[0] - p[0]) * 0.96, p[1] + (q[1] - p[1]) * 0.96, z0, z1, glass);
    }
    // pillars between the windows
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.round(L / 1.3));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const mx = p[0] + (q[0] - p[0]) * t;
      const my = p[1] + (q[1] - p[1]) * t;
      const ux = (q[0] - p[0]) / L;
      const uy = (q[1] - p[1]) / L;
      wallQuad(I, mx - ux * 0.07, my - uy * 0.07, mx + ux * 0.07, my + uy * 0.07, 1.5, 3.9, 'rgb(216,38,46)');
    }
  }
  // destination blind at the front and the route roundel on the roof
  const fx = x + c * (half + 0.02);
  const fy = y + s * (half + 0.02);
  wallQuad(I, fx - s * hw * 0.6, fy + c * hw * 0.6, fx + s * hw * 0.6, fy - c * hw * 0.6, 3.95, 4.2, '#1e1b24');
  const roof = I.P(x, y, 4.3);
  const { ctx } = I;
  const fs = Math.max(9, Math.round(I.ppm * 0.7));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(roof[0] - fs * 1.1, roof[1] - fs * 0.7, fs * 2.2, fs * 1.4, fs * 0.4);
  ctx.fill();
  ctx.fillStyle = '#c81d26';
  ctx.font = `800 ${fs}px Outfit, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(route, roof[0], roof[1] + 1);
  lamps(I, x, y, a, half, hw, 0.8, lights, braking);
}

export function cab(I: IsoCtx, x: number, y: number, a: number, half: number, width: number, lights: boolean, braking: boolean, free: boolean) {
  const hw = width / 2;
  const black: RGB = [32, 32, 40];
  obox(I, x, y, a, half * 0.95, hw * 0.95, 0.08, 0.35, [20, 18, 24], null, false);
  obox(I, x, y, a, half, hw, 0.3, 0.95, black, [44, 44, 54]);
  const c = Math.cos(a);
  const s = Math.sin(a);
  obox(I, x - c * half * 0.15, y - s * half * 0.15, a, half * 0.55, hw * 0.9, 0.95, 1.75, [70, 84, 104], [30, 30, 38]);
  // TAXI sign
  obox(I, x + c * half * 0.25, y + s * half * 0.25, a, 0.18, 0.35, 1.75, 1.95, free ? [255, 205, 60] : [110, 100, 80], free ? [255, 220, 90] : [120, 110, 90], false);
  // chrome grille
  const fx = x + c * (half + 0.01);
  const fy = y + s * (half + 0.01);
  wallQuad(I, fx - s * hw * 0.35, fy + c * hw * 0.35, fx + s * hw * 0.35, fy - c * hw * 0.35, 0.4, 0.8, '#c9cfd6');
  lamps(I, x, y, a, half, hw, 0.65, lights, braking);
}

// ------------------------------------------------------------------ street furniture
export function lampPost(I: IsoCtx, x: number, y: number, night: number) {
  line(I, [I.P(x, y, 0), I.P(x, y, 3.4)], I.ppm * 0.12, '#4a4552');
  line(I, [I.P(x, y, 3.4), I.P(x + 0.35, y + 0.35, 3.5)], I.ppm * 0.08, '#4a4552');
  const head = I.P(x + 0.4, y + 0.4, 3.35);
  dot(I, head, I.ppm * 0.2, night > 0.05 ? `rgba(255,236,180,${0.6 + night * 0.4})` : '#d8d2c4');
}

export function trafficLight(I: IsoCtx, x: number, y: number, lit: 'green' | 'yellow' | 'red') {
  line(I, [I.P(x, y, 0), I.P(x, y, 2.4)], I.ppm * 0.1, '#3a3640');
  const top = I.P(x, y, 2.95);
  const { ctx } = I;
  const w = I.ppm * 0.36;
  const h = I.ppm * 1.0;
  ctx.fillStyle = '#2a2630';
  ctx.beginPath();
  ctx.roundRect(top[0] - w / 2, top[1] - h / 2, w, h, w * 0.3);
  ctx.fill();
  const cols = { red: '#ff4b4b', yellow: '#ffc93f', green: '#3fdc7a' };
  (['red', 'yellow', 'green'] as const).forEach((c, i) => {
    dot(I, [top[0], top[1] - h * 0.3 + i * h * 0.3], w * 0.32, lit === c ? cols[c] : 'rgba(255,255,255,0.12)');
  });
}

export function prop(I: IsoCtx, p: { kind: string; x: number; y: number; r: number; angle: number; len?: number; color?: string }, time: number) {
  const { x, y } = p;
  switch (p.kind) {
    case 'bin':
      box(I, x - 0.28, y - 0.28, x + 0.28, y + 0.28, 0, 0.95, [62, 110, 84], [48, 90, 66]);
      return true;
    case 'phonebox':
      box(I, x - 0.55, y - 0.55, x + 0.55, y + 0.55, 0, 2.4, [200, 32, 46], [220, 50, 60]);
      for (const [ax, ay, bx, by] of [[x - 0.45, y + 0.56, x + 0.45, y + 0.56], [x + 0.56, y + 0.45, x + 0.56, y - 0.45]]) {
        for (let r = 0; r < 3; r++) wallQuad(I, ax + (bx - ax) * 0.12, ay + (by - ay) * 0.12, bx - (bx - ax) * 0.12, by - (by - ay) * 0.12, 0.8 + r * 0.45, 1.15 + r * 0.45, I.night > 0.3 ? '#ffe7a0' : '#bcd6e6');
        wallQuad(I, ax + (bx - ax) * 0.15, ay + (by - ay) * 0.15, bx - (bx - ax) * 0.15, by - (by - ay) * 0.15, 2.05, 2.25, '#f6f1e4');
      }
      return true;
    case 'postbox':
      cylinder(I, x, y, 0.3, 0, 1.15, [180, 28, 38], [40, 36, 40]);
      return true;
    case 'pcar':
      car(I, x, y, p.angle, (p.len ?? 2) + 0.1, 1.8, p.color ?? '#8fa3c8', false, false);
      return true;
    case 'barrier':
    case 'roadblock': {
      const L = p.len ?? 1.2;
      obox(I, x, y, p.angle, L, 0.12, 0.45, 0.85, [230, 70, 70], [245, 245, 240]);
      line(I, [I.P(x - Math.cos(p.angle) * L * 0.8, y - Math.sin(p.angle) * L * 0.8, 0), I.P(x - Math.cos(p.angle) * L * 0.8, y - Math.sin(p.angle) * L * 0.8, 0.5)], I.ppm * 0.08, '#d8d2c4');
      line(I, [I.P(x + Math.cos(p.angle) * L * 0.8, y + Math.sin(p.angle) * L * 0.8, 0), I.P(x + Math.cos(p.angle) * L * 0.8, y + Math.sin(p.angle) * L * 0.8, 0.5)], I.ppm * 0.08, '#d8d2c4');
      return true;
    }
    case 'cone': {
      const base = I.P(x, y, 0);
      const tip = I.P(x, y, 0.75);
      const { ctx } = I;
      ctx.fillStyle = '#f08a3c';
      ctx.beginPath();
      ctx.moveTo(base[0] - I.ppm * 0.25, base[1]);
      ctx.lineTo(tip[0], tip[1]);
      ctx.lineTo(base[0] + I.ppm * 0.25, base[1]);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(base[0] - I.ppm * 0.13, (base[1] + tip[1]) / 2 - 1, I.ppm * 0.26, Math.max(2, I.ppm * 0.08));
      return true;
    }
    case 'noEntry':
    case 'workSign': {
      line(I, [I.P(x, y, 0), I.P(x, y, 1.7)], I.ppm * 0.07, '#8a8494');
      const c = I.P(x, y, 1.9);
      const { ctx } = I;
      if (p.kind === 'noEntry') {
        dot(I, c, I.ppm * 0.38, '#d8262e');
        ctx.fillStyle = '#fff';
        ctx.fillRect(c[0] - I.ppm * 0.24, c[1] - I.ppm * 0.06, I.ppm * 0.48, I.ppm * 0.12);
      } else {
        ctx.fillStyle = '#ffd23f';
        ctx.strokeStyle = '#d8262e';
        ctx.lineWidth = Math.max(1.5, I.ppm * 0.08);
        ctx.beginPath();
        ctx.moveTo(c[0], c[1] - I.ppm * 0.42);
        ctx.lineTo(c[0] + I.ppm * 0.4, c[1] + I.ppm * 0.28);
        ctx.lineTo(c[0] - I.ppm * 0.4, c[1] + I.ppm * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return true;
    }
    case 'bale':
      cylinder(I, x, y, Math.max(0.5, p.r), 0, 1.0, [226, 192, 110], [240, 212, 140]);
      return true;
    case 'umbrella': {
      line(I, [I.P(x, y, 0), I.P(x, y, 2.1)], I.ppm * 0.06, '#8a8494');
      disc(I, x, y, 1.3, 2.1, '#e4677b');
      disc(I, x, y, 0.6, 2.25, '#f6f1e4');
      return true;
    }
    case 'bench': {
      const a = p.angle + Math.PI / 2;
      obox(I, x, y, a, 0.9, 0.28, 0.4, 0.5, [155, 107, 79]);
      const bx = x - Math.cos(p.angle + Math.PI) * 0.22;
      const by = y - Math.sin(p.angle + Math.PI) * 0.22;
      obox(I, bx, by, a, 0.9, 0.05, 0.5, 1.0, [140, 96, 70]);
      return true;
    }
    case 'fountain': {
      cylinder(I, x, y, p.r, 0, 0.55, [200, 190, 180], [140, 190, 210], 20);
      cylinder(I, x, y, 0.35, 0.55, 1.6, [215, 205, 195]);
      const jet = Math.sin(time * 6) * 0.1;
      disc(I, x, y, 0.55, 1.65 + jet, 'rgba(220,240,255,0.85)');
      return true;
    }
    default:
      return false;
  }
}

// ------------------------------------------------------------------ sort
export function sortDrawables(list: Drawable[]) {
  list.sort((a, b) => {
    const aBehind = a.x1 <= b.x0 + 0.01 || a.y1 <= b.y0 + 0.01;
    const bBehind = b.x1 <= a.x0 + 0.01 || b.y1 <= a.y0 + 0.01;
    if (aBehind && !bBehind) return -1;
    if (bBehind && !aBehind) return 1;
    return a.x0 + a.x1 + a.y0 + a.y1 - (b.x0 + b.x1 + b.y0 + b.y1);
  });
}
