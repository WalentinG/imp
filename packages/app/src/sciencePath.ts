// «Путь» науки (окно по кнопке): слева неизученные предшественники по шагам, в центре выбранная, справа что она открывает.
// Связи — тонкие кривые: к выбранной — коричневые, от неё — синий пунктир. Полного древа нет.
import { TECHS, TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { el } from './dom.ts';

/** Плитка, столбец, строка, высота столбца в плитках. */
const [TILE, COLUMN, ROW, ROWS] = [64, 108, 80, 4];
const SVG = 'http://www.w3.org/2000/svg';

/** Без чего науку не начать; знания Нового Света — только где он есть. */
const needsOf = (id: TechId, overseas: boolean): readonly TechId[] => [...TECHS[id].needs, ...(overseas ? TECHS[id].newWorldNeeds ?? [] : [])];

/** Что нужно до выбранной и что она откроет. Чистая часть, её проверяет тест. */
export function pathAround(chosen: TechId, known: readonly TechId[], overseas: boolean): { before: TechId[]; after: TechId[] } {
  const before = new Set<TechId>();
  const up = (id: TechId): void => needsOf(id, overseas).forEach((n) => !before.has(n) && !known.includes(n) && (before.add(n), up(n)));
  up(chosen);
  const after = TECH_IDS.filter((id) => (overseas || !isNewWorldTech(id)) && needsOf(id, overseas).includes(chosen));
  return { before: [...before].sort((a, b) => TECHS[a].tier - TECHS[b].tier), after };
}

type Spot = { x: number; y: number };
const bend = (x1: number, y1: number, x2: number, y2: number): string => `C${(x1 + x2) / 2} ${y1},${(x1 + x2) / 2} ${y2},${x2} ${y2}`;

/** Кривая от правого края плитки к левому; через столбцы она идёт промежутком между строками, а не под плитками. */
function route(from: Spot, to: Spot, rows: number): string {
  const [x1, y1, x2, y2] = [from.x + TILE, from.y + TILE / 2, to.x, to.y + TILE / 2];
  if (to.x - from.x <= COLUMN) return `M${x1} ${y1}${bend(x1, y1, x2, y2)}`;
  const lanes = Array.from({ length: rows + 1 }, (_, k) => k * ROW + 4 - (ROW - TILE) / 2);
  const lane = lanes.reduce((a, b) => (Math.abs(b - (y1 + y2) / 2) < Math.abs(a - (y1 + y2) / 2) ? b : a));
  const [a, b] = [from.x + COLUMN, to.x - COLUMN + TILE];
  return `M${x1} ${y1}${bend(x1, y1, a, lane)}L${b} ${lane}${bend(b, lane, x2, y2)}`;
}

function curves(width: number, height: number, rows: number, lines: readonly [Spot, Spot, string][]): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'wires');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  for (const [from, to, kind] of lines) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', route(from, to, rows));
    path.setAttribute('class', kind);
    svg.append(path);
  }
  return svg;
}

/** `tile` — плитка экрана науки: та же, что в цепочках, нажатие делает её выбранной. */
export function sciencePath(chosen: TechId, known: readonly TechId[], overseas: boolean, tile: (id: TechId) => HTMLElement): HTMLElement {
  const { before, after } = pathAround(chosen, known, overseas);
  // Столбцы: шаги предшественников, выбранная, открываемые; высокий столбец делится на несколько.
  const steps = [...new Set(before.map((id) => TECHS[id].tier))].map((tier) => before.filter((id) => TECHS[id].tier === tier));
  const groups = [...steps, [chosen], ...(after.length ? [after] : [])];
  const at = new Map<TechId, Spot>();
  let column = 0;
  let rows = 1;
  for (const group of groups) {
    // Меньше перекрёстков: наука встаёт ближе к своим предшественникам.
    const middle = (id: TechId): number => {
      const ys = needsOf(id, overseas).map((n) => at.get(n)?.y).filter((y) => y !== undefined);
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Infinity;
    };
    group.sort((a, b) => middle(a) - middle(b) || 0);
    group.forEach((id, i) => at.set(id, { x: (column + Math.floor(i / ROWS)) * COLUMN + 6, y: (i % ROWS) * ROW + 4 }));
    column += Math.ceil(group.length / ROWS);
    rows = Math.max(rows, Math.min(ROWS, group.length));
  }
  const ids = [...at.keys()];
  const lines = ids.flatMap((id) => needsOf(id, overseas).filter((n) => at.has(n)).map((n) => [at.get(n)!, at.get(id)!, after.includes(id) ? 'down' : 'up'] as [Spot, Spot, string]));
  const [width, height] = [column * COLUMN, rows * ROW];
  const stage = el('div', { className: 'tree-stage' }, curves(width, height, rows, lines), ...ids.map((id) => {
    const spot = el('div', { className: 'spot' }, tile(id));
    spot.style.left = `${at.get(id)!.x}px`;
    spot.style.top = `${at.get(id)!.y}px`;
    return spot;
  }));
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  const head = before.length ? 'Путь' : known.includes(chosen) ? 'Изучена — что открывает' : 'Предшественники изучены';
  return el('div', { className: 'tpath' }, el('h4', { textContent: head }), el('div', { className: 'track' }, stage));
}
