// Карта `@imp/atlas` на странице: один скрипт, одна пара канв и один разбор картинок на все партии.
// Скрипт весит 11 МБ, поэтому он отдельным файлом `map.js`, а не внутри `app.js`.
import type { Grid } from '@imp/rules';
import { el } from './dom.ts';
import type { MapBoard } from './mapData.ts';

interface Cell {
  readonly x: number;
  readonly y: number;
}

/** Где на канве угол клетки 0,0 и сколько точек в стороне клетки. */
export interface Camera {
  readonly left: number;
  readonly top: number;
  readonly cell: number;
}

/** Клетка, которой коснулись или над которой курсор; `ship` — флот, чей корабль нарисован здесь на воде. */
export interface Spot extends Cell {
  readonly ship?: Chosen | null;
  /** Отряд или полк (`army`), в чью фигуру попали: она бывает нарисована и над соседней клеткой. */
  readonly who?: Chosen | null;
  /** Карта отдалена: вместо фигур знаки, и касание клетки со своим отрядом — это касание отряда. */
  readonly far?: boolean;
}

/** Кого выбрали: вид отряда, `army` — полки, `fleet` — флот. */
export interface Chosen extends Cell {
  readonly owner: string;
  readonly kind: string;
}

/** Подставка фигуры или ватерлиния корабля, в клетках; `flat: false` — издали, круг простого знака. */
export interface Foot extends Cell {
  readonly rx: number;
  readonly ry: number;
  readonly flat: boolean;
  /** У корабля: откуда на носу идёт якорный канат. */
  readonly bow?: Cell;
  /** Куда упал якорь: его кольцо, на воде. */
  readonly drop?: Cell;
}

/** Картинка и её место в клетках. */
export interface Portrait extends Cell {
  readonly image: string;
  readonly width: number;
  readonly height: number;
}

/** Найденная руда, нарисованная на карте: середина и ширина рисунка в клетках. */
export interface Find extends Cell {
  readonly ore: string;
  readonly width: number;
}

/** То, чем пользуется экран; полный список — `packages/atlas/README.md`. */
export interface AtlasMap {
  open(grid: Grid, options?: { keepView?: boolean }): void;
  show(board: MapBoard): void;
  look(x: number, y: number, zoom?: number): void;
  /** Камера, какой её сообщает `onView`: шаг плавного переезда. */
  camera(at: Camera): void;
  /** Перед переездом к мелкому масштабу: нарисовать кадр цели, пока карта стоит; `false` — он не закроет нынешнее место. */
  ready(goal: Camera): boolean;
  zoomBy(factor: number): void;
  /** Отряд, полки (`kind: 'army'`) или флот (`'fleet'`) в `grow` раз крупнее, с белой каймой (`glow`) или без; нет на клетке — null. */
  portrait(at: Chosen, look?: { grow?: number; glow?: boolean }): Portrait | null;
  /** Кадры работающего отряда: сам он на карте не нарисован; не работает или издали — null. */
  frames(at: Chosen, glow?: boolean): readonly Portrait[] | null;
  /** Найденная руда без шахты. */
  finds(): readonly Find[];
  /** Где стоит фигура; нет на клетке — null. */
  foot(at: Chosen): Foot | null;
  /** Тот же отряд на клетке, откуда он уходит: серый силуэт; `look` — другой вид. */
  ghost(at: Chosen, from: Cell, look?: { grow?: number; glow?: boolean; grey?: boolean }): (Portrait & { readonly foot: Foot }) | null;
  /** Белая кайма вокруг города на клетке; города нет — null. */
  townGlow(x: number, y: number): Portrait | null;
  /** Тончайшая кайма вокруг домиков клетки; постройки нет — null. */
  houseGlow(x: number, y: number): Portrait | null;
  /** Контур клеток той же линией, что у границ: путь SVG в клетках. */
  outline(cells: readonly Cell[]): string;
  /** Краска владельца на карте. */
  color(owner: string): string | null;
}

declare const Atlas: { openMap(options: { onCell(cell: Spot): void; onHover(cell: Spot | null): void; onView(at: Camera): void; frame: boolean; spare: number }): Promise<AtlasMap> };

/** Канвы живут дольше экрана партии: новый экран забирает их себе. */
export const canvases = el('div', { className: 'map' }, el('canvas', { id: 'land' }), el('canvas', { id: 'map' }));

/** Запас карты за краями окна, точек: столько она едет готовой картинкой, без перерисовки. */
export const SPARE = 192;

let script: Promise<void> | null = null;
let map: Promise<AtlasMap> | null = null;
let ready: AtlasMap | null = null;
let opened = '';
let onCell: (cell: Spot) => void = () => {};
let onHover: (cell: Spot | null) => void = () => {};
let onView: (at: Camera) => void = () => {};

/** Начать загрузку заранее, пока игрок выбирает страну. Повторный вызов ничего не грузит. */
export function loadAtlas(): Promise<void> {
  script ??= new Promise<void>((done, fail) => {
    const tag = el('script', { src: 'map.js', onload: () => done(), onerror: () => (tag.remove(), (script = null), fail(new Error('файл карты не загрузился, проверьте связь'))) });
    document.head.append(tag);
  });
  return script;
}

async function start(): Promise<AtlasMap> {
  await loadAtlas();
  // Atlas ищет канвы на странице; если экран партии уже закрыли, на время поиска они ложатся в конец страницы.
  const away = !canvases.isConnected;
  if (away) document.body.append(canvases);
  const opening = Atlas.openMap({ onCell: (cell) => onCell(cell), onHover: (cell) => onHover(cell), onView: (at) => onView(at), frame: false, spare: SPARE });
  if (away) canvases.remove();
  return opening;
}

/** Готовая карта; касания с этой минуты получает `tap`, положение камеры — `view`. После ошибки можно позвать снова. */
export function atlasMap(tap: (cell: Spot) => void, hover: (cell: Spot | null) => void, view: (at: Camera) => void): Promise<AtlasMap> {
  [onCell, onHover, onView] = [tap, hover, view];
  map ??= start().then((opened) => (ready = opened)).catch((error: unknown) => {
    map = null;
    throw error;
  });
  return map;
}

/** Краска страны на карте; карта ещё не открыта или страны не знает — `null`. */
export const mapColor = (owner: string): string | null => ready?.color(owner) ?? null;

/** Земля считается, только если она другая: новая партия в другом мире или открылись клетки Нового Света. */
export function openLand(on: AtlasMap, grid: Grid, keepView: boolean): void {
  const land = JSON.stringify(grid);
  if (land === opened) return;
  opened = '';
  on.open(grid, { keepView });
  opened = land;
}
