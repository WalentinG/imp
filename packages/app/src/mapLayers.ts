// Слои страницы поверх канв карты: блеск, работающие, подставки ждущих, отметки. Каждый помнит свою последнюю строку: та же строка в DOM не пишется — браузер не разбирает картинки заново.
import { SPARE, type Camera } from './atlas.ts';
import { el } from './dom.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** Писать в узел только другую строку; `true` — записано. */
export function kept(node: Element): (html: string) => boolean {
  let last = '';
  return (html) => {
    if (html === last) return false;
    node.innerHTML = last = html;
    return true;
  };
}

export interface MapLayers {
  /** Снизу вверх: блеск, работающие, подставки, отметки. */
  readonly nodes: readonly Element[];
  /** Группа отметок: сюда же встаёт картинка переезда. */
  readonly marked: SVGGElement;
  /** Работающие: их кадры меняет `beatWorkers`. */
  readonly crew: SVGGElement;
  readonly write: Readonly<Record<'glass' | 'rings' | 'crew', (html: string) => boolean>>;
  /** Отметки частями (`markParts`), снизу вверх: у каждой своя группа, пишется только сменившаяся. */
  pens(parts: readonly string[]): void;
  /** Вспышки, каждая своей строкой: прежние узлы остаются, их круг не начинается заново. */
  stars(tags: readonly string[]): void;
  /** Тень закрытых клеток. */
  veil(path: string): void;
  /** Ширина карты по кругу, в клетках рисунка: копии слева и справа; 0 — плоская, копий нет. */
  wrap(round: number, cell: number): void;
  /** Слои нарисованы при этой камере; `true` — масштаб другой. */
  place(at: Camera, cell: number): boolean;
  /** Сдвиг готовых слоёв целиком, точек. */
  slide(dx: number, dy: number): void;
}

export function mapLayers(): MapLayers {
  const svg = (): SVGSVGElement => {
    const node = document.createElementNS(SVG, 'svg');
    node.setAttribute('class', 'marks');
    Object.assign(node.style, { inset: `${-SPARE}px`, width: `calc(100% + ${2 * SPARE}px)`, height: `calc(100% + ${2 * SPARE}px)` });
    return node;
  };
  const g = (into: Element): SVGGElement => into.appendChild(document.createElementNS(SVG, 'g'));
  const layer = svg();
  const moving = g(layer);
  const veil = moving.appendChild(document.createElementNS(SVG, 'path'));
  const marked = g(moving);
  const [pens, glass] = [g(marked), g(marked)];
  // Подставки ждущих — отдельный слой под отметками: он мигает целиком, и остальное из-за него не рисуется заново.
  const pulse = svg();
  pulse.classList.add('pulse');
  const beat = g(pulse);
  const beats = g(beat);
  // Кто работает — ещё ниже: кадры меняются сами, отметки и подставки при этом стоят.
  const yard = svg();
  const site = g(yard);
  const crew = g(site);
  // Блеск алмазов — под всеми.
  const gleams = el('div', { className: 'gleams' });
  gleams.style.inset = `${-SPARE}px`;
  /** На карте по кругу отметки повторены слева и справа: у шва видно обе стороны. */
  const repeat = (of: SVGGElement, id: string): SVGUseElement[] => {
    of.id = id;
    return [0, 1].map(() => {
      const copy = of.parentNode!.appendChild(document.createElementNS(SVG, 'use'));
      copy.setAttribute('href', `#${id}`);
      return copy;
    });
  };
  const echoes = [repeat(marked, 'marked'), repeat(beats, 'beats'), repeat(crew, 'crew')];
  const slid = [layer, pulse, yard, gleams];
  let [shade, turn, size, slide] = ['', '', '', ''];
  let lit = new Map<string, Element>();
  const inks: ((html: string) => boolean)[] = [];
  return {
    nodes: [gleams, yard, pulse, layer],
    marked,
    crew,
    write: { glass: kept(glass), rings: kept(beats), crew: kept(crew) },
    pens(parts) {
      parts.forEach((part, n) => (inks[n] ??= kept(g(pens)))(part));
    },
    stars(tags) {
      const next = new Map<string, Element>();
      for (const tag of tags) {
        if (next.has(tag)) continue;
        const old = lit.get(tag);
        if (!old) gleams.insertAdjacentHTML('beforeend', tag);
        next.set(tag, old ?? gleams.lastElementChild!);
      }
      for (const [tag, node] of lit) if (!next.has(tag)) node.remove();
      lit = next;
    },
    veil(path) {
      if (path !== shade) veil.setAttribute('d', (shade = path));
    },
    wrap(round, cell) {
      if (turn === (turn = `${round},${cell}`)) return;
      for (const copies of echoes) copies.forEach((copy, i) => {
        copy.style.display = round ? '' : 'none';
        copy.setAttribute('x', String((i ? round : -round) * cell));
      });
    },
    place(at, cell) {
      const scale = `scale(${at.cell / cell})`;
      for (const group of [moving, beat, site]) group.setAttribute('transform', `translate(${at.left + SPARE} ${at.top + SPARE}) ${scale}`);
      return size !== (size = scale);
    },
    slide(dx, dy) {
      const next = dx || dy ? `translate(${dx}px,${dy}px)` : '';
      if (next === slide) return;
      slide = next;
      for (const node of slid) node.style.transform = next;
    },
  };
}
