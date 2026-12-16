// Земля: клетки своим цветом, значок ресурса, реки, берег, границы областей.
import { cellLeft, keyOf, type Point } from './layout.ts';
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

/** Русло плавной линией цвета моря: повороты скруглены, прямые чуть виляют, в море река кончается у берега. */
function flow({ world: { land }, s }: Scene, points: readonly Point[]): string {
  const sea = ([x, y]: Point): boolean => {
    const row = Math.floor(y);
    return (land.codes[row * land.w + Math.floor(x - (row & 1) / 2)] ?? '~') === '~';
  };
  const dry = points.flatMap((p, i): Point[] => {
    if (!sea(p)) return [p];
    const near = [points[i - 1], points[i + 1]].find((q) => q && !sea(q));
    return near ? [[(p[0] + near[0]) / 2, (p[1] + near[1]) / 2]] : [];
  });
  if (dry.length < 2) return '';
  // Середина каждого отрезка отходит вбок, по очереди в обе стороны.
  const bent = dry.flatMap((p, i): Point[] => {
    const q = dry[i + 1];
    if (!q) return [p];
    const side = i % 2 ? 0.16 : -0.16;
    return [p, [(p[0] + q[0]) / 2 - (q[1] - p[1]) * side, (p[1] + q[1]) / 2 + (q[0] - p[0]) * side]];
  });
  const at = ([x, y]: Point): string => `${n(x * s)} ${n(y * s)}`;
  const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return `M${at(bent[0]!)}` + bent.slice(1, -1).map((p, i) => `Q${at(p)} ${at(middle(p, bent[i + 2]!))}`).join('') + `L${at(bent[bent.length - 1]!)}`;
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
  let waves = '';
  for (let y = 0; y < land.h; y++)
    for (let x = 0; x < land.w; x++) {
      const code = land.codes[y * land.w + x]!;
      const box = `x="${n(cellLeft(x, y) * s)}" y="${n(y * s)}" width="${s}" height="${s}"`;
      cells += `<rect ${box} fill="${TERRAIN[code]!.fill}" data-cell="${x},${y}"><title>${esc(about(scene, x, y))}</title></rect>`;
      const square = `M${n(cellLeft(x, y) * s)} ${n(y * s)}h${s}v${s}h${-s}z`;
      if (code === '~') waves += square;
      else lines += square;
      if (scene.hidden.has(keyOf(x, y))) cover += `<rect ${box}/>`;
      else if (TERRAIN[code]!.glyph)
        // На клетке города значок вида земли уходит в угол: середину занимает город.
        glyphs += inCell(scene, x, y, `<use href="#sk-t-${code.charCodeAt(0)}" ${towns.has(keyOf(x, y)) ? 'x="1" y="26" width="13" height="13"' : 'x="14" y="9" width="24" height="24"'}/>`);
    }
  const river = land.rivers.map((points) => flow(scene, points)).join('');
  const stroke = (d: string, color: string, width: number, more = ''): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more ? ' ' + more : ''}/>`;
  return {
    // Наведение и касание ловят только клетки земли: всё, что выше, прозрачно для указателя.
    ground: layer('land', cells, 'pointer-events="all"'),
    lines:
      layer('glyphs', glyphs) +
      layer('rivers', stroke(river, '#4f86ad', n(s / 11)) + stroke(river, '#9cc3dd', n(s / 18))) +
      layer('coast', stroke(path(scene, land.coast), '#3d6c8c', 1.5)) +
      (options.borders ? layer('borders', stroke(path(scene, land.borders), '#ffffff', 1.5, 'stroke-dasharray="4 3"')) : ''),
    cover: layer('hidden', cover, 'fill="#2b2f36"') + (options.grid ? layer('grid', stroke(lines, '#000', 0.5, 'opacity="0.16"') + stroke(waves, '#000', 0.5, 'opacity="0.05"')) : ''),
  };
}
