import type { Bridge, Landmark } from '../game/map';
import type { RGB } from '../game/math';
import { box, cylinder, disc, hipRoof, prism, pyramid, rgb, ring, wallQuad, type IsoCtx, type Pt } from './iso';

/**
 * The famous sights as isometric volumes. The flat top-down drawing is still
 * painted on the ground underneath, so squares, lawns and the little details
 * stay; these add the walls, towers, domes and the turning Eye.
 */

const STONE: RGB = [233, 214, 173];
const STONE_D: RGB = [205, 180, 135];
const LEAD: RGB = [142, 154, 166];
const SLATE: RGB = [89, 96, 109];
const GOLD = '#f2c14e';

export function landmarkTop(l: Landmark): number {
  switch (l.def.kind) {
    case 'bigben': return 26;
    case 'shard': return 34;
    case 'gherkin': return 22;
    case 'stpauls': return 24;
    case 'tate': return 20;
    case 'eye': return 26;
    case 'parliament': return 16;
    case 'abbey': return 16;
    case 'trafalgar': return 15;
    case 'tower': return 12;
    case 'globe': return 7;
    case 'belfast': return 8;
    default: return 6;
  }
}

function pin(I: IsoCtx, x: number, y: number, z: number, h: number) {
  const s = 0.35;
  box(I, x - s, y - s, x + s, y + s, z, z + h * 0.6, STONE_D, null, false);
  pyramid(I, [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]], z + h * 0.6, [x, y, z + h], STONE);
}

function clockFace(I: IsoCtx, cx: number, cy: number, cz: number, dx: number, dy: number, r: number, hour: number) {
  const { ctx } = I;
  const rim = ring(I, cx, cy, cz, dx, dy, r * 1.15);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  rim.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.fill();
  const face = ring(I, cx, cy, cz, dx, dy, r);
  ctx.fillStyle = I.night > 0.25 ? '#fff2c0' : '#fbf6ea';
  ctx.beginPath();
  face.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.fill();
  // hands: angles measured clockwise from 12 as seen from outside the wall
  const hand = (a: number, len: number, w: number) => {
    const u = Math.sin(a) * len;
    const v = Math.cos(a) * len;
    const c = I.P(cx, cy, cz);
    const e = I.P(cx + dx * u, cy + dy * u, cz + v);
    ctx.strokeStyle = '#2a2430';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(e[0], e[1]);
    ctx.stroke();
  };
  hand(((hour % 12) / 12) * Math.PI * 2, r * 0.55, Math.max(1.5, I.ppm * 0.14));
  hand((hour % 1) * Math.PI * 2, r * 0.85, Math.max(1, I.ppm * 0.09));
}

