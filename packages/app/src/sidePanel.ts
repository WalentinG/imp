// Правая панель карты: кнопки, мини-карта, страна с ходом и карточка под ними. На узком телефоне панели нет: её части расходятся по экрану (`index.html`).
import { button, el, fill } from './dom.ts';

export interface SideParts {
  readonly mini: HTMLElement;
  readonly card: HTMLElement;
  zoom(factor: number): void;
  home(): void;
  report(): void;
  exit(): void;
}

export interface SidePanel {
  readonly root: HTMLElement;
  /** Полоса под мини-картой: флаг, страна, год и ход, области и казна. */
  realm(country: string, flag: string, when: string, sums: readonly HTMLElement[]): void;
}

export function sidePanel({ mini, card, zoom, home, report, exit }: SideParts): SidePanel {
  const tool = (name: string, label: string, go: () => void): HTMLElement => {
    const node = button('', go, `tool ${name}`);
    node.title = node.ariaLabel = label;
    node.append(el('img', { src: `art/frame/${name}.svg`, alt: '' }));
    return node;
  };
  const tools = el('div', { className: 'tools' }, tool('exit', 'Выйти к началу, партия сохранена', exit), tool('zoom-in', 'Ближе', () => zoom(1.25)), tool('zoom-out', 'Дальше', () => zoom(0.8)), tool('home', 'К столице', home), tool('log', 'Итог хода', report));
  const place = el('div', { className: 'land-of' });
  const pull = button('', () => {
    const shut = root.classList.toggle('shut');
    pull.title = pull.ariaLabel = shut ? 'Открыть панель' : 'Убрать панель';
  }, 'pull');
  pull.title = pull.ariaLabel = 'Убрать панель';
  const root = el('aside', { className: 'side' }, pull, tools, mini, place, card);
  return {
    root,
    realm: (country, flag, when, sums) => void fill(place, el('img', { className: 'flag', src: flag, alt: '' }), el('div', {}, el('b', { textContent: country }), el('span', { textContent: when })), el('div', { className: 'sums' }, ...sums)),
  };
}
