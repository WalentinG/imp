// Карта: схема @imp/sketch, касание клетки по data-cell, масштаб. Земля считается заново, только когда открылись новые клетки.
import { viewFor, type Game, type PowerId } from '@imp/rules';
import { generateWorld, renderWorld, setBoard, type World } from '@imp/sketch';
import { button, el } from './dom.ts';
import { maskGrid } from './landMask.ts';
import { iconMap } from './mapIcons.ts';
import { russianMap } from './mapWords.ts';

const CELL = 40;
const SVG = 'http://www.w3.org/2000/svg';

export interface MapView {
  readonly root: HTMLElement;
  /** Перерисовать снимок державы; прокрутка и выбранная клетка остаются. */
  show(game: Game, me: PowerId): void;
  /** Подсветить клетки: куда можно отдать приказ. Ни одной не видно — карта едет к первой. Пустой список снимает подсветку. */
  hint(cells: readonly { x: number; y: number }[]): void;
  /** Обвести клетку и поставить её посередине. */
  look(cell: { x: number; y: number }): void;
}

export function mapView(onCell: (x: number, y: number) => void): MapView {
  let world: World | null = null;
  let closed = '';
  const box = el('div', { className: 'map' });
  let zoom = 1;
  let picked: string | null = null;
  let hinted: readonly string[] = [];

  const svg = (): SVGSVGElement | null => box.querySelector('svg');
  const fit = (): void => {
    const s = svg();
    if (!s) return;
    s.style.width = `${Number(s.getAttribute('width')) * zoom}px`;
    s.style.height = 'auto';
  };
  const frame = (s: SVGSVGElement, key: string, more: Record<string, string>): void => {
    const cell = s.querySelector(`[data-cell="${key}"]`);
    if (!cell) return;
    const rect = document.createElementNS(SVG, 'rect');
    for (const a of ['x', 'y', 'width', 'height']) rect.setAttribute(a, cell.getAttribute(a) ?? '0');
    Object.entries({ class: 'app-mark', fill: 'none', 'stroke-width': '4', 'pointer-events': 'none', ...more }).forEach(([k, v]) => rect.setAttribute(k, v));
    rect.style.filter = 'drop-shadow(0 0 2px #000)';
    s.append(rect);
  };
  const mark = (): void => {
    const s = svg();
    if (!s) return;
    s.querySelectorAll('.app-mark').forEach((old) => old.remove());
    for (const key of hinted) frame(s, key, { stroke: '#ffd400', 'stroke-dasharray': '6 4' });
    if (picked) frame(s, picked, { stroke: '#fff' });
  };

  box.addEventListener('click', (event) => {
    const cell = (event.target as Element).closest('[data-cell]');
    if (!cell) return;
    picked = cell.getAttribute('data-cell')!;
    mark();
    const at = cell.getBoundingClientRect();
    const [x, y] = picked.split(',').map(Number) as [number, number];
    onCell(x, y);
    // Карточка выросла и закрыла клетку — карта подвигается ровно настолько, чтобы клетка осталась видна.
    const over = at.bottom - box.getBoundingClientRect().bottom + 4;
    if (over > 0) box.scrollBy(0, over);
  });

  /** Клетку — в середину окна. */
  const center = ({ x, y }: { x: number; y: number }): void => box.scrollTo((x + 0.5) * CELL * zoom - box.clientWidth / 2, (y + 0.5) * CELL * zoom - box.clientHeight / 2);
  const visible = ({ x, y }: { x: number; y: number }): boolean => {
    const [left, top, size] = [x * CELL * zoom - box.scrollLeft, y * CELL * zoom - box.scrollTop, CELL * zoom];
    return left >= 0 && top >= 0 && left + size <= box.clientWidth && top + size <= box.clientHeight;
  };
  const scale = (by: number): void => {
    const was = zoom;
    const middle = [box.scrollLeft + box.clientWidth / 2, box.scrollTop + box.clientHeight / 2] as const;
    zoom = Math.min(2, Math.max(0.25, zoom * by));
    fit();
    // Середина экрана остаётся на той же клетке.
    const k = zoom / was;
    box.scrollTo(middle[0] * k - box.clientWidth / 2, middle[1] * k - box.clientHeight / 2);
  };
  const root = el('div', { className: 'mapwrap' }, box, el('div', { className: 'zoom' }, button('+', () => scale(1.25)), button('−', () => scale(0.8))));

  return {
    root,
    hint(cells) {
      hinted = cells.map(({ x, y }) => `${x},${y}`);
      mark();
      if (cells[0] && !cells.some(visible)) center(cells[0]);
    },
    look(cell) {
      picked = `${cell.x},${cell.y}`;
      mark();
      center(cell);
    },
    show(now, me) {
      const first = !svg();
      const board = viewFor(now, me);
      if (!world || closed !== board.hidden.join()) world = generateWorld(maskGrid(now.grid, board.hidden));
      closed = board.hidden.join();
      setBoard(world, board);
      box.innerHTML = iconMap(russianMap(renderWorld(world, { cell: CELL })));
      fit();
      mark();
      // Первый показ — со своей столицей посередине.
      const home = first && board.towns.find((t) => t.type === 'capital' && board.owners[t.province] === me);
      if (home) requestAnimationFrame(() => center(home));
    },
  };
}