export function drawLandmarkIso(I: IsoCtx, l: Landmark, time: number, hour: number) {
  const { x, y, w, h } = l;
  const x1 = x + w;
  const y1 = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (l.def.kind) {
    case 'bigben': {
      box(I, x, y, x1, y1, 0, 15, STONE, null);
      // vertical gothic ribs on the visible faces
      for (let k = 1; k < 5; k++) {
        const t = k / 5;
        wallQuad(I, x + w * t - 0.15, y1 + 0.01, x + w * t + 0.15, y1 + 0.01, 1, 14.5, 'rgba(150,120,80,0.35)');
        wallQuad(I, x1 + 0.01, y + h * t - 0.15, x1 + 0.01, y + h * t + 0.15, 1, 14.5, 'rgba(150,120,80,0.3)');
      }
      // the clock stage, a touch wider
      box(I, x - 0.4, y - 0.4, x1 + 0.4, y1 + 0.4, 15, 19.5, STONE_D, STONE);
      clockFace(I, cx, y1 + 0.42, 17.3, 1, 0, Math.min(w, h) * 0.3, hour);
      clockFace(I, x1 + 0.42, cy, 17.3, 0, -1, Math.min(w, h) * 0.3, hour);
      // belfry and the spire
      const m = w * 0.14;
      box(I, x + m, y + m, x1 - m, y1 - m, 19.5, 21.5, STONE, null);
      pyramid(I, [[x + m, y + m], [x1 - m, y + m], [x1 - m, y1 - m], [x + m, y1 - m]], 21.5, [cx, cy, 26], SLATE);
      for (const [px, py] of [[x, y], [x1, y], [x1, y1], [x, y1]]) pin(I, px, py, 19.5, 3);
      const tip = I.P(cx, cy, 26.4);
      I.ctx.fillStyle = GOLD;
      I.ctx.beginPath();
      I.ctx.arc(tip[0], tip[1], Math.max(2, I.ppm * 0.25), 0, Math.PI * 2);
      I.ctx.fill();
      break;
    }
    case 'parliament': {
      box(I, x, y, x1, y1, 0, 9, STONE, null);
      // tall windows
      for (let k = 0; k < Math.floor(w / 2.2); k++) {
        const u = x + 1 + k * 2.2;
        wallQuad(I, u, y1 + 0.01, u + 0.8, y1 + 0.01, 2, 7, I.night > 0.3 ? 'rgba(255,214,140,0.8)' : 'rgba(120,110,100,0.45)');
      }
      hipRoof(I, x, y, x1, y1, 9, Math.min(w, h) * 0.25, LEAD, 0.1);
      for (let k = 0; k <= Math.floor(w / 3.5); k++) {
        const u = x + 0.5 + (k * (w - 1)) / Math.floor(w / 3.5);
        pin(I, u, y1 - 0.3, 9, 2.4);
      }
      // Victoria Tower at the west end
      const t = Math.min(h, 9);
      const tx = x - 0.5;
      const ty = cy - t / 2;
      box(I, tx, ty, tx + t, ty + t, 0, 14, STONE_D, null);
      pyramid(I, [[tx, ty], [tx + t, ty], [tx + t, ty + t], [tx, ty + t]], 14, [tx + t / 2, ty + t / 2, 16], LEAD);
      for (const [px, py] of [[tx, ty], [tx + t, ty], [tx + t, ty + t], [tx, ty + t]]) pin(I, px, py, 14, 2.4);
      // the flag
      const pole = I.P(tx + t / 2, ty + t / 2, 16);
      const topP = I.P(tx + t / 2, ty + t / 2, 19);
      I.ctx.strokeStyle = '#4a4552';
      I.ctx.lineWidth = 1.5;
      I.ctx.beginPath();
      I.ctx.moveTo(pole[0], pole[1]);
      I.ctx.lineTo(topP[0], topP[1]);
      I.ctx.stroke();
      const wave = Math.sin(time * 4) * 2;
      I.ctx.fillStyle = '#c8102e';
      I.ctx.fillRect(topP[0], topP[1], I.ppm * 1.6, I.ppm * 0.9 + wave * 0.2);
      I.ctx.fillStyle = '#fff';
      I.ctx.fillRect(topP[0], topP[1] + I.ppm * 0.35, I.ppm * 1.6, I.ppm * 0.2);
      break;
    }
    case 'abbey':
    case 'stpauls': {
      const nave = { x0: x, y0: y + h * 0.3, x1: x1, y1: y + h * 0.7 };
      const tr = { x0: x + w * 0.56, y0: y, x1: x + w * 0.76, y1: y1 };
      const wall = l.def.kind === 'abbey' ? STONE : ([221, 210, 187] as RGB);
      box(I, tr.x0, tr.y0, tr.x1, tr.y1, 0, 10, wall, null);
      hipRoof(I, tr.x0, tr.y0, tr.x1, tr.y1, 10, (tr.x1 - tr.x0) * 0.45, l.def.kind === 'abbey' ? LEAD : [160, 175, 165], 0.1);
      box(I, nave.x0, nave.y0, nave.x1, nave.y1, 0, 10, wall, null);
      hipRoof(I, nave.x0, nave.y0, nave.x1, nave.y1, 10, (nave.y1 - nave.y0) * 0.45, l.def.kind === 'abbey' ? LEAD : [160, 175, 165], 0.1);
      // pointed windows along the nave
      for (let k = 0; k < Math.floor(w / 3); k++) {
        const u = x + 1.2 + k * 3;
        if (u > tr.x0 - 1 && u < tr.x1 + 0.5) continue;
        wallQuad(I, u, nave.y1 + 0.01, u + 1, nave.y1 + 0.01, 2.5, 8, I.night > 0.3 ? 'rgba(255,214,140,0.85)' : 'rgba(110,90,120,0.55)');
      }
      // the two west towers
      const s = (nave.y1 - nave.y0) * 0.42;
      for (const ty of [nave.y0 - s * 0.15, nave.y1 - s * 0.85]) {
        box(I, x - 0.6, ty, x - 0.6 + s, ty + s, 0, l.def.kind === 'abbey' ? 17 : 15, STONE_D, null);
        if (l.def.kind === 'abbey') {
          for (const [px, py] of [[x - 0.6, ty], [x - 0.6 + s, ty], [x - 0.6 + s, ty + s], [x - 0.6, ty + s]]) pin(I, px, py, 17, 2.2);
        } else {
          cylinder(I, x - 0.6 + s / 2, ty + s / 2, s * 0.32, 15, 17, [205, 200, 185]);
          pyramid(I, polyCircle(x - 0.6 + s / 2, ty + s / 2, s * 0.32, 10), 17, [x - 0.6 + s / 2, ty + s / 2, 19], [143, 165, 154]);
        }
      }
      if (l.def.kind === 'stpauls') {
        // the great dome on a drum
        const dcx = x + w * 0.66;
        const dcy = cy;
        const R = h * 0.3;
        cylinder(I, dcx, dcy, R * 1.05, 10, 14, [221, 210, 187], null, 24);
        // columns on the drum
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          const px = dcx + Math.cos(a) * R * 1.06;
          const py = dcy + Math.sin(a) * R * 1.06;
          if (Math.cos(a) + Math.sin(a) < 0) continue;
          wallQuad(I, px - 0.15, py - 0.15, px + 0.15, py + 0.15, 10.2, 13.8, 'rgba(255,255,255,0.6)');
        }
        dome(I, dcx, dcy, 14, R, R * 0.95, [143, 165, 154]);
        cylinder(I, dcx, dcy, R * 0.18, 14 + R * 0.95, 17 + R * 0.95, [221, 210, 187], null, 10);
        const top = I.P(dcx, dcy, 18.2 + R * 0.95);
        I.ctx.fillStyle = GOLD;
        I.ctx.beginPath();
        I.ctx.arc(top[0], top[1], Math.max(2.5, I.ppm * 0.35), 0, Math.PI * 2);
        I.ctx.fill();
      } else {
        // lantern over the crossing
        box(I, tr.x0 + 0.5, nave.y0 + 0.5, tr.x1 - 0.5, nave.y1 - 0.5, 10, 14, STONE_D, STONE);
      }
      break;
    }
    case 'trafalgar': {
      // the National Gallery along the top, with its dome
      const gx0 = x + w * 0.1;
      const gx1 = x + w * 0.9;
      const gy1 = y + h * 0.22;
      box(I, gx0, y, gx1, gy1, 0, 8, STONE, null);
      for (let k = 0; k < 8; k++) {
        const u = x + w * 0.42 + k * (w * 0.16) / 7;
        wallQuad(I, u - 0.15, gy1 + 0.6, u + 0.15, gy1 + 0.6, 0.5, 6.5, 'rgba(255,255,255,0.85)');
      }
      box(I, x + w * 0.42, gy1, x + w * 0.58, gy1 + 0.7, 6.5, 7.5, STONE_D, STONE);
      hipRoof(I, gx0, y, gx1, gy1, 8, 1.2, LEAD, 0.1);
      dome(I, x + w * 0.5, y + h * 0.1, 9, h * 0.07, 3, [127, 140, 153]);
      // Nelson's Column
      const ncx = cx;
      const ncy = y + h * 0.58;
      box(I, ncx - 2.2, ncy - 2.2, ncx + 2.2, ncy + 2.2, 0, 2.5, STONE_D, STONE);
      cylinder(I, ncx, ncy, 0.8, 2.5, 13.5, [220, 210, 195], null, 10);
      cylinder(I, ncx, ncy, 1.1, 13.5, 14.2, [190, 175, 150], [190, 175, 150], 10);
      const nel = I.P(ncx, ncy, 15);
      I.ctx.fillStyle = '#5b5560';
      I.ctx.beginPath();
      I.ctx.ellipse(nel[0], nel[1], I.ppm * 0.3, I.ppm * 0.6, 0, 0, Math.PI * 2);
      I.ctx.fill();
      for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(I, ncx + dx - 0.9, ncy + dy - 0.5, ncx + dx + 0.9, ncy + dy + 0.5, 0, 1.2, [74, 69, 80]);
      break;
    }
    case 'eye': {
      // the wheel stands in the vertical plane along the river, turning slowly
      const R = Math.min(w, h * 1.6) * 0.45;
      const hubX = cx;
      const hubY = y1 - 2;
      const hubZ = R + 1.2;
      const { ctx } = I;
      // A-frame legs on the far and near side
      for (const side of [-1, 1]) {
        const lp = I.P(hubX - R * 0.35, hubY + side * 1.2, 0);
        const rp = I.P(hubX + R * 0.35, hubY + side * 1.2, 0);
        const hp = I.P(hubX, hubY, hubZ);
        ctx.strokeStyle = '#e8eef3';
        ctx.lineWidth = Math.max(2, I.ppm * 0.35);
        ctx.beginPath();
        ctx.moveTo(lp[0], lp[1]);
        ctx.lineTo(hp[0], hp[1]);
        ctx.lineTo(rp[0], rp[1]);
        ctx.stroke();
      }
      const rot = time * 0.05;
      const rim = ring(I, hubX, hubY, hubZ, 1, 0, R);
      ctx.strokeStyle = I.night > 0.3 ? 'rgba(140,200,255,0.95)' : 'rgba(235,242,248,0.95)';
      ctx.lineWidth = Math.max(2, I.ppm * 0.22);
      ctx.beginPath();
      rim.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
      ctx.lineWidth = Math.max(1, I.ppm * 0.06);
      const hub = I.P(hubX, hubY, hubZ);
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = rot + (k / 16) * Math.PI * 2;
        const e = I.P(hubX + Math.cos(a) * R, hubY, hubZ + Math.sin(a) * R);
        ctx.moveTo(hub[0], hub[1]);
        ctx.lineTo(e[0], e[1]);
      }
      ctx.stroke();
      // 32 capsules
      for (let k = 0; k < 32; k++) {
        const a = rot + (k / 32) * Math.PI * 2;
        const c = I.P(hubX + Math.cos(a) * R * 1.03, hubY, hubZ + Math.sin(a) * R * 1.03);
        ctx.fillStyle = I.night > 0.3 ? '#ffe2a0' : '#bfe0f2';
        ctx.strokeStyle = 'rgba(60,80,100,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(c[0], c[1], I.ppm * 0.5, I.ppm * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#dfe6ec';
      ctx.beginPath();
      ctx.arc(hub[0], hub[1], I.ppm * 0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tate': {
      box(I, x, y, x1, y1, 0, 11, [176, 103, 78], [158, 90, 69]);
      for (let k = 0; k < Math.floor(w / 3); k++) wallQuad(I, x + 1 + k * 3, y1 + 0.01, x + 1.6 + k * 3, y1 + 0.01, 2, 9, 'rgba(70,30,20,0.35)');
      // the light beam on top
      box(I, x + w * 0.1, y + h * 0.3, x + w * 0.9, y + h * 0.7, 11, 13, I.night > 0.3 ? [255, 236, 190] : [216, 230, 238]);
      const s = Math.min(w, h) * 0.22;
      box(I, cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, 0, 20, [138, 76, 58], [110, 60, 46]);
      break;
    }
    case 'globe': {
      const R = Math.min(w, h) / 2;
      const pts = polyCircle(cx, cy, R, 20);
      prism(I, pts, 0, 5, [243, 236, 224], null);
      // timber framing
      for (let k = 0; k < 20; k++) {
        const a = pts[k];
        const b = pts[(k + 1) % 20];
        if (b[1] - a[1] - (b[0] - a[0]) <= 0) continue;
        wallQuad(I, a[0], a[1], a[0] + (b[0] - a[0]) * 0.1, a[1] + (b[1] - a[1]) * 0.1, 0, 5, 'rgba(90,60,40,0.6)');
      }
      // thatch ring and the open yard
      ringTop(I, cx, cy, R * 1.04, R * 0.6, 5, [217, 192, 138], 6.5);
      break;
    }
    case 'shard': {
      const pts: Pt[] = [
        [x + w * 0.05, y + h * 0.3], [x + w * 0.35, y], [x + w * 0.75, y + h * 0.08], [x + w, y + h * 0.45],
        [x + w * 0.88, y + h * 0.9], [x + w * 0.45, y1], [x + w * 0.1, y + h * 0.82],
      ];
      pyramid(I, pts, 0, [cx + w * 0.06, cy - h * 0.04, 34], [156, 199, 224]);
      // floor lines
      const { ctx } = I;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      for (let k = 1; k < 10; k++) {
        const f = k / 10;
        const tip: [number, number] = [cx + w * 0.06, cy - h * 0.04];
        ctx.beginPath();
        pts.forEach((p, i) => {
          const q = I.P(p[0] + (tip[0] - p[0]) * f, p[1] + (tip[1] - p[1]) * f, 34 * f);
          if (i === 0) ctx.moveTo(q[0], q[1]);
          else ctx.lineTo(q[0], q[1]);
        });
        ctx.stroke();
      }
      break;
    }
    case 'tower': {
      // curtain walls with battlements
      for (const s of l.solids.slice(0, 6)) {
        box(I, s.x, s.y, s.x + s.w, s.y + s.h, 0, 4, [205, 189, 152], [190, 174, 140]);
      }
      for (const [tx, ty] of [[x + 0.8, y + 0.8], [x1 - 0.8, y + 0.8], [x + 0.8, y1 - 0.8], [x1 - 0.8, y1 - 0.8], [cx, y + 0.8], [x1 - 0.8, cy]]) {
        cylinder(I, tx, ty, 1.5, 0, 5.5, [216, 200, 162], [191, 174, 136], 10);
      }
      const ws = l.solids[6];
      if (ws) {
        box(I, ws.x, ws.y, ws.x + ws.w, ws.y + ws.h, 0, 9, [242, 237, 226], [169, 178, 188]);
        for (let k = 0; k < 3; k++) {
          wallQuad(I, ws.x + 1 + k * (ws.w / 3), ws.y + ws.h + 0.01, ws.x + 1.6 + k * (ws.w / 3), ws.y + ws.h + 0.01, 4, 6.5, 'rgba(70,60,50,0.55)');
        }
        for (const [i, px, py] of [[0, ws.x, ws.y], [1, ws.x + ws.w, ws.y], [2, ws.x, ws.y + ws.h], [3, ws.x + ws.w, ws.y + ws.h]] as const) {
          if (i === 1) cylinder(I, px, py, 1.4, 0, 10.5, [242, 237, 226], null, 10);
          else box(I, px - 1.2, py - 1.2, px + 1.2, py + 1.2, 0, 10.5, [242, 237, 226], null);
          dome(I, px, py, 10.5, 1.1, 1.4, [142, 152, 163]);
        }
      }
      break;
    }
    case 'gherkin': {
      const R = Math.min(w, h) / 2;
      const H = 22;
      const { ctx } = I;
      // a lathe: horizontal slices, widest a third of the way up
      const prof = (t: number) => R * (0.82 + 0.3 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.55)) * (t > 0.6 ? Math.sqrt(Math.max(0, 1 - (t - 0.6) / 0.42)) : 1);
      const left: Pt[] = [];
      const right: Pt[] = [];
      for (let k = 0; k <= 22; k++) {
        const t = k / 22;
        const r = prof(t);
        // silhouette points in screen space: offset by the iso-projected radius along screen x
        const c = I.P(cx, cy, t * H);
        const e = I.P(cx + r * Math.SQRT1_2, cy - r * Math.SQRT1_2, t * H);
        const dx = e[0] - c[0];
        left.push([c[0] - dx, c[1]]);
        right.push([c[0] + dx, c[1]]);
      }
      const g = ctx.createLinearGradient(left[5][0], 0, right[5][0], 0);
      g.addColorStop(0, '#2f4f5f');
      g.addColorStop(0.45, '#7fa8b8');
      g.addColorStop(1, '#3d6474');
      ctx.fillStyle = g;
      ctx.beginPath();
      left.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
      // spiral bands
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(30,50,60,0.55)';
      ctx.lineWidth = Math.max(2, I.ppm * 0.5);
      for (let s = 0; s < 6; s++) {
        ctx.beginPath();
        for (let k = 0; k <= 22; k++) {
          const t = k / 22;
          const ph = s / 6 + t * 0.7 + time * 0;
          const u = Math.sin(ph * Math.PI * 2);
          const px = left[k][0] + (right[k][0] - left[k][0]) * (0.5 + u * 0.5);
          if (k === 0) ctx.moveTo(px, left[k][1]);
          else ctx.lineTo(px, left[k][1]);
        }
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'belfast': {
      const hull: Pt[] = [[x, y + h * 0.2], [x + w * 0.82, y], [x1, cy], [x + w * 0.82, y1], [x, y + h * 0.8]];
      prism(I, hull, 0, 1.6, [139, 149, 161], [201, 195, 181]);
      box(I, x + w * 0.45, y + h * 0.28, x + w * 0.57, y + h * 0.72, 1.6, 4.5, [154, 164, 176]);
      cylinder(I, x + w * 0.32, cy, h * 0.16, 1.6, 6, [90, 99, 110], null, 10);
      cylinder(I, x + w * 0.4, cy, h * 0.16, 1.6, 6, [90, 99, 110], null, 10);
      for (const u of [0.66, 0.76, 0.18]) cylinder(I, x + w * u, cy, h * 0.24, 1.6, 2.4, [122, 132, 145], null, 10);
      break;
    }
  }
}

function polyCircle(cx: number, cy: number, r: number, n: number): Pt[] {
  const pts: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** a dome: stacked shrinking discs */
function dome(I: IsoCtx, cx: number, cy: number, z: number, r: number, hgt: number, col: RGB) {
  const n = 9;
  for (let k = 0; k < n; k++) {
    const t = k / n;
    const rr = r * Math.cos(t * Math.PI * 0.5);
    disc(I, cx, cy, rr, z + Math.sin(t * Math.PI * 0.5) * hgt, rgb(col, 0.82 + t * 0.3));
  }
}

/** a flat annulus on top of a round building (thatch with an open yard) */
function ringTop(I: IsoCtx, cx: number, cy: number, R: number, r: number, z: number, col: RGB, peak: number) {
  const { ctx } = I;
  const outer = polyCircle(cx, cy, R, 24).map((p) => I.P(p[0], p[1], z));
  const mid = polyCircle(cx, cy, (R + r) / 2, 24).map((p) => I.P(p[0], p[1], peak));
  const inner = polyCircle(cx, cy, r, 24).map((p) => I.P(p[0], p[1], z + 0.4));
  ctx.fillStyle = rgb(col, 0.95);
  ctx.beginPath();
  outer.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgb(col, 1.08);
  ctx.beginPath();
  mid.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8c3a0';
  ctx.beginPath();
  inner.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
}

/** parapets along the bridge; Tower Bridge gets its towers and walkways */
export function drawBridgeIso(I: IsoCtx, b: Bridge, part: 'west' | 'east' | 'towers') {
  const x0 = b.c * 4;
  const x1 = (b.c + 2) * 4;
  const y0 = b.r0 * 4;
  const y1 = (b.r1 + 1) * 4;
  const col: RGB = b.kind === 'westminster' ? [79, 138, 95] : b.kind === 'blackfriars' ? [200, 64, 46] : b.kind === 'towerbridge' ? [91, 143, 201] : [166, 162, 168];
  if (part === 'west') box(I, x0 - 0.6, y0, x0, y1, 0, 1.0, col);
  if (part === 'east') box(I, x1, y0, x1 + 0.6, y1, 0, 1.0, col);
  if (part === 'towers' && b.kind === 'towerbridge') {
    for (const ty of [y0 + (y1 - y0) * 0.22, y0 + (y1 - y0) * 0.78]) {
      for (const tx of [x0 - 1.8, x1 + 1.8]) {
        const s = 1.8;
        box(I, tx - s, ty - s, tx + s, ty + s, 0, 15, [240, 232, 214], null);
        pyramid(I, [[tx - s, ty - s], [tx + s, ty - s], [tx + s, ty + s], [tx - s, ty + s]], 15, [tx, ty, 18], [95, 108, 123]);
        for (const [px, py] of [[tx - s, ty - s], [tx + s, ty - s], [tx + s, ty + s], [tx - s, ty + s]]) pin(I, px, py, 15, 2);
      }
      // the arch over the road
      box(I, x0 - 0.2, ty - 0.8, x1 + 0.2, ty + 0.8, 5.5, 7, [240, 232, 214]);
    }
    // high walkways
    const ta = y0 + (y1 - y0) * 0.22;
    const tb = y0 + (y1 - y0) * 0.78;
    box(I, x0 - 2.4, ta, x0 - 1.2, tb, 12.5, 13.6, [91, 143, 201]);
    box(I, x1 + 1.2, ta, x1 + 2.4, tb, 12.5, 13.6, [91, 143, 201]);
  }
}
