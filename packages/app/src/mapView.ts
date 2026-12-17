// Вкладка «Карта»: загрузка и ошибки, снимок державы, отметки поверх, кнопки масштаба, мини-карта. Рисует `@imp/atlas` (`atlas.ts`).
import type { Game, PowerId } from '@imp/rules';
import { atlasMap, canvases, openLand, type AtlasMap, type Camera } from './atlas.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { draftBoard, draftMarks, type Mark } from './draftMarks.ts';
import { mapData, middleOf, type MapBoard } from './mapData.ts';
import { drawMarks, veilPath, type Marks } from './mapMarks.ts';
import { miniMap } from './miniMap.ts';
import { clearOf, freeMiddle, type Box } from './mapRoom.ts';

/** Клетка на первом показе — около 45 точек экрана: в неё попадает палец. */
const ZOOM = 0.7;
/** Сторона клетки, в которой рисует `drawMarks`. */
const CELL = 40;
const SVG = 'http://www.w3.org/2000/svg';

export interface MapView {
  readonly root: HTMLElement;
  /** Показать снимок державы и приказы черновика на нём; место на карте и отметки остаются. Другой черновик землю не пересчитывает. */
  show(game: Game, me: PowerId, draft: Draft): void;
  /** Отметки поверх карты: выбранная клетка, куда нажать, приказы. Меняются только названные. */
  mark(next: Partial<Marks>): void;
  /** Подвинуть карту, чтобы клетка оказалась посередине; `onlyHidden` — только если её не видно. До первого показа запоминается последний вызов. */
  focus(x: number, y: number, onlyHidden?: boolean): void;
}

