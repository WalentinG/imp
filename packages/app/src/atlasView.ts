// Карта-атлас на экране: «Страны», «Власть», итог хода и «Начало». Земля считается один раз за ход и размер, выбор страны меняет только обводку. Вид — countries.css.
import type { Game, PowerId } from '@imp/rules';
import { sheetOf, type Sheet, type World } from './atlasCells.ts';
import { atlasLand, type AtlasLand } from './atlasLand.ts';
import { nameSpots } from './atlasNames.ts';
import { paintAtlas, paintPicked } from './atlasPaint.ts';
import { el, fill } from './dom.ts';
import { powerName } from './words.ts';

export interface AtlasScene {
  /** Партия глазами игрока. */
  readonly seen: Game;
  readonly me: PowerId;
  readonly world: World;
  readonly picked: string;
  color(id: string): string;
  /** Знак над именем страны. */
  badge?(id: string): HTMLElement | null;
  /** Вторая строка имени: хозяин колонии. */
  under?(id: string): string;
  /** Клетки городов, которые надо показать, и краска. */
  readonly towns?: readonly { readonly x: number; readonly y: number; readonly color: string }[];
  /** Свои знаки на клетках: мечи боёв. */
  readonly marks?: readonly { readonly x: number; readonly y: number; readonly node: HTMLElement }[];
  /** Лист крупнее своего окна (`--zoom` в стилях): какая клетка в нём посередине. */
  readonly near?: { readonly x: number; readonly y: number };
  /** Дело в руке: курсор над страной, а над морем — `null`. */
  aim?(id: string | null): string;
  /** Имя бледное: делу в руке страна не подходит. */
  faded?(id: string): boolean;
  /** Касание знака приказа (`.plan`): снять его. */
  lift?(id: string): void;
  /** Касание страны; без него карта только показывает. */
  go?(id: string): void;
}

export interface AtlasView {
  readonly root: HTMLElement;
  show(scene: AtlasScene): void;
}

/** Больше стольких точек лист не считает: иначе ход ждёт. */
const MOST = 700_000;
/** Клетка мельче стольких точек — имена на карте мелкие. */
const TIGHT = 6;
interface Drawn { readonly sheet: Sheet; readonly land: AtlasLand }
/** Посчитанные листы хода: их делят «Договоры», «Власть» и итог. */
const ready = new WeakMap<Game, Map<string, Drawn | null>>();

function drawn({ seen, me, world }: AtlasScene, width: number, height: number): Drawn | null {
  const sheets = ready.get(seen) ?? new Map<string, Drawn | null>();
  ready.set(seen, sheets);
  const key = `${me} ${world} ${width} ${height}`;
  if (!sheets.has(key)) {
    const sheet = sheetOf(seen, me, world, width, height);
    sheets.set(key, sheet && { sheet, land: atlasLand(sheet, width, height) });
  }
  return sheets.get(key)!;
}

