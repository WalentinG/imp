// Карта: схема @imp/sketch, касание клетки по data-cell, масштаб. Земля считается один раз за партию.
import { viewFor, type Game, type PowerId } from '@imp/rules';
import { generateWorld, renderWorld, setBoard, type World } from '@imp/sketch';
import { button, el } from './dom.ts';

const CELL = 40;
const SVG = 'http://www.w3.org/2000/svg';

export interface MapView {
  readonly root: HTMLElement;
  /** Перерисовать снимок державы; прокрутка и выбранная клетка остаются. */
  show(game: Game, me: PowerId): void;
  /** Подсветить клетки: куда можно отдать приказ. Пустой список снимает подсветку. */
  hint(cells: readonly { x: number; y: number }[]): void;
}

export function mapView(game: Game, onCell: (x: number, y: number) => void): MapView {
  const world: World = generateWorld(game.grid);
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
    const [x, y] = picked.split(',').map(Number) as [number, number];
    onCell(x, y);
  });

  const scale = (by: number): void => {
    zoom = Math.min(2, Math.max(0.25, zoom * by));
    fit();
  };
  const root = el('div', { className: 'mapwrap' }, box, el('div', { className: 'zoom' }, button('+', () => scale(1.25)), button('−', () => scale(0.8))));

  return {
    root,
    hint(cells) {
      hinted = cells.map(({ x, y }) => `${x},${y}`);
      mark();
    },
    show(now, me) {
      const first = !svg();
      const board = viewFor(now, me);
      setBoard(world, board);
      box.innerHTML = renderWorld(world, { cell: CELL });
      fit();
      mark();
      // Первый показ — со своей столицей посередине.
      const home = first && board.towns.find((t) => t.type === 'capital' && board.owners[t.province] === me);
      if (home) requestAnimationFrame(() => box.scrollTo((home.x + 0.5) * CELL * zoom - box.clientWidth / 2, (home.y + 0.5) * CELL * zoom - box.clientHeight / 2));
    },
  };
}
