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
}

/** `onCell` получает клетку и её описание из схемы. */
export function mapView(game: Game, onCell: (x: number, y: number, about: string) => void): MapView {
  const world: World = generateWorld(game.grid);
  const box = el('div', { className: 'map' });
  let zoom = 1;
  let picked: string | null = null;

  const svg = (): SVGSVGElement | null => box.querySelector('svg');
  const fit = (): void => {
    const s = svg();
    if (!s) return;
    s.style.width = `${Number(s.getAttribute('width')) * zoom}px`;
    s.style.height = 'auto';
  };
  const mark = (): void => {
    const s = svg();
    s?.querySelector('#app-picked')?.remove();
    const cell = picked && s?.querySelector(`[data-cell="${picked}"]`);
    if (!s || !cell) return;
    const frame = document.createElementNS(SVG, 'rect');
    for (const a of ['x', 'y', 'width', 'height']) frame.setAttribute(a, cell.getAttribute(a) ?? '0');
    Object.entries({ id: 'app-picked', fill: 'none', stroke: '#fff', 'stroke-width': '4', 'paint-order': 'stroke' }).forEach(([k, v]) => frame.setAttribute(k, v));
    frame.style.filter = 'drop-shadow(0 0 2px #000)';
    s.append(frame);
  };

  box.addEventListener('click', (event) => {
    const cell = (event.target as Element).closest('[data-cell]');
    if (!cell) return;
    picked = cell.getAttribute('data-cell')!;
    mark();
    const [x, y] = picked.split(',').map(Number) as [number, number];
    onCell(x, y, cell.querySelector('title')?.textContent ?? '');
  });

  const scale = (by: number): void => {
    zoom = Math.min(2, Math.max(0.25, zoom * by));
    fit();
  };
  const root = el('div', { className: 'mapwrap' }, box, el('div', { className: 'zoom' }, button('+', () => scale(1.25)), button('−', () => scale(0.8))));

  return {
    root,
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
