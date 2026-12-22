// Краски карты-атласа на canvas: гравированное море, земля стран — краска гуще у границ, обводка выбранной страны, города. Бумага — фон холста в countries.css.
import { distance, type AtlasLand } from './atlasLand.ts';

type Rgb = readonly [number, number, number];
const PAPER: Rgb = [240, 220, 178];
const INK: Rgb = [84, 50, 24];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
const clamp = (n: number): number => Math.max(0, Math.min(1, n));

/** Зерно бумаги: плитка 128 × 128, одна на все листы. */
const GRAIN = ((): Float32Array => {
  let seed = 7;
  const raw = Float32Array.from({ length: 1 << 14 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  return raw.map((n, i) => 1 + (n + raw[(i + 1) & 16383]! + raw[(i + 128) & 16383]!) * 0.035);
})();

/** Лучи компаса, роза и волны — только на открытой воде, под землёй и гравировкой берега. */
function seaLines(ctx: CanvasRenderingContext2D, { width, height, side, own, near, mist }: AtlasLand): void {
  const open = (x: number, y: number, room: number): boolean => {
    const i = Math.round(y) * width + Math.round(x);
    return x > 0 && y > 0 && x < width && y < height && own[i] === -1 && !mist[i] && near[i]! > room;
  };
  ctx.strokeStyle = ctx.fillStyle = `rgb(${INK.join()})`;
  ctx.lineWidth = Math.max(1, side / 16);
  // Роза встаёт на самую широкую воду ближе к середине листа.
  let rose = { x: width / 2, y: height / 2, score: -1 };
  for (let y = 3 * side; y < height - 3 * side; y += side) for (let x = 3 * side; x < width - 3 * side; x += side) {
    const i = Math.round(y) * width + Math.round(x);
    const score = own[i] === -1 && !mist[i] ? Math.min(near[i]!, 5 * side) - Math.hypot(x - width / 2, y - height / 2) * 0.08 : -1;
    if (score > rose.score) rose = { x, y, score };
  }
  ctx.globalAlpha = 0.17;
  ctx.beginPath();
  for (const [x, y, rays] of [[rose.x, rose.y, 32], [width * 0.1, height * 0.08, 16], [width * 0.93, height * 0.94, 16]] as const) {
    for (let k = 0; k < rays; k++) ctx.moveTo(x, y), ctx.lineTo(x + Math.cos((2 * Math.PI * k) / rays) * width, y + Math.sin((2 * Math.PI * k) / rays) * width);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.3;
  let seed = 5;
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 90; n++) {
    const [x, y, long] = [next() * width, next() * height, (2 + next() * 3) * side];
    if (!open(x, y, 2.2 * side) || !open(x + long, y, 1.6 * side)) continue;
    ctx.beginPath();
    for (let q = 0; q < 3; q++) for (let t = 0; t < long - q * side; t += 3) {
      const [px, py] = [x + q * side * 0.6 + t, y + q * side * 0.42 + side * 0.17 * Math.sin((t / side) * 2.2)];
      if (t) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  const R = Math.min(3.4 * side, rose.score);
  if (R < 1.4 * side) return;
  ctx.globalAlpha = 0.55;
  const spike = (k: number, long: number, turn: number): readonly [number, number] => [rose.x + Math.cos((k * Math.PI) / 4 - Math.PI / 2 + turn) * long, rose.y + Math.sin((k * Math.PI) / 4 - Math.PI / 2 + turn) * long];
  for (let k = 0; k < 8; k++) for (const turn of [-Math.PI / 8, Math.PI / 8]) {
    ctx.beginPath();
    ctx.moveTo(rose.x, rose.y);
    ctx.lineTo(...spike(k, k % 2 ? R * 0.6 : R, 0));
    ctx.lineTo(...spike(k, R * 0.2, turn));
    ctx.closePath();
    if (turn > 0) ctx.fill(); else ctx.stroke();
  }
  for (const r of [0.44, 1.08]) ctx.beginPath(), ctx.arc(rose.x, rose.y, R * r, 0, 7), ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Земля и берег одним слоем: где бумага видна — прозрачно. */
function landLayer({ width, height, side, owners, own, near, seam, mist }: AtlasLand, color: (id: string) => string): ImageData {
  const image = new ImageData(width, height);
  const { data } = image;
  const paints = owners.map((id) => rgb(color(id)));
  // Всё, что зависит от расстояния, посчитано заранее: шаг — четверть точки.
  const last = Math.ceil(side * 14);
  const table = (f: (d: number) => number): Float32Array => Float32Array.from({ length: last + 1 }, (_, i) => f(i / 4));
  const line = Math.max(1.6, side * 0.13);
  const [ink, tint, body, edge, gleam] = [
    table((d) => Math.max(0.9 * clamp(line + 0.6 - d), ...[[0.55, 0.5], [1, 0.34], [1.5, 0.22], [2, 0.13]].map(([r, a]) => a! * clamp(1.3 - Math.abs(d - r! * side))))),
    table((d) => 0.4 * Math.exp(-d / side / 1.1)),
    table((d) => 0.62 + 0.34 * Math.exp(-d / side / 0.8)),
    table((d) => 0.88 * clamp(line + 0.6 - d)),
    table((d) => 0.3 * clamp(1.3 - Math.abs(d - line - 1.8))),
  ];
  for (let i = 0, p = 0; i < own.length; i++, p += 4) {
    const id = own[i]!;
    const d = Math.min(last, (near[i]! * 4) | 0);
    const clear = 1 - mist[i]! / 255;
    if (id < 0) {
      const [a, b] = [ink[d]! * clear, tint[d]! * clear];
      const all = a + b * (1 - a);
      if (all < 0.004) continue;
      const k = a / all;
      data[p] = INK[0] * k + 124 * (1 - k);
      data[p + 1] = INK[1] * k + 158 * (1 - k);
      data[p + 2] = INK[2] * k + 160 * (1 - k);
      data[p + 3] = all * 255;
      continue;
    }
    const paint = paints[id]!;
    const a = body[d]!;
    const dark = Math.max(edge[d]!, seam[i]! * 0.4);
    const light = gleam[d]!;
    const grain = GRAIN[(((i / width) | 0) & 127) * 128 + ((i % width) & 127)]!;
    for (let c = 0; c < 3; c++) {
      const flat = (PAPER[c]! * (1 - a) + paint[c]! * 0.93 * a) * grain;
      const lit = flat + (255 - flat) * light;
      data[p + c] = lit * (1 - dark) + INK[c]! * 0.5 * dark;
    }
    data[p + 3] = clear * 255;
  }
  return image;
}

export function paintAtlas(canvas: HTMLCanvasElement, land: AtlasLand, color: (id: string) => string): void {
  const { width, height } = land;
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext('2d')!;
  seaLines(ctx, land);
  const layer = document.createElement('canvas');
  Object.assign(layer, { width, height });
  layer.getContext('2d')!.putImageData(landLayer(land, color), 0, 0);
  ctx.drawImage(layer, 0, 0);
}

export interface Town { readonly x: number; readonly y: number; readonly color: string }

/** Второй холст поверх: золотая обводка выбранной страны и города. */
export function paintPicked(canvas: HTMLCanvasElement, { width, height, side, owners, own, warp }: AtlasLand, picked: string, towns: readonly Town[]): void {
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext('2d')!;
  const id = owners.indexOf(picked);
  if (id >= 0) {
    const near = distance(own.map((n) => (n === id ? 1 : 0)), width, height);
    const image = ctx.createImageData(width, height);
    const [thick, glow] = [Math.max(2, side * 0.2), side * 0.75];
    for (let i = 0, p = 0; i < own.length; i++, p += 4) {
      const d = near[i]!;
      if (d > glow) continue;
      const line = clamp(thick + 0.6 - d);
      const halo = own[i] === id ? 0 : 0.8 * (1 - d / glow);
      const all = Math.max(line, halo);
      if (!all) continue;
      data(image, p, line > halo ? [255, 236, 150] : [255, 205, 84], all);
    }
    ctx.putImageData(image, 0, 0);
  }
  for (const { x, y, color } of towns) {
    // Город стоит там, куда сдвинулась его клетка.
    const [dx, dy] = warp(Math.max(0, Math.min(width - 1, Math.round(x))), Math.max(0, Math.min(height - 1, Math.round(y))));
    const r = side * 0.42;
    for (const [size, fill] of [[1, '#2c1c10'], [0.74, '#fff0c4'], [0.42, color]] as const) (ctx.fillStyle = fill), ctx.fillRect(x - dx - r * size, y - dy - r * size * 0.84, 2 * r * size, 2 * r * size * 0.84);
  }
}

function data(image: ImageData, p: number, [r, g, b]: Rgb, a: number): void {
  image.data[p] = r;
  image.data[p + 1] = g;
  image.data[p + 2] = b;
  image.data[p + 3] = a * 255;
}
