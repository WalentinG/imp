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

/** Кого выбрали: вид отряда или флот. */
export interface Chosen extends Cell {
  readonly owner: string;
  readonly kind: string;
}

/** Картинка и её место в клетках. */
export interface Portrait extends Cell {
  readonly image: string;
  readonly width: number;
  readonly height: number;
}

/** То, чем пользуется экран; полный список — `packages/atlas/README.md`. */
export interface AtlasMap {
  open(grid: Grid, options?: { keepView?: boolean }): void;
  show(board: MapBoard): void;
  look(x: number, y: number, zoom?: number): void;
  reveal(x: number, y: number): void;
  zoomBy(factor: number): void;
  /** Выбранный отряд или флот крупно и с сиянием; нет на клетке — null. */
  portrait(at: Chosen): Portrait | null;
  /** Краска владельца на карте. */
  color(owner: string): string | null;
}

declare const Atlas: { openMap(options: { onCell(cell: Cell): void; onView(at: Camera): void; frame: boolean; spare: number }): Promise<AtlasMap> };

/** Канвы живут дольше экрана партии: новый экран забирает их себе. */
export const canvases = el('div', { className: 'map' }, el('canvas', { id: 'land' }), el('canvas', { id: 'map' }));

/** Запас карты за краями окна, точек: столько она едет готовой картинкой, без перерисовки. */
const SPARE = 192;

let script: Promise<void> | null = null;
let map: Promise<AtlasMap> | null = null;
let ready: AtlasMap | null = null;
let opened = '';
let onCell: (cell: Cell) => void = () => {};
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
  const opening = Atlas.openMap({ onCell: (cell) => onCell(cell), onView: (at) => onView(at), frame: false, spare: SPARE });
  if (away) canvases.remove();
  return opening;
}

/** Готовая карта; касания с этой минуты получает `tap`, положение камеры — `view`. После ошибки можно позвать снова. */
export function atlasMap(tap: (cell: Cell) => void, view: (at: Camera) => void): Promise<AtlasMap> {
  [onCell, onView] = [tap, view];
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