export function atlasView(): AtlasView {
  const [land, picked] = [el('canvas'), el('canvas')];
  const names = el('div', { className: 'at-names' });
  const marks = el('div', { className: 'at-marks' });
  const root = el('div', { className: 'atlas' }, land, picked, names, marks);
  let scene: AtlasScene | null = null;
  let now: Drawn | null = null;
  /** Что нарисовано: земля и её краски. */
  let painted: { land: AtlasLand; colors: string } | null = null;

  /** Страна под курсором: после касания курсор меняется на месте. */
  let under: string | null = null;
  const aim = (): void => void (root.style.cursor = scene?.aim?.(under) ?? '');

  const idAt = (event: MouseEvent): string | undefined => {
    if (!now) return undefined;
    const tag = (event.target as Element).closest<HTMLElement>('.at-name');
    if (tag) return tag.dataset.id;
    const box = root.getBoundingClientRect();
    const { width, height, own, owners } = now.land;
    const [x, y] = [Math.floor(((event.clientX - box.left) / box.width) * width), Math.floor(((event.clientY - box.top) / box.height) * height)];
    return x < 0 || y < 0 || x >= width || y >= height ? undefined : owners[own[y * width + x]!];
  };
  root.addEventListener('click', (e) => {
    // У имени свой ответ.
    if ((e.target as Element).closest('.at-name')) return;
    const id = idAt(e);
    if (id) scene?.go?.(id);
  });
  // «Горячий текст»: чья земля под курсором.
  root.addEventListener('mousemove', (e) => {
    const id = idAt(e);
    root.classList.toggle('can', !!id && !!scene?.go);
    if (under !== (id ?? null)) {
      under = id ?? null;
      aim();
    }
    const said = id ? powerName(id) : '';
    if (said === (root.dataset.hot ?? '')) return;
    if (said) root.dataset.hot = said; else delete root.dataset.hot;
    root.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  });

  function draw(): void {
    const [w, h] = [root.clientWidth, root.clientHeight];
    if (!scene || w < 40 || h < 40) return;
    const s = scene;
    const sharp = Math.min(2, (root.getBoundingClientRect().width / w) * devicePixelRatio || 1, Math.sqrt(MOST / (w * h)));
    now = drawn(s, Math.round(w * sharp), Math.round(h * sharp));
    land.hidden = picked.hidden = names.hidden = !now;
    if (!now) return;
    const { sheet, land: map } = now;
    const colors = map.owners.map(s.color).join();
    if (painted?.land !== map || painted.colors !== colors) paintAtlas(land, map, s.color);
    painted = { land: map, colors };
    paintPicked(picked, map, s.picked, (s.towns ?? []).flatMap(({ x, y, color }) => {
      const spot = sheet.at(x, y);
      return spot ? [{ ...spot, color }] : [];
    }));
    const place = (node: HTMLElement, x: number, y: number): void => void Object.assign(node.style, { left: `${(x / map.width) * 100}%`, top: `${(y / map.height) * 100}%` });
    fill(marks, ...(s.marks ?? []).flatMap(({ x, y, node }) => {
      const spot = sheet.at(x, y);
      return spot ? [(place(node, spot.x, spot.y), node)] : [];
    }));
    const middle = s.near && sheet.at(s.near.x, s.near.y);
    const box = root.parentElement;
    if (box && s.marks) {
      const shift = (full: number, seen: number, at: number): string => `${Math.min(0, Math.max(seen - full, seen / 2 - at * full))}px`;
      Object.assign(root.style, { left: shift(w, box.clientWidth, middle ? middle.x / map.width : 0.5), top: shift(h, box.clientHeight, middle ? middle.y / map.height : 0.5) });
    }
    const { powers } = s.seen.state.settings;
    const tight = sheet.side / sharp < TIGHT;
    root.classList.toggle('tight', tight);
    const type = tight ? 0.72 * sharp : sharp;
    const tags = new Map(map.owners.map((id) => [id, { badge: s.badge?.(id) ?? null, under: s.under?.(id) ?? '' }]));
    const spots = nameSpots(map, (id) => ({ width: (powerName(id).length * (powers.includes(id) ? 9.6 : 8) + 6) * type, height: (18 + (tags.get(id)!.badge ? 30 : 0) + (tags.get(id)!.under ? 13 : 0)) * type }), (id, x) => !sheet.home || !powers.includes(id) || (x >= sheet.home[0] && x <= sheet.home[1]));
    fill(names, ...spots.map(({ id, x, y }) => {
      const { badge, under } = tags.get(id)!;
      const node = s.go ? el('button', { type: 'button', className: 'at-name', onclick: (e) => ((e.target as Element).closest('.plan') && s.lift ? s.lift(id) : s.go?.(id)) }) : el('span', { className: 'at-name' });
      node.classList.toggle('big', powers.includes(id));
      node.classList.toggle('on', id === s.picked);
      node.classList.toggle('faded', !!s.faded?.(id));
      node.dataset.id = id;
      node.append(...[badge, powerName(id), under && el('small', { textContent: under })].filter((n) => !!n) as (Node | string)[]);
      place(node, x, y);
      return node;
    }));
  }

  // Место карты узнаётся после раскладки; поворот телефона и новый размер окна рисуют её заново.
  new ResizeObserver(draw).observe(root);
  return { root, show: (next) => ((scene = next), aim(), draw()) };
}