/** `covers` — что лежит поверх карты: под ним клетку не видно. */
export function mapView(onCell: (x: number, y: number) => void, covers: () => readonly HTMLElement[]): MapView {
  let map: AtlasMap | null = null;
  let last: { game: Game; me: PowerId } | null = null;
  /** Приказы, которые видно на карте, и снимок без них. */
  let planned: readonly Mark[] = [];
  let bare: MapBoard | null = null;
  let marks: Marks = { picked: null, chosen: null, hints: [], orders: [] };
  let at: Camera = { left: 0, top: 0, cell: 1 };
  let home: { x: number; y: number } | null = null;
  let first = true;
  /** Камера первого показа известна; до неё `focus` ждёт в `wanted`. */
  let placed = false;
  /** Первый показ уже сдвинут на середину свободного места. */
  let centred = false;
  let wanted: Parameters<MapView['focus']> | null = null;

  const layer = document.createElementNS(SVG, 'svg');
  layer.setAttribute('class', 'marks');
  const moving = layer.appendChild(document.createElementNS(SVG, 'g'));
  const veil = moving.appendChild(document.createElementNS(SVG, 'path'));
  const pens = moving.appendChild(document.createElementNS(SVG, 'g'));
  const mini = miniMap((x, y) => map?.look(x, y));
  const status = el('div', { className: 'mapnote' });
  const toCapital = button('⌂', () => home && map?.look(home.x, home.y));
  toCapital.title = 'К столице';
  const zoom = el('div', { className: 'zoom' }, button('+', () => map?.zoomBy(1.25)), button('−', () => map?.zoomBy(0.8)), toCapital);
  const root = el('div', { className: 'mapwrap' }, canvases, layer, zoom, mini.root, status);

  const say = (text: string, ...more: HTMLElement[]): void => {
    fill(status, el('p', { textContent: text }), ...more);
    status.hidden = false;
  };
  const failed = (error: unknown): void => {
    const reason = error instanceof Error ? error.message : String(error);
    if (/WebGL/.test(reason)) return say('Карту не показать: ей нужен WebGL 2, а в этом браузере его нет или он выключен. Обновите браузер или откройте игру в другом. Партия сохранена, остальные вкладки работают.');
    say(`Карту не показать: ${reason}. Партия сохранена.`, button('Повторить', load));
  };

  /** Что закрывает карту, в точках канвы; чего на экране нет или что лежит рядом с картой, не в счёт. */
  const covered = (): Box[] => {
    const own = canvases.getBoundingClientRect();
    return covers().map((node) => node.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.right > own.left && b.left < own.right && b.top < own.bottom - 1 && b.bottom > own.top + 1)
      .map((b) => ({ left: b.left - own.left, top: b.top - own.top, right: b.right - own.left, bottom: b.bottom - own.top }));
  };
  /** Сдвинуть карту на столько точек экрана. */
  const shift = (dx: number, dy: number): void => {
    const y = (canvases.clientHeight / 2 - dy - at.top) / at.cell - 0.5;
    map?.look((canvases.clientWidth / 2 - dx - at.left) / at.cell - 0.5 - (y & 1) / 2, y);
  };

  /** Камера сдвинулась: отметки и рамка мини-карты едут за ней. */
  const follow = (camera: Camera): void => {
    at = camera;
    moving.setAttribute('transform', `translate(${at.left} ${at.top}) scale(${at.cell / CELL})`);
    mini.frame(at, canvases.clientWidth, canvases.clientHeight);
    // Кадр до первого показа (`first`) снят ещё не у столицы.
    if (first || placed) return;
    if (!centred) {
      centred = true;
      const [w, h] = [canvases.clientWidth, canvases.clientHeight];
      const { x, y } = freeMiddle(w, h, covered());
      if (Math.hypot(x - w / 2, y - h / 2) > 1) return shift(x - w / 2, y - h / 2);
    }
    placed = true;
    if (wanted) focus(...wanted);
  };
  const focus = (x: number, y: number, onlyHidden = false): void => {
    if (!placed) {
      wanted = [x, y, onlyHidden];
      return;
    }
    const [cx, cy] = [at.left + (x + (y & 1) / 2 + 0.5) * at.cell, at.top + (y + 0.5) * at.cell];
    const inside = cx > 0 && cy > 0 && cx < canvases.clientWidth && cy < canvases.clientHeight + at.cell;
    const [w, h, over] = [canvases.clientWidth, canvases.clientHeight, covered()];
    if (onlyHidden && inside) {
      // Под карточкой или рамкой — сдвиг ровно из-под неё; у самого края окна — ровно в окно.
      const { x: dx, y: dy } = clearOf({ x: cx, y: cy }, at.cell, over);
      if (dx || dy) shift(dx, dy);
      else map?.reveal(x, y);
      return;
    }
    const to = freeMiddle(w, h, over);
    shift(to.x - cx, to.y - cy);
  };

  const pen = (): void => void (pens.innerHTML = drawMarks(marks, CELL, marks.chosen && map?.portrait(marks.chosen)));
  const draw = (): void => {
    if (!map || !last) return;
    const { game, me } = last;
    try {
      const { grid, board } = mapData(game, me);
      openLand(map, grid, !first);
      bare = board;
      map.show(draftBoard(board, seenOf(last), me, planned));
      veil.setAttribute('d', veilPath(board.hidden, CELL));
      mini.show(game, board, me, map.color);
      home = board.towns.find((t) => t.type === 'capital' && board.owners[t.province] === me) ?? home;
      // Первый показ — между столицей и серединой страны: столица у берега не оставляет пол-экрана моря.
      const middle = middleOf(game, board, me);
      if (first && home && middle) map.look(Math.round((home.x + middle.x) / 2), Math.round((home.y + middle.y) / 2), ZOOM);
      first = false;
      pen();
      status.hidden = true;
    } catch (error) {
      failed(error);
    }
  };

  function load(): void {
    say('Загружаю карту: 11 МБ, один раз…');
    const tap = ({ x, y }: { x: number; y: number }): void => {
      onCell(x, y);
      // Карточка могла вырасти и закрыть клетку.
      focus(x, y, true);
    };
    atlasMap(tap, follow).then((ready) => {
      // Пока карта грузилась, экран могли сменить: канвы уже у другого.
      if (!root.contains(canvases)) return;
      map = ready;
      draw();
    }, failed);
  }
  // Телефон может отобрать у карты видеопамять, пока игра в фоне.
  canvases.firstElementChild!.addEventListener('webglcontextlost', () => say('Браузер выгрузил карту из памяти. Партия сохранена.', button('Открыть заново', () => location.reload())));
  load();

  return {
    root,
    focus,
    mark(next) {
      marks = { ...marks, ...next };
      pen();
    },
    show(game, me, draft) {
      const same = last?.game === game && last.me === me;
      last = { game, me };
      const marks = draftMarks(seenOf(last), me, draft);
      if (same && JSON.stringify(marks) === JSON.stringify(planned)) return;
      planned = marks;
      if (same && map && bare) map.show(draftBoard(bare, seenOf(last), me, marks));
      else draw();
    },
  };
}
