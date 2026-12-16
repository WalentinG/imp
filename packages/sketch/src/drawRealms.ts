// Страны: заливка земли цветом владельца, цветная кайма по границе, подписи стран и городов.
import { borderRuns, cellLeft, keyOf } from './layout.ts';
import { inCell, label, layer, makeScene, n, path, type Scene } from './scene.ts';

/** Заливка: без `me` — все страны своим цветом; с ним своя земля чистая, а чужая приглушена серым и цветом хозяина. */
export function drawTint(scene: Scene): string {
  const { land } = scene.world;
  const { s, me } = scene;
  let grey = '';
  let out = '';
  for (let id = 0; id < land.codes.length; id++) {
    const [x, y] = [id % land.w, Math.floor(id / land.w)];
    if (land.codes[id] === '~' || scene.hidden.has(keyOf(x, y))) continue;
    const owner = scene.ownerOf(id);
    if (me && owner === me) continue;
    const box = `x="${n(cellLeft(x, y) * s)}" y="${n(y * s)}" width="${s}" height="${s}"`;
    if (me) grey += `<rect ${box}/>`;
    if (owner) out += `<rect ${box} fill="${scene.color(owner)}"/>`;
  }
  return layer('tint', (me ? `<g fill="#e4e1d8" opacity="0.6">${grey}</g>` : '') + `<g opacity="0.25">${out}</g>`);
}

/** Кайма: вдоль границы страны с соседом и с морем, с её стороны и её цветом. */
export function drawBands(scene: Scene): string {
  const { land } = scene.world;
  const ownerOfSquare = (square: number): string => {
    const cell = land.squareCell[square]!;
    return cell < 0 || scene.hidden.has(keyOf(cell % land.w, Math.floor(cell / land.w))) ? '' : scene.world.board.owners[land.squareProvince[square]!] ?? '';
  };
  const runs = borderRuns(land.cols, land.rows, (a, b) => (ownerOfSquare(a) === ownerOfSquare(b) ? '' : `${ownerOfSquare(a)}|${ownerOfSquare(b)}`));
  const widthOf = (owner: string): number => n(scene.s / (scene.me && owner === scene.me ? 7 : 12));
  const lines = new Map<string, string>();
  for (const [sign, segs] of runs)
    sign.split('|').forEach((owner, side) => {
      if (!owner) return;
      const shift = (side ? 1 : -1) * widthOf(owner) * 0.55;
      const [v, h] = [segs.filter((g) => g.vertical), segs.filter((g) => !g.vertical)];
      lines.set(owner, (lines.get(owner) ?? '') + path(scene, v, shift, 0) + path(scene, h, 0, shift));
    });
  const stroke = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="square"/>`;
  // Своя кайма последней и на белой подложке: её видно и при мелком масштабе.
  const order = [...lines].sort(([a], [b]) => Number(a === scene.me) - Number(b === scene.me) || a.localeCompare(b));
  return layer('bands', order.map(([owner, d]) => (scene.me && owner === scene.me ? stroke(d, '#fff', widthOf(owner) * 1.9) : '') + stroke(d, scene.color(owner), widthOf(owner))).join(''));
}

/** Названия стран посреди их земли, тем крупнее, чем больше страна; в скобках — чья она колония. */
export function drawNames(scene: Scene): string {
  const { land, board } = scene.world;
  const cells = new Map<string, [number, number][]>();
  for (let id = 0; id < land.codes.length; id++) {
    const [x, y] = [id % land.w, Math.floor(id / land.w)];
    const owner = land.codes[id] === '~' || scene.hidden.has(keyOf(x, y)) ? '' : scene.ownerOf(id);
    if (owner) cells.set(owner, [...(cells.get(owner) ?? []), [cellLeft(x, y) + 0.5, y + 0.5]]);
  }
  const unit = scene.s / 40;
  return layer('names', [...cells].sort().map(([owner, list]) => {
    const mean = (i: 0 | 1): number => list.reduce((sum, c) => sum + c[i], 0) / list.length;
    const [cx, cy] = [mean(0), mean(1)];
    // Ближайшая своя клетка: у страны из двух кусков середина бывает в море.
    const [x, y] = list.reduce((best, c) => ((c[0] - cx) ** 2 + (c[1] - cy) ** 2 < (best[0] - cx) ** 2 + (best[1] - cy) ** 2 ? c : best));
    const master = board.colonies[owner];
    const text = scene.nameOf('country', owner) + (master ? ` (${scene.nameOf('country', master)})` : '');
    const size = Math.min(26, Math.max(12, Math.sqrt(list.length) * 2.6)) * unit;
    return label(text.toUpperCase(), n(x * scene.s), n((y - 0.5) * scene.s + size * 0.35), n(size), scene.color(owner), '#fff');
  }).join(''), 'opacity="0.85"');
}

/** Названия городов под ними; у столицы крупнее. */
export function drawLabels(scene: Scene): string {
  const out = [...scene.world.board.towns].sort((a, b) => a.y - b.y || a.x - b.x).map((town) =>
    inCell(scene, town.x, town.y, label(scene.nameOf('town', town.name), 20, 46, town.type === 'capital' ? 10.5 : 9, '#1d1a16', '#fff')));
  return layer('labels', out.join(''));
}

/** Мини-карта: клетка — квадрат 1×1 цвета хозяина, закрытое тёмное. */
export function renderMini(world: Scene['world'], me = ''): string {
  const scene = makeScene(world, 1, me);
  const { land } = world;
  const rects = land.codes.map((code, id) => {
    const [x, y] = [id % land.w, Math.floor(id / land.w)];
    const closed = scene.hidden.has(keyOf(x, y));
    if (code === '~' && !closed) return '';
    const owner = scene.ownerOf(id);
    return `<rect x="${cellLeft(x, y)}" y="${y}" width="1.05" height="1.05" fill="${closed ? '#2b2f36' : owner ? scene.color(owner) : '#e4e1d8'}"${me && owner !== me && !closed ? ' opacity="0.6"' : ''}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${land.w + 0.5} ${land.h}"><rect width="${land.w + 0.5}" height="${land.h}" fill="#9cc3dd"/>${rects.join('')}</svg>`;
}
