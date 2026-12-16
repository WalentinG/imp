// Карта: схема @imp/sketch глазами державы, касание клетки по data-cell, масштаб кнопками и двумя пальцами, мини-карта.
// Земля считается заново, только когда открылись новые клетки.
import { viewFor, type Game, type Grid, type PowerId } from '@imp/rules';
import { generateWorld, renderMini, renderWorld, setBoard, type World } from '@imp/sketch';
import { button, el } from './dom.ts';
import { maskGrid } from './landMask.ts';
import { iconMap, unitArt } from './mapIcons.ts';
import { drawMarks, type Marks } from './mapMarks.ts';
import { russianMap } from './mapWords.ts';

const CELL = 48;
const SVG = 'http://www.w3.org/2000/svg';

export interface MapView {
  readonly root: HTMLElement;
  /** Перерисовать снимок державы; прокрутка и отметки остаются. */
  show(game: Game, me: PowerId): void;
  /** Отметки поверх карты: выбранная клетка, куда нажать, приказы. Меняются только названные. */
  mark(next: Partial<Marks>): void;
  /** Подвинуть карту, чтобы клетка оказалась посередине; `onlyHidden` — только если её не видно. */
  focus(x: number, y: number, onlyHidden?: boolean): void;
}

export function mapView(grid: Grid, onCell: (x: number, y: number) => void): MapView {
  let world: World | null = null;
  let closed = '';
  const box = el('div', { className: 'map' });
  const mini = el('div', { className: 'mini', title: 'Мини-карта: коснитесь, чтобы перейти' });
  const frame = el('i');
  const [width, height] = [(grid.w + 0.5) * CELL, grid.h * CELL];
  let zoom = 1;
  let home: { x: number; y: number } | null = null;
  let marks: Marks = { picked: null, hints: [], orders: [] };

  const svg = (): SVGSVGElement | null => box.querySelector('svg');
  const fit = (): void => {
    const s = svg();
    if (!s) return;
    s.style.width = `${width * zoom}px`;
    s.style.height = 'auto';
  };
  /** Рамка мини-карты — видимая часть карты. */
  const view = (): void => {
    const part = (n: number, all: number): string => `${Math.min(100, (n / (all * zoom)) * 100)}%`;
    Object.assign(frame.style, { left: part(box.scrollLeft, width), top: part(box.scrollTop, height), width: part(box.clientWidth, width), height: part(box.clientHeight, height) });
  };
  const redraw = (): void => {
    const s = svg();
    if (!s) return;
    const layer = s.querySelector('#app-marks') ?? s.appendChild(Object.assign(document.createElementNS(SVG, 'g'), { id: 'app-marks' }));
    layer.innerHTML = drawMarks(marks, CELL);
  };
  const focus = (x: number, y: number, onlyHidden = false): void => {
    const [cx, cy] = [(x + (y & 1) / 2 + 0.5) * CELL * zoom, (y + 0.5) * CELL * zoom];
    const edge = CELL * zoom;
    const seen = cx > box.scrollLeft + edge && cx < box.scrollLeft + box.clientWidth - edge && cy > box.scrollTop + edge && cy < box.scrollTop + box.clientHeight - edge;
    if (!onlyHidden || !seen) box.scrollTo(cx - box.clientWidth / 2, cy - box.clientHeight / 2);
    view();
  };
  /** Масштаб вокруг точки окна карты: она остаётся под пальцами. */
  const scale = (by: number, px = box.clientWidth / 2, py = box.clientHeight / 2): void => {
    const next = Math.min(2.5, Math.max(0.2, zoom * by));
    const [mx, my] = [(box.scrollLeft + px) / zoom, (box.scrollTop + py) / zoom];
    zoom = next;
    fit();
    box.scrollTo(mx * zoom - px, my * zoom - py);
    view();
  };

  box.addEventListener('click', (event) => {
    const key = (event.target as Element).closest('[data-cell]')?.getAttribute('data-cell');
    if (!key) return;
    const [x, y] = key.split(',').map(Number) as [number, number];
    onCell(x, y);
    // Карточка могла вырасти и закрыть клетку.
    focus(x, y, true);
  });
  box.addEventListener('scroll', view, { passive: true });

  const spread = ({ touches: [a, b] }: TouchEvent): [gap: number, x: number, y: number] => {
    const { left, top } = box.getBoundingClientRect();
    return [Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY), (a!.clientX + b!.clientX) / 2 - left, (a!.clientY + b!.clientY) / 2 - top];
  };
  let gap = 0;
  box.addEventListener('touchstart', (e) => void (gap = e.touches.length === 2 ? spread(e)[0] : 0), { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !gap) return;
    e.preventDefault();
    const [now, x, y] = spread(e);
    scale(now / gap, x, y);
    gap = now;
  }, { passive: false });

  mini.addEventListener('click', (e) => {
    const { left, top, width: w, height: h } = mini.getBoundingClientRect();
    box.scrollTo(((e.clientX - left) / w) * width * zoom - box.clientWidth / 2, ((e.clientY - top) / h) * height * zoom - box.clientHeight / 2);
  });

  const toCapital = button('⌂', () => home && focus(home.x, home.y));
  toCapital.title = 'К столице';
  const root = el('div', { className: 'mapwrap' }, box, el('div', { className: 'zoom' }, button('+', () => scale(1.25)), button('−', () => scale(0.8)), toCapital), mini);

  return {
    root,
    focus,
    mark(next) {
      marks = { ...marks, ...next };
      redraw();
    },
    show(now, me) {
      const first = !svg();
      const board = viewFor(now, me);
      if (!world || closed !== board.hidden.join()) world = generateWorld(maskGrid(now.grid, board.hidden));
      closed = board.hidden.join();
      setBoard(world, board);
      box.innerHTML = iconMap(russianMap(renderWorld(world, { cell: CELL, me, unitArt })));
      mini.innerHTML = renderMini(world, me);
      mini.append(frame);
      fit();
      redraw();
      home = board.towns.find((t) => t.type === 'capital' && board.owners[t.province] === me) ?? home;
      // Первый показ — между столицей и серединой страны: столица у берега не оставляет пол-экрана моря.
      const mine = world.land.province.flatMap((p, id) => (p && board.owners[p] === me ? [[id % grid.w, Math.floor(id / grid.w)] as const] : []));
      const middle = (i: 0 | 1, capital: number): number => Math.round((mine.reduce((sum, c) => sum + c[i], 0) / mine.length + capital) / 2);
      requestAnimationFrame(() => (first && home && mine.length ? focus(middle(0, home.x), middle(1, home.y)) : view()));
    },
  };
}
