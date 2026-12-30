// Меню внизу: шёлковая лента с золотыми знаками экранов и песочными часами «Закончить ход». Одно и то же, на одном месте, на карте и на всех экранах; на карту ведёт «Назад» каркаса.
import { button, el } from './dom.ts';

/** Экраны меню и их знаки `art/shell/<файл>.svg`. */
const SIGNS = { Перевозка: 'm_haul', Хозяйство: 'm_eco', Рынок: 'm_mkt', Страны: 'm_cty', Наука: 'm_sci' } as const;
export type Tab = keyof typeof SIGNS;
export const TABS = Object.keys(SIGNS) as Tab[];

export interface MenuRibbon {
  readonly root: HTMLElement;
  /** Выделить открытый экран; карта — `null`. */
  mark(tab: Tab | null): void;
  /** Часы: сколько ждут приказа; партия окончена — не нажать. */
  turn(waiting: number, over: boolean): void;
  /** Ход считается: часы переворачиваются, пока не скажут хватит. */
  flip(on: boolean): void;
}

export function menuRibbon(open: (tab: Tab) => void, endTurn: () => void): MenuRibbon {
  const items = TABS.map((name) => {
    const b = button('', () => open(name));
    b.title = b.ariaLabel = name;
    b.append(el('img', { src: `art/shell/${SIGNS[name]}.svg`, alt: '' }));
    return b;
  });
  const badge = el('b');
  const end = button('', endTurn, 'turn');
  end.append(el('img', { src: 'art/frame/turn.svg', alt: '' }), badge);
  return {
    root: el('footer', { className: 'dock' }, el('nav', { ariaLabel: 'Экраны игры' }, ...items), end),
    mark(tab) {
      items.forEach((item, i) => {
        item.classList.toggle('on', TABS[i] === tab);
        item.ariaCurrent = TABS[i] === tab ? 'page' : null;
      });
    },
    flip: (on) => void end.classList.toggle('flip', on),
    turn(waiting, over) {
      end.disabled = over;
      badge.hidden = over || !waiting;
      badge.textContent = String(waiting);
      end.title = end.ariaLabel = over ? 'Партия окончена' : waiting ? `Закончить ход, ждут приказа: ${waiting}` : 'Закончить ход';
    },
  };
}
