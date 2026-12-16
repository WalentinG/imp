// Страны: заливка земли цветом владельца, цветная кайма по границе, подписи стран и городов.
import { borderRuns, cellLeft, keyOf } from './layout.ts';
import { inCell, label, layer, n, path, type Scene } from './scene.ts';

/** Полупрозрачная заливка всех клеток страны. */
export function drawTint(scene: Scene): string {
  const { land } = scene.world;
  const { s } = scene;
  let out = '';
  for (let id = 0; id < land.codes.length; id++) {
    const [x, y] = [id % land.w, Math.floor(id / land.w)];
    const owner = scene.ownerOf(id);
    if (owner && !scene.hidden.has(keyOf(x, y))) out += `<rect x="${n(cellLeft(x, y) * s)}" y="${n(y * s)}" width="${s}" height="${s}" fill="${scene.color(owner)}"/>`;
  }
  return layer('tint', out, 'opacity="0.25"');
}

/** Кайма: вдоль границы страны с соседом и с морем, с её стороны и её цветом. */
export function drawBands(scene: Scene): string {
  const { land } = scene.world;
  const ownerOfSquare = (square: number): string => {
    const cell = land.squareCell[square]!;
    return cell < 0 || scene.hidden.has(keyOf(cell % land.w, Math.floor(cell / land.w))) ? '' : scene.world.board.owners[land.squareProvince[square]!] ?? '';
  };
  const runs = borderRuns(land.cols, land.rows, (a, b) => (ownerOfSquare(a) === ownerOfSquare(b) ? '' : `${ownerOfSquare(a)}|${ownerOfSquare(b)}`));
  const width = n(scene.s / 13);
  const lines = new Map<string, string>();
  for (const [sign, segs] of runs)
    sign.split('|').forEach((owner, side) => {
      if (!owner) return;
      const shift = (side ? 1 : -1) * width * 0.6;
      const [v, h] = [segs.filter((g) => g.vertical), segs.filter((g) => !g.vertical)];
      lines.set(owner, (lines.get(owner) ?? '') + path(scene, v, shift, 0) + path(scene, h, 0, shift));
    });
  return layer('bands', [...lines].sort().map(([owner, d]) => `<path d="${d}" fill="none" stroke="${scene.color(owner)}" stroke-width="${width}" stroke-linecap="square"/>`).join(''));
}

/** Названия городов под ними; у столицы ниже — название страны, в скобках — чья она колония. */
export function drawLabels(scene: Scene): string {
  const { board, land } = scene.world;
  const out = [...board.towns].sort((a, b) => a.y - b.y || a.x - b.x).map((town) => {
    const owner = scene.ownerOf(town.y * land.w + town.x);
    const master = board.colonies[owner];
    const country = town.type === 'capital' && owner ? label((owner + (master ? ` (${master})` : '')).toUpperCase(), 20, 47.5, 7.5, scene.color(owner), '#fff') : '';
    return inCell(scene, town.x, town.y, country + label(town.name, 20, 39, 8, '#111', '#fff'));
  });
  return layer('labels', out.join(''));
}
