// Земля поля: рисуется один раз на бой. Трава, дороги, пашни, лес, холмы, двор форта.
import { stream, type Battle } from '../core/index.ts';
import { image } from './art.ts';
import { DX, DY, FIELD, center } from './layout.ts';

/** Плавный шум 0–1 по сетке `step`. */
function noise(seed: number, step: number): (x: number, y: number) => number {
  const rnd = stream(seed);
  const cols = Math.ceil(FIELD.w / step) + 2, rows = Math.ceil(FIELD.h / step) + 2;
  const grid = Float32Array.from({ length: cols * rows }, () => rnd(1000) / 1000);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / step, gy = y / step, ix = Math.floor(gx), iy = Math.floor(gy), fx = ease(gx - ix), fy = ease(gy - iy);
    const at = (cx: number, cy: number): number => grid[cy * cols + cx]!;
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
  };
}

const mixC = (a: number[], b: number[], t: number): number[] => [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];

/** Трава: тёмные и светлые пятна, зерно; во дворе форта — утоптанная земля. */
function turf(ctx: CanvasRenderingContext2D, b: Battle, seed: number): void {
  const half = { w: FIELD.w / 2, h: FIELD.h / 2 };
  const data = ctx.createImageData(half.w, half.h);
  const big = noise(seed, 190), mid = noise(seed + 1, 60), fine = noise(seed + 2, 9);
  const rnd = stream(seed + 3);
  const yardX = b.wall >= 0 ? center(b.wall).x + DX * 0.25 : Infinity;
  const DARK = [44, 96, 30], BASE = [72, 132, 40], LIGHT = [118, 168, 58], DIRT = [150, 122, 78], DUST = [176, 150, 102];
  for (let y = 0; y < half.h; y++)
    for (let x = 0; x < half.w; x++) {
      const X = x * 2, Y = y * 2;
      const v = big(X, Y) * 0.55 + mid(X, Y) * 0.3 + fine(X, Y) * 0.15;
      let c = v < 0.5 ? mixC(DARK, BASE, v * 2) : mixC(BASE, LIGHT, (v - 0.5) * 2);
      const yard = Math.min(1, Math.max(0, (X - yardX + (mid(X, Y) - 0.5) * 70) / 40));
      if (yard > 0) c = mixC(c, mixC(DIRT, DUST, fine(X, Y) * 0.6 + big(X, Y) * 0.4), yard * 0.92);
      const grain = (rnd(21) - 10) * 0.9, i = (y * half.w + x) * 4;
      data.data[i] = c[0]! + grain; data.data[i + 1] = c[1]! + grain; data.data[i + 2] = c[2]! + grain; data.data[i + 3] = 255;
    }
  const small = document.createElement('canvas');
  small.width = half.w; small.height = half.h;
  small.getContext('2d')!.putImageData(data, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, FIELD.w, FIELD.h);
}

/** Просёлок: мягкая кривая через поле, с колеями. */
function road(ctx: CanvasRenderingContext2D, rnd: (n: number) => number, limit: number): void {
  const y0 = 80 + rnd(FIELD.h - 160), y1 = 80 + rnd(FIELD.h - 160);
  const path = new Path2D();
  path.moveTo(-20, y0);
  path.bezierCurveTo(limit * 0.3, y0 + rnd(240) - 120, limit * 0.6, y1 + rnd(240) - 120, limit + 30, y1);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [width, color] of [[30, '#6f5a3540'], [22, '#a8895aa8'], [15, '#bfa06cc0']] as const) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(path);
  }
  ctx.setLineDash([14, 9]); ctx.lineWidth = 2; ctx.strokeStyle = '#7a633c80';
  ctx.translate(0, -4); ctx.stroke(path); ctx.translate(0, 8); ctx.stroke(path);
  ctx.restore();
}

/** Пашни: все клетки одним полем, без швов; борозды идут наискось, край неровный. */
function crops(ctx: CanvasRenderingContext2D, cells: readonly number[], golden: boolean, rnd: (n: number) => number): void {
  if (!cells.length) return;
  const field = new Path2D();
  for (const cell of cells) {
    const { x, y } = center(cell);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + cell;
      field.moveTo(x + Math.cos(a) * 16 + DX * 0.5, y + 4 + Math.sin(a) * 8);
      field.ellipse(x + Math.cos(a) * 16, y + 4 + Math.sin(a) * 8, DX * (0.5 + rnd(10) / 100), DY * (0.62 + rnd(10) / 100), 0, 0, Math.PI * 2);
    }
  }
  ctx.save();
  ctx.clip(field);
  ctx.fillStyle = golden ? '#a99a45' : '#4a8428';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  ctx.lineWidth = 2.5;
  for (let i = -60; i < 260; i++) {
    ctx.strokeStyle = golden ? (i % 2 ? '#c9b862a0' : '#7d7430a0') : i % 2 ? '#6ea43aa0' : '#2e5f1da0';
    ctx.beginPath(); ctx.moveTo(i * 7 + 120, 0); ctx.lineTo(i * 7 - 140, FIELD.h); ctx.stroke();
  }
  ctx.restore();
}

function sprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, width: number): void {
  const img = image(name);
  if (!img) return;
  const h = (width * img.naturalHeight) / img.naturalWidth;
  ctx.drawImage(img, x - width / 2, y - h, width, h);
}

/** Мелочь для живости: кусты, цветы, пучки травы. */
function scatter(ctx: CanvasRenderingContext2D, rnd: (n: number) => number, limit: number): void {
  for (let i = 0; i < 520; i++) {
    const x = rnd(limit), y = rnd(FIELD.h);
    ctx.strokeStyle = rnd(2) ? '#2f6a1c90' : '#a6cf5c80';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 2, y); ctx.lineTo(x + k * 4, y - 5 - rnd(4)); }
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd(limit), y = rnd(FIELD.h), r = 9 + rnd(9);
    ctx.fillStyle = '#0003';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 4, r * 1.1, r * 0.5, 0, 0, 7); ctx.fill();
    for (const [dx, dy, k, color] of [[0, 0, 1, '#2c5e1c'], [-r * 0.4, -r * 0.3, 0.7, '#3d7a25'], [r * 0.35, -r * 0.45, 0.6, '#57983a']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(x + dx, y + dy - r * 0.3, r * k, r * 0.72 * k, 0, 0, 7); ctx.fill();
    }
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = ['#f4e9a0', '#ffffff', '#e8b0c0'][rnd(3)]!;
    ctx.fillRect(rnd(limit), rnd(FIELD.h), 2, 2);
  }
}

/** Двор форта: штабеля брёвен и ящики, как на поле оригинала. */
function yard(ctx: CanvasRenderingContext2D, rnd: (n: number) => number, from: number): void {
  for (let i = 0; i < 7; i++) {
    const x = from + 60 + rnd(FIELD.w - from - 120), y = 60 + rnd(FIELD.h - 120);
    ctx.save();
    ctx.translate(x, y); ctx.rotate((rnd(60) - 30) / 100);
    ctx.fillStyle = '#0003'; ctx.fillRect(-26, 6, 58, 8);
    if (rnd(2)) for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#8a6a3e' : '#74552f'; ctx.fillRect(-28, -k * 5, 56, 6);
      ctx.fillStyle = '#c9a877'; ctx.beginPath(); ctx.ellipse(28, -k * 5 + 3, 2.5, 3, 0, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#8b6b3f'; ctx.fillRect(-12, -14, 24, 20);
      ctx.strokeStyle = '#5a4124'; ctx.lineWidth = 2; ctx.strokeRect(-12, -14, 24, 20);
      ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, 6); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Нарисовать землю боя на отдельном полотне. */
export function paintGround(b: Battle, seed: number, golden: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = FIELD.w; canvas.height = FIELD.h;
  const ctx = canvas.getContext('2d')!;
  const rnd = stream(seed + 7);
  const limit = b.wall >= 0 ? center(b.wall).x : FIELD.w;
  turf(ctx, b, seed);
  road(ctx, rnd, limit);
  if (rnd(2)) road(ctx, rnd, limit);
  crops(ctx, b.ground.flatMap((g, cell) => (g === 'crops' ? [cell] : [])), golden, rnd);
  scatter(ctx, rnd, limit);
  if (b.wall >= 0) yard(ctx, rnd, limit + DX * 0.5);
  b.ground.forEach((g, cell) => {
    const { x, y } = center(cell);
    if (g === 'hill') sprite(ctx, 'hillock', x, y + 30, DX * 1.45);
  });
  b.ground.forEach((g, cell) => {
    const { x, y } = center(cell);
    if (g === 'woods') sprite(ctx, ['firs-a', 'firs-b', 'firs-sparse'][cell % 3]!, x + (rnd(9) - 4), y + 16, DX * 1.3);
  });
  // Лёгкая тень по краям: поле собрано к середине.
  const shade = ctx.createRadialGradient(FIELD.w / 2, FIELD.h / 2, FIELD.h * 0.45, FIELD.w / 2, FIELD.h / 2, FIELD.w * 0.62);
  shade.addColorStop(0, '#0000'); shade.addColorStop(1, '#0a140055');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  return canvas;
}
