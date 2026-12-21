// Правая панель карты: кнопки, мини-карта, страна с ходом и карточка под ними. На узком телефоне панели нет: её части расходятся по экрану (`index.html`), а мини-карту и масштаб открывает кнопка.
import { brass, button, el, fill } from './dom.ts';

export interface SideParts {
  readonly mini: HTMLElement;
  readonly card: HTMLElement;
  zoom(factor: number): void;
  home(): void;
  report(): void;
  /** Меню партии: вернуться, выйти к началу, сдаться. */
  menu(): void;
}

export interface SidePanel {
  readonly root: HTMLElement;
  readonly tools: HTMLElement;
  /** Полоса под мини-картой: флаг, страна, год и ход, области и казна. */
  realm(country: string, flag: string, when: string, sums: readonly HTMLElement[]): void;
}

export function sidePanel({ mini, card, zoom, home, report, menu }: SideParts): SidePanel {
  const tools = el('div', { className: 'tools' }, brass('exit', 'Меню партии: сообщить об ошибке, выйти к началу, сдаться', menu), brass('zoom-in', 'Ближе', () => zoom(1.25)), brass('zoom-out', 'Дальше', () => zoom(0.8)), brass('home', 'К столице', home), brass('log', 'Итог хода', report), brass('map', 'Мини-карта и масштаб', () => void root.classList.toggle('open')));
  const place = el('div', { className: 'land-of' });
  const pull = button('', () => {
    const shut = root.classList.toggle('shut');
    pull.title = pull.ariaLabel = shut ? 'Открыть панель' : 'Убрать панель';
  }, 'pull');
  pull.title = pull.ariaLabel = 'Убрать панель';
  const root = el('aside', { className: 'side' }, pull, tools, mini, place, card);
  return {
    root,
    tools,
    realm: (country, flag, when, sums) => void fill(place, el('img', { className: 'flag', src: flag, alt: '' }), el('div', {}, el('b', { textContent: country }), el('span', { textContent: when })), el('div', { className: 'sums' }, ...sums)),
  };
}
