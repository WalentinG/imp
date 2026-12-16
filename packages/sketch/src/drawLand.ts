// Земля: клетки своим цветом, значок ресурса, реки, берег, границы областей.
import { cellLeft, keyOf } from './layout.ts';
import { esc, inCell, layer, n, path, type Scene } from './scene.ts';
import { DEPOSITS, TERRAIN } from './terrain.ts';

/** Значки видов клеток — один раз на рисунок. */
export const symbols = (): string =>
  Object.entries(TERRAIN).filter(([, t]) => t.glyph).map(([code, t]) => `<symbol id="sk-t-${code.charCodeAt(0)}" viewBox="0 0 20 20">${t.glyph}</symbol>`).join('');

/** Всё, что известно о клетке, словами: подсказка при наведении. */
function about(scene: Scene, x: number, y: number): string {
  const { land, board } = scene.world;
  const key = keyOf(x, y);
  if (scene.hidden.has(key)) return `не открыто · (${x}, ${y})`;
  const id = y * land.w + x;
  const terrain = TERRAIN[land.codes[id]!]!;
  const town = board.towns.find((t) => t.x === x && t.y === y);
  const deposit = board.deposits[key];
  return [
    town ? `${town.type === 'capital' ? 'столица' : 'город'} ${town.name}` : '',
    terrain.name + (terrain.resource ? ` — ${terrain.resource}` : ''),
    board.levels[key] ? `уровень ${board.levels[key]}` : '',
    deposit ? `месторождение: ${DEPOSITS[deposit]?.[2] ?? deposit}` : '',
    land.province[id] ? `область ${land.province[id]}` : '',
    scene.ownerOf(id),
    `(${x}, ${y})`,
  ].filter(Boolean).join(' · ');
}

/** Три части по порядку снизу вверх: земля, линии поверх заливки стран, покров закрытых клеток и сетка. */
export function drawLand(scene: Scene, options: { grid: boolean; borders: boolean }): { ground: string; lines: string; cover: string } {
  const { land, board } = scene.world;
  const { s } = scene;
  const towns = new Set(board.towns.map((t) => keyOf(t.x, t.y)));
  let cells = '';
  let glyphs = '';
  let cover = '';
  let lines = '';
  for (let y = 0; y < land.h; y++)
    for (let x = 0; x < land.w; x++) {
      const code = land.codes[y * land.w + x]!;
      const box = `x="${n(cellLeft(x, y) * s)}" y="${n(y * s)}" width="${s}" height="${s}"`;
      cells += `<rect ${box} fill="${TERRAIN[code]!.fill}" data-cell="${x},${y}"><title>${esc(about(scene, x, y))}</title></rect>`;
      lines += `M${n(cellLeft(x, y) * s)} ${n(y * s)}h${s}v${s}h${-s}z`;
      if (scene.hidden.has(keyOf(x, y))) cover += `<rect ${box}/>`;
      else if (TERRAIN[code]!.glyph)
        // На клетке города значок вида земли уходит в угол: середину занимает город.
        glyphs += inCell(scene, x, y, `<use href="#sk-t-${code.charCodeAt(0)}" ${towns.has(keyOf(x, y)) ? 'x="1" y="26" width="13" height="13"' : 'x="10" y="7" width="20" height="20"'}/>`);
    }
  const river = land.rivers.map((points) => `M${points.map(([x, y]) => `${n(x * s)} ${n(y * s)}`).join('L')}`).join('');
  const stroke = (d: string, color: string, width: number, more = ''): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more ? ' ' + more : ''}/>`;
  return {
    // Наведение и касание ловят только клетки земли: всё, что выше, прозрачно для указателя.
    ground: layer('land', cells, 'pointer-events="all"'),
    lines:
      layer('glyphs', glyphs) +
      layer('rivers', stroke(river, '#2f7fc2', n(s / 10))) +
      layer('coast', stroke(path(scene, land.coast), '#3d6c8c', 1.5)) +
      (options.borders ? layer('borders', stroke(path(scene, land.borders), '#ffffff', 1.5, 'stroke-dasharray="4 3"')) : ''),
    cover: layer('hidden', cover, 'fill="#2b2f36"') + (options.grid ? layer('grid', stroke(lines, '#000', 0.5, 'opacity="0.18"')) : ''),
  };
}
